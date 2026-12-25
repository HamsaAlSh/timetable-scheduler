const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
const clock = s => (8 + s) + ":30";

function printSchedule({ sessions, schedule }) {
    const batches = [...new Set(sessions.flatMap(s => s.batches))];
    const width = Math.max(...sessions.map(s => s.course.length));
    for (const batch of batches) {
        console.log("");
        console.log("===== " + batch + " =====");
        const rows = sessions.filter(s => s.batches.includes(batch))
            .map(s => ({ s, p: schedule.get(s.id) }))
            .sort((a, b) => a.p.day - b.p.day || a.p.start - b.p.start);
        for (let day = 0; day < DAYS.length; day++) {
            const today = rows.filter(({ p }) => p.day === day);
            if (!today.length) continue;
            console.log(DAYS[day]);
            for (const { s, p } of today) {
                const time = (clock(p.start) + "-" + clock(p.start + s.duration)).padEnd(12);
                const group = s.groups.length ? "G" + s.groups.join(",") : "ALL";
                console.log("  " + time + " " + s.course.padEnd(width) + " " +
                    group.padEnd(6) + " " + s.teachers.join(" + ") + " - " + p.room);
            }
        }
    }
}

function printResult(result) {
    console.log("Status:", result.status);
    result.errors.forEach(e => console.log(" -", e));
    const s = result.stats;
    console.log("Visited: " + s.visited + " | Generated: " + s.generated +
        " | Backtracks: " + s.backtracks + " | Depth: " + s.maxDepth +
        " | Time: " + s.timeMs.toFixed(1) + " ms | Heap: " + s.heapMB.toFixed(1) + " MB");
}

module.exports = { printSchedule, printResult };
