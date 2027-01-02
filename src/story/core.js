/* V9 叙事内核：G.story 状态、人物长期记忆、生涯纪事、承诺/遗憾/忏悔、动态事件引擎与包装层。
   所有状态均为可 JSON 往返的纯数据；代码字段只存在于内存注册表 HX.story.packs。 */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  if (HX.story && HX.story._core) return;

  var PLACE = [
    ["曹逸凡", "陈世斌"], ["曹征圣", "刘芮州"], ["张正宇", "周均谕"], ["陈嘉豪", "李昊轩"]
  ];
  var THEME = {
    office: { seal: "案", label: "机关" }, meeting: { seal: "议", label: "会议" },
    field: { seal: "察", label: "基层" }, village: { seal: "乡", label: "乡野" },
    factory: { seal: "厂", label: "企业" }, disaster: { seal: "急", label: "险情" },
    home: { seal: "家", label: "家事" }, night: { seal: "夜", label: "深夜" },
    funeral: { seal: "悼", label: "送别" }, reunion: { seal: "逢", label: "重逢" },
    memory: { seal: "忆", label: "旧事" }, policy: { seal: "策", label: "政务" },
    town: { seal: "城", label: "城建" }, street: { seal: "街", label: "街巷" }
  };

  var BANNED = ["您的决策意义重大", "产生深远影响", "国家进入新阶段", "取得积极成效",
    "您成功完成", "关系有所改善", "获得支持", "意义深远", "影响深远", "高度重视、狠抓落实"];

  function clamp(v, a, b) { v = +v || 0; return v < a ? a : (v > b ? b : v); }
  function ym() { return (G.year || 1) * 12 + (G.month || 1); }
  function absY() { return (typeof absYear === "function") ? absYear() : ((G && G.startYear || 2000) + (G.year || 1) - 1); }
  function rnd(seedStr) {
    var h = 2166136261;
    for (var i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function emptyState() {
    return {
      v: 1, mem: {}, chron: [], ledger: [], promises: [], regrets: [], conf: [],
      arcs: {}, local: {}, seen: {}, cool: {}, retired: [], pendingLife: [],
      schedule: [], policyEval: {}, obits: [], wishes: [], lastFire: "", seq: 0
    };
  }
  function ensure(g) {
    g = g || G; if (!g) return null;
    if (!g.story || typeof g.story !== "object") g.story = emptyState();
    var s = g.story, d = emptyState();
    for (var k in d) if (s[k] === undefined) s[k] = d[k];
    if (!s.mem || typeof s.mem !== "object" || Array.isArray(s.mem)) s.mem = {};
    ["chron", "ledger", "promises", "regrets", "conf", "retired", "pendingLife", "schedule", "obits", "wishes"].forEach(function (k) {
      if (!Array.isArray(s[k])) s[k] = [];
    });
    if (!s.arcs || typeof s.arcs !== "object") s.arcs = {};
    if (!s.local || typeof s.local !== "object") s.local = {};
    if (!s.seen || typeof s.seen !== "object") s.seen = {};
    if (!s.cool || typeof s.cool !== "object") s.cool = {};
    if (!s.policyEval || typeof s.policyEval !== "object") s.policyEval = {};
    return s;
  }

  /* ---------- 纪事与记忆 ---------- */
  function pushChron(kind, cat, title, text, opt) {
    var s = ensure(); opt = opt || {};
    var e = { y: absY(), m: G.month || 1, kind: kind, cat: cat || "政事", title: title || "", text: String(text || "").slice(0, 420), ch: opt.ch || 0, tags: opt.tags || [] };
    if (opt.who) e.who = opt.who;
    s.chron.push(e);
    if (s.chron.length > 320) s.chron = s.chron.slice(s.chron.length - 320);
    return e;
  }
  function addMem(npcOrId, kind, text, weight) {
    var s = ensure(); if (!G) return null;
    var id = typeof npcOrId === "string" ? npcOrId : (npcOrId && npcOrId.id);
    if (!id) return null;
    var arr = s.mem[id] || (s.mem[id] = []);
    arr.unshift({ k: kind || "经历", t: String(text || "").slice(0, 180), y: absY(), m: G.month || 1, w: weight || 1 });
    if (arr.length > 12) s.mem[id] = arr.slice(0, 12);
    var keys = Object.keys(s.mem);
    if (keys.length > 260) {
      keys.sort(function (a, b) { return (s.mem[a][0] ? s.mem[a][0].y : 0) - (s.mem[b][0] ? s.mem[b][0].y : 0); });
      for (var i = 0; i < keys.length - 220; i++) delete s.mem[keys[i]];
    }
    var n = (typeof findNpc === "function") ? findNpc(id) : null;
    if (n && typeof remember === "function") { try { remember(n, (n.name || "") + "：" + text.slice(0, 80), "v9"); } catch (e) {} }
    return arr;
  }
  /* 只进故事层记忆，不动人物档案那 14 格 —— 旁人之间的恩怨不该把"你做过的事"挤出去 */
  function addMemQuiet(npcOrId, kind, text, weight) {
    var s = ensure(); if (!G) return null;
    var id = typeof npcOrId === "string" ? npcOrId : (npcOrId && npcOrId.id);
    if (!id) return null;
    var arr = s.mem[id] || (s.mem[id] = []);
    arr.unshift({ k: kind || "经历", t: String(text || "").slice(0, 180), y: absY(), m: G.month || 1, w: weight || 1 });
    if (arr.length > 12) s.mem[id] = arr.slice(0, 12);
    var keys = Object.keys(s.mem);
    if (keys.length > 260) {
      keys.sort(function (a, b) { return (s.mem[a][0] ? s.mem[a][0].y : 0) - (s.mem[b][0] ? s.mem[b][0].y : 0); });
      for (var i = 0; i < keys.length - 220; i++) delete s.mem[keys[i]];
    }
    return arr;
  }
  function ledger(type, title, text, opt) {
    opt = opt || {};
    var s = ensure();
    var e = { id: "lg" + (++s.seq), type: type, title: title || "", text: String(text || "").slice(0, 360), y: absY(), m: G.month || 1, tags: opt.tags || [], status: opt.status || "open" };
    if (opt.who) e.who = opt.who;
    if (opt.flag) e.flag = opt.flag;
    s.ledger.push(e);
    if (s.ledger.length > 200) s.ledger = s.ledger.slice(s.ledger.length - 200);
    return e;
  }
  function addPromise(who, text, years, opt) {
    var s = ensure(); opt = opt || {};
    var p = { id: "pm" + (++s.seq), who: who || "", text: String(text || "").slice(0, 180), y: absY(), m: G.month || 1, dueY: absY() + (years || 3), done: false, note: opt.note || "", tag: opt.tag || "" };
    s.promises.push(p);
    if (s.promises.length > 60) s.promises = s.promises.slice(s.promises.length - 60);
    return p;
  }
  function addRegret(text, weight, tag) {
    var s = ensure();
    var r = { id: "rg" + (++s.seq), text: String(text || "").slice(0, 200), y: absY(), m: G.month || 1, w: clamp(weight || 1, 1, 5), tag: tag || "", resolved: false };
    s.regrets.push(r);
    if (s.regrets.length > 40) s.regrets = s.regrets.slice(s.regrets.length - 40);
    return r;
  }

  /* ---------- 注册表与动态引擎 ---------- */
  var packs = [], packById = {};
  function def(p) {
    if (!p || !p.id || !p.title || !p.text || !p.choices || !p.choices.length) return false;
    if (packById[p.id]) return false;
    p.cat = p.cat || "日常政务"; p.theme = THEME[p.theme] ? p.theme : "office";
    p.weight = p.weight || 1; p.cooldown = p.cooldown == null ? 18 : p.cooldown;
    p.priority = p.priority || 0;
    packs.push(p); packById[p.id] = p; return true;
  }
  function ctx() {
    var g = G, st = ensure();
    var npcs = (g.world && g.world.npcs) || [];
    var active = npcs.filter(function (p) { return p && p.alive !== false && p.status === "active"; });
    var closeMap = [];
    function pushC(ref, role) {
      if (!ref) return;
      var n = (typeof findNpc === "function") ? findNpc(ref.wid || ref) : null;
      if (n && n.alive !== false) closeMap.push({ n: n, role: role || ref.role || "身边人" });
    }
    if (g.npc) {
      pushC(g.npc.boss, "老领导"); pushC(g.npc.disc, "主官");
      (g.npc.rival ? [g.npc.rival] : []).forEach(function (x) { pushC(x, "对手"); });
      (g.npc.peers || []).forEach(function (x) { pushC(x, "同僚"); });
      (g.npc.staff || []).forEach(function (x) { pushC(x, "身边人"); });
    }
    var fam = g.fam || null;
    return {
      G: g, st: st, npcs: npcs, active: active, close: closeMap, fam: fam,
      absY: absY, ym: ym, seed: (g.seed || 1) + ":" + absY() + ":" + (g.month || 1),
      spouse: fam && fam.spouse ? fam.spouse : null,
      kids: fam && fam.kids ? fam.kids : [],
      parents: fam && fam.parents ? fam.parents : [],
      activeCount: active.length, rank: g.rank || 0, age: g.age || 30,
      tier: (typeof rankTier === "function") ? rankTier() : ""
    };
  }
  function globalTokens() {
    var g = G, fam = g.fam || {};
    var sp = fam.spouse && fam.spouse.alive !== false ? fam.spouse : null;
    var kid = (fam.kids || [])[0] || null;
    var place = "";
    try { var j = (typeof myJurisdiction === "function") ? myJurisdiction() : null; place = j ? (j.n || j.name || "") : ""; } catch (e) {}
    return {
      YEAR: String(absY()), AGE: String(g.age || ""), T: String(g.month || 1),
      SPOUSE: sp ? sp.name : "爱人", CHILD: kid ? kid.name : "孩子",
      PLACE: place || "本地", HOME: (fam.home || g.home || place || "老家"),
      COUNT: String((g.world && g.world.npcs || []).filter(function (p) { return p.alive !== false; }).length)
    };
  }
  function tmpl(str, tok) {
    return String(str == null ? "" : str).replace(/\{([A-Z_]+)\}/g, function (m, k) {
      return tok[k] !== undefined && tok[k] !== null ? String(tok[k]) : m;
    });
  }
  function subMeta(x, tok) {
    if (typeof x === "string") return x.replace(/{([A-Z_]+)}/g, function (m, k) { return tok[k] !== undefined && tok[k] !== null ? String(tok[k]) : m; });
    if (Array.isArray(x)) return x.map(function (v) { return subMeta(v, tok); });
    if (x && typeof x === "object") { var o = {}; for (var k in x) o[k] = subMeta(x[k], tok); return o; }
    return x;
  }
  function toPlainV9(v, c, bind, tok) {
    if (!v) return {};
    if (typeof v === "function") { try { v = v(c, bind) || {}; } catch (e) { v = {}; } }
    try { return subMeta(JSON.parse(JSON.stringify(v)), tok || {}); } catch (e) { return {}; }
  }
  function fire(p, c, bind, opt) {
    opt = opt || {};
    var s = ensure(), tok = {};
    var gt = globalTokens(); for (var k0 in gt) tok[k0] = gt[k0];
    if (bind) for (var k1 in bind) if (bind[k1] !== undefined && bind[k1] !== null) tok[k1] = bind[k1];
    if (opt.tokens) for (var k2 in opt.tokens) tok[k2] = opt.tokens[k2];
    var fresh = "v9_" + p.id + "_" + absY() + "_" + (G.month || 1) + "_" + (++s.seq);
    var chs = [];
    for (var i = 0; i < p.choices.length; i++) {
      var ch = p.choices[i];
      if (ch.show && !ch.show(c, tok)) continue;
      var meta = toPlainV9(ch.v9, c, tok, tok);
      chs.push({
        t: tmpl(ch.t, tok), d: tmpl(ch.d || "", tok), fx: ch.fx || {}, cls: ch.cls || "",
        _v9: meta
      });
    }
    if (!chs.length) return null;
    var ev = {
      id: fresh, v9: true, kicker: tmpl(p.kicker || p.cat, tok), title: tmpl(p.title, tok),
      text: tmpl(p.text, tok),
      choices: chs,
      _v9: {
        pid: p.id, cat: p.cat, theme: p.theme, npcId: (opt.npcId || bind && bind.NPC_ID) || "",
        tokens: { NAME: tok.NAME || "", TITLE: tok.TITLE || "", ROLE: tok.ROLE || "", PLACE: tok.PLACE || "" },
        arc: opt.arc || "", meta: toPlainV9(opt.meta, c, tok, tok)
      }
    };
    var seen = s.seen[p.id] || (s.seen[p.id] = { n: 0, y: "", m: "" });
    seen.n++; seen.y = absY(); seen.m = G.month || 1;
    var prevY = s.lastFire;
    s.cool[p.id] = ym() + (p.cooldown || 0);
    s.lastFire = (G.year || 1) + "-" + (G.month || 1);
    try {
      if (typeof queueEvent === "function") queueEvent(ev); else G.queue.push({ event: ev });
    } catch (e) { G.queue.push({ event: ev }); }
    return ev;
  }

  function pickNpc(c, roleHint) {
    var pool = c.active || [];
    if (!pool.length) return null;
    if (roleHint === "boss" && c.close.length) { var b = c.close.filter(function (x) { return x.role === "老领导"; })[0]; if (b) return b.n; }
    var r = rnd(c.seed + roleHint);
    return pool[Math.floor(r() * pool.length) % pool.length];
  }
  function buildBind(p, c) {
    var b = {};
    var need = !!p.npc;
    if (p.npc) {
      var who = p.npc === true ? pickNpc(c, "any") : pickNpc(c, p.npc);
      if (!who) return null;
      b.NPC_ID = who.id; b.NAME = who.name; b.TITLE = who.title || "干部";
      b.ROLE = p.role || "干部"; b.NPC_AGE = who.age || 40;
    }
    return b;
  }

  function pendingLifeFire(c) {
    var s = c.st;
    while (s.pendingLife.length) {
      var it = s.pendingLife.shift();
      /* 婚姻事件库（V15 M5）落下的条目自己带 pid：同一类人生事要按实况落到
         婚礼 / 再婚 / 联姻不同的包上，不能只按 kind 一一对应。 */
      var pid = (it.pid && packById[it.pid]) ? it.pid : (it.kind === "death" ? "v9-funeral" : ((it.kind === "famdeath" || it.kind === "familyDeath") ? "v9-famdeath" : (it.kind === "retire" ? "v9-retire" : (it.kind === "spousesick" ? "v9-spousesick" : ""))));
      var p = pid && packById[pid];
      if (!p) continue;
      if (p.when && !p.when(c, it)) continue;
      var bind = p.bind ? p.bind(c, it) : {};
      if (bind === null) continue;
      return fire(p, c, bind, { npcId: it.npcId || "", meta: { life: it }, tokens: bind });
    }
    return null;
  }
  function scheduledFire(c) {
    var s = c.st, now = ym();
    for (var i = 0; i < s.schedule.length; i++) {
      var it = s.schedule[i];
      if (it.ym > now) continue;
      s.schedule.splice(i, 1); i--;
      if (it.pid === "promise") { continue; }
      var p = packById[it.pid];
      if (!p) continue;
      if (it.once && s.seen[it.pid]) continue;
      if (p.when && !p.when(c, it.meta || {})) continue;
      var bind = p.bind ? p.bind(c, it.meta || {}) : (it.meta || {});
      if (bind === null) continue;
      var ev = fire(p, c, bind, { npcId: (it.meta && it.meta.npcId) || bind.NPC_ID || "", arc: it.arc || "", meta: it.meta || {} });
      if (ev) return ev;
    }
    return null;
  }
  function readyPack(c) {
    var s = c.st, now = ym(), cands = [];
    for (var i = 0; i < packs.length; i++) {
      var p = packs[i];
      if (p.kind === "life" || p.kind === "follow" || p.scheduledOnly) continue;
      var seen = s.seen[p.id];
      if (seen && p.once) continue;
      if (s.cool[p.id] && s.cool[p.id] > now) continue;
      /* 职级门槛：高层会议/分管决策类事件用 minRank/maxRank 声明适用职级，避免一级科员抽到常委会这类越位场景 */
      var _rk = (typeof c.rank === "number") ? c.rank : 0;
      if (p.minRank != null && _rk < p.minRank) continue;
      if (p.maxRank != null && _rk > p.maxRank) continue;
      if (p.arc) {
        var a = s.arcs[p.arc] || {};
        if (p.step != null && (a.step || 0) >= p.step) continue;
      }
      if (p.when) {
        var ok = false;
        try { ok = p.when(c); } catch (e) { ok = false; }
        if (!ok) continue;
      }
      if (p.npc && !pickNpc(c, p.npc === true ? "any" : p.npc)) continue;
      var w = (typeof p.weight === "function") ? p.weight(c) : p.weight;
      if (!w || w <= 0) continue;
      cands.push({ p: p, w: w });
    }
    if (!cands.length) return null;
    var total = 0; cands.forEach(function (x) { total += x.w; });
    var r = rnd(c.seed + "pick")() * total, acc = 0, chosen = cands[0].p;
    for (var j = 0; j < cands.length; j++) { acc += cands[j].w; if (r <= acc) { chosen = cands[j].p; break; } }
    /* 带自定义 bind 的包（如六条跨年代线）在 readyPack 这条路上也要走 bind，
       否则占位符 {NAME}/{NPC_AGE} 不会替换，弹窗里就是生字面量。 */
    var bind = chosen.bind ? chosen.bind(c) : buildBind(chosen, c);
    if (bind === null) return null;
    return fire(chosen, c, bind, { npcId: bind.NPC_ID || "" });
  }
  function tick(mode) {
    if (!G || G.ended) return false;
    var s = ensure(), key = (G.year || 1) + "-" + (G.month || 1);
    if (s._tick === key || s.lastFire === key) return false;
    if (G.flow) return false;
    var qq = (G.queue && G.queue.length) || 0;
    if (qq >= 5) return false;
    s._tick = key;
    var c = ctx();
    var ev = pendingLifeFire(c) || scheduledFire(c) || readyPack(c);
    if (ev) { save(); render(); return true; }
    return false;
  }

  /* ---------- 选择后果落地 ---------- */
  function applyRel(npcId, rel) {
    if (!npcId || !rel || typeof G.rel !== "object") return;
    var r = G.rel[npcId] || (G.rel[npcId] = { like: 0, fear: 0, trust: 30, favor: 0, known: 1, cSeen: [], cSaid: 0 });
    ["like", "trust", "fear", "favor"].forEach(function (k) {
      if (rel[k]) r[k] = clamp((r[k] || 0) + rel[k], k === "trust" ? 0 : -100, 100);
    });
  }
  function applyChoiceMeta(ev, c) {
    var s = ensure(), m = c._v9 || {}, v = ev._v9 || {}, npcId = m.npcId || v.npcId || "";
    var npc = npcId && typeof findNpc === "function" ? findNpc(npcId) : null;
    if (m.chron) {
      var ch = m.chron;
      pushChron(ch.kind || "抉择", ch.cat || v.cat, ch.title || ev.title, ch.text || c.t, { ch: ch.ch, tags: ch.tags, who: ch.who || npcId });
    } else {
      pushChron("抉择", v.cat, ev.title, c.t, { tags: m.tags || [] });
    }
    if (m.mem && npcId) addMem(npcId, m.mem.k || "共同经历", m.mem.t || c.t, m.mem.w || 1);
    if (m.npcMem) {
      var tid = m.npcMem.npcId || npcId;
      if (tid) addMem(tid, m.npcMem.k || "记得", m.npcMem.t || c.t, m.npcMem.w || 1);
    }
    if (m.rel) applyRel(npcId, m.rel);
    if (m.ledger) {
      var L = m.ledger;
      ledger(L.type || "decision", L.title || ev.title, L.text || c.t, { tags: L.tags, who: npcId, status: L.status, flag: L.flag });
    }
    if (m.promise) addPromise(m.promise.who || (npc ? npc.name : ""), m.promise.text || c.t, m.promise.years || 3, { note: m.promise.note, tag: m.promise.tag });
    if (m.regret) addRegret(m.regret.text || c.t, m.regret.w || 2, m.regret.tag || v.cat);
    if (m.conf) {
      s.conf.push({ id: m.conf.id || v.pid, scene: v.pid, choice: m.conf.choice || c.t, text: String(m.conf.text || c.t || "").slice(0, 120), y: absY(), m: G.month || 1, stage: m.conf.stage || "chosen", resolved: !!m.conf.resolved, tag: m.conf.tag || "" });
      if (s.conf.length > 60) s.conf = s.conf.slice(s.conf.length - 60);
      ledger("confession", ev.title, m.conf.text || c.t, { tags: ["忏悔"].concat(m.conf.tags || []), status: m.conf.resolved ? "resolved" : "open" });
    }
    if (m.arc) {
      var id = m.arc.id || v.arc || v.pid;
      var st = m.arc.step != null ? m.arc.step : ((s.arcs[id] && s.arcs[id].step) || 0) + 1;
      var prev = s.arcs[id] || {};
      s.arcs[id] = { step: st, y: absY(), m: G.month || 1, choice: m.arc.tag || c.t, flags: Object.assign({}, prev.flags || {}, m.arc.flags || {}) };
    }
    if (m.schedule) {
      (Array.isArray(m.schedule) ? m.schedule : [m.schedule]).forEach(function (x) {
        if (!x || !x.pid) return;
        var after = x.after == null ? 2 : x.after;
        s.schedule.push({ pid: x.pid, ym: ym() + after, meta: x.meta || {}, arc: x.arc || "", once: x.once !== false });
      });
      if (s.schedule.length > 30) s.schedule = s.schedule.slice(s.schedule.length - 30);
    }
    if (m.local) {
      var key = m.local.key || (m.local.keyBy === "home" ? "home" : "here");
      var ent = s.local[key] || (s.local[key] = { mem: [] });
      ent.mem.push({ y: absY(), m: G.month || 1, t: String(m.local.t || c.t).slice(0, 160) });
      if (ent.mem.length > 24) ent.mem = ent.mem.slice(ent.mem.length - 24);
    }
    if (m.wish) {
      s.wishes.push({ npcId: npcId, text: String(m.wish.text || "").slice(0, 120), done: !!m.wish.done, y: absY() });
      if (s.wishes.length > 30) s.wishes = s.wishes.slice(s.wishes.length - 30);
    }
    if (m.flag) {
      s.arcs["flag_" + m.flag] = { step: 1, y: absY(), m: G.month || 1, flags: {} };
    }
    if (m.promiseDone) {
      for (var i = 0; i < s.promises.length; i++) {
        if (!s.promises[i].done && (m.promiseDone === true || s.promises[i].tag === m.promiseDone || s.promises[i].text.indexOf(m.promiseDone) >= 0)) {
          s.promises[i].done = true; s.promises[i].doneY = absY(); break;
        }
      }
    }
    if (m.regretDone !== undefined) {
      for (var j = s.regrets.length - 1; j >= 0; j--) {
        if (!s.regrets[j].resolved && (m.regretDone === true || s.regrets[j].tag === m.regretDone)) { s.regrets[j].resolved = true; break; }
      }
    }
    if (m.bond && G.fam) G.fam.bond = clamp((G.fam.bond || 50) + m.bond, 5, 100);
    if (m.famBond && G.fam) G.fam.bond = clamp((G.fam.bond || 50) + m.famBond, 5, 100);
  }

  /* ---------- 生命周期钩子 ---------- */
  function onLife(kind, p, extra) {
    var s = ensure(); if (!p) return;
    s.pendingLife.push({ kind: kind, npcId: p.id, name: p.name, title: p.title || "", age: p.age || 0, y: absY(), m: G.month || 1, extra: extra || null });
    if (s.pendingLife.length > 8) s.pendingLife = s.pendingLife.slice(s.pendingLife.length - 8);
  }
  function wrapGlobal(name, after) {
    var orig = root[name];
    if (typeof orig !== "function" || orig._v9wrapped) return false;
    var w = function () {
      var args = arguments, res;
      try { res = orig.apply(this, args); } catch (e) { throw e; }
      try { after(res, args); } catch (e) {}
      return res;
    };
    w._v9wrapped = true; w._v9orig = orig;
    root[name] = w;
    return true;
  }
  function install() {
    /* 月初与年末推进 */
    wrapGlobal("startOfMonth", function () { ensure(); try { tick("month"); } catch (e) {} });
    wrapGlobal("yearEnd", function () { ensure(); try { yearTick(); } catch (e) {} });
    wrapGlobal("continueGame", function () { ensure(); });
    wrapGlobal("startGame", function () { ensure(); });
    /* 死亡/退休 */
    wrapGlobal("npcDie", function (res, args) { ensure(); onLife("death", args[0]); });
    wrapGlobal("npcRetire", function (res, args) { ensure(); onLife("retire", args[0]); });
    /* 家庭年度：捕捉父母离世与配偶患病 */
    (function () {
      var origFam = root.famTickYear;
      if (typeof origFam !== "function" || origFam._v9fam) return;
      var wf = function () {
        ensure();
        var fam = G && G.fam, before = {};
        if (fam && fam.parents) fam.parents.forEach(function (p, i) { before["p" + i] = !!p.alive; });
        var res = origFam.apply(this, arguments);
        try {
          var s = G.story;
          if (fam && fam.parents) fam.parents.forEach(function (p, i) {
            if (before["p" + i] && !p.alive) {
              s.pendingLife.push({ kind: "famdeath", npcId: "", name: p.name || p.rel || "亲人", rel: p.rel || "亲人", age: p.age || 80, y: absY(), m: G.month || 1 });
            }
          });
          var sp = fam && fam.spouse;
          if (sp && sp.sick && !s.arcs.flag_spouse_sick) {
            s.arcs.flag_spouse_sick = { step: 1, y: absY(), m: G.month || 1, flags: {} };
            s.pendingLife.push({ kind: "spousesick", npcId: "", name: sp.name, y: absY(), m: G.month || 1 });
          }
        } catch (e) {}
        return res;
      };
      wf._v9fam = true; wf._v9orig = origFam;
      root.famTickYear = wf;
    })();
    /* 选择包装 */
    wrapGlobal("choose", function () {}, null);
    var origChoose = root.choose && root.choose._v9orig ? root.choose._v9orig : null;
    if (origChoose) {
      var wch = function (ci) {
        var head = (G && G.queue && G.queue[0]) || null;
        if (!head || !head.event || !head.event.v9 || head._done) return origChoose.apply(this, arguments);
        var ev = head.event, c = ev.choices[ci]; if (!c) return origChoose.apply(this, arguments);
        try {
          if (typeof choiceGates === "function" && choiceGates(ev)[ci]) return origChoose.apply(this, arguments);
          if (c.intelOnly && !head.intel) return origChoose.apply(this, arguments);
          if (!head._v9applied) { head._v9applied = 1; applyChoiceMeta(ev, c); }
        } catch (e) {}
        return origChoose.apply(this, arguments);
      };
      root.choose = wch;
    }
    /* 事件弹窗文学化包装 */
    var origEv = root.eventHtml && root.eventHtml._v9orig ? root.eventHtml._v9orig : root.eventHtml;
    if (typeof origEv === "function" && !origEv._v9eh) {
      var weh = function (head) {
        var h = origEv.apply(this, arguments);
        try {
          var ev = head && head.event;
          if (ev && ev.v9) h = decorateEventHtml(h, ev);
          else if (ev) h = bookEventHtml(h, ev);
        } catch (e) {}
        return h;
      };
      weh._v9eh = true; weh._v9orig = origEv;
      root.eventHtml = weh;
    }
    /* 人物档案追写叙事档案 */
    var origPM = root.personMenuHtml && root.personMenuHtml._v9orig ? root.personMenuHtml._v9orig : root.personMenuHtml;
    if (typeof origPM === "function" && !origPM._v9pm) {
      var wpm = function () {
        var h = origPM.apply(this, arguments);
        try { h = injectPersonStory(h); } catch (e) {}
        return h;
      };
      wpm._v9pm = true; wpm._v9orig = origPM;
      root.personMenuHtml = wpm;
    }
    /* 结局追写文学评价（由 memoir 模块实现 injectEnding，若存在） */
    var origEnd = root.endingHtml && root.endingHtml._v9orig ? root.endingHtml._v9orig : root.endingHtml;
    if (typeof origEnd === "function" && !origEnd._v9end) {
      var wend = function () {
        var h = origEnd.apply(this, arguments);
        try { if (HX.story && typeof HX.story.injectEnding === "function") h = HX.story.injectEnding(h); } catch (e) {}
        return h;
      };
      wend._v9end = true; wend._v9orig = origEnd;
      root.endingHtml = wend;
    }
  }

  function decorateEventHtml(h, ev) {
    var v = ev._v9 || {}, th = THEME[v.theme] || THEME.office;
    var npc = v.npcId && typeof findNpc === "function" ? findNpc(v.npcId) : null;
    var por = "";
    if (npc && typeof npcPortraitHtml === "function") {
      try { por = '<div class="v9-ev-por">' + npcPortraitHtml(npc, { w: 68, label: false }) + '<span>' + esc(npc.name || "") + '</span></div>'; } catch (e) {}
    }
    var head = '<div class="v9-ev-head"><span class="v9-seal">' + esc(th.seal) + '</span>'
      + '<div class="v9-ev-meta"><b>' + esc(th.label) + '</b><span>' + esc(v.cat || "") + '</span></div>' + por + '</div>';
    var banner = "";
    if (npc && (v.theme === "funeral" || v.theme === "reunion") && typeof npcPortraitHtml === "function") {
      try {
        var lf = (HX.npcLife && HX.npcLife.ensure) ? HX.npcLife.ensure(npc) : null;
        var dyr = (HX.npcLife && HX.npcLife.deadYear) ? HX.npcLife.deadYear(npc) : 0;
        var by = lf && lf.b ? (lf.b + "—" + (dyr || absY())) : "";
        if (!dyr && npc.alive !== false) by = lf && lf.b ? (lf.b + " 年生") : "";
        var sum = (HX.npcLife && HX.npcLife.summary) ? HX.npcLife.summary(npc) : "";
        var big = '<div class="v9-sb-por">' + npcPortraitHtml(npc, { w: 112, label: false }) + '</div>';
        if (v.theme === "funeral") {
          banner = '<div class="v9-scene-banner v9-scene-funeral">' + big
            + '<div class="v9-sb-txt"><span class="v9-sb-stamp">追悼</span><b>' + esc(npc.name || "") + '</b>'
            + '<p class="v9-sb-meta">' + esc(by + (npc.age != null ? " · 享年 " + npc.age + " 岁" : "")) + '</p>'
            + '<p>' + esc(sum) + '</p><p class="v9-sb-line">白菊放在遗像旁，灵堂里很静，只有纸灰落在门口。</p></div>'
            + '<span class="v9-sb-ribbon">沉痛送别</span></div>';
        } else {
          banner = '<div class="v9-scene-banner v9-scene-reunion">' + big
            + '<div class="v9-sb-txt"><span class="v9-sb-stamp">重逢</span><b>' + esc(npc.name || "") + '</b>'
            + '<p class="v9-sb-meta">' + esc(by) + '</p>'
            + '<p>' + esc(sum) + '</p><p class="v9-sb-line">多年不见，先认出的不是脸，是说话前那一下停顿。</p></div></div>';
        }
      } catch (e) { banner = ""; }
    }
    /* 弹窗本身已经按事件配了现场图（hxa-banner）就不再叠第二张往事图，
       两张整幅大图上下压着，一屏上半截全是照片。 */
    if (!banner && h.indexOf('hxa-banner') < 0 && typeof HX !== "undefined" && HX.assets && HX.assets.storyBanner) {
      try { banner = HX.assets.storyBanner(ev); } catch (e) { banner = ""; }
    }
    /* 长事件按自然段拆成 <p>，每段首行缩进两字、两端对齐；正文在 eventHtml 里已转义，这里只按换行切段，不再解包。 */
    var prose = h.replace(/<div class="scene-text"[^>]*>([\s\S]*?)<\/div>/, function (m, inner) {
      if (inner.indexOf("<") >= 0) return m;
      var lines = inner.split(/\n/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 0; });
      if (!lines.length) return m;
      return '<div class="scene-text v9-prose">' + lines.map(function (x) { return '<p>' + x + '</p>'; }).join("") + '</div>';
    });
    var out = prose.replace('<div class="scene-text', head + banner + '<div class="scene-text');
    if (out.indexOf('class="modal"') >= 0) out = out.replace('class="modal"', 'class="modal v9-ev"');
    return out;
  }
  function bookEventHtml(h, ev) {
    /* 主事件库事件：与 V9 故事卡同一套书页排版，按换行分段；只改弹窗呈现，不动事件本身。 */
    var prose = h.replace(/<div class="scene-text"[^>]*>([\s\S]*?)<\/div>/, function (m, inner) {
      if (inner.indexOf("<") >= 0) return m;
      var lines = inner.split(/\n/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 0; });
      if (!lines.length) return m;
      return '<div class="scene-text v9-prose">' + lines.map(function (x) { return '<p>' + x + '</p>'; }).join("") + '</div>';
    });
    if (prose.indexOf('class="modal"') >= 0) prose = prose.replace('class="modal"', 'class="modal ev-book"');
    return prose;
  }
  function injectPersonStory(h) {
    if (!G || !G.personView) return h;
    var n = (typeof findNpc === "function") ? findNpc(G.personView) : null;
    if (!n) return h;
    var p = personStoryParts(n);
    var block = p.main + p.detailed + p.life + p.mem;
    if (!block) return h;
    if (h.indexOf('data-dz-slot="id"') >= 0) {
      var slots = { id: p.main + p.detailed, life: p.life, mem: p.mem };
      Object.keys(slots).forEach(function (k) {
        var marker = '<div class="dz-slot" data-dz-slot="' + k + '"></div>';
        if (h.indexOf(marker) >= 0) h = h.replace(marker, function () { return slots[k] || ""; });
      });
      return h;
    }
    if (h.indexOf('class="dz-foot"') >= 0) return h.replace('<div class="dz-foot"', block + '<div class="dz-foot"');
    return h.replace(/<\/div>\s*$/, block + '</div>');
  }
  function personStoryHtml(n) {
    var p = personStoryParts(n);
    return p.main + p.detailed + p.life + p.mem;
  }
  function personStoryParts(n) {
    var s = ensure(), mem = s.mem[n.id] || [];
    var rel = (typeof getRel === "function") ? getRel(n.id) : null;
    var terms = (n.terms || []).slice(-4).map(function (t) { var yy = t.y == null ? 1 : t.y; var ay = (typeof absYearOf === "function") ? absYearOf(yy) : (((G && G.startYear) || 2000) + yy - 1); return ay + "年 " + (t.title || ""); }).join("；");
    var health = (n.health != null) ? (n.health <= 30 ? "身子已不大撑得住" : (n.health <= 55 ? "常年带病，精神尚可" : "康健")) : "";
    var status = n.alive === false ? "已故" : (n.status === "retire" ? "已退休" : (n.status === "removed" ? "已去职" : "在职"));
    var lines = [];
    if (mem.length) {
      lines.push('<div class="v9-pm-sec"><h4>他记得的事</h4><ul>' + mem.slice(0, 8).map(function (x) {
        return '<li><em>' + esc((typeof absYearOf === "function" ? absYearOf(x.y) : x.y) + "年") + '</em><span class="v9-pm-k">' + esc(x.k) + '</span>' + esc(x.t) + '</li>';
      }).join("") + '</ul></div>');
    }
    var att = [];
    if (rel) {
      att.push("好感 " + Math.round(rel.like || 0));
      att.push("信任 " + Math.round(rel.trust || 30));
      if (rel.fear) att.push("敬畏 " + Math.round(rel.fear));
      if (rel.favor) att.push("人情 " + Math.round(rel.favor));
    }
    var html = '<div class="v9-pm-sec v9-person"><h4>人物档案</h4>'
      + '<div class="v9-pm-grid">'
      + '<div><label>籍贯</label>' + esc(n.place || n.home || "未详") + '</div>'
      + '<div><label>学历</label>' + esc(n.edu || "未详") + '</div>'
      + '<div><label>履历</label>' + esc(terms || "暂无任职记录") + '</div>'
      + '<div><label>志向</label>' + esc(n.goal || "守好手里这份差事") + '</div>'
      + '<div><label>身体</label>' + esc(health || "未详") + ' · ' + esc(status) + '</div>'
      + '<div><label>往来</label>' + esc(att.join(" · ") || "尚无深交") + '</div>'
      + '</div>'
      + (n.bg ? '<p class="v9-pm-bg">' + esc(n.bg) + '</p>' : '')
      + '</div>';
    var lifeH = "";
    try { if (HX.npcLife && HX.npcLife.dossierHtml) lifeH = HX.npcLife.dossierHtml(n); } catch (e) {}
    var detailed = "";
    try { if (HX.dossier && HX.dossier.dossierHtml) detailed = HX.dossier.dossierHtml(n); } catch (e) {}
    return { main: html, detailed: detailed, life: lifeH, mem: lines.join("") };
  }

  /* ---------- 年度：地方记忆快照 / 人物档案补全 / 时代政策评述 ---------- */
  function snapshotLocal() {
    var s = ensure(), g = G;
    var key = "home";
    var place = "";
    try { var j = (typeof myJurisdiction === "function") ? myJurisdiction() : null; place = j ? (j.n || j.name || "") : ""; } catch (e) {}
    var ent = s.local[key] || (s.local[key] = { mem: [] });
    ent.place = place || ent.place || "";
    ent.snap = {
      y: absY(), pop: g.stats ? g.stats.popularity : null,
      gdp: g.local && g.local.economy, eco: g.stats ? g.stats.achievement : null,
      livelihood: g.local && g.local.livelihood, debt: g.local && g.local.debt,
      finance: g.local && g.local.finance
    };
    var hist = ent.hist || (ent.hist = []);
    hist.push(ent.snap);
    if (hist.length > 40) ent.hist = hist.slice(hist.length - 40);
  }
  function evaluateTerms() {
    var s = ensure(), pol = G.policy;
    if (!pol || !Array.isArray(pol.terms)) return;
    pol.terms.forEach(function (t, i) {
      if (!t || !t.summary || t._v9eval) return;
      var sum = t.summary, ev = [];
      if (sum.gdpChg != null) ev.push("任内经济增速 " + (sum.gdpChg >= 0 ? "+" : "") + Number(sum.gdpChg).toFixed(1) + "%");
      if (sum.debtRatioAfter != null) ev.push("债务率落点 " + Math.round(sum.debtRatioAfter) + "%");
      if (sum.exec != null) ev.push("政策执行度 " + Math.round(sum.exec));
      if (sum.legacy) ev.push("自评：" + String(sum.legacy).slice(0, 60));
      var verdict = "接任的人翻完这一届的账，又去街上转了一圈。";
      if (sum.gdpChg > 4 && (sum.debtRatioAfter || 0) > 60) verdict = "数字涨得快，债也借得多。后任接手时先问了利息。";
      else if ((sum.gdpChg || 0) < 1 && (sum.debtRatioAfter || 0) < 35) verdict = "几年下来数字不算亮眼，街上没出大乱子。";
      else if ((sum.exec || 0) >= 70) verdict = "定下的事办成了大半，乡镇干部还能说出几件实事。";
      else if ((sum.exec || 0) < 40) verdict = "文件发了一摞，到乡镇就走样了。";
      s.policyEval[i] = { y: absY(), lines: ev, verdict: verdict,
        achievements: (sum.achievements || []).slice(0, 4), shortfalls: (sum.shortfalls || []).slice(0, 4) };
    });
  }
  function yearTick() {
    ensure();
    try { snapshotLocal(); } catch (e) {}
    try { evaluateTerms(); } catch (e) {}
    try { if (HX.polDepth && HX.polDepth.refresh) HX.polDepth.refresh(G); } catch (e) {}
    try { closeAging(); } catch (e) {}
    try { duePromises(); } catch (e) {}
    try { if (HX.npcLife && HX.npcLife.syncAll) HX.npcLife.syncAll(G); } catch (e) {}
  }
  function closeAging() {
    var g = G, s = ensure();
    var fam = g.npc; if (!fam) return;
    var ids = [];
    ["boss", "disc", "rival"].forEach(function (k) { if (fam[k] && fam[k].wid) ids.push(fam[k].wid); });
    (fam.peers || []).concat(fam.staff || []).forEach(function (x) { if (x && x.wid) ids.push(x.wid); });
    var cur = absY(), retCands = [];
    ids.forEach(function (id) {
      var n = (typeof findNpc === "function") ? findNpc(id) : null;
      if (!n || n.close !== true) return;
      if (n.alive === false) return;
      if (!n._v9age) n._v9age = 1;
      var _ayC = absYear();
      if (n._agedY !== _ayC) { n.age = (+n.age || 45) + 1; n._agedY = _ayC; }
      if (n.age >= 50 && n.health == null) n.health = 70;
      if (n.health != null && n.age >= 50) n.health = clamp(n.health - (rnd(n.id + ":health:" + cur)() < 0.3 ? 1 : 0), 0, 100);
      if (n.status === "active" && n.age >= 63) retCands.push(n);
      if (n.alive !== false && n.age >= 70 && (n.health == null ? 62 : n.health) < 55 && rnd(n.id + ":" + cur)() < 0.16) {
        if (!s.pendingLife.some(function (x) { return x.kind === "death" && x.npcId === n.id; })) {
          n.alive = false; n.status = "dead"; n.note = cur + "年去世";
          onLife("death", n, { close: true });
        }
      }
    });
    /* 身边人退休一年至多一位、且不连续两年办：避免一届任期内扎堆上演送别。 */
    if (retCands.length) {
      retCands.sort(function (a, b) { return (b.age - a.age) || String(a.id).localeCompare(String(b.id)); });
      var lastY = +s.lastCloseRetireY || 0, picked = null;
      for (var i = 0; i < retCands.length; i++) {
        var n = retCands[i];
        if (cur - lastY >= 2 && (n.age >= 66 || n.age >= 64 || rnd(n.id + ":ret:" + cur)() < 0.5)) { picked = n; break; }
      }
      if (picked && !s.pendingLife.some(function (x) { return x.kind === "retire" && x.npcId === picked.id; })) {
        picked.status = "retire"; picked.note = cur + "年退休";
        s.lastCloseRetireY = cur;
        onLife("retire", picked, { close: true });
      }
    }
  }
  function duePromises() {
    var s = ensure(), y = absY();
    s.promises.forEach(function (p) {
      if (p.done || p._noted) return;
      if (p.dueY && p.dueY <= y) {
        p._noted = 1;
        var pack = packById["v9-promise-check"];
        if (pack) s.schedule.push({ pid: "v9-promise-check", ym: ym(), meta: { promiseId: p.id }, once: true });
      }
    });
  }

  /* ---------- 自检 ---------- */
  function selfTest() {
    var s = ensure();
    var bad = 0, seen = {};
    packs.forEach(function (p) {
      if (seen[p.id]) bad++;
      seen[p.id] = 1;
      if (!p.choices || p.choices.length < 2) bad++;
      var all = [p.title, p.text].concat((p.choices || []).map(function (c) { return (c.t || "") + (c.d || ""); })).join(" ");
      BANNED.forEach(function (b) { if (all.indexOf(b) >= 0) bad++; });
    });
    function isPlain(o) { try { var j = JSON.stringify(o); return j.indexOf("function") < 0; } catch (e) { return false; } }
    return { ok: bad === 0, packs: packs.length, bad: bad, plain: isPlain(s) };
  }
  function cats() {
    var out = {};
    packs.forEach(function (p) { out[p.cat] = (out[p.cat] || 0) + 1; });
    return out;
  }

  HX.story = {
    _core: true, ensure: ensure, emptyState: emptyState, def: def, packs: packs, packById: packById,
    tick: tick, fire: fire, ctx: ctx, selfTest: selfTest, cats: cats, THEME: THEME, BANNED: BANNED,
    pushChron: pushChron, addMem: addMem, addMemQuiet: addMemQuiet, ledger: ledger, addPromise: addPromise, addRegret: addRegret,
    onLife: onLife, install: install, esc: esc, clamp: clamp, tmpl: tmpl, ym: ym, absY: absY, rnd: rnd,
    personStoryHtml: personStoryHtml, applyChoiceMeta: applyChoiceMeta,
    decorateEventHtml: decorateEventHtml, _closeAging: closeAging, _yearTick: yearTick, installDone: false
  };
  install();
})(window);
