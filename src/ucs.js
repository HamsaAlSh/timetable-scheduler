const { buildSessions, staticPlacements, preCheck, State, DAYS } = require("./scheduler");
const { printSchedule } = require("./print");

const WEIGHTS = { newDay: 10, gap: 5, lateHour: 4, preference: 3, crowded: 3, teacherDay: 2, roomChange: 2, labSpread: 1, noDayOff: 3 };
const LATE_SLOT = 6;
const MAX_HOURS = 6;

class PriorityQueue {
    constructor() {
        this.items = [];
    }

    before(a, b) {
        return a.priority < b.priority || (a.priority === b.priority && a.item.depth > b.item.depth);
    }

    push(priority, item) {
        const items = this.items;
        const node = { priority, item };
        let i = items.length;
        items.push(node);
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (!this.before(node, items[parent])) break;
            items[i] = items[parent];
            i = parent;
        }
        items[i] = node;
    }

    pop() {
        const items = this.items;
        const top = items[0];
        const last = items.pop();
        if (items.length) {
            let i = 0;
            while (2 * i + 1 < items.length) {
                let child = 2 * i + 1;
                if (child + 1 < items.length && this.before(items[child + 1], items[child])) child++;
                if (!this.before(items[child], last)) break;
                items[i] = items[child];
                i = child;
            }
            items[i] = last;
        }
        return top.item;
    }

    isEmpty() {
        return this.items.length === 0;
    }

    size() {
        return this.items.length;
    }
}

const hoursOf = (start, duration) => Array.from({ length: duration }, (_, i) => start + i);

function transitionCost(state, data, session, p) {
    const placed = [...state.schedule].map(([id, q]) => ({ s: state.sessions[id], q }));
    const hours = hoursOf(p.start, session.duration);
    const cost = { newDay: 0, lateHour: 0, preference: 0, crowded: 0, teacherDay: 0, roomChange: 0 };

    for (const batch of session.batches) {
        const busy = new Set();
        for (const { s, q } of placed)
            if (q.day === p.day && s.batches.includes(batch)) hoursOf(q.start, s.duration).forEach(h => busy.add(h));
        if (busy.size === 0) cost.newDay += WEIGHTS.newDay;
        const before = Math.max(0, busy.size - MAX_HOURS);
        hours.forEach(h => busy.add(h));
        cost.crowded += (Math.max(0, busy.size - MAX_HOURS) - before) * WEIGHTS.crowded;
    }

    cost.lateHour = hours.filter(h => h >= LATE_SLOT).length * WEIGHTS.lateHour;

    for (const name of session.teachers) {
        if (!placed.some(({ s, q }) => q.day === p.day && s.teachers.includes(name)))
            cost.teacherDay += WEIGHTS.teacherDay;
        cost.roomChange += placed.filter(({ s, q }) => s.teachers.includes(name) && q.day === p.day && q.room !== p.room &&
            (q.start + s.duration === p.start || p.start + session.duration === q.start)).length * WEIGHTS.roomChange;
        const teacher = data.teachers.find(t => t.name === name);
        if (teacher && teacher.preferred) {
            const ranges = teacher.preferred[DAYS[p.day]] || [];
            const inside = hours.every(h => ranges.some(([a, b]) => 8.5 + h >= a && 9.5 + h <= b));
            if (!inside) cost.preference += WEIGHTS.preference;
        }
    }
    return cost;
}

function groupWeeks(sessions, schedule) {
    const weeks = [];
    for (const batch of new Set(sessions.flatMap(s => s.batches))) {
        const own = sessions.filter(s => s.batches.includes(batch) && schedule.has(s.id));
        const groups = new Set(own.flatMap(s => s.groups));
        for (const group of groups.size ? groups : [0]) {
            const attended = own.filter(s => s.type === "theory" || s.groups.includes(group));
            weeks.push(DAYS.map((_, day) => attended
                .filter(s => schedule.get(s.id).day === day)
                .flatMap(s => hoursOf(schedule.get(s.id).start, s.duration))));
        }
    }
    return weeks;
}

function labDaySpread(sessions, schedule) {
    const days = new Map();
    for (const s of sessions) {
        if (s.type !== "lab" || !schedule.has(s.id)) continue;
        const key = s.course + s.batches.join();
        if (!days.has(key)) days.set(key, []);
        days.get(key).push(schedule.get(s.id).day);
    }
    return [...days.values()].reduce((total, list) => total + Math.max(...list) - Math.min(...list), 0);
}

function finalCost(sessions, schedule) {
    let gaps = 0;
    let fullWeeks = 0;
    for (const week of groupWeeks(sessions, schedule)) {
        for (const hours of week)
            if (hours.length) gaps += Math.max(...hours) - Math.min(...hours) + 1 - new Set(hours).size;
        if (week.every(hours => hours.length)) fullWeeks++;
    }
    return {
        gap: gaps * WEIGHTS.gap,
        labSpread: labDaySpread(sessions, schedule) * WEIGHTS.labSpread,
        noDayOff: fullWeeks * WEIGHTS.noDayOff
    };
}

const sum = object => Object.values(object).reduce((a, b) => a + b, 0);

function scheduleCost(data, sessions, schedule) {
    const state = new State(sessions, []);
    const total = { newDay: 0, lateHour: 0, preference: 0, crowded: 0, teacherDay: 0, roomChange: 0 };
    for (const [id, p] of schedule) {
        const step = transitionCost(state, data, sessions[id], p);
        for (const key in step) total[key] += step[key];
        state.apply(id, p);
    }
    const all = { ...total, ...finalCost(sessions, schedule) };
    return { ...all, total: sum(all) };
}

function rebuild(node) {
    const schedule = new Map();
    for (let n = node; n.parent; n = n.parent) schedule.set(n.id, n.placement);
    return new Map([...schedule].reverse());
}

function distinctMoves(state, session, roomKeys) {
    const used = new Set([...state.schedule.values()].map(p => p.room));
    const seen = new Set();
    return state.candidates[session.id].filter(p => {
        if (!state.isValid(session, p)) return false;
        if (used.has(p.room)) return true;
        const key = p.day + " " + p.start + " " + roomKeys.get(p.room);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function ucs(data, maxGenerated = 500000) {
    const startTime = performance.now();
    const sessions = buildSessions(data);
    const candidates = sessions.map(s => staticPlacements(s, data));
    const order = [...sessions].sort((a, b) =>
        candidates[a.id].length - candidates[b.id].length || b.duration - a.duration);
    const roomKeys = new Map(data.rooms.map(r => [r.name, r.type + JSON.stringify(r.busy || {})]));
    const stats = { visited: 0, generated: 0, maxFrontier: 0, depth: 0, peakHeapMB: 0 };
    const errors = preCheck(data, sessions, candidates);
    const frontier = new PriorityQueue();
    let goal = null;
    let limit = false;

    if (!errors.length) frontier.push(0, { parent: null, depth: 0, cost: 0 });

    while (!frontier.isEmpty()) {
        const node = frontier.pop();
        if (node.final) {
            goal = node;
            break;
        }
        stats.visited++;
        stats.depth = Math.max(stats.depth, node.depth);
        if (stats.visited % 100 === 1)
            stats.peakHeapMB = Math.max(stats.peakHeapMB, process.memoryUsage().heapUsed / 1048576);

        const state = new State(sessions, candidates);
        state.schedule = rebuild(node);

        if (state.isFinalState()) {
            const cost = node.cost + sum(finalCost(sessions, state.schedule));
            frontier.push(cost, { ...node, cost, final: true });
            continue;
        }
        if (stats.generated >= maxGenerated) {
            limit = true;
            break;
        }

        const session = order[node.depth];
        for (const p of distinctMoves(state, session, roomKeys)) {
            const cost = node.cost + sum(transitionCost(state, data, session, p));
            frontier.push(cost, { parent: node, id: session.id, placement: p, depth: node.depth + 1, cost });
            stats.generated++;
        }
        stats.maxFrontier = Math.max(stats.maxFrontier, frontier.size());
    }

    stats.timeMs = performance.now() - startTime;
    const schedule = goal ? rebuild(goal) : null;
    return {
        status: goal ? "SOLVED" : limit ? "LIMIT REACHED" : "NO VALID SCHEDULE",
        cost: goal ? goal.cost : null, sessions, schedule, errors, stats
    };
}

module.exports = { ucs, scheduleCost };

if (require.main === module) {
    const fs = require("fs");
    const path = require("path");
    const name = process.argv[2] || "tiny.json";
    const file = fs.existsSync(name) ? name : path.join(__dirname, "..", "data", name);
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const result = ucs(data);
    console.log("Status:", result.status);
    result.errors.forEach(e => console.log(" -", e));
    if (result.schedule) {
        printSchedule(result);
        console.log("Cost details:");
        console.table(scheduleCost(data, result.sessions, result.schedule));
    }
    console.log(result.stats);
}