/* Elderkeep HUD unified app.js
   - Player + DM role views
   - Character HUD (HP/XP/abilities/skills/conditions/resources/spells/gear/items)
   - Encounter tracker (turn order, conditions, token overlays, DM controls)
   - Socket sync (state broadcast) + offline localStorage fallback
   - Uses the same action names your phone.html dispatches
*/
(() => {
  // -----------------------------
  // DOM
  // -----------------------------
  const $ = (id) => document.getElementById(id);

    // -----------------------------
  // Elderkeep: Safe DOM binding helpers
  // - prevents phone-only crashes when an element doesn't exist in a given layout
  // -----------------------------
  const onClick = (el, fn) => { if (el) el.onclick = fn; };
  const onInput = (el, fn) => { if (el) el.oninput = fn; };
  const onChange = (el, fn) => { if (el) el.onchange = fn; };

  // -----------------------------
  // Top bar auto-hide (mobile friendly)
  // - hides when scrolling down
  // - shows when scrolling up
  // Uses fixed positioning in CSS; we set body padding to avoid content hiding.
  // -----------------------------
  function initRolebarAutoHide(){
    const rb = $("rolebar");
    if (!rb) return;

    const setPad = ()=>{
      try{
        const h = rb.getBoundingClientRect().height || rb.offsetHeight || 0;
        document.body.style.paddingTop = `${Math.max(0, Math.round(h))}px`;
      } catch {}
    };
    setPad();
    window.addEventListener('resize', ()=> setTimeout(setPad, 60));

    let lastY = window.scrollY || document.documentElement.scrollTop || 0;
    let hidden = false;

    window.addEventListener('scroll', ()=>{
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const dy = y - lastY;
      if (Math.abs(dy) < 8){ lastY = y; return; }

      if (dy > 0 && y > 90){
        if (!hidden){ rb.classList.add('rbHidden'); hidden = true; }
      } else {
        if (hidden){ rb.classList.remove('rbHidden'); hidden = false; }
      }
      lastY = y;
    }, { passive:true });
  }


  const pageHUD = $("pageHUD");
  const pageEncounter = $("pageEncounter");
  const pageNPC = $("pageNPC");
  const pageParty = $("pageParty");
  const pageMap = $("pageMap");
  const pageNotes = $("pageNotes");
  const pageGuide = $("pageGuide");
  const btnHUD = $("btnHUD");
  const btnEncounter = $("btnEncounter");
  const btnNPC = $("btnNPC");
  const btnParty = $("btnParty");
  const btnNotes = $("btnNotes");
  const btnGuide = $("btnGuide");
  const btnMap = $("btnMap");
  const btnMainMenu = $("btnMainMenu");
  const mapFile = $("mapFile");
  const btnMapUpload = $("btnMapUpload");
  const btnMapClear = $("btnMapClear");
  const mapImg = $("mapImg");
  const mapEmpty = $("mapEmpty");

  // Legacy background controls (removed from UI)
  const btnBg = $("btnBg");
  const btnBgClear = $("btnBgClear");
  const bgFile = $("bgFile");
  const btnPlayerRole = $("btnPlayerRole");
  const btnDMRole = $("btnDMRole");
  const dmControlsPanel = $("dmControlsPanel");

  const connStatus = $("connStatus");
  const roomLabel = $("roomLabel");
  const dashPill = $("dashPill");
  const dashName = $("dashName");
  const syncLabel = $("syncLabel");
  const roomInput = $("roomInput");
  const btnJoinRoom = $("btnJoinRoom");
  const btnExport = $("btnExport");
  const btnImport = $("btnImport");
  const addPcBtn = $("addPcBtn");
  const managePcBtn = $("managePcBtn");


  const charSelect = $("charSelect");
  const charHeaderCard = $("charHeaderCard");

  const modalBack = $("modalBack");
  const modalTitle = $("modalTitle");
  const modalBody = $("modalBody");
  const btnCloseModal = $("btnCloseModal");
  const notesText = $("notesText");

  // HUD inputs
  const charName = $("charName");
  const charClass = $("charClass");
  const charSubclass = $("charSubclass");
  const charRace = $("charRace");
  const charLevel = $("charLevel");
  const charAC = $("charAC");
  const profBonus = $("profBonus");
  const charNotes = $("charNotes");
  const charFeats = $("charFeats");

  const xpCurrent = $("xpCurrent");
  const xpMinus25 = $("xpMinus25");
  const xpPlus25 = $("xpPlus25");
  const xpPlus50 = $("xpPlus50");
  const xpPlus100 = $("xpPlus100");
  const xpBarFill = $("xpBarFill");
  const xpBarText = $("xpBarText");

  const hpCurrent = $("hpCurrent");
  const hpMax = $("hpMax");
  const hpTemp = $("hpTemp");
  const hpDown = $("hpDown");
  const hpUp = $("hpUp");
  const hpBarFill = $("hpBarFill");
  const hpBarText = $("hpBarText");
  const hpEffText = $("hpEffText");

  const abilitiesRow = $("abilitiesRow");
  const skillsList = $("skillsList");

  const pcConds = $("pcConds");
  const pcCondEdit = $("pcCondEdit");
  const pcCondClear = $("pcCondClear");
  const pcCondActive = $("pcCondActive");

  const resourcesBox = $("resourcesBox");
  const slotsBox = $("slotsBox");
  const slotsPanel = $("slotsPanel");
  const slotsInline = $("slotsInline");
  const addL1 = $("addL1");
  const addL2 = $("addL2");

  const spellSearch = $("spellSearch");
  const spellPick = $("spellPick");
  const spellAddBtn = $("spellAddBtn");
  const spellCustomBtn = $("spellCustomBtn");
  const cantripsList = $("cantripsList");
  const spellsList = $("spellsList");

  const gearWrap = $("gearWrap");
  const itemsText = $("itemsText");

  // Main Attack
  const maWeapon = $("maWeapon");
  const maDmgDiceSel = $("maDmgDiceSel");
  const maDmgDiceCustomWrap = $("maDmgDiceCustomWrap");
  const maDmgDiceCustom = $("maDmgDiceCustom");
  const maAtkBonusSel = $("maAtkBonusSel");
  const maDmgBonusSel = $("maDmgBonusSel");
  const maRollToHit = $("maRollToHit");
  const maRollDamage = $("maRollDamage");
  const maRollBoth = $("maRollBoth");
  const maSave = $("maSave");
  const maOut = $("maOut");

  // Optional second main attack
  const maAdd = $("maAdd");
  const ma2Wrap = $("ma2Wrap");
  const ma2Weapon = $("ma2Weapon");
  const ma2AtkBonusSel = $("ma2AtkBonusSel");
  const ma2DmgBonusSel = $("ma2DmgBonusSel");
  const ma2DmgDiceSel = $("ma2DmgDiceSel");
  const ma2DmgDiceCustomWrap = $("ma2DmgDiceCustomWrap");
  const ma2DmgDiceCustom = $("ma2DmgDiceCustom");
  const ma2RollToHit = $("ma2RollToHit");
  const ma2RollDamage = $("ma2RollDamage");
  const ma2RollBoth = $("ma2RollBoth");
  const ma2Save = $("ma2Save");
  const ma2Out = $("ma2Out");

  // Encounter
  const timeline = $("timeline");
  const combatantList = $("combatantList");
  const encDock = $("encDock");
  const btnPrevTurn = $("btnPrevTurn");
  const btnNextTurn = $("btnNextTurn");
  const btnSortInit = $("btnSortInit");
  const btnHideAllMonsters = $("btnHideAllMonsters");
  const btnRevealAllMonsters = $("btnRevealAllMonsters");
  const btnEncounterSaves = $("btnEncounterSaves");
  const btnClearEncounter = $("btnClearEncounter");

  const encTabActive = $("encTabActive");
  const encTabDeck = $("encTabDeck");
  const encActiveTurn = $("encActiveTurn");
  const encOnDeck = $("encOnDeck");
  const rollMine = $("rollMine");
  const setMineBtn = $("setMineBtn");
  const mineInp = $("mineInp");

  // DM controls
  const mName = $("mName");
  const mQty = $("mQty");
  const mHP = $("mHP");
  const mAC = $("mAC");
  const mInitMod = $("mInitMod");
  const mImg = $("mImg");
  const mPreset = $("mPreset");
  const mSearch = $("mSearch");
  const mSearchResults = $("mSearchResults");
  const mTypeFilter = $("mTypeFilter");
  const mCrFilter = $("mCrFilter");
  // Monster stat block fields (mirrors monster JSON / SRD fields)
  const mSpeed = $("mSpeed");
  const mSize = $("mSize");
  const mType = $("mType");
  const mAlignment = $("mAlignment");
  const mCR = $("mCR");
  const mStr = $("mStr");
  const mDex = $("mDex");
  const mCon = $("mCon");
  const mInt = $("mInt");
  const mWis = $("mWis");
  const mCha = $("mCha");
  const mNotes = $("mNotes");
  const mTraits = $("mTraits");
  const mActions = $("mActions");
  const mSpells = $("mSpells");
  const btnAddMonster = $("btnAddMonster");
  const btnAddParty = $("btnAddParty");
  const btnEnsurePCs = $("btnEnsurePCs");
  const btnRollInitAll = $("btnRollInitAll");

  // Guide
  const guideSearch = $("guideSearch");
  const btnGuideSearch = $("btnGuideSearch");
  const btnGuideRandom = $("btnGuideRandom");
  const guideResults = $("guideResults");
  const partyList = $("partyList");
  const skillReference = $("skillReference");

  // Landing / campaign picker
  const landing = $("landing");
  const campaignSelect = $("campaignSelect");
  const campaignNew = $("campaignNew");
  const btnEnterCampaign = $("btnEnterCampaign");
  const btnCreateCampaign = $("btnCreateCampaign");

  // NPC
  const npcSearch = $("npcSearch");
  const npcFilter = $("npcFilter");
  const btnNpcNew = $("btnNpcNew");
  const btnNpcReload = $("btnNpcReload");
  const npcListEl = $("npcList");
  const npcDetail = $("npcDetail");

  // -----------------------------
  // State / Storage
  // -----------------------------
  let tab = "hud"; // hud | enc | guide
  let role = loadRole(); // "player" | "dm"
  // DM1restart: boot straight into the main campaign again.
  const DEFAULT_ROOM = "local"; // room code (storage key + sync room)
  let room = DEFAULT_ROOM;

  // NPC library is stored server-side per campaign
  let npcCache = [];
  let selectedNpcId = "";

  // Campaign gating: we now open on a landing page and only join a room after selection.
  let campaignEntered = false;

  const CAMPAIGNS_KEY = "elderkeep_campaigns";
  const LAST_CAMPAIGN_KEY = "elderkeep_last_campaign";

  // Server-derived campaign list (so multi-device users see prior campaigns)
  let serverCampaigns = [];

  async function fetchServerCampaigns(){
    try{
      const res = await fetch(`/api/campaigns`, { cache:"no-store" });
      const j = await res.json().catch(()=>null);
      if (j && j.ok && Array.isArray(j.campaigns)) {
        serverCampaigns = dedupeKeepOrder(
          j.campaigns.map(canonicalizeRoomCode).filter(Boolean)
        );
      }
    }catch(e){ /* ignore */ }
  }

  function loadCampaigns(){
    try{
      const raw = localStorage.getItem(CAMPAIGNS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      const cleaned = Array.isArray(arr) ? arr.map(canonicalizeRoomCode).filter(Boolean) : [];
      const ensured = cleaned.concat(["Balibornia","local"].map(canonicalizeRoomCode)).filter(Boolean);
      const uniq = dedupeKeepOrder(ensured);
      // Persist cleanup so duplicates vanish permanently.
      try { localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(uniq)); } catch {}
      return uniq;
    }catch(e){
      return ["Balibornia","local"].map(canonicalizeRoomCode).filter(Boolean);
    }
  }
  function saveCampaigns(list){
    try{
      const cleaned = (list||[]).map(canonicalizeRoomCode).filter(Boolean);
      const ensured = cleaned.concat(["Balibornia","local"].map(canonicalizeRoomCode)).filter(Boolean);
      const uniq = dedupeKeepOrder(ensured);
      localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(uniq));
    }catch(e){}
  }

  function getLastCampaign(){
    try{ return String(localStorage.getItem(LAST_CAMPAIGN_KEY)||"").trim(); }catch(e){ return ""; }
  }
  function setLastCampaign(r){
    try{ localStorage.setItem(LAST_CAMPAIGN_KEY, String(r||"").trim()); }catch(e){}
  }
  function normalizeCampaignCode(s){
    const raw = String(s||"").trim();
    if (!raw) return "";
    // Allow letters/numbers/dash/underscore only
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/-+/g,"-").replace(/^[-_]+|[-_]+$/g, "");
    return cleaned.slice(0, 40);
  }


  // Campaign allowlist (DM1restart cleanup)
  // Only show/keep these campaigns in the picker.
  const ALLOWED_ROOMS = ["Balibornia", "local"];

  function canonicalizeRoomCode(v){
    // Accept strings or objects from older menu builds.
    let raw = "";
    if (typeof v === "string" || typeof v === "number") raw = String(v);
    else if (v && typeof v === "object") {
      raw = v.room || v.code || v.id || v.name || v.title || "";
    }
    raw = String(raw || "").trim();
    if (!raw) return "";
    const low = raw.toLowerCase();
    if (low === "local") return "local";
    if (low === "balibornia") return "Balibornia";
    // Older builds sometimes used elderkeep as the "main" room; map it to local so the 6 PCs show.
    if (low === "elderkeep") return "local";
    return "";
  }

  function dedupeKeepOrder(list){
    const seen = new Set();
    const out = [];
    for (const x of (list||[])) {
      const k = String(x||"");
      if (!k) continue;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
    return out;
  }


  function displayNameForRoom(r){
    const rr = String(r||"").trim();
    if (!rr) return "Elderkeep";
    const low = rr.toLowerCase();
    if (low === "elderkeep") return "Elderkeep";
    if (low === "local") return "Local";
    if (low === "balibornia") return "Balibornia";
    return rr;
  }

  let socket = null;
  let socketReady = false;

  let state = loadState(room);
  if (!state) state = makeDefaultState();
  let selectedPcId = loadSelectedPc(room) || (state.players[0]?.id || "");

  // Input buffering like phone.html
  const drafts = new Map();
  const debounceTimers = new Map();
  const dkey = (playerId, field) => `${playerId}::${field}`;

  function setDraft(playerId, field, value) {
    drafts.set(dkey(playerId, field), String(value ?? ""));
  }
  function getDraft(playerId, field, fallback) {
    const k = dkey(playerId, field);
    if (drafts.has(k)) return drafts.get(k);
    return String(fallback ?? "");
  }
  function scheduleDispatch(playerId, field, ms, fn) {
    const k = dkey(playerId, field);
    if (debounceTimers.has(k)) clearTimeout(debounceTimers.get(k));
    const t = setTimeout(() => {
      debounceTimers.delete(k);
      fn();
    }, ms);
    debounceTimers.set(k, t);
  }

  // Focus-safe render
  let focusSnap = null;
  function captureFocus() {
    const el = document.activeElement;
    if (!el) { focusSnap = null; return; }
    const id = el.id || "";
    if (!id) { focusSnap = null; return; }
    const isTextish = (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
    focusSnap = {
      id,
      isTextish,
      start: isTextish ? el.selectionStart : null,
      end: isTextish ? el.selectionEnd : null
    };
  }
  function restoreFocus() {
    if (!focusSnap) return;
    const el = document.getElementById(focusSnap.id);
    if (!el) return;
    try {
      el.focus();
      if (focusSnap.isTextish && typeof focusSnap.start === "number") {
        el.setSelectionRange(focusSnap.start, focusSnap.end);
      }
    } catch {}
  }
  function isFocused(id) {
    const el = document.getElementById(id);
    return !!el && document.activeElement === el;
  }

  // -----------------------------
  // Constants (Skills / Conditions / Abilities)
  // -----------------------------
  const ABILITIES = [
    { key: "str", label: "STR" },
    { key: "dex", label: "DEX" },
    { key: "con", label: "CON" },
    { key: "int", label: "INT" },
    { key: "wis", label: "WIS" },
    { key: "cha", label: "CHA" },
  ];

  const SKILLS = [
    { key: "athletics", name: "Athletics", ability: "str" },
    { key: "acrobatics", name: "Acrobatics", ability: "dex" },
    { key: "sleight", name: "Sleight of Hand", ability: "dex" },
    { key: "stealth", name: "Stealth", ability: "dex" },
    { key: "arcana", name: "Arcana", ability: "int" },
    { key: "history", name: "History", ability: "int" },
    { key: "investigation", name: "Investigation", ability: "int" },
    { key: "nature", name: "Nature", ability: "int" },
    { key: "religion", name: "Religion", ability: "int" },
    { key: "animal", name: "Animal Handling", ability: "wis" },
    { key: "insight", name: "Insight", ability: "wis" },
    { key: "medicine", name: "Medicine", ability: "wis" },
    { key: "perception", name: "Perception", ability: "wis" },
    { key: "survival", name: "Survival", ability: "wis" },
    { key: "deception", name: "Deception", ability: "cha" },
    { key: "intimidation", name: "Intimidation", ability: "cha" },
    { key: "performance", name: "Performance", ability: "cha" },
    { key: "persuasion", name: "Persuasion", ability: "cha" },
  ];

  const CONDITIONS = [
    "Blinded","Charmed","Deafened","Frightened","Grappled","Incapacitated","Invisible",
    "Paralyzed","Petrified","Poisoned","Prone","Restrained","Stunned","Unconscious",
    "Exhaustion","Bloodied","Marked"
  ];

  const COND_EMOJI = {
    Blinded:"🕶️", Charmed:"💘", Deafened:"🔇", Frightened:"😱", Grappled:"🤼",
    Incapacitated:"💤", Invisible:"👻", Paralyzed:"🧊", Petrified:"🗿", Poisoned:"☠️",
    Prone:"🧎", Restrained:"⛓️", Stunned:"💫", Unconscious:"😴", Exhaustion:"🥱", Bloodied:"🩸"
    , Marked:"🎯"
  };

  // Your phone keyword guide (kept compatible; can paste full SKILL_KEYWORDS later)
  const SKILL_INFO = {
    athletics:     { name:"Athletics", why:"Climbing, jumping, swimming, grappling, forcing things.", dc:"Easy 10 • Medium 15 • Hard 20" },
    acrobatics:    { name:"Acrobatics", why:"Balance, flips, tumbling, slipping through, landing safely.", dc:"Easy 10 • Medium 15 • Hard 20" },
    sleight:       { name:"Sleight of Hand", why:"Pickpocketing, palming items, subtle hand tricks.", dc:"Easy 10 • Medium 15 • Hard 20" },
    stealth:       { name:"Stealth", why:"Sneaking, hiding, moving quietly, avoiding notice.", dc:"Opposed vs Perception or DC 10/15/20" },
    arcana:        { name:"Arcana", why:"Magic theory, spells, runes, magical effects/creatures.", dc:"Easy 10 • Medium 15 • Hard 20" },
    history:       { name:"History", why:"People/places/events, old wars, ancient empires, lore.", dc:"Easy 10 • Medium 15 • Hard 20" },
    investigation: { name:"Investigation", why:"Search, deduce, find hidden details, analyze clues.", dc:"Easy 10 • Medium 15 • Hard 20" },
    nature:        { name:"Nature", why:"Plants/animals/weather, wilderness knowledge, terrain.", dc:"Easy 10 • Medium 15 • Hard 20" },
    religion:      { name:"Religion", why:"Gods, rites, undead lore, holy symbols, cults.", dc:"Easy 10 • Medium 15 • Hard 20" },
    animal:        { name:"Animal Handling", why:"Calm/train animals, read their intent.", dc:"Easy 10 • Medium 15 • Hard 20" },
    insight:       { name:"Insight", why:"Read motives, detect lies, gauge emotions.", dc:"Opposed vs Deception or DC 10/15/20" },
    medicine:      { name:"Medicine", why:"Stabilize, diagnose, treat wounds/poison.", dc:"Stabilize DC 10 • Others vary" },
    perception:    { name:"Perception", why:"Spot things, hear/notice threats, observe.", dc:"Opposed vs Stealth or DC 10/15/20" },
    survival:      { name:"Survival", why:"Track, forage, navigate, endure wilderness.", dc:"Easy 10 • Medium 15 • Hard 20" },
    deception:     { name:"Deception", why:"Lie, bluff, disguise truth.", dc:"Opposed vs Insight or DC 10/15/20" },
    intimidation:  { name:"Intimidation", why:"Threaten, pressure, frighten.", dc:"Opposed vs Insight/WIS or DC 10/15/20" },
    performance:   { name:"Performance", why:"Entertain, act, impress an audience.", dc:"Easy 10 • Medium 15 • Hard 20" },
    persuasion:    { name:"Persuasion", why:"Negotiate, convince, charm, influence politely.", dc:"Opposed or DC 10/15/20" },
  };

  const SKILL_KEYWORDS = {
  athletics: [
    "climb","scale","scramble","ascend","descend","rappel","haul up","pull up",
    "jump","long jump","high jump","leap","spring","bound","hop","clear gap",
    "vault","hurdle","mantle","clamber over","clear obstacle",
    "swim","dive","tread water","hold breath","free dive","fight current","surf",
    "grapple","wrestle","tackle","pin","restrain","bear hug","arm lock","chokehold",
    "shove","push","shoulder check","bash","knock back","knock prone","bull rush",
    "lift","hoist","heave","carry","fireman carry","drag","tow","lug","hump","schlep",
    "force","pry","yank","rip","tear","bend bars","break","smash","kick down","shoulder door",
    "brace","hold line","hold door","hold rope","steady","anchor","catch","stop fall",
    "throw","hurl","toss","sling","pitch","chuck",
    "sprint","run","dash","charge","chase","pursue",
    "endure","push through","overexert","power through"
  ],

  acrobatics: [
    "balance","steady","tightrope","walk narrow ledge","keep footing","poise",
    "tumble","somersault","cartwheel","handspring","roll","shoulder roll","forward roll",
    "flip","backflip","vault over","aerial","springboard",
    "dodge","evade","sidestep","duck","weave","bob","dip","juke",
    "slide under","slip under","duck under","squeeze under","limbo",
    "parkour","wall run","cat leap","precision jump","kong vault","tic tac",
    "land","soft landing","stick landing","recover","break fall",
    "squeeze","contort","slip through","fit through","shimmy","thread the needle",
    "swing","rope swing","grab ledge","catch yourself","hang","traverse",
    "escape grasp","slip free","wriggle free","twist away",
    "climb down gracefully","descend gracefully","drop safely"
  ],

  sleight: [
    "pickpocket","lift purse","cutpurse","dip","filch","steal","snatch",
    "palm","conceal","hide in sleeve","hide in palm","stash","secret pocket",
    "swap","switch","plant","slip into pocket","slip out","sleight of hand",
    "shuffle","deal","stack deck","marked cards","card trick","coin trick",
    "flick","vanish","produce","misdirection","fast hands",
    "lockpick","pick lock","pick a lock","bypass lock","shim lock","probe tumblers",
    "disable lock","jam lock","trip latch","unhook clasp","open clasp","undo buckle",
    "tie knot secretly","untie knot","loosen knot","slip knot",
    "lift key","copy key","take ring","remove badge","lift wallet",
    "counterfeit seal","forge signature","fake handwriting" // (still “fiddly hands” vibe)
  ],

  stealth: [
    "sneak","creep","tiptoe","stalk","prowl","skulk","shadow","tail",
    "hide","conceal","duck behind","take cover","blend in shadows","stay low",
    "quiet","silently","move silently","muffle steps","soft steps","noiseless",
    "avoid notice","stay unseen","stay hidden","keep out of sight","keep out of earshot",
    "ambush","lie in wait","set up ambush","surprise","pounce",
    "infiltrate","slip past","bypass guards","sneak past","ghost past",
    "pick a route","use cover","hug the walls","keep to alleys","stay in brush",
    "camouflage","disguise silhouette","mask scent","cover tracks","leave no trace",
    "eavesdrop","listen in","spy","recon","scout quietly",
    "hide body","stash evidence","plant yourself","freeze","hold still"
  ],

  perception: [
    "spot","notice","see","look","glance","peer","scan","survey","watch","observe",
    "hear","listen","overhear","eavesdrop","pick up sound","catch a whisper",
    "smell","scent","sniff","detect odor","taste the air",
    "feel vibration","sense movement","feel draft","feel warmth","feel tremor",
    "check traps","watch for traps","trap","tripwire","pressure plate","snare","pitfall",
    "see hidden","find hidden","hidden door","secret door","hidden compartment","false wall",
    "detect movement","notice footprints","fresh tracks","disturbed dust","scratches",
    "watcher","lookout","keep watch","stand guard","perimeter",
    "read lips","notice tell","notice twitch","notice glance",
    "count heads","track eyes","watch hands","notice weapons","notice exits",
    "notice illusion","see through illusion","spot invisibility","shimmer","distortion"
  ],

  investigation: [
    "investigate","search","search thoroughly","ransack","turn over","go through",
    "analyze","examine","inspect","scrutinize","study","assess","evaluate",
    "deduce","infer","reason","logic","piece together","connect dots","reconstruct",
    "clue","evidence","trace","residue","splatter","fibers","ash","powder",
    "secret door","hidden latch","false bottom","hidden drawer","concealed switch",
    "mechanism","contraption","device","lockworks","gear","lever","pulley",
    "trap wire","tripwire","trigger","pressure plate","poison needle","dart hole",
    "follow paper trail","ledger","accounting","records","documents","map notes",
    "decode","cipher","pattern","sequence","solve","puzzle","riddle",
    "timeline","alibi","motive chart","casework","profile",
    "experiment","test","trial","replicate","confirm","verify",
    "identify forgery","spot fake","spot tampering","tampered","altered","forged"
  ],

  insight: [
    "read","read people","read face","read expression","read body language",
    "motive","intent","goal","agenda","ulterior motive","angle",
    "lie","lying","catch lie","spot lie","truth","honesty","sincerity","genuine",
    "vibe","gut feeling","intuition","sense intent","sense fear","sense anger",
    "tell","microexpression","nervous","fidget","avoids eye contact","hesitation",
    "detect manipulation","manipulate","gaslight","deflect","stall",
    "trust","distrust","suspicious","skeptical","credibility",
    "empathy","sympathize","comfort","understand feelings","emotional read",
    "predict reaction","anticipate","what would they do","who cracks first",
    "pressure point","weakness","soft spot","buttons"
  ],

  persuasion: [
    "convince","persuade","negotiate","bargain","barter","haggle","close deal",
    "talk down","de-escalate","calm down","soothe","defuse","mediate",
    "appeal","make a case","argue","reason","logic","pitch","sell",
    "parley","diplomacy","treaty","ceasefire","truce","terms",
    "charm","flatter","compliment","butter up","schmooze","woo",
    "inspire","rally","encourage","motivate","uplift","pep talk",
    "build rapport","small talk","win over","make friends","earn trust",
    "ask nicely","request","plead","implore","entreat","appeal to mercy",
    "recruit","convince to join","get support","secure backing",
    "public speaking","speech","address crowd","orate"
  ],

  deception: [
    "lie","fib","bluff","mislead","con","scam","swindle","hoodwink",
    "fake","pretend","feign","play dumb","stall","string along",
    "disguise","mask","impersonate","pose as","fake identity","alias",
    "forge","forgery","counterfeit","fake papers","fake seal",
    "misdirect","red herring","deflect","change subject","half-truth",
    "excuse","cover story","alibi","plausible deniability",
    "bait","lure","set up","trap with words",
    "sabotage story","contradict","gaslight","confuse",
    "plant rumor","spread rumor","smear","frame",
    "stage scene","fake evidence","tamper","doctor documents"
  ],

  intimidation: [
    "scare","frighten","threaten","menace","coerce","pressure","strong-arm",
    "glare","stare down","loom","crowd","get in face",
    "shake down","extort","blackmail","force compliance",
    "growl","snarl","raise voice","yell","bark",
    "show weapon","brandish","crack knuckles","break something",
    "make example","rough up","warn","final warning",
    "dominate","assert dominance","bully","corner",
    "interrogate","grill","bad cop","push for answers"
  ],

  arcana: [
    "magic","arcane","spell","spellwork","cantrip","ritual magic","sorcery",
    "rune","runes","glyph","sigil","ward","seal","circle",
    "enchantment","illusion","evocation","conjuration","transmutation","necromancy","abjuration","divination",
    "identify spell","identify magic","detect magic","dispel","counterspell",
    "spell components","somatic","verbal","material component","focus","component pouch",
    "ley line","mana","weave","aura","resonance",
    "portal","gate","teleport","planar","dimension door","rift",
    "cursecraft","hex","charm magic","binding",
    "magic item","artifact","attunement","charges","arcane battery",
    "construct","golem","homunculus","familiar","summon",
    "magical trap","arcane lock","alarm spell","warding glyph",
    "wild magic","surge","spell mishap"
  ],

  history: [
    "remember","recall","recollect","call to mind","know","fact","context",
    "lore","legend","myth","tale","chronicle","annals","records",
    "ancient","old empire","lost kingdom","dynasty","lineage","bloodline",
    "war","battle","siege","uprising","revolt","treaty","alliance",
    "king","queen","emperor","empire","regime","monarch","crown",
    "artifact origin","provenance","where it came from","founding",
    "ruins","archaeology","dig site","relic",
    "map history","old road","ancient border","former capital",
    "famous hero","saint","villain","conqueror",
    "date","era","century","timeline","when did","what happened",
    "heraldry","banner","crest","coat of arms",
    "local history","town lore","family history","feud"
  ],

  nature: [
    "plant","plants","tree","trees","roots","vines","thorns","briar",
    "animal","beast","tracks","droppings","nest","burrow","den",
    "weather","storm","wind","rain","fog","snow","heat","cold","humidity",
    "terrain","river","ford","mountain","cave","swamp","desert","coast","tide",
    "poison plant","toxic plant","venomous","irritant","stinging","rash",
    "herb","medicinal herb","edible","forage plant","wild berries",
    "fungus","mushroom","mold","lichen","spore","mycelium",
    "wilderness","ecosystem","habitat","migration","predator","prey",
    "identify creature","identify plant","identify spoor",
    "natural hazard","quicksand","sinkhole","avalanche","rockslide",
    "constellation","stars","season","solstice","equinox"
  ],

  religion: [
    "god","gods","deity","pantheon","saint","prophet","idol",
    "holy","sacred","blessed","sanctified","hallowed","consecrated",
    "ritual","ceremony","rite","prayer","liturgy","chant","hymn",
    "temple","shrine","altar","chapel","monastery","pilgrimage",
    "undead","zombie","skeleton","wight","vampire","ghost","spirit",
    "curse","cursed","hex","blight","banish","exorcise",
    "blessing","divine favor","miracle","relic","holy symbol",
    "heresy","cult","sect","dogma","tenet","taboo",
    "afterlife","heaven","hell","underworld","judgment",
    "divine","radiant","necrotic","turn undead"
  ],

  animal: [
    "calm","soothe","tame","befriend","bond","gain trust","gentle",
    "train","teach","handle","work with","condition",
    "mount","ride","saddle","bridle","reins","spur",
    "command","heel","stay","fetch","guard","track for me",
    "feed","treat","groom","brush","clean hooves",
    "herd","corral","wrangle","drive","round up",
    "muzzle","leash","harness","yoke",
    "stop panic","settle","quiet animal","ease fear",
    "read animal","read posture","read ears","read tail",
    "avoid bite","avoid kick","approach safely"
  ],

  medicine: [
    "stabilize","triage","first aid","CPR","resuscitate",
    "heal","treat","care","bandage","wrap","dress wound","splint",
    "diagnose","assess injury","check vitals","pulse","breathing","fever",
    "poison","antidote","toxins","envenomation","venom","neutralize",
    "treat wound","clean wound","stitch","suture","cauterize",
    "set bone","reduce fracture","dislocation","reset joint",
    "stop bleeding","apply pressure","tourniquet","clot",
    "medicine kit","herbal remedy","salve","poultice","compress",
    "disease","infection","symptoms","rash","sepsis",
    "anatomy","physiology","organ","trauma","shock"
  ],

  survival: [
    "track","trail","follow tracks","follow footprints","spoor","sign",
    "forage","scavenge","gather food","hunt","fish","snare",
    "navigate","find direction","bearings","orientation","wayfinding",
    "camp","make camp","set camp","pitch tent","build shelter", "build",
    "start fire","make fire","kindle","spark","tinder",
    "find water","water source","purify water","boil water",
    "weather sense","read weather","storm coming","track storm",
    "avoid hazard","avoid quicksand","avoid thin ice","safe route",
    "climb safely","ropework","knot","tie off","anchor line",
    "signal","smoke signal","trail markers","breadcrumbs",
    "ration","conserve","travel pace","march","endurance travel"
  ],

  performance: [
    "sing","song","chant","humming","vocalize",
    "dance","waltz","jig","tango","routine","choreography",
    "act","roleplay","improv","monologue","theater","stage",
    "instrument","play instrument","lute","violin","drum","flute","pipes",
    "entertain","perform","show","spectacle","crowdwork","busk",
    "joke","comedy","standup","storytelling","tell a tale",
    "poetry","recite","orate","dramatic reading",
    "mimic","impression","voice","character voice",
    "hype up","pump up crowd","work the room","stage presence"
  ]
};

  const GEAR_SLOTS = [
    { key:"head", label:"Head", top:"10%", left:"50%" },
    { key:"neck", label:"Neck", top:"20%", left:"62%", small:true },
    { key:"cape", label:"Cape", top:"24%", left:"24%", small:true },
    { key:"top", label:"Top", top:"33%", left:"50%" },
    { key:"mainHand", label:"Main Hand", top:"44%", left:"14%", small:true },
    { key:"ranged", label:"Ranged", top:"33%", left:"14%", small:true },
    { key:"offHand", label:"Off Hand", top:"44%", left:"86%", small:true },
    { key:"shield", label:"Shield", top:"66%", left:"86%", small:true },
    { key:"ring1", label:"Ring 1", top:"52%", left:"18%", small:true },
    { key:"ring2", label:"Ring 2", top:"52%", left:"82%", small:true },
    { key:"belt", label:"Belt", top:"54%", left:"50%" },
    { key:"bottoms", label:"Bottoms", top:"64%", left:"50%" },
    { key:"boots", label:"Boots", top:"82%", left:"50%" },
  ];

  // -----------------------------
  // Utils
  // -----------------------------
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g,"&amp;")
      .replace(/</g,"&lt;")
      .replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;")
      .replace(/'/g,"&#039;");
  }

  // Render-safe HTML from SRD fields (Traits/Actions/etc).
  // Removes scripts/styles and dangerous attributes, but preserves basic formatting tags.
  function sanitizeSrdHtml(html){
    const raw = String(html ?? "");
    if (!raw) return "";
    const div = document.createElement("div");
    div.innerHTML = raw;
    div.querySelectorAll("script,style").forEach(n=>n.remove());
    div.querySelectorAll("*").forEach(el=>{
      [...el.attributes].forEach(a=>{
        const name = a.name.toLowerCase();
        const val = String(a.value||"");
        if (name.startsWith("on")) el.removeAttribute(a.name);
        if ((name==="href" || name==="src") && val.trim().toLowerCase().startsWith("javascript:")) el.removeAttribute(a.name);
      });
    });
    return div.innerHTML;
  }

  // Render monster SRD sections that may be provided as either:
  // - HTML string (SRD table-dump format)
  // - Array of objects (5e API format: actions[], special_abilities[], etc)
  // - Object (rare)
  // Returns HTML suitable for insertion into the DM Stat Block/Actions tabs.
  function renderMonsterSection(val){
    if (val == null) return "";

    // SRD table-dump format: already HTML.
    if (typeof val === "string") return sanitizeSrdHtml(val);

    // 5e API format: arrays of objects with {name, desc, ...}
    if (Array.isArray(val)) {
      if (!val.length) return "";
      const items = val.map((it)=>{
        if (!it) return "";
        if (typeof it === "string") return `<div>${escapeHtml(it)}</div>`;
        const name = it.name ? `<div style="font-weight:850;margin-bottom:4px">${escapeHtml(it.name)}</div>` : "";
        const desc = it.desc ? `<div style="opacity:.95">${escapeHtml(it.desc)}</div>` : "";

        // Helpful combat roll details when present
        const parts = [];
        if (Number.isFinite(it.attack_bonus)) parts.push(`Attack: +${it.attack_bonus}`);
        if (it.damage_dice) {
          const bonus = Number.isFinite(it.damage_bonus) && it.damage_bonus!==0 ? (it.damage_bonus>0?`+${it.damage_bonus}`:`${it.damage_bonus}`) : "";
          parts.push(`Damage: ${it.damage_dice}${bonus}`);
        }
        if (it.dc && it.dc?.dc_value) parts.push(`Save DC ${it.dc.dc_value} ${it.dc.dc_type?.name||""}`.trim());
        if (it.usage && it.usage?.type) parts.push(`Usage: ${it.usage.type}${it.usage.times?` (${it.usage.times})`:``}`);
        const meta = parts.length ? `<div class="tiny" style="margin-top:6px"><span class="k">${escapeHtml(parts.join(" · "))}</span></div>` : "";
        return `<div style="padding:10px;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,.03);margin-top:10px">${name}${desc}${meta}</div>`;
      }).join("");
      return items;
    }

    // Object: show JSON-ish text.
    try {
      return `<pre style="white-space:pre-wrap;overflow:auto;margin:0">${escapeHtml(JSON.stringify(val, null, 2))}</pre>`;
    } catch (e) {
      return `<div>${escapeHtml(String(val))}</div>`;
    }
  }

  // Convenience wrapper used in encounter panels:
  // Renders a titled block using renderMonsterSection(val) internally.
  function renderMonsterSectionTitled(title, val, emptyText = "—"){
    const html = renderMonsterSection(val);
    const has = String(html || "").trim();
    const head = `<div style="font-weight:850; letter-spacing:.02em; margin-bottom:6px">${escapeHtml(title)}</div>`;

    if (!has){
      if (emptyText == null) return "";
      return `
        <div style="margin-top:10px">
          ${head}
          <div class="hint">${escapeHtml(emptyText)}</div>
        </div>
      `;
    }

    return `
      <div style="margin-top:10px">
        ${head}
        <div style="padding:10px;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,.04);line-height:1.35">
          ${html}
        </div>
      </div>
    `;
  }

  // Convert a plain-text monster block (entered by the DM) into simple SRD-ish HTML.
  // Expected formats (per paragraph):
  //   Name: description...
  //   Name. description...
  //   Freeform text...
  function monsterTextToHtml(txt){
    const raw = String(txt||"").trim();
    if (!raw) return "";
    const paras = raw.split(/\n\s*\n+/g).map(s=>s.trim()).filter(Boolean);
    const html = paras.map(p=>{
      // single-line convenience: keep internal newlines as <br>
      const lines = p.split(/\n+/g).map(s=>s.trim()).filter(Boolean);
      const first = lines[0] || "";
      const rest = lines.slice(1).join(" ");

      // Try to split on "Name:" or "Name." for emphasis.
      let name = "";
      let desc = "";
      const m1 = first.match(/^([^:]{2,60}):\s*(.+)$/);
      const m2 = first.match(/^([^\.]{2,60})\.\s*(.+)$/);
      if (m1){
        name = m1[1];
        desc = m1[2];
      } else if (m2){
        name = m2[1];
        desc = m2[2];
      } else {
        desc = first;
      }

      if (rest) desc = (desc ? (desc + " ") : "") + rest;
      const descHtml = escapeHtml(desc).replace(/\n/g,"<br>");
      return `
        <div style="margin-top:8px">
          ${name ? `<span style="font-weight:850">${escapeHtml(name)}.</span> ` : ``}${descHtml}
        </div>
      `;
    }).join("");
    return `<div>${html}</div>`;
  }

  // Tiny helper to avoid spamming API while typing
  function debounce(fn, ms=150){
    let t = null;
    return (...args)=>{
      if (t) clearTimeout(t);
      t = setTimeout(()=>fn(...args), ms);
    };
  }
  function uid(prefix="id"){
    return `${prefix}_${Math.random().toString(36).slice(2,9)}${Date.now().toString(36).slice(2,6)}`;
  }
  function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }
  // Like clamp(), but coerces to an integer first. Used by the custom spell builder.
  function clampInt(v, a, b){
    const n = Number.parseInt(String(v ?? "").trim() || "0", 10);
    return clamp(Number.isFinite(n) ? n : 0, a, b);
  }
  function randInt(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
  function abilityMod(score){
    const s = Number(score || 10);
    return Math.floor((s - 10) / 2);
  }
  function fmtMod(m){
    const n = Number(m||0);
    return (n>=0?`+${n}`:`${n}`);
  }

  // 5e XP progression (total XP required for each level)
  const XP_TABLE = [
    { level: 1, xp: 0, pb: 2 },
    { level: 2, xp: 300, pb: 2 },
    { level: 3, xp: 900, pb: 2 },
    { level: 4, xp: 2700, pb: 2 },
    { level: 5, xp: 6500, pb: 3 },
    { level: 6, xp: 14000, pb: 3 },
    { level: 7, xp: 23000, pb: 3 },
    { level: 8, xp: 34000, pb: 3 },
    { level: 9, xp: 48000, pb: 4 },
    { level: 10, xp: 64000, pb: 4 },
    { level: 11, xp: 85000, pb: 4 },
    { level: 12, xp: 100000, pb: 4 },
    { level: 13, xp: 120000, pb: 5 },
    { level: 14, xp: 140000, pb: 5 },
    { level: 15, xp: 165000, pb: 5 },
    { level: 16, xp: 195000, pb: 5 },
    { level: 17, xp: 225000, pb: 6 },
    { level: 18, xp: 265000, pb: 6 },
    { level: 19, xp: 305000, pb: 6 },
    { level: 20, xp: 355000, pb: 6 },
  ];

  const XP_BY_LEVEL = Object.fromEntries(XP_TABLE.map(r=>[r.level, r.xp]));

  function xpToNext(level){
    const lvl = clamp(Number(level||1), 1, 20);
    const min = XP_BY_LEVEL[lvl] ?? 0;
    const next = (lvl>=20) ? min : (XP_BY_LEVEL[lvl+1] ?? min);
    return { min, next, max: (lvl>=20) };
  }

  // When XP changes, sync level to the XP table (supports leveling up AND down).
  function applyXpLevelSync(curLevel, totalXp){
    const xp = Math.max(0, Number(totalXp||0));
    // Find the highest level whose required XP is <= current XP.
    let lvl = 1;
    for (let i=20; i>=1; i--){
      const req = XP_BY_LEVEL[i];
      if (req !== undefined && xp >= req){
        lvl = i;
        break;
      }
    }
    return clamp(lvl, 1, 20);
  }

  function rollDice(expr){
    const t = String(expr||"").trim().toLowerCase();
    const m = t.match(/^(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?$/i);
    if (!m) return null;
    const n = clamp(parseInt(m[1],10)||0, 1, 100);
    const faces = clamp(parseInt(m[2],10)||0, 2, 1000);
    const mod = m[3] ? parseInt(m[3].replace(/\s+/g,""),10) : 0;
    const rolls = [];
    for (let i=0;i<n;i++) rolls.push(randInt(1,faces));
    const total = rolls.reduce((a,b)=>a+b,0) + (Number(mod)||0);
    return { n, faces, mod:Number(mod)||0, rolls, total };
  }

  function initials(name){
    const parts = String(name||"").trim().split(/\s+/g).filter(Boolean);
    if (!parts.length) return "PC";
    const a = parts[0]?.[0] || "";
    const b = parts[1]?.[0] || "";
    return (a+b || a || "PC").toUpperCase();
  }

  function avatarSvg(seed, text){
    const s = String(seed||"seed");
    let h=0;
    for (let i=0;i<s.length;i++) h = (h*31 + s.charCodeAt(i)) >>> 0;
    const hue = h % 360;
    const bg1 = `hsl(${hue},70%,55%)`;
    const bg2 = `hsl(${(hue+45)%360},70%,45%)`;
    const svg =
`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" rx="32" fill="url(#g)"/>
  <circle cx="100" cy="85" r="44" fill="rgba(255,255,255,.20)"/>
  <rect x="44" y="126" width="112" height="62" rx="30" fill="rgba(255,255,255,.18)"/>
  <text x="100" y="112" text-anchor="middle" font-size="56" font-family="system-ui, -apple-system, Segoe UI, Roboto" fill="rgba(255,255,255,.92)" font-weight="900">${escapeHtml(text)}</text>
</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  // Monster token emblems (fallback when no image URL is provided)
  // Goal: never show a blank/letter-block token for preset monsters.
  const MONSTER_EMOJI = {
    "bandit":"🗡️",
    "goblin":"👺",
    "wolf":"🐺",
    "skeleton":"💀",
    "cultist":"🕯️",
    "orc":"🪓",
    "zombie":"🧟",
    "bugbear":"🪓",
    "kobold":"🐲",
    "gnoll":"🐾",
    "spider":"🕷️",
    "giant spider":"🕷️",
    "ooze":"🟢",
    "slime":"🟢",
    "dragon":"🐉",
    "sorcerer":"✨",
    "mage":"✨",
    "wizard":"✨",
    "priest":"⛪",
    "demon":"😈",
    "devil":"😈",
    "elemental":"🌪️",
    "construct":"⚙️",
    "beast":"🐾",
  };

  function monsterBaseName(name){
    return String(name||"")
      .replace(/\s*#\d+\s*$/i, "")
      .replace(/\s*\(\d+\)\s*$/i, "")
      .replace(/\s+\d+\s*$/i, "")
      .trim();
  }

  function monsterEmojiFor(name, roleStr){
    const base = monsterBaseName(name).toLowerCase();
    if (MONSTER_EMOJI[base]) return MONSTER_EMOJI[base];
    // try partial match (e.g., "Giant Spider")
    for (const k of Object.keys(MONSTER_EMOJI)){
      if (base.includes(k)) return MONSTER_EMOJI[k];
    }
    const r = String(roleStr||"").toLowerCase();
    if (r.includes("ranged")) return "🏹";
    if (r.includes("caster") || r.includes("spell")) return "✨";
    if (r.includes("skirm")) return "🦊";
    if (r.includes("melee") || r.includes("brute")) return "🗡️";
    return "👾";
  }

  function hash32(str){
    const s = String(str||"");
    let h = 2166136261;
    for (let i=0;i<s.length;i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function monsterEmblemSvg(seed, emoji){
    const h = hash32(seed||"monster");
    const hue = Math.abs(h)%360;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <radialGradient id="g" cx="30%" cy="25%" r="80%">
      <stop offset="0" stop-color="hsla(${hue},85%,62%,.95)"/>
      <stop offset="1" stop-color="hsla(${(hue+40)%360},85%,28%,.95)"/>
    </radialGradient>
  </defs>
  <rect width="200" height="200" rx="32" fill="url(#g)"/>
  <circle cx="100" cy="92" r="56" fill="rgba(255,255,255,.16)"/>
  <text x="100" y="118" text-anchor="middle" font-size="64" font-family="system-ui, -apple-system, Segoe UI, Roboto" fill="rgba(255,255,255,.96)" font-weight="900">${escapeHtml(emoji||"👾")}</text>
</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  async function compressImageDataUrl(dataUrl, maxDim=512, quality=0.85){
    try{
      // If canvas is unavailable, fall back.
      if (typeof document === "undefined" || !document.createElement) return dataUrl;
      const img = new Image();
      const loaded = new Promise((res, rej)=>{
        img.onload = ()=>res(true);
        img.onerror = ()=>rej(new Error("Image load failed"));
      });
      img.src = dataUrl;
      await loaded;

      const w0 = img.naturalWidth || img.width || 0;
      const h0 = img.naturalHeight || img.height || 0;
      if (!w0 || !h0) return dataUrl;

      const scale = Math.min(1, maxDim / Math.max(w0, h0));
      const w = Math.max(1, Math.round(w0 * scale));
      const h = Math.max(1, Math.round(h0 * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return dataUrl;
      ctx.drawImage(img, 0, 0, w, h);

      // Use JPEG for consistent size; PNGs can be huge.
      const out = canvas.toDataURL("image/jpeg", quality);
      return (out && out.startsWith("data:image")) ? out : dataUrl;
    }catch{
      return dataUrl;
    }
  }

  function overlayColorFor(conds){
    const c = (conds||[]).map(String);
    if (c.includes("Unconscious") || c.includes("Dead")) return "rgba(255,77,109,.45)";
    if (c.includes("Bloodied")) return "rgba(255,204,102,.35)";
    if (c.includes("Poisoned")) return "rgba(0,255,180,.25)";
    if (c.includes("Stunned") || c.includes("Paralyzed")) return "rgba(124,92,255,.35)";
    if (c.length) return "rgba(255,255,255,.20)";
    return "rgba(255,255,255,.0)";
  }

  function norm(q){
    return String(q||"")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g," ")
      .replace(/\s+/g," ")
      .trim();
  }

  // Guide search: higher-capture, prefix-friendly matching.
  // - Matches full phrases and also individual words/prefixes ("bui" => "build")
  // - Avoids "locking out": generic words still allow multiple skills, while rare words get heavier weight.
  const GUIDE_INDEX = (()=>{
    const idx = {};
    const make = (arr)=> Array.from(new Set((arr||[]).map(norm).filter(Boolean)));
    const tokenSet = (phrases)=>{
      const set = new Set();
      for (const ph of phrases){
        for (const t of ph.split(" ")) if (t) set.add(t);
      }
      return set;
    };
    const prefixSet = (tokens)=>{
      const pre = new Set();
      for (const t of tokens){
        const m = Math.min(8, t.length);
        for (let i=2;i<=m;i++) pre.add(t.slice(0,i));
      }
      return pre;
    };
    for (const k of Object.keys(SKILL_INFO)){
      const phrases = make(SKILL_KEYWORDS[k]||[]);
      const tokens = tokenSet(phrases);
      idx[k] = { phrases, tokens, prefixes: prefixSet(tokens) };
    }
    return idx;
  })();

  function tokenizeQuery(q){
    const s = norm(q);
    if (!s) return [];
    return s.split(" ").filter(Boolean);
  }

  function scoreSkill(query, key){
    const q = norm(query);
    if (!q) return 0;
    const qTokens = tokenizeQuery(q);
    const info = GUIDE_INDEX[key];
    if (!info) return 0;

    let score = 0;
    // Phrase match gets big weight.
    for (const ph of info.phrases){
      if (q.includes(ph)) score += 18;
    }

    // Token and prefix matching.
    // Rare/longer tokens matter more; short/generic tokens contribute lightly.
    for (const t of qTokens){
      if (!t) continue;
      const w = (t.length>=7) ? 6 : (t.length>=5 ? 4 : (t.length>=3 ? 2 : 1));
      if (info.tokens.has(t)) score += (w + 3);
      else if (info.prefixes.has(t)) score += w;
      else {
        // substring within any phrase (useful for partial words inside phrases)
        for (const ph of info.phrases){
          if (ph.includes(t)) { score += 1; break; }
        }
      }
    }

    // Bonus for matching multi-word chunks from the query.
    if (qTokens.length>=2){
      for (let i=0;i<qTokens.length-1;i++){
        const bi = `${qTokens[i]} ${qTokens[i+1]}`;
        for (const ph of info.phrases){
          if (ph.includes(bi)) { score += 8; break; }
        }
      }
    }
    if (qTokens.length>=3){
      for (let i=0;i<qTokens.length-2;i++){
        const tri = `${qTokens[i]} ${qTokens[i+1]} ${qTokens[i+2]}`;
        for (const ph of info.phrases){
          if (ph.includes(tri)) { score += 10; break; }
        }
      }
    }

    return score;
  }

  function suggestSkills(query){
    const q = norm(query);
    if (!q) return [];
    const keys = Object.keys(SKILL_INFO);
    const ranked = keys.map(k => ({ key:k, score: scoreSkill(q, k) }))
      .filter(x => x.score > 0)
      .sort((a,b)=>b.score-a.score);

    // If nothing matches, return sensible defaults.
    if (!ranked.length) return [{key:"investigation",score:1},{key:"perception",score:1},{key:"insight",score:1}];

    // Keep ties (so a generic word like "build" doesn't lock to one skill).
    const top = ranked[0].score;
    const cut = ranked.filter(x=>x.score >= Math.max(1, top - 6));
    return cut.slice(0,3);
  }

  // -----------------------------
  // Default state
  // -----------------------------
  function displayNameForRoom(r){
    const code = String(r||"").trim();
    if (!code || code === "local") return "Elderkeep";
    if (code.toLowerCase() === "elderkeep") return "Elderkeep";
    // Make codes like "arc-2" or "stonefen_run" readable.
    return code
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (m)=>m.toUpperCase())
      .trim();
  }

  function makeDefaultState(){
    const p1 = {
      id: uid("pc"),
      name: "New PC",
      race: "",
      class: "",
      level: 1,
      xp: 0,
      hp: { typical: 10, current: 10, temp: 0 },
      armorClass: 10,
      ac: 10,
      profBonus: 2,
      abilities: { str:10, dex:10, con:10, int:10, wis:10, cha:10 },
      skillProfs: {},
      conditions: [],
      resources: [],
      spellcasting: { slots:{}, cantrips:[], spells:[] },
      gear: {},
      itemsText: "",
      avatarSeed: "pcseed"
    };
    return {
      meta: { room, updatedAt: new Date().toISOString(), location: "—", campaignName: displayNameForRoom(room) },
      notes: { shared: "" },
      players: [p1],
      encounter: { entries: [], activeId: null }
    };
  }

  // -----------------------------
  // Storage helpers
  // -----------------------------
  function keyState(r){ return `elderkeep_state_${String(r||"local")}`; }
  function keyRole(){ return "elderkeep_role"; }
  function keyRoom(){ return "elderkeep_room"; }
  function keySel(r){ return `elderkeep_selectedPc_${String(r||"local")}`; }

  function saveState(r, s){
    try { localStorage.setItem(keyState(r), JSON.stringify(s)); } catch {}
  }
  function loadState(r){
    try {
      const raw = localStorage.getItem(keyState(r));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch { return null; }
  }
  function saveRole(v){
    try { localStorage.setItem(keyRole(), v); } catch {}
  }
  function loadRole(){
    const v = (localStorage.getItem(keyRole())||"player").toLowerCase();
    return (v==="dm") ? "dm" : "player";
  }
  function saveRoom(v){
    try { localStorage.setItem(keyRoom(), v); } catch {}
  }
  function loadRoom(){
    return (localStorage.getItem(keyRoom())||"").trim();
  }
  function saveSelectedPc(r, id){
    try { localStorage.setItem(keySel(r), String(id||"")); } catch {}
  }
  function loadSelectedPc(r){
    try { return (localStorage.getItem(keySel(r))||"").trim(); } catch { return ""; }
  }


  // -----------------------------
  // Legacy bootstrap (import saved characters from elderkeeptracker copy)
  // -----------------------------
  function hasLocalStateForRoom(r){
    try { return !!localStorage.getItem(keyState(r)); } catch { return false; }
  }

  function migrateLegacyState(legacy){
    // Accept elderkeeptracker's state.json shape and map to this app's expectations.
    if (!legacy || typeof legacy !== "object") return null;
    const out = sanitizeState({
      meta: legacy.meta || {},
      players: Array.isArray(legacy.players) ? legacy.players : [],
      encounter: legacy.encounter || { entries: [], activeId: null }
    });

    out.players = (out.players || []).map((p)=>{
      if (!p || typeof p !== "object") return null;
      const hpIn = (p.hp && typeof p.hp === "object") ? p.hp : {};
      const typical = Number(hpIn.typical ?? hpIn.max ?? 10);
      const current = Number(hpIn.current ?? typical);
      const temp = Number(hpIn.temp ?? 0);

      const abilities = (p.abilities && typeof p.abilities === "object") ? p.abilities : {};

      const spellcasting = (p.spellcasting && typeof p.spellcasting === "object") ? p.spellcasting : {};
      if (!spellcasting.slots) spellcasting.slots = {};
      if (!Array.isArray(spellcasting.cantrips)) spellcasting.cantrips = [];
      if (!Array.isArray(spellcasting.spells)) spellcasting.spells = [];

      const migrated = {
        ...p,
        // Normalize fields this app uses
        class: String(p.class ?? ""),
        race: String(p.race ?? ""),
        level: Number(p.level ?? 1),
        xp: Number(p.xp ?? 0),
        profBonus: Number(p.profBonus ?? p.prof ?? 2),
        armorClass: Number(p.armorClass ?? p.ac ?? 10),
        ac: Number(p.ac ?? p.armorClass ?? 10),
        hp: { typical, current, temp },
        abilities: {
          str: Number(abilities.str ?? 10),
          dex: Number(abilities.dex ?? 10),
          con: Number(abilities.con ?? 10),
          int: Number(abilities.int ?? 10),
          wis: Number(abilities.wis ?? 10),
          cha: Number(abilities.cha ?? 10),
        },
        skillProfs: (p.skillProfs && typeof p.skillProfs === "object") ? p.skillProfs : (p.skillProficiencies || {}),
        conditions: Array.isArray(p.conditions) ? p.conditions : [],
        resources: Array.isArray(p.resources) ? p.resources : [],
        gear: (p.gear && typeof p.gear === "object") ? p.gear : {},
        itemsText: String(p.itemsText ?? ""),
        spellcasting,
      };
      return migrated;
    }).filter(Boolean);

    // Ensure room fields
    out.ui = out.ui || {};
    out.ui.room = String(out.ui.room || out.meta.room || room || "local").trim() || "local";
    out.meta = out.meta || {};
    out.meta.room = out.ui.room;

    return out;
  }

  async function bootstrapLegacyIfNeeded(){
    // DM1restart migration:
    // If the user previously used single-campaign mode (room "local") and we
    // now default to "elderkeep", carry that state forward so the 6 PCs remain.
    try{
      if (String(room).toLowerCase() === "elderkeep" && !hasLocalStateForRoom(room)){
        const old = loadState("local");
        const pcs = Array.isArray(old?.players) ? old.players : [];
        const hasNamed = pcs.some(p => ["mitch","gabi","splon","ruby","robryn","angala","anjali"].some(n =>
          String(p?.name||"").toLowerCase().includes(n)
        ));
        if (old && hasNamed){
          const migrated = sanitizeState(old);
          migrated.ui = migrated.ui || {};
          migrated.ui.room = room;
          migrated.meta = migrated.meta || {};
          migrated.meta.room = room;
          if (!String(migrated.meta.campaignName||"").trim()) migrated.meta.campaignName = displayNameForRoom(room);
          saveState(room, migrated);
          const firstId = migrated.players?.[0]?.id || "";
          saveSelectedPc(room, firstId);
          state = migrated;
          selectedPcId = firstId;
          return true;
        }
      }
    }catch{}

    // Bootstrap legacy characters if:
    // - there is no saved local state for this room, OR
    // - the saved state looks like an empty/default placeholder (e.g., only "New PC")
    let shouldBootstrap = !hasLocalStateForRoom(room);

    if (!shouldBootstrap) {
      const local = loadState(room);
      const pcs = Array.isArray(local?.players) ? local.players : [];
      const looksDefault =
        (pcs.length === 0) ||
        (pcs.length === 1 && String(pcs[0]?.name || "").toLowerCase().includes("new pc"));
      // Also bootstrap if saved state is missing expected named PCs
      const hasNamed = pcs.some(p => ["mitch","gabi","splon","gorbs","ruby","robryn","angala","anjali"].some(n =>
        String(p?.name || "").toLowerCase().includes(n)
      ));
      if (looksDefault && !hasNamed) shouldBootstrap = true;
    }

    if (!shouldBootstrap) return false;

    // Before pulling in legacy ./state.json, check whether the server already has
    // a persisted room snapshot. This is important when you're refreshing on a
    // different device/browser (no localStorage), but you still want the last
    // known conditions/notes/etc. rather than the baked-in defaults.
    try {
      const rs = await fetch(`/api/state?room=${encodeURIComponent(room)}`, { cache: 'no-store' });
      if (rs.ok) {
        const js = await rs.json();
        if (js && js.ok && js.state && typeof js.state === 'object') {
          state = sanitizeState(js.state);
          if (!selectedPcId || !playerById(selectedPcId)) {
            selectedPcId = state.players[0]?.id || "";
          }
          saveSelectedPc(room, selectedPcId);
          saveState(room, state);
          return true;
        }
      }
    } catch {}

    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      const legacy = data && data.state;
      const migrated = migrateLegacyState(legacy);
      if (!migrated || !Array.isArray(migrated.players) || migrated.players.length === 0) return false;

      state = migrated;
      // If we don't have a selected PC yet, pick the first.
      if (!selectedPcId || !playerById(selectedPcId)) {
        selectedPcId = state.players[0]?.id || "";
      }
      saveSelectedPc(room, selectedPcId);
      saveState(room, state);
      return true;
    } catch {
      return false;
    }
  }

  
  // -----------------------------
  // Monster Library (SRD 5e) — DM add-monster helper
  // -----------------------------

  // Lightweight entries for dropdown + quick add.
  let MONSTER_PRESETS = [];
  let MONSTER_PRESETS_BY_KEY = {};
  let CURRENT_MONSTER_FULL = null;

  async function loadMonsterMeta(){
    if (!mTypeFilter && !mCrFilter) return;
    try{
      const r = await fetch("/api/monsters/meta", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      const meta = j?.meta;
      if (mTypeFilter && meta?.types){
        const opts = ['<option value="">All Types</option>'].concat(
          meta.types.map(t=>`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`)
        );
        mTypeFilter.innerHTML = opts.join("");
      }
      if (mCrFilter && meta?.crs){
        const opts = ['<option value="">All CR</option>'].concat(
          meta.crs.map(c=>`<option value="${escapeHtml(c)}">CR ${escapeHtml(c)}</option>`)
        );
        mCrFilter.innerHTML = opts.join("");
      }
    }catch{}
  }

  function monsterOptionLabel(m){
    const cr = (m.cr===null||m.cr===undefined||m.cr==="") ? "?" : m.cr;
    const type = m.type || "";
    const ac = (m.ac===null||m.ac===undefined||m.ac==="") ? "?" : m.ac;
    const hp = (m.hp===null||m.hp===undefined||m.hp==="") ? "?" : m.hp;
    return `${m.name} • CR ${cr} • ${type} • AC ${ac} • HP ${hp}`;
  }

  function renderMonsterSearchResults(results){
    if (!mSearchResults) return;
    const q = String(mSearch?.value || "").trim();
    if (!q){
      mSearchResults.innerHTML = "";
      return;
    }
    if (!Array.isArray(results) || !results.length){
      mSearchResults.innerHTML = `<div class="hint">No matches for <b>${escapeHtml(q)}</b> in the current SRD file.</div>`;
      return;
    }
    const top = results.slice(0, 12);
    const rows = top.map(m=>{
      const cr = (m.cr===null||m.cr===undefined||m.cr==="") ? "?" : m.cr;
      const type = m.type || "";
      return `
        <div class="row" style="justify-content:space-between;align-items:center;gap:10px;margin:6px 0">
          <div style="min-width:0">
            <div style="font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(m.name||m.key)}</div>
            <div class="tiny">CR ${escapeHtml(cr)} • ${escapeHtml(type)}</div>
          </div>
          <button class="btn" data-mpick="${escapeHtml(m.key)}" style="flex:0 0 auto">Use</button>
        </div>
      `;
    }).join("");
    mSearchResults.innerHTML = `<div class="hint">Matches</div>${rows}${results.length>top.length?`<div class="tiny">Showing ${top.length} of ${results.length} matches…</div>`:""}`;
  }

  async function refreshMonsterPresetList(){
    if (!mPreset) return;
    const q = (mSearch?.value || "").trim();
    const type = (mTypeFilter?.value || "").trim();
    const cr = (mCrFilter?.value || "").trim();

    try{
      const url = new URL(window.location.origin + "/api/monsters/search");
      if (q) url.searchParams.set("q", q);
      if (type) url.searchParams.set("type", type);
      if (cr) url.searchParams.set("cr", cr);
      url.searchParams.set("limit", "200");

      const r = await fetch(url.toString(), { cache: "no-store" });
      if (!r.ok) throw new Error("monster search failed");
      const j = await r.json();
      const results = Array.isArray(j?.results) ? j.results : [];

      renderMonsterSearchResults(results);

      MONSTER_PRESETS = results;
      MONSTER_PRESETS_BY_KEY = {};
      results.forEach(m=>{ if (m?.key) MONSTER_PRESETS_BY_KEY[m.key] = m; });

      const opts = ['<option value="">— Custom —</option>'].concat(
        results.map(m=>`<option value="${escapeHtml(m.key)}">${escapeHtml(monsterOptionLabel(m))}</option>`)
      );
      mPreset.innerHTML = opts.join("");
    }catch{
      MONSTER_PRESETS = [];
      MONSTER_PRESETS_BY_KEY = {};
      mPreset.innerHTML = '<option value="">— Custom —</option>';
      renderMonsterSearchResults([]);
    }
  }

  async function loadMonsterPresets(){
    await loadMonsterMeta();
    await refreshMonsterPresetList();

    // Wire search/filter events (robust across mobile browsers).
    if (mSearch && !mSearch.dataset.bound){
      const fn = debounce(refreshMonsterPresetList, 150);
      mSearch.addEventListener("input", fn);
      mSearch.addEventListener("keyup", fn);
      mSearch.dataset.bound = "1";
    }
    if (mTypeFilter && !mTypeFilter.dataset.bound){
      mTypeFilter.addEventListener("change", refreshMonsterPresetList);
      mTypeFilter.dataset.bound = "1";
    }
    if (mCrFilter && !mCrFilter.dataset.bound){
      mCrFilter.addEventListener("change", refreshMonsterPresetList);
      mCrFilter.dataset.bound = "1";
    }

    // Click-to-apply preset from live search results
    if (mSearchResults && !mSearchResults.dataset.bound){
      mSearchResults.addEventListener("click", (ev)=>{
        const t = ev.target;
        const btn = t && t.closest ? t.closest("[data-mpick]") : null;
        const key = btn ? String(btn.getAttribute("data-mpick")||"").trim() : "";
        if (!key) return;
        if (mPreset) {
          mPreset.value = key;
          if (typeof mPreset.onchange === "function") mPreset.onchange();
        }
      });
      mSearchResults.dataset.bound = "1";
    }
  }

// -----------------------------
  // Socket / Sync
  // -----------------------------
    // -----------------------------
  // Elderkeep: Socket / Sync (single source of truth)
  // -----------------------------
  function connectSocket(){
    try {
      socket = io();
    } catch (err) {
      socket = null;
      socketReady = false;
      setConnStatus("offline/local");
      return;
    }

    socket.on("connect", () => {
      socketReady = true;
      setConnStatus("connected");
      // Only join a room after the user has selected a campaign on the landing page.
      if (campaignEntered) joinRoom(room);
    });

    socket.on("disconnect", () => {
      socketReady = false;
      setConnStatus("offline/local");
    });

    // Optional: server confirms room
    socket.on("elderkeep:room", (r) => {
      const next = String(r || "local").trim() || "local";
      room = next;
      saveRoom(room);
      if (roomLabel) roomLabel.textContent = room;

      state = sanitizeState(state);
      state.ui.room = room;
      state.meta.room = room;
      saveState(room, state);

      render();
    });

    // Primary sync channel (matches server.js forwarding)
    socket.on("elderkeep:state", (s) => {
      if (!s || typeof s !== "object") return;

      const incoming = sanitizeState(s);
      const incomingRoom = String(incoming?.ui?.room || incoming?.meta?.room || "").trim();

      // Prefer the newest state.
      // This prevents older server-saved state (e.g., baked-in default conditions)
      // from overwriting a more recent local edit after refresh.
      const parseTs = (x)=>{
        const t = Date.parse(String(x||""));
        return Number.isFinite(t) ? t : 0;
      };
      const incomingTs = parseTs(incoming?.meta?.updatedAt);
      const currentTs  = parseTs(state?.meta?.updatedAt);
      if (currentTs && incomingTs && incomingTs < currentTs) {
        // Ignore stale update.
        return;
      }

      // Safety: only accept room changes if we are still "local"
      if (incomingRoom && incomingRoom !== room && room === "local") {
        room = incomingRoom;
        saveRoom(room);
        if (roomLabel) roomLabel.textContent = room;
      }

      state = incoming;
      saveState(room, state);
      render();
    });
  }


  function joinRoom(nextRoom){
    room = String(nextRoom||"local").trim() || "local";
    saveRoom(room);
    roomLabel.textContent = room;
    if (dashName){
      const nm = String(state?.meta?.campaignName||'').trim() || (room!=='local' ? displayNameForRoom(room) : 'Elderkeep');
      dashName.textContent = nm;
      try{ document.title = nm + ' Dashboard'; }catch(e){}
    }

    // load local state for that room (so switching rooms doesn't blow away offline content)
    const local = loadState(room);
    if (local) {
      state = sanitizeState(local);
    } else {
      // New campaign / first time in this room: start fresh rather than carrying
      // over the previous campaign's characters.
      state = sanitizeState(makeDefaultState());
      state.ui = state.ui || {};
      state.ui.room = room;
      state.meta = state.meta || {};
      state.meta.room = room;
      if (!String(state.meta.campaignName||"").trim()) state.meta.campaignName = displayNameForRoom(room);
      saveState(room, state);
    }
    selectedPcId = loadSelectedPc(room) || (state.players[0]?.id || "");
    saveSelectedPc(room, selectedPcId);

    syncLabel.textContent = socketReady ? "socket" : "local";
    setConnStatus(socketReady ? "connected" : "offline/local");

   if (socketReady && socket){
  try { socket.emit("elderkeep:join", { room }); } catch {}
}

    render();

    // Refresh per-campaign NPC library
    try { refreshNPCs(); } catch {}

    render();
  }

  function setConnStatus(txt){
    connStatus.textContent = txt;
    syncLabel.textContent = socketReady ? "socket" : "local";
  }

  // -----------------------------
  // Campaign landing
  // -----------------------------
  function renderCampaignOptions(){
    if (!campaignSelect) return;

    // Combine local + server campaign lists, then hard-filter to the two supported campaigns.
    const combined = []
      .concat(loadCampaigns() || [])
      .concat(serverCampaigns || [])
      .concat(["Balibornia","local"])
      .map(canonicalizeRoomCode)
      .filter(Boolean);

    const uniq = dedupeKeepOrder(combined);

    // Persist the cleaned list so the menu stays clean.
    saveCampaigns(uniq);

    const last = canonicalizeRoomCode(getLastCampaign()) || "local";
    campaignSelect.innerHTML = uniq.length
      ? uniq.map(r=>`<option value="${escapeHtml(r)}">${escapeHtml(displayNameForRoom(r))}</option>`).join("")
      : `<option value="local">Local</option>`;

    const pick = uniq.includes(last) ? last : (uniq[0] || "local");
    campaignSelect.value = pick;
  }

  function showLanding(){
    if (landing) landing.classList.remove("hidden");
    // Render quickly from local cache, then refresh from server and re-render.
    renderCampaignOptions();
    (async ()=>{
      await fetchServerCampaigns();
      renderCampaignOptions();
    })();
  }

  function hideLanding(){
    if (landing) landing.classList.add("hidden");
  }

  function enterCampaign(nextRoom){
    const r = String(nextRoom||"").trim() || "local";
    // Persist campaigns list + last-used campaign
    const list = loadCampaigns();
    if (r && r !== "local") list.unshift(r);
    saveCampaigns(list);
    setLastCampaign(r);

    campaignEntered = true;
    room = r;
    saveRoom(room);
    if (roomInput) roomInput.value = room;
    if (roomLabel) roomLabel.textContent = room;
    hideLanding();

    // Touch server storage so newly-created campaigns appear on other devices immediately.
    if (r && r !== "local") {
      (async ()=>{
        try { await fetch(`/api/campaigns/${encodeURIComponent(r)}/touch`, { method:"POST" }); } catch {}
      })();
    }

    joinRoom(room);
  }

  // -----------------------------
  // Dispatch (emit + local reducer)
  // -----------------------------
  function dispatch(action){
    // optimistic local apply
    state = reducer(state, action);
    state.meta = state.meta || {};
    state.meta.updatedAt = new Date().toISOString();
    state.meta.room = room;
    saveState(room, state);

    // emit to server (multiple aliases for compatibility)
    if (socketReady && socket){
  // ensure room is included where server expects it
  state = sanitizeState(state);
  state.ui.room = room;
  state.meta.room = room;
console.log("[emit elderkeep:state]", room, "players:", state.players?.length, "enc:", state.encounter?.entries?.length);

  try { socket.emit("elderkeep:state", state); } catch {}
}


    render();
  }

  function sanitizeState(s){
  const out = s && typeof s === "object" ? s : makeDefaultState();

  out.meta = out.meta || { room, updatedAt:new Date().toISOString(), location:"—" };
  // Campaign display name (editable by players)
  if (typeof out.meta.campaignName !== 'string') out.meta.campaignName = String(out.meta.campaignName ?? out.meta.campaignTitle ?? '');
  out.meta.campaignName = String(out.meta.campaignName||'').trim();
  const roomGuess = String(out.meta.room || room || 'local').trim() || 'local';
  if (!out.meta.campaignName) out.meta.campaignName = (roomGuess !== 'local') ? roomGuess : 'Elderkeep';
  out.players = Array.isArray(out.players) ? out.players : [];
  out.encounter = out.encounter || { entries: [], activeId: null };
  out.encounter.entries = Array.isArray(out.encounter.entries) ? out.encounter.entries : [];
  out.notes = out.notes && typeof out.notes==="object" ? out.notes : { shared:"" };
  if (typeof out.notes.shared !== "string") out.notes.shared = String(out.notes.shared ?? "");

  // IMPORTANT: keep server.js compatible (it expects state.ui.room)
  out.ui = out.ui && typeof out.ui === "object" ? out.ui : {};
  out.ui.room = String(out.ui.room || out.meta.room || room || "local").trim() || "local";
  out.ui.mapUrl = (typeof out.ui.mapUrl === "string" && out.ui.mapUrl.startsWith("data:image")) ? out.ui.mapUrl : "";

  // normalize player resources so socket toggles work even if older state had no ids
  const slug = (s)=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
  for (const p of (out.players||[])){
    // New in v22: allow a PC to be marked as "away" (muted / excluded from encounter)
    p.away = !!p.away;
    const pi = Number(p.initiative);
    p.initiative = Number.isFinite(pi) ? pi : (p.initiative==null ? null : Number.isFinite(Number(p.initiative)) ? Number(p.initiative) : null);
    if (!Array.isArray(p.conditions)) p.conditions = [];

    p.resources = Array.isArray(p.resources) ? p.resources : [];
    // assign stable ids
    p.resources = p.resources.map(r=>{
      const rr = (r && typeof r==="object") ? r : { name:String(r||"") };
      const nm = String(rr.name||"").trim();
      const id = String(rr.id||"").trim() || (nm ? `res_${slug(nm)}` : uid("res"));
      const max = Number(rr.max ?? rr.count ?? rr.total ?? 0);
      const used = Number(rr.used ?? 0);
      return Object.assign({ id, name:nm, max:Math.max(0,max), used:clamp(used,0,Math.max(0,max)) }, rr, { id });
    });

    // add a few common feature toggles if missing (so the sockets exist + save)
    const pname = String(p.name||"").toLowerCase();
    const has = (needle)=>p.resources.some(r=>String(r.name||"").toLowerCase()===needle);
    const ensure = (name, max=1)=>{ if (!has(name.toLowerCase())) p.resources.push({ id:`res_${slug(name)}`, name, max, used:0 }); };

    if (pname.includes("splon")){
      ensure("Rage", 1);
      ensure("Clouds Jaunt", 1);
    }
    if (pname.includes("gorbs")){
      ensure("Nimble Escape", 1);
    }
    if (pname.includes("robr") || pname.includes("robrryn") || pname.includes("robryn") || pname.includes("robrryn")){
      ensure("Hunter's Mark", 1);
    }
  }

  return out;
}


  function playerById(id){
    return (state.players||[]).find(p=>String(p.id)===String(id)) || null;
  }
  function entryById(id){
    return (state.encounter?.entries||[]).find(e=>String(e.id)===String(id)) || null;
  }
  function entryByPlayer(playerId){
    return (state.encounter?.entries||[]).find(e=>e.type==="player" && String(e.ref)===String(playerId)) || null;
  }

  // Player-visible monster card (DM-configurable)
  function monsterPlayerView(ent){
    const pv = (ent && ent.playerView && typeof ent.playerView==="object") ? ent.playerView : {};
    const out = {
      enabled: !!pv.enabled,
      ac: (pv.ac===undefined || pv.ac===null || pv.ac==="") ? null : Number(pv.ac),
      showConditions: (pv.showConditions!==false),
      resistances: String(pv.resistances||"").trim(),
      traits: String(pv.traits||"").trim(),
    };
    if (Number.isNaN(out.ac)) out.ac = null;
    return out;
  }

  function renderMonsterPlayerCard(ent, compact=false){
    const pv = monsterPlayerView(ent);
    if (!pv.enabled){
      return `<div class="hint" style="margin-top:${compact?6:10}px">No monster details revealed yet.</div>`;
    }
    const conds = pv.showConditions ? (condListForDisplay(ent) || []) : [];
    const condStr = conds.join(", ");
    const acVal = (pv.ac!=null) ? pv.ac : (ent?.ac ?? ent?.armorClass ?? "—");
    const res = pv.resistances || "—";
    const traits = pv.traits || "—";
    return `
      <div class="card" style="margin-top:${compact?6:10}px">
        <div class="meta">
          <div class="sub">AC <span class="k">${escapeHtml(acVal)}</span></div>
          <div class="sub">Conditions: <span class="k">${conds.length ? escapeHtml(condStr) : "—"}</span></div>
          <div class="sub" style="margin-top:8px">Resistances</div>
          <div class="hint">${escapeHtml(res)}</div>
          <div class="sub" style="margin-top:8px">Traits</div>
          <div class="hint">${escapeHtml(traits)}</div>
        </div>
      </div>
    `;
  }

  function openPlayerMonsterModal(entryId){
    const ent = entryById(entryId);
    if (!ent || ent.type!=="monster") return;
    openModal(ent.name || "Monster", `
      <div class="hint">Player view</div>
      ${renderMonsterPlayerCard(ent, false)}
    `);
  }

  // -----------------------------
  // Reducer (implements phone actions + DM encounter actions)
  // -----------------------------
  function reducer(s, a){
    const st = sanitizeState(structuredCloneSafe(s));
    const type = a?.type || "";

    // ---- UI
    if (type==="UI_SET_BACKGROUND"){
      st.ui = st.ui || {};
      st.ui.backgroundUrl = String(a.url||"");
      // mirror into meta for compatibility
      st.meta = st.meta || {};
      st.meta.backgroundUrl = st.ui.backgroundUrl;
      return st;
    }


    if (type==="UI_SET_MAP"){
      st.ui = st.ui || {};
      st.ui.mapUrl = (a.url && String(a.url).startsWith("data:image")) ? String(a.url) : "";
      return st;
    }

    if (type==="UI_SET_ENC_SELECTED"){
      st.ui = st.ui || {};
      st.ui.encSelectedId = a.entryId ? String(a.entryId) : null;
      // UX: selecting a combatant should bring you back to the per-turn/inspect view.
      st.ui.encSubTab = "active";
      return st;
    }

    if (type==="UI_SET_PLAYER_MONSTER_INSPECT"){
      st.ui = st.ui || {};
      st.ui.playerMonsterInspectId = a.entryId ? String(a.entryId) : null;
      return st;
    }


    if (type==="UI_SET_ENCOUNTER_SUBTAB"){
      st.ui = st.ui || {};
      const v = String(a.subtab||"active");
      st.ui.encSubTab = (v==="deck") ? "deck" : "active";
      return st;
    }

    if (type==="META_SET_CAMPAIGN_NAME"){
      st.meta = st.meta || {};
      st.meta.campaignName = String(a.name||"").trim();
      if (!st.meta.campaignName){
        const roomGuess = String(st.meta.room || room || "local").trim() || "local";
        st.meta.campaignName = (roomGuess!=="local") ? roomGuess : "Elderkeep";
      }
      return st;
    }

    if (type==="PLAYER_SET_AWAY"){
      const pid = String(a.playerId||"");
      const away = !!a.away;
      for (let i=0;i<(st.players||[]).length;i++){
        if (String(st.players[i].id)===pid){
          st.players[i].away = away;
          break;
        }
      }
      // If a PC is marked away, remove from the encounter lineup (but keep them in party, faded).
      if (away){
        st.encounter.entries = (st.encounter.entries||[]).filter(e=>!(e.type==="player" && String(e.ref)===pid));
        if (st.encounter.activeId){
          const exists = (st.encounter.entries||[]).some(e=>String(e.id)===String(st.encounter.activeId));
          if (!exists){
            const first = (st.encounter.entries||[]).find(x=>!x.dead) || st.encounter.entries[0];
            st.encounter.activeId = first?.id || null;
          }
        }
      }
      return st;
    }



    // ---- helpers
    const updPlayer = (playerId, fn) => {
      const pid = String(playerId||"");
      const idx = (st.players||[]).findIndex(p=>String(p.id)===pid);
      if (idx < 0) return;
      const p = st.players[idx];
      const next = fn(structuredCloneSafe(p)) || p;
      st.players[idx] = next;
    };

    const updEntry = (entryId, fn) => {
      const id = String(entryId||"");
      const idx = (st.encounter.entries||[]).findIndex(e=>String(e.id)===id);
      if (idx < 0) return;
      const e = st.encounter.entries[idx];
      st.encounter.entries[idx] = fn(structuredCloneSafe(e)) || e;
    };

    // ---- Character creation/deletion (aliases)
    if (type==="PLAYER_CREATE" || type==="PLAYER_ADD"){
      const p = a.player;
      if (p && typeof p === "object"){
        const np = structuredCloneSafe(p);
        np.id = np.id || uid("pc");
        st.players.push(np);
      }
      return st;
    }
    if (type==="PLAYER_DELETE" || type==="PLAYER_REMOVE"){
      const pid = String(a.playerId || a.id || "");
      if (!pid) return st;
      st.players = (st.players||[]).filter(p=>String(p.id)!==pid);
      // also remove from encounter
      st.encounter.entries = (st.encounter.entries||[]).filter(e=>!(e.type==="player" && String(e.ref)===pid));
      if (st.encounter.activeId && String(st.encounter.activeId)===pid) st.encounter.activeId = null;
      return st;
    }

    // ---- Updates
    if (type==="PLAYER_UPDATE"){
      const pid = a.playerId;
      const changes = a.changes || {};
      updPlayer(pid, (p)=>{
        const next = Object.assign({}, p, changes);
        // keep redundant ac/armorClass sync
        if (("armorClass" in changes) && !("ac" in changes)) next.ac = changes.armorClass;
        if (("ac" in changes) && !("armorClass" in changes)) next.armorClass = changes.ac;
        return next;
      });
      return st;
    }

    if (type==="PLAYER_SET_HP"){
      const pid = a.playerId;
      const hpPatch = a.hp || {};
      updPlayer(pid, (p)=>{
        const hp = Object.assign({}, p.hp || {}, hpPatch);
        // normalize
        hp.current = Number(hp.current ?? p.hp?.current ?? 0);
        hp.temp = Number(hp.temp ?? p.hp?.temp ?? 0);
        hp.typical = Number(hp.typical ?? p.hp?.typical ?? 0);
        return Object.assign({}, p, { hp });
      });
      return st;
    }

    if (type==="PLAYER_SET_XP"){
      const pid = a.playerId;
      updPlayer(pid, (p)=>{
        const xp = Math.max(0, Number(a.xp ?? p.xp ?? 0));
        const lvl = applyXpLevelSync(p.level ?? 1, xp);
        return Object.assign({}, p, { xp, level: lvl });
      });
      return st;
    }

    if (type==="PLAYER_ADD_XP"){
      const pid = a.playerId;
      const d = Number(a.delta||0);
      updPlayer(pid, (p)=>{
        const xp = Math.max(0, Number(p.xp||0) + d);
        const lvl = applyXpLevelSync(p.level ?? 1, xp);
        return Object.assign({}, p, { xp, level: lvl });
      });
      return st;
    }

    // ---- Slots
    if (type==="PLAYER_SLOTS_SET_MAX"){
      const pid = a.playerId;
      const lvl = String(a.level||"1");
      const max = Number(a.max||0);
      updPlayer(pid, (p)=>{
        const sc = structuredCloneSafe(p.spellcasting || { slots:{}, cantrips:[], spells:[] });
        sc.slots = sc.slots || {};
        const cur = sc.slots[lvl] || { max:0, used:0 };
        sc.slots[lvl] = { max: Math.max(0,max), used: Math.min(cur.used||0, Math.max(0,max)) };
        return Object.assign({}, p, { spellcasting: sc });
      });
      return st;
    }

    if (type==="PLAYER_SLOTS_TOGGLE_USED"){
      const pid = a.playerId;
      const lvl = String(a.level||"1");
      const idx = Number(a.index||0);
      updPlayer(pid, (p)=>{
        const sc = structuredCloneSafe(p.spellcasting || { slots:{}, cantrips:[], spells:[] });
        sc.slots = sc.slots || {};
        const cur = sc.slots[lvl] || { max:0, used:0 };
        const max = Number(cur.max||0);
        let used = Number(cur.used||0);
        if (idx < 0 || idx >= max) return p;
        // toggle: if idx < used => set used=idx, else used=idx+1
        used = (idx < used) ? idx : (idx + 1);
        used = clamp(used, 0, max);
        sc.slots[lvl] = { max, used };
        return Object.assign({}, p, { spellcasting: sc });
      });
      return st;
    }

    // ---- Resources sockets
    if (type==="PLAYER_RESOURCE_SET_MAX"){
      const pid = a.playerId;
      const rid = String(a.resourceId||"");
      const max = Number(a.max||0);
      updPlayer(pid, (p)=>{
        const res = Array.isArray(p.resources) ? structuredCloneSafe(p.resources) : [];
        const i = res.findIndex(r=>String(r.id)===rid);
        if (i<0){
          res.push({ id: rid || uid("res"), name: rid || "Resource", emoji:"•", per:"", max:Math.max(0,max), used:0, notes:"" });
        } else {
          res[i].max = Math.max(0,max);
          res[i].used = Math.min(Number(res[i].used||0), res[i].max);
        }
        return Object.assign({}, p, { resources: res });
      });
      return st;
    }

    if (type==="PLAYER_RESOURCE_TOGGLE_USED"){
      const pid = a.playerId;
      const rid = String(a.resourceId||"");
      const idx = Number(a.index||0);
      updPlayer(pid, (p)=>{
        const res = Array.isArray(p.resources) ? structuredCloneSafe(p.resources) : [];
        const i = res.findIndex(r=>String(r.id)===rid);
        if (i<0) return p;
        const max = Number(res[i].max||0);
        let used = Number(res[i].used||0);
        if (idx < 0 || idx >= max) return p;
        used = (idx < used) ? idx : (idx + 1);
        used = clamp(used, 0, max);
        res[i].used = used;
        return Object.assign({}, p, { resources: res });
      });
      return st;
    }

    // ---- Spells
    if (type==="PLAYER_ADD_SPELL_CUSTOM"){
      const pid = a.playerId;
      const spIn = a.spell;
      if (!spIn || typeof spIn !== "object") return st;

      // Normalize token fields so custom spells persist + behave like library spells.
      const sp = Object.assign({}, spIn);
      if (!sp.id) sp.id = uid("spell");
      if (!sp.key) sp.key = sp.id; // stable identifier used by Details/Remove + re-render
      sp.level = clamp(Number(sp.level||0), 0, 9);

      updPlayer(pid, (p)=>{
        const sc = structuredCloneSafe(p.spellcasting || { slots:{}, cantrips:[], spells:[] });
        sc.cantrips = Array.isArray(sc.cantrips) ? sc.cantrips : [];
        sc.spells = Array.isArray(sc.spells) ? sc.spells : [];

        // Avoid duplicates (same key/id)
        const tok = String(sp.key || sp.id || "");
        const has = (arr)=> (arr||[]).some(x=> String(x?.key||x?.id||"") === tok);
        if (sp.level===0){
          if (!has(sc.cantrips)) sc.cantrips.push(sp);
        } else {
          if (!has(sc.spells)) sc.spells.push(sp);
        }
        return Object.assign({}, p, { spellcasting: sc });
      });
      return st;
    }

    if (type==="ROOM_NOTES_SET"){
      st.notes = (st.notes && typeof st.notes === "object") ? st.notes : { shared:"" };
      st.notes.shared = String(a.text ?? "");
      return st;
    }

    if (type==="PLAYER_REMOVE_SPELL"){
      const pid = a.playerId;
      const tok = String(a.spellId || a.spellKey || a.spellName || "");
      const key = String(a.spellKey || "");
      const nm = String(a.spellName || "");
      updPlayer(pid, (p)=>{
        const sc = structuredCloneSafe(p.spellcasting || { slots:{}, cantrips:[], spells:[] });
        const rm = (arr)=> (arr||[]).filter(x=>{
          const xid = String(x?.id||"");
          const xk = String(x?.key||"");
          const xn = String(x?.name||"");
          if (tok && (xid===tok || xk===tok || xn===tok)) return false;
          if (key && xk===key) return false;
          if (nm && xn===nm) return false;
          return true;
        });
        sc.cantrips = rm(sc.cantrips);
        sc.spells = rm(sc.spells);
        return Object.assign({}, p, { spellcasting: sc });
      });
      return st;
    }

    // ---- Encounter actions (DM hub)
    if (type==="ENCOUNTER_LOAD_SNAPSHOT"){
      const snap = a.encounter;
      if (!snap || typeof snap !== "object") return st;
      const entriesIn = Array.isArray(snap.entries) ? snap.entries : [];

      // Defensive normalization so older saves won't break newer UI.
      const entries = entriesIn.map(x=>{
        const e = (x && typeof x==="object") ? structuredCloneSafe(x) : null;
        if (!e) return null;
        if (!e.id) e.id = uid("e");
        if (!e.type) e.type = "monster";
        if (e.type === "monster"){
          if (!e.hp || typeof e.hp !== "object") e.hp = { typical: Number(e.hpTypical||e.hp||8), current: Number(e.hpCurrent||e.hp||8), temp:0 };
          if (e.hidden == null) e.hidden = false;
          if (!Number.isFinite(Number(e.initMod))) e.initMod = Number(e.initMod||0);
          if (!Number.isFinite(Number(e.ac))) e.ac = Number(e.ac||10);
          if (!e.stats || typeof e.stats !== "object") e.stats = {};
        } else {
          // player
          if (!e.conditions) e.conditions = [];
        }
        if (!Array.isArray(e.conditions)) e.conditions = [];
        if (e.dead == null) e.dead = false;
        return e;
      }).filter(Boolean);

      st.encounter = st.encounter || { entries: [], activeId: null };
      st.encounter.entries = entries;
      st.encounter.activeId = snap.activeId || null;

      // If activeId isn't present, select a sensible default.
      if (st.encounter.activeId && !(st.encounter.entries||[]).some(e=>String(e.id)===String(st.encounter.activeId))){
        st.encounter.activeId = null;
      }
      if (!st.encounter.activeId && (st.encounter.entries||[]).length){
        const first = (st.encounter.entries||[]).find(x=>!x.dead) || st.encounter.entries[0];
        st.encounter.activeId = first?.id || null;
      }

      // Respect "Away" PCs: if a PC is marked away, exclude them from encounter on load.
      const awayIds = new Set((st.players||[]).filter(p=>p && p.away).map(p=>String(p.id)));
      if (awayIds.size){
        st.encounter.entries = (st.encounter.entries||[]).filter(e=>!(e.type==="player" && awayIds.has(String(e.ref))));
        if (st.encounter.activeId && !(st.encounter.entries||[]).some(e=>String(e.id)===String(st.encounter.activeId))){
          const first = (st.encounter.entries||[]).find(x=>!x.dead) || st.encounter.entries[0];
          st.encounter.activeId = first?.id || null;
        }
      }
      return st;
    }

    if (type==="ENCOUNTER_CLEAR"){
      st.encounter.entries = [];
      st.encounter.activeId = null;
      return st;
    }
    if (type==="ENCOUNTER_ADD_PARTY"){
      const pcs = st.players || [];
      const existing = new Set((st.encounter.entries||[]).filter(e=>e.type==="player").map(e=>String(e.ref)));
      for (const p of pcs){
        if (p && p.away) continue;
        if (existing.has(String(p.id))) continue;
        st.encounter.entries.push({
          id: uid("e"),
          type:"player",
          ref: p.id,
          name: p.name || "PC",
          init: Number.isFinite(Number(p.initiative)) ? Number(p.initiative) : null,
          conditions: [],
          dead: false,
          stats: {}
        });
      }
      return st;
    }

    // Idempotent: add any missing PCs to the encounter lineup (DM convenience)
    if (type==="ENCOUNTER_ENSURE_PCS"){
      const pcs = st.players || [];
      const existing = new Set((st.encounter.entries||[]).filter(e=>e.type==="player").map(e=>String(e.ref)));
      for (const p of pcs){
        if (p && p.away) continue;
        if (existing.has(String(p.id))) continue;
        st.encounter.entries.push({
          id: uid("e"),
          type:"player",
          ref: p.id,
          name: p.name || "PC",
          init: Number.isFinite(Number(p.initiative)) ? Number(p.initiative) : null,
          conditions: [],
          dead: false,
          stats: {}
        });
      }
      if (!st.encounter.activeId && (st.encounter.entries||[]).length){
        // Prefer the first living combatant
        const first = (st.encounter.entries||[]).find(x=>!x.dead) || st.encounter.entries[0];
        st.encounter.activeId = first?.id || null;
      }
      return st;
    }
    if (type==="ENCOUNTER_ADD_MONSTER"){
      const payload = a.monster || {};
      const qty = clamp(Number(payload.qty||1), 1, 50);
      for (let i=0;i<qty;i++){
        st.encounter.entries.push({
          id: uid("m"),
          type:"monster",
          name: payload.name ? (qty>1 ? `${payload.name} ${i+1}` : payload.name) : `Monster ${i+1}`,
          init: null,
          initMod: Number(payload.initMod||0),
          ac: Number(payload.ac||10),
          hp: { typical:Number(payload.hp||8), current:Number(payload.hp||8), temp:0 },
          img: payload.img || "",
          hidden: false,
          conditions: [],
          dead: false,
          stats: (payload.stats && typeof payload.stats==="object") ? structuredCloneSafe(payload.stats) : {}
        });
      }
      return st;
    }

    if (type==="ENCOUNTER_TOGGLE_HIDDEN"){
      const entryId = String(a.entryId||"");
      const e = (st.encounter.entries||[]).find(x=>String(x.id)===entryId);
      if (e && e.type==="monster") e.hidden = !Boolean(e.hidden);
      return st;
    }

    if (type==="ENCOUNTER_REVEAL_ALL_MONSTERS"){
      for (const e of (st.encounter.entries||[])){
        if (e && e.type==="monster") e.hidden = false;
      }
      return st;
    }

    if (type==="ENCOUNTER_HIDE_ALL_MONSTERS"){
      for (const e of (st.encounter.entries||[])){
        if (e && e.type==="monster") e.hidden = true;
      }
      return st;
    }
    if (type==="ENCOUNTER_SET_ACTIVE"){
      st.encounter.activeId = a.entryId || null;
      return st;
    }
    if (type==="ENCOUNTER_STEP"){
      const dir = a.dir === "prev" ? -1 : 1;
      const ordered = (st.encounter.entries||[]).slice().sort((x,y)=>(Number(y.init??-9999))-(Number(x.init??-9999)));
      if (!ordered.length) return st;

      const activeId = st.encounter.activeId;
      let idx = ordered.findIndex(e=>String(e.id)===String(activeId));
      if (idx < 0) idx = 0;

      const n = ordered.length;
      for (let step=1; step<=n; step++){
        const j = (idx + dir*step + n) % n;
        const cand = ordered[j];
        if (cand && !cand.dead){
          st.encounter.activeId = cand.id;
          return st;
        }
      }
      st.encounter.activeId = ordered[(idx+dir+n)%n]?.id || ordered[0].id;
      return st;
    }
    if (type==="ENCOUNTER_SORT"){
      // sorting is display-only (we keep raw order but can normalize here if you want)
      // We'll just stamp updatedAt.
      return st;
    }

    if (type==="ENCOUNTER_REMOVE_ENTRY"){
      const id = String(a.entryId||"");
      if (!id) return st;
      const before = st.encounter.entries || [];
      st.encounter.entries = before.filter(e=>String(e.id)!==id);
      // If we removed the active entry, advance to the next living entry.
      if (st.encounter.activeId && String(st.encounter.activeId)===id){
        const remaining = st.encounter.entries || [];
        const first = remaining.find(x=>!x.dead) || remaining[0] || null;
        st.encounter.activeId = first ? first.id : null;
      }
      return st;
    }
    if (type==="ENCOUNTER_PLAYER_SET_INIT"){
      const pid = String(a.playerId||"");
      const val = Number(a.init);
      // Persist on player sheet (survives refresh even if not in encounter yet)
      const p = (st.players||[]).find(x=>String(x.id)===pid);
      if (p) p.initiative = Number.isFinite(val) ? val : null;

      const entry = (st.encounter.entries||[]).find(e=>e.type==="player" && String(e.ref)===pid);
      if (entry) {
        entry.init = Number.isFinite(val) ? val : null;
        entry.lastInitRoll = null;
      }
      return st;
    }
    if (type==="ENCOUNTER_ROLL_MY_INIT"){
      const pid = String(a.playerId||"");
      const p = (st.players||[]).find(x=>String(x.id)===pid);
      const entry = (st.encounter.entries||[]).find(e=>e.type==="player" && String(e.ref)===pid);
      if (!entry || !p) return st;
      const dex = Number(p.abilities?.dex ?? 10);
      const mod = abilityMod(dex);
      const roll = randInt(1,20);
      const total = roll + mod;
      entry.init = total;
      p.initiative = total;
      entry.lastInitRoll = { roll, mod, total };
      return st;
    }
    if (type==="ENCOUNTER_ROLL_INIT_ALL"){
      const ordered = st.encounter.entries || [];
      for (const e of ordered){
        if (e.dead) continue;
        if (e.type==="player"){
          const p = (st.players||[]).find(x=>String(x.id)===String(e.ref));
          const dex = Number(p?.abilities?.dex ?? 10);
          const mod = abilityMod(dex);
          const roll = randInt(1,20);
          const total = roll + mod;
          e.init = total;
          if (p) p.initiative = total;
          e.lastInitRoll = { roll, mod, total };
        } else {
          const mod = Number(e.initMod||0);
          const roll = randInt(1,20);
          const total = roll + mod;
          e.init = total;
          e.lastInitRoll = { roll, mod, total };
        }
      }
      // set active to highest init alive
      const sorted = ordered.slice().sort((x,y)=>(Number(y.init??-9999))-(Number(x.init??-9999)));
      const first = sorted.find(x=>!x.dead) || sorted[0];
      st.encounter.activeId = first ? first.id : null;
      return st;
    }
    if (type==="ENCOUNTER_ENTRY_UPDATE"){
      const id = a.entryId;
      const changes = a.changes || {};
      updEntry(id, (e)=> Object.assign({}, e, changes));
      return st;
    }
    if (type==="ENCOUNTER_TOGGLE_COND"){
      const id = a.entryId;
      const c = String(a.cond||"");
      updEntry(id, (e)=>{
        const arr = Array.isArray(e.conditions) ? e.conditions.slice() : [];
        const has = arr.includes(c);
        const next = has ? arr.filter(x=>x!==c) : arr.concat([c]);
        return Object.assign({}, e, { conditions: next });
      });
      return st;
    }
    if (type==="ENCOUNTER_SET_HP"){
      const id = a.entryId;
      const hpPatch = a.hp || {};
      updEntry(id, (e)=>{
        const hp = Object.assign({}, e.hp || { typical:0, current:0, temp:0 }, hpPatch);
        hp.current = Number(hp.current ?? e.hp?.current ?? 0);
        hp.temp = Number(hp.temp ?? e.hp?.temp ?? 0);
        hp.typical = Number(hp.typical ?? e.hp?.typical ?? 0);
        return Object.assign({}, e, { hp });
      });
      return st;
    }

    // DM convenience: quick +/- HP directly from the encounter ring.
    // For PCs, this updates the player sheet HP. For monsters, it updates the entry HP.
    if (type==="ENCOUNTER_DELTA_HP"){
      const id = String(a.entryId||"");
      const delta = Number(a.delta||0);
      if (!id || !Number.isFinite(delta) || delta===0) return st;
      const ent = (st.encounter.entries||[]).find(e=>String(e.id)===id);
      if (!ent) return st;
      if (ent.type==="monster"){
        const hp = Object.assign({}, ent.hp || { typical:0, current:0, temp:0 });
        let cur = Number(hp.current||0);
        let temp = Number(hp.temp||0);
        const typical = Number(hp.typical||0);
        if (delta < 0){
          let dmg = -delta;
          const useTemp = Math.min(temp, dmg);
          temp -= useTemp;
          dmg -= useTemp;
          cur -= dmg;
        } else {
          cur += delta;
        }
        cur = Math.max(0, typical ? Math.min(cur, typical) : cur);
        hp.current = cur;
        hp.temp = Math.max(0, temp);
        ent.hp = hp;
        return st;
      }

      // player
      const pid = String(ent.ref||"");
      const p = (st.players||[]).find(x=>String(x.id)===pid);
      if (!p) return st;
      const hp = Object.assign({ max:0, current:0, temp:0 }, p.hp || {});
      let cur = Number(hp.current||0);
      let temp = Number(hp.temp||0);
      const max = Number(hp.max||0);
      if (delta < 0){
        let dmg = -delta;
        const useTemp = Math.min(temp, dmg);
        temp -= useTemp;
        dmg -= useTemp;
        cur -= dmg;
      } else {
        cur += delta;
      }
      cur = Math.max(0, max ? Math.min(cur, max) : cur);
      p.hp = Object.assign({}, hp, { current: cur, temp: Math.max(0,temp) });
      return st;
    }

    // DM convenience: quick initiative tweaks from the ring.
    if (type==="ENCOUNTER_DELTA_INIT"){
      const id = String(a.entryId||"");
      const delta = Number(a.delta||0);
      if (!id || !Number.isFinite(delta) || delta===0) return st;
      const ent = (st.encounter.entries||[]).find(e=>String(e.id)===id);
      if (!ent) return st;
      const cur = Number(ent.init);
      const next = Number.isFinite(cur) ? (cur + delta) : delta;
      ent.init = next;
      if (ent.type==="player"){
        const p = (st.players||[]).find(x=>String(x.id)===String(ent.ref));
        if (p) p.initiative = next;
      }
      return st;
    }

    // default no-op
    return st;
  }

  function structuredCloneSafe(x){
    try { return structuredClone(x); } catch { return JSON.parse(JSON.stringify(x)); }
  }

  // -----------------------------
  // Spells helpers (from phone)
  // -----------------------------
  function normalizeSpellFromCache(sp){
    const s = sp || {};
    const level = (typeof s.level === "number") ? s.level : parseInt(s.level || "0", 10) || 0;
    const school = s.school?.name || s.school || "";
    const desc = Array.isArray(s.desc) ? s.desc.join("\n") : (s.desc || s.description || "");
    const higher = Array.isArray(s.higher_level) ? s.higher_level.join("\n") : (s.higher_level || "");
    const full = [desc, higher ? `\nAt Higher Levels:\n${higher}` : ""].join("").trim();

    const components = Array.isArray(s.components) ? s.components.join(", ") : (s.components || "");
    const cast = s.casting_time || s.cast || "";
    const range = s.range || "";
    const duration = s.duration || "";
    const attackSave = s.attackSave || s.attack_save || s.attack || "—";

    let damage = s.damage || s.damageStr || "—";
    let damageType = s.damageType || s.damage_type?.name || s.damageTypeName || "—";

    if (damage && typeof damage === "object"){
      try{
        if (damage.damage_at_character_level) {
          const ks = Object.keys(damage.damage_at_character_level).sort((a,b)=>parseInt(a)-parseInt(b));
          const first = ks[0] ? `${ks[0]}:${damage.damage_at_character_level[ks[0]]}` : "";
          damage = first || "—";
        } else if (damage.damage_at_slot_level) {
          const ks = Object.keys(damage.damage_at_slot_level).sort((a,b)=>parseInt(a)-parseInt(b));
          const first = ks[0] ? `${ks[0]}:${damage.damage_at_slot_level[ks[0]]}` : "";
          damage = first || "—";
        } else {
          damage = "—";
        }
      } catch { damage = "—"; }
    }

    return {
      id: s.id || "",
      source: s.source || "srd_json",
      key: s.key,
      name: s.name || "Unknown Spell",
      level,
      school,
      cast,
      range,
      duration,
      components,
      attackSave,
      damage: damage || "—",
      damageType: damageType || "—",
      short: (String(full).split("\n")[0] || "").trim(),
      full: full || "(No description found.)",
      scaling: higher ? "See 'At Higher Levels'." : (s.scaling || "—"),
      utility: s.utility || "",
    };
  }

  async function fetchSpellByKey(key){
    const r = await fetch(`/api/spells/${encodeURIComponent(key)}`);
    if (!r.ok) throw new Error("Spell fetch failed");
    const j = await r.json();
    if (!j || !j.spell) throw new Error("Bad spell payload");
    return normalizeSpellFromCache(j.spell);
  }

  async function refreshSpellChoices(q){
    try{
      const res = await fetch(`/api/spells/search?q=${encodeURIComponent(q||"")}&limit=200`);
      const j = await res.json();
      const arr = (j && Array.isArray(j.results)) ? j.results : [];
      spellPick.innerHTML = arr.map(x=>
        `<option value="${escapeHtml(x.key)}">${escapeHtml(x.name)}${(x.level===0)?" (Cantrip)":(typeof x.level==="number"?" (Lv "+x.level+")":"")}</option>`
      ).join("");
      if (!arr.length) spellPick.innerHTML = `<option value="">(no matches)</option>`;
    }catch{
      spellPick.innerHTML = `<option value="">(spell search offline)</option>`;
    }
  }

  function openSpellModal(spell){
    const s = spell || {};
    const lvlTag = (s.level===0 || s.level==="0") ? "Cantrip" : `Level ${escapeHtml(s.level)}`;
    openModal(s.name || "Spell", `
      <div class="row">
        <span class="tag">${lvlTag}</span>
        <span class="tag">${escapeHtml(s.school||"") || "—"}</span>
        <span class="tag">Cast: ${escapeHtml(s.cast||"—")}</span>
        <span class="tag">Range: ${escapeHtml(s.range||"—")}</span>
        <span class="tag">Duration: ${escapeHtml(s.duration||"—")}</span>
      </div>

      <div class="hint" style="margin-top:10px"><b>Components:</b> ${escapeHtml(s.components||"—")}</div>
      <div class="hint" style="margin-top:6px"><b>Attack/Save:</b> ${escapeHtml(s.attackSave||"—")}</div>
      <div class="hint" style="margin-top:6px"><b>Damage/Effect:</b> ${escapeHtml(s.damage||"—")} ${escapeHtml(s.damageType||"")}</div>

      <div class="hint" style="margin-top:10px; white-space:pre-wrap">${escapeHtml(s.full || s.short || "(No description found.)")}</div>

      ${s.utility ? `<div class="hint" style="margin-top:10px"><b>Utility/Tips:</b> ${escapeHtml(s.utility)}</div>` : ""}
      ${s.scaling && s.scaling!=="—" ? `<div class="hint" style="margin-top:10px"><b>Scaling:</b> ${escapeHtml(s.scaling)}</div>` : ""}
      <div class="hint" style="margin-top:10px"><b>Source:</b> ${escapeHtml(s.source||"local")}</div>
    `);
  }

  function spellRemoveToken(sp){
    const id = String(sp?.id || "").trim();
    if (id) return id;
    const key = String(sp?.key || "").trim();
    if (key) return key;
    const name = String(sp?.name || "").trim();
    return name || "UNKNOWN_SPELL";
  }

  // -----------------------------
  // Modal
  // -----------------------------
  onClick(btnCloseModal, closeModal);

  modalBack.addEventListener("click",(e)=>{ if(e.target===modalBack) closeModal(); });
  document.addEventListener("keydown",(e)=>{ if(e.key==="Escape") closeModal(); });

  function openModal(title, html){
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBack.classList.add("on");
    setTimeout(()=>{
      const first = modalBody.querySelector("input,textarea,select,button");
      if (first) { try{ first.focus(); }catch{} }
    },0);
  }
  function closeModal(){
    // Also clear any modal-specific layout classes.
    modalBack.classList.remove("on","npcModal");
    modalTitle.textContent = "";
    modalBody.innerHTML = "";
  }

  // ---------- Add/Manage Characters (ported from phone.html) ----------
  function openAddPcModal(){
    openModal("Add New Character", `
      <div class="hint">Create a new PC. You can edit everything later. Tap outside / ESC to close.</div>
      <div style="margin-top:12px; border:1px solid rgba(255,255,255,.12); border-radius:16px; padding:12px; background:rgba(0,0,0,.10)">
        <div class="row">
          <div style="flex:1">
            <div class="tiny">Name</div>
            <input id="newPcName" placeholder="e.g., Mitch / Mik-tal" />
          </div>
          <div style="flex:1">
            <div class="tiny">Class</div>
            <input id="newPcClass" placeholder="e.g., Barbarian" />
          </div>
        </div>
        <div class="row">
          <div style="flex:1">
            <div class="tiny">Race</div>
            <input id="newPcRace" placeholder="e.g., Goliath" />
          </div>
          <div style="flex:0 0 auto; min-width:140px">
            <div class="tiny">Level</div>
            <input id="newPcLevel" type="number" min="1" step="1" value="1" />
          </div>
        </div>
        <div class="row">
          <div style="flex:0 0 auto; min-width:140px">
            <div class="tiny">HP Max</div>
            <input id="newPcHpMax" type="number" min="1" step="1" value="10" />
          </div>
          <div style="flex:0 0 auto; min-width:140px">
            <div class="tiny">AC</div>
            <input id="newPcAc" type="number" min="0" step="1" value="10" />
          </div>
        </div>

        <div class="row" style="margin-top:12px">
          <button class="btn accent" id="createPcConfirm">Create</button>
          <button class="btn" id="createPcCancel">Cancel</button>
        </div>
      </div>
    `);

    const cancel = document.getElementById("createPcCancel");
    const ok = document.getElementById("createPcConfirm");
    cancel.onclick = closeModal;
    ok.onclick = () => {
      const name = (document.getElementById("newPcName").value || "New PC").trim() || "New PC";
      const cls  = (document.getElementById("newPcClass").value || "").trim();
      const race = (document.getElementById("newPcRace").value || "").trim();
      const level = Number(document.getElementById("newPcLevel").value || 1) || 1;
      const hpMax = Math.max(1, Number(document.getElementById("newPcHpMax").value || 10) || 10);
      const ac = Math.max(0, Number(document.getElementById("newPcAc").value || 10) || 10);

      const p = {
        id: uid("pc"),
        name,
        class: cls,
        race,
        level,
        xp: 0,
        hp: { typical: hpMax, current: hpMax, temp: 0 },
        armorClass: ac,
        ac,
        profBonus: 2,
        abilities: { str:10, dex:10, con:10, int:10, wis:10, cha:10 },
        skillProfs: {},
        conditions: [],
        resources: [],
        spellcasting: { slots:{}, cantrips:[], spells:[] },
        gear: {},
        itemsText: "",
        notes: "",
        avatarSeed: name.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,24) || "pcseed"
      };

      dispatch({ type:"PLAYER_CREATE", player: p });
      selectedPcId = p.id;
      saveSelectedPc(room, selectedPcId);
      closeModal();
    };
  }

  function openManagePcModal(){
    const pcs = (state.players||[]);
    openModal("Manage Characters", `
      <div class="hint">Duplicate or delete PCs. Deleting removes them from the encounter too.</div>
      <div class="list" style="margin-top:12px">
        ${pcs.map(p=>`
          <div class="card" style="align-items:center">
            <div class="meta">
              <div class="name">${escapeHtml(p.name||"")}</div>
              <div class="sub">${escapeHtml(p.race||"")} ${escapeHtml(p.class||"")}</div>
            </div>
            <div class="row" style="flex:0 0 auto; gap:8px">
              <button class="btn" data-dupe="${escapeHtml(p.id)}">Duplicate</button>
              <button class="btn bad" data-del="${escapeHtml(p.id)}">Delete</button>
            </div>
          </div>
        `).join("")}
      </div>
    `);

    document.querySelectorAll("[data-del]").forEach(btn=>{
      btn.onclick = ()=>{
        const id = btn.getAttribute("data-del");
        if (!id) return;
        dispatch({ type:"PLAYER_DELETE", playerId: id });
        if (selectedPcId === id) {
          selectedPcId = state.players[0]?.id || "";
          saveSelectedPc(room, selectedPcId);
        }
        closeModal();
      };
    });

    document.querySelectorAll("[data-dupe]").forEach(btn=>{
      btn.onclick = ()=>{
        const id = btn.getAttribute("data-dupe");
        const p = playerById(id);
        if (!p) return;
        const copy = structuredCloneSafe(p);
        copy.id = uid("pc");
        copy.name = (copy.name || "PC") + " (Copy)";
        dispatch({ type:"PLAYER_CREATE", player: copy });
        closeModal();
      };
    });
  }

  // -----------------------------
  // Encounter Saves (server-persistent, per campaign/room)
  // -----------------------------
  async function fetchEncounterSavesIndex(roomId){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const res = await fetch(`/api/campaigns/${r}/encounters`, { cache:"no-store" });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    const j = await res.json();
    return (j && j.encounters) ? j.encounters : [];
  }

  async function fetchEncounterSave(roomId, encId){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const e = encodeURIComponent(String(encId||""));
    const res = await fetch(`/api/campaigns/${r}/encounters/${e}`, { cache:"no-store" });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    const j = await res.json();
    return j && j.encounter ? j.encounter : null;
  }

  async function createEncounterSave(roomId, name, notes, encounterSnap){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const res = await fetch(`/api/campaigns/${r}/encounters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, notes, encounter: encounterSnap })
    });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  async function overwriteEncounterSave(roomId, encId, name, notes, encounterSnap){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const e = encodeURIComponent(String(encId||""));
    const res = await fetch(`/api/campaigns/${r}/encounters/${e}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, notes, encounter: encounterSnap })
    });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  async function deleteEncounterSave(roomId, encId){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const e = encodeURIComponent(String(encId||""));
    const res = await fetch(`/api/campaigns/${r}/encounters/${e}`, { method:"DELETE" });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  // -----------------------------
  // NPC Library (server-persistent, per campaign/room)
  // -----------------------------
  function uidNpc(){
    return `npc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  async function fetchNPCs(roomId, view){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const v = encodeURIComponent(String(view||"dm").trim()||"dm");
    const res = await fetch(`/api/campaigns/${r}/npcs?view=${v}`, { cache:"no-store" });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    const j = await res.json();
    return Array.isArray(j?.npcs) ? j.npcs : [];
  }

  async function createNPC(roomId, npc){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const res = await fetch(`/api/campaigns/${r}/npcs`, {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ npc })
    });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  async function updateNPC(roomId, npcId, patch){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const id = encodeURIComponent(String(npcId||""));
    const res = await fetch(`/api/campaigns/${r}/npcs/${id}`, {
      method:"PUT",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ patch })
    });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  async function deleteNPC(roomId, npcId){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const id = encodeURIComponent(String(npcId||""));
    const res = await fetch(`/api/campaigns/${r}/npcs/${id}`, { method:"DELETE" });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  async function uploadNPCImage(roomId, npcId, dataUrl, filename){
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const id = encodeURIComponent(String(npcId||""));
    const res = await fetch(`/api/campaigns/${r}/npcs/${id}/image`, {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ dataUrl, filename })
    });
    if (!res.ok){
      const t = await res.text().catch(()=>"");
      throw new Error(t || `HTTP ${res.status}`);
    }
    return await res.json();
  }

  function npcImageUrl(roomId, npc, view){
    if (!npc || !npc.hasImage) return "";
    const r = encodeURIComponent(String(roomId||"local").trim()||"local");
    const id = encodeURIComponent(String(npc.id||""));
    const ts = encodeURIComponent(String(npc.imageUpdatedAt||npc.updatedAt||Date.now()));
    const v = encodeURIComponent(String(view||"dm").trim()||"dm");
    return `/api/campaigns/${r}/npcs/${id}/image?ts=${ts}&view=${v}`;
  }

  async function refreshNPCs(){
    const roomId = String(state?.ui?.room || room || "local").trim() || "local";
    try{
      npcCache = await fetchNPCs(roomId, role);
    }catch(e){
      // keep cache; UI will show error state
      console.warn("NPC fetch failed", e);
    }
    render();
  }

  function openEncounterSavesModal(){
    if (role !== "dm") return;
    const roomId = String(state?.ui?.room || "local").trim() || "local";

    openModal("Saved Encounters", `
      <div class="hint">Create encounters ahead of time. These save to the server under the current campaign.</div>
      <div class="row" style="margin-top:10px; gap:8px; flex-wrap:wrap">
        <input id="encSaveName" placeholder="Encounter name…" style="flex:1; min-width:220px" />
        <button class="btn good" id="encSaveNewBtn">Save New</button>
      </div>
      <div class="tiny" style="margin-top:10px">Current campaign: <span class="k">${escapeHtml(roomId)}</span></div>
      <div id="encSavesMsg" class="hint" style="margin-top:10px">Loading…</div>
      <div class="list" id="encSavesList" style="margin-top:12px"></div>
    `);

    const msg = $("encSavesMsg");
    const listEl = $("encSavesList");
    const nameInp = $("encSaveName");
    const saveBtn = $("encSaveNewBtn");

    const snapNow = ()=> structuredCloneSafe(state?.encounter || { entries: [], activeId: null });

    async function refresh(){
      if (msg) msg.textContent = "Loading…";
      if (listEl) listEl.innerHTML = "";
      try{
        const items = await fetchEncounterSavesIndex(roomId);
        if (msg) msg.textContent = items.length ? "" : "No saved encounters yet.";

        if (!listEl) return;
        listEl.innerHTML = items.map(it=>{
          const id = escapeHtml(it.id);
          const nm = escapeHtml(it.name || "(Untitled)");
          const upd = escapeHtml(it.updatedAt || it.createdAt || "");
          const note = escapeHtml(it.notes || "");
          return `
            <div class="card" style="align-items:flex-start">
              <div class="meta" style="min-width:0">
                <div class="name" style="font-weight:950">${nm}</div>
                ${upd ? `<div class="sub">Updated: ${upd}</div>` : ``}
                ${note ? `<div class="sub" style="opacity:.85">${note}</div>` : ``}
              </div>
              <div class="row" style="flex:0 0 auto; gap:8px; flex-wrap:wrap">
                <button class="btn" data-enc-load="${id}">Load</button>
                <button class="btn" data-enc-overwrite="${id}">Overwrite</button>
                <button class="btn bad" data-enc-del="${id}">Delete</button>
              </div>
            </div>
          `;
        }).join("");

        // Bind buttons
        document.querySelectorAll("[data-enc-load]").forEach(b=>{
          b.onclick = async ()=>{
            const encId = b.getAttribute("data-enc-load");
            if (!encId) return;
            try{
              if (msg) msg.textContent = "Loading encounter…";
              const payload = await fetchEncounterSave(roomId, encId);
              const enc = payload?.encounter || payload; // server returns {encounter:{...}}; tolerate direct
              if (enc) dispatch({ type:"ENCOUNTER_LOAD_SNAPSHOT", encounter: enc });
              closeModal();
            }catch(e){
              if (msg) msg.textContent = `Load failed: ${String(e?.message||e)}`;
            }
          };
        });

        document.querySelectorAll("[data-enc-overwrite]").forEach(b=>{
          b.onclick = async ()=>{
            const encId = b.getAttribute("data-enc-overwrite");
            if (!encId) return;
            try{
              if (msg) msg.textContent = "Overwriting…";
              const curName = String(nameInp?.value || "").trim();
              await overwriteEncounterSave(roomId, encId, curName || undefined, undefined, snapNow());
              await refresh();
              if (msg) msg.textContent = "Overwritten.";
            }catch(e){
              if (msg) msg.textContent = `Overwrite failed: ${String(e?.message||e)}`;
            }
          };
        });

        document.querySelectorAll("[data-enc-del]").forEach(b=>{
          b.onclick = async ()=>{
            const encId = b.getAttribute("data-enc-del");
            if (!encId) return;
            try{
              if (msg) msg.textContent = "Deleting…";
              await deleteEncounterSave(roomId, encId);
              await refresh();
              if (msg) msg.textContent = "Deleted.";
            }catch(e){
              if (msg) msg.textContent = `Delete failed: ${String(e?.message||e)}`;
            }
          };
        });
      }catch(e){
        if (msg) msg.textContent = `Failed to load saved encounters: ${String(e?.message||e)}`;
      }
    }

    if (saveBtn) saveBtn.onclick = async ()=>{
      try{
        const nm = String(nameInp?.value || "").trim() || `Encounter ${new Date().toLocaleString()}`;
        if (msg) msg.textContent = "Saving…";
        await createEncounterSave(roomId, nm, undefined, snapNow());
        if (nameInp) nameInp.value = "";
        await refresh();
        if (msg) msg.textContent = "Saved.";
      }catch(e){
        if (msg) msg.textContent = `Save failed: ${String(e?.message||e)}`;
      }
    };

    refresh();
  }



  // -----------------------------
  // Role + Tabs
  // -----------------------------
  function setRole(next){
    role = (next==="dm") ? "dm" : "player";
    saveRole(role);
    onClick(btnPlayerRole, ()=>setRole("player"));
onClick(btnDMRole, ()=>setRole("dm"));

    // Top-level navigation
    if (btnHUD) btnHUD.style.display = (role==="player") ? "" : "none";
    if (btnNPC) btnNPC.style.display = "";
    if (btnEncounter) btnEncounter.style.display = "";

    // NPC controls: DM can create/edit, players read-only
    if (btnNpcNew) btnNpcNew.style.display = (role==="dm") ? "" : "none";

    dmControlsPanel.style.display = (role==="dm") ? "" : "none";

    // Encounter: players can view the tracker, but only DM can advance turns.
    if (btnPrevTurn) btnPrevTurn.style.display = (role==="dm") ? "" : "none";
    if (btnNextTurn) btnNextTurn.style.display = (role==="dm") ? "" : "none";
    if (btnHideAllMonsters) btnHideAllMonsters.style.display = (role==="dm") ? "" : "none";
    if (btnRevealAllMonsters) btnRevealAllMonsters.style.display = (role==="dm") ? "" : "none";
    if (btnEncounterSaves) btnEncounterSaves.style.display = (role==="dm") ? "" : "none";

    // NPC list differs between DM/Player; refresh on role switches
    try { refreshNPCs(); } catch {}

    // If DM role, force off character sheet tab (hidden in DM section)
    if (role === "dm" && tab === "hud") {
      setTab("enc");
      return;
    }

    render();
  }
  btnPlayerRole.onclick = ()=>setRole("player");
  btnDMRole.onclick = ()=>setRole("dm");

  function setTab(next){
    tab = next;
    btnHUD.classList.toggle("on", tab==="hud");
    btnEncounter.classList.toggle("on", tab==="enc");
    if (btnNPC) btnNPC.classList.toggle("on", tab==="npc");
    btnParty.classList.toggle("on", tab==="party");
    if (btnMap) btnMap.classList.toggle("on", tab==="map");
    if (btnNotes) btnNotes.classList.toggle("on", tab==="notes");
    btnGuide.classList.toggle("on", tab==="guide");
    pageHUD.classList.toggle("on", tab==="hud");
    pageEncounter.classList.toggle("on", tab==="enc");
    if (pageNPC) pageNPC.classList.toggle("on", tab==="npc");
    pageParty.classList.toggle("on", tab==="party");
    if (pageMap) pageMap.classList.toggle("on", tab==="map");
    if (pageNotes) pageNotes.classList.toggle("on", tab==="notes");
    pageGuide.classList.toggle("on", tab==="guide");
    render();
  }
 onClick(btnHUD, ()=>setTab("hud"));
onClick(btnEncounter, ()=>setTab("enc"));
  onClick(btnNPC, ()=> setTab("npc"));
  onClick(btnParty, ()=>setTab("party"));
  onClick(btnMap, ()=>setTab("map"));
  onClick(btnNotes, ()=>setTab("notes"));
  onClick(btnGuide, ()=>setTab("guide"));
  onClick(btnMainMenu, ()=>showLanding());

  // Rename campaign (affects dashboard title)
  onClick(dashPill, ()=>{
    const current = String(state?.meta?.campaignName||'').trim() || (room!=='local' ? room : 'Elderkeep');
    const next = prompt('Campaign name', current);
    if (next == null) return;
    const nm = String(next).trim();
    if (!nm) return;
    dispatch({ type:'META_SET_CAMPAIGN_NAME', name:nm });
  });


  // -----------------------------
  // Wire room buttons
  // -----------------------------
  onClick(btnJoinRoom, ()=> joinRoom((roomInput && roomInput.value) || "local"));


  btnExport.onclick = ()=>{
    const payload = JSON.stringify(state, null, 2);
    openModal("Export JSON", `
      <div class="hint">Copy this JSON to back up your room state.</div>
      <textarea style="min-height:260px">${escapeHtml(payload)}</textarea>
    `);
  };

  btnImport.onclick = ()=>{
    openModal("Import JSON", `
      <div class="hint">Paste exported JSON here. This will replace local room state (and emit if connected).</div>
      <textarea id="importBox" style="min-height:260px" placeholder="paste JSON here"></textarea>
      <div class="row">
        <button class="btn accent" id="doImport">Import</button>
        <button class="btn" id="cancelImport">Cancel</button>
      </div>
    `);
    $("cancelImport").onclick = closeModal;
    $("doImport").onclick = ()=>{
      const raw = ($("importBox").value || "").trim();
      try{
        const obj = JSON.parse(raw);
        state = sanitizeState(obj);
        saveState(room, state);
                // IMPORTANT: unified sync path
        state = sanitizeState(state);
        state.ui.room = room;
        state.meta.room = room;

        if (socketReady && socket && room !== "local"){
          try { socket.emit("elderkeep:state", state); } catch {}
        }

        closeModal();
        render();
      } catch {
        openModal("Import Error", `<div class="hint">Invalid JSON.</div>`);
      }
    };
  };

  // -----------------------------
  // Main Attack controls
  // -----------------------------
  function initMainAttackControls(){
    // dice presets
    const diceOptions = [
      "1d4","1d6","1d8","1d10","1d12",
      "2d4","2d6","2d8","2d10","2d12",
      "3d6","4d6","custom"
    ];
    maDmgDiceSel.innerHTML = diceOptions.map(v=>{
      const label = (v==="custom") ? "Custom…" : v;
      return `<option value="${v}">${label}</option>`;
    }).join("");

    maAtkBonusSel.innerHTML = [0,1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}">${n>=0?`+${n}`:`${n}`}</option>`).join("");
    maDmgBonusSel.innerHTML = [0,1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}">${n>=0?`+${n}`:`${n}`}</option>`).join("");

    // mirror options for optional Main Attack 2
    if (ma2DmgDiceSel){
      ma2DmgDiceSel.innerHTML = diceOptions.map(v=>{
        const label = (v==="custom") ? "Custom…" : v;
        return `<option value="${v}">${label}</option>`;
      }).join("");
    }
    if (ma2AtkBonusSel) ma2AtkBonusSel.innerHTML = maAtkBonusSel.innerHTML;
    if (ma2DmgBonusSel) ma2DmgBonusSel.innerHTML = maDmgBonusSel.innerHTML;

    maDmgDiceSel.onchange = ()=>{
      if (maDmgDiceSel.value==="custom"){
        maDmgDiceCustomWrap.style.display = "";
      } else {
        maDmgDiceCustomWrap.style.display = "none";
      }
      const p = currentPlayer();
      if (!p) return;
      setDraft(p.id, "mainAttack.damageDice", getMaDiceExpr());
    };

    maDmgDiceCustom.oninput = ()=>{
      const p = currentPlayer();
      if (!p) return;
      if (maDmgDiceSel.value==="custom") setDraft(p.id, "mainAttack.damageDice", getMaDiceExpr());
    };

    maWeapon.oninput = ()=>{
      const p = currentPlayer();
      if (!p) return;
      setDraft(p.id, "mainAttack.weaponName", maWeapon.value);
    };
    maAtkBonusSel.onchange = ()=>{
      const p = currentPlayer();
      if (!p) return;
      setDraft(p.id, "mainAttack.attackBonus", maAtkBonusSel.value);
    };
    maDmgBonusSel.onchange = ()=>{
      const p = currentPlayer();
      if (!p) return;
      setDraft(p.id, "mainAttack.damageBonus", maDmgBonusSel.value);
    };

    maRollToHit.onclick = ()=>{
      const { weaponName, atkBonus } = getMaFromInputs();
      const d20 = randInt(1,20);
      const total = d20 + atkBonus;
      const critTxt = (d20===20) ? " — <b>CRIT!</b>" : (d20===1 ? " — <b>Natural 1</b>" : "");
      maOut.innerHTML = `<b>${escapeHtml(weaponName||"Attack")}:</b> To-Hit <span class="k">${escapeHtml(total)}</span> <span class="hint">(d20=${d20}${atkBonus?` + ${atkBonus}`:""})</span>${critTxt}`;
    };

    maRollDamage.onclick = ()=>{
      const { weaponName, diceExpr, flatBonus } = getMaFromInputs();
      const r = rollDice(diceExpr);
      if (!r){
        maOut.innerHTML = `<span class="hint">Enter damage like <b>1d8</b> or <b>2d6+3</b>.</span>`;
        return;
      }
      const total = r.total + flatBonus;
      const detail = `${r.n}d${r.faces}[${r.rolls.join(",")}]${r.mod ? (r.mod>0?`+${r.mod}`:`${r.mod}`) : ""}${flatBonus ? ` + ${flatBonus}` : ""}`;
      maOut.innerHTML = `<b>${escapeHtml(weaponName||"Damage")}:</b> <span class="k">${escapeHtml(total)}</span> <span class="hint">(${escapeHtml(detail)})</span>`;
    };

    maRollBoth.onclick = ()=>{
      const { weaponName, atkBonus, diceExpr, flatBonus } = getMaFromInputs();
      const d20 = randInt(1,20);
      const toHit = d20 + atkBonus;
      const critTxt = (d20===20) ? " — <b>CRIT!</b>" : (d20===1 ? " — <b>Natural 1</b>" : "");
      const r = rollDice(diceExpr);
      const dmgHtml = r
        ? (() => {
            const total = r.total + flatBonus;
            const detail = `${r.n}d${r.faces}[${r.rolls.join(",")}]${r.mod ? (r.mod>0?`+${r.mod}`:`${r.mod}`) : ""}${flatBonus ? ` + ${flatBonus}` : ""}`;
            return `Damage <span class="k">${escapeHtml(total)}</span> <span class="hint">(${escapeHtml(detail)})</span>`;
          })()
        : `<span class="hint">Damage: enter like 1d8 or 2d6+3</span>`;

      maOut.innerHTML = `
        <b>${escapeHtml(weaponName||"Attack")}:</b><br/>
        To-Hit <span class="k">${escapeHtml(toHit)}</span> <span class="hint">(d20=${d20}${atkBonus?` + ${atkBonus}`:""})</span>${critTxt}<br/>
        ${dmgHtml}
      `;
    };

    maSave.onclick = ()=>{
      const p = currentPlayer();
      if (!p) return;
      const { weaponName, atkBonus, diceExpr, flatBonus } = getMaFromInputs();
      dispatch({
        type:"PLAYER_UPDATE",
        playerId: p.id,
        changes: {
          mainAttack: {
            weaponName,
            attackBonus: Number(atkBonus)||0,
            damageDice: String(diceExpr||"").trim(),
            damageBonus: Number(flatBonus)||0
          }
        }
      });
      maOut.innerHTML = `<span class="hint">Saved.</span>`;
    };

    // ---- Main Attack 2 (optional)
    const getMa2DiceExpr = ()=>{
      if (!ma2DmgDiceSel) return "";
      if (ma2DmgDiceSel.value==="custom") return String(ma2DmgDiceCustom?.value||"").trim();
      return String(ma2DmgDiceSel.value||"").trim();
    };
    const getMa2FromInputs = ()=>({
      weaponName: String(ma2Weapon?.value||"").trim(),
      atkBonus: Number(ma2AtkBonusSel?.value||0) || 0,
      diceExpr: getMa2DiceExpr(),
      flatBonus: Number(ma2DmgBonusSel?.value||0) || 0
    });

    if (maAdd && ma2Wrap){
      maAdd.onclick = ()=>{
        const p = currentPlayer();
        if (!p) return;
        // show + initialize defaults
        ma2Wrap.style.display = "";
        if (!p.mainAttack2){
          dispatch({
            type:"PLAYER_UPDATE",
            playerId: p.id,
            changes: {
              mainAttack2: { weaponName:"", attackBonus:5, damageDice:"1d6", damageBonus:3 }
            }
          });
        } else {
          render();
        }
      };
    }

    if (ma2DmgDiceSel){
      ma2DmgDiceSel.onchange = ()=>{
        if (ma2DmgDiceCustomWrap){
          ma2DmgDiceCustomWrap.style.display = (ma2DmgDiceSel.value==="custom") ? "" : "none";
        }
        const p = currentPlayer();
        if (!p) return;
        setDraft(p.id, "mainAttack2.damageDice", getMa2DiceExpr());
      };
    }
    if (ma2DmgDiceCustom){
      ma2DmgDiceCustom.oninput = ()=>{
        const p = currentPlayer();
        if (!p) return;
        if (ma2DmgDiceSel?.value==="custom") setDraft(p.id, "mainAttack2.damageDice", getMa2DiceExpr());
      };
    }
    if (ma2Weapon){
      ma2Weapon.oninput = ()=>{
        const p = currentPlayer();
        if (!p) return;
        setDraft(p.id, "mainAttack2.weaponName", ma2Weapon.value);
      };
    }
    if (ma2AtkBonusSel){
      ma2AtkBonusSel.onchange = ()=>{
        const p = currentPlayer();
        if (!p) return;
        setDraft(p.id, "mainAttack2.attackBonus", ma2AtkBonusSel.value);
      };
    }
    if (ma2DmgBonusSel){
      ma2DmgBonusSel.onchange = ()=>{
        const p = currentPlayer();
        if (!p) return;
        setDraft(p.id, "mainAttack2.damageBonus", ma2DmgBonusSel.value);
      };
    }

    if (ma2RollToHit){
      ma2RollToHit.onclick = ()=>{
        const { weaponName, atkBonus } = getMa2FromInputs();
        const d20 = randInt(1,20);
        const total = d20 + atkBonus;
        const critTxt = (d20===20) ? " — <b>CRIT!</b>" : (d20===1 ? " — <b>Natural 1</b>" : "");
        if (ma2Out) ma2Out.innerHTML =
          "<b>" + escapeHtml(weaponName||"Attack 2") + ":</b> To-Hit <span class=\"k\">" + escapeHtml(total) +
          "</span> <span class=\"hint\">(d20=" + d20 + (atkBonus ? (" + " + atkBonus) : "") + ")</span>" + critTxt;
      };
    }
    if (ma2RollDamage){
      ma2RollDamage.onclick = ()=>{
        const { weaponName, diceExpr, flatBonus } = getMa2FromInputs();
        const r = rollDice(diceExpr);
        if (!r){
          if (ma2Out) ma2Out.innerHTML = `<span class="hint">Enter damage like <b>1d8</b> or <b>2d6+3</b>.</span>`;
          return;
        }
        const total = r.total + flatBonus;
        const detail = `${r.n}d${r.faces}[${r.rolls.join(",")}]${r.mod ? (r.mod>0?`+${r.mod}`:`${r.mod}`) : ""}${flatBonus ? ` + ${flatBonus}` : ""}`;
        if (ma2Out) ma2Out.innerHTML = `<b>${escapeHtml(weaponName||"Damage 2")}:</b> <span class="k">${escapeHtml(total)}</span> <span class="hint">(${escapeHtml(detail)})</span>`;
      };
    }
    if (ma2RollBoth){
      ma2RollBoth.onclick = ()=>{
        const { weaponName, atkBonus, diceExpr, flatBonus } = getMa2FromInputs();
        const d20 = randInt(1,20);
        const toHit = d20 + atkBonus;
        const critTxt = (d20===20) ? " — <b>CRIT!</b>" : (d20===1 ? " — <b>Natural 1</b>" : "");
        const r = rollDice(diceExpr);
        const dmgHtml = r
          ? (() => {
              const total = r.total + flatBonus;
              const detail = `${r.n}d${r.faces}[${r.rolls.join(",")}]${r.mod ? (r.mod>0?`+${r.mod}`:`${r.mod}`) : ""}${flatBonus ? ` + ${flatBonus}` : ""}`;
              return `Damage <span class="k">${escapeHtml(total)}</span> <span class="hint">(${escapeHtml(detail)})</span>`;
            })()
          : `<span class="hint">Damage: enter like 1d8 or 2d6+3</span>`;

        if (ma2Out) ma2Out.innerHTML =
          "<b>" + escapeHtml(weaponName||"Attack 2") + ":</b><br/>" +
          "To-Hit <span class=\"k\">" + escapeHtml(toHit) + "</span> " +
          "<span class=\"hint\">(d20=" + d20 + (atkBonus ? (" + " + atkBonus) : "") + ")</span>" +
          critTxt + "<br/>" +
          dmgHtml;
      };
    }

    if (ma2Save){
      ma2Save.onclick = ()=>{
        const p = currentPlayer();
        if (!p) return;
        const { weaponName, atkBonus, diceExpr, flatBonus } = getMa2FromInputs();
        dispatch({
          type:"PLAYER_UPDATE",
          playerId: p.id,
          changes: {
            mainAttack2: {
              weaponName,
              attackBonus: Number(atkBonus)||0,
              damageDice: String(diceExpr||"").trim(),
              damageBonus: Number(flatBonus)||0
            }
          }
        });
        if (ma2Out) ma2Out.innerHTML = `<span class="hint">Saved.</span>`;
      };
    }
  }

  function getMaDiceExpr(){
    if (maDmgDiceSel.value==="custom") return String(maDmgDiceCustom.value||"").trim();
    return String(maDmgDiceSel.value||"").trim();
  }
  function getMaFromInputs(){
    return {
      weaponName: String(maWeapon.value||"").trim(),
      atkBonus: Number(maAtkBonusSel.value||0) || 0,
      diceExpr: getMaDiceExpr(),
      flatBonus: Number(maDmgBonusSel.value||0) || 0
    };
  }

  // -----------------------------
  // Rendering
  // -----------------------------
  function currentPlayer(){
    const p = playerById(selectedPcId) || state.players?.[0] || null;
    if (p && !selectedPcId) selectedPcId = p.id;
    return p;
  }

  function render(){
    captureFocus();

    // Apply synced background image (if any)
try{
  const bg = String(state?.ui?.backgroundUrl || state?.meta?.backgroundUrl || "");
  if (bg && bg.startsWith("data:image")){
    document.body.classList.add("hasBg");
    // Dark overlay keeps UI readable; cover prevents odd tiling.
    document.body.style.backgroundImage = `linear-gradient(rgba(11,16,32,.62), rgba(11,16,32,.62)), url(${bg})`;
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundAttachment = "fixed";
  } else {
    document.body.classList.remove("hasBg");
    document.body.style.backgroundImage = "";
    document.body.style.backgroundSize = "";
    document.body.style.backgroundPosition = "";
    document.body.style.backgroundRepeat = "";
    document.body.style.backgroundAttachment = "";
  }
} catch {}
roomLabel.textContent = room;
    btnPlayerRole.classList.toggle("on", role==="player");
    btnDMRole.classList.toggle("on", role==="dm");
    dmControlsPanel.style.display = (role==="dm") ? "" : "none";

    // character select
    const pcs = state.players || [];
    if (!selectedPcId) selectedPcId = pcs[0]?.id || "";
    if (!pcs.some(p=>String(p.id)===String(selectedPcId))) selectedPcId = pcs[0]?.id || "";
    saveSelectedPc(room, selectedPcId);

    charSelect.innerHTML = pcs.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} — ${escapeHtml(p.class||"")}</option>`).join("");
    charSelect.value = selectedPcId;

    if (tab==="hud") renderHUD();
    else if (tab==="enc") renderEncounter();
    else if (tab==="npc") renderNPC();
    else if (tab==="party") renderParty();
    else if (tab==="map") renderMap();
    else if (tab==="notes") renderNotes();
    else if (tab==="guide") renderGuide();

    restoreFocus();
  }

  function renderHUD(){
    const p = currentPlayer();
    if (!p) {
      charHeaderCard.innerHTML = `<div class="meta"><div class="name">No character</div></div>`;
      return;
    }

    // header card w/ condition overlay
    const mergedConds = getPcMergedConditions(p.id);
    const color = overlayColorFor(mergedConds);
    const on = mergedConds.length ? "condOn" : "";
    const title = mergedConds.length ? mergedConds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "";

    const hp = p.hp || { typical:0, current:0, temp:0 };
    const effective = (Number(hp.current||0) + Number(hp.temp||0));
    const hpPct = Math.max(0,Math.min(100, ((Number(hp.current)||0)/(Number(hp.typical)||1))*100));

    const ac = Number(p.ac||p.armorClass||10);
    const lvl = Number(p.level||1);
    const t = xpToNext(lvl);

    const totalXp = Math.max(0, Number(p.xp||0));
    const maxed = !!t.max;
    const into = maxed ? 1 : Math.max(0, (totalXp - t.min));
    const span = maxed ? 1 : Math.max(1, t.next - t.min);
    const xpPct = maxed ? 100 : Math.round(Math.max(0, Math.min(1, into/span))*100);
    const xpLeft = maxed ? 0 : Math.max(0, (t.next - totalXp));

    const avatar = p.avatarUrl || avatarSvg(p.avatarSeed||p.id, initials(p.name));

    // Optional fields (shown in the header for quick reference)
    const cls = String(p.class||"").trim();
    const subc = String(p.subclass||"").trim();
    let clsLine = cls;
    if (subc && clsLine) clsLine = `${clsLine} (${subc})`;
    else if (subc && !clsLine) clsLine = subc;
    const headerLine = [String(p.race||"").trim(), clsLine, `L${p.level||1}`].filter(Boolean).join(" • ");

    charHeaderCard.innerHTML = `
      <div class="thumb ${on}" style="--condColor:${escapeHtml(color)}" title="${escapeHtml(title)}">
        <img alt="" src="${escapeHtml(avatar)}">
        <button class="thumbBtn" id="btnAvatarUpload" title="Upload character image">📷</button>
        <input id="avatarFile" class="thumbFile" type="file" accept="image/*" />
        <div class="condOverlay"></div>
        <div class="condRing"></div>
      </div>
      <div class="meta">
        <div class="row" style="align-items:center;justify-content:space-between">
          <div style="flex:1; min-width:240px">
            <div class="name">${escapeHtml(p.name||"")}</div>
            <div class="sub">${escapeHtml(headerLine)}</div>
            <div class="sub">AC <span class="k">${escapeHtml(p.armorClass ?? p.ac ?? 10)}</span> • PB <span class="k">${escapeHtml(getProfBonus(p))}</span></div>
            <div class="row" id="hudCondTop" style="margin-top:8px; gap:8px; align-items:center; flex-wrap:wrap">
              <div class="row" style="gap:8px; align-items:center; flex-wrap:wrap">
                ${mergedConds.length ? mergedConds.map(c=>`<span class="tag" style="border-color:rgba(124,92,255,.35);background:rgba(124,92,255,.12)">${escapeHtml(COND_EMOJI[c]||"•")} ${escapeHtml(c)}</span>`).join("") : `<span class="tiny">No active conditions</span>`}
              </div>
              <button class="btn condMini" id="hudCondEdit" title="Edit conditions">${mergedConds.length ? "Edit" : "Add"} conditions</button>
            </div>
          </div>
          <div class="row" style="gap:10px;align-items:center;justify-content:flex-end">
            <div class="acBadge" id="acBadge" title="Click to edit AC">
              <div class="lbl">AC</div>
              <div class="val">${escapeHtml(ac)}</div>
              <div class="ico">🛡️</div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
              <div class="xpRing" id="xpRing" style="--pct:${xpPct}%" title="${maxed ? "MAX LEVEL" : `XP to next level: ${escapeHtml(into)}/${escapeHtml(span)}`}">
                <div class="inner">
                  <div class="lvl">${escapeHtml(lvl)}</div>
                </div>
              </div>
              <div class="xpMiniBtns" aria-label="Quick XP">
                <button class="btn xpMini" id="xpMiniNeg25">-25</button>
                <button class="btn xpMini" id="xpMini25">+25</button>
                <button class="btn xpMini" id="xpMini50">+50</button>
                <button class="btn xpMini" id="xpMini100">+100</button>
              </div>
              <div class="tiny" id="xpNums" style="text-align:center;max-width:120px">XP <span class="k">${escapeHtml(totalXp)}</span> • <span class="k">${escapeHtml(maxed ? "MAX" : xpLeft)}</span> ${maxed ? "" : "left"}</div>
            </div>
          </div>
        </div>

        <div class="tiny" style="margin-top:10px">HP (Current + Temp = Effective)</div>
        <div class="bar ${mergedConds.length ? "condHL" : ""}">
          <div style="width:${hpPct}%"></div>
          <div class="barText">${escapeHtml(effective)} effective • ${escapeHtml(hp.current||0)}+${escapeHtml(hp.temp||0)} / ${escapeHtml(hp.typical||0)}</div>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn bad" id="hpMiniDown">-1 HP</button>
          <button class="btn good" id="hpMiniUp">+1 HP</button>
        </div>
      </div>
    `;

    // Avatar upload (phone-friendly): store as *compressed* data URL in player.avatarUrl and sync via sockets
    const btnAvatarUpload = document.getElementById("btnAvatarUpload");
    const avatarFile = document.getElementById("avatarFile");
    if (btnAvatarUpload && avatarFile) {
      btnAvatarUpload.onclick = (ev) => {
        ev.preventDefault();
        try { avatarFile.click(); } catch {}
      };
      avatarFile.onchange = () => {
        const file = avatarFile.files && avatarFile.files[0];
        if (!file) return;
        // Hard guard: if it's huge, we'll still try to compress, but warn if it's extreme.
        if (file.size > 10 * 1024 * 1024) {
          openModal("Image too large", `<div class="hint">Please choose an image under ~10MB. (Large photos can fail to sync.)</div>`);
          avatarFile.value = "";
          return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || "");
          if (!dataUrl.startsWith("data:image")) return;

          // Compress client-side so phone + desktop sync reliably.
          // Max dimension ~512px, JPEG quality ~0.85.
          const compressed = await compressImageDataUrl(dataUrl, 512, 0.85);
          dispatch({ type: "PLAYER_UPDATE", playerId: p.id, changes: { avatarUrl: compressed } });
        };
        reader.readAsDataURL(file);
      };
    }

    // AC badge (editable + synced)
    const acBadge = document.getElementById("acBadge");
    if (acBadge){
      acBadge.onclick = ()=>{
        openModal(`Armor Class — ${escapeHtml(p.name||"")}`, `
          <div class="tiny">Set your Armor Class (syncs to DM + encounter).</div>
          <div style="margin-top:10px">
            <div class="tiny">AC</div>
            <input id="acEdit" type="number" min="0" step="1" value="${escapeHtml(ac)}" />
          </div>
          <div class="row" style="justify-content:flex-end;margin-top:12px">
            <button class="btn" id="acCancel">Cancel</button>
            <button class="btn accent" id="acSave">Save</button>
          </div>
        `);
        const cancel = document.getElementById("acCancel");
        const save = document.getElementById("acSave");
        if (cancel) cancel.onclick = closeModal;
        if (save) save.onclick = ()=>{
          const v = Number(document.getElementById("acEdit")?.value ?? ac) || 0;
          setDraft(p.id, "ac", String(v));
          dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ armorClass:v, ac:v } });
          closeModal();
        };
      };
    }

    // XP mini buttons (kept in header; existing XP panel buttons still work)
    const xpMiniNeg25 = document.getElementById("xpMiniNeg25");
    const xpMini25 = document.getElementById("xpMini25");
    const xpMini50 = document.getElementById("xpMini50");
    const xpMini100 = document.getElementById("xpMini100");
    if (xpMiniNeg25) xpMiniNeg25.onclick = () => dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:-25 });
    if (xpMini25) xpMini25.onclick = () => dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:25 });
    if (xpMini50) xpMini50.onclick = () => dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:50 });
    if (xpMini100) xpMini100.onclick = () => dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:100 });

    // Conditions edit (moved to top header)
    const hudCondEdit = document.getElementById("hudCondEdit");
    if (hudCondEdit) hudCondEdit.onclick = () => openPcCondModal(p);

    // HP mini buttons (syncs to DM + encounter)
    const hpMiniDown = document.getElementById("hpMiniDown");
    const hpMiniUp = document.getElementById("hpMiniUp");
    if (hpMiniDown) hpMiniDown.onclick = () => {
      const cur = Number(p.hp?.current ?? 0);
      dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ current: cur - 1 } });
    };
    if (hpMiniUp) hpMiniUp.onclick = () => {
      const cur = Number(p.hp?.current ?? 0);
      dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ current: cur + 1 } });
    };

    // hydrate basic inputs (focus-safe)
    setIfNotFocused(charName, p.id, "name", p.name);
    setIfNotFocused(charClass, p.id, "class", p.class);
    setIfNotFocused(charSubclass, p.id, "subclass", p.subclass);
    setIfNotFocused(charRace, p.id, "race", p.race);
    setIfNotFocused(charLevel, p.id, "level", p.level);
    setIfNotFocused(charAC, p.id, "ac", (p.armorClass ?? p.ac ?? 10));
    setIfNotFocused(profBonus, p.id, "profBonus", getProfBonus(p));
    setIfNotFocused(charNotes, p.id, "charNotes", (p.charNotes ?? p.notes ?? ""));
    setIfNotFocused(charFeats, p.id, "feats", (p.feats ?? ""));

    setIfNotFocused(xpCurrent, p.id, "xp", p.xp||0);
    // xp bar
    xpBarFill.style.width = `${xpPct}%`;
    xpBarText.textContent = maxed ? `MAX` : `${into}/${span} to next`;

    setIfNotFocused(hpCurrent, p.id, "hp.current", hp.current);
    setIfNotFocused(hpMax, p.id, "hp.typical", hp.typical);
    setIfNotFocused(hpTemp, p.id, "hp.temp", hp.temp);

    hpBarFill.style.width = `${hpPct}%`;
    hpBarText.textContent = `${effective} effective • ${hp.current||0}+${hp.temp||0} / ${hp.typical||0}`;
    hpEffText.innerHTML = `Effective HP: <b>${escapeHtml(effective)}</b> (Current + Temp)`;

    // main attack hydrate
    hydrateMainAttack(p);
    hydrateMainAttack2(p);

    // abilities & skills
    renderAbilitiesAndSkills(p);

    // conditions
    renderPcConditions(p);

    // resources + slots
    renderResourcesAndSlots(p);

    // spells
    renderSpells(p);

    // gear
    renderGear(p);

    // items (focus-safe)
    setIfNotFocused(itemsText, p.id, "itemsText", p.itemsText || "");
  }

  function setIfNotFocused(el, playerId, field, fallback){
    if (!el) return;
    const id = el.id;
    if (id && isFocused(id)) return;

    const v = getDraft(playerId, field, fallback);
    if (String(el.value ?? "") !== String(v ?? "")) el.value = v;
  }

  function getProfBonus(p){
    // if user stored profBonus directly, use it; otherwise calculate by level
    const pb = p.profBonus;
    if (pb !== undefined && pb !== null && pb !== "") return Number(pb) || 0;
    const lvl = Number(p.level||1);
    // 5e defaults
    if (lvl>=17) return 6;
    if (lvl>=13) return 5;
    if (lvl>=9) return 4;
    if (lvl>=5) return 3;
    return 2;
  }

  function getAbilities(p){
    const a = p.abilities || {};
    return {
      str: Number(a.str ?? 10),
      dex: Number(a.dex ?? 10),
      con: Number(a.con ?? 10),
      int: Number(a.int ?? 10),
      wis: Number(a.wis ?? 10),
      cha: Number(a.cha ?? 10),
    };
  }

  function getSkillProfs(p){
    return (p.skillProfs && typeof p.skillProfs==="object") ? p.skillProfs : {};
  }

  // Conditions merging: PC.conditions + encounter entry.conditions (if any)
  function getPcMergedConditions(playerId){
    const p = playerById(playerId);
    const base = Array.isArray(p?.conditions) ? p.conditions : [];
    const e = entryByPlayer(playerId);
    const extra = Array.isArray(e?.conditions) ? e.conditions : [];
    const merged = Array.from(new Set([...base, ...extra].map(String))).filter(Boolean);
    return merged;
  }

  function hydrateMainAttack(p){
    const ma = (p.mainAttack && typeof p.mainAttack==="object") ? p.mainAttack : {};
    const savedWeapon = getDraft(p.id, "mainAttack.weaponName", ma.weaponName || "");
    const savedAtk = Number(getDraft(p.id, "mainAttack.attackBonus", (ma.attackBonus ?? 5)) || 5);
    const savedDmgBonus = Number(getDraft(p.id, "mainAttack.damageBonus", (ma.damageBonus ?? 3)) || 3);
    const savedDice = String(getDraft(p.id, "mainAttack.damageDice", ma.damageDice || "1d8") || "1d8").trim();

    if (!isFocused("maWeapon")) maWeapon.value = savedWeapon;

    // selects
    const atkOpts = Array.from(maAtkBonusSel.options).map(o=>String(o.value));
    maAtkBonusSel.value = atkOpts.includes(String(savedAtk)) ? String(savedAtk) : "5";

    const dmgOpts = Array.from(maDmgBonusSel.options).map(o=>String(o.value));
    maDmgBonusSel.value = dmgOpts.includes(String(savedDmgBonus)) ? String(savedDmgBonus) : "3";

    const diceOpts = Array.from(maDmgDiceSel.options).map(o=>String(o.value));
    if (diceOpts.includes(savedDice)) {
      maDmgDiceSel.value = savedDice;
      maDmgDiceCustomWrap.style.display = "none";
    } else {
      maDmgDiceSel.value = "custom";
      maDmgDiceCustomWrap.style.display = "";
      if (!isFocused("maDmgDiceCustom")) maDmgDiceCustom.value = savedDice;
    }
  }

  function hydrateMainAttack2(p){
    if (!ma2Wrap) return;
    const ma = (p.mainAttack2 && typeof p.mainAttack2==="object") ? p.mainAttack2 : null;
    // Show if saved or if user opened the panel previously (draft present)
    const hasDraft = !!getDraft(p.id, "mainAttack2.weaponName", "");
    if (!ma && !hasDraft){
      ma2Wrap.style.display = "none";
      return;
    }
    ma2Wrap.style.display = "";

    const savedWeapon = getDraft(p.id, "mainAttack2.weaponName", ma?.weaponName || "");
    const savedAtk = Number(getDraft(p.id, "mainAttack2.attackBonus", (ma?.attackBonus ?? 5)) || 5);
    const savedDmgBonus = Number(getDraft(p.id, "mainAttack2.damageBonus", (ma?.damageBonus ?? 3)) || 3);
    const savedDice = String(getDraft(p.id, "mainAttack2.damageDice", ma?.damageDice || "1d6") || "1d6").trim();

    if (ma2Weapon && !isFocused("ma2Weapon")) ma2Weapon.value = savedWeapon;

    if (ma2AtkBonusSel){
      const opts = Array.from(ma2AtkBonusSel.options).map(o=>String(o.value));
      ma2AtkBonusSel.value = opts.includes(String(savedAtk)) ? String(savedAtk) : "5";
    }
    if (ma2DmgBonusSel){
      const opts = Array.from(ma2DmgBonusSel.options).map(o=>String(o.value));
      ma2DmgBonusSel.value = opts.includes(String(savedDmgBonus)) ? String(savedDmgBonus) : "3";
    }
    if (ma2DmgDiceSel){
      const diceOpts = Array.from(ma2DmgDiceSel.options).map(o=>String(o.value));
      if (diceOpts.includes(savedDice)){
        ma2DmgDiceSel.value = savedDice;
        if (ma2DmgDiceCustomWrap) ma2DmgDiceCustomWrap.style.display = "none";
      } else {
        ma2DmgDiceSel.value = "custom";
        if (ma2DmgDiceCustomWrap) ma2DmgDiceCustomWrap.style.display = "";
        if (ma2DmgDiceCustom && !isFocused("ma2DmgDiceCustom")) ma2DmgDiceCustom.value = savedDice;
      }
    }
  }

  function renderAbilitiesAndSkills(p){
    const ab = getAbilities(p);
    const pb = Number(getDraft(p.id, "profBonus", getProfBonus(p)) || 0);
    const skillProfs = getSkillProfs(p);

    // abilities row
    abilitiesRow.innerHTML = ABILITIES.map(a=>{
      const score = Number(getDraft(p.id, `ab.${a.key}`, ab[a.key]) || ab[a.key] || 10);
      const mod = abilityMod(score);
      return `
        <div style="min-width:160px">
          <div class="tiny">${escapeHtml(a.label)}</div>
          <input id="abil_${escapeHtml(a.key)}" data-abil="${escapeHtml(a.key)}" type="number" value="${escapeHtml(score)}"/>
          <div class="hint">Mod: <b>${escapeHtml(fmtMod(mod))}</b></div>
        </div>
      `;
    }).join("");

    // skills list
    skillsList.innerHTML = `<div class="skillGrid">` + SKILLS.map(s=>{
      const mod = abilityMod(p.abilities?.[s.ability]);
      const prof = !!(p.skillProfs||{})[s.key];
      const bonus = mod + (prof ? Number(p.profBonus||2) : 0);
      return `
        <div class="skillItem" data-skillinfo="${escapeHtml(s.key)}">
          <div class="left">
            <div class="nm">${escapeHtml(s.name)}</div>
            <div class="sub">${s.ability.toUpperCase()} ${fmtMod(mod)} ${prof?`• PROF (+${Number(p.profBonus||2)})`:`• no prof`}</div>
          </div>
          <div class="right">
            <span class="tag">${fmtMod(bonus)}</span>
            <span class="chip ${prof?'on':''}" data-skillprof="${escapeHtml(s.key)}">PROF</span>
          </div>
        </div>`;
    }).join("") + `</div>`;;

    // bind ability inputs
    abilitiesRow.querySelectorAll("[data-abil]").forEach(inp=>{
      inp.oninput = ()=>{
        const key = inp.getAttribute("data-abil");
        if (!key) return;
        setDraft(p.id, `ab.${key}`, inp.value);
        scheduleDispatch(p.id, `ab.${key}`, 300, ()=>{
          const pNow = currentPlayer();
          if (!pNow) return;
          const cur = getAbilities(pNow);
          const next = Object.assign({}, cur, { [key]: Number(inp.value||10) });
          dispatch({ type:"PLAYER_UPDATE", playerId:pNow.id, changes:{ abilities: next } });
        });
      };
    });

    // bind skill toggles (persist full map, like phone)
    skillsList.querySelectorAll("[data-skillprof]").forEach(btn=>{
      btn.onclick = (ev)=>{
        ev.preventDefault();
        ev.stopPropagation();
        const sk = btn.getAttribute("data-skillprof");
        if (!sk) return;
        const pNow = currentPlayer();
        if (!pNow) return;

        const base = getSkillProfs(pNow);
        const next = Object.assign({}, base);
        next[sk] = !base[sk];

        dispatch({ type:"PLAYER_UPDATE", playerId:pNow.id, changes:{ skillProfs: next } });
      };
    });

    // click a skill row to view its description (DMG/PHB-style quick reference)
    skillsList.querySelectorAll("[data-skillinfo]").forEach(row=>{
      row.onclick = ()=>{
        const sk = String(row.getAttribute("data-skillinfo")||"").trim();
        const info = SKILL_INFO[sk];
        if (!info) return;
        openModal(info.name || "Skill", `
          <div class="card" style="margin:0">
            <div class="content">
              <div class="hint" style="margin-bottom:8px"><b>What it covers:</b> ${escapeHtml(info.why||"")}</div>
              ${info.dc ? `<div class="hint"><b>Common DCs:</b> ${escapeHtml(info.dc)}</div>` : ""}
            </div>
          </div>
        `);
      };
    });

    // bind name/class/race/level/ac/pb/xp/hp inputs (debounced)
    charName.oninput = ()=>{
      setDraft(p.id, "name", charName.value);
      scheduleDispatch(p.id, "name", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ name: charName.value } }));
    };
    charClass.oninput = ()=>{
      setDraft(p.id, "class", charClass.value);
      scheduleDispatch(p.id, "class", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ class: charClass.value } }));
    };
    if (charSubclass) charSubclass.oninput = ()=>{
      setDraft(p.id, "subclass", charSubclass.value);
      scheduleDispatch(p.id, "subclass", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ subclass: charSubclass.value } }));
    };
    charRace.oninput = ()=>{
      setDraft(p.id, "race", charRace.value);
      scheduleDispatch(p.id, "race", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ race: charRace.value } }));
    };
    charLevel.oninput = ()=>{
      setDraft(p.id, "level", charLevel.value);
      scheduleDispatch(p.id, "level", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ level: Number(charLevel.value||1) } }));
    };
    charAC.oninput = ()=>{
      setDraft(p.id, "ac", charAC.value);
      scheduleDispatch(p.id, "ac", 250, ()=>{
        const v = Number(charAC.value||10)||10;
        dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ armorClass:v, ac:v } });
      });
    };
    profBonus.oninput = ()=>{
      setDraft(p.id, "profBonus", profBonus.value);
      scheduleDispatch(p.id, "profBonus", 300, ()=> dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ profBonus: Number(profBonus.value||0) } }));
    };

    charNotes.oninput = ()=>{
      setDraft(p.id, "charNotes", charNotes.value);
      scheduleDispatch(p.id, "charNotes", 350, ()=>{
        dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ charNotes: String(charNotes.value ?? "") } });
      });
    };

    if (charFeats) charFeats.oninput = ()=>{
      setDraft(p.id, "feats", charFeats.value);
      scheduleDispatch(p.id, "feats", 350, ()=>{
        dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ feats: String(charFeats.value ?? "") } });
      });
    };
  }

  function openPcCondModal(p){
    if (!p) return;
    const merged = getPcMergedConditions(p.id);
    const base = Array.isArray(p.conditions) ? p.conditions.map(String) : [];
    const chips = CONDITIONS.map(c=>{
      const onMerged = merged.includes(c);
      const onBase = base.includes(c);
      const emoji = COND_EMOJI[c] || "•";
      const cls = onMerged ? "on" : "";
      const title = onBase ? "" : (onMerged ? " (from encounter)" : "");
      return `<span class="chip ${cls}" data-pccondmodal="${escapeHtml(c)}">${emoji} ${escapeHtml(c)}${title}</span>`;
    }).join("");
    openModal(`Conditions — ${escapeHtml(p.name)}`, `
      <div class="tiny" style="margin-bottom:8px">Tap to toggle <b>character</b> conditions. Encounter conditions are controlled in the Encounter tab.</div>
      <div class="chips" id="pcCondModalChips">${chips}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px">
        <button class="btn" id="pcCondModalClose">Close</button>
      </div>
    `);

    const wrap = document.getElementById("pcCondModalChips");
    if (wrap){
      wrap.addEventListener("click", (e)=>{
        const chip = e.target.closest("[data-pccondmodal]");
        if (!chip) return;
        const cond = chip.getAttribute("data-pccondmodal");
        const cur = Array.isArray(p.conditions) ? p.conditions.map(String) : [];
        const next = cur.includes(cond) ? cur.filter(x=>x!==cond) : [...cur, cond];
        dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ conditions: next } });
      });
    }
    const closeBtn = document.getElementById("pcCondModalClose");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
  }

  function renderPcConditions(p){
    const merged = getPcMergedConditions(p.id);
    pcConds.innerHTML = CONDITIONS.map(c=>{
      const on = merged.includes(c);
      const emo = COND_EMOJI[c] || "•";
      return `<div class="chip ${on?"on":""}" data-pccond="${escapeHtml(c)}">${escapeHtml(emo)} ${escapeHtml(c)}</div>`;
    }).join("");

    pcCondActive.innerHTML = `<b>Active:</b> ${escapeHtml(merged.length ? merged.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—")}`;

    pcConds.querySelectorAll("[data-pccond]").forEach(ch=>{
      ch.onclick = ()=>{
        const c = ch.getAttribute("data-pccond");
        if (!c) return;
        // store on player.conditions (PC base), keep encounter entry conds separate for DM usage
        const cur = Array.isArray(p.conditions) ? p.conditions.slice() : [];
        const has = cur.includes(c);
        const next = has ? cur.filter(x=>x!==c) : cur.concat([c]);
        dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ conditions: next } });
      };
    });

    // (Edit button moved to the top HUD header; keep this as a fallback if it exists.)
    if (pcCondEdit) pcCondEdit.onclick = ()=> openPcCondModal(p);

    pcCondClear.onclick = ()=>{
      dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ conditions: [] } });
    };
  }

    function renderResourcesAndSlots(p){
    // Resources UI removed (wasn't functional). We only keep Spell Slots.
    const slots = p.spellcasting?.slots || {};
    const slotLvls = Object.keys(slots).sort((a,b)=>parseInt(a)-parseInt(b));

    // If the old resources box exists in a previous HTML, hide it safely.
    if (resourcesBox){
      resourcesBox.innerHTML = "";
      const panel = resourcesBox.closest?.(".panel");
      if (panel) panel.style.display = "none";
    }

    // slots
    slotsBox.innerHTML = slotLvls.length ? slotLvls.map(l=>{
      const max = slots[l].max ?? 0;
      const used = slots[l].used ?? 0;
      const dots = Array.from({length:max}).map((_,i)=>
        `<div class="slotDot ${i<used?"used":""}" data-slotlvl="${escapeHtml(l)}" data-idx="${i}">${escapeHtml(l)}</div>`
      ).join("");
      return `
        <div class="card" style="flex-direction:column;align-items:stretch">
          <div class="row" style="justify-content:space-between;align-items:center">
            <div class="name">Level ${escapeHtml(l)}</div>
            <div style="flex:0 0 160px">
              <div class="tiny">Max</div>
              <input type="number" data-slotmax="${escapeHtml(l)}" value="${escapeHtml(max)}"/>
            </div>
          </div>
          <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">${dots || `<span class="hint">Set Max to create dots.</span>`}</div>
        </div>
      `;
    }).join("") : `<div class="hint">No spell slots yet. If your class gets them later, set Level 1 Max to 2.</div>`;

    // wire
    slotsBox.querySelectorAll("[data-slotmax]").forEach(inp=>{
      inp.oninput = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level: inp.getAttribute("data-slotmax"), max: inp.value });
    });
    slotsBox.querySelectorAll("[data-slotlvl]").forEach(el=>{
      el.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_TOGGLE_USED", playerId:p.id, level: el.getAttribute("data-slotlvl"), index: el.getAttribute("data-idx") });
    });

    addL1.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level:"1", max:2 });
    addL2.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level:"2", max:2 });
  }

  function renderSpells(p){
    const cantrips = p.spellcasting?.cantrips || [];
    const spells = p.spellcasting?.spells || [];
    const slots = p.spellcasting?.slots || {};
    const slotLvls = Object.keys(slots).sort((a,b)=>parseInt(a)-parseInt(b));

    cantripsList.innerHTML = (cantrips.length ? cantrips : []).map(sp=>{
      const tok = spellRemoveToken(sp);
      return `
        <div class="card" style="align-items:center">
          <div class="meta">
            <div class="name">${escapeHtml(sp.name)}</div>
            <div class="sub">${escapeHtml(sp.range||"—")} • ${escapeHtml(sp.damage||"—")} ${escapeHtml(sp.damageType||"")}</div>
            <div class="sub">${escapeHtml(sp.attackSave||"")}</div>
          </div>
          <button class="btn" data-spellkey="${escapeHtml(sp.key || sp.id || sp.name)}">Details</button>
          <button class="btn bad" data-remspell-id="${escapeHtml(tok)}" data-remspell-key="${escapeHtml(sp.key||"")}" data-remspell-name="${escapeHtml(sp.name||"")}">Remove</button>
        </div>
      `;
    }).join("") || `<div class="hint">None</div>`;

    spellsList.innerHTML = (spells.length ? spells : []).map(sp=>{
      const tok = spellRemoveToken(sp);
      return `
        <div class="card" style="align-items:center">
          <div class="meta">
            <div class="name">${escapeHtml(sp.name)} <span class="tag">Lv ${escapeHtml(sp.level)}</span></div>
            <div class="sub">${escapeHtml(sp.range||"—")} • ${escapeHtml(sp.damage||"—")} ${escapeHtml(sp.damageType||"")}</div>
            <div class="sub">${escapeHtml(sp.attackSave||"")}</div>
          </div>
          <button class="btn" data-spellkey="${escapeHtml(sp.key || sp.id || sp.name)}">Details</button>
          <button class="btn bad" data-remspell-id="${escapeHtml(tok)}" data-remspell-key="${escapeHtml(sp.key||"")}" data-remspell-name="${escapeHtml(sp.name||"")}">Remove</button>
        </div>
      `;
    }).join("") || `<div class="hint">None</div>`;

    // Inline spell slots (for spellcasters) — replaces the separate Spell Slots panel to reduce scrolling.
    if (slotsInline){
      const showInline = (cantrips.length || spells.length || slotLvls.length);
      if (slotsPanel) slotsPanel.style.display = showInline ? "none" : "";

      if (!showInline){
        slotsInline.innerHTML = "";
      } else {
        const rows = slotLvls.map(l=>{
          const max = Number(slots[l]?.max||0);
          const used = Number(slots[l]?.used||0);
          const dots = Array.from({length:max}).map((_,i)=>
            `<div class="slotDot ${i<used?"used":""}" data-inlineslotlvl="${escapeHtml(l)}" data-idx="${i}">${escapeHtml(l)}</div>`
          ).join("");

          return `
            <div class="card" style="flex-direction:column;align-items:stretch">
              <div class="row" style="justify-content:space-between;align-items:center">
                <div class="name">Slots L${escapeHtml(l)}</div>
                <div style="flex:0 0 140px">
                  <div class="tiny">Max</div>
                  <input type="number" data-inlineslotmax="${escapeHtml(l)}" value="${escapeHtml(max)}"/>
                </div>
              </div>
              <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">${dots || `<span class="hint">Set Max to create dots.</span>`}</div>
            </div>
          `;
        }).join("");

        slotsInline.innerHTML = `
          <div class="panel" style="box-shadow:none">
            <h2><span>Spell Slots</span><span class="tiny">click dots</span></h2>
            <div class="content">
              <div class="row">
                <button class="btn" id="inlineAddL1">Add L1=2</button>
                <button class="btn" id="inlineAddL2">Add L2=2</button>
              </div>
              ${rows || `<div class="hint">No spell slots yet. Set L1 Max if you have them.</div>`}
            </div>
          </div>
        `;

        // wire inline controls
        slotsInline.querySelectorAll("[data-inlineslotmax]").forEach(inp=>{
          inp.oninput = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level: inp.getAttribute("data-inlineslotmax"), max: inp.value });
        });
        slotsInline.querySelectorAll("[data-inlineslotlvl]").forEach(el=>{
          el.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_TOGGLE_USED", playerId:p.id, level: el.getAttribute("data-inlineslotlvl"), index: el.getAttribute("data-idx") });
        });
        const a1 = slotsInline.querySelector("#inlineAddL1");
        const a2 = slotsInline.querySelector("#inlineAddL2");
        if (a1) a1.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level:"1", max:2 });
        if (a2) a2.onclick = ()=>dispatch({ type:"PLAYER_SLOTS_SET_MAX", playerId:p.id, level:"2", max:2 });
      }
    }

    // spell add/search
    if (spellSearch.dataset.bound !== "1"){
      spellSearch.dataset.bound = "1";
      spellSearch.oninput = ()=> refreshSpellChoices(spellSearch.value || "");
    }
    if (spellPick.dataset.bound !== "1"){
      spellPick.dataset.bound = "1";
      refreshSpellChoices(spellSearch.value || "");
    }
    spellAddBtn.onclick = async ()=>{
      const key = spellPick.value;
      if (!key) return;
      try{
        const sp = await fetchSpellByKey(key);
        dispatch({ type:"PLAYER_ADD_SPELL_CUSTOM", playerId:p.id, spell: sp });
      }catch(err){
        console.error(err);
        openModal("Spell Error", `<div class="hint">Could not load that spell.</div>`);
      }
    };

    // Add a custom spell (user-entered) that behaves like a library spell in the HUD.
    if (spellCustomBtn){
      spellCustomBtn.onclick = ()=>{
        openModal("Custom Spell", `
          <div class="hint">Create a custom spell/cantrip. It will appear in your Cantrips/Spells list and open with the same Details view as library spells.</div>

          <div class="row" style="margin-top:10px">
            <div style="flex:1">
              <div class="tiny">Name</div>
              <input id="csName" placeholder="e.g., Thorn Lash" />
            </div>
            <div style="flex:0 0 140px">
              <div class="tiny">Level</div>
              <input id="csLevel" type="number" min="0" max="9" value="0" />
            </div>
          </div>

          <div class="row">
            <div style="flex:1">
              <div class="tiny">School</div>
              <input id="csSchool" placeholder="Evocation" />
            </div>
            <div style="flex:1">
              <div class="tiny">Casting Time</div>
              <input id="csCast" placeholder="1 action" />
            </div>
          </div>

          <div class="row">
            <div style="flex:1">
              <div class="tiny">Range</div>
              <input id="csRange" placeholder="60 feet" />
            </div>
            <div style="flex:1">
              <div class="tiny">Duration</div>
              <input id="csDuration" placeholder="Instantaneous" />
            </div>
          </div>

          <div class="row">
            <div style="flex:1">
              <div class="tiny">Components</div>
              <input id="csComponents" placeholder="V, S, M" />
            </div>
            <div style="flex:1">
              <div class="tiny">Attack/Save</div>
              <input id="csAttackSave" placeholder="Ranged Spell Attack / DEX save" />
            </div>
          </div>

          <div class="row">
            <div style="flex:1">
              <div class="tiny">Damage/Effect</div>
              <input id="csDamage" placeholder="2d6" />
            </div>
            <div style="flex:1">
              <div class="tiny">Damage Type</div>
              <input id="csDamageType" placeholder="piercing" />
            </div>
          </div>

          <div style="margin-top:10px">
            <div class="tiny">Description</div>
            <textarea id="csFull" style="min-height:160px" placeholder="Full spell text..."></textarea>
          </div>

          <div class="row" style="margin-top:10px;justify-content:flex-end;gap:8px">
            <button class="btn" id="csPreview">Preview</button>
            <button class="btn accent" id="csAdd">Add Spell</button>
            <button class="btn" id="csCancel">Cancel</button>
          </div>
        `);

        const buildSpell = ()=>{
          const name = String($("csName")?.value||"").trim();
          const lvl = clampInt($("csLevel")?.value, 0);
          const full = String($("csFull")?.value||"").trim();
          const school = String($("csSchool")?.value||"").trim();
          const cast = String($("csCast")?.value||"").trim();
          const range = String($("csRange")?.value||"").trim();
          const duration = String($("csDuration")?.value||"").trim();
          const components = String($("csComponents")?.value||"").trim();
          const attackSave = String($("csAttackSave")?.value||"").trim();
          const damage = String($("csDamage")?.value||"").trim();
          const damageType = String($("csDamageType")?.value||"").trim();
          const short = (full.split("\n")[0] || "").trim();

          return {
            id: uid("spell"),
            source: "custom",
            key: "",
            name: name || "Custom Spell",
            level: clamp(lvl, 0, 9),
            school: school || "—",
            cast: cast || "—",
            range: range || "—",
            duration: duration || "—",
            components: components || "—",
            attackSave: attackSave || "—",
            damage: damage || "—",
            damageType: damageType || "—",
            short: short || "—",
            full: full || "(No description provided.)",
            scaling: "—",
            utility: "",
          };
        };

        $("csCancel").onclick = closeModal;
        $("csPreview").onclick = ()=> openSpellModal(buildSpell());
        $("csAdd").onclick = ()=>{
          const sp = buildSpell();
          if (!String(sp.name||"").trim()){
            openModal("Custom Spell", `<div class="hint">Please enter a spell name.</div>`);
            return;
          }
          dispatch({ type:"PLAYER_ADD_SPELL_CUSTOM", playerId:p.id, spell: sp });
          closeModal();
        };
      };
    }

    // remove spell
    document.querySelectorAll("[data-remspell-id]").forEach(btn=>{
      btn.onclick = ()=>{
        dispatch({
          type:"PLAYER_REMOVE_SPELL",
          playerId:p.id,
          spellId: btn.getAttribute("data-remspell-id") || "",
          spellKey: btn.getAttribute("data-remspell-key") || "",
          spellName: btn.getAttribute("data-remspell-name") || ""
        });
      };
    });

    // details click: same “fill missing” logic as phone
    document.querySelectorAll("[data-spellkey]").forEach(btn=>{
      btn.onclick = async ()=>{
        const keyOrId = btn.getAttribute("data-spellkey");
        if (!keyOrId) return;

        let spell = null;
        const list = [...(p.spellcasting?.cantrips||[]), ...(p.spellcasting?.spells||[])];

        spell =
          list.find(s => s?.key === keyOrId) ||
          list.find(s => s?.id === keyOrId) ||
          list.find(s => s?.name === keyOrId) ||
          null;

        const isBlank = (v)=> {
          const t = String(v ?? "").trim();
          return (!t || t === "—" || t.toLowerCase() === "n/a");
        };
        const missing = (s)=> !s || isBlank(s.full) || isBlank(s.range) || isBlank(s.damage) || isBlank(s.damageType);

        if (spell && missing(spell) && spell.key){
          try { spell = await fetchSpellByKey(spell.key); } catch {}
        }
        if (!spell){
          try { spell = await fetchSpellByKey(keyOrId); } catch {}
        }
        if (!spell){
          openModal("Spell", `<div class="hint">Couldn’t load details for this spell.</div>`);
          return;
        }
        openSpellModal(spell);
      };
    });
  }

  function renderGear(p){
    const gear = p.gear || {};

    const sil = `
      <div class="gearSil">
        <div class="silShape"></div>
        ${GEAR_SLOTS.map(gs=>{
          const has = String((gear?.[gs.key]||"")).trim().length>0;
          return `
            <div class="gearSlot ${gs.small?"small":""} ${has?"filled":""}" data-gear="${escapeHtml(gs.key)}"
                 style="top:${gs.top}; left:${gs.left};">
              ${escapeHtml(gs.label)}
            </div>
          `;
        }).join("")}
      </div>
    `;

    const list = `
      <div class="gearList">
        ${GEAR_SLOTS.map(gs=>{
          const val = String((gear?.[gs.key]||"")).trim();
          return `
            <div class="gearRow" data-gear="${escapeHtml(gs.key)}">
              <div class="gearRowTop">
                <div class="gearLbl">${escapeHtml(gs.label)}</div>
                <div class="tag">${val ? "Filled" : "Empty"}</div>
              </div>
              ${val ? `<div class="gearVal">${escapeHtml(val)}</div>` : `<div class="gearEmpty">— Tap to add notes</div>`}
            </div>
          `;
        }).join("")}
      </div>
    `;

    gearWrap.innerHTML = sil + list;

    // click bubble or row -> modal editor
    gearWrap.querySelectorAll("[data-gear]").forEach(el=>{
      el.onclick = ()=>{
        const slot = el.getAttribute("data-gear");
        const cur = (p.gear && p.gear[slot]) ? String(p.gear[slot]) : "";
        openModal(`Gear: ${String(slot||"").toUpperCase()}`, `
          <div class="hint" style="margin-bottom:8px">Write any notes for this slot (multi-line allowed).</div>
          <textarea id="gearEditBox" style="min-height:160px">${escapeHtml(cur)}</textarea>
          <div class="row" style="margin-top:10px">
            <button class="btn accent" id="gearSaveBtn">Save</button>
            <button class="btn" id="gearCancelBtn">Cancel</button>
            <button class="btn bad" id="gearClearBtn">Clear</button>
          </div>
        `);

        $("gearCancelBtn").onclick = closeModal;
        $("gearSaveBtn").onclick = ()=>{
          const nextGear = Object.assign({}, (p.gear || {}), { [slot]: $("gearEditBox").value || "" });
          dispatch({ type:"PLAYER_UPDATE", playerId: p.id, changes:{ gear: nextGear } });
          closeModal();
        };
        $("gearClearBtn").onclick = ()=>{
          const nextGear = Object.assign({}, (p.gear || {}));
          delete nextGear[slot];
          dispatch({ type:"PLAYER_UPDATE", playerId: p.id, changes:{ gear: nextGear } });
          closeModal();
        };
      };
    });
  }

  // Items autosave (focus-safe, no “kicks you out”)
  itemsText.oninput = ()=>{
    const p = currentPlayer();
    if (!p) return;
    setDraft(p.id, "itemsText", itemsText.value);
    scheduleDispatch(p.id, "itemsText", 400, ()=>{
      dispatch({ type:"PLAYER_UPDATE", playerId:p.id, changes:{ itemsText: itemsText.value } });
    });
  };

  // HP inputs
  hpCurrent.oninput = ()=>{
    const p = currentPlayer(); if (!p) return;
    setDraft(p.id, "hp.current", hpCurrent.value);
    scheduleDispatch(p.id, "hp.current", 250, ()=>dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ current: Number(hpCurrent.value||0) } }));
  };
  hpMax.oninput = ()=>{
    const p = currentPlayer(); if (!p) return;
    setDraft(p.id, "hp.typical", hpMax.value);
    scheduleDispatch(p.id, "hp.typical", 250, ()=>dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ typical: Number(hpMax.value||1) } }));
  };
  hpTemp.oninput = ()=>{
    const p = currentPlayer(); if (!p) return;
    setDraft(p.id, "hp.temp", hpTemp.value);
    scheduleDispatch(p.id, "hp.temp", 250, ()=>dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ temp: Number(hpTemp.value||0) } }));
  };

  hpDown.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    const cur = parseInt(hpCurrent.value||"0",10) || 0;
    setDraft(p.id, "hp.current", String(cur-1));
    dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ current: cur-1 } });
  };
  hpUp.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    const cur = parseInt(hpCurrent.value||"0",10) || 0;
    setDraft(p.id, "hp.current", String(cur+1));
    dispatch({ type:"PLAYER_SET_HP", playerId:p.id, hp:{ current: cur+1 } });
  };

  // XP inputs
  xpCurrent.oninput = ()=>{
    const p = currentPlayer(); if (!p) return;
    setDraft(p.id, "xp", xpCurrent.value);
    scheduleDispatch(p.id, "xp", 300, ()=>dispatch({ type:"PLAYER_SET_XP", playerId:p.id, xp: Number(xpCurrent.value||0) }));
  };
  xpMinus25.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:-25 });
  };
  xpPlus25.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:25 });
  };
  xpPlus50.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:50 });
  };

  if (xpPlus100) xpPlus100.onclick = ()=>{
    const p = currentPlayer(); if (!p) return;
    dispatch({ type:"PLAYER_ADD_XP", playerId:p.id, delta:100 });
  };

  // Character selection
  charSelect.onchange = ()=>{
    selectedPcId = charSelect.value;
    saveSelectedPc(room, selectedPcId);
    render();
  };

  // -----------------------------
  // Encounter rendering + modal details
  // -----------------------------
  function entryThumb(e){
    if (e.type==="monster"){
      const url = String(e.img||"").trim();
      if (url) return url;
      const emoji = monsterEmojiFor(e.name, e?.stats?.role || e?.stats?.type || "");
      return monsterEmblemSvg(e.id || e.name || "monster", emoji);
    }
    // player
    const p = playerById(e.ref);
    if (p?.avatarUrl) return p.avatarUrl;
    return avatarSvg(p?.avatarSeed || p?.id || e.ref, initials(p?.name || e.name));
  }

  function entryHpObj(e){
    if (e.type==="monster") return e.hp || { typical:0,current:0,temp:0 };
    const p = playerById(e.ref);
    const hp = (p && p.hp && typeof p.hp==="object") ? p.hp : {};
    const typical = Number(hp.typical ?? hp.max ?? 0);
    const current = Number(hp.current ?? 0);
    const temp = Number(hp.temp ?? 0);
    return { typical, current, temp };
  }

  function isBloodiedByHp(e){
    const hp = entryHpObj(e);
    const cur = Number(hp.current||0);
    const max = Number(hp.typical||0);
    if (!max) return false;
    return cur > 0 && cur <= (max/2);
  }

  function condListForDisplay(e){
    // entry.conditions + player.conditions (for PCs)
    const base = Array.isArray(e.conditions) ? e.conditions : [];
    if (e.type!=="player") return base.map(String);
    const p = playerById(e.ref);
    const pc = Array.isArray(p?.conditions) ? p.conditions : [];
    return Array.from(new Set([...pc, ...base].map(String))).filter(Boolean);
  }

  function renderEncounter(){
    const rawEntries = state?.encounter?.entries || [];
    const activeId = state?.encounter?.activeId || null;

    // Players should not see hidden monsters until DM reveals them.
    const entries = (role === "dm")
      ? rawEntries
      : rawEntries.filter(e => !(e && e.type === "monster" && e.hidden));

    const ordered = entries.slice().sort((a,b)=>(Number(b.init??-9999))-(Number(a.init??-9999)));

    // If the active entry is hidden/filtered out on player view, fall back
    // to the first visible combatant so the UI doesn't show an empty center.
    const activeEffective = ordered.find(e => String(e.id) === String(activeId))
      || ordered.find(e => !e.dead)
      || ordered[0]
      || null;
    const activeIdEffective = activeEffective ? String(activeEffective.id) : null;

    let selectedId = String(state?.ui?.encSelectedId || "") || String(activeIdEffective || "") || String(ordered[0]?.id || "") || null;
    // Don't let player view select a hidden monster (can happen if DM selected it in shared UI state).
    if (role !== "dm" && selectedId){
      const sel = rawEntries.find(x=>String(x?.id)===String(selectedId));
      if (sel && sel.type === "monster" && sel.hidden){
        selectedId = String(activeIdEffective || ordered[0]?.id || "") || null;
      }
    }

    // Build circle contents (keep the ring + center)
    const active = activeEffective;
    const centerHtml = active
      ? (()=>{
          const conds = condListForDisplay(active);
          const hp = entryHpObj(active);
          const effective = Number(hp.current||0) + Number(hp.temp||0);
          const hpPct = (Number(hp.typical||0) > 0)
            ? Math.max(0, Math.min(100, (effective / (Number(hp.typical||1))) * 100))
            : 0;
          const isMonsterHidden = (active.type==="monster" && role!=="dm");
          const hpStr = isMonsterHidden
            ? "Hidden"
            : `${escapeHtml(hp.current??0)}/${escapeHtml(hp.typical??0)}${Number(hp.temp||0)>0?`+${escapeHtml(hp.temp)}`:""}`;

          const mainCond = conds.length ? String(conds[0]) : "";
          const condChip = conds.length
            ? `${escapeHtml(COND_EMOJI[mainCond]||"•")} ${escapeHtml(mainCond)}${conds.length>1?` +${escapeHtml(conds.length-1)}`:""}`
            : "No conditions";

          const hpBarMini = isMonsterHidden ? `` : `
            <div class="barMini" style="margin-top:8px">
              <div style="width:${hpPct}%"></div>
              <div class="barText">HP ${hpStr}</div>
            </div>
          `;

          return `
            <div style="text-align:center">
              <div class="k" style="font-weight:950;font-size:12px;letter-spacing:.08em">ACTIVE</div>
              <div style="font-weight:1000;font-size:18px;margin-top:6px">${escapeHtml(active.name||"")}</div>
              <div class="tiny" style="margin-top:6px">Init <span class="k">${escapeHtml(active.init ?? "—")}</span></div>
              ${hpBarMini}
              <div class="tiny" style="margin-top:8px">${condChip}</div>
            </div>
          `;
        })()
      : `<div class="hint">No encounter entries yet.</div>`;

    const tokensHtml = ordered.map((e, i)=>{
      const bloodied = isBloodiedByHp(e) || (Array.isArray(e.conditions)&&e.conditions.includes("Bloodied"));
      const conds = condListForDisplay(e);
      const condTitle = conds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ");
      const overlayColor = overlayColorFor(conds);
      const condOn = conds.length ? "condOn" : "";

      const hp = entryHpObj(e);
      const hpStr = (role==="dm" || e.type==="player")
        ? `${escapeHtml(hp.current??0)}/${escapeHtml(hp.typical??0)}${Number(hp.temp||0)>0?`+${escapeHtml(hp.temp)}`:""}`
        : "Hidden";
      const acVal = (e.type==="player")
        ? Number(playerById(e.ref)?.armorClass ?? playerById(e.ref)?.ac ?? 10)
        : Number(e.ac ?? 10);
      const condShort = conds.length ? conds.slice(0,2).map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";

      const isSel = String(e.id)===String(selectedId);

      const cls = ["token", condOn, e.dead?"dead":"", bloodied?"bloodied":"", (e.type==="monster" && e.hidden && role==="dm")?"hiddenEnt":"", String(e.id)===String(activeIdEffective)?"active":"", isSel?"selected":""].join(" ");

      const dmCtrls = (role==="dm") ? `
        <div class="tokenCtl" aria-label="DM controls">
          <button class="miniBtn" data-hpdelta="-5" title="Damage 5">-5</button>
          <button class="miniBtn" data-hpdelta="-1" title="Damage 1">-1</button>
          <button class="miniBtn" data-hpdelta="1" title="Heal 1">+1</button>
          <button class="miniBtn" data-hpdelta="5" title="Heal 5">+5</button>
          <span style="width:8px"></span>
          <button class="miniBtn" data-initdelta="-1" title="Init -1">I-</button>
          <button class="miniBtn" data-initdelta="1" title="Init +1">I+</button>
          <button class="miniBtn" data-condbtn="1" title="Edit conditions">Cond</button>
        </div>
      ` : ``;

      const tag = `
        <div class="tokenTag">
          <div class="ttName">${escapeHtml(e.name||"")}</div>
          ${role==="dm" ? `
            <div class="ttRow">
              <span class="ttStat">HP <b>${hpStr}</b></span>
              <span class="ttStat">AC <b>${escapeHtml(acVal)}</b></span>
              <span class="ttStat">Init <b>${escapeHtml(e.init ?? "—")}</b></span>
            </div>
            <div class="ttRow tiny">${escapeHtml(condShort)}</div>
            ${dmCtrls}
          ` : ``}
        </div>
      `;
      return `
        <div class="${cls}" data-ent="${escapeHtml(e.id)}" data-idx="${i}" style="--condColor:${escapeHtml(overlayColor)}" title="${escapeHtml(e.name)}${condTitle?(" — "+escapeHtml(condTitle)):""}">
          <img alt="" src="${entryThumb(e)}"/>
          ${conds.length ? `<div class="condDots">${conds.slice(0,3).map(c=>`<span class="condDot">${escapeHtml(COND_EMOJI[c]||"•")}</span>`).join("")}${conds.length>3?`<span class="condDot">＋</span>`:""}</div>` : ``}
          <div class="miniBadge">${escapeHtml(e.init ?? "—")}</div>
          ${tag}
        </div>
      `;
    }).join("");

    timeline.innerHTML = `<div class="circleRing"></div><div class="circleCenter" id="circleCenter">${centerHtml}</div>${tokensHtml}`;

    // Player UX: make monster tokens reliably tappable/clickable across iOS/Android/desktop.
    // We attach direct handlers here (in addition to delegated handlers) and listen to
    // pointerup/touchend as well as click.
    if (role !== "dm"){
      const openMonsterFromTap = (id)=>{
        const ent = entryById(id);
        if (!ent || ent.type !== 'monster') return;
        dispatch({ type:"UI_SET_ENC_SELECTED", entryId:id });
        // Also persist a dedicated inspect id so players can always see *something*
        // even if modal rendering is blocked by a browser quirk.
        dispatch({ type:"UI_SET_PLAYER_MONSTER_INSPECT", entryId:id });
        setTimeout(()=>openPlayerMonsterModal(id), 0);
      };
      [...timeline.querySelectorAll('.token[data-ent]')].forEach((el)=>{
        const handler = (ev)=>{
          const id = String(el.getAttribute('data-ent')||"").trim();
          if (!id) return;
          ev.preventDefault();
          ev.stopPropagation();
          openMonsterFromTap(id);
        };
        el.style.touchAction = 'manipulation';
        el.onclick = handler;
        el.onpointerup = handler;
        el.ontouchend = handler;
      });
    }

    // Position tokens around the circle
    requestAnimationFrame(() => {
      const box = timeline.getBoundingClientRect();
      const cx = box.width / 2;
      const cy = box.height / 2;
      const radius = Math.max(0, Math.min(cx, cy) - 50);
      const els = [...timeline.querySelectorAll('.token[data-idx]')];
      const n = els.length || 1;
      els.forEach((el, idx) => {
        const a = (-Math.PI / 2) + (idx * (2 * Math.PI / n));
        const x = cx + radius * Math.cos(a);
        const y = cy + radius * Math.sin(a);
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
      });
    });

    combatantList.innerHTML = ordered.map(e=>{
      const conds = condListForDisplay(e);
      const condStr = conds.length ? conds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";
      const bloodied = isBloodiedByHp(e) || (Array.isArray(e.conditions)&&e.conditions.includes("Bloodied"));
      const hp = entryHpObj(e);
      const acVal = (e.type==="player")
        ? (playerById(e.ref)?.armorClass ?? playerById(e.ref)?.ac ?? "—")
        : (e.ac ?? "—");
      const hpCur = hp?.current ?? null;
      const hpTyp = hp?.typical ?? null;

      const hpLine = (e.type==="monster" && role!=="dm")
        ? `<div class="sub">HP: <span class="k">Hidden</span></div>`
        : `<div class="sub">HP: <span class="k">${escapeHtml(hpCur ?? "—")}</span> / <span class="k">${escapeHtml(hpTyp ?? "—")}</span> (Temp <span class="k">${escapeHtml(hp?.temp ?? 0)}</span>)</div>`;

      const barPct = (hpTyp)
        ? Math.max(0, Math.min(100, ((hpCur||0)/(hpTyp||1))*100))
        : 50;

      const last = e.lastInitRoll;
      const initDetail = last && Number.isFinite(last.roll)
        ? `${escapeHtml(e.init ?? "—")} (roll ${escapeHtml(last.roll)}${last.mod?` ${last.mod>=0?`+${escapeHtml(last.mod)}`:`${escapeHtml(last.mod)}`}`:""})`
        : `${escapeHtml(e.init ?? "—")}`;

      const removeBtn = (role==="dm" && e.type==="monster")
        ? `<button class="btn bad" data-remove-ent="${escapeHtml(e.id)}" style="flex:0 0 auto; padding:8px 10px">Remove</button>`
        : ``;

      return `
        <div class="card" data-ent="${escapeHtml(e.id)}" style="cursor:pointer;align-items:center">
          <div class="thumb" title="${escapeHtml(condStr||"")}">
            <img alt="" src="${entryThumb(e)}"/>
          </div>
          <div class="meta">
            <div class="name ${(role!=="dm" && e.type==="monster") ? "monsterName" : ""}">${escapeHtml(e.name)} <span class="k">(${initDetail})</span></div>
            <div class="sub">${e.type==="player" ? "PC" : "Monster"} • AC <span class="k">${escapeHtml(acVal)}</span>${(role==="dm" && e.type==="monster" && e.hidden)?" • 🙈 Hidden":""}${String(e.id)===String(activeIdEffective)?" • 👉 Active":""}${e.dead?" • Dead":""}${bloodied && !e.dead ? " • 🩸 Bloodied":""}</div>
            <div class="sub">${conds.length ? `Conditions: ${escapeHtml(condStr)}` : `Conditions: —`}</div>
            ${hpLine}
            ${(role==="dm" || e.type==="player") ? `<div class="bar"><div style="width:${barPct}%"></div></div>` : ``}
          </div>
          ${removeBtn}
        </div>
      `;
    }).join("") || `<div class="hint">No combatants.</div>`;

    // Player UX: clicking/tapping a monster in the list should open the player monster panel.
    if (role !== "dm"){
      const openMonsterFromList = (id)=>{
        const ent = entryById(id);
        if (!ent || ent.type !== 'monster') return;
        dispatch({ type:"UI_SET_ENC_SELECTED", entryId:id });
        dispatch({ type:"UI_SET_PLAYER_MONSTER_INSPECT", entryId:id });
        setTimeout(()=>openPlayerMonsterModal(id), 0);
      };
      [...combatantList.querySelectorAll('.card[data-ent]')].forEach((card)=>{
        const handler = (ev)=>{
          const id = String(card.getAttribute('data-ent')||"").trim();
          if (!id) return;
          ev.preventDefault();
          ev.stopPropagation();
          openMonsterFromList(id);
        };
        card.style.touchAction = 'manipulation';
        card.onclick = handler;
        card.onpointerup = handler;
        card.ontouchend = handler;
      });
    }

    // Dock details
    renderEncounterDock(selectedId);

    // Below-circle: Active / On Deck
    renderEncounterBelow(ordered, activeId, selectedId);


    // Bind ring/list click handlers once (event delegation)
    bindEncounterDelegates();

    // Quick remove buttons (DM: monsters only)
    combatantList.querySelectorAll("[data-remove-ent]").forEach(btn=>{
      btn.onclick = (ev)=>{
        ev.preventDefault();
        ev.stopPropagation();
        const id = String(btn.getAttribute("data-remove-ent")||"").trim();
        if (!id) return;
        dispatch({ type:"ENCOUNTER_REMOVE_ENTRY", entryId: id });
      };
    });
  }

  // -----------------------------
  // Encounter: below-circle Active / On Deck views
  // -----------------------------
  function renderEncounterBelow(ordered, activeId, selectedId){
    const sub = String(state?.ui?.encSubTab || "active");
    if (encTabActive) encTabActive.classList.toggle("accent", sub!=="deck");
    if (encTabDeck) encTabDeck.classList.toggle("accent", sub==="deck");
    if (encActiveTurn) encActiveTurn.style.display = (sub==="deck") ? "none" : "";
    if (encOnDeck) encOnDeck.style.display = (sub==="deck") ? "" : "none";

    if (sub==="deck") renderEncounterOnDeck(ordered, activeId);
    else renderEncounterActiveTurn(ordered, activeId, selectedId);
  }

  function renderEncounterActiveTurn(ordered, activeId, selectedId){
    if (!encActiveTurn) return;
    const active = ordered.find(e=>String(e.id)===String(activeId)) || null;
    if (!active){
      const sid = String(selectedId || "");
      const inspected = sid ? entryById(sid) : null;
      if (!inspected){
        encActiveTurn.innerHTML = `<div class="hint">No active turn yet. DM: add combatants, then hit <b>Next ▶</b> to set an active turn.</div>`;
        return;
      }

      // Still allow inspection even before the first "Next".
      const iconds = condListForDisplay(inspected);
      const icondLine = iconds.length ? iconds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";
      const ihp = entryHpObj(inspected);
      const ieffective = Number(ihp.current||0) + Number(ihp.temp||0);
      const ihpPct = (Number(ihp.typical||0) > 0)
        ? Math.max(0, Math.min(100, (ieffective / (Number(ihp.typical||1))) * 100))
        : 0;
      const ihpStr = (inspected.type==="monster" && role!=="dm")
        ? "Hidden"
        : `${escapeHtml(ihp.current??0)}/${escapeHtml(ihp.typical??0)}${Number(ihp.temp||0)>0?` (+${escapeHtml(ihp.temp)} temp)`:""}`;

      const iacVal = (inspected.type==="player")
        ? Number(playerById(inspected.ref)?.armorClass ?? playerById(inspected.ref)?.ac ?? 10)
        : Number(inspected.ac ?? 10);

      let idetails = "";
      if (inspected.type==="monster" && role==="dm"){
        const s = (inspected.stats && typeof inspected.stats==="object") ? inspected.stats : {};
        const traitsSrc = s.rawTraits || s.traits || s.specialAbilities || s.special_abilities || "";
        const spellSrc = s.rawSpellcasting || s.spellcasting || s.spells || "";
        const actionsSrc = s.rawActions || s.actions || "";
        const reactionsSrc = s.rawReactions || s.reactions || "";
        const legendarySrc = s.rawLegendary || s.legendary || "";
        const sections = [];
        sections.push(renderMonsterSectionTitled("Traits", traitsSrc, "—"));
        if (spellSrc && spellSrc !== traitsSrc) sections.push(renderMonsterSectionTitled("Spellcasting", spellSrc, "—"));
        sections.push(renderMonsterSectionTitled("Actions", actionsSrc, "—"));
        sections.push(renderMonsterSectionTitled("Reactions", reactionsSrc, "—"));
        sections.push(renderMonsterSectionTitled("Legendary", legendarySrc, "—"));
        idetails = `<div style="margin-top:12px">${sections.join("")}</div>`;
      } else if (inspected.type==="monster" && role!=="dm"){
        // Player-side: show the DM-configured "Player View" card when selecting a monster.
        idetails = `<div style="margin-top:12px">${renderMonsterPlayerCard(inspected, false)}</div>`;
      }

      encActiveTurn.innerHTML = `
        <div class="encActiveTitle">Selected</div>
        <div class="encActiveName">${escapeHtml(inspected.name||"")}</div>
        <div class="encActiveMeta">
          Init <span class="k">${escapeHtml(inspected.init ?? "—")}</span>
          • AC <span class="k">${escapeHtml(iacVal)}</span>
          • HP <span class="k">${ihpStr}</span>
        </div>
        ${(inspected.type==="monster" && role!=="dm") ? `` : `
          <div class="bar" style="margin-top:10px">
            <div style="width:${ihpPct}%"></div>
            <div class="barText">${escapeHtml(ieffective)} effective • ${escapeHtml(ihp.current||0)}+${escapeHtml(ihp.temp||0)} / ${escapeHtml(ihp.typical||0)}</div>
          </div>
        `}
        <div class="encActiveMeta" style="margin-top:10px">Conditions: <span class="k">${escapeHtml(icondLine)}</span></div>
        ${role==="dm" ? `
          <div class="row" style="margin-top:10px;flex-wrap:wrap">
            <button class="btn" data-insp-hp="-5" data-insp-id="${escapeHtml(inspected.id)}">HP -5</button>
            <button class="btn" data-insp-hp="-1" data-insp-id="${escapeHtml(inspected.id)}">HP -1</button>
            <button class="btn" data-insp-hp="1" data-insp-id="${escapeHtml(inspected.id)}">HP +1</button>
            <button class="btn" data-insp-hp="5" data-insp-id="${escapeHtml(inspected.id)}">HP +5</button>
            <span style="width:10px"></span>
            <button class="btn" data-insp-init="-1" data-insp-id="${escapeHtml(inspected.id)}">Init -1</button>
            <button class="btn" data-insp-init="1" data-insp-id="${escapeHtml(inspected.id)}">Init +1</button>
            <button class="btn accent" data-insp-cond="1" data-insp-id="${escapeHtml(inspected.id)}">Conditions</button>
          </div>
        ` : ``}
        ${idetails}
      `;

      // Bind inspect controls
      encActiveTurn.querySelectorAll("[data-insp-hp]").forEach(btn=>{
        btn.onclick = ()=>{
          if (role!=="dm") return;
          const id = String(btn.getAttribute("data-insp-id")||"").trim();
          if (!id) return;
          dispatch({ type:"ENCOUNTER_DELTA_HP", entryId:id, delta:Number(btn.getAttribute("data-insp-hp")) });
        };
      });
      encActiveTurn.querySelectorAll("[data-insp-init]").forEach(btn=>{
        btn.onclick = ()=>{
          if (role!=="dm") return;
          const id = String(btn.getAttribute("data-insp-id")||"").trim();
          if (!id) return;
          dispatch({ type:"ENCOUNTER_DELTA_INIT", entryId:id, delta:Number(btn.getAttribute("data-insp-init")) });
        };
      });
      encActiveTurn.querySelectorAll("[data-insp-cond]").forEach(btn=>{
        btn.onclick = ()=>{
          if (role!=="dm") return;
          const id = String(btn.getAttribute("data-insp-id")||"").trim();
          if (!id) return;
          openEncounterConditionPicker(id);
        };
      });

      return;
    }

    const conds = condListForDisplay(active);
    const condLine = conds.length ? conds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";

    const hp = entryHpObj(active);
    const isMonsterHidden = (active.type==="monster" && role!=="dm");
    const effective = Number(hp.current||0) + Number(hp.temp||0);
    const hpPct = (Number(hp.typical||0) > 0)
      ? Math.max(0, Math.min(100, (effective / (Number(hp.typical||1))) * 100))
      : 0;
    const hpStr = isMonsterHidden ? "Hidden" : `${escapeHtml(hp.current??0)}/${escapeHtml(hp.typical??0)}${Number(hp.temp||0)>0?` (+${escapeHtml(hp.temp)} temp)`:""}`;

    const acVal = (active.type==="player")
      ? Number(playerById(active.ref)?.armorClass ?? playerById(active.ref)?.ac ?? 10)
      : Number(active.ac ?? 10);

    const dmControls = (role==="dm") ? `
      <div class="row" style="margin-top:10px;flex-wrap:wrap">
        <button class="btn" data-act-hp="-5">HP -5</button>
        <button class="btn" data-act-hp="-1">HP -1</button>
        <button class="btn" data-act-hp="1">HP +1</button>
        <button class="btn" data-act-hp="5">HP +5</button>
        <span style="width:10px"></span>
        <button class="btn" data-act-init="-1">Init -1</button>
        <button class="btn" data-act-init="1">Init +1</button>
        <button class="btn accent" data-act-cond="1">Conditions</button>
      </div>
    ` : ``;

    // Monster details (DM only) — show per-turn
    let details = "";
    if (active.type==="monster" && role==="dm"){
      const s = (active.stats && typeof active.stats==="object") ? active.stats : {};

      const abilLine = [
        (s.str!=null ? `STR ${s.str}` : null),
        (s.dex!=null ? `DEX ${s.dex}` : null),
        (s.con!=null ? `CON ${s.con}` : null),
        (s.int!=null ? `INT ${s.int}` : null),
        (s.wis!=null ? `WIS ${s.wis}` : null),
        (s.cha!=null ? `CHA ${s.cha}` : null),
      ].filter(Boolean).join(" · ");

      const infoBits = [];
      if (s.armorClass) infoBits.push(`AC ${escapeHtml(s.armorClass)}`);
      if (s.speed) infoBits.push(`Speed ${escapeHtml(s.speed)}`);
      if (s.senses) infoBits.push(`Senses ${escapeHtml(s.senses)}`);
      if (s.languages) infoBits.push(`Languages ${escapeHtml(s.languages)}`);
      if (s.skills) infoBits.push(`Skills ${escapeHtml(s.skills)}`);
      if (s.savingThrows) infoBits.push(`Saves ${escapeHtml(s.savingThrows)}`);
      if (s.damageResistances) infoBits.push(`Resist ${escapeHtml(s.damageResistances)}`);
      if (s.damageImmunities) infoBits.push(`Immune ${escapeHtml(s.damageImmunities)}`);
      if (s.conditionImmunities) infoBits.push(`Cond Immune ${escapeHtml(s.conditionImmunities)}`);

      const traitsSrc = s.rawTraits || s.traits || s.specialAbilities || s.special_abilities || "";
      const spellSrc = s.rawSpellcasting || s.spellcasting || s.spells || "";
      const actionsSrc = s.rawActions || s.actions || "";
      const reactionsSrc = s.rawReactions || s.reactions || "";
      const legendarySrc = s.rawLegendary || s.legendary || "";

      const sections = [];
      sections.push(renderMonsterSectionTitled("Traits", traitsSrc, "—"));
      if (spellSrc && spellSrc !== traitsSrc) sections.push(renderMonsterSectionTitled("Spellcasting", spellSrc, "—"));
      sections.push(renderMonsterSectionTitled("Actions", actionsSrc, "—"));
      sections.push(renderMonsterSectionTitled("Reactions", reactionsSrc, "—"));
      sections.push(renderMonsterSectionTitled("Legendary", legendarySrc, "—"));

      details = `
        <div style="margin-top:12px">
          ${abilLine ? `<div class="hint"><b>Abilities:</b> ${escapeHtml(abilLine)}</div>` : ``}
          ${infoBits.length ? `<div class="hint" style="margin-top:6px"><b>Skills & Info:</b> ${infoBits.join(" • ")}</div>` : ``}
          ${sections.join("")}
        </div>
      `;
    } else if (active.type==="monster" && role!=="dm"){
      details = renderMonsterPlayerCard(active, true);
    }

    const tags = (active.type==="monster" && role==="dm") ? (()=>{
      const s = (active.stats && typeof active.stats==="object") ? active.stats : {};
      const t = [];
      if (s.size) t.push(s.size);
      if (s.type) t.push(s.type);
      if (s.alignment) t.push(s.alignment);
      if (s.cr!=null) t.push(`CR ${s.cr}`);
      return t.map(x=>`<span class="tag">${escapeHtml(x)}</span>`).join(" ");
    })() : (active.type==="player" ? `<span class="tag">PC</span>` : ``);

    const hpBar = isMonsterHidden ? `` : `
      <div class="bar" style="margin-top:10px">
        <div style="width:${hpPct}%"></div>
        <div class="barText">${escapeHtml(effective)} effective • ${escapeHtml(hp.current||0)}+${escapeHtml(hp.temp||0)} / ${escapeHtml(hp.typical||0)}</div>
      </div>
    `;

    // DM-only: if you clicked another combatant, show an "Inspect" panel right here (so you don't have to hunt for the side dock).
    let inspectHtml = "";
    if (role === "dm"){
      const sid = String(selectedId || "");
      const inspected = sid ? entryById(sid) : null;
      if (inspected && String(inspected.id) !== String(active.id)){
        const iconds = condListForDisplay(inspected);
        const icondLine = iconds.length ? iconds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";
        const ihp = entryHpObj(inspected);
        const ieffective = Number(ihp.current||0) + Number(ihp.temp||0);
        const ihpPct = (Number(ihp.typical||0) > 0)
          ? Math.max(0, Math.min(100, (ieffective / (Number(ihp.typical||1))) * 100))
          : 0;
        const ihpStr = `${escapeHtml(ihp.current??0)}/${escapeHtml(ihp.typical??0)}${Number(ihp.temp||0)>0?` (+${escapeHtml(ihp.temp)} temp)`:""}`;

        const iacVal = (inspected.type==="player")
          ? Number(playerById(inspected.ref)?.armorClass ?? playerById(inspected.ref)?.ac ?? 10)
          : Number(inspected.ac ?? 10);

        const itags = (inspected.type==="monster") ? (()=>{
          const s = (inspected.stats && typeof inspected.stats==="object") ? inspected.stats : {};
          const t = [];
          if (s.size) t.push(s.size);
          if (s.type) t.push(s.type);
          if (s.alignment) t.push(s.alignment);
          if (s.cr!=null) t.push(`CR ${s.cr}`);
          return t.length ? t.map(x=>`<span class="tag">${escapeHtml(x)}</span>`).join(" ") : "";
        })() : (inspected.type==="player" ? `<span class="tag">PC</span>` : "");

        // Monster details (DM only)
        let idetails = "";
        if (inspected.type==="monster"){
          const s = (inspected.stats && typeof inspected.stats==="object") ? inspected.stats : {};
          const abilLine = [
            (s.str!=null ? `STR ${s.str}` : null),
            (s.dex!=null ? `DEX ${s.dex}` : null),
            (s.con!=null ? `CON ${s.con}` : null),
            (s.int!=null ? `INT ${s.int}` : null),
            (s.wis!=null ? `WIS ${s.wis}` : null),
            (s.cha!=null ? `CHA ${s.cha}` : null),
          ].filter(Boolean).join(" · ");

          const infoBits = [];
          if (s.armorClass) infoBits.push(`AC ${escapeHtml(s.armorClass)}`);
          if (s.speed) infoBits.push(`Speed ${escapeHtml(s.speed)}`);
          if (s.senses) infoBits.push(`Senses ${escapeHtml(s.senses)}`);
          if (s.languages) infoBits.push(`Languages ${escapeHtml(s.languages)}`);
          if (s.skills) infoBits.push(`Skills ${escapeHtml(s.skills)}`);
          if (s.savingThrows) infoBits.push(`Saves ${escapeHtml(s.savingThrows)}`);
          if (s.damageResistances) infoBits.push(`Resist ${escapeHtml(s.damageResistances)}`);
          if (s.damageImmunities) infoBits.push(`Immune ${escapeHtml(s.damageImmunities)}`);
          if (s.conditionImmunities) infoBits.push(`Cond Immune ${escapeHtml(s.conditionImmunities)}`);

          const traitsSrc = s.rawTraits || s.traits || s.specialAbilities || s.special_abilities || "";
          const spellSrc = s.rawSpellcasting || s.spellcasting || s.spells || "";
          const actionsSrc = s.rawActions || s.actions || "";
          const reactionsSrc = s.rawReactions || s.reactions || "";
          const legendarySrc = s.rawLegendary || s.legendary || "";

          const sections = [];
          sections.push(renderMonsterSectionTitled("Traits", traitsSrc, "—"));
          if (spellSrc && spellSrc !== traitsSrc) sections.push(renderMonsterSectionTitled("Spellcasting", spellSrc, "—"));
          sections.push(renderMonsterSectionTitled("Actions", actionsSrc, "—"));
          sections.push(renderMonsterSectionTitled("Reactions", reactionsSrc, "—"));
          sections.push(renderMonsterSectionTitled("Legendary", legendarySrc, "—"));

          idetails = `
            <div style="margin-top:12px">
              ${abilLine ? `<div class="hint"><b>Abilities:</b> ${escapeHtml(abilLine)}</div>` : ``}
              ${infoBits.length ? `<div class="hint" style="margin-top:6px"><b>Skills & Info:</b> ${infoBits.join(" • ")}</div>` : ``}
              ${sections.join("")}
            </div>
          `;
        }

        inspectHtml = `
          <div style="margin-top:14px;border-top:1px solid rgba(255,255,255,.12);padding-top:12px">
            <div class="encActiveTitle">Inspect</div>
            <div class="encActiveName">${escapeHtml(inspected.name||"")}</div>
            <div class="encActiveMeta">
              Init <span class="k">${escapeHtml(inspected.init ?? "—")}</span>
              • AC <span class="k">${escapeHtml(iacVal)}</span>
              • HP <span class="k">${ihpStr}</span>
            </div>
            <div class="bar" style="margin-top:10px">
              <div style="width:${ihpPct}%"></div>
              <div class="barText">${escapeHtml(ieffective)} effective • ${escapeHtml(ihp.current||0)}+${escapeHtml(ihp.temp||0)} / ${escapeHtml(ihp.typical||0)}</div>
            </div>
            ${itags ? `<div style="margin-top:8px">${itags}</div>` : ``}
            <div class="encActiveMeta" style="margin-top:10px">Conditions: <span class="k">${escapeHtml(icondLine)}</span></div>
            <div class="row" style="margin-top:10px;flex-wrap:wrap">
              <button class="btn" data-insp-hp="-5" data-insp-id="${escapeHtml(inspected.id)}">HP -5</button>
              <button class="btn" data-insp-hp="-1" data-insp-id="${escapeHtml(inspected.id)}">HP -1</button>
              <button class="btn" data-insp-hp="1" data-insp-id="${escapeHtml(inspected.id)}">HP +1</button>
              <button class="btn" data-insp-hp="5" data-insp-id="${escapeHtml(inspected.id)}">HP +5</button>
              <span style="width:10px"></span>
              <button class="btn" data-insp-init="-1" data-insp-id="${escapeHtml(inspected.id)}">Init -1</button>
              <button class="btn" data-insp-init="1" data-insp-id="${escapeHtml(inspected.id)}">Init +1</button>
              <button class="btn accent" data-insp-cond="1" data-insp-id="${escapeHtml(inspected.id)}">Conditions</button>
            </div>
            ${idetails}
          </div>
        `;
      }
    }

    encActiveTurn.innerHTML = `
      <div class="encActiveTitle">Active Turn</div>
      <div class="encActiveName">${escapeHtml(active.name||"")}</div>
      <div class="encActiveMeta">
        Init <span class="k">${escapeHtml(active.init ?? "—")}</span>
        • AC <span class="k">${escapeHtml(acVal)}</span>
        • HP <span class="k">${hpStr}</span>
      </div>
      ${hpBar}
      ${tags ? `<div style="margin-top:8px">${tags}</div>` : ``}
      <div class="encActiveMeta" style="margin-top:10px">Conditions: <span class="k">${escapeHtml(condLine)}</span></div>
      ${dmControls}
      ${details}
      ${inspectHtml}
    `;

    // Bind controls
    encActiveTurn.querySelectorAll("[data-act-hp]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        dispatch({ type:"ENCOUNTER_DELTA_HP", entryId: active.id, delta:Number(btn.getAttribute("data-act-hp")) });
      };
    });
    encActiveTurn.querySelectorAll("[data-act-init]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        dispatch({ type:"ENCOUNTER_DELTA_INIT", entryId: active.id, delta:Number(btn.getAttribute("data-act-init")) });
      };
    });
    const cbtn = encActiveTurn.querySelector("[data-act-cond]");
    if (cbtn) cbtn.onclick = ()=>{ if (role==="dm") openEncounterConditionPicker(active.id); };

    // Inspect controls (if present)
    encActiveTurn.querySelectorAll("[data-insp-hp]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        const id = String(btn.getAttribute("data-insp-id")||"").trim();
        if (!id) return;
        dispatch({ type:"ENCOUNTER_DELTA_HP", entryId: id, delta:Number(btn.getAttribute("data-insp-hp")) });
      };
    });
    encActiveTurn.querySelectorAll("[data-insp-init]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        const id = String(btn.getAttribute("data-insp-id")||"").trim();
        if (!id) return;
        dispatch({ type:"ENCOUNTER_DELTA_INIT", entryId: id, delta:Number(btn.getAttribute("data-insp-init")) });
      };
    });
    encActiveTurn.querySelectorAll("[data-insp-cond]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        const id = String(btn.getAttribute("data-insp-id")||"").trim();
        if (!id) return;
        openEncounterConditionPicker(id);
      };
    });
  }

  function renderEncounterOnDeck(ordered, activeId){
    if (!encOnDeck) return;

    if (!Array.isArray(ordered) || !ordered.length){
      encOnDeck.innerHTML = `<div class="hint">No combatants yet.</div>`;
      return;
    }

    let idx = ordered.findIndex(e=>String(e.id)===String(activeId));
    if (idx < 0) idx = -1;

    const maxShow = Math.min(6, ordered.length);
    const upcoming = [];
    for (let i=1;i<=maxShow;i++){
      const j = (idx + i) % ordered.length;
      const e = ordered[j];
      if (!e) continue;
      upcoming.push({ e, isNext: i===1 });
    }

    encOnDeck.innerHTML = `
      <div class="encActiveTitle">On Deck</div>
      <div class="hint" style="margin-top:6px">Who’s up next in initiative order.</div>
      <div class="encDeckRow" style="margin-top:10px">
        ${upcoming.map(({e,isNext})=>{
          const conds = condListForDisplay(e);
          const condShort = conds.length ? conds.slice(0,3).map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";
          const hp = entryHpObj(e);
          const isMonsterHidden = (e.type==="monster" && role!=="dm");
          const hpStr = isMonsterHidden ? "Hidden" : `${escapeHtml(hp.current??0)}/${escapeHtml(hp.typical??0)}`;
          const acVal = (e.type==="player")
            ? Number(playerById(e.ref)?.armorClass ?? playerById(e.ref)?.ac ?? 10)
            : Number(e.ac ?? 10);

          return `
            <div class="encDeckCard ${isNext?"next":""}">
              <div style="font-weight:1000">${isNext?"👉 ":""}${escapeHtml(e.name||"")}</div>
              <div class="tiny" style="margin-top:4px">${e.type==="player" ? "PC" : "Monster"} • Init <span class="k">${escapeHtml(e.init ?? "—")}</span> • AC <span class="k">${escapeHtml(acVal)}</span></div>
              ${(role==="dm" || e.type==="player") ? `<div class="tiny" style="margin-top:4px">HP <span class="k">${hpStr}</span></div>` : ``}
              <div class="tiny" style="margin-top:6px">Conds: <span class="k">${escapeHtml(condShort)}</span></div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }



  // -----------------------------
  // Encounter: delegated controls + dock rendering
  // -----------------------------
  function bindEncounterDelegates(){
    if (timeline && !timeline.dataset.delegated){
      timeline.dataset.delegated = "1";
      timeline.addEventListener("click", (ev)=>{
        const token = ev.target.closest(".token[data-ent]");
        if (!token) return;
        const entryId = token.getAttribute("data-ent");
        if (!entryId) return;

        // DM mini controls
        const ctrl = ev.target.closest("[data-hpdelta],[data-initdelta],[data-condbtn]");
        if (ctrl){
          ev.preventDefault();
          ev.stopPropagation();
          if (role!=="dm") return;
          if (ctrl.hasAttribute("data-hpdelta")){
            dispatch({ type:"ENCOUNTER_DELTA_HP", entryId, delta:Number(ctrl.getAttribute("data-hpdelta")) });
            return;
          }
          if (ctrl.hasAttribute("data-initdelta")){
            dispatch({ type:"ENCOUNTER_DELTA_INIT", entryId, delta:Number(ctrl.getAttribute("data-initdelta")) });
            return;
          }
          if (ctrl.hasAttribute("data-condbtn")){
            openEncounterConditionPicker(entryId);
            return;
          }
        }

        // Select always (so the below-circle Inspect view updates).
        dispatch({ type:"UI_SET_ENC_SELECTED", entryId });

        // DM: clicking a monster on the ring should open the classic monster runner
        // with clear tabs for Skills / Traits / Spellcasting / Actions.
        if (role === "dm"){
          const ent = entryById(entryId);
          if (ent && ent.type === "monster"){
            // Defer so selection render completes first.
            setTimeout(()=>openCombatantModal(entryId), 0);
          }
        }
        else {
          const ent = entryById(entryId);
          if (ent && ent.type === "monster"){
            setTimeout(()=>openPlayerMonsterModal(entryId), 0);
          }
        }
      });
    }

    if (combatantList && !combatantList.dataset.delegated){
      combatantList.dataset.delegated = "1";
      combatantList.addEventListener("click", (ev)=>{
        const row = ev.target.closest("[data-ent]");
        if (!row) return;
        const entryId = row.getAttribute("data-ent");
        if (!entryId) return;
        // ignore remove button clicks (handled separately)
        if (ev.target.closest("[data-remove-ent]")) return;
        dispatch({ type:"UI_SET_ENC_SELECTED", entryId });
        if (role === "dm"){
          const ent = entryById(entryId);
          if (ent && ent.type === "monster") setTimeout(()=>openCombatantModal(entryId), 0);
        } else {
          const ent = entryById(entryId);
          if (ent && ent.type === "monster") setTimeout(()=>openPlayerMonsterModal(entryId), 0);
        }
      });
    }
  }

  function openEncounterConditionPicker(entryId){
    const e = entryById(entryId);
    if (!e) return;
    const active = Array.isArray(e.conditions) ? e.conditions.map(String) : [];
    const html = `
      <div class="hint" style="margin-bottom:8px">Toggle combat conditions for <b>${escapeHtml(e.name||"")}</b>.</div>
      <div class="row" style="flex-wrap:wrap">
        ${CONDITIONS.map(c=>{
          const on = active.includes(String(c));
          return `<button class="btn ${on?"accent":""}" data-cond="${escapeHtml(c)}" style="padding:8px 10px">${escapeHtml(COND_EMOJI[c]||"•")} ${escapeHtml(c)}</button>`;
        }).join("")}
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="condCloseBtn">Done</button>
        <button class="btn bad" id="condClearBtn">Clear</button>
      </div>
    `;
    openModal("Conditions", html);
    $("condCloseBtn").onclick = closeModal;
    $("condClearBtn").onclick = ()=>{
      // Clear only encounter-side conditions
      for (const c of CONDITIONS){
        if (active.includes(String(c))) dispatch({ type:"ENCOUNTER_TOGGLE_COND", entryId, cond:c });
      }
      closeModal();
    };
    modalBody.querySelectorAll("[data-cond]").forEach(b=>{
      b.onclick = ()=>{
        const c = b.getAttribute("data-cond");
        if (!c) return;
        dispatch({ type:"ENCOUNTER_TOGGLE_COND", entryId, cond:c });
        closeModal();
        // Re-open to reflect changes instantly
        setTimeout(()=>openEncounterConditionPicker(entryId), 0);
      };
    });
  }

  function renderEncounterDock(selectedId){
    if (!encDock) return;
    const e = selectedId ? entryById(selectedId) : null;
    if (!e || (role !== "dm" && e.type === "monster" && e.hidden)){
      encDock.innerHTML = `<div class="hint">Click a combatant on the ring to view details.</div>`;
      return;
    }

    const conds = condListForDisplay(e);
    const hp = entryHpObj(e);
    const isMonsterHidden = (e.type==="monster" && role!=="dm");

    const acVal = (e.type==="player")
      ? Number(playerById(e.ref)?.armorClass ?? playerById(e.ref)?.ac ?? 10)
      : Number(e.ac ?? 10);

    const initVal = (e.init ?? "");
    const hpStr = isMonsterHidden ? "Hidden" : `${escapeHtml(hp.current??0)}/${escapeHtml(hp.typical??0)}${Number(hp.temp||0)>0?` (+${escapeHtml(hp.temp)} temp)`:""}`;

    const headerTags = (e.type==="monster" && role==="dm") ? (()=>{
      const s = (e.stats && typeof e.stats==="object") ? e.stats : {};
      const tags = [];
      if (s.size) tags.push(s.size);
      if (s.type) tags.push(s.type);
      if (s.alignment) tags.push(s.alignment);
      if (s.cr!=null) tags.push(`CR ${s.cr}`);
      return tags.map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join(" ");
    })() : (e.type==="player" && role==="dm" ? `<span class="tag">PC</span>` : ``);

    const dmControls = (role==="dm") ? `
      <div class="row" style="margin-top:10px;flex-wrap:wrap">
        <button class="btn" data-dock-hp="-5">HP -5</button>
        <button class="btn" data-dock-hp="-1">HP -1</button>
        <button class="btn" data-dock-hp="1">HP +1</button>
        <button class="btn" data-dock-hp="5">HP +5</button>
        <span style="width:10px"></span>
        <button class="btn" data-dock-init="-1">Init -1</button>
        <button class="btn" data-dock-init="1">Init +1</button>
        <button class="btn accent" data-dock-cond="1">Conditions</button>
        ${(e.type==="monster") ? `<button class="btn" data-dock-hide="1">${e.hidden?"Reveal":"Hide"}</button>` : ``}
      </div>
    ` : ``;

    // Monster details (DM only)
    let details = "";
    if (e.type==="monster" && role==="dm"){
      const s = (e.stats && typeof e.stats==="object") ? e.stats : {};
      const abilLine = [
        (s.str!=null ? `STR ${s.str}` : null),
        (s.dex!=null ? `DEX ${s.dex}` : null),
        (s.con!=null ? `CON ${s.con}` : null),
        (s.int!=null ? `INT ${s.int}` : null),
        (s.wis!=null ? `WIS ${s.wis}` : null),
        (s.cha!=null ? `CHA ${s.cha}` : null),
      ].filter(Boolean).join(" · ");

      const infoBits = [];
      if (s.armorClass) infoBits.push(`AC ${escapeHtml(s.armorClass)}`);
      if (s.speed) infoBits.push(`Speed ${escapeHtml(s.speed)}`);
      if (s.senses) infoBits.push(`Senses ${escapeHtml(s.senses)}`);
      if (s.languages) infoBits.push(`Languages ${escapeHtml(s.languages)}`);
      if (s.skills) infoBits.push(`Skills ${escapeHtml(s.skills)}`);
      if (s.savingThrows) infoBits.push(`Saves ${escapeHtml(s.savingThrows)}`);
      if (s.damageResistances) infoBits.push(`Resist ${escapeHtml(s.damageResistances)}`);
      if (s.damageImmunities) infoBits.push(`Immune ${escapeHtml(s.damageImmunities)}`);
      if (s.conditionImmunities) infoBits.push(`Cond Immune ${escapeHtml(s.conditionImmunities)}`);

      const traitsSrc = s.rawTraits || s.traits || s.specialAbilities || s.special_abilities || "";
      const spellSrc = s.rawSpellcasting || s.spellcasting || s.spells || "";
      const actionsSrc = s.rawActions || s.actions || "";
      const reactionsSrc = s.rawReactions || s.reactions || "";
      const legendarySrc = s.rawLegendary || s.legendary || "";

      const sections = [];
      sections.push(renderMonsterSectionTitled("Traits", traitsSrc, "—"));
      if (spellSrc && spellSrc !== traitsSrc) sections.push(renderMonsterSectionTitled("Spellcasting", spellSrc, "—"));
      sections.push(renderMonsterSectionTitled("Actions", actionsSrc, "—"));
      sections.push(renderMonsterSectionTitled("Reactions", reactionsSrc, "—"));
      sections.push(renderMonsterSectionTitled("Legendary", legendarySrc, "—"));

      details = `
        <div style="margin-top:12px">
          ${abilLine ? `<div class="hint"><b>Abilities:</b> ${escapeHtml(abilLine)}</div>` : ``}
          ${infoBits.length ? `<div class="hint" style="margin-top:6px"><b>Skills & Info:</b> ${infoBits.join(" • ")}</div>` : ``}
          ${sections.join("")}
        </div>
      `;
    } else if (e.type==="monster" && role!=="dm"){
      // Player-side: show the DM-configured "Player View" card.
      details = renderMonsterPlayerCard(e, true);
    }

    const condLine = conds.length ? conds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";

    encDock.innerHTML = `
      <div class="row" style="align-items:flex-start">
        <div style="min-width:0">
          <div style="font-weight:950;font-size:16px">${escapeHtml(e.name||"")}</div>
          <div class="tiny" style="margin-top:4px">Init <span class="k">${escapeHtml(initVal||"—")}</span> • AC <span class="k">${escapeHtml(acVal)}</span> • HP <span class="k">${hpStr}</span></div>
          ${headerTags ? `<div style="margin-top:8px">${headerTags}</div>` : ``}
          <div class="tiny" style="margin-top:8px">Conditions: <span class="k">${escapeHtml(condLine)}</span></div>
        </div>
      </div>
      ${dmControls}
      ${details}
    `;

    // Dock button bindings (fresh each render)
    encDock.querySelectorAll("[data-dock-hp]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        dispatch({ type:"ENCOUNTER_DELTA_HP", entryId: e.id, delta:Number(btn.getAttribute("data-dock-hp")) });
      };
    });
    encDock.querySelectorAll("[data-dock-init]").forEach(btn=>{
      btn.onclick = ()=>{
        if (role!=="dm") return;
        dispatch({ type:"ENCOUNTER_DELTA_INIT", entryId: e.id, delta:Number(btn.getAttribute("data-dock-init")) });
      };
    });
    const condBtn = encDock.querySelector("[data-dock-cond]");
    if (condBtn) condBtn.onclick = ()=>{ if (role==="dm") openEncounterConditionPicker(e.id); };
    const hideBtn = encDock.querySelector("[data-dock-hide]");
    if (hideBtn) hideBtn.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_TOGGLE_HIDDEN", entryId: e.id }); };
  }

  function openCombatantModal(entryId){
    const e = entryById(entryId);
    if (!e) return;

    const conds = condListForDisplay(e);
    const condStr = conds.length ? conds.map(c=>`${COND_EMOJI[c]||"•"} ${c}`).join(" • ") : "—";
    const activeId = state.encounter?.activeId || null;

    const hp = entryHpObj(e);
    const isMonsterHidden = (e.type==="monster" && role!=="dm");

    const editable = (role==="dm") || (e.type==="player" && String(e.ref)===String(selectedPcId));

    // DM: configure what players can see when they tap a monster
    const pv = (e.playerView && typeof e.playerView==="object") ? e.playerView : {};
    const pvEnabled = (pv.enabled === undefined) ? true : !!pv.enabled;
    const pvAc = (pv.ac!=null && pv.ac!=="") ? pv.ac : (e.ac ?? 10);
    const pvShowConditions = (pv.showConditions!==false);
    const pvResistances = String(pv.resistances||"");
    const pvTraits = String(pv.traits||"");
    const monsterPlayerTabHtml = (role==="dm" && e.type==="monster") ? `
      <div class="panel" style="box-shadow:none;margin-top:12px">
        <h2><span>Player View</span><span class="tiny">What players see on click</span></h2>
        <div class="content">
          <label style="display:flex;align-items:center;gap:10px">
            <input type="checkbox" id="pvEnabled" ${pvEnabled?"checked":""}/>
            <span class="sub">Enable player-visible monster card</span>
          </label>
          <div class="row" style="margin-top:10px; align-items:flex-end">
            <div>
              <div class="tiny">AC (player)</div>
              <input id="pvAc" type="number" value="${escapeHtml(pvAc)}" />
            </div>
            <label style="display:flex;align-items:center;gap:10px;margin-left:10px">
              <input type="checkbox" id="pvShowConditions" ${pvShowConditions?"checked":""}/>
              <span class="tiny">Show conditions</span>
            </label>
          </div>
          <div style="margin-top:10px">
            <div class="tiny">Resistances / Immunities</div>
            <textarea id="pvResistances" style="width:100%; min-height:60px">${escapeHtml(pvResistances)}</textarea>
          </div>
          <div style="margin-top:10px">
            <div class="tiny">Traits revealed to players</div>
            <textarea id="pvTraits" style="width:100%; min-height:90px">${escapeHtml(pvTraits)}</textarea>
          </div>
          <div class="hint" style="margin-top:10px">Players see: AC, Conditions (optional), Resistances, Traits.</div>
        </div>
      </div>
    ` : "";

    const canSetActive = (role==="dm");

    const hpHtml = isMonsterHidden
      ? `<div class="hint"><b>HP:</b> Hidden</div>`
      : `
        <div class="row" style="margin-top:10px">
          <div>
            <div class="tiny">HP Current</div>
            <input id="cHpCur" type="number" value="${escapeHtml(hp.current ?? 0)}" ${editable?"":"disabled"} />
          </div>
          <div>
            <div class="tiny">HP Typical</div>
            <input id="cHpTyp" type="number" value="${escapeHtml(hp.typical ?? 0)}" ${editable?"":"disabled"} />
          </div>
          <div>
            <div class="tiny">Temp</div>
            <input id="cHpTmp" type="number" value="${escapeHtml(hp.temp ?? 0)}" ${editable?"":"disabled"} />
          </div>
        </div>
      `;

    const initVal = (e.init ?? "");

    const stats = (e.stats && typeof e.stats==="object") ? e.stats : {};
    const abilLine = [
      (stats.str!=null ? `STR ${stats.str}` : null),
      (stats.dex!=null ? `DEX ${stats.dex}` : null),
      (stats.con!=null ? `CON ${stats.con}` : null),
      (stats.int!=null ? `INT ${stats.int}` : null),
      (stats.wis!=null ? `WIS ${stats.wis}` : null),
      (stats.cha!=null ? `CHA ${stats.cha}` : null),
    ].filter(Boolean).join(" · ");

    // DM-only monster detail panels: split into Skills vs Actions tabs.
    // Combat adjustments (HP/AC/Init/Conditions) stay in the Combat tab.
    const monsterHeaderTags = (role==="dm" && e.type==="monster") ? `
      <div class="row" style="flex-wrap:wrap">
        ${stats.size ? `<span class="tag">${escapeHtml(stats.size)}</span>` : ``}
        ${stats.type ? `<span class="tag">${escapeHtml(stats.type)}</span>` : ``}
        ${stats.alignment ? `<span class="tag">${escapeHtml(stats.alignment)}</span>` : ``}
        <span class="tag">CR ${escapeHtml(stats.cr ?? "—")}</span>
        ${stats.speed ? `<span class="tag">Speed ${escapeHtml(stats.speed)}</span>` : ``}
      </div>
    ` : ``;

    const monsterSkillsHtml = (role==="dm" && e.type==="monster") ? `
      <div class="panel" style="box-shadow:none;margin-top:12px">
        <h2><span>Skills & Senses</span><span class="tiny">DM-only</span></h2>
        <div class="content">
          ${monsterHeaderTags}
          <div class="hint" style="margin-top:8px"><b>Ability Scores:</b> ${escapeHtml(abilLine || "—")}</div>
          <div id="cMonsterSkills" style="margin-top:10px; padding:10px; border:1px solid rgba(255,255,255,.12); border-radius:12px; background:rgba(255,255,255,.03)">
            <div class="hint">Loading skills/senses/languages…</div>
          </div>
        </div>
      </div>
    ` : ``;

    const monsterActionsHtml = (role==="dm" && e.type==="monster") ? `
      <div class="panel" style="box-shadow:none;margin-top:12px">
        <h2><span>Actions & Spellcasting</span><span class="tiny">DM-only</span></h2>
        <div class="content">
          ${monsterHeaderTags}
          <div id="cMonsterActions" style="margin-top:10px; padding:10px; border:1px solid rgba(255,255,255,.12); border-radius:12px; background:rgba(255,255,255,.03)">
            <div class="hint">Loading actions/spellcasting…</div>
          </div>
          <div class="hint" style="margin-top:10px"><b>Notes:</b> ${escapeHtml(stats.notes ?? "—")}</div>
        </div>
      </div>
    ` : ``;

    const condChips = CONDITIONS.map(c=>{
      const on = conds.includes(c);
      return `<div class="chip ${on?"on":""}" data-ec="${escapeHtml(c)}">${escapeHtml(COND_EMOJI[c]||"•")} ${escapeHtml(c)}</div>`;
    }).join("");

    // Player list: clicking a monster row should open the Player-view monster panel.
    if (role !== 'dm'){
      [...combatantList.querySelectorAll('.card[data-ent]')].forEach((row)=>{
        row.onclick = (ev)=>{
          const id = String(row.getAttribute('data-ent')||"").trim();
          if (!id) return;
          const ent = entryById(id);
          if (!ent || ent.type !== 'monster') return;
          ev.preventDefault();
          ev.stopPropagation();
          dispatch({ type:"UI_SET_ENC_SELECTED", entryId:id });
          setTimeout(()=>openPlayerMonsterModal(id), 0);
        };
      });
    }

    openModal(e.name || "Combatant", `
      <div class="row">
        <span class="tag">${escapeHtml(e.type==="player" ? "PC" : "Monster")}</span>
        <span class="tag">Init: ${escapeHtml(e.init ?? "—")}</span>
        ${String(e.id)===String(activeId) ? `<span class="tag">Active</span>` : ``}
        ${e.dead ? `<span class="tag">Dead</span>` : ``}
      </div>

      <div class="row" style="margin-top:10px; gap:8px; flex-wrap:wrap">
        <button class="btn" id="cTabBtnCombat" style="padding:8px 12px; flex:0 0 auto">Combat</button>
        ${(role==="dm" && e.type==="monster") ? `
          <button class="btn" id="cTabBtnSkills" style="padding:8px 12px; flex:0 0 auto">Skills</button>
          <button class="btn" id="cTabBtnActions" style="padding:8px 12px; flex:0 0 auto">Actions</button>
          <button class="btn" id="cTabBtnPlayer" style="padding:8px 12px; flex:0 0 auto">Player View</button>
        ` : ``}
      </div>

      <div id="cTabCombat" style="margin-top:8px">
        <div class="row" style="margin-top:10px">
          <div>
            <div class="tiny">Initiative</div>
            <input id="cInit" type="number" value="${escapeHtml(initVal)}" ${editable?"":"disabled"} />
          </div>
          ${role==="dm" ? `
            <div>
              <div class="tiny">AC</div>
              <input id="cAc" type="number" value="${escapeHtml(e.ac ?? (playerById(e.ref)?.armorClass ?? 10))}" />
            </div>
          ` : ``}
        </div>

        ${hpHtml}

        <div class="hint" style="margin-top:10px"><b>Conditions:</b> ${escapeHtml(condStr)}</div>
        <div class="chips" style="margin-top:10px">${condChips}</div>
      </div>

      ${(role==="dm" && e.type==="monster") ? `
        <div id="cTabSkills" style="margin-top:8px; display:none">
          ${monsterSkillsHtml || `<div class="hint">No monster skills available.</div>`}
        </div>
        <div id="cTabActions" style="margin-top:8px; display:none">
          ${monsterActionsHtml || `<div class="hint">No monster actions available.</div>`}
        </div>
        <div id="cTabPlayer" style="margin-top:8px; display:none">
          ${monsterPlayerTabHtml}
        </div>
      ` : ``}

      <div class="row" style="margin-top:12px">
        ${canSetActive ? `<button class="btn accent" id="cSetActive">Set Active</button>` : ``}
        ${editable ? `<button class="btn" id="cSave">Save</button>` : ``}
        ${role==="dm" ? `<button class="btn bad" id="cDead">${e.dead?"Mark Alive":"Mark Dead"}</button>` : ``}
      </div>
      ${role==="dm" ? `<div class="hint">DM: use <b>Combat</b> for HP/Init/AC/Conditions. Use <b>Skills</b> and <b>Actions</b> tabs to run the monster.</div>` : `<div class="hint">Player: you can view all; you can edit your own entry.</div>`}

    `);

    // Tabs: Combat vs Skills vs Actions (DM monsters)
    const btnCombat = $("cTabBtnCombat");
    const btnSkills = $("cTabBtnSkills");
    const btnActions= $("cTabBtnActions");
    const btnPlayer= $("cTabBtnPlayer");
    const tabCombat = $("cTabCombat");
    const tabSkills = $("cTabSkills");
    const tabActions= $("cTabActions");
    const tabPlayer= $("cTabPlayer");
    function showCombatantTab(which){
      if (tabCombat) tabCombat.style.display = (which==="combat") ? "" : "none";
      if (tabSkills) tabSkills.style.display = (which==="skills") ? "" : "none";
      if (tabActions)tabActions.style.display= (which==="actions") ? "" : "none";
      if (tabPlayer)tabPlayer.style.display= (which==="player") ? "" : "none";
      if (btnCombat) btnCombat.classList.toggle("accent", which==="combat");
      if (btnSkills) btnSkills.classList.toggle("accent", which==="skills");
      if (btnActions)btnActions.classList.toggle("accent", which==="actions");
      if (btnPlayer)btnPlayer.classList.toggle("accent", which==="player");
    }
    if (btnCombat)  btnCombat.onclick  = ()=> showCombatantTab("combat");
    if (btnSkills)  btnSkills.onclick  = ()=> showCombatantTab("skills");
    if (btnActions) btnActions.onclick = ()=> showCombatantTab("actions");
    if (btnPlayer) btnPlayer.onclick = ()=> showCombatantTab("player");
    // Default: DM monsters open directly to Actions (for spellcasting/attacks during turn).
    showCombatantTab((role==="dm" && e.type==="monster") ? "actions" : "combat");


    // DM: render monster details (skills + actions/traits/spellcasting) in a way that's
    // obvious and does NOT depend on a live fetch succeeding at click-time.
    // We render immediately from fields attached to the encounter entry (rawTraits/rawActions/etc),
    // then opportunistically fetch the library record if anything is missing.
    if (role==="dm" && e.type==="monster"){
      const boxSkills = $("cMonsterSkills");
      const boxActions = $("cMonsterActions");
      const s = (e.stats && typeof e.stats==="object") ? e.stats : {};
      const strip = (h)=>String(h||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();

      const mkSection = (title, html) => {
        if (!html) return "";
        return `
          <div style="margin-top:10px">
            <div style="font-weight:850; letter-spacing:.02em; margin-bottom:6px">${escapeHtml(title)}</div>
            <div style="padding:10px;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,.04);line-height:1.35">
              ${html}
            </div>
          </div>
        `;
      };

      function buildOutputs(full, sourceLabel){
        const usedKey = String(s.libraryKey || full?.key || full?.index || "").trim();

        const skillsStr = s.rawSkills || full?.Skills || full?.skills || "";
        const sensesStr = s.rawSenses || full?.Senses || full?.senses || "";
        const langStr   = s.rawLanguages || full?.Languages || full?.languages || "";
        const chalStr   = s.rawChallenge || full?.Challenge || full?.challenge_rating || full?.cr || "";

        const traitsSrc = s.rawTraits
          || full?.Traits || full?.["Traits"]
          || full?.special_abilities || full?.["Special Abilities"]
          || "";
        const spellsSrc = s.rawSpells || "";
        const actionsSrc = s.rawActions
          || full?.Actions || full?.["Actions"]
          || full?.actions
          || "";
        const reactionsSrc = s.rawReactions
          || full?.Reactions || full?.["Reactions"]
          || full?.reactions
          || "";
        const legSrc = s.rawLegendary
          || full?.["Legendary Actions"]
          || full?.legendary_actions || full?.legendaryActions
          || "";

        const traitsHtml = renderMonsterSection(traitsSrc);
        const spellsHtml = renderMonsterSection(spellsSrc);
        const actionsHtml = renderMonsterSection(actionsSrc);
        const reactionsHtml = renderMonsterSection(reactionsSrc);
        const legHtml = renderMonsterSection(legSrc);

        const abil = {
          STR: (s.str ?? full?.str ?? full?.strength ?? null),
          DEX: (s.dex ?? full?.dex ?? full?.dexterity ?? null),
          CON: (s.con ?? full?.con ?? full?.constitution ?? null),
          INT: (s.int ?? full?.int ?? full?.intelligence ?? null),
          WIS: (s.wis ?? full?.wis ?? full?.wisdom ?? null),
          CHA: (s.cha ?? full?.cha ?? full?.charisma ?? null),
        };
        const abilCells = Object.keys(abil).map(k=>{
          const v = abil[k];
          const num = (v==null || v==="") ? "—" : String(v);
          const mod = (v==null || v==="") ? "" : ` <span class="k">(${fmtMod(abilityMod(Number(v)||10))})</span>`;
          return `<div style="flex:1;min-width:90px;padding:8px;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,.03)"><div class="tiny">${k}</div><div style="font-weight:900">${escapeHtml(num)}${mod}</div></div>`;
        }).join("");

        const skillsOut = `
          <div class="hint" style="margin-bottom:8px">Source: <b>${escapeHtml(usedKey || "(custom)")}</b> (${escapeHtml(sourceLabel || "entry")})</div>
          <div class="row" style="gap:8px;flex-wrap:wrap">${abilCells}</div>
          <div style="margin-top:10px">
            ${skillsStr ? `<div class="hint"><b>Skills:</b> ${escapeHtml(strip(skillsStr))}</div>` : ``}
            ${sensesStr ? `<div class="hint"><b>Senses:</b> ${escapeHtml(strip(sensesStr))}</div>` : ``}
            ${langStr ? `<div class="hint"><b>Languages:</b> ${escapeHtml(strip(langStr))}</div>` : ``}
            ${chalStr ? `<div class="hint"><b>Challenge:</b> ${escapeHtml(strip(chalStr))}</div>` : ``}
          </div>
          ${(!skillsStr && !sensesStr && !langStr && !chalStr) ? `<div class="hint">No skills/senses/languages/challenge found for this monster.</div>` : ``}
        `;

        const actionsOut = `
          <div class="hint" style="margin-bottom:8px">Source: <b>${escapeHtml(usedKey || "(custom)")}</b> (${escapeHtml(sourceLabel || "entry")})</div>
          ${mkSection("Traits / Spellcasting", traitsHtml)}
          ${mkSection("Spells", spellsHtml)}
          ${mkSection("Actions", actionsHtml)}
          ${mkSection("Reactions", reactionsHtml)}
          ${mkSection("Legendary Actions", legHtml)}
          ${(!traitsHtml && !spellsHtml && !actionsHtml && !reactionsHtml && !legHtml) ? `<div class="hint">No Traits/Actions found for this monster.</div>` : ``}
        `;

        return { skillsOut, actionsOut, hasCore: !!(traitsHtml || spellsHtml || actionsHtml) };
      }

      // 1) Render immediately from attached entry data (this should always work for monsters added from the library).
      const embedded = (s.libraryData && typeof s.libraryData==="object") ? s.libraryData : null;
      const immediate = buildOutputs(embedded || {}, embedded ? "embedded" : "entry");
      if (boxSkills) boxSkills.innerHTML = immediate.skillsOut;
      if (boxActions) boxActions.innerHTML = immediate.actionsOut;

      // 2) If core blocks are missing, try a single fetch by key (or name-search fallback) and re-render.
      (async ()=>{
        if (immediate.hasCore) return;

        let key = String(s.libraryKey || "").trim();
        let full = null;
        let from = "none";

        if (key){
          try{
            const res = await fetch(`/api/monsters/${encodeURIComponent(key)}`, { cache:"no-store" });
            if (res.ok){
              const j = await res.json();
              full = (j && typeof j==="object") ? (j.monster || j) : null;
              from = "by-key";
            }
          }catch(e){}
        }

        if (!full){
          const nameQ = String(e.name||"").replace(/\s*\d+\s*$/," ").trim();
          if (nameQ){
            try{
              const url = new URL(window.location.origin + "/api/monsters/search");
              url.searchParams.set("q", nameQ);
              url.searchParams.set("limit", "1");
              const r = await fetch(url.toString(), { cache:"no-store" });
              if (r.ok){
                const jj = await r.json();
                const first = Array.isArray(jj?.results) ? jj.results[0] : null;
                if (first?.key){
                  key = String(first.key);
                  const rr = await fetch(`/api/monsters/${encodeURIComponent(key)}`, { cache:"no-store" });
                  if (rr.ok){
                    const kk = await rr.json();
                    full = (kk && typeof kk==="object") ? (kk.monster || kk) : null;
                    from = "name→key";
                  }
                }
              }
            }catch(e){}
          }
        }

        if (!full){
          // leave the immediate render in place; just annotate so it's obvious why it might be empty
          if (boxActions && boxActions.innerHTML.trim()===""){
            boxActions.innerHTML = `<div class="hint"><b>No Traits/Actions found</b> and couldn't load library details.</div>`;
          }
          return;
        }

        // Re-render with fetched full record (and also stash it on the entry for later)
        try{
          dispatch({ type:"ENCOUNTER_ENTRY_UPDATE", entryId: e.id, changes:{ stats: Object.assign({}, s, { libraryKey: key, libraryData: full }) } });
        }catch(e){}

        const rer = buildOutputs(full, from);
        if (boxSkills) boxSkills.innerHTML = rer.skillsOut;
        if (boxActions) boxActions.innerHTML = rer.actionsOut;
      })();
    }

    // condition toggles (entry conditions only; PC base conditions are edited in HUD)
    modalBody.querySelectorAll("[data-ec]").forEach(ch=>{
      ch.onclick = ()=>{
        const c = ch.getAttribute("data-ec");
        if (!c) return;
        if (role!=="dm" && !(e.type==="player" && String(e.ref)===String(selectedPcId))) return;
        dispatch({ type:"ENCOUNTER_TOGGLE_COND", entryId: e.id, cond: c });
        closeModal();
      };
    });

    if (role==="dm" && $("cSetActive")){
      $("cSetActive").onclick = ()=>{
        dispatch({ type:"ENCOUNTER_SET_ACTIVE", entryId: e.id });
        closeModal();
      };
    }

    if (editable && $("cSave")){
      $("cSave").onclick = ()=>{
        const newInit = Number($("cInit")?.value ?? e.init);
        if (e.type==="player"){
          dispatch({ type:"ENCOUNTER_ENTRY_UPDATE", entryId:e.id, changes:{ init: Number.isFinite(newInit) ? newInit : null } });
        } else {
          // monster entry
          const hpCur = $("cHpCur") ? Number($("cHpCur").value||0) : (e.hp?.current||0);
          const hpTyp = $("cHpTyp") ? Number($("cHpTyp").value||0) : (e.hp?.typical||0);
          const hpTmp = $("cHpTmp") ? Number($("cHpTmp").value||0) : (e.hp?.temp||0);
          const acv = $("cAc") ? Number($("cAc").value||10) : (e.ac ?? 10);

          const changes = { init: Number.isFinite(newInit) ? newInit : null, ac: acv };
          // Optional: configure player-visible monster card
          if ($("pvEnabled") || $("pvAc") || $("pvResistances") || $("pvTraits") || $("pvShowConditions")){
            const pvEnabled = !!$("pvEnabled")?.checked;
            const pvAc = $("pvAc") ? Number($("pvAc").value||acv) : acv;
            const pvShowConditions = !!$("pvShowConditions")?.checked;
            const pvResistances = String($("pvResistances")?.value||"").trim();
            const pvTraits = String($("pvTraits")?.value||"").trim();
            changes.playerView = { enabled: pvEnabled, ac: pvAc, showConditions: pvShowConditions, resistances: pvResistances, traits: pvTraits };
          }
          dispatch({ type:"ENCOUNTER_ENTRY_UPDATE", entryId:e.id, changes });
          dispatch({ type:"ENCOUNTER_SET_HP", entryId:e.id, hp:{ current:hpCur, typical:hpTyp, temp:hpTmp } });
        }
        closeModal();
      };
    }

    if (role==="dm" && $("cDead")){
      $("cDead").onclick = ()=>{
        dispatch({ type:"ENCOUNTER_ENTRY_UPDATE", entryId:e.id, changes:{ dead: !e.dead } });
        closeModal();
      };
    }
  }

  // Encounter buttons
  btnPrevTurn.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_STEP", dir:"prev" }); };
  btnNextTurn.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_STEP", dir:"next" }); };
  btnSortInit.onclick = ()=>dispatch({ type:"ENCOUNTER_SORT" });
  if (btnHideAllMonsters) btnHideAllMonsters.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_HIDE_ALL_MONSTERS" }); };
  if (btnRevealAllMonsters) btnRevealAllMonsters.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_REVEAL_ALL_MONSTERS" }); };
  if (btnEncounterSaves) btnEncounterSaves.onclick = ()=>{ if (role==="dm") openEncounterSavesModal(); };
  btnClearEncounter.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_CLEAR" }); };

  if (encTabActive) encTabActive.onclick = ()=>dispatch({ type:"UI_SET_ENCOUNTER_SUBTAB", subtab:"active" });
  if (encTabDeck) encTabDeck.onclick = ()=>dispatch({ type:"UI_SET_ENCOUNTER_SUBTAB", subtab:"deck" });


  // DM controls
  btnAddMonster.onclick = async ()=>{
    if (role!=="dm") return;

    // Apply preset to fields (if selected)
    let preset = null;
    let presetKey = (mPreset && mPreset.value !== "") ? String(mPreset.value||"") : "";

    // UX fix: if the DM typed into the search bar but didn't explicitly pick from the dropdown,
    // automatically use the top match as the template. This makes "type goblin → Add" work.
    if (!presetKey){
      const q = String(mSearch?.value || "").trim();
      if (q && Array.isArray(MONSTER_PRESETS) && MONSTER_PRESETS.length){
        const top = MONSTER_PRESETS[0];
        if (top?.key){
          presetKey = String(top.key);
          if (mPreset) {
            mPreset.value = presetKey;
            if (typeof mPreset.onchange === "function") mPreset.onchange();
          }
        }
      }
    }

    if (presetKey && MONSTER_PRESETS_BY_KEY[presetKey]) preset = MONSTER_PRESETS_BY_KEY[presetKey];

    const name = (mName.value||preset?.name||"Monster").trim();
    const hp = Number(mHP.value || preset?.hp || 8);
    const ac = Number(mAC.value || preset?.ac || 10);
    const initMod = Number(mInitMod.value || preset?.initMod || 0);
    const qty = Number(mQty.value || 1);

    const speed = String(mSpeed?.value || preset?.speed || "").trim();
    const size = String(mSize?.value || preset?.size || "").trim();
    const typeTxt = String(mType?.value || preset?.type || "").trim();
    const alignment = String(mAlignment?.value || preset?.alignment || "").trim();
    const crTxt = String(mCR?.value || preset?.cr || "").trim();

    const str = Number(mStr?.value || preset?.str || "");
    const dex = Number(mDex?.value || preset?.dex || "");
    const con = Number(mCon?.value || preset?.con || "");
    const intv = Number(mInt?.value || preset?.int || "");
    const wis = Number(mWis?.value || preset?.wis || "");
    const cha = Number(mCha?.value || preset?.cha || "");

    const notes = String(mNotes?.value || preset?.notes || "").trim();

    // Custom blocks (for custom monsters, or overrides for SRD monsters)
    const customTraitsTxt = String(mTraits?.value || "").trim();
    const customActionsTxt = String(mActions?.value || "").trim();
    const customSpellsTxt = String(mSpells?.value || "").trim();
    const customTraitsHtml = customTraitsTxt ? monsterTextToHtml(customTraitsTxt) : "";
    const customActionsHtml = customActionsTxt ? monsterTextToHtml(customActionsTxt) : "";
    const customSpellsHtml = customSpellsTxt ? monsterTextToHtml(customSpellsTxt) : "";

    const img = String(mImg.value || preset?.img || "").trim();

    // If chosen from library, try to store the full stat block (Traits/Actions/Spellcasting) ON THE ENTRY.
    // This guarantees the DM can view it later even if a fetch fails while the modal is open.
    let fullData = (presetKey && CURRENT_MONSTER_FULL && (String(CURRENT_MONSTER_FULL.key||"") === String(presetKey) || String(CURRENT_MONSTER_FULL.index||"") === String(presetKey)))
      ? CURRENT_MONSTER_FULL
      : null;

    // If we have a preset key but haven't loaded the full monster yet, fetch it now (one request).
    // The "Add Monster" flow remains the same, but now reliably attaches Traits/Actions.
    if (presetKey && !fullData){
      try{
        const res = await fetch(`/api/monsters/${encodeURIComponent(presetKey)}`, { cache:"no-store" });
        if (res.ok){
          const j = await res.json();
          const f = (j && typeof j==='object') ? (j.monster || j) : null;
          if (f && typeof f==='object'){
            fullData = Object.assign({ key: presetKey }, f);
          }
        }
      }catch(e){ /* ignore */ }
    }

    dispatch({
      type:"ENCOUNTER_ADD_MONSTER",
      monster:{
        name, qty, hp, ac, initMod, img,
        stats:{
          cr: crTxt || (preset?.cr ?? ""),
          type: typeTxt || (preset?.type ?? ""),
          size, alignment, speed,
          str: Number.isFinite(str) ? str : null,
          dex: Number.isFinite(dex) ? dex : null,
          con: Number.isFinite(con) ? con : null,
          int: Number.isFinite(intv) ? intv : null,
          wis: Number.isFinite(wis) ? wis : null,
          cha: Number.isFinite(cha) ? cha : null,
          notes,
          libraryKey: presetKey || "",
          libraryData: fullData || null,
          // Redundant, explicit SRD fields for the DM modal (works across datasets)
          rawSkills: fullData?.Skills || fullData?.skills || "",
          rawSenses: fullData?.Senses || fullData?.senses || "",
          rawLanguages: fullData?.Languages || fullData?.languages || "",
          rawChallenge: fullData?.Challenge || fullData?.challenge_rating || fullData?.cr || "",
          rawTraits: customTraitsHtml || (fullData?.Traits || fullData?.special_abilities || fullData?.["Special Abilities"] || ""),
          rawActions: customActionsHtml || (fullData?.Actions || fullData?.actions || ""),
          rawSpells: customSpellsHtml || "",
          rawLegendary: fullData?.["Legendary Actions"] || fullData?.legendary_actions || "",
          rawReactions: fullData?.Reactions || fullData?.reactions || ""
        }
      }
    });
  };
  btnAddParty.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_ADD_PARTY" }); };
  if (btnEnsurePCs) btnEnsurePCs.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_ENSURE_PCS" }); };
  btnRollInitAll.onclick = ()=>{ if (role==="dm") dispatch({ type:"ENCOUNTER_ROLL_INIT_ALL" }); };

  // Player initiative
  rollMine.onclick = ()=> dispatch({ type:"ENCOUNTER_ROLL_MY_INIT", playerId: selectedPcId, mode:"overwrite" });
  setMineBtn.onclick = ()=>{
    const v = mineInp.value;
    if (!v) return;
    dispatch({ type:"ENCOUNTER_PLAYER_SET_INIT", playerId:selectedPcId, init: Number(v) });
  };

  // -----------------------------
  // Guide rendering
  // -----------------------------
  function renderNotes(){
    const txt = String(state?.notes?.shared ?? "");
    if (!isFocused("notesText")) notesText.value = txt;
    if (notesText && notesText.dataset.bound !== "1"){
      notesText.dataset.bound = "1";
      notesText.addEventListener("input", ()=>{
        const next = String(notesText.value || "");
        scheduleDispatch("ROOM", "notes.shared", 250, ()=> dispatch({ type:"ROOM_NOTES_SET", text: next }));
      });
    }
  }

  function renderGuide(){
    // reference cards
    skillReference.innerHTML = Object.keys(SKILL_INFO).map(k=>{
      const info = SKILL_INFO[k];
      return `
        <div class="card">
          <div class="meta">
            <div class="name">${escapeHtml(info.name)}</div>
            <div class="sub">${escapeHtml(info.why)}</div>
            <div class="sub">🎯 ${escapeHtml(info.dc)}</div>
          </div>
        </div>
      `;
    }).join("");

    function paint(q){
      const qq = String(q||"").trim();
      if (!qq){
        guideResults.innerHTML = `<div class="hint">Start typing to get a suggestion…</div>`;
        return;
      }
      const picks = suggestSkills(qq);
      guideResults.innerHTML = picks.map((p, idx)=>{
        const info = SKILL_INFO[p.key];
        return `
          <div class="card">
            <div class="meta">
              <div class="name">${idx===0?"✅ Best":"⭐ Also"}: ${escapeHtml(info.name)}</div>
              <div class="sub"><b>Why:</b> ${escapeHtml(info.why)}</div>
              <div class="sub">🎯 ${escapeHtml(info.dc)}</div>
              <div class="hint" style="margin-top:6px">Try: “Can I roll <b>${escapeHtml(info.name)}</b> to <b>${escapeHtml(qq)}</b>?”</div>
            </div>
          </div>
        `;
      }).join("");
    }

    btnGuideSearch.onclick = ()=> paint(guideSearch.value);
    btnGuideRandom.onclick = ()=>{
      const samples = ["trick guard","sneak past","spot trap wire","talk down fight","figure out mechanism","read their motives"];
      guideSearch.value = samples[randInt(0, samples.length-1)];
      paint(guideSearch.value);
    };
    if (guideSearch.dataset.bound !== "1"){
      guideSearch.dataset.bound = "1";
      guideSearch.addEventListener("input", ()=>paint(guideSearch.value));
    }
    paint(guideSearch.value);
  }

  // -----------------------------
  // NPC Board (DM-only)
  // -----------------------------
  function getNpcById(id){
    return (npcCache || []).find(n=>String(n.id)===String(id)) || null;
  }

  function npcText(n){
    const parts = [n?.name, n?.title, n?.tags, n?.description, n?.notes, n?.voice, n?.goal, n?.secret, n?.items, n?.abilities, n?.actions];
    return parts.map(v=>String(v||"")).join(" ").toLowerCase();
  }

  function renderNPC(){
    if (!npcDetail || !npcListEl) return;
    const roomId = String(state?.ui?.room || room || "local").trim() || "local";
    const isDm = (role === "dm");

    // Filter
    const q = String(npcSearch?.value || "").trim().toLowerCase();
    const mode = String(npcFilter?.value || "all");
    let list = Array.isArray(npcCache) ? npcCache.slice() : [];
    // Player view only shows NPCs the DM has revealed.
    if (!isDm) list = list.filter(n=> !!(n?.revealToPlayers || n?.playerVisible || n?.revealed || n?.reveal));
    if (mode === "scene") list = list.filter(n=>!!n.inScene);
    if (q) list = list.filter(n=>npcText(n).includes(q));
    list.sort((a,b)=>{
      // scene first, then updated
      const sa = a.inScene ? 1 : 0;
      const sb = b.inScene ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return String(b.updatedAt||"").localeCompare(String(a.updatedAt||""));
    });

    // Ensure selection is valid
    if (!selectedNpcId && list.length) selectedNpcId = list[0].id;
    if (selectedNpcId && !getNpcById(selectedNpcId)) selectedNpcId = list[0]?.id || "";

    npcListEl.innerHTML = list.length ? list.map(n=>{
      const on = String(n.id)===String(selectedNpcId) ? "on" : "";
      const metaBits = [];
      if (n.inScene) metaBits.push("🎭 In Scene");
      if (isDm && (n.revealToPlayers || n.playerVisible || n.revealed || n.reveal)) metaBits.push("👁 Revealed");
      if (n.tags) metaBits.push(String(n.tags));
      const meta = escapeHtml(metaBits.join(" • ") || "—");
      return `
        <div class="npcRow ${on}" data-npc="${escapeHtml(n.id)}">
          <div class="l">
            <div class="n">${escapeHtml(n.name || "(Unnamed NPC)")}</div>
            <div class="m">${meta}</div>
          </div>
          <div class="m" style="flex:0 0 auto">${n.ac ? `AC ${escapeHtml(n.ac)}` : ""}</div>
        </div>
      `;
    }).join("") : (
      isDm
        ? `<div class="hint">No NPCs yet. Click <b>New NPC</b> to start building a library.</div>`
        : `<div class="hint">No revealed NPCs yet. Ask the DM to reveal an NPC.</div>`
    );

    // Bind row clicks
    npcListEl.querySelectorAll("[data-npc]").forEach(el=>{
      el.onclick = ()=>{
        selectedNpcId = el.getAttribute("data-npc") || "";
        render();
      };
    });

    const npc = getNpcById(selectedNpcId);
    if (!npc){
      npcDetail.innerHTML = `<div class="panel"><h2><span>NPC</span><span class="tiny">select one</span></h2><div class="content"><div class="hint">Choose an NPC on the left, or create a new one.</div></div></div>`;
      return;
    }

    const pv = (npc && typeof npc === "object") ? (npc.playerView || npc.pv || {}) : {};
    const isRevealed = !!(npc.revealToPlayers || npc.playerVisible || npc.revealed || npc.reveal);

    const canPortrait = isDm || (pv.portrait !== false);
    const imgUrl = (canPortrait ? npcImageUrl(roomId, npc, isDm?"dm":"player") : "");

    const ac = npc.ac ?? "";
    const hp = npc.hp ?? "";
    const hpMax = npc.hpMax ?? "";
    const passive = npc.passive ?? "";
    const attitude = npc.attitude ?? "";
    const tags = npc.tags ?? "";

    const desc = String(npc.description||"").trim();
    const voice = String(npc.voice||"").trim();
    const goal = String(npc.goal||"").trim();
    const secret = String(npc.secret||"").trim();
    const items = String(npc.items||"").trim();
    const abilitiesText = String(npc.abilities||"").trim();
    const actionsText = String(npc.actions||"").trim();

    const showDesc = isDm || !!desc;
    const showCues = isDm || !!(voice || goal || secret);
    const showItems = isDm || !!items;

    const showCombat = isDm || !!(abilitiesText || actionsText);

    const dmButtons = isDm ? `
      <button class="btn" id="npcEditBtn">Edit</button>
      <button class="btn" id="npcRevealBtn">${isRevealed ? "Hide from Players" : "Reveal to Players"}</button>
      <button class="btn" id="npcSceneBtn">${npc.inScene ? "Remove from Scene" : "Add to Scene"}</button>
      <button class="btn" id="npcImgBtn">Upload Portrait</button>
      <button class="btn bad" id="npcDelBtn">Delete</button>
    ` : ``;

    const playerHint = (!isDm && !showDesc && !showCues && !showItems) ? `<div class="hint" style="margin-top:10px">Details are currently hidden by the DM.</div>` : ``;

    npcDetail.innerHTML = `
      <div class="panel" style="box-shadow:none">
        <h2><span>${escapeHtml(npc.name||"NPC")}</span><span class="tiny">${escapeHtml(isDm ? (npc.title||"") : (npc.title||""))}</span></h2>
        <div class="content">
          <div class="npcHero">
            ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="NPC portrait"/>` : `<div style="height:360px;display:flex;align-items:center;justify-content:center;color:var(--muted)">${canPortrait ? "No portrait uploaded" : "Portrait hidden"}</div>`}
            <div class="npcOverlay">
              <div class="npcOverlayTop">
                <div>
                  <div class="npcName">${escapeHtml(npc.name||"(Unnamed NPC)")}</div>
                  <div class="npcSub">${escapeHtml([npc.title, tags].filter(Boolean).join(" • ") || "—")}</div>
                </div>
                ${isDm ? `<div class="row" style="gap:8px;flex-wrap:wrap">${dmButtons}</div>` : ``}
              </div>
              <div class="npcStatBadges">
                ${ac!=="" ? `<span class="npcBadge">AC <b>${escapeHtml(ac)}</b></span>` : ``}
                ${(hp!=="" || hpMax!=="") ? `<span class="npcBadge">HP <b>${escapeHtml(String(hp||""))}${hpMax?`/${escapeHtml(String(hpMax))}`:""}</b></span>` : ``}
                ${passive!=="" ? `<span class="npcBadge">Passive <b>${escapeHtml(passive)}</b></span>` : ``}
                ${attitude!=="" ? `<span class="npcBadge">Mood <b>${escapeHtml(attitude)}</b></span>` : ``}
              </div>
            </div>
          </div>

          ${showDesc ? `
            <div class="row" style="margin-top:12px; gap:10px; align-items:flex-start; flex-wrap:wrap">
              <div style="flex:1; min-width:260px">
                <div class="tiny">Description</div>
                <div class="card" style="margin-top:6px"><div class="meta"><div class="sub" style="white-space:pre-wrap">${escapeHtml(desc || "—")}</div></div></div>
              </div>
              ${showCues ? `
                <div style="flex:1; min-width:260px">
                  <div class="tiny">Roleplay Cues</div>
                  <div class="card" style="margin-top:6px"><div class="meta">
                    <div class="sub"><b>Voice/Mannerisms:</b> ${escapeHtml(voice || "—")}</div>
                    <div class="sub"><b>Goal:</b> ${escapeHtml(goal || "—")}</div>
                    ${isDm ? `<div class="sub"><b>Secret:</b> ${escapeHtml(secret || "—")}</div>` : ``}
                  </div></div>
                </div>
              ` : ``}
            </div>
          ` : ``}

          ${isDm ? `
            <div class="row" style="margin-top:12px; gap:10px; align-items:flex-start; flex-wrap:wrap">
              <div style="flex:1; min-width:260px">
                <div class="tiny">Stats / Notes</div>
                <div class="card" style="margin-top:6px"><div class="meta">
                  <div class="sub"><b>AC:</b> ${escapeHtml(String(npc.ac ?? "—"))} &nbsp; <b>HP:</b> ${escapeHtml(String(npc.hp ?? "—"))}${npc.hpMax?`/${escapeHtml(String(npc.hpMax))}`:""}</div>
                  <div class="sub"><b>Passive:</b> ${escapeHtml(String(npc.passive ?? "—"))}</div>
                  <div class="sub"><b>Languages:</b> ${escapeHtml(String(npc.languages || "—"))}</div>
                  <div class="sub"><b>Skills:</b> ${escapeHtml(String(npc.skills || "—"))}</div>
                  <div class="sub"><b>Notes:</b> <span style="white-space:pre-wrap">${escapeHtml(String(npc.notes || "—"))}</span></div>
                </div></div>
              </div>
              <div style="flex:1; min-width:260px">
                <div class="tiny">Items</div>
                <div class="card" style="margin-top:6px"><div class="meta">
                  <div class="sub" style="white-space:pre-wrap">${escapeHtml(npc.items || "—")}</div>
                </div></div>
              </div>
            </div>
          ` : (showItems ? `
            <div style="margin-top:12px">
              <div class="tiny">Items</div>
              <div class="card" style="margin-top:6px"><div class="meta">
                <div class="sub" style="white-space:pre-wrap">${escapeHtml(items || "—")}</div>
              </div></div>
            </div>
          ` : ``)}

          ${isDm ? `
            <div class="row" style="margin-top:12px; gap:10px; align-items:flex-start; flex-wrap:wrap">
              <div style="flex:1; min-width:260px">
                <div class="tiny">Abilities</div>
                <div class="card" style="margin-top:6px"><div class="meta">
                  <div class="sub" style="white-space:pre-wrap">${escapeHtml(abilitiesText || "—")}</div>
                </div></div>
              </div>
              <div style="flex:1; min-width:260px">
                <div class="tiny">Actions</div>
                <div class="card" style="margin-top:6px"><div class="meta">
                  <div class="sub" style="white-space:pre-wrap">${escapeHtml(actionsText || "—")}</div>
                </div></div>
              </div>
            </div>
          ` : ``}

          ${playerHint}

          ${isDm ? `<input type="file" id="npcImgInput" accept="image/*" style="display:none"/>` : ``}
        </div>
      </div>
    `;

    // Bind detail actions (DM only)
    const editBtn = $("npcEditBtn");
    const delBtn = $("npcDelBtn");
    const sceneBtn = $("npcSceneBtn");
    const revealBtn = $("npcRevealBtn");
    const imgBtn = $("npcImgBtn");
    const imgInput = $("npcImgInput");

    if (isDm && editBtn) editBtn.onclick = ()=> openNpcEditModal(npc.id);
    if (isDm && revealBtn) revealBtn.onclick = async ()=>{
      try{ await updateNPC(roomId, npc.id, { revealToPlayers: !isRevealed }); }catch(e){ alert(String(e?.message||e)); }
      await refreshNPCs();
    };
    if (isDm && delBtn) delBtn.onclick = async ()=>{
      if (!confirm(`Delete NPC "${npc.name||"NPC"}"?`)) return;
      try{ await deleteNPC(roomId, npc.id); }catch(e){ alert(String(e?.message||e)); }
      selectedNpcId = "";
      await refreshNPCs();
    };
    if (isDm && sceneBtn) sceneBtn.onclick = async ()=>{
      try{ await updateNPC(roomId, npc.id, { inScene: !npc.inScene }); }catch(e){ alert(String(e?.message||e)); }
      await refreshNPCs();
    };
    if (isDm && imgBtn && imgInput) imgBtn.onclick = ()=> imgInput.click();
    if (isDm && imgInput) imgInput.onchange = async ()=>{
      const file = imgInput.files && imgInput.files[0];
      if (!file) return;
      try{
        const dataUrl = await readFileAsDataUrl(file);
        await uploadNPCImage(roomId, npc.id, dataUrl, file.name);
        await refreshNPCs();
      }catch(e){
        alert(String(e?.message||e));
      }
      try{ imgInput.value = ""; }catch{}
    };
  }

  function readFileAsDataUrl(file){
    return new Promise((resolve,reject)=>{
      const r = new FileReader();
      r.onerror = ()=>reject(r.error||new Error("Read failed"));
      r.onload = ()=>resolve(String(r.result||""));
      r.readAsDataURL(file);
    });
  }

  function openNpcEditModal(npcId){
    if (role !== "dm") return;
    const roomId = String(state?.ui?.room || room || "local").trim() || "local";
    const isNew = (npcId === "new");
    const base = isNew ? {
      id: uidNpc(), name:"", title:"", tags:"", attitude:"", ac:"", hp:"", hpMax:"", passive:"",
      languages:"", skills:"", description:"", voice:"", goal:"", secret:"", items:"", abilities:"", actions:"", notes:"", inScene:false,
      // Player visibility controls
      revealToPlayers: false,
      playerView: { portrait:true, title:true, stats:false, description:true, cues:true, items:false }
    } : (structuredCloneSafe(getNpcById(npcId)) || null);
    if (!base){
      alert("NPC not found.");
      return;
    }

    // Backfill missing visibility fields for older NPCs
    if (base.revealToPlayers === undefined && base.playerVisible === undefined && base.revealed === undefined && base.reveal === undefined) base.revealToPlayers = false;
    if (!base.playerView || typeof base.playerView !== "object") base.playerView = { portrait:true, title:true, stats:false, description:true, cues:true, items:false };

    // Backfill new editable fields
    if (base.abilities === undefined) base.abilities = "";
    if (base.actions === undefined) base.actions = "";

    // NPC edit form can be tall; enable scroll-friendly modal layout.
    modalBack.classList.add("npcModal");
    const existingPortraitUrl = (!isNew && base && base.hasImage) ? npcImageUrl(roomId, base, "dm") : "";

    openModal(isNew ? "New NPC" : `Edit NPC — ${escapeHtml(base.name||"NPC")}`, `
      <div class="npcEditModal">
      <div class="hint">Build reusable NPCs for roleplay scenes (and quick combat use).</div>

      <div class="card" style="margin-top:10px">
        <div class="meta">
          <div class="tiny">Portrait</div>
          <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap;margin-top:8px">
            <div style="flex:0 0 auto; min-width:160px">
              <div style="width:160px;height:160px;border:1px solid rgba(255,255,255,.16);border-radius:16px;overflow:hidden;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center">
                <img id="npcEditImgPrev" src="${escapeHtml(existingPortraitUrl)}" alt="NPC portrait" style="width:100%;height:100%;object-fit:cover;display:${existingPortraitUrl?"block":"none"}"/>
                <div id="npcEditImgPh" class="tiny" style="color:var(--muted);padding:10px;text-align:center;display:${existingPortraitUrl?"none":"block"}">No portrait uploaded yet</div>
              </div>
            </div>
            <div style="flex:1;min-width:220px">
              <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:2px">
                <button class="btn" id="npcEditUploadBtn" ${isNew?"disabled":""}>Choose Image</button>
              </div>
              <div class="hint" style="margin-top:6px">${isNew?"Save first, then upload a portrait.":"Choose an image (max 10MB). It updates immediately."}</div>
              <input type="file" id="npcEditImgInput" accept="image/*" style="display:none"/>
            </div>
          </div>
        </div>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div style="flex:2;min-width:220px"><div class="tiny">Name</div><input id="npcNameIn" value="${escapeHtml(base.name||"")}" placeholder="Seraphine"/></div>
        <div style="flex:2;min-width:220px"><div class="tiny">Title / Role</div><input id="npcTitleIn" value="${escapeHtml(base.title||"")}" placeholder="Dockmaster"/></div>
        <div style="flex:2;min-width:220px"><div class="tiny">Tags</div><input id="npcTagsIn" value="${escapeHtml(base.tags||"")}" placeholder="town, merchant, ally"/></div>
      </div>

      <div class="card" style="margin-top:10px">
        <div class="meta">
          <div class="tiny">Player View</div>
          <label style="display:flex;align-items:center;gap:8px;margin-top:6px">
            <input type="checkbox" id="npcRevealIn" ${base.revealToPlayers?"checked":""}/> <span class="sub">Reveal this NPC in <b>Player → NPC</b></span>
          </label>
          <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:8px">
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVPortraitIn" ${base.playerView?.portrait?"checked":""}/> <span class="tiny">Portrait</span></label>
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVTitleIn" ${base.playerView?.title?"checked":""}/> <span class="tiny">Title/Tags</span></label>
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVStatsIn" ${base.playerView?.stats?"checked":""}/> <span class="tiny">Stats</span></label>
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVDescIn" ${base.playerView?.description?"checked":""}/> <span class="tiny">Description</span></label>
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVCuesIn" ${base.playerView?.cues?"checked":""}/> <span class="tiny">Roleplay Cues</span></label>
            <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="npcPVItemsIn" ${base.playerView?.items?"checked":""}/> <span class="tiny">Items</span></label>
          </div>
          <div class="hint" style="margin-top:6px">Secrets and DM notes are never shown to players.</div>
        </div>
      </div>

      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div style="flex:1;min-width:120px"><div class="tiny">AC</div><input id="npcACIn" value="${escapeHtml(String(base.ac??""))}" type="number"/></div>
        <div style="flex:1;min-width:120px"><div class="tiny">HP</div><input id="npcHPIn" value="${escapeHtml(String(base.hp??""))}" type="number"/></div>
        <div style="flex:1;min-width:120px"><div class="tiny">Max HP</div><input id="npcHPMIn" value="${escapeHtml(String(base.hpMax??""))}" type="number"/></div>
        <div style="flex:1;min-width:140px"><div class="tiny">Passive Perception</div><input id="npcPassiveIn" value="${escapeHtml(String(base.passive??""))}" type="number"/></div>
        <div style="flex:2;min-width:200px"><div class="tiny">Attitude</div><input id="npcAttIn" value="${escapeHtml(String(base.attitude||""))}" placeholder="Friendly / Neutral / Hostile"/></div>
      </div>

      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div style="flex:1;min-width:220px"><div class="tiny">Languages</div><input id="npcLangIn" value="${escapeHtml(base.languages||"")}" placeholder="Common, Elvish"/></div>
        <div style="flex:1;min-width:220px"><div class="tiny">Skills</div><input id="npcSkillsIn" value="${escapeHtml(base.skills||"")}" placeholder="Persuasion +5, Insight +4"/></div>
        <div style="flex:0 0 auto"><div class="tiny">In Scene</div><label style="display:flex;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" id="npcSceneIn" ${base.inScene?"checked":""}/> <span class="tiny">Currently involved</span></label></div>
      </div>

      <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap">
        <div style="flex:1;min-width:260px"><div class="tiny">Description</div><textarea id="npcDescIn" style="min-height:110px" placeholder="Appearance, tells, quirks...">${escapeHtml(base.description||"")}</textarea></div>
        <div style="flex:1;min-width:260px"><div class="tiny">Items</div><textarea id="npcItemsIn" style="min-height:110px" placeholder="Key items, gifts, clues...">${escapeHtml(base.items||"")}</textarea></div>
      </div>

      <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap">
        <div style="flex:1;min-width:260px"><div class="tiny">Voice / Mannerisms</div><textarea id="npcVoiceIn" style="min-height:90px" placeholder="Accent, cadence, gestures...">${escapeHtml(base.voice||"")}</textarea></div>
        <div style="flex:1;min-width:260px"><div class="tiny">Goal</div><textarea id="npcGoalIn" style="min-height:90px" placeholder="What do they want right now?">${escapeHtml(base.goal||"")}</textarea></div>
        <div style="flex:1;min-width:260px"><div class="tiny">Secret</div><textarea id="npcSecretIn" style="min-height:90px" placeholder="What are they hiding?">${escapeHtml(base.secret||"")}</textarea></div>
      </div>

      <div class="row" style="gap:10px;align-items:flex-start;flex-wrap:wrap">
        <div style="flex:1;min-width:260px"><div class="tiny">Abilities</div><textarea id="npcAbilitiesIn" style="min-height:110px" placeholder="Traits / passive abilities / special features...">${escapeHtml(base.abilities||"")}</textarea></div>
        <div style="flex:1;min-width:260px"><div class="tiny">Actions</div><textarea id="npcActionsIn" style="min-height:110px" placeholder="Attacks, actions, bonus actions, reactions...">${escapeHtml(base.actions||"")}</textarea></div>
      </div>

      <div class="tiny" style="margin-top:10px">Notes</div>
      <textarea id="npcNotesIn" style="min-height:90px" placeholder="Anything else to remember...">${escapeHtml(base.notes||"")}</textarea>

      <div class="row" style="margin-top:12px; gap:10px; flex-wrap:wrap">
        <button class="btn good" id="npcSaveBtn">Save</button>
        <button class="btn" id="npcCancelBtn">Cancel</button>
      </div>
      </div>
    `);

    const saveBtn = $("npcSaveBtn");
    const cancelBtn = $("npcCancelBtn");

    // Portrait upload (existing NPCs only)
    const upBtn = $("npcEditUploadBtn");
    const upInput = $("npcEditImgInput");
    const imgPrev = $("npcEditImgPrev");
    const imgPh = $("npcEditImgPh");
    if (!isNew && upBtn && upInput){
      upBtn.onclick = ()=> upInput.click();
      upInput.onchange = async ()=>{
        const file = upInput.files && upInput.files[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
          alert("Image too large (max 10MB). Please choose a smaller file.");
          try{ upInput.value = ""; }catch{}
          return;
        }
        try{
          const dataUrl = await readFileAsDataUrl(file);
          await uploadNPCImage(roomId, base.id, dataUrl, file.name);
          // Update preview immediately
          base.hasImage = true;
          base.imageUpdatedAt = Date.now();
          const newUrl = npcImageUrl(roomId, base, "dm");
          if (imgPrev){ imgPrev.src = newUrl; imgPrev.style.display = "block"; }
          if (imgPh){ imgPh.style.display = "none"; }
          await refreshNPCs();
        }catch(e){
          alert(String(e?.message||e));
        }
        try{ upInput.value = ""; }catch{}
      };
    }
    if (cancelBtn) cancelBtn.onclick = closeModal;
    if (saveBtn) saveBtn.onclick = async ()=>{
      const patch = {
        id: base.id,
        revealToPlayers: !!$("npcRevealIn")?.checked,
        playerView: {
          portrait: !!$("npcPVPortraitIn")?.checked,
          title: !!$("npcPVTitleIn")?.checked,
          stats: !!$("npcPVStatsIn")?.checked,
          description: !!$("npcPVDescIn")?.checked,
          cues: !!$("npcPVCuesIn")?.checked,
          items: !!$("npcPVItemsIn")?.checked,
        },
        name: String($("npcNameIn")?.value || "").trim(),
        title: String($("npcTitleIn")?.value || "").trim(),
        tags: String($("npcTagsIn")?.value || "").trim(),
        attitude: String($("npcAttIn")?.value || "").trim(),
        ac: numberOrString($("npcACIn")?.value),
        hp: numberOrString($("npcHPIn")?.value),
        hpMax: numberOrString($("npcHPMIn")?.value),
        passive: numberOrString($("npcPassiveIn")?.value),
        languages: String($("npcLangIn")?.value || "").trim(),
        skills: String($("npcSkillsIn")?.value || "").trim(),
        description: String($("npcDescIn")?.value || "").trim(),
        items: String($("npcItemsIn")?.value || "").trim(),
        abilities: String($("npcAbilitiesIn")?.value || "").trim(),
        actions: String($("npcActionsIn")?.value || "").trim(),
        voice: String($("npcVoiceIn")?.value || "").trim(),
        goal: String($("npcGoalIn")?.value || "").trim(),
        secret: String($("npcSecretIn")?.value || "").trim(),
        notes: String($("npcNotesIn")?.value || "").trim(),
        inScene: !!$("npcSceneIn")?.checked,
      };
      try{
        if (isNew) {
          await createNPC(roomId, patch);
          selectedNpcId = patch.id;
        } else {
          await updateNPC(roomId, base.id, patch);
          selectedNpcId = base.id;
        }
        closeModal();
        await refreshNPCs();
      }catch(e){
        alert(String(e?.message||e));
      }
    };
  }

  function numberOrString(v){
    const s = String(v??"").trim();
    if (s === "") return "";
    const n = Number(s);
    return Number.isFinite(n) ? n : s;
  }

  function renderParty(){
    const pcs = state.players || [];
    if (!pcs.length){
      partyList.innerHTML = `<div class="hint">No party members yet.</div>`;
      return;
    }

    // Compact grid for iPhone readability
    partyList.innerHTML = `<div class="partyGrid">` + pcs.map(p=>{
      const id = p.id;
      const away = !!p.away;
      const hp = p.hp || { typical:0,current:0,temp:0 };
      const eff = Number(hp.current||0) + Number(hp.temp||0);
      const pct = (Number(hp.typical||0) > 0) ? Math.max(0, Math.min(100, (eff/(Number(hp.typical)||1))*100)) : 0;

      // Show merged conditions (PC sheet + encounter entry conditions)
      const entry = (state.encounter?.entries||[]).find(e=>e.type==="player" && String(e.ref)===String(p.id));
      const pcConds = Array.isArray(p.conditions) ? p.conditions : [];
      const encConds = Array.isArray(entry?.conditions) ? entry.conditions : [];
      const conds = Array.from(new Set([...pcConds, ...encConds].map(String))).filter(Boolean);
      const overlay = overlayColorFor(conds);
      const condOn = conds.length ? "condOn" : "";
      const avatar = p.avatarUrl || avatarSvg(p.avatarSeed||p.id, initials(p.name));
      const ac = Number(p.armorClass ?? p.ac ?? 10);

      const condPills = conds.length
        ? conds.slice(0,2).map(c=>`<span class="partyCondPill" title="${escapeHtml(c)}">${escapeHtml(COND_EMOJI[c]||"•")} ${escapeHtml(c)}</span>`).join("")
        : `<span class="partyMeta">—</span>`;

      return `
        <div class="partyCard ${condOn} ${away?"away":""}" data-pc="${escapeHtml(id)}" style="--condColor:${escapeHtml(overlay)}">
          <div class="partyTop">
            <div class="partyAvatar ${condOn}" style="--condColor:${escapeHtml(overlay)}">
              <img alt="" src="${escapeHtml(avatar)}">
            </div>
            <div style="min-width:0">
              <div class="partyName">${escapeHtml(p.name||"")}</div>
              <div class="partyMeta">${escapeHtml(p.race||"")} • ${escapeHtml(p.class||"")}</div>
            </div>
            <div style="margin-left:auto;display:flex;gap:6px;align-items:center">
              ${away ? `<span class="tag" title="Away (muted)">away</span>` : ``}
              ${role==="dm" ? `<button class="btn" style="padding:6px 10px" data-away="${escapeHtml(id)}">${away?"Return":"Away"}</button>` : ``}
            </div>
          </div>

          <div class="partyBadgeRow">
            <span class="partyAC" title="Armor Class">🛡 ${escapeHtml(ac)}</span>
            <span class="partyHpTxt" title="Effective HP">${escapeHtml(eff)}/${escapeHtml(hp.typical||0)}</span>
          </div>

          <div class="partyHpBar" aria-label="HP bar"><div style="width:${pct}%"></div></div>

          <div class="partyConds" aria-label="Active conditions">
            ${condPills}
            ${conds.length>2 ? `<span class="partyCondPill" title="More conditions">＋${escapeHtml(conds.length-2)}</span>` : ``}
          </div>
        </div>
      `;
    }).join("") + `</div>`;

    partyList.querySelectorAll("[data-pc]").forEach(el=>{
      el.onclick = ()=>{
        const id = el.getAttribute("data-pc");
        if (!id) return;
        // jump to HUD and select PC
        selectedPcId = id;
        saveSelectedPc(room, selectedPcId);
        setTab("hud");
        render();
      };
    });

    // Away toggle (DM only)
    partyList.querySelectorAll("[data-away]").forEach(btn=>{
      btn.onclick = (ev)=>{
        ev.stopPropagation();
        if (role!=="dm") return;
        const id = btn.getAttribute("data-away");
        if (!id) return;
        const p = (state.players||[]).find(x=>String(x.id)===String(id));
        const next = !(p?.away);
        dispatch({ type:"PLAYER_SET_AWAY", playerId:id, away: next });
      };
    });

    // Keep Shared Notes (notesText) in sync even though it's shown on the Party tab.
    try { renderNotes(); } catch {}

  }

  // --------
  // Map tab (shared single image)
  // --------
  function renderMap(){
    const url = String(state?.ui?.mapUrl || "");
    if (mapImg){
      if (url && url.startsWith("data:image")){
        mapImg.style.display = "block";
        mapImg.src = url;
      } else {
        mapImg.style.display = "none";
        try { mapImg.removeAttribute("src"); } catch {}
      }
    }
    if (mapEmpty){
      mapEmpty.style.display = (url && url.startsWith("data:image")) ? "none" : "block";
    }

    // Bind buttons once
    if (btnMapUpload && !btnMapUpload.dataset.bound){
      btnMapUpload.dataset.bound = "1";
      btnMapUpload.onclick = ()=>{ try{ if (mapFile) mapFile.click(); } catch{} };
    }
    if (btnMapClear && !btnMapClear.dataset.bound){
      btnMapClear.dataset.bound = "1";
      btnMapClear.onclick = ()=>{
        dispatch({ type:"UI_SET_MAP", url: null });
        try { if (mapFile) mapFile.value = ""; } catch {}
      };
    }
    if (mapFile && !mapFile.dataset.bound){
      mapFile.dataset.bound = "1";
      mapFile.onchange = ()=>{
        const file = mapFile.files && mapFile.files[0];
        if (!file) return;
        if (file.size > 10*1024*1024){
          openModal("Image too large", `<div class="hint">Choose an image under ~10MB.</div>`);
          mapFile.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = async ()=>{
          const dataUrl = String(reader.result||"");
          if (!dataUrl.startsWith("data:image")) return;
          const compressed = await compressImageDataUrl(dataUrl, 1400, 0.75);
          // Socket.IO payloads can be dropped if too large; keep maps lightweight for sync.
          if (compressed.length > 1_500_000){
            openModal("Map too large to sync", `<div class="hint">That image is still too large to reliably sync to other devices. Try a smaller screenshot/crop, or re-export as a smaller JPG/PNG.</div>`);
          }
          dispatch({ type:"UI_SET_MAP", url: compressed });
        };
        reader.readAsDataURL(file);
      };
    }
  }



  // -----------------------------
  // Bind once (after legacy bootstrap)
  // -----------------------------
  (async () => {
    await bootstrapLegacyIfNeeded();

    await loadMonsterPresets();

    setRole(role);
    setTab("hud");


    if (mPreset){
      mPreset.onchange = ()=>{
        const presetKey = String(mPreset.value || "").trim();
        const p = (presetKey && MONSTER_PRESETS_BY_KEY[presetKey]) ? MONSTER_PRESETS_BY_KEY[presetKey] : null;
        if (!p) return;

        // Fill fields from lightweight preset first
        if (mName && !mName.value) mName.value = p.name || "";
        if (mHP) mHP.value = String(p.hp ?? "");
        if (mAC) mAC.value = String(p.ac ?? "");
        if (mInitMod) mInitMod.value = String(p.initMod ?? "");
        if (mSpeed && !mSpeed.value) mSpeed.value = String(p.speed ?? "");
        if (mSize && !mSize.value) mSize.value = String(p.size ?? "");
        if (mType && !mType.value) mType.value = String(p.type ?? "");
        if (mAlignment && !mAlignment.value) mAlignment.value = String(p.alignment ?? "");
        if (mCR && !mCR.value) mCR.value = String(p.cr ?? "");
        if (mStr && !mStr.value) mStr.value = String(p.str ?? "");
        if (mDex && !mDex.value) mDex.value = String(p.dex ?? "");
        if (mCon && !mCon.value) mCon.value = String(p.con ?? "");
        if (mInt && !mInt.value) mInt.value = String(p.int ?? "");
        if (mWis && !mWis.value) mWis.value = String(p.wis ?? "");
        if (mCha && !mCha.value) mCha.value = String(p.cha ?? "");
        if (mImg && !mImg.value) mImg.value = String(p.img ?? "");

        // Fetch full monster data and auto-fill details (notes + any missing fields)
        (async ()=>{
          try{
            const res = await fetch(`/api/monsters/${encodeURIComponent(p.key)}`);
            if (!res.ok) return;
            const j = await res.json();
            const full = (j && typeof j==='object') ? (j.monster || j) : null;
            if (!full) return;
            // Preserve the library key on the full object so later steps (like Add Monster)
            // can reliably detect which preset the full block came from.
            CURRENT_MONSTER_FULL = Object.assign({ key: p.key }, full);

            // Prefer authoritative values if the input is blank or matches the lightweight value
            if (mHP && (!mHP.value || mHP.value===String(p.hp??""))) mHP.value = String(full.hp ?? mHP.value);
            if (mAC && (!mAC.value || mAC.value===String(p.ac??""))) mAC.value = String(full.ac ?? mAC.value);
            if (mInitMod && (!mInitMod.value || mInitMod.value===String(p.initMod??""))) mInitMod.value = String(full.initMod ?? mInitMod.value);
            if (mSpeed && (!mSpeed.value || mSpeed.value===String(p.speed??""))) mSpeed.value = String(full.speed ?? mSpeed.value);
            if (mSize && (!mSize.value || mSize.value===String(p.size??""))) mSize.value = String(full.size ?? mSize.value);
            if (mType && (!mType.value || mType.value===String(p.type??""))) mType.value = String(full.type ?? mType.value);
            if (mAlignment && (!mAlignment.value || mAlignment.value===String(p.alignment??""))) mAlignment.value = String(full.alignment ?? mAlignment.value);
            if (mCR && (!mCR.value || mCR.value===String(p.cr??""))) mCR.value = String(full.cr ?? mCR.value);

            if (mStr && (!mStr.value || mStr.value===String(p.str??""))) mStr.value = String(full.str ?? mStr.value);
            if (mDex && (!mDex.value || mDex.value===String(p.dex??""))) mDex.value = String(full.dex ?? mDex.value);
            if (mCon && (!mCon.value || mCon.value===String(p.con??""))) mCon.value = String(full.con ?? mCon.value);
            if (mInt && (!mInt.value || mInt.value===String(p.int??""))) mInt.value = String(full.int ?? mInt.value);
            if (mWis && (!mWis.value || mWis.value===String(p.wis??""))) mWis.value = String(full.wis ?? mWis.value);
            if (mCha && (!mCha.value || mCha.value===String(p.cha??""))) mCha.value = String(full.cha ?? mCha.value);
            if (mImg && !mImg.value) mImg.value = String(full.img || full.img_url || "");

            const strip = (s)=>String(s||"").replace(/<[^>]*>/g, "").replace(/\s+\n/g, "\n").trim();
            const parts = [
              full.meta ? strip(full.meta) : "",
              (full.ac!=null || full.hp!=null) ? `AC ${full.ac ?? "?"} | HP ${full.hp ?? "?"}` : "",
              (full.str!=null || full.dex!=null || full.con!=null || full.int!=null || full.wis!=null || full.cha!=null)
                ? `STR ${full.str ?? ""} DEX ${full.dex ?? ""} CON ${full.con ?? ""} INT ${full.int ?? ""} WIS ${full.wis ?? ""} CHA ${full.cha ?? ""}`
                : "",
              full["Saving Throws"] ? `Saves: ${strip(full["Saving Throws"])}` : "",
              full.Skills ? `Skills: ${strip(full.Skills)}` : "",
              full.Senses ? `Senses: ${strip(full.Senses)}` : "",
              full.Languages ? `Languages: ${strip(full.Languages)}` : "",
              full.Challenge ? `CR: ${strip(full.Challenge)}` : (full.cr!=null ? `CR: ${full.cr}` : ""),
              full.Traits ? `Traits:\n${strip(full.Traits)}` : "",
              full.Actions ? `Actions:\n${strip(full.Actions)}` : "",
              full["Legendary Actions"] ? `Legendary Actions:\n${strip(full["Legendary Actions"])}` : "",
              full.Reactions ? `Reactions:\n${strip(full.Reactions)}` : "",
            ].filter(Boolean);
            const autoNotes = parts.join("\n\n");
            if (mNotes && (!mNotes.value || mNotes.value===String(p.notes??""))) mNotes.value = autoNotes;

            // Also populate the structured blocks (if empty) so SRD monsters can be tweaked and
            // custom monsters can be authored with the same sections.
            if (mTraits && !mTraits.value){
              const t = full.Traits || full["Traits"] || full.special_abilities || full["Special Abilities"] || "";
              mTraits.value = strip(t);
            }
            if (mActions && !mActions.value){
              const a = full.Actions || full["Actions"] || full.actions || "";
              mActions.value = strip(a);
            }
            // Spells are optional and often embedded inside Traits (Spellcasting).
          }catch(e){ /* ignore */ }
        })();
      };
    }


    // Background image (synced)
if (btnBg && bgFile){
  btnBg.onclick = ()=>{ try{ bgFile.click(); } catch{} };
  bgFile.onchange = ()=>{
    const file = bgFile.files && bgFile.files[0];
    if (!file) return;
    if (file.size > 10*1024*1024){
      openModal("Image too large", `<div class="hint">Choose an image under ~10MB.</div>`);
      bgFile.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = async ()=>{
      const dataUrl = String(reader.result||"");
      if (!dataUrl.startsWith("data:image")) return;
      // Backgrounds need higher resolution than avatars to avoid fuzziness.
      const compressed = await compressImageDataUrl(dataUrl, 1400, 0.75);
      dispatch({ type:"UI_SET_BACKGROUND", url: compressed });
    };
    reader.readAsDataURL(file);
  };
}
if (btnBgClear){
  btnBgClear.onclick = ()=>{
    // Clear the synced background.
    dispatch({ type:"UI_SET_BACKGROUND", url: null });
    try { if (bgFile) bgFile.value = ""; } catch {}
  };
}

// Character add/manage
    if (addPcBtn) addPcBtn.onclick = openAddPcModal;
    if (managePcBtn) managePcBtn.onclick = openManagePcModal;

    initMainAttackControls();
    // Mobile-friendly: hide the top bar while scrolling down to reclaim screen space.
    initRolebarAutoHide();
    connectSocket();

    // DM1restart: auto-enter the main campaign on load (no forced landing).
    // This restores the original single-campaign UX: open app -> immediately see PCs.
    enterCampaign(canonicalizeRoomCode(getLastCampaign() || loadRoom() || DEFAULT_ROOM) || DEFAULT_ROOM);

    if (btnCreateCampaign && !btnCreateCampaign.dataset.bound){
      btnCreateCampaign.dataset.bound = "1";
      btnCreateCampaign.onclick = ()=>{
        const code = normalizeCampaignCode(campaignNew ? campaignNew.value : "");
        if (!code) return;
        const list = loadCampaigns();
        list.unshift(code);
        saveCampaigns(list);
        if (campaignNew) campaignNew.value = "";
        renderCampaignOptions();
        if (campaignSelect) campaignSelect.value = code;
        // Immediately enter the new campaign so the user can start creating PCs.
        enterCampaign(code);
      };
    }
    if (btnEnterCampaign && !btnEnterCampaign.dataset.bound){
      btnEnterCampaign.dataset.bound = "1";
      btnEnterCampaign.onclick = ()=>{
        const pick = campaignSelect ? campaignSelect.value : (getLastCampaign() || room);
        enterCampaign(pick);
      };
    }
    if (campaignSelect && !campaignSelect.dataset.bound){
      campaignSelect.dataset.bound = "1";
      campaignSelect.onchange = ()=>{
        // preview choice; don't join yet
        const pick = String(campaignSelect.value||"").trim();
        if (pick) setLastCampaign(pick);
      };
    }

    // NPC board bindings
    if (npcSearch) npcSearch.oninput = ()=> render();
    if (npcFilter) npcFilter.onchange = ()=> render();
    if (btnNpcReload) btnNpcReload.onclick = ()=> refreshNPCs();
    if (btnNpcNew) btnNpcNew.onclick = ()=> openNpcEditModal("new");

    // initial spell choices
    refreshSpellChoices("");

    // Final render
    render();
  })();
})();
