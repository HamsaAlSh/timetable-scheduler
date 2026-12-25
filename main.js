const { runTests } = require("./src/tests");
const { compare } = require("./src/compare");
const { solve } = require("./src/scheduler");
const { printSchedule, printResult } = require("./src/print");
const data = require("./data/full.json");

console.log("===== Tests =====");
runTests();

console.log("");
console.log("===== DFS vs UCS =====");
compare("small.json");
compare("tiny.json");

console.log("");
console.log("===== Full schedule =====");
const result = solve(data);
if (result.found) printSchedule(result.state);
printResult(result);
