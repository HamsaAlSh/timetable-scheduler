const { solve } = require("./scheduler");
const { ucs, scheduleCost } = require("./ucs");
const { cases } = require("./tests");

function compare() {
    const rows = {};
    for (const [name, data] of Object.entries(cases)) {
        const dfs = solve(data);
        const best = ucs(data);
        rows[name] = {
            Sessions: best.sessions.length,
            DFS: dfs.status,
            "DFS cost": dfs.found ? scheduleCost(data, dfs.state.sessions, dfs.state.schedule).total : "-",
            "DFS generated": dfs.stats.generated,
            "DFS ms": Math.round(dfs.stats.timeMs),
            "DFS MB": Math.round(dfs.stats.heapMB),
            UCS: best.status,
            "UCS cost": best.cost ?? "-",
            "UCS generated": best.stats.generated,
            "UCS ms": Math.round(best.stats.timeMs),
            "UCS MB": Math.round(best.stats.peakHeapMB)
        };
    }
    console.table(rows);
}

module.exports = { compare };

if (require.main === module) compare();