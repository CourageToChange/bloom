"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

function openStore(dir) {
  const file = require.resolve("../store");
  const before = process.env.DATA_DIR;
  delete require.cache[file];
  process.env.DATA_DIR = dir;
  try { return require(file); }
  finally {
    delete require.cache[file];
    if (before === undefined) delete process.env.DATA_DIR; else process.env.DATA_DIR = before;
  }
}
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bloom-store-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a damaged data file is kept, not replaced by an empty one", (t) => {
  const dir = temp(t);
  const damaged = '{"invites":["friend@example.com"],"saves":{"friend@exa';
  fs.writeFileSync(path.join(dir, "bloom.json"), damaged);
  t.mock.method(console, "error", () => {});
  const store = openStore(dir);
  store.loadState();
  store.save();
  const kept = fs.readdirSync(dir).filter((name) => name.startsWith("bloom.json.damaged-"));
  assert.equal(kept.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, kept[0]), "utf8"), damaged);
});

test("a data file that exists but cannot be read stops the server", (t) => {
  const dir = temp(t);
  fs.mkdirSync(path.join(dir, "bloom.json"));
  assert.throws(() => openStore(dir).loadState());
});

test("a new install starts empty and saves", (t) => {
  const store = openStore(temp(t));
  store.loadState().invites.push("friend@example.com");
  store.save();
  assert.deepEqual(JSON.parse(fs.readFileSync(store.FILE, "utf8")).invites, ["friend@example.com"]);
});
