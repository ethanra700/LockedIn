/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

// helper to load ts files directly in node test runner
function loadTs(file, deps = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  ).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`)(
    (name) => deps[name] ?? require(name),
    mod,
    mod.exports
  );
  return mod.exports;
}

const rules = loadTs("src/lib/pr-rules.ts");
const detection = loadTs("src/lib/pr-detection.ts", {
  "@/lib/db": { prisma: {} },
  "@/lib/pr-rules": rules,
});

test("PR rules compute estimated 1RM and format labels", () => {
  assert.equal(rules.estimate1RM(225, 1), 225);
  assert.equal(rules.estimate1RM(200, 6), 240);
  assert.equal(rules.formatRecordType("REP_PR_5"), "5-Rep PR");
});

test("auto PR detection keeps strongest set in workout and ignores ties", () => {
  const sets = [
    { exerciseId: "bench", reps: 5, weight: 185 },
    { exerciseId: "bench", reps: 5, weight: 205 },
    { exerciseId: "bench", reps: 8, weight: 155 },
  ];

  const first = detection.detectPersonalRecords(sets, new Map());
  const byType = new Map(first.map((pr) => [pr.recordType, pr.value]));
  assert.equal(byType.get("MAX_WEIGHT"), 205);
  assert.equal(byType.get("MAX_REPS"), 8);
  assert.equal(byType.get("ESTIMATED_1RM"), 239.17);
  assert.equal(byType.get("REP_PR_5"), 205);
  assert.equal(byType.get("REP_PR_8"), 155);

  const tied = detection.detectPersonalRecords(
    [{ exerciseId: "bench", reps: 5, weight: 205 }],
    detection.buildBestMap(first)
  );
  assert.equal(tied.length, 0);
});

test("rep-based PR detection tracks rep milestones independently", () => {
  const existing = detection.buildBestMap([
    { exerciseId: "squat", recordType: "REP_PR_5", value: 275 },
    { exerciseId: "squat", recordType: "REP_PR_10", value: 225 },
  ]);

  const repPRs = detection.detectRepBasedPRs(
    [
      { exerciseId: "squat", reps: 5, weight: 285 },
      { exerciseId: "squat", reps: 7, weight: 260 },
      { exerciseId: "squat", reps: 10, weight: 220 },
    ],
    existing
  );

  assert.equal(repPRs.length, 1);
  assert.equal(repPRs[0].recordType, "REP_PR_5");
  assert.equal(repPRs[0].value, 285);
});
