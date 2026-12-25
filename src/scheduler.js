const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
const SLOTS = 9;
const START = 8.5;

const inRanges = (ranges, h) => (ranges || []).some(([a, b]) => h >= a && h + 1 <= b);
const roomFree = (room, d, s) => !inRanges((room.busy || {})[DAYS[d]], START + s);
const teacherFree = (t, d, s) => !t || !t.available || inRanges(t.available[DAYS[d]], START + s);
const clock = s => (8 + s) + ":30";

function buildSessions(data) {
    const sessions = [];
    for (const c of data.courses) {
        if (c.theoryHours) {
            sessions.push({
                course: c.name, type: "theory", roomType: "hall", teachers: c.doctor.split(" + "),
                batches: c.batches, groups: [], duration: c.theoryHours
            });
        }
        for (const lab of c.labs || []) {
            sessions.push({
                course: c.name, type: "lab", roomType: c.room || "lab", teachers: lab.teacher.split(" + "),
                batches: c.batches, groups: lab.groups, duration: c.labHours
            });
        }
    }
    return sessions.map((s, id) => ({ id, ...s }));
}

function shareStudents(a, b) {
    if (!a.batches.some(x => b.batches.includes(x))) return false;
    return a.type === "theory" || b.type === "theory" || a.groups.some(g => b.groups.includes(g));
}

const overlap = (p, q, dp, dq) => p.day === q.day && p.start < q.start + dq && q.start < p.start + dp;

function staticPlacements(session, data) {
    const teachers = data.teachers.filter(t => session.teachers.includes(t.name));
    const result = [];
    for (let day = 0; day < DAYS.length; day++)
        for (let start = 0; start + session.duration <= SLOTS; start++) {
            const hours = Array.from({ length: session.duration }, (_, i) => start + i);
            if (!hours.every(s => teachers.every(t => teacherFree(t, day, s)))) continue;
            for (const room of data.rooms)
                if (room.type === session.roomType && hours.every(s => roomFree(room, day, s)))
                    result.push({ day, start, room: room.name });
        }
    return result;
}

class State {
    constructor(sessions, candidates) {
        this.sessions = sessions;
        this.candidates = candidates;
        this.schedule = new Map();
    }

    isFinalState() { return this.schedule.size === this.sessions.length; }

    isValid(session, p) {
        for (const [id, q] of this.schedule) {
            const other = this.sessions[id];
            if (overlap(p, q, session.duration, other.duration) &&
                (p.room === q.room || session.teachers.some(t => other.teachers.includes(t)) || shareStudents(session, other)))
                return false;
        }
        return true;
    }

    getPossibleNextStates() {
        let best = null;
        for (const session of this.sessions) {
            if (this.schedule.has(session.id)) continue;
            const moves = this.candidates[session.id].filter(p => this.isValid(session, p));
            if (!best || moves.length < best.moves.length) best = { session, moves };
            if (moves.length === 0) break;
        }
        return best;
    }

    apply(id, p) { this.schedule.set(id, p); }
    undo(id) { this.schedule.delete(id); }
}

function preCheck(data, sessions, candidates) {
    const errors = sessions.filter(s => candidates[s.id].length === 0)
        .map(s => "No possible time: " + s.course + " (" + s.type + " " + s.groups.join(",") + ")");
    for (const t of data.teachers) {
        const need = sessions.filter(s => s.teachers.includes(t.name)).reduce((sum, s) => sum + s.duration, 0);
        let have = 0;
        for (let d = 0; d < DAYS.length; d++)
            for (let s = 0; s < SLOTS; s++) if (teacherFree(t, d, s)) have++;
        if (need > have) errors.push(t.name + ": needs " + need + " hours, only " + have + " available");
    }
    return errors;
}

function solve(data, maxNodes = 100000) {
    const sessions = buildSessions(data);
    const candidates = sessions.map(s => staticPlacements(s, data));
    const state = new State(sessions, candidates);
    const stats = { visited: 0, generated: 0, backtracks: 0, maxDepth: 0, timeMs: 0, heapMB: 0 };
    const errors = preCheck(data, sessions, candidates);
    let limit = false;

    function dfs() {
        stats.visited++;
        stats.maxDepth = Math.max(stats.maxDepth, state.schedule.size);
        if (state.isFinalState()) return true;
        if (stats.visited >= maxNodes) { limit = true; return false; }
        const { session, moves } = state.getPossibleNextStates();
        stats.generated += moves.length;
        for (const move of moves) {
            state.apply(session.id, move);
            if (dfs()) return true;
            state.undo(session.id);
            stats.backtracks++;
            if (limit) return false;
        }
        return false;
    }

    const t0 = performance.now();
    const found = errors.length === 0 && dfs();
    stats.timeMs = performance.now() - t0;
    stats.heapMB = process.memoryUsage().heapUsed / 1048576;
    const status = found ? "SOLVED" : limit ? "UNKNOWN (node limit reached)" : "NO VALID SCHEDULE";
    return { status, found, state, errors, stats };
}

module.exports = { solve, buildSessions, staticPlacements, preCheck, State, DAYS, clock };

if (require.main === module) {
    const fs = require("fs");
    const path = require("path");
    const { printSchedule, printResult } = require("./print");
    const name = process.argv[2] || "small.json";
    const file = fs.existsSync(name) ? name : path.join(__dirname, "..", "data", name);
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const result = solve(data);
    if (result.found) printSchedule(result.state);
    printResult(result);
}