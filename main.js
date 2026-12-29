const { runTests } = require("./src/tests");
const { compare } = require("./src/compare");
const { solve } = require("./src/scheduler");
const { ucs, scheduleCost } = require("./src/ucs");
const { printSchedule, printResult } = require("./src/print");
const small = require("./data/small.json");
const data = require("./data/full.json");

console.log("===== DFS tests =====");
runTests();

console.log("");
console.log("===== DFS vs UCS =====");
compare();

console.log("");
console.log("===== DFS full schedule =====");
const result = solve(data);
if (result.found) printSchedule(result.state);
printResult(result);

console.log("");
console.log("===== UCS best schedule (small) =====");
const best = ucs(small);
if (best.schedule) {
    printSchedule(best);
    console.log("Cost details:");
    console.table(scheduleCost(small, best.sessions, best.schedule));
}