/* 《红线之上》终极深度扩展 · 数据底座（UD core）
   独立 IIFE；通过 window.HX.ud 共享接口；不触碰全局主随机序列（自带盐值哈希随机）。
   持久化根对象：G.hxStrife（v=1），所有字段均可 JSON 序列化。 */
(function () {
  "use strict";
  var HX = window.HX = window.HX || {};
  var U = HX.ud = HX.ud || {};
  U.version = 1;

  U.fin = function (v, d) { var n = Number(v); return isFinite(n) ? n : (d === undefined ? 0 : d); };
  U.clamp = function (v, a, b) { v = U.fin(v, a); return v < a ? a : (v > b ? b : v); };
  U.esc = function (s) {
    if (typeof window.esc === "function") { try { return window.esc(s); } catch (e) { } }
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  U.g = function (name) { return typeof window[name] === "function" ? window[name] : null; };
  U.call = function (name, args, fb) {
    var f = U.g(name);
    if (!f) return fb;
    try { return f.apply(null, args || []); } catch (e) { return fb; }
  };

  // FNV-1a 32 位哈希 + mulberry32：与主随机序列完全隔离，保证可复现、不扰动世界生成
  U.hash = function (str) {
    var h = 0x811c9dc5, s = String(str);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  U.rng = function (salt) {
    var g = window.G || {};
    return mulberry32(U.hash((g.seed !== undefined ? g.seed : g.startYear || 1) + "|" + salt + "|" + U.absY() + "|" + U.ym()));
  };
  U.rand = function (salt) {
    var S = U.ensure(); if (!S) return U.rng(salt)();
    S.rndSeq = U.fin(S.rndSeq, 0) + 1;
    return U.rng(String(salt) + "#" + S.rndSeq)();
  };
  U.chance = function (p, salt) { return U.rand(salt) < p; };
  U.pick = function (arr, salt) {
    if (!arr || !arr.length) return undefined;
    return arr[Math.floor(U.rand(salt) * arr.length) % arr.length];
  };

  U.PC_ID = function () { return typeof window.PC_ID !== "undefined" ? window.PC_ID : "pc"; };
  U.isPcId = function (id) { return id !== undefined && id !== null && String(id) === String(U.PC_ID()); };
  U.ym = function () { var g = window.G || {}; return U.fin(g.year, 1) * 12 + U.fin(g.month, 1); };
  U.absY = function () {
    var g = window.G || {};
    if (typeof window.absYear === "function") { try { return window.absYear(); } catch (e) { } }
    return U.fin(g.startYear, 2000) + U.fin(g.year, 1) - 1;
  };

  // 错误留痕（不静默吞掉，也不让扩展模块故障打断主游戏）
  U.errors = [];
  U.noteErr = function (where, e) {
    U.errors.push({ where: String(where), msg: String(e && e.message || e), y: U.absY(), m: (window.G || {}).month || 1 });
    if (U.errors.length > 30) U.errors.shift();
    try { if (window.console && console.warn) console.warn("[HX.ud:" + where + "]", e); } catch (e2) { }
  };

  // 统一事件十类参与角色（对应指令 4.2：提出/参与/供料/传播/组织支持/执行/知情/被利用/获益/担风险）
  U.ROLES10 = [
    { k: "proposer", n: "提出计划者" },
    { k: "participant", n: "参与者" },
    { k: "evidenceProvider", n: "提供材料者" },
    { k: "spreader", n: "传播信息者" },
    { k: "orgBacker", n: "提供组织支持者" },
    { k: "executor", n: "实际执行者" },
    { k: "knower", n: "知情者" },
    { k: "exploited", n: "被利用者" },
    { k: "beneficiary", n: "获益者" },
    { k: "riskBearer", n: "风险承担者" }
  ];
  U.isTerminal = function (st) { return st === "resolved" || st === "expired" || st === "failed"; };

  // 统一持久化状态
  U.ensure = function () {
    var g = window.G;
    if (!g || !g.world) return null;
    var S = g.hxStrife;
    if (!S || typeof S !== "object" || S.v !== 1) S = g.hxStrife = { v: 1 };
    if (!S.events || typeof S.events !== "object") S.events = {};
    if (!Array.isArray(S.evOrder)) S.evOrder = [];
    if (!S.relLog || typeof S.relLog !== "object") S.relLog = {};
    if (!S.relFirsts || typeof S.relFirsts !== "object") S.relFirsts = {};
    if (!S.graceLedger || typeof S.graceLedger !== "object") S.graceLedger = {};
    if (!S.pcFirsts || typeof S.pcFirsts !== "object") S.pcFirsts = {};
    if (!S.powerSig || typeof S.powerSig !== "object") S.powerSig = {};
    if (!Array.isArray(S.powerChanges)) S.powerChanges = [];
    if (!S.notice || typeof S.notice !== "object") S.notice = { items: [], seq: 0 };
    if (!Array.isArray(S.notice.items)) S.notice.items = [];
    if (!S.conscience || typeof S.conscience !== "object") S.conscience = { acts: [], byPerson: {} };
    if (!Array.isArray(S.conscience.acts)) S.conscience.acts = [];
    if (!S.conscience.byPerson) S.conscience.byPerson = {};
    if (!S.stats || typeof S.stats !== "object") S.stats = { evCreated: 0, byKind: {} };
    if (!S.stats.byKind) S.stats.byKind = {};
    if (typeof S.seq !== "number") S.seq = 0;
    if (typeof S.rndSeq !== "number") S.rndSeq = 0;
    return S;
  };

  // 人物统一查询（支持 "pc" / npcId / 对象；死者归档后 findNpc 也能取到档案）
  U.personId = function (x) {
    if (x === undefined || x === null) return null;
    if (typeof x === "string") return U.isPcId(x) ? U.PC_ID() : x;
    if (x === window.G || x.isPc) return U.PC_ID();
    return x.id !== undefined && x.id !== null ? x.id : null;
  };
  U.personObj = function (x) {
    var g = window.G; if (!g) return null;
    var id = U.personId(x);
    if (id === null) return null;
    if (U.isPcId(id)) return g;
    if (x && typeof x === "object" && x.name && x.alive !== undefined) {
      // 若传进来的是活对象直接返回；若为 leadership 上的引用也兼容
      var live = U.call("findNpc", [id], null);
      return live || x;
    }
    return U.call("findNpc", [id], null) || null;
  };
  U.personName = function (x) {
    if (U.isPcId(U.personId(x))) { var g = window.G || {}; return g.pcName || "你"; }
    var n = U.personObj(x);
    return n && n.name ? n.name : (x ? String(x) : "某人");
  };
  U.isAliveActive = function (n) {
    return !!(n && n.alive !== false && n.status === "active");
  };

  // 有界非打扰提示队列（普通信息不弹 toast，只进风波档案摘要）
  U.pushNotice = function (item) {
    var S = U.ensure(); if (!S || !item) return null;
    S.notice.seq = U.fin(S.notice.seq, 0) + 1;
    var it = {
      id: "NT" + S.notice.seq,
      y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym(),
      kind: item.kind || "info",
      text: String(item.text || ""),
      evId: item.evId || null,
      people: item.people || []
    };
    S.notice.items.unshift(it);
    if (S.notice.items.length > 160) S.notice.items.length = 160;
    return it;
  };

  // 关系变化与关系史（每次变动留原因；首次里程碑单独写一次永不因窗口裁剪丢失）
  U.logRel = function (npcId, entry) {
    var S = U.ensure(); if (!S || !npcId) return null;
    entry = entry || {};
    var id = U.personId(npcId);
    if (!id) return null;
    S.relLog[id] = S.relLog[id] || [];
    var rec = {
      id: "RL" + (entry._noSeq ? (S.relSeq = U.fin(S.relSeq, 0) + 1) : (++S.seq)),
      y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym(),
      type: String(entry.type || "change"),
      title: String(entry.title || entry.type || "往来"),
      detail: String(entry.detail || ""),
      actor: entry.actor || null,
      evId: entry.evId || null,
      delta: entry.delta ? {
        like: U.fin(entry.delta.like, 0), trust: U.fin(entry.delta.trust, 0),
        favor: U.fin(entry.delta.favor, 0), fear: U.fin(entry.delta.fear, 0)
      } : null
    };
    S.relLog[id].unshift(rec);
    if (S.relLog[id].length > 80) S.relLog[id].length = 80;
    if (entry.firstKey) {
      S.relFirsts[id] = S.relFirsts[id] || {};
      if (!S.relFirsts[id][entry.firstKey]) {
        S.relFirsts[id][entry.firstKey] = { y: rec.y, m: rec.m, title: rec.title, detail: rec.detail };
      }
    }
    if (entry.graceDelta) {
      S.graceLedger[id] = U.fin(S.graceLedger[id], 0) + U.fin(entry.graceDelta, 0);
    }
    return rec;
  };
  U.relHistoryOf = function (npcId) { var S = U.ensure(); return (S && S.relLog[U.personId(npcId)] || []); };
  U.relFirstsOf = function (npcId) { var S = U.ensure(); return (S && S.relFirsts[U.personId(npcId)] || {}); };

  // 统一地修改 G.rel 并留下历史原因（带值域约束，与游戏原口径一致）
  U.touchRel = function (npcId, delta, reason, meta) {
    meta = meta || {};
    var id = U.personId(npcId);
    if (!id || U.isPcId(id)) return null;
    var rel = U.call("getRel", [id], null);
    if (!rel) return null;
    var before = { like: U.fin(rel.like, 0), trust: U.fin(rel.trust, 0), favor: U.fin(rel.favor, 0), fear: U.fin(rel.fear, 0) };
    delta = delta || {};
    if (delta.like) rel.like = U.clamp(before.like + delta.like, -100, 100);
    if (delta.trust) rel.trust = U.clamp(before.trust + delta.trust, 0, 100);
    if (delta.fear) rel.fear = U.clamp(before.fear + delta.fear, 0, 100);
    if (delta.favor) {
      var fmin = meta.favorMin !== undefined ? meta.favorMin : -10;
      rel.favor = U.clamp(before.favor + delta.favor, fmin, 10);
    }
    if (delta.known) rel.known = U.clamp(U.fin(rel.known, 0) + delta.known, 0, 100);
    var realDelta = {
      like: rel.like - before.like, trust: rel.trust - before.trust,
      favor: rel.favor - before.favor, fear: rel.fear - before.fear
    };
    return U.logRel(id, {
      type: meta.type || "relChange",
      title: meta.title || reason || "关系往来",
      detail: reason || "",
      evId: meta.evId || null,
      firstKey: meta.firstKey || null,
      graceDelta: meta.graceDelta || 0,
      delta: realDelta
    });
  };

  // 玩家自身的人性/选择史（第十部分预置底座：按对象与行为类型记录，不是单一道德值）
  U.logConscience = function (kind, targetId, text, evId) {
    var S = U.ensure(); if (!S) return null;
    var rec = { id: "CS" + (++S.seq), kind: String(kind || "choice"), target: targetId || null, text: String(text || ""), y: U.absY(), m: (window.G || {}).month || 1, evId: evId || null };
    S.conscience.acts.unshift(rec);
    if (S.conscience.acts.length > 400) S.conscience.acts.length = 400;
    if (targetId) {
      var bp = S.conscience.byPerson[targetId] = S.conscience.byPerson[targetId] || {};
      bp[kind] = U.fin(bp[kind], 0) + 1;
    }
    return rec;
  };
  U.logPcFirst = function (key, title, detail) {
    var S = U.ensure(); if (!S || S.pcFirsts[key]) return null;
    return (S.pcFirsts[key] = { key: key, title: String(title || key), detail: String(detail || ""), y: U.absY(), m: (window.G || {}).month || 1 });
  };

  // ---------------- 统一事件结构（第十一部分） ----------------
  function blankRoles() {
    var r = {};
    for (var i = 0; i < U.ROLES10.length; i++) r[U.ROLES10[i].k] = [];
    return r;
  }
  U.evGet = function (id) { var S = U.ensure(); return (S && S.events[id]) || null; };
  U.evList = function (fn) {
    var S = U.ensure(); if (!S) return [];
    var out = [];
    for (var i = S.evOrder.length - 1; i >= 0; i--) {
      var ev = S.events[S.evOrder[i]];
      if (ev && (!fn || fn(ev))) out.push(ev);
    }
    return out;
  };
  U.evNew = function (opts) {
    var S = U.ensure(); if (!S) return null;
    opts = opts || {};
    var id = "EV" + (++S.seq) + "-" + U.hash(String(opts.title || opts.kind || "ev") + "|" + S.seq).toString(36);
    var roles = blankRoles();
    if (opts.roles) {
      for (var rk in roles) {
        if (Object.prototype.hasOwnProperty.call(roles, rk) && Array.isArray(opts.roles[rk])) {
          var seen = {};
          opts.roles[rk].forEach(function (p) {
            var pid = U.personId(p);
            if (pid && !seen[pid]) { seen[pid] = 1; roles[rk].push(pid); }
          });
        }
      }
    }
    var people = [];
    (opts.people || []).forEach(function (p) { var pid = U.personId(p); if (pid && people.indexOf(pid) < 0) people.push(pid); });
    U.ROLES10.forEach(function (r) {
      roles[r.k].forEach(function (pid) { if (people.indexOf(pid) < 0) people.push(pid); });
    });
    var actions = (opts.actions || []).map(function (a, i) {
      a = a || {};
      return {
        id: String(a.id || ("a" + (i + 1))),
        label: String(a.label || "处置"),
        perm: a.perm !== undefined ? a.perm : null,
        minScore: a.minScore !== undefined ? a.minScore : 0,
        cost: a.cost || { energy: 0 },
        risk: U.clamp(a.risk !== undefined ? a.risk : 20, 0, 100),
        kind: a.kind || a.id || "act",
        once: !!a.once,
        usedYm: null
      };
    });
    var ev = {
      id: id,
      kind: String(opts.kind || "generic"),
      title: String(opts.title || "风波"),
      cause: String(opts.cause || ""),
      at: { y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym() },
      orgs: (opts.orgs || []).slice(),
      people: people,
      roles: roles,
      motives: opts.motives ? Object.assign({}, opts.motives) : {},
      known: (opts.known || []).slice(),           // 世上已公开/可见的事实描述
      unknown: (opts.unknown || []).slice(),       // 尚未被玩家掌握的线索（{k,text} 或字符串；UI 绝不直接渲染此数组）
      playerIntel: (opts.playerIntel || []).slice(), // 玩家实际掌握的信息（带来源与可信度）
      secret: opts.secret ? Object.assign({}, opts.secret) : {}, // 仅供模拟推演使用的底层参数
      evidenceIds: (opts.evidenceIds || []).slice(),
      evidence: [],
      status: "active",                            // active | paused | resolved | failed | expired
      stage: String(opts.stage || "start"),
      stageLog: [{ stage: String(opts.stage || "start"), y: U.absY(), m: (window.G || {}).month || 1, note: "事发" }],
      actions: actions,
      result: null,
      aftermath: [],
      history: [{ y: U.absY(), m: (window.G || {}).month || 1, type: "start", text: String(opts.cause || opts.title || "事情起了头") }],
      sched: opts.sched ? Object.assign({}, opts.sched) : {}, // { nextAt, expiresAt } 使用相对月序号 ym
      flags: opts.flags ? Object.assign({}, opts.flags) : {},
      playerRelated: !!opts.playerRelated,
      pastResults: []
    };
    ev.flags.startStage = ev.stage;
    S.events[id] = ev;
    S.evOrder.push(id);
    S.stats.evCreated = U.fin(S.stats.evCreated, 0) + 1;
    S.stats.byKind[ev.kind] = U.fin(S.stats.byKind[ev.kind], 0) + 1;
    return ev;
  };

  U.evHistory = function (evOrId, type, text) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return null;
    ev.history.push({ y: U.absY(), m: (window.G || {}).month || 1, type: String(type || "note"), text: String(text || "") });
    if (ev.history.length > 160) ev.history.splice(0, ev.history.length - 160);
    return ev;
  };
  U.evRole = function (evOrId, roleKey, person, motiveText) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    var pid = U.personId(person);
    if (!ev || !pid || !ev.roles[roleKey]) return false;
    if (ev.roles[roleKey].indexOf(pid) < 0) {
      ev.roles[roleKey].push(pid);
      if (ev.people.indexOf(pid) < 0) ev.people.push(pid);
      if (motiveText && !ev.motives[pid]) ev.motives[pid] = String(motiveText);
      U.evHistory(ev, "role", U.personName(pid) + "以「" + roleLabel(roleKey) + "」身份卷入");
      return true;
    }
    return false;
  };
  function roleLabel(k) {
    for (var i = 0; i < U.ROLES10.length; i++) if (U.ROLES10[i].k === k) return U.ROLES10[i].n;
    return k;
  }
  U.roleLabel = roleLabel;

  U.evStage = function (evOrId, nextStage, note) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev || !nextStage) return null;
    ev.stage = String(nextStage);
    var y = U.absY(), m = (window.G || {}).month || 1;
    ev.stageLog.push({ stage: ev.stage, y: y, m: m, note: String(note || "") });
    if (ev.stageLog.length > 60) ev.stageLog.splice(0, ev.stageLog.length - 60);
    U.evHistory(ev, "stage", (note ? note + "（阶段：" + ev.stage + "）" : "进入新阶段：" + ev.stage));
    return ev.stage;
  };

  // 玩家获知：把某条 unknown 事实转为带 provenance 的已知信息（绝不展示未获知的 unknown）
  U.evKnow = function (evOrId, key, text, src, cred) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return false;
    var k = key || ("t_" + U.hash(text || ""));
    for (var i = 0; i < ev.playerIntel.length; i++) {
      if (ev.playerIntel[i] && ev.playerIntel[i].k === k) {
        // 同一来源再次听到不重复刷屏；不同来源或新证据可提升可信度
        if (src && ev.playerIntel[i].src !== src) {
          ev.playerIntel[i].src = src;
          ev.playerIntel[i].cred = U.clamp(Math.max(U.fin(ev.playerIntel[i].cred, 50), U.fin(cred, 50)) + 8, 0, 100);
          U.evHistory(ev, "intel", "另一渠道印证了消息：" + (text || ev.playerIntel[i].text));
          return true;
        }
        return false;
      }
    }
    var uIdx = -1;
    for (var j = 0; j < ev.unknown.length; j++) {
      var u = ev.unknown[j];
      var uk = (u && typeof u === "object") ? u.k : ("u_" + U.hash(String(u)));
      if (uk === k || u === key) { uIdx = j; break; }
    }
    var content = text || (uIdx >= 0 && ev.unknown[uIdx] && ev.unknown[uIdx].text) || (typeof key === "string" ? key : "");
    if (uIdx >= 0) ev.unknown.splice(uIdx, 1);
    ev.playerIntel.push({
      k: k, text: String(content || ""),
      src: String(src || "耳闻"), cred: U.clamp(cred !== undefined ? cred : 60, 0, 100),
      y: U.absY(), m: (window.G || {}).month || 1
    });
    U.evHistory(ev, "intel", "你获知了一条消息：" + String(content || "").slice(0, 60));
    return true;
  };

  U.evPause = function (evOrId, reason) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev || ev.status !== "active") return false;
    ev.status = "paused";
    ev.flags.pausedYm = U.ym();
    U.evHistory(ev, "pause", String(reason || "事件暂缓推进"));
    return true;
  };
  U.evResume = function (evOrId) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev || ev.status !== "paused") return false;
    var now = U.ym(), pausedAt = U.fin(ev.flags.pausedYm, now), span = Math.max(0, now - pausedAt);
    // 暂停期间日程与期限一并顺延，不在暂停中偷偷过期
    if (ev.sched) {
      if (typeof ev.sched.nextAt === "number") ev.sched.nextAt += span;
      if (typeof ev.sched.expiresAt === "number") ev.sched.expiresAt += span;
    }
    delete ev.flags.pausedYm;
    ev.status = "active";
    U.evHistory(ev, "resume", span > 0 ? ("搁置了 " + span + " 个月后重新推进") : "事件恢复推进");
    return true;
  };
  U.evRestart = function (evOrId, reason) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return false;
    if (ev.result) { ev.pastResults.push(ev.result); if (ev.pastResults.length > 8) ev.pastResults.shift(); }
    delete ev.flags.pausedYm;
    ev.status = "active";
    ev.result = null;
    ev.stage = String(ev.flags.startStage || "start");
    ev.sched = {};
    ev.actions.forEach(function (a) { a.usedYm = null; });
    U.evHistory(ev, "restart", String(reason || "事件因新情况重新启动"));
    return true;
  };
  U.evInjectEvidence = function (evOrId, evidenceOrId, byId, note) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return false;
    var eid = (evidenceOrId && typeof evidenceOrId === "object") ? evidenceOrId.id : evidenceOrId;
    if (!eid) return false;
    var isObj = evidenceOrId && typeof evidenceOrId === "object";
    var already = ev.evidenceIds.indexOf(eid) >= 0;
    if (!already) ev.evidenceIds.push(eid);
    if (isObj && !ev.evidence.some(function (x) { return x && x.id === eid; })) {
      ev.evidence.push({ id: eid, label: String(evidenceOrId.label || evidenceOrId.kind || "材料"), cred: U.fin(evidenceOrId.cred, 50), kind: evidenceOrId.kind || "doc" });
    }
    if (byId) U.evRole(ev, "evidenceProvider", byId);
    U.evHistory(ev, "evidence", (already ? "再次核对材料" : "新材料进入案卷") + (note ? "：" + note : ""));
    return true;
  };
  U.evResolve = function (evOrId, result, aftermath) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return false;
    delete ev.flags.pausedYm;
    var code = result && result.code;
    ev.status = result && result.status ? result.status : (code === "failed" || code === "backfired" ? "failed" : "resolved");
    ev.result = Object.assign({ y: U.absY(), m: (window.G || {}).month || 1 }, result || {});
    var aft = Array.isArray(aftermath) ? aftermath : (result && result.aftermath) || [];
    aft.forEach(function (t) { ev.aftermath.push({ y: U.absY(), m: (window.G || {}).month || 1, text: String(t) }); });
    if (ev.aftermath.length > 60) ev.aftermath.splice(0, ev.aftermath.length - 60);
    U.evHistory(ev, "result", String((result && (result.text || result.label)) || "事情有了结果"));
    return true;
  };
  U.evExpire = function (evOrId, reason) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev || U.isTerminal(ev.status)) return false;
    delete ev.flags.pausedYm;
    ev.status = "expired";
    ev.result = { code: "expired", label: "不了了之", text: String(reason || "事情拖过了最要紧的关口，渐渐没人再提，成了一桩悬案。"), y: U.absY(), m: (window.G || {}).month || 1 };
    U.evHistory(ev, "expire", ev.result.text);
    return true;
  };

  // 事件月度驱动：处理到期（过期）与注册的按类结算器
  U._evTickers = [];
  U.onEventTick = function (kind, fn) { U._evTickers.push({ kind: kind, fn: fn }); };
  U.evMonthTick = function () {
    var S = U.ensure(); if (!S) return;
    var now = U.ym();
    U._evTickers.forEach(function (t) {
      U.evList(function (ev) { return ev.kind === t.kind && (ev.status === "active" || (t.tickPaused && ev.status === "paused")); })
        .forEach(function (ev) {
          try { t.fn(ev, U); } catch (e) { U.noteErr("evTick:" + t.kind, e); }
        });
    });
    U.evList(function (ev) { return ev.status === "active"; }).forEach(function (ev) {
      if (ev.sched && typeof ev.sched.expiresAt === "number" && now >= ev.sched.expiresAt) {
        U.evExpire(ev, ev.sched.expireText || "这件事拖得太久，时机一过，各方都不再追究，档案里只留下几页泛黄的记录。");
      }
    });
  };

  // 有界维护：与玩家相关的已完结事件与所有进行中事件永不驱逐；普通陈年旧事优先归档裁剪
  U.maintain = function () {
    var S = U.ensure(); if (!S) return;
    var ids = S.evOrder.filter(function (id) { return !!S.events[id]; });
    S.evOrder = ids;
    var MAX_EV = 320;
    if (ids.length > MAX_EV) {
      var removable = ids.filter(function (id) {
        var ev = S.events[id];
        return ev && !ev.playerRelated && U.isTerminal(ev.status);
      }).sort(function (a, b) { return (S.events[a].at.ym || 0) - (S.events[b].at.ym || 0); });
      var toDrop = Math.min(removable.length, ids.length - MAX_EV);
      for (var i = 0; i < toDrop; i++) { delete S.events[removable[i]]; }
      var dropSet = {};
      removable.slice(0, toDrop).forEach(function (id) { dropSet[id] = 1; });
      S.evOrder = ids.filter(function (id) { return !dropSet[id]; });
    }
    for (var id in S.relLog) {
      if (Object.prototype.hasOwnProperty.call(S.relLog, id) && S.relLog[id] && S.relLog[id].length > 80) S.relLog[id].length = 80;
    }
  };

  // 安全的全局函数链式包装（不使用 wrapGlobal 以免撞上 _v9wrapped 拒包规则）
  // before 返回 false → 跳过原函数（结果 undefined）；返回 {__udStop:true, ret:X} → 跳过原函数且以 X 为结果
  // after 返回非 undefined 时覆盖返回值
  U.wrap = function (name, before, after) {
    var orig = window[name];
    if (typeof orig !== "function" || orig.__udWrapped) return false;
    function wrapped() {
      var args = arguments, r, stop = false;
      if (before) {
        try {
          var b = before.apply(this, args);
          if (b === false) { stop = true; r = undefined; }
          else if (b && typeof b === "object" && b.__udStop) { stop = true; r = b.ret; }
        } catch (e) { U.noteErr(name + ":before", e); }
      }
      if (!stop) r = orig.apply(this, args);
      if (after) {
        try {
          var a = after.call(this, r, args);
          if (a !== undefined) r = a;
        } catch (e2) { U.noteErr(name + ":after", e2); }
      }
      return r;
    }
    wrapped.__udWrapped = true;
    wrapped.__udOrig = orig;
    window[name] = wrapped;
    return true;
  };

  // 模块月度钩子注册表
  U._monthFns = [];
  U.onMonth = function (fn) { if (typeof fn === "function") U._monthFns.push(fn); };
  U.tickMonth = function () {
    if (!window.G || !window.G.world) return;
    U.ensure();
    U._monthFns.forEach(function (fn) { try { fn(U); } catch (e) { U.noteErr("onMonth", e); } });
    U.evMonthTick();
    U.maintain();
  };
})();
