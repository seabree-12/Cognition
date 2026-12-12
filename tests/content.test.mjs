import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadContent, searchNotes, routeFor } from "../scripts/content.mjs";
const db = loadContent("content");
function fixture(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zhiye-test-"));
  fs.cpSync("content", tmp, { recursive: true });
  try {
    fn(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
test("初始索引和共享学科统计", () => {
  assert.deepEqual(
    [db.subjects.length, db.paths.length, db.notes.length, db.diagrams.length],
    [2, 2, 3, 4],
  );
  assert.equal(
    db.diagrams.filter((f) => f.subjects.includes("learning")).length,
    3,
  );
  assert.equal(
    db.diagrams.filter((f) => f.subjects.includes("engineering")).length,
    2,
  );
});
test("别名、正文、图名搜索与学科筛选", () => {
  assert.equal(searchNotes(db, "反馈回路")[0].id, "feedback");
  assert.equal(
    searchNotes(db, "认知框架的六个问题", "learning")[0].id,
    "transfer",
  );
  assert.equal(searchNotes(db, "反馈回路", "engineering")[0].id, "feedback");
  assert.equal(searchNotes(db, "知识迁移", "engineering").length, 0);
});
test("独立路线和反向链接", () => {
  assert.equal(
    routeFor(db, "feedback", "learning-practice").steps[0],
    "transfer",
  );
  assert.equal(
    routeFor(db, "feedback", "engineering-control").steps[1],
    "thermostat",
  );
  assert.equal(routeFor(db, "transfer", "engineering-control"), undefined);
  assert.deepEqual(db.notes.find((n) => n.id === "feedback").backlinks.sort(), [
    "thermostat",
    "transfer",
  ]);
  assert.equal(
    db.paths.find((p) => p.id === "learning-practice").done.length,
    0,
  );
});
for (const f of JSON.parse(
  fs.readFileSync("tests/fixtures/invalid.json", "utf8"),
))
  test(`拒绝${f.name}并提供非零退出与文件定位`, () =>
    fixture((tmp) => {
      const file = path.join(tmp, f.file);
      let body = fs.readFileSync(file, "utf8");
      body = f.append ? body + f.append : body.replace(f.from, f.to);
      fs.writeFileSync(file, body);
      assert.throws(() => loadContent(tmp), new RegExp(f.error));
      const run = spawnSync(process.execPath, ["scripts/check.mjs", tmp], {
        encoding: "utf8",
      });
      assert.equal(run.status, 1);
      assert.ok(run.stderr.includes(f.file));
    }));
test("共享标题更新和进度更改彼此独立", () =>
  fixture((tmp) => {
    const shared = path.join(tmp, "notes/shared/feedback.md");
    fs.writeFileSync(
      shared,
      fs
        .readFileSync(shared, "utf8")
        .replace("title: 反馈机制", "title: 新反馈机制"),
    );
    const p = path.join(tmp, "paths/engineering/control.md");
    fs.writeFileSync(
      p,
      fs
        .readFileSync(p, "utf8")
        .replace("done: [feedback]", "done: []")
        .replace("current: thermostat", "current: feedback"),
    );
    const data = loadContent(tmp);
    assert.equal(searchNotes(data, "新反馈机制", "learning")[0].id, "feedback");
    assert.equal(
      searchNotes(data, "新反馈机制", "engineering")[0].id,
      "feedback",
    );
    assert.equal(
      data.paths.find((p) => p.id === "learning-practice").done.length,
      0,
    );
  }));
test("自动发现第三学科与同名不同 ID 的无图笔记", () =>
  fixture((tmp) => {
    for (const dir of [
      "subjects/economics",
      "paths/economics",
      "notes/economics",
    ])
      fs.mkdirSync(path.join(tmp, dir), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "subjects/economics/index.md"),
      "---\nid: economics\ntitle: 经济学\n---\n范围",
    );
    fs.writeFileSync(
      path.join(tmp, "notes/economics/prices.md"),
      "---\nid: prices\ntitle: 反馈机制\nsubjects: [economics]\n---\n价格与 [[feedback]]",
    );
    fs.writeFileSync(
      path.join(tmp, "paths/economics/prices.md"),
      "---\nid: economics-prices\ntitle: 价格\nsubject: economics\nsteps: [prices]\ndone: []\ncurrent: prices\nnext_question: 为什么\n---\n",
    );
    const data = loadContent(tmp);
    assert.equal(data.subjects.length, 3);
    assert.equal(searchNotes(data, "反馈机制").length, 2);
    assert.equal(data.notes.find((n) => n.id === "prices").diagrams.length, 0);
  }));
test("代码示例与行内代码不会成为引用或图", () =>
  fixture((tmp) => {
    const file = path.join(tmp, "notes/learning/transfer.md");
    fs.appendFileSync(
      file,
      "\n`[[not-a-link]]`\n\n```text\n[[also-not-a-link]]\n```\n",
    );
    assert.equal(loadContent(tmp).diagrams.length, 4);
  }));
test("inbox 不进入索引", () =>
  fixture((tmp) => {
    fs.writeFileSync(
      path.join(tmp, "inbox/private.md"),
      "PRIVATE_SENTINEL_5823",
    );
    assert.ok(
      !JSON.stringify(loadContent(tmp)).includes("PRIVATE_SENTINEL_5823"),
    );
  }));
test("拒绝图片目录穿越与远程资源", () =>
  fixture((tmp) => {
    fs.appendFileSync(
      path.join(tmp, "notes/learning/transfer.md"),
      "\n![泄漏](../../../README.md)\n",
    );
    assert.throws(() => loadContent(tmp), /图片必须位于/);
  }));
