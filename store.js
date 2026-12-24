"use strict";

// Tiny JSON-file store for Bloom's accounts. Data volume is small (a handful of
// invited users + sessions), so a single atomically-written JSON file is plenty
// — no database/native deps, and it fits the read-only container (only the
// mounted data volume is writable).
const fs = require("fs");
const path = require("path");

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const FILE = path.join(DATA_DIR, "bloom.json");

function ensureDir() { try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {} }
function defaults() { return { invites: [], users: {}, sessions: {}, saves: {} }; }

let state = null;

function loadState() {
  if (state) return state;
  ensureDir();
  let text = null;
  try {
    text = fs.readFileSync(FILE, "utf8");
  } catch (error) {
    // Only a missing file means a new install. Anything else must stop here: starting empty
    // would let the next save replace everyone's gallery, progress and invites.
    if (error.code !== "ENOENT") throw error;
  }
  try {
    state = Object.assign(defaults(), text === null ? {} : JSON.parse(text));
  } catch {
    // Damaged: keep it for a repair, start fresh, and each device sends its own copy back.
    const kept = `${FILE}.damaged-${Date.now()}`;
    fs.renameSync(FILE, kept);
    console.error(`Bloom's saved data could not be read. Kept as ${kept}`);
    state = defaults();
  }
  // Defensive shape.
  if (!Array.isArray(state.invites)) state.invites = [];
  if (!state.users || typeof state.users !== "object") state.users = {};
  if (!state.sessions || typeof state.sessions !== "object") state.sessions = {};
  if (!state.saves || typeof state.saves !== "object") state.saves = {};
  return state;
}

function save() {
  if (!state) return;
  ensureDir();
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, FILE);
}

module.exports = { loadState, save, DATA_DIR, FILE };
