"use strict";

// A puzzle must never offer two answers that look the same and accept only one of them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", "public", file), "utf8");
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function page() {
  const dom = new JSDOM("<!doctype html><div id='root'></div>", { runScripts: "outside-only" });
  vm.runInContext(read("puzzles.js"), dom.getInternalVMContext());
  return dom.window;
}

// What the eye sees: a square repeats every quarter turn, and nothing shows outside the tile.
function seen(tile) {
  const rect = tile.querySelector("rect");
  if (!rect) return tile.innerHTML;
  const left = Math.max(0, Number(rect.getAttribute("x")));
  return [left.toFixed(1), rect.getAttribute("fill"), Number(rect.getAttribute("transform").match(/rotate\((\d+)/)[1]) % 90].join(" ");
}

test("every pattern has four answers that look different, and tiles that visibly change", () => {
  const window = page();
  const root = window.document.getElementById("root");
  for (let seed = 0; seed < 400; seed += 1) {
    window.BloomPuzzles.makePattern(mulberry32(seed * 7919)).render(root, { onSolved() {} });
    const answers = Array.from(root.querySelectorAll(".pz-choice"), seen);
    assert.equal(new Set(answers).size, 4, `seed ${seed}: two answers look the same`);
    const tiles = Array.from(root.querySelectorAll(".pz-seq .pz-tile:not(.pz-tile--q)"), seen);
    assert.equal(new Set(tiles).size, 4, `seed ${seed}: the shown tiles do not change`);
  }
});

test("shape-fit never turns a square into a diamond, and an oval stays an oval", () => {
  const { BloomPuzzles } = page();
  for (let seed = 0; seed < 400; seed += 1) {
    for (const piece of BloomPuzzles.makeShapeFit(mulberry32(seed), { difficulty: "deep" }).shapeFitModel.pieces) {
      if (["square", "diamond"].includes(piece.shape)) assert.equal(piece.rotation, 0);
    }
  }
  // The turn is an inline transform, so a transform in the stylesheet would be lost.
  assert.doesNotMatch(read("styles.css").match(/\.shape-oval \{[^}]*\}/)[0], /transform:/);
});

test("Picture pieces accepts either of two tiles that show the same piece of sky", async () => {
  const window = page();
  // jsdom has no canvas: tiles 0 and 1 are both plain sky, the rest differ.
  window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {},
    getImageData: (x, y) => ({ data: [Math.max(1, (y / 60) * 3 + x / 60) * 20] }) });
  window.Image = class { set src(_value) { setImmediate(() => this.onload()); } };
  window.BloomArt = { dataUri: (svg) => svg };
  const root = window.document.getElementById("root");
  let solved = 0;
  const puzzle = window.BloomPuzzles.makeAssembly(mulberry32(5), { title: "Sky", svg: "<svg ></svg>" });
  puzzle.render(root, { onSolved() { solved += 1; } });
  await new Promise((resolve) => setImmediate(resolve));

  const cells = Array.from(root.querySelectorAll(".pz-cell"));
  const pieceIn = (cell) => {
    const [x, y] = cell.style.backgroundPosition.split(" ").map((v) => Math.round(parseFloat(v) / 50));
    return y * 3 + x;
  };
  const wanted = [1, 0, 2, 3, 4, 5, 6, 7, 8]; // whole to the eye, with the two sky tiles swapped
  wanted.forEach((piece, i) => {
    const from = cells.findIndex((cell) => pieceIn(cell) === piece);
    if (from !== i) { cells[from].click(); cells[i].click(); }
  });
  assert.deepEqual(cells.map(pieceIn), wanted);
  assert.equal(solved, 1);
});
