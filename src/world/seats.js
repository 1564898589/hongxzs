/* ============================================================
   seats —— 抽象席位层 / 活跃池上限与冷归档 / 按需确定性生成
   ------------------------------------------------------------
   阶段五·NPC 分层改造（不建第二本人账，人物档案仍归 G.worldArc）：
   · 抽象席位层 G.civicSeats：稀疏账本（只记被访问/被事件绑定/有变动的席位），
     乡村两级不物化几十万对象，按年只记聚合账（G.civicSeats.agg）。
   · 活跃具名池 G.world.npcs 上限 G.world.npcCap（默认 600，可配 300~1000）；
     超限对非亲族/非高官/非核心关系者降级进 G.world.coldArchive 精简快照，
     保留 bonds / bondLog / 亲族与关系引用，findNpc 透明回查，再访问可还原。
   · 按需生成 ensureSeatNpc / materializeNpc(regionId, seatId, year)：
     以「地区码 + 席位类型 + 任期」确定性 hash，同地同任期同人、异地不同人；
     姓名按地区姓氏分布；persona/probity/risk 按职级分布；
     首次只合成简履历（bio/posts），深度交互再补 mem/lifeEv/hxGoalOf。
   · 严禁在月度/跨年 tick 里遍历 29,226 乡镇或 365,508 村；基层走聚合账。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var V = 1;
  var DEFAULT_CAP = 600;
  var LEDGER_MAX = 2000;
  var LEDGER_KEEP = 1800;
  var COLD_MAX = 1500;
  var COLD_KEEP = 1300;

  function G_() { return root.G; }
  function fin(v, d) { v = +v; return isFinite(v) ? v : (d || 0); }
  function clampv(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function h32(s) { return typeof root.strHash === "function" ? root.strHash(String(s)) : (function () { var h = 2166136261, x = String(s); for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; })(); }
  function RNG_(seed) { return new root.RNG(seed | 0); }
  function absY() { try { return typeof root.absYear === "function" ? root.absYear() : 2000; } catch (e) { return 2000; } }
  function W_() { try { return (HX.world && HX.world.get) ? HX.world.get("hx2027") : null; } catch (e) { return null; } }

  var TERM_LEN = { village: 3, town: 5, county: 5, city: 5, prov: 5, nation: 5, state: 5 };
  function termStartOf(tier, year) {
    var len = TERM_LEN[tier] || 5;
    var y = fin(year, absY());
    return Math.floor((y - 1) / len) * len + 1;
  }

  /* ---------- 地区码：优先 HX.world 的真实区划 id，其次按名称稳定编码 ---------- */
  var _nameIdx = null, _nameIdxW = null;
  function nameIndex() {
    var W = W_();
    if (!W || !W.byId) return null;
    if (_nameIdx && _nameIdxW === W) return _nameIdx;
    var idx = { prov: {}, city: {}, county: {} };
    try {
      Object.keys(W.byId).forEach(function (id) {
        var rec = W.byId[id]; if (!rec || !rec.name) return;
        var lv = /^P\d{2}$/.test(id) ? "prov" : (/^P\d{2}C\d{2}$/.test(id) ? "city" : (/^P\d{2}C\d{2}K\d{2}$/.test(id) ? "county" : null));
        if (!lv) return;
        var k = rec.name;
        if (!idx[lv][k]) idx[lv][k] = id;
      });
    } catch (e) { }
    _nameIdx = idx; _nameIdxW = W;
    return idx;
  }
  function looksCode(s) { return /^P\d{2}(C\d{2}(K\d{2}(T\d{2,}(V\d{2,})?)?)?)?$/.test(String(s || "")); }
  function regionCodeOf(tier, nameOrCode) {
    var s = String(nameOrCode || "");
    if (!s) return "";
    if (looksCode(s)) return s;
    if (tier === "prov" && typeof root.MAP_REGIONS !== "undefined" && root.MAP_REGIONS) {
      for (var i = 0; i < root.MAP_REGIONS.length; i++) if (root.MAP_REGIONS[i].n === s) return root.MAP_REGIONS[i].k;
    }
    var idx = nameIndex();
    if (idx && idx[tier] && idx[tier][s]) return idx[tier][s];
    return "n:" + tier + ":" + s;
  }
  function seatKeyOf(tier, regionCode, post) {
    return "s:" + tier + ":" + String(regionCode || "") + ":" + String(post || "");
  }
  function placeOfCode(tier, code) {
    var W = W_();
    if (W && W.byId && W.byId[code] && W.byId[code].name) return W.byId[code].name;
    var s = String(code || "");
    var m = /^n:[^:]+:(.*)$/.exec(s);
    return m ? m[1] : s;
  }

  /* ---------- 账本与默认配置 ---------- */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.world || typeof G.world !== "object") G.world = { seq: 0, npcs: [] };
    if (!Array.isArray(G.world.npcs)) G.world.npcs = [];
    if (typeof G.world.npcCap !== "number" || !isFinite(G.world.npcCap) || G.world.npcCap <= 0) G.world.npcCap = DEFAULT_CAP;
    if (!G.world.coldArchive || typeof G.world.coldArchive !== "object") G.world.coldArchive = {};
    var L = G.civicSeats;
    if (!L || typeof L !== "object") L = G.civicSeats = { v: V, map: {}, agg: {}, seq: 0 };
    if (!L.map || typeof L.map !== "object") L.map = {};
    if (!L.agg || typeof L.agg !== "object") L.agg = {};
    if (typeof L.seq !== "number" || !isFinite(L.seq)) L.seq = 0;
    return L;
  }
  function setCap(G, n) {
    G = G || G_(); if (!G) return DEFAULT_CAP;
    ensure(G);
    n = fin(n, DEFAULT_CAP);
    G.world.npcCap = clampv(Math.round(n), 100, 2000);
    return G.world.npcCap;
  }

  /* ---------- 席位聚合值（操守 / 能力 / 风险 / 派系倾向 / 考核） ---------- */
  function aggFor(tier, seatKey, seed) {
    var h = h32("agg|" + seatKey + "|" + fin(seed, 1));
    var r = RNG_(h);
    var bias = { village: -0.10, town: -0.06, county: -0.02, city: 0.02, prov: 0.05, nation: 0.07, state: 0.08 }[tier] || 0;
    var probity = clampv(0.58 + bias + r.next() * 0.24, 0.15, 0.96);
    var ability = clampv(0.46 + bias + r.next() * 0.28, 0.15, 0.95);
    var risk = clampv(Math.round((1 - probity) * 70 + r.next() * 26 + (tier === "village" || tier === "town" ? 8 : 0)), 5, 95);
    var lean = Math.round(r.next() * 100);
    var a = probity * 0.5 + ability * 0.5;
    var assess = a >= 0.72 ? "优秀" : (a >= 0.52 ? "称职" : (a >= 0.38 ? "基本称职" : "不称职"));
    return { probity: Math.round(probity * 100) / 100, ability: Math.round(ability * 100) / 100, risk: risk, lean: lean, assess: assess };
  }

  function seatRow(G, tier, code, post, term) {
    var L = ensure(G); if (!L) return null;
    var k = seatKeyOf(tier, code, post);
    var row = L.map[k];
    if (!row) {
      row = L.map[k] = { k: k, tier: tier, code: String(code || ""), post: String(post || ""), term: term, holderRef: null, vacant: false, pinned: 0, upd: absY() };
      row.agg = aggFor(tier, k, G.seed);
      L.seq = fin(L.seq, 0) + 1;
    }
    if (!row.agg) row.agg = aggFor(tier, k, G.seed);
    row.term = term;
    row.upd = absY();
    return row;
  }
  function trimLedger(G) {
    var L = ensure(G); if (!L) return;
    var keys = Object.keys(L.map);
    if (keys.length <= LEDGER_MAX) return;
    keys.sort(function (a, b) {
      var A = L.map[a], B = L.map[b];
      var pa = (A && (A.pinned || (A.holderRef && findLive(G, A.holderRef)))) ? 1 : 0;
      var pb = (B && (B.pinned || (B.holderRef && findLive(G, B.holderRef)))) ? 1 : 0;
      if (pa !== pb) return pa - pb;
      return fin(A && A.upd, 0) - fin(B && B.upd, 0) || (a < b ? -1 : 1);
    });
    for (var i = 0; keys.length - i > LEDGER_KEEP; i++) {
      var r = L.map[keys[i]];
      if (r && (r.pinned || (r.holderRef && findLive(G, r.holderRef)))) continue;
      delete L.map[keys[i]];
    }
  }

  /* ---------- 姓名：按地区姓氏分布（同一地区取同一段姓氏窗口） ---------- */
  function seatName(r, gender, code, G) {
    var sur = root.SURNAMES || ["王", "李", "张", "刘", "陈", "杨", "黄", "赵", "吴", "周"];
    var fem = gender === "女";
    var giv = fem ? (root.GIVEN_F || ["秀兰", "桂英"]) : (root.GIVEN_M || ["景明", "承宇"]);
    var start = h32("surname|" + String(code || "")) % sur.length;
    var win = Math.min(14, sur.length);
    var guard = root.nameGuardHit || function () { return false; };
    var pcName = G && G.pcName;
    var n = "", t = 0;
    do {
      var s = sur[(start + (r.next() * win | 0)) % sur.length];
      var g = giv[(r.next() * giv.length) | 0];
      if (r.chance(0.18)) g = giv[(r.next() * giv.length) | 0] + g;
      n = s + g; t++;
    } while (t < 120 && (guard(n) || n === pcName));
    return n;
  }
  function homeOfRegion(tier, code, r) {
    var homes = root.HOMES || ["本地成长"];
    var W = W_();
    var provName = "";
    try {
      if (W && HX.world && HX.world.chainOf && W.byId[code]) {
        var ch = HX.world.chainOf(W, code);
        if (ch && ch[0] && ch[0].name) provName = ch[0].name;
      }
    } catch (e) { }
    if (provName) return "原籍" + provName.replace(/(省|市|自治区|特别行政区)$/, "");
    if (tier === "prov") return "原籍" + placeOfCode("prov", code).replace(/(省|市|自治区|特别行政区)$/, "");
    return homes[h32("home|" + code) % homes.length];
  }

  /* ---------- 确定性生成一个席位 NPC ---------- */
  function buildSeatNpc(G, row, term) {
    var seedStr = "seat|" + row.k + "|" + term + "|" + fin(G.seed, 1);
    var h = h32(seedStr);
    var id = "q" + (h >>> 0).toString(36);
    var existing = findLive(G, id);
    if (existing && existing.seatKey === row.k && existing.seatTerm === term) return existing;
    var r = RNG_(h);
    var tier = row.tier;
    var gender = r.chance(tier === "village" ? 0.34 : (tier === "town" ? 0.27 : 0.22)) ? "女" : "男";
    var name = seatName(r, gender, row.code, G);
    var place = placeOfCode(tier, row.code);
    var ageBand = { village: [28, 50], town: [27, 50], county: [30, 52], city: [35, 55], prov: [45, 60], nation: [50, 63], state: [55, 68] }[tier] || [28, 50];
    var age = r.range(ageBand[0], ageBand[1]);
    var realTier = tier === "village" ? "town" : tier;
    var level = tier === "village" ? 0 : (root.TIER_LEVEL ? root.TIER_LEVEL[tier] : 0);
    var p = root.makePerson(r, { id: id, name: name, gender: gender, tier: realTier, title: row.post, place: place, level: level, age: age, home: homeOfRegion(tier, row.code, r), close: false });
    p.id = id; p.name = name; p.gender = gender;
    p.tier = realTier; p.seatTier = tier; p.level = level;
    p.title = row.post; p.place = place; p.jur = place;
    p.seatKey = row.k; p.seatTerm = term; p.derived = true; p.pinned = 0;
    p.status = "active"; p.alive = true; p.close = false;
    p.mem = []; p.lifeEv = [];
    p.bio = row.post + "，自" + term + "年起在" + place + "任职（岗位名录建档）。";
    p.posts = [{ y: term, title: row.post, org: place, src: "岗位名录" }];
    p.touchYear = absY();
    try { if (root.HX && HX.natArc && HX.natArc.npcBrief) { var _ab = HX.natArc.npcBrief(G, p); if (_ab) p.arcBrief = _ab; } } catch (eB) { }
    return p;
  }

  function findLive(G, id) {
    var npcs = (G && G.world && G.world.npcs) || [];
    for (var i = 0; i < npcs.length; i++) if (npcs[i] && npcs[i].id === id) return npcs[i];
    var cold = G && G.world && G.world.coldArchive;
    if (cold && cold[id]) return cold[id];
    return null;
  }

  /* ensureSeatNpc(regionId, seatId, yearOrTerm)
     也支持 (G, tier, regionCode, post, year) 的显式形式；seatId 可以是完整席位键、
     "tier|post" 或纯岗位名。返回确定性 NPC（不自动进活跃池，入池由 admit 控制）。 */
  function ensureSeatNpc(a, b, c, d, e) {
    var G, tier, code, post, year;
    if (typeof a === "object" && a && a.world) { G = a; tier = b; code = c; post = d; year = e; }
    else {
      G = G_(); var regionId = a, seatId = b, yr = c;
      if (!G) return null;
      var s = String(seatId || "");
      var row0 = null;
      try { if (G.civicSeats && G.civicSeats.map) row0 = G.civicSeats.map[s] || null; } catch (e0) { }
      if (row0) { tier = row0.tier; code = row0.code; post = row0.post; }
      else if (s.indexOf("s:") === 0) {
        var parts = s.split(":");
        tier = parts[1] || "town";
        if (parts.length >= 4) { post = parts[parts.length - 1]; code = parts.slice(2, parts.length - 1).join(":"); }
        else { post = parts[2] || "干部"; code = String(regionId || ""); }
        if (!code) code = String(regionId || "");
      } else if (s.indexOf("|") >= 0) {
        var ab = s.split("|"); tier = ab[0] || "town"; post = ab[1] || "干部"; code = regionCodeOf(tier, regionId);
      } else {
        tier = "town"; post = s || "干部"; code = regionCodeOf(tier, regionId);
      }
      year = yr;
    }
    if (!G) return null;
    ensure(G);
    tier = tier || "town";
    code = String(code || regionCodeOf(tier, placeOfCode(tier, code)));
    post = String(post || "干部");
    var term = termStartOf(tier, fin(year, absY()));
    var row = seatRow(G, tier, code, post, term);
    if (!row) return null;
    var cur = row.holderRef ? findLive(G, row.holderRef) : null;
    if (cur && cur.seatTerm === term) return cur;
    var p = buildSeatNpc(G, row, term);
    row.holderRef = p.id; row.holderName = p.name; row.vacant = false; row.term = term; row.upd = absY();
    return p;
  }
  function materializeNpc(regionId, seatId, yearOrTerm) { return ensureSeatNpc(regionId, seatId, yearOrTerm); }

  /* 名录用：按 tier + 地区名 + 岗位生成/取回确定性席位 NPC */
  function rosterNpc(G, tier, place, title) {
    if (!G) G = G_(); if (!G) return null;
    var code = regionCodeOf(tier, place);
    return ensureSeatNpc(G, tier, code, title, absY());
  }

  /* 把按需生成的人收进活跃池（受上限约束）；返回是否在池中 */
  function admit(G, p) {
    if (!G || !p || !p.id) return false;
    ensure(G);
    var npcs = G.world.npcs;
    for (var i = 0; i < npcs.length; i++) if (npcs[i] && npcs[i].id === p.id) { npcs[i].touchYear = absY(); return true; }
    if (p.id && G.world.coldArchive && G.world.coldArchive[p.id]) delete G.world.coldArchive[p.id];
    npcs.push(p);
    p.touchYear = absY();
    if (npcs.length > fin(G.world.npcCap, DEFAULT_CAP)) degradeCold(G);
    return true;
  }

  /* ---------- 冷归档：超限降级（保留关系边与引用，findNpc 透明回查） ---------- */
  function protectSet(G) {
    var prot = Object.create(null);
    function add(id) { if (id) prot[id] = 1; }
    add(G.villainId);
    try {
      var F = G.fam || {};
      if (F.spouse && F.spouse.npcId) add(F.spouse.npcId);
      if (F.spouseId) add(F.spouseId);
      if (F.rom && F.rom.id) add(F.rom.id);
      (F.kids || []).forEach(function (k) { if (k) { add(k.npcId); add(k.id); } });
      (F.parents || []).forEach(function (k) { if (k) { add(k.npcId); add(k.id); } });
    } catch (eF) { }
    (G.leadership || []).forEach(function (l) { if (l && l.npc && l.npc.id) add(l.npc.id); });
    try {
      var C = G.npc || {};
      if (C.boss) add(C.boss.wid);
      if (C.disc) add(C.disc.wid);
      if (C.rival) add(C.rival.wid);
      (C.peers || []).forEach(function (x) { if (x) add(x.wid); });
      (C.staff || []).forEach(function (x) { if (x) add(x.wid); });
    } catch (eC) { }
    try {
      if (G.rel) Object.keys(G.rel).forEach(function (id) {
        var b = G.rel[id]; if (!b) return;
        if (Math.abs(fin(b.like, 0)) >= 30 || fin(b.interact, 0) > 0 || fin(b.favor, 0) !== 0 || fin(b.trust, 0) >= 55) add(id);
      });
    } catch (eR) { }
    try { if (HX.worldArc && HX.worldArc._watch) (HX.worldArc._watch(G) || []).forEach(add); } catch (eW) { }
    try {
      if (G.juris) ["prov", "city", "county", "town"].forEach(function (t) {
        var b = G.juris[t]; if (!b || !b.list) return;
        b.list.forEach(function (e) { if (e && e.chiefId && e.chiefId !== "pc") add(e.chiefId); });
      });
    } catch (eJ) { }
    return prot;
  }
  function coldSnapshot(p) {
    return {
      id: p.id, name: p.name, gender: p.gender, age: p.age, tier: p.tier, level: p.level,
      title: p.title, place: p.place || "", jur: p.jur || "", home: p.home || "", edu: p.edu || "",
      trait: p.trait, persona: p.persona, probity: p.probity, risk: p.risk, health: p.health,
      bg: p.bg || "", goal: p.goal || "", status: p.status || "active", alive: p.alive !== false,
      close: false, closeTag: p.closeTag || "", faction: p.faction || "",
      deadYear: p.deadYear || 0, seatKey: p.seatKey || "", seatTerm: p.seatTerm || 0, seatTier: p.seatTier || "",
      bio: String(p.bio || "").slice(0, 120), note: String(p.note || "").slice(0, 80),
      terms: (p.terms || []).slice(-4), coldAt: absY(), pinned: p.pinned ? 1 : 0
    };
  }
  function degradeCold(G) {
    G = G || G_(); if (!G || !G.world) return 0;
    ensure(G);
    var npcs = G.world.npcs, cap = fin(G.world.npcCap, DEFAULT_CAP);
    if (npcs.length <= cap) return 0;
    var prot = protectSet(G), cold = G.world.coldArchive;
    var cand = [];
    npcs.forEach(function (p) {
      if (!p || !p.id) return;
      if (p.close || p.fixed || p.villain || p.rhp || p.pinned || prot[p.id]) return;
      if (p.tier === "state" || p.tier === "nation" || p.tier === "prov") return;
      cand.push(p);
    });
    cand.sort(function (a, b) {
      var ta = fin(a.touchYear, 0), tb = fin(b.touchYear, 0);
      if (ta !== tb) return ta - tb;
      var ha = h32("cold|" + a.id + "|" + G.year), hb = h32("cold|" + b.id + "|" + G.year);
      if (ha !== hb) return ha - hb;
      return a.id < b.id ? -1 : 1;
    });
    var need = npcs.length - cap;
    var moved = Object.create(null), cnt = 0;
    for (var i = 0; i < cand.length && cnt < need; i++) {
      var p = cand[i];
      if (!p || moved[p.id]) continue;
      if (p.seatKey) {
        var row = G.civicSeats.map[p.seatKey];
        if (row) { row.holderRef = p.id; row.holderName = p.name; row.vacant = false; row.upd = absY(); }
      }
      cold[p.id] = coldSnapshot(p);
      moved[p.id] = 1; cnt++;
    }
    if (cnt > 0) {
      G.world.npcs = npcs.filter(function (p) { return p && !moved[p.id]; });
      /* 不删 G.rel / bonds / bondLog：引用保留，findNpc 透明回查冷归档 */
      var ck = Object.keys(cold);
      if (ck.length > COLD_MAX) {
        ck.sort(function (a, b) { return fin(cold[a].coldAt, 0) - fin(cold[b].coldAt, 0) || (a < b ? -1 : 1); });
        for (var j = 0; ck.length - j > COLD_KEEP; j++) {
          if (cold[ck[j]] && cold[ck[j]].pinned) continue;
          delete cold[ck[j]];
        }
      }
    }
    return cnt;
  }

  /* 再访问还原：把冷归档快照搬回活跃池（并受上限约束） */
  function revive(G, id) {
    G = G || G_(); if (!G || !id) return null;
    ensure(G);
    var cold = G.world.coldArchive;
    var s = cold && cold[id];
    if (!s) return null;
    var npcs = G.world.npcs;
    for (var i = 0; i < npcs.length; i++) if (npcs[i] && npcs[i].id === id) return npcs[i];
    delete cold[id];
    var p = s;
    p.coldAt = 0;
    if (!p.mem) p.mem = [];
    if (!p.lifeEv) p.lifeEv = [];
    if (!p.terms) p.terms = [];
    if (p.status === "active") { p.alive = true; }
    p.touchYear = absY();
    npcs.push(p);
    if (npcs.length > fin(G.world.npcCap, DEFAULT_CAP)) degradeCold(G);
    return p;
  }

  /* ---------- 基层聚合账：每年只算一次 O(1)，绝不逐乡镇/村遍历 ---------- */
  function civicAggTick(G) {
    G = G || G_(); if (!G) return null;
    var L = ensure(G); if (!L) return null;
    var W = W_();
    var counts = (W && W.counts) ? W.counts : { prov: 32, city: 277, county: 2244, town: 29226, village: 365508 };
    var y = absY();
    var tiers = {};
    ["town", "village"].forEach(function (t) {
      var n = fin(counts[t], 0);
      var fill = 0.86 + ((h32("fill|" + G.seed + "|" + y + "|" + t) % 1000) / 1000) * 0.10;
      var prob = 0.52 + ((h32("prob|" + G.seed + "|" + y + "|" + t) % 1000) / 1000) * 0.10;
      var abil = 0.44 + ((h32("abil|" + G.seed + "|" + y + "|" + t) % 1000) / 1000) * 0.12;
      var risk = 28 + ((h32("risk|" + G.seed + "|" + y + "|" + t) % 1000) / 1000) * 14;
      tiers[t] = {
        seats: n, filled: Math.round(n * fill), vacancy: Math.round(n * (1 - fill)),
        avgProbity: Math.round(prob * 1000) / 1000, avgAbility: Math.round(abil * 1000) / 1000, riskIdx: Math.round(risk * 10) / 10
      };
    });
    L.agg = { y: y, tiers: tiers };
    return L.agg;
  }
  function aggregateFor(G, tier) {
    G = G || G_(); var L = ensure(G); if (!L) return null;
    if (!L.agg || !L.agg.tiers || L.agg.y !== absY()) civicAggTick(G);
    return (L.agg && L.agg.tiers && L.agg.tiers[tier]) || null;
  }

  function yearTick(G) {
    G = G || G_(); if (!G) return;
    ensure(G);
    civicAggTick(G);
    degradeCold(G);
    trimLedger(G);
  }

  /* 自检：五级席位确定性（同地同任期同人 / 异地不同人）与上限/存档结构 */
  function selfTest() {
    var flags = [];
    try {
      var G = G_();
      if (!G) return ["G 未就绪"];
      var L = ensure(G);
      if (!L || !L.map) flags.push("civicSeats 账本未建立");
      if (fin(G.world.npcCap, 0) < 100) flags.push("npcCap 未设置");
      var a1 = ensureSeatNpc(G, "town", "P06C01K01T01", "镇长", 2027);
      var a2 = ensureSeatNpc(G, "town", "P06C01K01T01", "镇长", 2027);
      var b1 = ensureSeatNpc(G, "town", "P06C01K01T02", "镇长", 2027);
      if (!a1 || !a2 || a1.id !== a2.id) flags.push("同地同任期未生成同一人");
      if (a1 && b1 && a1.id === b1.id) flags.push("异地同任期生成了同一人");
      if (a1 && b1 && a1.name === b1.name) flags.push("异地同任期重名");
      var ag = aggregateFor(G, "town");
      if (!ag || !(ag.seats > 0)) flags.push("基层聚合账缺失");
    } catch (e) { flags.push("异常: " + (e && e.message)); }
    return flags;
  }

  HX.seats = {
    v: V, DEFAULT_CAP: DEFAULT_CAP, ensure: ensure, setCap: setCap, seatKeyOf: seatKeyOf, regionCodeOf: regionCodeOf,
    termStartOf: termStartOf, aggFor: aggFor, seatRow: seatRow, ensureSeatNpc: ensureSeatNpc, materializeNpc: materializeNpc,
    rosterNpc: rosterNpc, admit: admit, degradeCold: degradeCold, revive: revive, protectSet: protectSet,
    coldSnapshot: coldSnapshot, civicAggTick: civicAggTick, aggregateFor: aggregateFor, yearTick: yearTick,
    trimLedger: trimLedger, selfTest: selfTest
  };
  root.ensureSeatNpc = function (regionId, seatId, year) { return ensureSeatNpc(regionId, seatId, year); };
  root.materializeNpc = function (regionId, seatId, year) { return ensureSeatNpc(regionId, seatId, year); };
})(typeof window !== "undefined" ? window : this);
