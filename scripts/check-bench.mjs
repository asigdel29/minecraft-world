// Check the mean time per operation, not the duration of a whole timing batch.
import { readFileSync } from "node:fs";

const targets = { getBlock: 50, setBlock: 100, raycastStep: 50, tick: 1000, meshSection: 1000000 };
const report = JSON.parse(readFileSync(process.argv[2], "utf8"));
const results = report.files.flatMap((file) => file.groups.flatMap((group) => group.benchmarks));

for (const [operation, target] of Object.entries(targets)) {
  const result = results.find(({ name }) => name.startsWith(`${operation} x`));
  const count = Number(result?.name.split(" x")[1]);
  const ns = result?.mean * 1e6 / count;
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isFinite(ns) || ns <= 0) {
    throw new Error(`Missing or invalid benchmark: ${operation}`);
  }
  console.log(`${operation}: ${ns.toFixed(1)} ns (target ${target}, limit ${3 * target})`);
  if (ns > 3 * target) process.exitCode = 1;
}
