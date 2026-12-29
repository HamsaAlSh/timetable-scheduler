const { solve } = require("./scheduler");
const tiny = require("../data/tiny.json");
const small = require("../data/small.json");
const data = require("../data/full.json");

const only = (...batches) => ({
    ...data, courses: data.courses
        .filter(c => c.batches.some(b => batches.includes(b)))
        .map(c => ({ ...c, batches: c.batches.filter(b => batches.includes(b)) }))
});

const unconstrained = input => ({ ...input, teachers: [], rooms: input.rooms.map(({ name, type }) => ({ name, type })) });

const impossible = available => ({
    rooms: [{ name: "Hall 1", type: "hall" }],
    teachers: [{ name: "Dr. X", available }],
    courses: ["A", "B"].map(name => ({ name, batches: ["AI-4"], doctor: "Dr. X", theoryHours: 2 }))
});

const cases = {
    "Tiny": tiny,
    "Small": small,
    "AI-4 (no availability)": unconstrained(only("AI-4")),
    "AI-4": only("AI-4"),
    "4th year": only("SE-4", "AI-4", "NET-4"),
    "4th + 5th": data,
    "Impossible (hours)": impossible({ Sunday: [[8.5, 11.5]] }),
    "Impossible (split)": impossible({ Sunday: [[8.5, 11.5]], Monday: [[8.5, 9.5]] })
};

function runTests() {
    console.table(Object.fromEntries(Object.entries(cases).map(([name, input]) => {
        const { status, state, stats } = solve(input);
        return [name, {
            Status: status, Sessions: state.sessions.length, Visited: stats.visited,
            Generated: stats.generated, Backtracks: stats.backtracks,
            "Time (ms)": +stats.timeMs.toFixed(1), "Heap (MB)": +stats.heapMB.toFixed(1)
        }];
    })));
}

module.exports = { cases, runTests };

if (require.main === module) runTests();