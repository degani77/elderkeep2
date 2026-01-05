// server.js (DMHub Unified)
// - Serves app.html + app.js
// - Socket sync (elderkeep:join / elderkeep:state)
// - Optional persistence per-room on disk (.elderkeep_state/*.json)
// - Spell API compatible with app.js: /api/spells/search and /api/spells/:key
// - Bootstrap endpoint: /api/bootstrap (reads ./state.json if present)

"use strict";

const path = require("path");
const fs = require("fs");
const os = require("os");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

// -----------------------------
// Monster library (SRD 5e)
// -----------------------------
let __MONSTERS_CACHE = null;
let __MONSTERS_META = null;

function pickMonsterJsonPath() {
  // Support a few common filenames/locations.
  const candidates = [
    path.join(__dirname, "srd_5e_monsters.json"),
    path.join(__dirname, "srd_5e_monsters.json"),
    path.join(__dirname, "data", "srd_5e_monsters.json"),
    path.join(__dirname, "public", "data", "srd_5e_monsters.json"),
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch {}
  }
  return null;
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function monsterAc(mon) {
  // Supported formats:
  //  - 5e API/5etools: armor_class: number | [{value:number,...}] | {value:number}
  //  - SRD table dumps: {"Armor Class": "15 (natural armor)"}
  const ac = mon?.armor_class ?? mon?.["Armor Class"];
  if (typeof ac === "number") return ac;
  if (typeof ac === "string") {
    const m = ac.match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  }
  if (Array.isArray(ac) && ac.length) {
    const v = ac[0];
    if (typeof v === "number") return v;
    if (v && typeof v.value === "number") return v.value;
  }
  if (ac && typeof ac.value === "number") return ac.value;
  return null;
}

function abilityMod(score) {
  const s = Number(score || 10);
  return Math.floor((s - 10) / 2);
}

function normalizeMonster(mon) {
  // Supports both API-style monsters and SRD table-dump monsters
  // where fields look like: { name, meta: "Small humanoid, neutral evil", "Armor Class": "15...", "Hit Points": "7...", "Challenge": "1/4...", "DEX": "14 (+2)" }
  const name = mon?.name || mon?.index || mon?.Name || "Unknown";
  const key = mon?.index || mon?.key || mon?.slug || slugify(name);

  // Type: prefer explicit type, else parse from `meta`
  let type = (typeof mon?.type === "string") ? mon.type : (mon?.type?.name || mon?.type || "");
  if (!type && typeof mon?.meta === "string") {
    // meta: "Small humanoid, neutral evil" OR "Huge dragon, chaotic evil"
    const first = mon.meta.split(",")[0].trim();
    const parts = first.split(/\s+/);
    if (parts.length >= 2) {
      const rest = parts.slice(1).join(" ").trim();
      type = rest;
    }
  }

  // CR: prefer explicit, else parse from SRD Challenge string
  let cr = (mon?.challenge_rating ?? mon?.cr ?? null);
  if ((cr === null || cr === undefined || cr === "") && mon?.["Challenge"]) {
    cr = String(mon["Challenge"]).trim().split(/\s+/)[0];
  }

  // DEX for initiative: prefer numeric dexterity, else parse "DEX": "14 (+2)"
  let dex = (mon?.dexterity ?? mon?.dex ?? 10);
  if ((dex === null || dex === undefined) && mon?.["DEX"]) {
    const m = String(mon["DEX"]).match(/-?\d+/);
    dex = m ? parseInt(m[0], 10) : 10;
  }
  const initMod = abilityMod(dex);

  return {
    key,
    name,
    type: String(type || "").trim(),
    cr,
    ac: monsterAc(mon),
    hp: (typeof mon?.hit_points === "number") ? mon.hit_points : (
      (typeof mon?.hp === "number") ? mon.hp : (
        (typeof mon?.["Hit Points"] === "string") ? parseInt(String(mon["Hit Points"]).match(/\d+/)?.[0] || "", 10) || null : null
      )
    ),
    initMod,
    // Full stat block fields used in the encounter modal
    size: mon?.size || (typeof mon?.meta === "string" ? String(mon.meta).split(/\s+/)[0] : ""),
    alignment: mon?.alignment || (typeof mon?.meta === "string" ? (String(mon.meta).split(",")[1] || "").trim() : ""),
    armor_class: mon?.armor_class,
    hit_points: mon?.hit_points,
    hit_dice: mon?.hit_dice,
    speed: mon?.speed,
    str: mon?.strength ?? (typeof mon?.["STR"] === "string" ? parseInt(String(mon["STR"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    dex: mon?.dexterity ?? (typeof mon?.["DEX"] === "string" ? parseInt(String(mon["DEX"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    con: mon?.constitution ?? (typeof mon?.["CON"] === "string" ? parseInt(String(mon["CON"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    int: mon?.intelligence ?? (typeof mon?.["INT"] === "string" ? parseInt(String(mon["INT"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    wis: mon?.wisdom ?? (typeof mon?.["WIS"] === "string" ? parseInt(String(mon["WIS"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    cha: mon?.charisma ?? (typeof mon?.["CHA"] === "string" ? parseInt(String(mon["CHA"]).match(/-?\d+/)?.[0] || "", 10) : undefined),
    proficiencies: mon?.proficiencies,
    damage_vulnerabilities: mon?.damage_vulnerabilities,
    damage_resistances: mon?.damage_resistances,
    damage_immunities: mon?.damage_immunities,
    condition_immunities: mon?.condition_immunities,
    // SRD table-dump format often stores these as capitalized strings.
    skills: mon?.skills ?? mon?.["Skills"] ?? "",
    senses: mon?.senses ?? mon?.["Senses"] ?? "",
    languages: mon?.languages ?? mon?.["Languages"] ?? "",
    challenge_rating: mon?.challenge_rating ?? cr,
    xp: mon?.xp,
    special_abilities: mon?.special_abilities ?? mon?.["Traits"] ?? mon?.["Special Abilities"],
    actions: mon?.actions ?? mon?.["Actions"],
    legendary_actions: mon?.legendary_actions ?? mon?.["Legendary Actions"],
    reactions: mon?.reactions ?? mon?.["Reactions"],
    // Optional artwork URL if you later add it
    img: mon?.img || mon?.image || "",

    // Preserve the raw/original monster record so the frontend can render
    // SRD HTML fields like "Traits" and "Actions" reliably.
    full: (mon && typeof mon === "object") ? mon : {},
  };
}
function loadMonstersOnce() {
  // Cache shape:
  // __MONSTERS_CACHE = { list: [], byKey: Map(), meta: {...} }
  if (__MONSTERS_CACHE && __MONSTERS_CACHE.list) return __MONSTERS_CACHE;

  const p = pickMonsterJsonPath();
  if (!p) {
    const meta = {
      source: null,
      count: 0,
      loadedAt: new Date().toISOString(),
      types: [],
      crs: [],
      error: "Monster JSON not found"
    };
    __MONSTERS_META = meta;
    __MONSTERS_CACHE = { list: [], byKey: new Map(), meta };
    return __MONSTERS_CACHE;
  }

  let out = [];
  let meta = null;

  try {
    const raw = fs.readFileSync(p, "utf8");
    const parsed = JSON.parse(raw);

    const arr = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed?.monsters) ? parsed.monsters : []);

    out = arr.map(normalizeMonster).filter(Boolean);

    // meta
    const types = new Set();
    const crs = new Set();
    for (const m of out) {
      if (m?.type) types.add(String(m.type));
      if (m?.cr !== null && m?.cr !== undefined && m?.cr !== "") crs.add(String(m.cr));
    }

    meta = {
      source: p,
      count: out.length,
      loadedAt: new Date().toISOString(),
      types: Array.from(types).sort((a, b) => a.localeCompare(b)),
      crs: Array.from(crs).sort((a, b) => {
        const na = parseFloat(a);
        const nb = parseFloat(b);
        if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
        return String(a).localeCompare(String(b));
      }),
      error: null
    };
  } catch (err) {
    console.error("[MONSTERS] Failed to load monster JSON:", err);
    meta = {
      source: p,
      count: 0,
      loadedAt: new Date().toISOString(),
      types: [],
      crs: [],
      error: String(err?.message || err)
    };
    out = [];
  }

  __MONSTERS_META = meta;

  // Build lookup map
  const byKey = new Map();
  for (const m of out) {
    const k = String(m?.key || "").trim();
    if (k) byKey.set(k, m);
  }

  __MONSTERS_CACHE = { list: out, byKey, meta };
  return __MONSTERS_CACHE;
}
const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 25 * 1024 * 1024 });

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

// -----------------------------
// Middleware
// -----------------------------
// Allow larger payloads (used for NPC portrait uploads as Data URLs)
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: false }));

// Serve everything in this folder (no /public needed)
app.use(express.static(ROOT));

// -----------------------------
// Persistence per-room
// -----------------------------
// -----------------------------
// Persistent State Directory
// -----------------------------
// Store state outside the app folder so campaigns persist across zip updates.
// You can override via env var ELDERKEEP_STATE_DIR.

const LEGACY_STATE_DIR = path.join(ROOT, ".elderkeep_state");
const STATE_DIR = process.env.ELDERKEEP_STATE_DIR
  ? path.resolve(String(process.env.ELDERKEEP_STATE_DIR))
  : path.join(os.homedir(), ".elderkeep_state");

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}
function copyDirRecursive(src, dst) {
  if (!fs.existsSync(src)) return;
  ensureDir(dst);
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const ent of entries) {
    const sp = path.join(src, ent.name);
    const dp = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDirRecursive(sp, dp);
    else {
      try {
        if (!fs.existsSync(dp)) fs.copyFileSync(sp, dp);
      } catch {}
    }
  }
}

ensureDir(STATE_DIR);
// One-time migration (copy) from legacy in-project folder if present.
try {
  if (fs.existsSync(LEGACY_STATE_DIR)) {
    copyDirRecursive(LEGACY_STATE_DIR, STATE_DIR);
  }
} catch {}

function safeJsonParse(txt) {
  try { return JSON.parse(txt); } catch { return null; }
}
function roomKey(room) {
  const r = String(room || "local").trim() || "local";
  return r.replace(/[^a-zA-Z0-9._-]/g, "_");
}
function statePathForRoom(room) {
  return path.join(STATE_DIR, `${roomKey(room)}.json`);
}
function loadRoomState(room) {
  const p = statePathForRoom(room);
  if (!fs.existsSync(p)) return null;
  return safeJsonParse(fs.readFileSync(p, "utf8"));
}
function saveRoomState(room, state) {
  fs.writeFileSync(statePathForRoom(room), JSON.stringify(state, null, 2), "utf8");
}

// -----------------------------
// Encounter Saves (per-room)
// Stores a list of encounter snapshots per campaign/room so DMs can prep ahead.
// -----------------------------
const ENCOUNTERS_DIR = path.join(STATE_DIR, "encounters");
if (!fs.existsSync(ENCOUNTERS_DIR)) fs.mkdirSync(ENCOUNTERS_DIR, { recursive: true });

function encountersPathForRoom(room){
  return path.join(ENCOUNTERS_DIR, `${roomKey(room)}.json`);
}

function loadEncounterSaves(room){
  const p = encountersPathForRoom(room);
  if (!fs.existsSync(p)) return [];
  const parsed = safeJsonParse(fs.readFileSync(p, "utf8"));
  if (!Array.isArray(parsed)) return [];
  return parsed;
}

function saveEncounterSaves(room, list){
  const p = encountersPathForRoom(room);
  fs.writeFileSync(p, JSON.stringify(Array.isArray(list)?list:[], null, 2), "utf8");
}

function uidEncounter(){
  return `enc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// -----------------------------
// NPC Library (per-room)
// Stores a reusable list of NPCs per campaign/room, plus optional portrait images.
// -----------------------------
const NPCS_DIR = path.join(STATE_DIR, "npcs");
const NPC_IMAGES_DIR = path.join(STATE_DIR, "npc_images");
if (!fs.existsSync(NPCS_DIR)) fs.mkdirSync(NPCS_DIR, { recursive: true });
if (!fs.existsSync(NPC_IMAGES_DIR)) fs.mkdirSync(NPC_IMAGES_DIR, { recursive: true });

function npcsPathForRoom(room){
  return path.join(NPCS_DIR, `${roomKey(room)}.json`);
}

function loadNPCs(room){
  const p = npcsPathForRoom(room);
  if (!fs.existsSync(p)) return [];
  const parsed = safeJsonParse(fs.readFileSync(p, "utf8"));
  if (!Array.isArray(parsed)) return [];
  return parsed;
}

function saveNPCs(room, list){
  const p = npcsPathForRoom(room);
  fs.writeFileSync(p, JSON.stringify(Array.isArray(list)?list:[], null, 2), "utf8");
}

function npcImageDirForRoom(room){
  const d = path.join(NPC_IMAGES_DIR, roomKey(room));
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  return d;
}

function npcImagePath(room, npcId, ext){
  const safeExt = String(ext||"").replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  return path.join(npcImageDirForRoom(room), `${String(npcId)}.${safeExt}`);
}

function findNpcImagePath(room, npcId){
  const dir = npcImageDirForRoom(room);
  const prefix = `${String(npcId)}.`;
  try{
    const ents = fs.readdirSync(dir, { withFileTypes:true });
    for (const ent of ents){
      if (!ent.isFile()) continue;
      if (ent.name.startsWith(prefix)) return path.join(dir, ent.name);
    }
  }catch{}
  return null;
}

function uidNpc(){
  return `npc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
// -----------------------------
// Campaign cleanup (DM1restart)
// Keep only Balibornia + local visible in the campaign menu.
// Everything else is moved into an archive folder under STATE_DIR.
// -----------------------------
const ALLOWLIST_ROOMS = new Set(["local","Balibornia"].map(s => String(s).toLowerCase()));

function _nowStamp(){
  const d = new Date();
  const pad = (n)=>String(n).padStart(2,"0");
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function _safeMkdir(p){
  try { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive:true }); } catch {}
}

function _moveToArchive(srcPath, archiveRoot, subdir){
  try{
    if (!fs.existsSync(srcPath)) return false;
    _safeMkdir(path.join(archiveRoot, subdir));
    const base = path.basename(srcPath);
    const dstPath = path.join(archiveRoot, subdir, base);
    try{
      fs.renameSync(srcPath, dstPath);
      return true;
    }catch{
      // Fallback: copy+unlink (cross-device rename, permissions, etc.)
      try{
        fs.copyFileSync(srcPath, dstPath);
        fs.unlinkSync(srcPath);
        return true;
      }catch{ return false; }
    }
  }catch{ return false; }
}

function _archiveDirForRoom(room, archiveRoot){
  try{
    const src = npcImageDirForRoom(room);
    if (!fs.existsSync(src)) return false;
    _safeMkdir(path.join(archiveRoot, "npc_images"));
    const dst = path.join(archiveRoot, "npc_images", path.basename(src));
    try{
      fs.renameSync(src, dst);
      return true;
    }catch{
      // Copy recursively then remove
      try{
        _safeMkdir(dst);
        const ents = fs.readdirSync(src, { withFileTypes:true });
        for (const ent of ents){
          const sp = path.join(src, ent.name);
          const dp = path.join(dst, ent.name);
          if (ent.isDirectory()) continue; // shouldn't happen
          fs.copyFileSync(sp, dp);
        }
        // remove files then dir
        try{
          const ents2 = fs.readdirSync(src, { withFileTypes:true });
          for (const ent of ents2){
            const sp = path.join(src, ent.name);
            if (ent.isFile()) fs.unlinkSync(sp);
          }
          fs.rmdirSync(src);
        }catch{}
        return true;
      }catch{ return false; }
    }
  }catch{ return false; }
}

function cleanupCampaignStorage(){
  const stamp = _nowStamp();
  const archiveRoot = path.join(STATE_DIR, `_archived_campaigns_${stamp}`);
  let moved = 0;

  // Root campaign state files (STATE_DIR/*.json)
  try{
    const ents = fs.readdirSync(STATE_DIR, { withFileTypes:true });
    for (const ent of ents){
      if (!ent.isFile()) continue;
      if (!ent.name.endsWith(".json")) continue;
      const base = ent.name.slice(0, -5);
      const low = String(base||"").toLowerCase();
      if (ALLOWLIST_ROOMS.has(low)) continue;
      const sp = path.join(STATE_DIR, ent.name);
      if (_moveToArchive(sp, archiveRoot, "state")) moved++;
    }
  }catch{}

  // Encounter saves (STATE_DIR/encounters/*.json)
  try{
    if (fs.existsSync(ENCOUNTERS_DIR)){
      const ents = fs.readdirSync(ENCOUNTERS_DIR, { withFileTypes:true });
      for (const ent of ents){
        if (!ent.isFile()) continue;
        if (!ent.name.endsWith(".json")) continue;
        const base = ent.name.slice(0, -5);
        const low = String(base||"").toLowerCase();
        if (ALLOWLIST_ROOMS.has(low)) continue;
        const sp = path.join(ENCOUNTERS_DIR, ent.name);
        if (_moveToArchive(sp, archiveRoot, "encounters")) moved++;
      }
    }
  }catch{}

  // NPC library (STATE_DIR/npcs/*.json)
  try{
    if (fs.existsSync(NPCS_DIR)){
      const ents = fs.readdirSync(NPCS_DIR, { withFileTypes:true });
      for (const ent of ents){
        if (!ent.isFile()) continue;
        if (!ent.name.endsWith(".json")) continue;
        const base = ent.name.slice(0, -5);
        const low = String(base||"").toLowerCase();
        if (ALLOWLIST_ROOMS.has(low)) continue;
        const sp = path.join(NPCS_DIR, ent.name);
        if (_moveToArchive(sp, archiveRoot, "npcs")) moved++;
      }
    }
  }catch{}

  // NPC images (STATE_DIR/npc_images/<room>/...)
  try{
    if (fs.existsSync(NPC_IMAGES_DIR)){
      const ents = fs.readdirSync(NPC_IMAGES_DIR, { withFileTypes:true });
      for (const ent of ents){
        if (!ent.isDirectory()) continue;
        const low = String(ent.name||"").toLowerCase();
        if (ALLOWLIST_ROOMS.has(low)) continue;
        // Move the whole room directory
        const srcDir = path.join(NPC_IMAGES_DIR, ent.name);
        _safeMkdir(path.join(archiveRoot, "npc_images"));
        const dstDir = path.join(archiveRoot, "npc_images", ent.name);
        try{
          fs.renameSync(srcDir, dstDir);
          moved++;
        }catch{}
      }
    }
  }catch{}

  if (moved > 0) {
    console.log(`[DM1restart] Archived ${moved} non-allowed campaign artifacts to: ${archiveRoot}`);
  }
}

// Run cleanup once on startup.
cleanupCampaignStorage();



// -----------------------------
// Campaign registry (server-derived)
// -----------------------------
function listCampaignKeys(){
  const out = new Set();
  try {
    if (fs.existsSync(STATE_DIR)) {
      const ents = fs.readdirSync(STATE_DIR, { withFileTypes: true });
      for (const ent of ents) {
        if (!ent.isFile()) continue;
        if (!ent.name.endsWith('.json')) continue;
        const base = ent.name.slice(0, -5);
        if (base) out.add(base);
      }
    }
  } catch {}
  try {
    if (fs.existsSync(ENCOUNTERS_DIR)) {
      const ents = fs.readdirSync(ENCOUNTERS_DIR, { withFileTypes: true });
      for (const ent of ents) {
        if (!ent.isFile()) continue;
        if (!ent.name.endsWith('.json')) continue;
        const base = ent.name.slice(0, -5);
        if (base) out.add(base);
      }
    }
  } catch {}
  // "local" is valid but optional; keep it in the list if it exists.
  return Array.from(out).sort((a,b)=>String(a).localeCompare(String(b)));
}

// -----------------------------
// Spells data loader
// -----------------------------
const SPELLS_CANDIDATES = [
  path.join(ROOT, "spells.json"),
  path.join(ROOT, "data", "spells.json"),
  path.join(ROOT, "data", "srd_spells_2014.json"),
  path.join(ROOT, "data", "local_spells.json"),
  path.join(ROOT, "public", "spells.json"),
];

let SPELLS_BY_KEY = null;
let SPELLS_LIST = null;
let SPELLS_SOURCES = [];

function loadSpellsOnce() {
  if (SPELLS_BY_KEY && SPELLS_LIST) return { byKey: SPELLS_BY_KEY, list: SPELLS_LIST, sources: SPELLS_SOURCES };

  const map = new Map();
  const sources = [];

  for (const p of SPELLS_CANDIDATES) {
    if (!fs.existsSync(p)) continue;
    const raw = fs.readFileSync(p, "utf8");
    const parsed = safeJsonParse(raw);
    if (!parsed) continue;

    let arr = null;
    if (Array.isArray(parsed)) arr = parsed;
    else if (parsed && Array.isArray(parsed.spells)) arr = parsed.spells;
    else if (parsed && Array.isArray(parsed.data)) arr = parsed.data;

    if (!Array.isArray(arr)) continue;

    sources.push(path.relative(ROOT, p));
    for (const s of arr) {
      if (!s || typeof s !== "object") continue;
      const key = String(s.key || s.index || s.slug || s.name || "").trim();
      if (!key) continue;
      // later files override earlier (local overrides SRD, etc.)
      map.set(key, s);
    }
  }

  SPELLS_BY_KEY = map;
  SPELLS_LIST = Array.from(map.values());
  SPELLS_SOURCES = sources;
  return { byKey: SPELLS_BY_KEY, list: SPELLS_LIST, sources: SPELLS_SOURCES };
}

function normalizeSpellForSearch(s) {
  const name = s.name || s.spell || s.title || "";
  const level = s.level ?? s.lvl ?? s.spell_level ?? null;
  const school = s.school || s.spell_school || "";
  const castingTime = s.casting_time || s.castingTime || s.cast || "";
  const range = s.range || "";
  const duration = s.duration || "";
  const components = s.components || s.comp || "";
  const description =
    s.desc || s.description || s.text || s.entries || s.full || "";

  return {
    ...s,
    name,
    level,
    school,
    castingTime,
    range,
    duration,
    components,
    description,
  };
}

// -----------------------------
// Routes
// -----------------------------
app.get("/", (req, res) => {
  res.sendFile(path.join(ROOT, "app.html"));
});

// Bootstrap: returns the legacy state.json (from elderkeeptracker copy) if present
app.get("/api/bootstrap", (req, res) => {
  const p = path.join(ROOT, "state.json");
  if (!fs.existsSync(p)) return res.json({ ok: false, state: null });
  const parsed = safeJsonParse(fs.readFileSync(p, "utf8"));
  return res.json({ ok: !!parsed, state: parsed || null });
});

// Current persisted room state (server-side). Used to avoid re-bootstrapping legacy state
// when a room already has a saved snapshot in .elderkeep_state/<room>.json.
app.get("/api/state", (req, res) => {
  const room = String(req.query.room || "local").trim() || "local";
  const saved = loadRoomState(room);
  if (!saved) return res.json({ ok: false, room, state: null });
  return res.json({ ok: true, room, state: saved });
});

// Spell search: /api/spells/search?q=magic%20missile&limit=200
app.get("/api/spells/search", (req, res) => {
  const { list, sources } = loadSpellsOnce();
  if (!sources.length || list.length === 0) {
    return res.status(404).json({
      error: "No spells data file found.",
      expected_any_of: SPELLS_CANDIDATES.map(p => path.relative(ROOT, p)),
      tip: "Place spells.json or data/srd_spells_2014.json + data/local_spells.json into the DMHub folder.",
    });
  }

  const q = String(req.query.q || "").toLowerCase().trim();
  const levelStr = req.query.level;
  const limitRaw = parseInt(String(req.query.limit || "200"), 10);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, limitRaw)) : 200;

  let level = null;
  if (levelStr !== undefined && levelStr !== "") {
    const n = parseInt(String(levelStr), 10);
    if (!Number.isNaN(n)) level = n;
  }

  const normalized = list.map(normalizeSpellForSearch);

  let out = normalized;
  if (level !== null) out = out.filter(s => Number(s.level) === level);

  if (q) {
    out = out.filter(s => {
      const hay = [
        s.key, s.name, s.school, String(s.level ?? ""),
        s.range, s.castingTime, s.duration, s.components,
        typeof s.description === "string" ? s.description : JSON.stringify(s.description),
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  // Return lightweight results for pick list (matches elderkeeptracker phone.html)
  const results = out.slice(0, limit).map(s => ({
    key: s.key,
    name: s.name,
    level: s.level,
    school: s.school,
    source: s.source,
  }));

  res.json({ results });
});

// Spell detail: /api/spells/:key  (returns {spell})
// Includes enrichment fields: damageText / damageType / rangeText when possible
function enrichSpell(sp){
  const s = { ...(sp || {}) };
  const desc = Array.isArray(s.desc) ? s.desc.join("\n") : String(s.desc || "");
  const hl = Array.isArray(s.higher_level) ? s.higher_level.join("\n") : String(s.higher_level || "");
  const text = `${desc}\n${hl}`;

  // Range text
  s.rangeText = s.range || "";

  // Basic damage extraction from rules text (best-effort)
  // Examples: "takes 1d6 fire damage", "deals 3d8 lightning damage", "takes 1d4+1 piercing damage"
  const dmgRe = /(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+([a-z]+)\s+damage/i;
  const m = text.match(dmgRe);
  if (m){
    s.damageText = m[1].replace(/\s+/g,"");
    s.damageType = (m[2] || "").toLowerCase();
    if (!s.damage) s.damage = s.damageText;
  } else {
    s.damageText = s.damageText || "";
    s.damageType = s.damageType || "";
    if (!s.damage) s.damage = s.damageText || "";
  }

  // Some spells specify scaling like "1d6 per slot level" etc. Keep a quick hint.
  const scaleRe = /(at higher levels?|when you cast this spell using a spell slot of).{0,80}(\d+d\d+(?:\s*[+-]\s*\d+)?)/i;
  const sm = text.match(scaleRe);
  if (sm && !s.scalingText){
    s.scalingText = sm[0].slice(0, 160);
  }

  return s;
}

app.get("/api/spells/:key", (req, res) => {
  const { list, sources } = loadSpellsOnce();
  if (!sources.length || list.length === 0) {
    return res.status(404).json({ error: "No spells data file found." });
  }

  const key = String(req.params.key || "");
  const raw = list.find(x => String(x.key) === key) || null;
  if (!raw) return res.status(404).json({ error: "Spell not found", key });

  const spell = enrichSpell(raw);
  res.json({ spell });
});

// -----------------------------
// Monster Library API
// -----------------------------

// Meta for dropdowns (types + CRs)
app.get("/api/monsters/meta", (req, res) => {
  try {
    const meta = loadMonstersOnce().meta;
    res.json({ ok: true, meta });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
});

// Search list (lightweight)
// /api/monsters/search?q=goblin&type=humanoid&cr=1/4&limit=200
app.get("/api/monsters/search", (req, res) => {
  try {
    const { list } = loadMonstersOnce();
    const listArr = Array.isArray(list) ? list : [];

    const q = String(req.query.q || "").trim().toLowerCase();
    const type = String(req.query.type || "").trim().toLowerCase();
    const cr = String(req.query.cr || "").trim();
    const limitRaw = parseInt(String(req.query.limit || "200"), 10);
    const limit = (Number.isFinite(limitRaw) && limitRaw > 0) ? Math.min(limitRaw, 500) : 200;

    let out = listArr;
    if (type) out = out.filter(m => String(m.type || "").trim().toLowerCase() === type);
    if (cr) out = out.filter(m => String(m.cr ?? "").trim() === cr);
    if (q) {
      out = out.filter(m => {
        const hay = [m.key, m.name, m.type, String(m.cr ?? ""), m.size, m.alignment].join(" ").toLowerCase();
        return hay.includes(q);
      });
    }

    const results = out.slice(0, limit).map(m => ({
      key: m.key,
      name: m.name,
      cr: m.cr,
      type: m.type,
      size: m.size,
      alignment: m.alignment,
      ac: m.ac,
      hp: m.hp,
      initMod: m.initMod,
      speed: m.speed,
      str: m.str,
      dex: m.dex,
      con: m.con,
      int: m.int,
      wis: m.wis,
      cha: m.cha,
      img: m.img,
    }));
    res.json({ ok: true, results });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
});

// Full monster (for DM modal / details)
app.get("/api/monsters/:key", (req, res) => {
  try {
    const key = String(req.params.key || "").trim();
    const { byKey } = loadMonstersOnce();
    const m = byKey.get(key) || null;
    if (!m) return res.status(404).json({ ok: false, error: "Monster not found", key });
    // Return computed fields plus the original SRD fields at top-level
    // so the frontend can auto-fill notes/stats without knowing the
    // underlying JSON schema.
    const raw = (m.full && typeof m.full === "object") ? m.full : {};
    res.json({
      ok: true,
      monster: {
        ...raw,
        key: m.key,
        name: m.name,
        type: m.type,
        cr: m.cr,
        ac: m.ac,
        hp: m.hp,
        dex: m.dex,
        initMod: m.initMod,
      }
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
});


// Spell details: /api/spells/:key

// Optional REST state load/save (in addition to sockets)
app.get("/api/state", (req, res) => {
  const room = String(req.query.room || "local").trim() || "local";
  const state = loadRoomState(room);
  res.json({ room, state: state || null });
});

app.post("/api/state", (req, res) => {
  const room = String(req.body.room || "local").trim() || "local";
  const state = req.body.state;

  if (!state || typeof state !== "object") {
    return res.status(400).json({ error: "Missing or invalid state (expected JSON object)." });
  }

  try { saveRoomState(room, state); } catch (e) {
    return res.status(500).json({ error: "Failed to save state", detail: e.message });
  }

  if (room !== "local") io.to(room).emit("elderkeep:state", state);
  res.json({ ok: true, room });
});

// -----------------------------
// Encounter Saves API (per campaign/room)
// -----------------------------

// List known campaigns from server storage.
// This enables multi-device use (the campaign list isn't only in localStorage).
app.get("/api/campaigns", (req, res) => {
  try {
    const campaigns = listCampaignKeys();
    res.json({ ok:true, campaigns });
  } catch (e) {
    res.status(500).json({ ok:false, error: String(e?.message || e) });
  }
});

// Ensure a campaign exists in storage (creates empty files if missing).
// Useful so a newly created campaign shows up on other devices immediately.
app.post("/api/campaigns/:room/touch", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  try {
    // Touch room state file
    const p = statePathForRoom(room);
    if (!fs.existsSync(p)) {
      saveRoomState(room, { meta:{ room, createdAt: new Date().toISOString() }, players:[], monsters:[], encounter:{ entries:[], activeIndex:0, round:1 }, ui:{} });
    }
    // Touch encounters file
    const ep = encountersPathForRoom(room);
    if (!fs.existsSync(ep)) {
      saveEncounterSaves(room, []);
    }
    res.json({ ok:true, room });
  } catch (e) {
    res.status(500).json({ ok:false, error: String(e?.message || e) });
  }
});

// List encounters (metadata only)
app.get("/api/campaigns/:room/encounters", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  try{
    const list = loadEncounterSaves(room);
    const out = list.map(x=>({
      id: x.id,
      name: x.name,
      notes: x.notes,
      createdAt: x.createdAt,
      updatedAt: x.updatedAt,
    }));
    res.json({ ok:true, room, encounters: out });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Fetch one saved encounter
app.get("/api/campaigns/:room/encounters/:encId", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const encId = String(req.params.encId || "").trim();
  try{
    const list = loadEncounterSaves(room);
    const found = list.find(x=>String(x.id)===encId) || null;
    if (!found) return res.status(404).json({ ok:false, error:"Encounter not found", encId });
    res.json({ ok:true, room, encounter: { id: found.id, name: found.name, notes: found.notes, createdAt: found.createdAt, updatedAt: found.updatedAt, encounter: found.encounter } });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Create a new saved encounter
app.post("/api/campaigns/:room/encounters", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const name = String(req.body?.name || "").trim();
  const notes = String(req.body?.notes || "").trim();
  const encounter = req.body?.encounter;
  if (!encounter || typeof encounter !== "object"){
    return res.status(400).json({ ok:false, error:"Missing or invalid encounter (expected object)." });
  }
  try{
    const now = new Date().toISOString();
    const list = loadEncounterSaves(room);
    const id = uidEncounter();
    const item = {
      id,
      name: name || `Encounter ${now}`,
      notes: notes || "",
      createdAt: now,
      updatedAt: now,
      encounter,
    };
    list.push(item);
    saveEncounterSaves(room, list);
    res.json({ ok:true, room, id });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Update (overwrite) a saved encounter
app.put("/api/campaigns/:room/encounters/:encId", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const encId = String(req.params.encId || "").trim();
  const name = req.body?.name;
  const notes = req.body?.notes;
  const encounter = req.body?.encounter;

  if (encounter !== undefined && (!encounter || typeof encounter !== "object")){
    return res.status(400).json({ ok:false, error:"Invalid encounter (expected object)." });
  }

  try{
    const list = loadEncounterSaves(room);
    const idx = list.findIndex(x=>String(x.id)===encId);
    if (idx < 0) return res.status(404).json({ ok:false, error:"Encounter not found", encId });

    const cur = list[idx] || {};
    const next = { ...cur };
    if (typeof name === "string" && name.trim()) next.name = name.trim();
    if (typeof notes === "string") next.notes = notes.trim();
    if (encounter !== undefined) next.encounter = encounter;
    next.updatedAt = new Date().toISOString();

    list[idx] = next;
    saveEncounterSaves(room, list);
    res.json({ ok:true, room, id: encId });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Delete a saved encounter
app.delete("/api/campaigns/:room/encounters/:encId", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const encId = String(req.params.encId || "").trim();
  try{
    const list = loadEncounterSaves(room);
    const next = list.filter(x=>String(x.id)!==encId);
    if (next.length === list.length) return res.status(404).json({ ok:false, error:"Encounter not found", encId });
    saveEncounterSaves(room, next);
    res.json({ ok:true, room, id: encId });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// -----------------------------
// NPC Library API (per campaign/room)
// -----------------------------

function normalizeNpcPlayerView(pv){
  const base = (pv && typeof pv === "object") ? pv : {};
  return {
    portrait: base.portrait !== false,
    title: base.title !== false,
    stats: !!base.stats,
    description: base.description !== false,
    cues: base.cues !== false,
    items: !!base.items,
  };
}

// List NPCs
app.get("/api/campaigns/:room/npcs", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const view = String(req.query.view || "dm").toLowerCase();
  try{
    const raw = loadNPCs(room).map(n=>{
      const out = { ...n };
      // backfill image flags if missing
      if (out.hasImage === undefined) out.hasImage = !!findNpcImagePath(room, out.id);
      // normalize visibility fields
      if (out.revealToPlayers === undefined && out.playerVisible === undefined && out.revealed === undefined && out.reveal === undefined) out.revealToPlayers = false;
      if (!out.playerView || typeof out.playerView !== "object") out.playerView = { portrait:true, title:true, stats:false, description:true, cues:true, items:false };
      return out;
    });

    if (view === "player"){
      const list = raw
        .filter(n=> !!(n.revealToPlayers || n.playerVisible || n.revealed || n.reveal))
        .map(n=>{
          const pv = normalizeNpcPlayerView(n.playerView);
          const out = {
            id: n.id,
            name: n.name,
            inScene: !!n.inScene,
            updatedAt: n.updatedAt,
            hasImage: !!n.hasImage,
            imageUpdatedAt: n.imageUpdatedAt || n.updatedAt,
            pv,
          };
          if (pv.title){
            out.title = n.title;
            out.tags = n.tags;
          }
          if (pv.stats){
            out.ac = n.ac;
            out.hp = n.hp;
            out.hpMax = n.hpMax;
            out.passive = n.passive;
            out.attitude = n.attitude;
            out.languages = n.languages;
            out.skills = n.skills;
          }
          if (pv.description) out.description = n.description;
          if (pv.cues){
            out.voice = n.voice;
            out.goal = n.goal;
          }
          if (pv.items) out.items = n.items;
          return out;
        });
      return res.json({ ok:true, room, npcs: list });
    }

    res.json({ ok:true, room, npcs: raw });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Create NPC
app.post("/api/campaigns/:room/npcs", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const npc = req.body?.npc;
  if (!npc || typeof npc !== "object") {
    return res.status(400).json({ ok:false, error:"Missing or invalid npc (expected object)." });
  }
  try{
    const now = new Date().toISOString();
    const list = loadNPCs(room);
    const id = String(npc.id || uidNpc());
    if (list.some(x=>String(x.id)===id)) {
      return res.status(409).json({ ok:false, error:"NPC id already exists", id });
    }
    const item = { ...npc, id, createdAt: now, updatedAt: now };
    list.push(item);
    saveNPCs(room, list);
    res.json({ ok:true, room, id });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Update NPC
app.put("/api/campaigns/:room/npcs/:npcId", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const npcId = String(req.params.npcId || "").trim();
  const patch = req.body?.patch;
  if (!npcId) return res.status(400).json({ ok:false, error:"Missing npcId" });
  if (!patch || typeof patch !== "object") return res.status(400).json({ ok:false, error:"Missing or invalid patch" });
  try{
    const list = loadNPCs(room);
    const idx = list.findIndex(x=>String(x.id)===npcId);
    if (idx < 0) return res.status(404).json({ ok:false, error:"NPC not found", npcId });
    const cur = list[idx] || {};
    const next = { ...cur, ...patch, id: cur.id, updatedAt: new Date().toISOString() };
    // Preserve image flags unless explicitly changed
    if (cur.hasImage && next.hasImage === undefined) next.hasImage = cur.hasImage;
    if (cur.imageUpdatedAt && next.imageUpdatedAt === undefined) next.imageUpdatedAt = cur.imageUpdatedAt;
    list[idx] = next;
    saveNPCs(room, list);
    res.json({ ok:true, room, id: npcId });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Delete NPC (also deletes portrait)
app.delete("/api/campaigns/:room/npcs/:npcId", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const npcId = String(req.params.npcId || "").trim();
  try{
    const list = loadNPCs(room);
    const next = list.filter(x=>String(x.id)!==npcId);
    if (next.length === list.length) return res.status(404).json({ ok:false, error:"NPC not found", npcId });
    saveNPCs(room, next);
    const img = findNpcImagePath(room, npcId);
    if (img && fs.existsSync(img)) {
      try{ fs.unlinkSync(img); }catch{}
    }
    res.json({ ok:true, room, id: npcId });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Upload or replace NPC portrait. Expects { dataUrl, filename }.
app.post("/api/campaigns/:room/npcs/:npcId/image", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const npcId = String(req.params.npcId || "").trim();
  const dataUrl = String(req.body?.dataUrl || "");
  const filename = String(req.body?.filename || "");
  if (!npcId) return res.status(400).json({ ok:false, error:"Missing npcId" });
  if (!dataUrl.startsWith("data:")) return res.status(400).json({ ok:false, error:"Missing or invalid dataUrl" });

  // Parse Data URL
  const m = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!m) return res.status(400).json({ ok:false, error:"Unsupported image format" });
  const mime = m[1].toLowerCase();
  const b64 = m[2];
  let ext = "png";
  if (mime.includes("jpeg")) ext = "jpg";
  else if (mime.includes("png")) ext = "png";
  else if (mime.includes("webp")) ext = "webp";
  else if (mime.includes("gif")) ext = "gif";

  try{
    // Ensure NPC exists
    const list = loadNPCs(room);
    const idx = list.findIndex(x=>String(x.id)===npcId);
    if (idx < 0) return res.status(404).json({ ok:false, error:"NPC not found", npcId });

    // Remove any existing portrait file
    const prev = findNpcImagePath(room, npcId);
    if (prev && fs.existsSync(prev)) {
      try{ fs.unlinkSync(prev); }catch{}
    }

    const buf = Buffer.from(b64, "base64");
    const outPath = npcImagePath(room, npcId, ext);
    fs.writeFileSync(outPath, buf);

    const now = new Date().toISOString();
    const cur = list[idx] || {};
    list[idx] = { ...cur, hasImage:true, imageUpdatedAt: now, updatedAt: now, imageMime: mime, imageFilename: filename };
    saveNPCs(room, list);
    res.json({ ok:true, room, id: npcId });
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// Serve NPC portrait
app.get("/api/campaigns/:room/npcs/:npcId/image", (req, res) => {
  const room = String(req.params.room || "local").trim() || "local";
  const npcId = String(req.params.npcId || "").trim();
  const view = String(req.query.view || "dm").toLowerCase();
  try{
    // Best-effort privacy: in player view, only serve portraits for revealed NPCs
    if (view === "player"){
      const list = loadNPCs(room);
      const npc = list.find(x=>String(x.id)===String(npcId));
      if (!npc) return res.status(404).json({ ok:false, error:"No npc", npcId });
      const revealed = !!(npc.revealToPlayers || npc.playerVisible || npc.revealed || npc.reveal);
      const pv = normalizeNpcPlayerView(npc.playerView || {});
      if (!revealed || !pv.portrait) return res.status(404).json({ ok:false, error:"Hidden", npcId });
    }
    const p = findNpcImagePath(room, npcId);
    if (!p || !fs.existsSync(p)) return res.status(404).json({ ok:false, error:"No image", npcId });
    const ext = path.extname(p).slice(1).toLowerCase();
    if (ext) res.type(ext);
    res.sendFile(p);
  }catch(e){
    res.status(500).json({ ok:false, error: String(e?.message||e) });
  }
});

// -----------------------------
// Socket.io (keeps your current DMHub mechanics)
// -----------------------------
io.on("connection", (socket) => {
  socket.on("elderkeep:join", ({ room }) => {
    room = (room || "local").trim() || "local";
    socket.join(room);
    socket.emit("elderkeep:room", room);

    // If there’s saved state for that room, send it on join
    const saved = loadRoomState(room);
    if (saved) socket.emit("elderkeep:state", saved);
  });

  socket.on("elderkeep:state", (state) => {
    const room =
      (state && state.ui && state.ui.room) ? state.ui.room :
      (state && state.meta && state.meta.room) ? state.meta.room :
      null;

    const r = String(room || "").trim();
    if (!r) return;

    socket.to(r).emit("elderkeep:state", state);

    try { saveRoomState(r, state); } catch {}
  });
});

function getLanUrls(port){
  const out = [];
  try {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets || {})) {
      for (const net of (nets[name] || [])) {
        if (!net || net.family !== "IPv4" || net.internal) continue;
        out.push(`http://${net.address}:${port}`);
      }
    }
  } catch {}
  return out;
}

function startServer() {
  // Guard against double-starts (e.g., if server.js is imported/required elsewhere
  // or a dev watcher re-evaluates modules without restarting the process).
  if (server.listening) return;

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`DMHub running:`);
    console.log(`- Local:   http://localhost:${PORT}`);
    const lans = getLanUrls(PORT);
    if (lans.length){
      console.log(`- LAN:     ${lans.join("  ")}`);
      console.log(`(On your phone, use the LAN URL above — phones can't reach your computer via \'localhost\'.)`);
    } else {
      console.log(`(Tip: phones can't reach your computer via 'localhost' — use your computer's LAN IP.)`);
    }
  });
}

// Only auto-start when run directly: `node server.js`
if (require.main === module) {
  startServer();
}