const { solve } = require("./scheduler");
const small = require("../data/small.json");
const data = require("../data/full.json");

const only = (...batches) => ({
    ...data, courses: data.courses
        .filter(c => c.batches.some(b => batches.includes(b)))
        .map(c => ({ ...c, batches: c.batches.filter(b => batches.includes(b)) }))
});

const impossible = available => ({
    rooms: [{ name: "Hall 1", type: "hall" }],
    teachers: [{ name: "Dr. X", available }],
    courses: ["A", "B"].map(name => ({ name, batches: ["AI-4"], doctor: "Dr. X", theoryHours: 2 }))
});

const cases = {
    "Small (sample)": small,
    "Medium (4th year)": only("SE-4", "AI-4", "NET-4"),
    "Large (4th + 5th)": data,
    "Impossible (hours)": impossible({ Sunday: [[8.5, 11.5]] }),
    "Impossible (split)": impossible({ Sunday: [[8.5, 11.5]], Monday: [[8.5, 9.5]] })
};

function runTests() {
    console.table(Object.fromEntries(Object.entries(cases).map(([name, input]) => {
        const { status, state, stats } = solve(input);
        return [name, {
            Status: status, Sessions: state.sessions.length, Visited: stats.visited,
            Generated: stats.generated, Backtracks: stats.backtracks
        }];
    })));
}

module.exports = { runTests };

if (require.main === module) runTests();
