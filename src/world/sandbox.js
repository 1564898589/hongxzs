/* ============================================================
   高级沙盒控制台（HX.console）—— 自由实验工具、剧情导演、NPC 实验室、世界模拟测试台
   ------------------------------------------------------------
   · 原则：每一项修改都走游戏自己的业务入口（任免走 applyAmbRung、退休走 npcRetire、
     资金走账本、补位与「一把椅子一个人」照常对账），不做只改文字的假修改。
   · 每一步修改都按「定位器」记前后快照（纯 JSON，刷新后仍能撤销），线性撤销栈，
     改之前先把整份存档备份进浏览器大容量库（保留最近 3 份）。
   · 存档保护：可以带着当前这一局进入「沙盒档」——之后所有存读都落在独立的沙盒键里，
     正式的三档物理上碰不到；在正式档里直接改，这一局会标「用过沙盒」。
   · 电脑：左分类 / 中列表 / 右详情三栏；手机：顶部分类条 + 单列 + 独立详情页。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var CATS = ["person", "career", "relation", "economy", "time", "event", "world", "history", "save"];
  var CAT_NAME = { person: "人物", career: "仕途与人事", relation: "关系", economy: "经济与企业", time: "时间", event: "剧情导演", world: "世界沙盒", history: "操作历史", save: "存档保护" };
  var HIST_MAX = 40, BAK_N = 3, TIERS = ["town", "county", "city", "prov", "nation", "state"];
  var TIER_CN = { town: "乡镇", county: "县区", city: "地市", prov: "省级", nation: "部委", state: "中枢" };
  var PFIELDS = ["name", "age", "gender", "bg", "home", "edu", "goal", "note", "trait"];
  var PNAME = { name: "姓名", age: "年龄", gender: "性别", bg: "家庭背景", home: "籍贯", edu: "学历", goal: "个人志向", note: "近况备注", trait: "性格" };
  var BOND_TYPES = ["ally", "rival", "friend", "patron", "kin", "inlaw"];
  var BOND_NAME = { ally: "盟友", rival: "政敌", friend: "友人", patron: "靠山", kin: "亲族", inlaw: "姻亲" };
  var STATUS_NAME = { active: "在职", retire: "退休", transfer: "调离", removed: "撤职", investigate: "接受谈话", jailed: "被押", convicted: "判刑", released: "已释放", dead: "去世" };
  var GOAL_NAME = { keep: "保位", promote: "晋升", line: "推路线", protect: "护旧部", strike: "打击对手", survive: "自保", cover: "掩盖" };
  var WROOTS = { stats: "个人评价 G.stats", local: "地方态势 G.local", hidden: "暗账 G.hidden", macro: "宏观账本 G.macro", globecon: "全球经济（概要）", intl: "国际 G.intl", juris: "地区账本（概要）" };
  var ui = { cat: "person", q: "", sel: null, esel: null, page: "list", confirm: null, msg: "", wroot: "stats", wq: "", eq: "" };
  var hist = [], seq = 0, cssDone = false, histG = null, bakIdx = 0, inputs = {};

  function G() { return root.G; }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function deep(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function fin(v, d) { v = +v; return isFinite(v) ? v : d; }
  function has(n) { return typeof root[n] === "function"; }
  function toast(s) { try { if (typeof root.toast === "function") root.toast(s); } catch (e) { } }
  function rerender() { try { root.render(); } catch (e) { } }
  function absYear() { try { return root.absYear(); } catch (e) { return 0; } }
  function pcId() { return (typeof root.PC_ID === "string") ? root.PC_ID : "pc"; }

  /* ---------- 沙盒档开关（slotKey / slotPtrKey 读它） ---------- */
  function sbxKey() { try { return root.SAVE_KEY + "_sbx_on" + (root.devOn && root.devOn() ? "_dev" : ""); } catch (e) { return "hx_sbx_on"; } }
  function sbxFlag() { try { return root.localStorage.getItem(sbxKey()) === "1"; } catch (e) { return false; } }
  function sbxSet(on) { try { if (on) root.localStorage.setItem(sbxKey(), "1"); else root.localStorage.removeItem(sbxKey()); } catch (e) { } }
  function sbxOn() { return sbxFlag() && !!(G() && G().sbx); }
  /* 切换开关前先把挂着的写档落盘：save() 是延迟写、写的时候才算键名 */
  function settleSave() { try { root.save(); } catch (e) { } try { if (has("flushSave")) root.flushSave(); } catch (e) { } }
  function curSlotNo() { try { return root.curSlot(); } catch (e) { return 1; } }
  function sbxPeek(i) { var had = sbxFlag(), ok = false; sbxSet(true); try { ok = !!root.localStorage.getItem(root.slotKey(i)) || (has("slotStubObj") && !!root.slotStubObj(i)); } catch (e) { } sbxSet(had); return ok; }

  /* ---------- 定位器：快照里不存对象引用，只存「怎么找到它」 ---------- */
  function person(id) { if (id === "pc" || id === pcId()) return allPersons()[0]; return has("findNpc") ? root.findNpc(id) : null; }
  function allPersons() {
    var g = G(); if (!g || !g.world) return [];
    var pc = { id: pcId(), name: g.pcName || "你", isPc: true, alive: true, status: "active", title: root.titleOf(g.rank), level: g.rank, age: g.age };
    return [pc].concat(g.world.npcs);
  }
  function provRow(tier, prov) {
    var g = G(), J = g && g.juris ? g.juris[tier] : null; if (!J || !J.list) return null;
    return J.list.filter(function (r) { return r && r.name === prov; })[0] || null;
  }
  function enterprises(q) {
    var g = G(), out = [];
    if (!g || !g.juris) return out;
    Object.keys(g.juris).forEach(function (t) {
      var J = g.juris[t]; if (!J || !J.list) return;
      J.list.forEach(function (row) {
        (row && row.enterprises || []).forEach(function (en) { if (en && en.id != null && (!q || matchQ(en.name, q) || matchQ(row.name, q))) out.push({ key: t + "|" + row.name + "|" + en.id, en: en, prov: row.name, tier: t }); });
      });
    });
    return out;
  }
  function entOf(key) { var p = String(key || "").split("|"); var r = provRow(p[0], p[1]); if (!r) return null; var en = (r.enterprises || []).filter(function (x) { return String(x.id) === p[2]; })[0]; return en ? { key: key, en: en, prov: r.name, tier: p[0], row: r } : null; }
  function getPath(obj, p) { var cur = obj; String(p).split(".").forEach(function (k) { cur = (cur == null) ? undefined : cur[k]; }); return cur; }
  function setPath(obj, p, v) { var ks = String(p).split("."), cur = obj; for (var i = 0; i < ks.length - 1; i++) { if (!cur[ks[i]] || typeof cur[ks[i]] !== "object") return false; cur = cur[ks[i]]; } cur[ks[ks.length - 1]] = v; return true; }
  function locate(spec) {
    var g = G(); if (!g || !spec) return null;
    if (spec.indexOf("npc:") === 0) { var n = person(spec.slice(4)); return (n && !n.isPc) ? n : null; }
    if (spec.indexOf("rel:") === 0) { try { return has("getRel") ? root.getRel(spec.slice(4)) : null; } catch (e) { return null; } }
    if (spec.indexOf("ent:") === 0) { var l = entOf(spec.slice(4)); return l ? l.en : null; }
    if (spec.indexOf("ents:") === 0) { var p = spec.slice(5).split("|"), r = provRow(p[0], p[1]); if (!r) return null; if (!Array.isArray(r.enterprises)) r.enterprises = []; return r.enterprises; }
    return getPath(g, spec);
  }
  function applySide(o, snap) {
    if (Array.isArray(o) && Array.isArray(snap)) { o.splice.apply(o, [0, o.length].concat(snap)); return; }
    if (!o || typeof o !== "object" || !snap || typeof snap !== "object") return;
    Object.keys(o).forEach(function (k) { if (!(k in snap)) delete o[k]; });
    Object.keys(snap).forEach(function (k) { o[k] = deep(snap[k]); });
  }
  function affected(op) { return op.tg.length + op.sc.length; }

  /* ---------- 记录 / 撤销 / 重做 ---------- */
  function syncHist() { var g = G(); if (!g) return; if (histG !== g) { histG = g; hist = (g.sbx && Array.isArray(g.sbxHist)) ? g.sbxHist : []; } }
  function storeHist() { var g = G(); if (!g) return; if (g.sbx) { try { while (hist.length > 5 && JSON.stringify(hist).length > 400000) hist.pop(); } catch (e) { } g.sbxHist = hist; } }
  function begin(label, note, tg, sc, kind) {
    var g = G();
    backup("修改前：" + label);
    return { n: ++seq, k: kind || "", t: Date.now(), label: label, note: note || "", y: g ? absYear() : 0, m: g ? g.month : 0,
      tg: (tg || []).map(function (s) { return { s: s, b: deep(locate(s)) }; }),
      sc: (sc || []).map(function (p) { return { p: p, b: deep(getPath(g, p)) }; }) };
  }
  function commit(op) {
    var g = G();
    op.tg.forEach(function (x) { x.a = deep(locate(x.s)); });
    op.sc.forEach(function (x) { x.a = deep(getPath(g, x.p)); });
    hist = hist.filter(function (o) { return !o.undone; });
    hist.unshift(op); if (hist.length > HIST_MAX) hist.length = HIST_MAX;
    if (g) g.sbxUsed = true;
    storeHist(); rerender();
    return op;
  }
  function restoreOp(op, which) {
    op.tg.forEach(function (x) { var o = locate(x.s); if (o) applySide(o, x[which]); });
    op.sc.forEach(function (x) { var g = G(); if (!g) return; var ks = String(x.p).split("."), last = ks.pop(), h = g; ks.forEach(function (k) { h = (h == null) ? undefined : h[k]; }); if (h) h[last] = deep(x[which]); });
  }
  function undoneCount() { var i = 0; while (i < hist.length && hist[i].undone) i++; return i; }
  function undoTop() {
    syncHist(); var i = undoneCount(), op = hist[i], g = G();
    if (!op) return { ok: false, msg: "没有可撤销的" };
    if (op.k !== "setDate" && (op.y !== absYear() || op.m !== (g && g.month))) {
      if (!confirmStep("undoLate", String(i), "", "", ["这一步是 " + op.y + "年" + op.m + "月做的，之后时间已经走过了。撤销会把它涉及的数据整体还原到那时（中间的自然变化也会一并还原）。再点一次确定撤销。"])) return { ok: true, silent: true };
    }
    restoreOp(op, "b"); op.undone = true; storeHist(); rerender();
    return { ok: true, msg: "已撤销：" + op.label };
  }
  function redoTop() {
    syncHist(); var i = undoneCount() - 1, op = hist[i];
    if (!op) return { ok: false, msg: "没有可重做的" };
    restoreOp(op, "a"); op.undone = false; storeHist(); rerender();
    return { ok: true, msg: "已重做：" + op.label };
  }

  /* ---------- 整份备份：只存浏览器大容量库（IndexedDB）。
     不往 localStorage 写：那里的配额是玩家三份档的，备份一挤，游戏自己的存档就会被挤成「存根」。 ---------- */
  function backup(label) {
    try {
      var g = G(); if (!g) return false;
      var txt = root.grabSaveText(g); if (!txt) return false;
      bakIdx = (bakIdx % BAK_N) + 1;
      var k = root.slotPtrKey("_sbxbak" + bakIdx);
      if (typeof root.HX_IDB_STORE !== "undefined") root.HX_IDB_STORE.put(k, txt, Date.now());
      try { root.localStorage.removeItem(k); } catch (eL) { }
      try { root.localStorage.setItem(k + "_meta", JSON.stringify({ t: Date.now(), label: label || "手动备份", len: txt.length })); } catch (eM) { }
      return true;
    } catch (e) { return false; }
  }
  function backupList() {
    var out = [];
    for (var i = 1; i <= BAK_N; i++) {
      var meta = null; try { meta = JSON.parse(root.localStorage.getItem(root.slotPtrKey("_sbxbak" + i) + "_meta") || "null"); } catch (e) { }
      out.push({ i: i, meta: meta && typeof meta === "object" ? meta : null });
    }
    return out;
  }
  function restoreBackup(i) {
    var k = root.slotPtrKey("_sbxbak" + i), p = null;
    try { if (typeof root.HX_IDB_STORE !== "undefined") p = root.HX_IDB_STORE.get(k); } catch (e) { }
    var done = function (rec) {
      var txt = (rec && rec.txt) || "";
      if (!txt || txt.indexOf('"$hxIdb"') >= 0) { ui.msg = "这份备份读不出来（浏览器大容量库不可用或已被清理）"; rerender(); return; }
      settleSave();
      try { root.writeSaveText(txt, root.curSlot()); } catch (e2) { ui.msg = "备份写回失败"; rerender(); return; }
      ui.confirm = null; ui.msg = "已把第 " + i + " 份备份写回当前档并重新读取";
      try { root.continueGame(); } catch (e3) { rerender(); }
      try { root.openScreen("console"); } catch (e4) { }
    };
    if (p && typeof p.then === "function") p.then(done, function () { done(null); }); else done(p);
  }

  /* ---------- 操作总入口与二次确认 ---------- */
  function confirmStep(key, a, b, c, texts) {
    var sig = key + "|" + a + "|" + b + "|" + c, c0 = ui.confirm;
    var step = (c0 && c0.sig === sig && Date.now() - c0.t <= 8000) ? c0.step + 1 : 0;
    if (step < texts.length) { ui.confirm = { sig: sig, t: Date.now(), text: texts[step], step: step }; return false; }
    ui.confirm = null; return true;
  }
  function confirmOnce(key, a, b, c, text) { return confirmStep(key, a, b, c, [text]); }
  function act(k, a, b, c) {
    ui.msg = "";
    var f = OPS[k];
    if (!f) return { ok: false, msg: "没有这项操作：" + k };
    var r = f(a, b, c);
    if (r && r.msg) ui.msg = r.msg;
    if (r && r.ok === false) toast(r.msg || "操作没有生效");
    rerender();
    return r;
  }
  function pushOut(out) { (out || []).forEach(function (x) { try { root.pushRumor(x.kind, x.text, x.depth || 0, x.related || []); } catch (e) { } }); }

  /* ---------- 具体操作：全部走业务入口 ---------- */
  var OPS = {};
  function op(k, fn) { OPS[k] = fn; }
  // 界面状态
  op("cat", function (c) { ui.cat = CATS.indexOf(c) >= 0 ? c : "person"; ui.sel = null; ui.esel = null; ui.page = "list"; ui.confirm = null; return { ok: true, silent: true }; });
  op("page", function (p) { ui.page = p === "detail" ? "detail" : "list"; return { ok: true, silent: true }; });
  op("q", function (v) { ui.q = String(v || "").trim(); return { ok: true, silent: true }; });
  op("eq", function (v) { ui.eq = String(v || "").trim(); return { ok: true, silent: true }; });
  op("wq", function (v) { ui.wq = String(v || "").trim(); return { ok: true, silent: true }; });
  op("sel", function (id) { ui.sel = id; ui.page = "detail"; ui.confirm = null; return { ok: true, silent: true }; });
  op("esel", function (id) { ui.esel = id; ui.page = "detail"; ui.confirm = null; return { ok: true, silent: true }; });
  op("wroot", function (r) { ui.wroot = WROOTS[r] ? r : "stats"; return { ok: true, silent: true }; });
  // 人物
  op("pedit", function (id, f, v) {
    var n = person(id), g = G(); if (!n) return { ok: false, msg: "找不到这个人" };
    v = String(v == null ? "" : v).trim();
    if (n.isPc) {
      if (f === "name") { if (!v) return { ok: false, msg: "名字不能为空" }; var o = begin("改玩家姓名", v, null, ["pcName"]); g.pcName = v.slice(0, 12); commit(o); return { ok: true, msg: "已改" }; }
      if (f === "age") { var o2 = begin("改玩家年龄", v, null, ["age"]); g.age = Math.max(18, Math.min(120, fin(v, g.age))); commit(o2); return { ok: true, msg: "已改" }; }
      return { ok: false, msg: "玩家这一项到别的页面改" };
    }
    if (PFIELDS.indexOf(f) < 0) return { ok: false, msg: "这一项不能直接改" };
    var o3 = begin("改" + n.name + "的" + (PNAME[f] || f), v.slice(0, 40), ["npc:" + id]);
    if (f === "age") n.age = Math.max(18, Math.min(120, fin(v, n.age)));
    else n[f] = v.slice(0, 60);
    commit(o3); return { ok: true, msg: "已改" };
  });
  op("persona", function (id, k, v) {
    var n = person(id); if (!n || n.isPc) return { ok: false, msg: "改不了" };
    if (!/^[a-zA-Z_]{1,8}$/.test(String(k))) return { ok: false, msg: "性格维度名不合法" };
    var o = begin("调" + n.name + "的性格", (PERSONA_CN[k] || k) + "→" + fin(v, .5).toFixed(2), ["npc:" + id]);
    n.persona = n.persona || {}; n.persona[k] = Math.max(0, Math.min(1, fin(v, 0.5))); commit(o); return { ok: true, msg: "已调，他从下个月起按新脾气行事" };
  });
  op("pscale", function (id, k, v) {
    var n = person(id); if (!n || n.isPc || ["probity", "risk", "health"].indexOf(k) < 0) return { ok: false, msg: "改不了" };
    var nm = { probity: "清廉", risk: "风险", health: "健康" }[k];
    var o = begin("调" + n.name + "的" + nm, String(v), ["npc:" + id]);
    n[k] = (k === "probity") ? Math.max(0, Math.min(1, fin(v, 0.5))) : Math.max(0, Math.min(100, fin(v, 50))); commit(o); return { ok: true, msg: "已调" };
  });
  op("status", function (id, st) {
    var n = person(id), g = G(); if (!n || n.isPc) return { ok: false, msg: "改不了" };
    if (st === "active" && n.status === "active") return { ok: false, msg: "他本来就在职" };
    var o = begin((n.name || "") + " → " + (STATUS_NAME[st] || st), null, ["npc:" + id, "npc"]), out = [];
    var r = null; try { r = new root.RNG(root.strHash(n.id) + 7); } catch (e) { }
    if (st === "retire") root.npcRetire(n, r, out);
    else if (st === "dead") { if (n.alive === false) return { ok: false, msg: "他已经去世了" }; root.npcDie(n, r, out); }
    else if (st === "transfer") { n.status = "transfer"; n.close = false; n.note = absYear() + "年调离"; try { root.closeCircleRefill(n, "调离"); } catch (e) { } }
    else if (st === "investigate") { if (n.alive === false) return { ok: false, msg: "已经去世的人不能谈话" }; n.status = "investigate"; n.note = absYear() + "年接受谈话"; n.caseUntil = g.year * 12 + g.month + 4; }
    else if (st === "active") { if (n.alive === false) return { ok: false, msg: "已经去世的人不能恢复任职（撤销「去世」那一步可以）" }; n.status = "active"; n.note = absYear() + "年恢复任职"; try { root.reconcileChiefSeats(out); } catch (e) { } }
    else return { ok: false, msg: "不认识的状态" };
    pushOut(out); commit(o); return { ok: true, msg: "已改为「" + (STATUS_NAME[st] || st) + "」" };
  });
  var PERSONA_CN = { amb: "野心", guile: "城府", warm: "温厚", risk: "冒险" };
  // 仕途与人事
  function pcPost(q) {
    var g = G(); q = Math.round(fin(q, -1)); var r0 = root.ROLES[q]; if (!r0) return { ok: false, msg: "职级不存在" };
    if (q === g.rank) return { ok: false, msg: "现在就是这个职级" };
    if (!confirmOnce("rank", String(q), "", "", "把玩家直接调到「" + r0.name + "」？身边人、分管路线与档案会跟着换")) return { ok: true, silent: true };
    var sc = ["rank", "tenure", "track", "trackPick", "trackHistory", "ministry", "dept", "history", "postSnap", "prevRank", "prevTrack", "stats"];
    var o = begin("玩家调职：" + root.titleOf(g.rank) + " → " + r0.name, null, ["npc", "projects"], sc);
    var old = g.rank, oldTier = root.postTier(old), oldTrack = (has("curTrackKey")) ? root.curTrackKey() : null;
    g.rank = q; g.tenure = 0;
    var role = (has("orgTrackPost") && root.orgTrackPost(q)) || r0;
    if (role && role.track) g.track = role.track;
    if (role && role.tier === "nation" && !g.ministry && typeof root.DEPTS !== "undefined" && root.DEPTS.length) {
      try { var r0b = new root.RNG((g.seed || 0) + g.year * 331 + 17); g.ministry = r0b.pick(root.DEPTS); g.dept = g.ministry.k; if (root.DEPT_MAP && root.DEPT_MAP[g.dept]) g.track = root.DEPT_MAP[g.dept].track; } catch (e) { }
    }
    try { if (has("isTopRank") && root.isTopRank() && has("initTopPower")) root.initTopPower(old); } catch (e1) { }
    g.history.push({ year: g.year, age: g.age, rank: g.rank, title: root.titleOf(g.rank), place: root.placeOf(g.rank), m: g.month || 1 });
    try { if (has("gzMyPost")) root.gzMyPost(role.tier, root.placeOf(g.rank), role.title, root.postStamp(oldTier, root.placeOf(old), root.titleOf(old))); } catch (e2) { }
    try { root.pushLog("沙盒调任：" + role.title, "warn"); } catch (e3) { }
    try { var r = new root.RNG((g.seed || 0) + g.year * 17 + 5); root.makeClosePeople(r); root.relinkAllToWorld(r); if (has("rebuildPlayerBonds")) root.rebuildPlayerBonds(r); } catch (e4) { }
    try { if (has("projOnNewPost")) root.projOnNewPost(); } catch (e5) { }
    try { g.postSnap = root.postSnapTake(); } catch (e6) { g.postSnap = null; }
    g.prevRank = old; g.prevTrack = oldTrack;
    commit(o); return { ok: true, msg: "已调到「" + r0.name + "」，身边人、分管路线与档案已同步" };
  }
  op("post", function (id, tier, title) {
    var g = G();
    if (id === "pc" || id === pcId()) return pcPost(tier);
    var n = person(id); if (!n || n.alive === false) return { ok: false, msg: "找不到这个人" };
    if (TIERS.indexOf(tier) < 0) return { ok: false, msg: "层级不合法" };
    title = String(title || "").trim(); if (!title) return { ok: false, msg: "职务不能为空" };
    if (n.status !== "active") return { ok: false, msg: "他现在不在职（" + (STATUS_NAME[n.status] || n.status) + "），先恢复任职再任命" };
    if (!confirmOnce("post", id, tier, title, "把" + n.name + "任命为「" + title + "」？这是一把手位子的话，原任会让位调离")) return { ok: true, silent: true };
    var o = begin("任命：" + n.name + " → " + title, TIER_CN[tier] || tier, ["npc:" + id, "npc"]), out = [];
    var before = has("npcGradeRank") ? root.npcGradeRank(n) : 0, after = before;
    try { root.applyAmbRung(n, { tier: tier, title: title }, out); after = has("npcGradeRank") ? root.npcGradeRank(n) : before; } catch (e) { return { ok: false, msg: "任命没有生效：" + (e && e.message) }; }
    n.note = absYear() + "年" + (after > before ? "升任" : (after < before ? "改任" : "调任")) + title;
    try { root.fillWorldVacancies(out); } catch (e1) { }
    try { root.reconcileChiefSeats(out); } catch (e2) { }
    pushOut(out); commit(o); return { ok: true, msg: "已任命，履历、位子与空缺补位已同步" };
  });
  op("term", function (id, y, title) { var n = person(id), g = G(); if (!n || n.isPc) return { ok: false, msg: "找不到这个人" }; title = String(title || "").trim(); if (!title) return { ok: false, msg: "履历写个职务" }; var o = begin("加一条履历：" + n.name, (absYear() - g.year + fin(y, g.year)) + "年 " + title, ["npc:" + id]); n.terms = n.terms || []; n.terms.push({ y: fin(y, g.year), title: title.slice(0, 30) }); n.terms.sort(function (a, b) { return a.y - b.y; }); commit(o); return { ok: true, msg: "已加" }; });
  op("tenure", function (v) { var g = G(), o = begin("改玩家任职年限", String(v), null, ["tenure"]); g.tenure = Math.max(0, fin(v, 0)); commit(o); return { ok: true, msg: "已改" }; });
  // 关系
  op("rel", function (id, k, v) { var n = person(id); if (!n || n.isPc) return { ok: false, msg: "改不了" }; if (["like", "fear", "trust", "favor"].indexOf(k) < 0) return { ok: false, msg: "不认识的关系项" }; var r = root.getRel(id); var o = begin("关系：" + (G().pcName || "你") + " → " + n.name + " " + ({ like: "好感", fear: "畏惧", trust: "信任", favor: "人情" }[k]), String(v), ["rel:" + id]); r[k] = Math.max(-100, Math.min(100, fin(v, 0))); commit(o); return { ok: true, msg: "已改，他在会议与事件里的表态会跟着变" }; });
  op("bondW", function (id, i, v) { var bs = root.bondsOf(id), b = bs[fin(i, -1)]; if (!b) return { ok: false, msg: "找不到这层关系" }; var o = begin("调关系强度", b.a + "↔" + b.b + " " + fin(v, .5).toFixed(2), ["world.bonds"]); b.w = Math.max(0, Math.min(1, fin(v, 0.5))); b.ev = (b.ev || 0) + 1; commit(o); return { ok: true, msg: "已调" }; });
  op("bondType", function (id, i, t) { var bs = root.bondsOf(id), b = bs[fin(i, -1)]; if (!b || BOND_TYPES.indexOf(t) < 0) return { ok: false, msg: "改不了" }; var o = begin("改关系类型", (BOND_NAME[t] || t), ["world.bonds"]); b.type = t; b.src = b.src || "沙盒"; commit(o); return { ok: true, msg: "已改" }; });
  op("bondDel", function (id, i) { var g = G(), bs = root.bondsOf(id), b = bs[fin(i, -1)]; if (!b) return { ok: false, msg: "找不到这层关系" }; if (!confirmOnce("bondDel", id, String(i), "", "解除这层关系？")) return { ok: true, silent: true }; var o = begin("解除关系", b.a + "↔" + b.b, ["world.bonds"]); g.world.bonds = g.world.bonds.filter(function (x) { return x !== b; }); commit(o); return { ok: true, msg: "已解除" }; });
  op("bondAdd", function (id, other, t, w) { var a = person(id), b = person(other), g = G(); if (!a || !b || a.id === b.id) return { ok: false, msg: "请选两个人" }; if (BOND_TYPES.indexOf(t) < 0) return { ok: false, msg: "关系类型不合法" }; if (root.bondBetween(a.id, b.id)) return { ok: false, msg: "这两个人之间已经有一层关系，改上面那一条就行" }; var o = begin("建立关系", a.name + " ↔ " + b.name + " " + (BOND_NAME[t] || t), ["world.bonds"]); root.addBond(a.id, b.id, t, Math.max(0, Math.min(1, fin(w, 0.6))), "沙盒：建立关系"); commit(o); return { ok: true, msg: "已建立，他们之后的互动会按这层关系算" }; });
  op("memAdd", function (id, text, kind) { var n = person(id); if (!n || n.isPc) return { ok: false, msg: "先选一个人物" }; text = String(text || "").trim(); if (!text) return { ok: false, msg: "写点什么" }; var o = begin("写入记忆：" + n.name, text.slice(0, 40), ["npc:" + id]); root.remember(n, text.slice(0, 120), kind === "bad" ? "bad" : ""); commit(o); return { ok: true, msg: "已写入，会影响他之后的判断" }; });
  // 经济与企业
  op("cash", function (v) {
    var g = G(), W = HX.wealth.ensure(g), cur = fin(W.cash, 0), nv = Math.max(0, fin(v, cur)), d = +(nv - cur).toFixed(2);
    if (!d) return { ok: false, msg: "金额没变" };
    var o = begin("资金：" + cur.toFixed(2) + " → " + nv.toFixed(2), null, ["wealth"]);
    var res = HX.wealth.post(g, { t: "flow", key: "sbx" + Date.now(), amt: Math.abs(d), from: d > 0 ? "ext" : "cash", to: d > 0 ? "cash" : "ext", note: "沙盒：调整资金" });
    if (!res || !res.ok) return { ok: false, msg: (res && res.err) || "没有记上账" };
    commit(o); return { ok: true, msg: "已改，账本已记一笔" };
  });
  var EN_FIELDS = { scale: "规模", invest: "投资", employees: "用工", revenue: "营收", profit: "利润", tax: "税收", debt: "负债" };
  op("entEdit", function (key, f, v) { var l = entOf(key), en = l && l.en; if (!en) return { ok: false, msg: "找不到这家企业" }; if (!(f in EN_FIELDS)) return { ok: false, msg: "这一项不能直接改" }; var o = begin("企业：" + en.name + " " + EN_FIELDS[f], String(v), ["ent:" + key]); en[f] = Math.max(0, fin(v, en[f])); commit(o); return { ok: true, msg: "已改" }; });
  op("entCreate", function (prov, name, industry) {
    var g = G(); name = String(name || "").trim(); if (!name) return { ok: false, msg: "给企业起个名字" };
    var list = (g.juris.prov && g.juris.prov.list) || [];
    var row = list.filter(function (x) { return x.name === prov; })[0] || list.filter(function (x) { return !x.isNation; })[0];
    if (!row) return { ok: false, msg: "找不到省份" };
    var o = begin("新建测试企业：" + name.slice(0, 20), industry, ["ents:prov|" + row.name]);
    var en = HX.economy.foundEnterprise(g.juris, row.name, (g.seed || 0) + "|sbx|" + name + "|" + (++seq), { industry: industry || "制造业", scale: 1, openedYear: g.year });
    if (en) { en.name = name.slice(0, 20); en.sbxTest = true; en.status = en.status || "active"; }
    commit(o); return en ? { ok: true, msg: "已建「" + en.name + "」（测试企业，可以删）" } : { ok: false, msg: "没有建成" };
  });
  op("entDel", function (key) {
    var l = entOf(key); if (!l) return { ok: false, msg: "找不到这家企业" };
    var en = l.en, isTest = !!en.sbxTest, nm = en.name;
    var texts = isTest ? ["删除测试企业「" + nm + "」？删掉就找不回来了（可以撤销）"] : ["这是正式企业。删除「" + nm + "」？会带走它的用工与税收，删掉就找不回来了——再确认一次", "正式企业「" + nm + "」确定删除？这是第二次确认"];
    if (!confirmStep("entDel", key, "", "", texts)) return { ok: true, silent: true };
    var o = begin("删除企业：" + nm, isTest ? "测试企业" : "正式企业", ["ents:" + l.tier + "|" + l.prov]);
    l.row.enterprises = (l.row.enterprises || []).filter(function (x) { return x !== en; });
    commit(o); return { ok: true, msg: "已删除（可撤销）" };
  });
  op("entBankrupt", function (key) {
    var l = entOf(key); if (!l) return { ok: false, msg: "找不到这家企业" }; var en = l.en, g = G();
    if (en.status === "bankrupt") return { ok: false, msg: "这家已经破产了" };
    if (!confirmOnce("entBk", key, "", "", "让「" + en.name + "」破产？")) return { ok: true, silent: true };
    var o = begin("企业破产：" + en.name, null, ["ent:" + key]);
    en.stage = "bankrupt"; en.status = "bankrupt"; en.closedYear = g.year; en.jobsLost = en.employees || 0; en.employees = 0; en.tax = 0;
    commit(o); return { ok: true, msg: "已破产，就业与税收按破产口径结算" };
  });
  // 时间
  function queueBusy() { var g = G(); return !!(g && g.queue && g.queue.length); }
  op("setDate", function (y, m) {
    var g = G(); if (queueBusy()) return { ok: false, msg: "先把眼前的事件办完再改时间" };
    var ny = Math.max(1, Math.round(fin(y, g.year) - (absYear() - g.year))), nm = Math.max(1, Math.min(12, Math.round(fin(m, g.month))));
    if (ny === g.year && nm === g.month) return { ok: false, msg: "时间没变" };
    if (!confirmOnce("setDate", String(ny), String(nm), "", "把时间改到 " + root.absYearOf(ny) + "年" + nm + "月？中间的年月不结算、不发工资")) return { ok: true, silent: true };
    var o = begin("改时间", absYear() + "年" + g.month + "月 → " + root.absYearOf(ny) + "年" + nm + "月", ["sched"], ["year", "month"], "setDate");
    g.year = ny; g.month = nm;
    try { root.initSched(); } catch (e) { }
    try { root.worldGate(); } catch (e2) { }
    commit(o); return { ok: true, msg: "已改到 " + absYear() + "年" + g.month + "月（中间年月没有结算）" };
  });
  op("ff", function (n) {
    var g = G(); n = Math.max(1, Math.min(120, Math.round(fin(n, 6))));
    if (queueBusy()) return { ok: false, msg: "先把眼前的事件办完" };
    if (g._sbxSettling) return { ok: false, msg: "正在推进" };
    backup("推进前");
    g._sbxSettling = true; var res = null;
    try { res = HX.worldClock.fastForward(g, n); } catch (e) { g._sbxSettling = false; return { ok: false, msg: "推进出错：" + (e && e.message) }; }
    g._sbxSettling = false;
    if (res && res.ok === false) return { ok: false, msg: res.err || "推进没有生效" };
    var msg = "已按正常流程推进 " + (res ? res.advancedMo : n) + " 个月" + (res && res.paused ? "，遇到大事停下了" : "");
    return { ok: true, msg: msg };
  });
  op("pace", function (k) { if (!has("setPace")) return { ok: false, msg: "没有推进档位" }; root.setPace(k); return { ok: true, msg: "推进档位已改为「" + k + "」" }; });
  op("pause", function () { try { root.paceStop("sbx", "沙盒暂停"); } catch (e) { } return { ok: true, msg: "已暂停自动推进" }; });
  op("resume", function () { if (queueBusy()) return { ok: false, msg: "有事件待办，先办完再恢复" }; try { root.paceArm(); } catch (e) { } return { ok: true, msg: "已恢复自动推进" }; });
  op("slot", function (v) { var g = G(); if (queueBusy()) return { ok: false, msg: "有事件待办，先办完" }; var o = begin("改本月格数", String(v), ["sched"]); g.sched.cur = Math.max(0, Math.min(root.monthCellsN(), Math.round(fin(v, 0)))); commit(o); return { ok: true, msg: "已改" }; });
  // 事件
  function replacePersonRefs(ev, fromId, toId) { if (!ev || !fromId || !toId) return 0; var n = 0; (function walk(o) { if (!o || typeof o !== "object") return; Object.keys(o).forEach(function (k) { var v = o[k]; if (v === fromId) { o[k] = toId; n++; } else if (v && typeof v === "object") walk(v); }); })(ev); return n; }
  op("fire", function (id, npcId) {
    var e = root.cloneEvent(id); if (!e) return { ok: false, msg: "找不到这个事件" };
    var g = G(); if (g.queue.length >= 6) return { ok: false, msg: "事件队列已满，先办几件" };
    var o = begin("触发事件：" + e.title, npcId ? "指定人物 " + npcId : "", []);
    e = deep(e); e._sbx = true; e.once = false;
    if (npcId) {
      var tgt = null;
      (function walk(x) { if (!x || typeof x !== "object" || tgt) return; Object.keys(x).forEach(function (k) { var v = x[k]; if (!tgt && typeof v === "string" && v !== pcId() && locate("npc:" + v)) tgt = v; else if (!tgt && v && typeof v === "object") walk(v); }); })(e);
      var swapped = replacePersonRefs(e, tgt, npcId);
      o.note += swapped ? "（替换了 " + swapped + " 处人物引用）" : "（事件里没有可替换的人物引用，按原样触发）";
    }
    g.queue.push({ event: e }); commit(o); return { ok: true, msg: "已排进队列" };
  });
  op("ecreate", function (title, text, fxSpec) {
    var g = G(); title = String(title || "").trim(); if (!title) return { ok: false, msg: "写个标题" };
    if (g.queue.length >= 6) return { ok: false, msg: "事件队列已满" };
    var fx = {}, sp = String(fxSpec || "").split("|");
    if (sp[0] && sp[1] && fin(sp[1], 0)) fx[sp[0]] = [fin(sp[1], 0), fin(sp[1], 0)];
    var o = begin("新建测试事件：" + title.slice(0, 30), sp[0] ? sp[0] + " " + sp[1] : "", []);
    g.queue.push({ event: { id: "sbx_ev_" + (++seq), cat: "sandbox", title: title.slice(0, 40), text: String(text || "（沙盒测试事件）").slice(0, 400), once: false, _sbx: true,
      choices: [{ t: "就这样", d: "接受这个结果", fx: fx }] } });
    commit(o); return { ok: true, msg: "测试事件已排进队列" };
  });
  op("preset", function (name, id) {
    var g = G(), out = [], o, boss = (g.npc && g.npc.boss && g.npc.boss.wid) ? locate("npc:" + g.npc.boss.wid) : null;
    var sel = person(id);
    if (name === "bossRetire") { if (!boss || boss.alive === false || boss.status !== "active") return { ok: false, msg: "现在没有在任的领导" }; o = begin("剧情：领导退休", boss.name, ["npc:" + boss.id, "npc"]); root.npcRetire(boss, null, out); }
    else if (name === "npcLeave") { if (!sel || sel.isPc) return { ok: false, msg: "先在人物里选一个人" }; o = begin("剧情：人物离职", sel.name, ["npc:" + sel.id, "npc"]); sel.status = "transfer"; sel.close = false; sel.note = absYear() + "年调离"; try { root.closeCircleRefill(sel, "调离"); } catch (e) { } }
    else if (name === "conflict") {
      var a = (sel && !sel.isPc && sel.alive !== false && sel.status === "active") ? sel : allPersons().filter(function (x) { return !x.isPc && x.alive !== false && x.status === "active" && !x.biz; })[0];
      if (!a) return { ok: false, msg: "凑不齐两个人" };
      var others = allPersons().filter(function (x) { return !x.isPc && x.alive !== false && x.status === "active" && x.id !== a.id && !root.bondBetween(a.id, x.id); });
      var b = others.filter(function (x) { return x.tier === a.tier; })[0] || others[0]; if (!b) return { ok: false, msg: "凑不齐两个人" };
      o = begin("剧情：利益冲突", a.name + " ↔ " + b.name, ["world.bonds", "rel:" + b.id]); root.addBond(a.id, b.id, "rival", 0.85, "沙盒：利益冲突"); var rb = root.getRel(b.id); rb.like = Math.min(rb.like, -30);
    }
    else if (name === "bankrupt") { var big = enterprises("").filter(function (x) { return x.en.status !== "bankrupt"; }).sort(function (u, v) { return (v.en.employees || 0) - (u.en.employees || 0); })[0]; if (!big) return { ok: false, msg: "没有可破产的企业" }; o = begin("剧情：企业破产", big.en.name, ["ent:" + big.key]); big.en.stage = "bankrupt"; big.en.status = "bankrupt"; big.en.closedYear = g.year; big.en.jobsLost = big.en.employees || 0; big.en.employees = 0; big.en.tax = 0; }
    else if (name === "crisis") { o = begin("剧情：经济危机", null, ["local", "hidden"], ["macro.nation.unemployment", "macro.nation.inflation"]); ["economy", "finance", "livelihood", "sentiment"].forEach(function (k) { g.local[k] = Math.max(0, fin(g.local[k], 50) - 18); }); ["petition", "debt"].forEach(function (k) { g.local[k] = Math.min(100, fin(g.local[k], 50) + 20); }); if (g.macro && g.macro.nation) { g.macro.nation.unemployment = fin(g.macro.nation.unemployment, 4) + 4; g.macro.nation.inflation = fin(g.macro.nation.inflation, 2) + 5; } }
    else if (name === "relShift") { if (!sel || sel.isPc) return { ok: false, msg: "先在人物里选一个人" }; var r2 = root.getRel(sel.id); o = begin("剧情：关系变化", sel.name + " 好感 " + Math.round(fin(r2.like, 0)) + "→-40", ["rel:" + sel.id, "npc:" + sel.id]); r2.like = -40; r2.trust = Math.min(fin(r2.trust, 0), 10); root.remember(sel, "近来和你生分了，有些话说到一半就咽了回去。", "bad"); }
    else return { ok: false, msg: "没有这个剧情" };
    pushOut(out); commit(o); return { ok: true, msg: "已触发" + o.label };
  });
  // 世界
  op("wedit", function (p, v) {
    var g = G(); p = String(p); if (!/^[\w\u4e00-\u9fa5.]{1,80}$/.test(p)) return { ok: false, msg: "字段路径不合法" };
    var cur = getPath(g, p); if (typeof cur !== "number") return { ok: false, msg: "只能改数值字段" };
    var o = begin("世界：" + p, cur + " → " + v, null, [p]); setPath(g, p, fin(v, cur)); commit(o); return { ok: true, msg: "已改 " + p };
  });
  // 历史
  op("undo", function () { return undoTop(); });
  op("redo", function () { return redoTop(); });
  op("clearHist", function () { if (!confirmOnce("clearHist", "", "", "", "清空操作历史？已做的修改保留，只是不能再逐步撤销")) return { ok: true, silent: true }; hist = []; storeHist(); rerender(); return { ok: true, msg: "已清空" }; });
  op("backupNow", function () { return backup("手动备份") ? { ok: true, msg: "已备份当前整份存档（保留最近 3 份）" } : { ok: false, msg: "备份失败" }; });
  op("restore", function (i) { i = Math.max(1, Math.min(BAK_N, fin(i, 1))); if (!confirmOnce("restore", String(i), "", "", "用第 " + i + " 份备份覆盖当前这一档？当前进度会被盖掉")) return { ok: true, silent: true }; restoreBackup(i); return { ok: true, silent: true }; });
  // 存档保护
  function copyIntoSandbox() {
    var g = G();
    settleSave();                       // 正式档先落最新进度
    var txt = root.grabSaveText(g); if (!txt) { toast("当前这一局写不成档，没法进沙盒"); return false; }
    sbxSet(true); g.sbx = true; g.sbxHist = hist;
    try { root.setSlot(1); } catch (e) { }
    settleSave();                       // 这一局现在写进沙盒第 1 档
    toast("已进入沙盒档：这里的修改只存在独立的沙盒存档里");
    return true;
  }
  function normalEdit(label, cb) {
    if (sbxOn()) { return cb(); }
    if (!confirmOnce("normalEdit", label, "", "", "现在是在正式档里，直接改会改动当前这一局（可以逐步撤销、改前有备份）。想放心实验，先到「存档保护」进入沙盒档。确定直接改？")) return { ok: true, silent: true };
    return cb();
  }
  op("enter", function () {
    if (sbxOn()) { ui.msg = "已经在沙盒档里了"; return { ok: true, silent: true }; }
    if (!sbxPeek(1)) { if (copyIntoSandbox()) ui.msg = "已进入沙盒档：这里的修改只存在独立的沙盒存档里，正式三档不受影响"; return { ok: true, silent: true }; }
    var had = curSlotNo(); settleSave(); sbxSet(true);
    try { root.setSlot(1); root.continueGame(); } catch (e) { }
    if (!sbxOn()) { sbxSet(false); try { root.setSlot(had); root.continueGame(); } catch (e2) { } return { ok: false, msg: "沙盒档读取失败，已回到正式档" }; }
    ui.msg = "已接上次的沙盒档"; try { root.openScreen("console"); } catch (e3) { }
    return { ok: true, silent: true };
  });
  op("enterFresh", function () {
    if (!confirmOnce("enterFresh", "", "", "", "沙盒档里已经有一局。用当前这一局重开沙盒会盖掉它（正式档不动）。再点一次确定")) return { ok: true, silent: true };
    copyIntoSandbox(); ui.msg = "已用当前这一局重开沙盒档"; return { ok: true, silent: true };
  });
  op("exit", function () {
    if (!sbxFlag()) return { ok: false, msg: "现在不在沙盒档里" };
    if (!confirmOnce("exit", "", "", "", "离开沙盒档回到正式档？沙盒里的进度会留在沙盒档，不带回去")) return { ok: true, silent: true };
    settleSave(); sbxSet(false);
    try { root.restart(); } catch (e) { try { root.goStart(); } catch (e2) { } }
    return { ok: true, silent: true };
  });
  op("copyTo", function (slot) {
    slot = Math.max(1, Math.min(3, Math.round(fin(slot, 1))));
    if (!confirmStep("copyTo", String(slot), "", "", ["把沙盒里这一局带回正式档第 " + slot + " 档？那一档原来的内容会没了——再确认一次", "确定覆盖正式档第 " + slot + " 档？这是第二次确认"])) return { ok: true, silent: true };
    settleSave();
    var txt = root.grabSaveText(G()); if (!txt) return { ok: false, msg: "写不成档" };
    try { var o = JSON.parse(txt); delete o.sbx; delete o.sbxHist; o.sbxUsed = true; txt = JSON.stringify(o); } catch (e) { }
    sbxSet(false);
    try { root.writeSaveText(txt, slot); } catch (e2) { sbxSet(true); return { ok: false, msg: "写入失败" }; }
    try { root.restart(); } catch (e3) { }
    return { ok: true, silent: true };
  });
  // 包一层：正式档里的修改先问一次（自带二次确认的操作不再套，两道门会互相挂起）
  ["pedit", "persona", "pscale", "status", "term", "tenure", "rel", "bondW", "bondType", "bondAdd", "memAdd", "cash", "entEdit", "entCreate", "ff", "slot", "fire", "ecreate", "preset", "wedit"].forEach(function (k) {
    var f = OPS[k]; OPS[k] = function (a, b, c) { var self = this, args = arguments; return normalEdit(k, function () { return f.apply(self, args); }); };
  });

  /* ---------- 数据整理 ---------- */
  function matchQ(s, q) { return !q || String(s || "").indexOf(q) >= 0; }
  function persons(q) { q = q == null ? ui.q : q; return allPersons().filter(function (n) { return n && (matchQ(n.name, q) || matchQ(n.title, q) || matchQ(n.id, q)); }).slice(0, 60); }
  function events(q) { q = q == null ? ui.eq : q; return root.EVENTS.filter(function (e) { return e && e.id && (matchQ(e.title, q) || matchQ(e.text, q) || matchQ(e.id, q)); }).slice(0, 60); }
  function numLeaves(obj, path, out, depth) {
    out = out || []; depth = depth || 0;
    if (!obj || typeof obj !== "object" || depth > 3 || out.length > 260) return out;
    Object.keys(obj).forEach(function (k) {
      if (k.charAt(0) === "_" || k === "npc" || k === "npcs" || k === "enterprises" || k === "list") return;
      var v = obj[k], p = path ? path + "." + k : k;
      if (typeof v === "number" && isFinite(v)) out.push({ p: p, v: v });
      else if (v && typeof v === "object" && !Array.isArray(v)) numLeaves(v, p, out, depth + 1);
    });
    return out;
  }
  function worldLeaves(rootKey, q) {
    var g = G(), o = g ? g[rootKey] : null; if (!o) return [];
    var roots = o;
    if (rootKey === "globecon" && o) { roots = {}; ["fx", "mkt", "idx", "flows", "year", "cycle", "credit"].forEach(function (k) { if (o[k] !== undefined) roots[k] = o[k]; }); }
    if (rootKey === "juris" && o) { roots = {}; Object.keys(o).forEach(function (t) { if (o[t] && typeof o[t] === "object") { var r = {}; ["gdp", "pop", "fiscal", "debt", "growth"].forEach(function (k) { if (o[t][k] !== undefined) r[k] = o[t][k]; }); if (Object.keys(r).length) roots[t] = r; } }); }
    return numLeaves(roots, "", []).filter(function (x) { return matchQ(x.p, q); }).slice(0, 120);
  }
  function bondsOfPerson(id) { return root.bondsOf(id).map(function (b, i) { return { i: i, b: b, other: person(root.otherOf(b, id)) }; }); }
  function storyMem(id) { try { var s = HX.story && HX.story._state ? HX.story._state() : null; return (s && s.mem && s.mem[id]) ? s.mem[id] : []; } catch (e) { return []; } }
  function plansOf(id) {
    var g = G(), out = [];
    ((g && g.npcPlots) || []).forEach(function (s) { if (s && (s.by === id || s.target === id)) { var o = person(s.by === id ? s.target : s.by); out.push((s.by === id ? "对" : "被") + ((o && o.name) || "？") + (s.by === id ? "下手：" : "算计：") + (HX_PLOT_CN[s.key] || s.key) + " 进度" + Math.round(fin(s.progress, 0)) + "%" + (s.status !== "active" ? "（" + s.status + "）" : "")); } });
    ((g && g.hxNpcSchemes) || []).forEach(function (s) { if (s && s.by === id) out.push("针对你的暗账 进度" + Math.round(fin(s.progress, 0)) + "%" + (s.status !== "active" ? "（" + s.status + "）" : "")); });
    return out;
  }
  var HX_PLOT_CN = { sow: "挑拨", margin: "排挤", frame: "构陷", dig: "摸底" };

  /* ---------- 界面 ---------- */
  function cssText() {
    return [
      ".sbx-wrap{display:grid;grid-template-columns:176px minmax(0,1fr) 360px;gap:14px;align-items:start}",
      ".sbx-cats{position:sticky;top:8px;display:flex;flex-direction:column;gap:4px}",
      ".sbx-cat{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:9px 11px;border-radius:8px;font-size:13.5px;color:#3C4756;border:1px solid transparent;min-height:40px;box-sizing:border-box}",
      ".sbx-cat:hover{background:#F1EBDD}",
      ".sbx-cat.on{background:#1F3A52;color:#F7F3EA;border-color:#1F3A52}",
      ".sbx-cat small{opacity:.7;font-size:11px}",
      ".sbx-panel{border:1px solid #D8CFBB;border-radius:12px;background:#FBF8F0;padding:12px}",
      ".sbx-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}",
      ".sbx-h b{font-size:15px;letter-spacing:.04em}",
      ".sbx-inp{width:100%;box-sizing:border-box;border:1px solid #D8CFBB;border-radius:8px;padding:9px 10px;font:inherit;font-size:13.5px;background:#fff;color:#27384B;min-height:40px}",
      ".sbx-inp:focus{outline:2px solid #A63228;outline-offset:1px}",
      ".sbx-list{display:flex;flex-direction:column;gap:4px;max-height:62vh;overflow:auto}",
      ".sbx-item{all:unset;cursor:pointer;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:8px 10px;border-radius:8px;border:1px solid transparent;min-height:44px;align-items:center;box-sizing:border-box}",
      ".sbx-item:hover{background:#F1EBDD}",
      ".sbx-item.on{background:#fff;border-color:#C9BFA9;box-shadow:inset 3px 0 0 #A63228}",
      ".sbx-item b{font-size:13.5px}.sbx-item span{font-size:12px;color:#5D646C}",
      ".sbx-row{display:grid;grid-template-columns:6.2em minmax(0,1fr);gap:8px;align-items:center;margin:7px 0;font-size:13px}",
      ".sbx-row label{color:#5D646C}",
      ".sbx-row input[type=number],.sbx-row input[type=text],.sbx-row select,.sbx-sel{width:100%;box-sizing:border-box;border:1px solid #D8CFBB;border-radius:7px;padding:7px 8px;font:inherit;font-size:13px;background:#fff;color:#27384B;min-height:38px}",
      ".sbx-row input[type=range]{width:100%;accent-color:#A63228}",
      ".sbx-btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:8px;border:1px solid #C9BFA9;background:#F3EFE5;color:#27384B;font-size:13px;min-height:38px;box-sizing:border-box;line-height:1.3;white-space:nowrap;text-align:center}",
      ".sbx-btn:hover{background:#E9E2D2}.sbx-btn.pri{background:#1F3A52;border-color:#1F3A52;color:#F7F3EA}.sbx-btn.pri:hover{background:#274a68}",
      ".sbx-btn.warn{border-color:#A63228;color:#A63228}.sbx-btn.warn:hover{background:#F7E7E4}.sbx-btn.danger{background:#A63228;border-color:#A63228;color:#fff}",
      ".sbx-btn:disabled{opacity:.45;cursor:not-allowed}",
      ".sbx-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
      ".sbx-kv{display:grid;grid-template-columns:7.2em minmax(0,1fr);gap:6px 10px;font-size:13px;margin:6px 0}",
      ".sbx-kv dt{color:#5D646C}.sbx-kv dd{margin:0}",
      ".sbx-tag{display:inline-block;padding:1px 7px;border-radius:999px;border:1px solid #C9BFA9;font-size:11.5px;color:#4E565E;background:#F6F2E8}",
      ".sbx-tag.bad{border-color:#A63228;color:#A63228}.sbx-tag.ok{border-color:#2F6B52;color:#2F6B52}",
      ".sbx-note{font-size:12px;color:#5D646C;line-height:1.6;margin:8px 0}",
      ".sbx-banner{border:1px solid #C9A227;background:#FBF5E0;border-radius:10px;padding:9px 12px;font-size:12.5px;line-height:1.6;color:#5A4A12;margin-bottom:10px}",
      ".sbx-banner.blue{border-color:#1F3A52;background:#E9EFF5;color:#1F3A52}",
      ".sbx-banner.red{border-color:#A63228;background:#F9ECE9;color:#7A241D}",
      ".sbx-hist{display:flex;flex-direction:column;gap:6px}",
      ".sbx-hop{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 10px;border:1px solid #D8CFBB;border-radius:8px;background:#fff;font-size:12.5px}",
      ".sbx-hop.off{opacity:.55}",
      ".sbx-empty{padding:22px 8px;text-align:center;color:#5D646C;font-size:13px}",
      ".sbx-chips{display:flex;gap:6px;flex-wrap:wrap}",
      "@media(max-width:980px){.sbx-wrap{grid-template-columns:minmax(0,1fr)}.sbx-cats{position:static;flex-direction:row;overflow-x:auto;gap:6px;padding-bottom:4px;-webkit-overflow-scrolling:touch}.sbx-cat{flex:none;padding:8px 12px;border-color:#D8CFBB;background:#fff;min-height:44px}.sbx-list{max-height:none}.sbx-row{grid-template-columns:5em minmax(0,1fr)}.sbx-btn,.sbx-inp{min-height:44px}.sbx-row input[type=number],.sbx-row input[type=text],.sbx-row select,.sbx-sel{min-height:44px!important}.sbx-hop{grid-template-columns:minmax(0,1fr)}}",
      "@media(max-width:980px){body.sbx-detail .sbx-main{display:none}body:not(.sbx-detail) .sbx-side{display:none}}"
    ].join("\n");
  }
  function ensureCss() { if (cssDone || document.getElementById("hx-sbx-css")) { cssDone = true; return; } var st = document.createElement("style"); st.id = "hx-sbx-css"; st.textContent = cssText(); (document.head || document.documentElement).appendChild(st); cssDone = true; }
  function d(k, attrs, text, cls, dis) { var h = "<button type=\"button\" class=\"" + (cls || "sbx-btn") + "\" data-sbx=\"" + k + "\""; Object.keys(attrs || {}).forEach(function (a) { h += " data-" + a + "=\"" + esc(attrs[a]) + "\""; }); return h + (dis ? " disabled" : "") + ">" + text + "</button>"; }
  function ikey(k, id, kk, f, key) { return k + "|" + (id || "") + "|" + (kk || "") + "|" + (f || "") + "|" + (key || ""); }
  function iv(key, fallback) { return (inputs[key] !== undefined) ? inputs[key] : fallback; }

  function screenHtml() {
    ensureCss(); syncHist();
    var g = G(); if (!g) return "<div class=\"screen\"><div class=\"screen-in\">当前没有正在进行的一局。</div></div>";
    document.body.classList.toggle("sbx-detail", ui.page === "detail");
    var inSbx = sbxOn(), mobile = root.innerWidth <= 980;
    var h = '<div class="screen scr-sbx" data-screen="console"><div class="screen-in">'
      + root.screenTop("高级沙盒控制台", absYear() + "年" + g.month + "月 · " + (inSbx ? "沙盒档" : "正式档") + (g.sbxUsed ? " · 用过沙盒" : ""), '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      + '<div class="screen-body">'
      + (inSbx ? "<div class=\"sbx-banner blue\">沙盒档：这里的修改只存在独立的沙盒存档里，正式三档不受影响。</div>" : "<div class=\"sbx-banner\">" + (g.sbxUsed ? "这一局用过沙盒修改（" + hist.length + " 步可撤销）。" : "正式档：这里的修改会直接改动当前这一局（可逐步撤销、改前有备份）。") + "想放心实验，到「存档保护」进入沙盒档。</div>")
      + (ui.confirm ? "<div class=\"sbx-banner red\" data-sbx-confirm>再点一次确认：" + esc(ui.confirm.text) + " <span style=\"opacity:.7\">（8 秒内有效）</span></div>" : "")
      + (ui.msg ? "<div class=\"sbx-banner\" data-sbx-msg>" + esc(ui.msg) + "</div>" : "")
      + '<div class="sbx-wrap"><nav class="sbx-cats" aria-label="控制台分类">' + CATS.map(function (c) { return d("cat", { a: c }, esc(CAT_NAME[c]) + (c === "history" && hist.length ? "<small>" + hist.length + "</small>" : ""), "sbx-cat" + (ui.cat === c ? " on" : "")); }).join("") + '</nav>'
      + '<section class="sbx-main">' + mainHtml() + '</section>'
      + '<aside class="sbx-side">' + (mobile && ui.page === "detail" ? "<div style=\"margin-bottom:8px\">" + d("page", { a: "list" }, "← 返回列表") + "</div>" : "") + sideHtml() + '</aside>'
      + '</div></div></div>';
    return h;
  }
  function rowHtml(list, sel, kind) { return "<div class=\"sbx-list\" data-sbx-list>" + (list.length ? list.map(function (x) { return "<button type=\"button\" class=\"sbx-item" + (sel === x.id ? " on" : "") + "\" data-sbx=\"" + kind + "\" data-a=\"" + esc(x.id) + "\"><b>" + esc(x.t) + "</b><span>" + esc(x.s || "") + "</span></button>"; }).join("") : "<div class=\"sbx-empty\">没有匹配的</div>") + "</div>"; }
  function listRows() {
    if (ui.cat === "person") return { kind: "sel", sel: ui.sel, rows: persons().map(function (n) { return { id: n.id, t: n.name, s: (n.isPc ? "玩家 · " : "") + (n.title || "") + (n.status && n.status !== "active" ? " · " + (STATUS_NAME[n.status] || n.status) : "") }; }) };
    if (ui.cat === "career" || ui.cat === "relation") return { kind: "sel", sel: ui.sel, rows: persons().map(function (n) { return { id: n.id, t: n.name, s: (ui.cat === "career" ? (n.title || "") + (n.isPc ? "" : " · " + (STATUS_NAME[n.status] || n.status)) : root.bondsOf(n.id).length + " 层关系") }; }) };
    if (ui.cat === "economy") return { kind: "sel", sel: ui.sel, rows: enterprises(ui.eq).slice(0, 40).map(function (x) { return { id: x.key, t: x.en.name, s: x.prov + " · " + (x.en.industry || "") + " · " + (x.en.employees || 0) + " 人" + (x.en.status === "bankrupt" ? " · 已破产" : "") + (x.en.sbxTest ? " · 测试" : "") }; }) };
    if (ui.cat === "event") return { kind: "esel", sel: ui.esel, rows: events().map(function (e) { return { id: e.id, t: e.title, s: (e.cat || "") + (e.once ? " · 一局一次" : "") }; }) };
    return { kind: "sel", sel: null, rows: [] };
  }
  function searchBox(key, val, ph, label) { return "<input class=\"sbx-inp\" data-sbx-in=\"" + key + "\" value=\"" + esc(val) + "\" placeholder=\"" + ph + "\" aria-label=\"" + label + "\" style=\"margin-bottom:8px\">"; }
  function mainHtml() {
    var L = listRows(), g = G();
    if (ui.cat === "person") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>人物</b><span class=\"sbx-tag\">" + L.rows.length + " 人</span></div>" + searchBox("q", ui.q, "搜姓名、职务或编号", "搜索人物") + rowHtml(L.rows, L.sel, L.kind) + "</div>";
    if (ui.cat === "career") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>仕途与人事</b></div><div class=\"sbx-note\">选一个人，在右侧改职位、层级、履历；玩家自己的职级也在这里改，身边人与档案会同步。</div>" + searchBox("q", ui.q, "搜姓名或职务", "搜索人物") + rowHtml(L.rows, L.sel, L.kind) + "</div>";
    if (ui.cat === "relation") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>关系</b></div><div class=\"sbx-note\">选一个人，看他和你的好感、信任、畏惧、人情，以及他和别人的每一层关系；改动会写进人物记忆，影响他之后的判断。</div>" + searchBox("q", ui.q, "搜姓名或职务", "搜索人物") + rowHtml(L.rows, L.sel, L.kind) + "</div>";
    if (ui.cat === "economy") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>经济与企业</b></div>" + playerMoneyHtml() + searchBox("eq", ui.eq, "搜企业或省份", "搜索企业") + rowHtml(L.rows, L.sel, L.kind) + entCreateHtml() + "</div>";
    if (ui.cat === "time") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>时间</b></div>" + timeHtml() + "</div>";
    if (ui.cat === "event") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>剧情导演</b><span class=\"sbx-tag\">" + L.rows.length + " 个事件</span></div>" + searchBox("eq", ui.eq, "搜事件标题或正文", "搜索事件") + rowHtml(L.rows, L.sel, L.kind) + "<div class=\"sbx-note\" style=\"margin-top:10px\"><b style=\"color:#27384B\">一键剧情</b>（" + (ui.sel ? "对选中的" + esc((person(ui.sel) || {}).name || "人物") : "在人物里先选一个人，离职/冲突/关系变化会用到") + "）</div><div class=\"sbx-btns\">" + presetsHtml() + "</div>" + ecreateHtml() + "</div>";
    if (ui.cat === "world") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>世界沙盒</b></div><div class=\"sbx-chips\">" + Object.keys(WROOTS).map(function (r) { return d("wroot", { a: r }, esc(WROOTS[r]), "sbx-btn" + (ui.wroot === r ? " pri" : "")); }).join("") + "</div>" + searchBox("wq", ui.wq, "按字段名筛选", "筛选字段") + "<div class=\"sbx-list\">" + worldLeaves(ui.wroot, ui.wq).map(function (x) { return "<div class=\"sbx-row\"><label title=\"" + esc(x.p) + "\">" + esc(x.p.replace(/\./g, " · ")) + "</label><span style=\"display:flex;gap:6px;align-items:center\"><input type=\"number\" step=\"any\" value=\"" + esc(x.v) + "\" data-sbx-num=\"wedit\" data-p=\"" + esc(x.p) + "\" aria-label=\"" + esc(x.p) + "\" style=\"width:100%;box-sizing:border-box;border:1px solid #D8CFBB;border-radius:7px;padding:7px 8px;font:inherit;font-size:13px;background:#fff;min-height:38px\">" + d("weditGo", { p: x.p }, "改") + "</span></div>"; }).join("") + "</div></div>";
    if (ui.cat === "history") {
      var u = undoneCount();
      return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>操作历史</b><span class=\"sbx-tag\">" + hist.length + "/" + HIST_MAX + (u ? " · 已撤销 " + u : "") + "</span></div>"
        + (hist.length ? "<div class=\"sbx-hist\">" + hist.map(function (o, i) { return "<div class=\"sbx-hop" + (o.undone ? " off" : "") + "\"><div><b>" + esc(o.label) + "</b>" + (o.note ? " <span style=\"opacity:.7\">· " + esc(o.note) + "</span>" : "") + "<div style=\"font-size:11.5px;opacity:.7\">" + new Date(o.t).toLocaleTimeString() + " · " + o.y + "年" + o.m + "月 · 影响 " + affected(o) + " 处 · " + (o.undone ? "已撤销" : "已生效") + "</div></div><span style=\"display:flex;gap:6px\">" + (o.undone ? d("redo", {}, "重做", "sbx-btn", i !== u - 1) : d("undo", {}, "撤销", "sbx-btn warn", i !== u)) + "</span></div>"; }).join("") + "</div>" : "<div class=\"sbx-empty\">还没有修改。每一次修改都会记在这里，可以逐步撤销、重做。</div>")
        + "<div class=\"sbx-btns\">" + (hist.length ? d("clearHist", {}, "清空历史") : "") + "</div><div class=\"sbx-note\">只能从最近一步往回撤销、再一步步重做；做了新的修改，撤销过的步骤就不能重做了。" + (sbxOn() ? "" : "正式档里的历史只在本次游戏内有效，刷新后只剩「整份备份」可恢复。") + "</div></div>";
    }
    if (ui.cat === "save") return "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>存档保护</b></div>" + saveHtml() + "</div>";
    return "";
  }
  function sideHtml() {
    if (ui.cat === "person" || ui.cat === "career" || ui.cat === "relation") return ui.sel ? personSide(ui.sel) : "<div class=\"sbx-panel sbx-empty\">选一个人查看与修改</div>";
    if (ui.cat === "economy") return (ui.sel && entOf(ui.sel)) ? entSide(ui.sel) : "<div class=\"sbx-panel sbx-empty\">选一家企业查看与修改</div>";
    if (ui.cat === "event") return ui.esel ? eventSide(ui.esel) : "<div class=\"sbx-panel sbx-empty\">选一个事件</div>";
    if (ui.cat === "time") return "<div class=\"sbx-panel\"><b>说明</b><div class=\"sbx-note\">「改日期」只挪日期，不补中间的年月；「推进」按正常流程逐月走，遇大事自动停。队列里有事件时不允许改时间和推进，防止重复发工资、重复年报。</div></div>";
    if (ui.cat === "world") return "<div class=\"sbx-panel\"><b>说明</b><div class=\"sbx-note\">这里列的是真实起作用的数值字段（个人评价、地方态势、暗账、宏观、国际、地区账本），改哪个哪个生效，下一月结按新值算。</div></div>";
    return "";
  }
  function inp(attrs, type, extra) {
    var h = "<input type=\"" + type + "\""; Object.keys(attrs).forEach(function (k) { h += " data-" + k + "=\"" + esc(attrs[k]) + "\""; }); return h + (extra || "") + ">";
  }
  function inlineStyle() { return "flex:1;min-width:0;border:1px solid #D8CFBB;border-radius:7px;padding:7px 8px;font:inherit;font-size:13px;background:#fff;min-height:38px;box-sizing:border-box"; }
  function selStyle() { return "border:1px solid #D8CFBB;border-radius:7px;padding:7px 8px;font:inherit;font-size:13px;background:#fff;min-height:38px;box-sizing:border-box;max-width:100%"; }
  function personSide(id) {
    var n = person(id); if (!n) return "<div class=\"sbx-empty\">找不到这个人</div>";
    var g = G(), isPc = !!n.isPc, h = [];
    h.push("<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>" + esc(n.name) + "</b><span class=\"sbx-tag" + (isPc ? " ok" : (n.alive === false ? " bad" : "")) + "\">" + (isPc ? "玩家" : (STATUS_NAME[n.status] || n.status)) + "</span></div>");
    var kv = [["职务", isPc ? root.titleOf(g.rank) : n.title], ["层级", isPc ? "第 " + g.rank + " 级" : (TIER_CN[n.tier] || n.tier || "")], ["单位", isPc ? root.rolePlace(g.rank) : (n.jur || n.place || "")], ["年龄", isPc ? g.age : n.age]];
    if (!isPc) {
      var ev = null; try { ev = root.npcEval(n); } catch (e) { }
      if (ev) kv.push(["能力/可靠/清廉", Math.round(fin(ev.ability, 0)) + " · " + Math.round(fin(ev.reliability, 0)) + " · " + Math.round(fin(ev.integrity, 0))]);
      var goal = null; try { goal = root.hxGoalOf(n); } catch (e) { }
      if (goal && goal.main) kv.push(["个人目标", GOAL_NAME[goal.main] || goal.main]);
      kv.push(["派系", n.faction || "无"], ["清廉/风险/健康", Math.round(fin(n.probity, .5) * 100) + " · " + Math.round(fin(n.risk, 0)) + " · " + Math.round(fin(n.health, 50))]);
    }
    h.push("<dl class=\"sbx-kv\">" + kv.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl></div>");
    h.push("<div class=\"sbx-panel\" style=\"margin-top:10px\"><b>基本资料</b>");
    PFIELDS.forEach(function (f) { if (isPc && f !== "name" && f !== "age") return; var v = isPc ? (f === "name" ? g.pcName : g.age) : n[f]; h.push("<div class=\"sbx-row\"><label>" + PNAME[f] + "</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "pf", f: f, id: id }, f === "age" ? "number" : "text", " value=\"" + esc(iv(ikey("pf", id, "", f), v == null ? "" : v)) + "\" aria-label=\"" + PNAME[f] + "\" style=\"" + inlineStyle() + "\"") + d("pedit", { a: id, b: f }, "改") + "</span></div>"); });
    if (isPc) {
      var roles = root.ROLES.map(function (r, i) { return "<option value=\"" + i + "\"" + (i === g.rank ? " selected" : "") + ">" + esc(r.name) + "</option>"; }).join("");
      h.push("</div><div class=\"sbx-panel\" style=\"margin-top:10px\"><b>仕途</b><div class=\"sbx-row\"><label>职级</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\"><select data-sbx-in=\"prank\" aria-label=\"玩家职级\" style=\"" + selStyle() + ";flex:1\">" + roles + "</select>" + d("post", { a: "pc" }, "调任") + "</span></div><div class=\"sbx-row\"><label>任职年限</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "tenure" }, "number", " value=\"" + esc(iv("tenure||||", g.tenure || 0)) + "\" style=\"width:6em;" + inlineStyle() + "\" aria-label=\"任职年限\"") + d("tenure", {}, "改") + "</span></div><div class=\"sbx-note\">调任职级会按游戏自己的规矩重排身边人、分管路线、部门与档案（和正常升迁一样）。</div></div>");
      h.push("<div class=\"sbx-panel\" style=\"margin-top:10px\"><b>NPC 实验室</b><div class=\"sbx-note\">你的关系网 " + root.bondsOf(id).length + " 层</div>" + bondRowsHtml(id) + "</div>");
      return h.join("");
    }
    h.push("</div><div class=\"sbx-panel\" style=\"margin-top:10px\"><b>性格与状态</b>");
    var pr = (n.persona && typeof n.persona === "object") ? n.persona : null;
    if (pr) Object.keys(pr).filter(function (k) { return typeof pr[k] === "number"; }).forEach(function (k) { var key = ikey("persona", id, k); h.push("<div class=\"sbx-row\"><label>" + (PERSONA_CN[k] || esc(k)) + " " + Number(pr[k]).toFixed(2) + "</label><input type=\"range\" min=\"0\" max=\"1\" step=\"0.05\" value=\"" + esc(fin(iv(key, pr[k]), pr[k])) + "\" data-sbx-in=\"persona\" data-id=\"" + esc(id) + "\" data-k=\"" + esc(k) + "\" aria-label=\"" + esc(k) + "\"></div>"); });
    [["probity", "清廉", 0, 1, 0.05], ["risk", "风险", 0, 100, 1], ["health", "健康", 0, 100, 1]].forEach(function (x) { var v = fin(n[x[0]], x[0] === "probity" ? 0.5 : 50), key = ikey("pscale", id, x[0]); h.push("<div class=\"sbx-row\"><label>" + x[1] + " " + (x[0] === "probity" ? Math.round(fin(iv(key, v), v) * 100) : Math.round(fin(iv(key, v), v))) + "</label><input type=\"range\" min=\"" + x[2] + "\" max=\"" + x[3] + "\" step=\"" + x[4] + "\" value=\"" + esc(fin(iv(key, v), v)) + "\" data-sbx-in=\"pscale\" data-id=\"" + esc(id) + "\" data-k=\"" + x[0] + "\" aria-label=\"" + x[1] + "\"></div>"); });
    h.push("<div class=\"sbx-btns\">" + [["retire", "设为退休"], ["transfer", "调离"], ["investigate", "接受谈话"], ["active", "恢复任职"], ["dead", "去世"]].filter(function (x) { return n.status !== x[0]; }).map(function (x) { return d("status", { a: id, b: x[0] }, x[1], "sbx-btn" + (x[0] === "dead" ? " danger" : "")); }).join("") + "</div>");
    var tT = iv("ptier|" + id + "|||", n.tier || TIERS[0]), W = root.W_TITLES[tT], opts = W ? W.chiefs.concat(W.vice, W.depts) : [];
    h.push("</div><div class=\"sbx-panel\" style=\"margin-top:10px\"><b>仕途</b><div class=\"sbx-row\"><label>层级</label><select data-sbx-in=\"ptier\" data-id=\"" + esc(id) + "\" aria-label=\"层级\" style=\"" + selStyle() + "\">" + TIERS.map(function (t) { return "<option value=\"" + t + "\"" + (t === tT ? " selected" : "") + ">" + TIER_CN[t] + "</option>"; }).join("") + "</select></div><div class=\"sbx-row\"><label>职务</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + inp({ "sbx-in": "ptitle", id: id }, "text", " list=\"sbx-titles\" value=\"" + esc(iv("ptitle|" + id + "|||", n.title || "")) + "\" aria-label=\"职务\" style=\"" + inlineStyle() + "\"") + "<datalist id=\"sbx-titles\">" + opts.filter(function (t, i, s) { return t && s.indexOf(t) === i; }).map(function (t) { return "<option value=\"" + esc(t) + "\">"; }).join("") + "</datalist>" + d("post", { a: id }, "任命", "sbx-btn pri") + "</span></div>");
    h.push("<div class=\"sbx-row\"><label>加履历</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + inp({ "sbx-in": "tyear", id: id }, "number", " value=\"" + esc(iv("tyear|" + id + "|||", absYear())) + "\" placeholder=\"年份\" style=\"width:6.5em;" + inlineStyle() + "\" aria-label=\"履历年份\"") + inp({ "sbx-in": "ttitle", id: id }, "text", " value=\"" + esc(iv("ttitle|" + id + "|||", "")) + "\" placeholder=\"职务\" style=\"" + inlineStyle() + "\" aria-label=\"履历职务\"") + d("term", { a: id }, "加一条") + "</span></div>");
    var terms = (n.terms || []).slice(-6).reverse();
    h.push("<div class=\"sbx-note\">" + (terms.length ? terms.map(function (t) { return (absYear() - g.year + fin(t.y, 0)) + "年 " + esc(t.title); }).join(" · ") : "暂无履历") + "</div></div>");
    h.push("<div class=\"sbx-panel\" style=\"margin-top:10px\"><b>NPC 实验室</b><div class=\"sbx-note\">关系网 " + bondsOfPerson(id).length + " 层 · 记忆 " + ((n.mem || []).length + storyMem(id).length) + " 条 · 在办 " + plansOf(id).length + " 桩</div>");
    if (ui.cat === "relation") {
      var r = root.getRel(id);
      [["like", "好感"], ["trust", "信任"], ["fear", "畏惧"], ["favor", "人情"]].forEach(function (x) { var v = fin(r[x[0]], 0), key = ikey("rel", id, x[0]); h.push("<div class=\"sbx-row\"><label>" + x[1] + " " + Math.round(fin(iv(key, v), v)) + "</label><input type=\"range\" min=\"-100\" max=\"100\" step=\"1\" value=\"" + esc(fin(iv(key, v), v)) + "\" data-sbx-in=\"rel\" data-id=\"" + esc(id) + "\" data-k=\"" + x[0] + "\" aria-label=\"" + x[1] + "\"></div>"); });
      h.push(bondRowsHtml(id));
      h.push("<div class=\"sbx-row\" style=\"margin-top:10px\"><label>新建关系</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\"><select data-sbx-in=\"bOther\" data-id=\"" + esc(id) + "\" aria-label=\"对方\" style=\"" + selStyle() + ";flex:1;min-width:0\">" + persons("").filter(function (x) { return x.id !== id; }).slice(0, 60).map(function (x) { return "<option value=\"" + esc(x.id) + "\">" + esc(x.name) + (x.title ? " · " + esc(x.title) : "") + "</option>"; }).join("") + "</select><select data-sbx-in=\"bType\" data-id=\"" + esc(id) + "\" aria-label=\"关系类型\" style=\"" + selStyle() + "\">" + BOND_TYPES.map(function (t) { return "<option value=\"" + t + "\">" + BOND_NAME[t] + "</option>"; }).join("") + "</select>" + d("bondAdd", { a: id }, "建立") + "</span></div>");
      h.push("<div class=\"sbx-row\"><label>写入记忆</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "memText", id: id }, "text", " value=\"" + esc(iv("memText|" + id + "|||", "")) + "\" placeholder=\"他会记住的一句话\" style=\"" + inlineStyle() + "\" aria-label=\"记忆内容\"") + d("memAdd", { a: id }, "记住") + "</span></div>");
    }
    var mems = (n.mem || []).slice(0, 6).map(function (m) { return (m && (m.text || m.t)) || (typeof m === "string" ? m : ""); }).concat(storyMem(id).slice(0, 5).map(function (m) { return (m && (m.t || m.text)) || ""; })).filter(Boolean);
    h.push("<div class=\"sbx-note\"><b style=\"color:#27384B\">记忆</b><br>" + (mems.length ? mems.map(function (t) { return "· " + esc(t); }).join("<br>") : "还没有值得记的事") + "</div>");
    var plans = plansOf(id);
    h.push("<div class=\"sbx-note\"><b style=\"color:#27384B\">当前行动计划</b><br>" + (plans.length ? plans.map(function (t) { return "· " + esc(t); }).join("<br>") : "没有在办的谋划") + "</div>");
    var life = (n.lifeEv || []).slice(-5).reverse();
    h.push("<div class=\"sbx-note\"><b style=\"color:#27384B\">人生经历</b><br>" + (life.length ? life.map(function (e) { return "· " + (absYear() - g.year + fin(e.y, 0)) + "年 " + esc(e.label || e.title || e.t || ""); }).join("<br>") : "档案里还没有人生节点") + "</div></div>");
    return h.join("");
  }
  function bondRowsHtml(id) {
    var bs = bondsOfPerson(id);
    if (!bs.length) return "<div class=\"sbx-empty\">他和别人还没有关系</div>";
    return "<div class=\"sbx-list\" style=\"margin-top:8px\">" + bs.map(function (x) { var o = x.other || {}, nm = o.name || (x.b.a + "↔" + x.b.b), key = ikey("bondW", id, x.i); return "<div class=\"sbx-row\" style=\"margin:4px 0\"><label title=\"" + esc(nm) + "\" style=\"overflow:hidden;text-overflow:ellipsis;white-space:nowrap\">" + esc(nm) + "</label><span style=\"display:flex;gap:6px;align-items:center;flex-wrap:wrap\"><input type=\"range\" min=\"0\" max=\"1\" step=\"0.05\" value=\"" + esc(fin(iv(key, x.b.w), x.b.w, .5)) + "\" data-sbx-in=\"bondW\" data-id=\"" + esc(id) + "\" data-k=\"" + x.i + "\" aria-label=\"关系强度\" style=\"flex:1;min-width:80px\"><select data-sbx-in=\"bondType\" data-id=\"" + esc(id) + "\" data-k=\"" + x.i + "\" aria-label=\"关系类型\" style=\"" + selStyle() + ";font-size:12px;min-height:34px\">" + BOND_TYPES.map(function (t) { return "<option value=\"" + t + "\"" + (t === x.b.type ? " selected" : "") + ">" + BOND_NAME[t] + "</option>"; }).join("") + "</select>" + d("bondDel", { a: id, b: x.i }, "解除", "sbx-btn warn") + "</span></div>"; }).join("") + "</div>";
  }
  function playerMoneyHtml() {
    var g = G(), W = HX.wealth.ensure(g), cash = fin(W.cash, 0), dem = fin(W.demand, 0), net = (HX.wealth.netWorth ? HX.wealth.netWorth(g) : null);
    return "<div class=\"sbx-panel\" style=\"margin-bottom:10px;background:#fff\"><b>个人资金</b><dl class=\"sbx-kv\"><dt>现金</dt><dd>" + esc(cash.toFixed ? cash.toFixed(2) : cash) + "</dd><dt>活期</dt><dd>" + esc(dem.toFixed ? dem.toFixed(2) : dem) + "</dd>" + (net ? "<dt>净资产</dt><dd>" + esc(Math.round(typeof net === "object" ? fin(net.v, 0) : net)) + "</dd>" : "") + "</dl><div class=\"sbx-row\"><label>现金改为</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "cash" }, "number", " step=\"any\" value=\"" + esc(iv("cash||||", cash.toFixed ? cash.toFixed(2) : cash)) + "\" style=\"" + inlineStyle() + "\" aria-label=\"现金\"") + d("cash", {}, "改，记账") + "</span></div><div class=\"sbx-note\">资金改动走账本（加减都记一笔），不直接抹数字；房产、车辆、存款、债务在各自的页面里改更稳妥。</div></div>";
  }
  function entCreateHtml() {
    var g = G(), list = ((g.juris && g.juris.prov && g.juris.prov.list) || []).filter(function (x) { return !x.isNation; });
    return "<div class=\"sbx-row\" style=\"margin-top:10px\"><label>新建测试企业</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\"><select data-sbx-in=\"entProv\" aria-label=\"所在地\" style=\"" + selStyle() + ";flex:1;min-width:0\">" + list.slice(0, 40).map(function (x) { return "<option value=\"" + esc(x.name) + "\">" + esc(x.name) + "</option>"; }).join("") + "</select>" + inp({ "sbx-in": "entName" }, "text", " value=\"" + esc(iv("entName||||", "")) + "\" placeholder=\"企业名\" style=\"" + inlineStyle() + "\" aria-label=\"企业名\"") + inp({ "sbx-in": "entInd" }, "text", " value=\"" + esc(iv("entInd||||", "")) + "\" placeholder=\"行业（可空）\" style=\"" + inlineStyle() + "\" aria-label=\"行业\"") + d("entCreateGo", {}, "建") + "</span></div>";
  }
  function entSide(key) {
    var l = entOf(key); if (!l) return "<div class=\"sbx-empty\">找不到这家企业</div>";
    var en = l.en, h = "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>" + esc(en.name) + "</b><span class=\"sbx-tag" + (en.status === "bankrupt" ? " bad" : "") + "\">" + esc(en.status === "bankrupt" ? "已破产" : (en.sbxTest ? "测试企业" : "在营")) + "</span></div><dl class=\"sbx-kv\"><dt>所在地</dt><dd>" + esc(l.prov) + "</dd><dt>行业</dt><dd>" + esc(en.industry || "") + "</dd><dt>阶段</dt><dd>" + esc(en.stage || "") + "</dd></dl>";
    Object.keys(EN_FIELDS).forEach(function (f) { h += "<div class=\"sbx-row\"><label>" + EN_FIELDS[f] + "</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "ent", key: key, f: f }, "number", " step=\"any\" value=\"" + esc(fin(iv("ent||||" + f + "|" + key, en[f]), en[f], 0)) + "\" aria-label=\"" + EN_FIELDS[f] + "\" style=\"" + inlineStyle() + "\"") + d("entEdit", { a: key, b: f }, "改") + "</span></div>"; });
    h += "<div class=\"sbx-btns\">" + (en.status !== "bankrupt" ? d("entBankrupt", { a: key }, "让这家破产", "sbx-btn warn") : "") + d("entDel", { a: key }, en.sbxTest ? "删除测试企业" : "删除（正式企业，两次确认）", "sbx-btn danger") + "</div><div class=\"sbx-note\">" + (en.sbxTest ? "测试企业可以随时删。" : "正式企业删除要确认两次；删掉会带走它的用工与税收。") + "</div></div>";
    return h;
  }
  function timeHtml() {
    var g = G(), pk = has("paceKey") ? root.paceKey() : "", busy = queueBusy();
    return "<div class=\"sbx-row\"><label>现在是</label><span>" + absYear() + "年" + g.month + "月 · 第 " + fin(g.sched && g.sched.cur, 0) + "/" + root.monthCellsN() + " 格" + (busy ? " · 队列里 " + g.queue.length + " 件事" : "") + "</span></div>"
      + "<div class=\"sbx-row\"><label>改到</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + inp({ "sbx-in": "ty" }, "number", " value=\"" + esc(iv("ty||||", absYear())) + "\" style=\"width:6em;" + inlineStyle() + "\" aria-label=\"年\"") + "<span>年</span>" + inp({ "sbx-in": "tm" }, "number", " min=\"1\" max=\"12\" value=\"" + esc(iv("tm||||", g.month)) + "\" style=\"width:4.5em;" + inlineStyle() + "\" aria-label=\"月\"") + "<span>月</span>" + d("setDateGo", {}, "改日期", "sbx-btn", busy) + "</span></div>"
      + "<div class=\"sbx-row\"><label>推进</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + inp({ "sbx-in": "ffn" }, "number", " min=\"1\" max=\"120\" value=\"" + esc(iv("ffn||||", "6")) + "\" style=\"width:5em;" + inlineStyle() + "\" aria-label=\"月数\"") + "<span>个月</span>" + d("ffGo", {}, "按流程推进", "sbx-btn", busy) + "</span></div>"
      + "<div class=\"sbx-row\"><label>本月格数</label><span style=\"display:flex;gap:6px\">" + inp({ "sbx-in": "slotn" }, "number", " min=\"0\" max=\"" + root.monthCellsN() + "\" value=\"" + esc(fin(g.sched && g.sched.cur, 0)) + "\" style=\"width:5em;" + inlineStyle() + "\" aria-label=\"本月格数\"") + d("slotGo", {}, "改", "sbx-btn", busy) + "</span></div>"
      + "<div class=\"sbx-row\"><label>推进档位</label><span class=\"sbx-chips\">" + [["fine", "逐格"], ["month", "按月"], ["year", "按年"], ["full", "智能托管"]].map(function (s) { return d("pace", { a: s[0] }, s[1], "sbx-btn" + (pk === s[0] ? " pri" : "")); }).join("") + "</span></div>"
      + "<div class=\"sbx-row\"><label>自动推进</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + d("pause", {}, "暂停") + d("resume", {}, "恢复", "sbx-btn", busy) + "</span></div>"
      + "<div class=\"sbx-note\">推进前会自动备份一份整档；队列里有事件时不能改时间、推进或结算。</div>";
  }
  function presetsHtml() { return [["bossRetire", "领导退休"], ["npcLeave", "人物离职"], ["conflict", "利益冲突"], ["bankrupt", "企业破产"], ["crisis", "经济危机"], ["relShift", "关系变化"]].map(function (s) { return d("preset", { a: s[0], b: ui.sel || "" }, s[1]); }).join(""); }
  function ecreateHtml() {
    var g = G(), keys = Object.keys(g.stats || {}).concat(["safety", "economy", "petition"]), CN = { achievement: "政绩", integrity: "廉洁", competence: "能力", trust: "上级信任", popularity: "民意", peers: "人脉", health: "健康", family: "家庭", safety: "平安", economy: "经济", petition: "信访" };
    return "<div class=\"sbx-row\" style=\"margin-top:10px\"><label>测试事件</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\">" + inp({ "sbx-in": "evTitle" }, "text", " value=\"" + esc(iv("evTitle||||", "")) + "\" placeholder=\"标题\" style=\"" + inlineStyle() + "\" aria-label=\"事件标题\"") + inp({ "sbx-in": "evText" }, "text", " value=\"" + esc(iv("evText||||", "")) + "\" placeholder=\"正文（可空）\" style=\"" + inlineStyle() + "\" aria-label=\"事件正文\"") + "<select data-sbx-in=\"evStat\" aria-label=\"影响属性\" style=\"" + selStyle() + "\">" + keys.filter(function (k, i, s) { return s.indexOf(k) === i; }).map(function (k) { return "<option value=\"" + esc(k) + "\">" + esc(CN[k] || k) + "</option>"; }).join("") + "</select>" + inp({ "sbx-in": "evDelta" }, "number", " value=\"5\" style=\"width:5em;" + inlineStyle() + "\" aria-label=\"增减\"") + d("ecreateGo", {}, "排进队列", "sbx-btn pri") + "</span></div>";
  }
  function eventSide(id) {
    var e = root.cloneEvent(id); if (!e) return "<div class=\"sbx-empty\">找不到这个事件</div>";
    var h = "<div class=\"sbx-panel\"><div class=\"sbx-h\"><b>" + esc(e.title) + "</b><span class=\"sbx-tag\">" + esc(e.id) + "</span></div><div class=\"sbx-note\">" + esc(String(e.text || "").slice(0, 300)) + "</div><dl class=\"sbx-kv\"><dt>适用层级</dt><dd>" + esc((e.tier || []).join("、")) + "</dd><dt>条件</dt><dd>" + esc(e.cond ? "有（这里触发时不检查）" : "无") + "</dd><dt>选项</dt><dd>" + (e.choices || []).length + " 个</dd></dl>";
    (e.choices || []).forEach(function (c) { h += "<div class=\"sbx-note\">· <b>" + esc(c.t) + "</b>" + (c.d ? " — " + esc(c.d) : "") + (c.fx ? "<br><span style=\"opacity:.7\">效果：" + Object.keys(c.fx).map(function (k) { var f = c.fx[k]; return k + " " + (Array.isArray(f) ? (f[0] === f[1] ? f[0] : f[0] + "~" + f[1]) : JSON.stringify(f)); }).join("，") + "</span>" : "") + "</div>"; });
    h += "<div class=\"sbx-row\" style=\"margin-top:8px\"><label>指定人物</label><select data-sbx-in=\"evNpc\" aria-label=\"指定参与人物\" style=\"" + selStyle() + ";width:100%\"><option value=\"\">不指定</option>" + persons("").filter(function (n) { return !n.isPc; }).slice(0, 60).map(function (n) { return "<option value=\"" + esc(n.id) + "\">" + esc(n.name) + (n.title ? " · " + esc(n.title) : "") + "</option>"; }).join("") + "</select></div>";
    h += "<div class=\"sbx-btns\">" + d("fire", { a: id }, "排进事件队列", "sbx-btn pri") + "</div><div class=\"sbx-note\">事件照原样触发、照原样选；之后的世界反应都是真的。关掉这个面板就能看到事件卡。</div></div>";
    return h;
  }
  function saveHtml() {
    var g = G(), inSbx = sbxOn(), hasOld = inSbx ? false : sbxPeek(1);
    var h = inSbx ? "<div class=\"sbx-banner blue\">现在在沙盒档里。沙盒里的存读都走独立的沙盒存档，正式三档碰不到。</div>"
      : "<div class=\"sbx-banner\">在正式档里直接改，会改动当前这一局：每一步都能撤销，改前自动备份整份存档。想放心实验，先进沙盒档。</div>";
    h += "<div class=\"sbx-btns\">" + (inSbx ? d("exit", {}, "离开沙盒，回到正式档", "sbx-btn warn") : d("enter", {}, hasOld ? "接着上次的沙盒档" : "带着当前这一局进入沙盒档", "sbx-btn pri") + (hasOld ? d("enterFresh", {}, "用当前这一局重开沙盒", "sbx-btn warn") : "")) + "</div>";
    if (inSbx) h += "<div class=\"sbx-row\" style=\"margin-top:10px\"><label>带回正式档</label><span style=\"display:flex;gap:6px;flex-wrap:wrap\"><select data-sbx-in=\"copySlot\" aria-label=\"目标档\" style=\"" + selStyle() + ";flex:1\"><option value=\"1\">第 1 档</option><option value=\"2\">第 2 档</option><option value=\"3\">第 3 档</option></select>" + d("copyTo", {}, "覆盖过去（两次确认）") + "</span></div><div class=\"sbx-note\">带回去的这一局会标「用过沙盒」，之后在正式档里照常玩。</div>";
    var bl = backupList();
    h += "<div class=\"sbx-panel\" style=\"margin-top:10px;background:#fff\"><b>整份备份</b><div class=\"sbx-note\">每次修改前自动备份一份（保留最近 3 份，存在浏览器大容量库）。</div>" + d("backupNow", {}, "立即备份当前存档") + "<div class=\"sbx-list\" style=\"margin-top:8px\">" + bl.map(function (b) { return "<div class=\"sbx-row\" style=\"margin:4px 0\"><label>第 " + b.i + " 份</label><span style=\"display:flex;gap:8px;align-items:center;justify-content:space-between\"><span style=\"font-size:12px\">" + (b.meta ? esc(b.meta.label) + " · " + new Date(b.meta.t).toLocaleString() : "空") + "</span>" + (b.meta ? d("restore", { a: String(b.i) }, "恢复") : "") + "</span></div>"; }).join("") + "</div></div>";
    return h;
  }

  /* ---------- 输入桥：输入框先存起来，点按钮时带上 ---------- */
  function readInputs(scope) {
    var els = (scope || document).querySelectorAll("[data-sbx-in]");
    for (var i = 0; i < els.length; i++) { var el = els[i]; inputs[el.getAttribute("data-sbx-in") + "|" + (el.getAttribute("data-id") || "") + "|" + (el.getAttribute("data-k") || "") + "|" + (el.getAttribute("data-f") || "") + "|" + (el.getAttribute("data-key") || "")] = el.value; }
  }
  function val(k, id, kk, f, key) { return inputs[k + "|" + (id || "") + "|" + (kk || "") + "|" + (f || "") + "|" + (key || "")]; }
  function onInput(e) {
    var t = e.target; if (!t || !t.getAttribute) return;
    var k = t.getAttribute("data-sbx-in"); if (!k) return;
    inputs[k + "|" + (t.getAttribute("data-id") || "") + "|" + (t.getAttribute("data-k") || "") + "|" + (t.getAttribute("data-f") || "") + "|" + (t.getAttribute("data-key") || "")] = t.value;
    if (k === "q" || k === "eq" || k === "wq") {
      if (k === "q") ui.q = t.value.trim(); else if (k === "eq") ui.eq = t.value.trim(); else ui.wq = t.value.trim();
      var list = document.querySelector(".sbx-main [data-sbx-list]"), box = document.querySelector(".sbx-main .sbx-list");
      if (list) { var L = listRows(); list.innerHTML = rowHtml(L.rows, L.sel, L.kind).replace(/^<div[^>]*>/, "").replace(/<\/div>$/, ""); }
      else if (box && k === "wq") { try { root.render(); } catch (e) { } }
    } else if (k === "ptier") { inputs["ptitle|" + (t.getAttribute("data-id") || "") + "|||"] = ""; try { root.render(); } catch (e2) { } }
    else if (k === "persona" || k === "pscale" || k === "rel") {
      var lab = t.parentNode && t.parentNode.querySelector("label");
      if (lab) lab.textContent = lab.textContent.replace(/\s-?[\d.]+$/, " " + (k === "persona" ? Number(t.value).toFixed(2) : Math.round(t.value * (k === "pscale" && t.getAttribute("data-k") === "probity" ? 100 : 1))));
    }
  }
  function onChange(e) { var t = e.target; if (t && t.getAttribute && t.getAttribute("data-sbx-in") === "ptier") { inputs["ptitle|" + (t.getAttribute("data-id") || "") + "|||"] = ""; try { root.render(); } catch (e) { } } }
  function onClick(e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-sbx]") : null;
    if (!t || !document.querySelector(".scr-sbx")) return;
    if (t.disabled) return;
    var k = t.getAttribute("data-sbx"); readInputs(document);
    var a = t.getAttribute("data-a"), b = t.getAttribute("data-b"), c = t.getAttribute("data-c");
    if (k === "pedit") c = val("pf", a, "", b);
    else if (k === "post" && a !== "pc") { b = val("ptier", a) || b; c = (val("ptitle", a) || "").trim(); if (!c) { toast("写个职务"); return; } }
    else if (k === "post" && a === "pc") b = val("prank");
    else if (k === "term") { b = val("tyear", a) || b; c = (val("ttitle", a) || "").trim(); if (!c) { toast("履历写个职务"); return; } }
    else if (k === "tenure") a = val("tenure");
    else if (k === "cash") a = val("cash");
    else if (k === "entEdit") c = val("ent", "", "", b, a);
    else if (k === "entCreateGo") { k = "entCreate"; a = val("entProv"); b = (val("entName") || "").trim(); c = (val("entInd") || "").trim(); }
    else if (k === "setDateGo") { k = "setDate"; a = val("ty"); b = val("tm"); }
    else if (k === "ffGo") { k = "ff"; a = val("ffn"); }
    else if (k === "slotGo") { k = "slot"; a = val("slotn"); }
    else if (k === "ecreateGo") { k = "ecreate"; a = (val("evTitle") || "").trim(); b = val("evText"); c = (val("evStat") || "") + "|" + (val("evDelta") || "0"); }
    else if (k === "fire") b = val("evNpc") || b;
    else if (k === "bondAdd") { b = val("bOther", a); c = val("bType", a) || "ally"; }
    else if (k === "memAdd") b = (val("memText", a) || "").trim();
    else if (k === "copyTo") a = val("copySlot") || "1";
    else if (k === "preset" && (b === "pc" || !b)) b = ui.sel || "";
    else if (k === "weditGo") { k = "wedit"; a = t.getAttribute("data-p"); b = (document.querySelector("[data-sbx-num=\"wedit\"][data-p=\"" + a + "\"]") || {}).value; }
    act(k, a, b, c);
  }
  function onKey(e) { if (e.key === "Enter" && e.target && e.target.getAttribute && e.target.getAttribute("data-sbx-in") && e.target.tagName === "INPUT" && e.target.type !== "range") { var btn = e.target.parentNode && e.target.parentNode.querySelector("[data-sbx]"); if (btn) { e.preventDefault(); btn.click(); } } }
  function bind() {
    if (HX.console._bound) return; HX.console._bound = true;
    document.addEventListener("input", onInput, false);
    document.addEventListener("change", onChange, false);
    document.addEventListener("click", onClick, false);
    document.addEventListener("keydown", onKey, false);
  }

  HX.console = {
    CATS: CATS, CAT_NAME: CAT_NAME, WROOTS: WROOTS,
    screenHtml: function () { bind(); return screenHtml(); },
    act: function (k, a, b, c) { bind(); return act(k, a, b, c); },
    open: function () { try { root.openScreen("console"); } catch (e) { } },
    back: function () { if (ui.page === "detail") { ui.page = "list"; try { root.render(); } catch (e) { } return true; } return false; },
    sbxFlag: sbxFlag, sbxOn: sbxOn,
    hist: function () { syncHist(); return hist.map(function (o) { return { n: o.n, label: o.label, note: o.note, undone: !!o.undone, y: o.y, m: o.m, t: o.t, n_targets: affected(o) }; }); },
    backups: backupList,
    _ui: function () { return ui; }, _inputs: function () { return inputs; }, _setInputs: function (o) { inputs = o; }
  };
})(typeof window !== "undefined" ? window : this);
