const fs = require("fs");
const path = require("path");
const { solve } = require("./scheduler");
const { ucs, scheduleCost } = require("./ucs");

function compare(file) {
    const fullPath = fs.existsSync(file) ? file : path.join(__dirname, "..", "data", file);
    const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    const dfs = solve(data);
    const best = ucs(data);
    const dfsCost = dfs.found ? scheduleCost(data, dfs.state.sessions, dfs.state.schedule).total : "-";

    console.log("");
    console.log("===== " + file + " (" + dfs.state.sessions.length + " sessions) =====");
    console.table({
        "DFS + MRV": {
            Status: dfs.status, Cost: dfsCost, Visited: dfs.stats.visited,
            Generated: dfs.stats.generated, "Backtracks / Frontier": dfs.stats.backtracks,
            "Time (ms)": +dfs.stats.timeMs.toFixed(1), "Heap (MB)": +dfs.stats.heapMB.toFixed(1)
        },
        UCS: {
            Status: best.status, Cost: best.cost ?? "-", Visited: best.stats.visited,
            Generated: best.stats.generated, "Backtracks / Frontier": best.stats.maxFrontier,
            "Time (ms)": +best.stats.timeMs.toFixed(1), "Heap (MB)": +best.stats.peakHeapMB.toFixed(1)
        }
    });
}

module.exports = { compare };

if (require.main === module) {
    const files = process.argv.slice(2);
    for (const file of files.length ? files : ["small.json", "tiny.json"]) compare(file);
}
