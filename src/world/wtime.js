(function (root) {
  "use strict";
  /* HX.wtime —— 北京时间绝对游标与确定性调度器（世界生态升级 阶段一）
     口径：游戏内只有 G.year(相对开局年)/G.month/G.sched.cur，没有 day/hour。
     这里用 Date.UTC(y, m-1, d, hh, mm) 编码「北京时间墙面时刻」（读写一律 getUTC*），
     公历年份由 absBase()+G.year-1 推导，绝不用固定 HX.DAY0。
     任务由注册的 provider 按时间窗生成纯数据描述 + 闭包回调，done 只存 key->时间戳，
     可随 G.wsim 序列化，支持槽位推进、月度推进、年报结算、观世快推与跨时段追赶不重复。 */

  if (!root.HX) root.HX = {};
  var PROVIDERS = [];
  var _installed = false;
  var DAY = 86400000;

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function ms(y, m, d, hh, mm) { return Date.UTC(fin(y, 2000), fin(m, 1) - 1, fin(d, 1), fin(hh, 0), fin(mm, 0)); }
  function baseY(G) {
    G = G || root.G;
    try { if (typeof root.absBase === "function") return root.absBase(); } catch (e) { }
    return (G && G.startYear) ? G.startYear : 2000;
  }
  function absYOf(G) {
    G = G || root.G;
    try { if (G && typeof root.absYear === "function") return root.absYear(); } catch (e) { }
    return baseY(G) + (fin(G && G.year, 1) - 1);
  }
  function fmt(msVal) {
    var dt = new Date(msVal);
    var hh = dt.getUTCHours(), mm = dt.getUTCMinutes();
    function p2(x) { return x < 10 ? "0" + x : "" + x; }
    var ay = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return { ay: ay, m: m, d: d, hh: hh, mm: mm, time: p2(hh) + ":" + p2(mm), text: ay + "-" + p2(m) + "-" + p2(d) + " " + p2(hh) + ":" + p2(mm) };
  }
  function relYear(ay, G) { return ay - baseY(G) + 1; }
  function calOf(msVal, G) {
    var f = fmt(msVal);
    return { ay: f.ay, year: relYear(f.ay, G), month: f.m, day: f.d, time: f.time, text: f.text };
  }
  function cursorText(G) {
    G = G || root.G; if (!G) return "未开局";
    var f = fmt(ensure(G).cursor);
    return f.ay + " 年 " + f.m + " 月";
  }

  function ensure(G) {
    G = G || root.G; if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var S = G.wsim.wt;
    if (!S || typeof S !== "object" || Array.isArray(S)) S = G.wsim.wt = {};
    if (typeof S.cursor !== "number" || !isFinite(S.cursor) || S.cursor <= 0) S.cursor = ms(baseY(G), 1, 1, 6, 0);
    if (!S.done || typeof S.done !== "object" || Array.isArray(S.done)) S.done = {};
    if (!S.once || typeof S.once !== "object" || Array.isArray(S.once)) S.once = {};
    if (!Array.isArray(S.errs)) S.errs = [];
    if (!Array.isArray(S.log)) S.log = [];
    if (!S.seq) S.seq = 0;
    return S;
  }

  function register(fn) {
    if (typeof fn === "function" && PROVIDERS.indexOf(fn) < 0) PROVIDERS.push(fn);
    return PROVIDERS.length;
  }

  function guardOnce(G, key) {
    var S = ensure(G); if (!S) return true;
    if (S.once[key]) return true;
    S.once[key] = Date.now ? 1 : 1;
    var ks = Object.keys(S.once);
    if (ks.length > 3000) { for (var i = 0; i < ks.length - 2000; i++) delete S.once[ks[i]]; }
    return false;
  }
  function isDone(G, key) { var S = ensure(G); return !!(S && S.done[key] !== undefined); }
  function markDone(G, key) { var S = ensure(G); if (S && S.done[key] === undefined) S.done[key] = S.cursor; }

  function tasksBetween(G, fromMs, toMs) {
    var out = [], seen = {};
    for (var i = 0; i < PROVIDERS.length; i++) {
      var list = null;
      try { list = PROVIDERS[i](fromMs, toMs, G) || []; } catch (eP) { continue; }
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (!t || !t.key || typeof t.at !== "number" || typeof t.fn !== "function") continue;
        if (t.at <= fromMs || t.at > toMs) continue;
        if (seen[t.key]) continue;
        seen[t.key] = 1;
        out.push(t);
      }
    }
    out.sort(function (a, b) { return (a.at - b.at) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0); });
    return out;
  }

  function catchUp(G, targetMs, reason) {
    G = G || root.G; if (!G) return { ran: 0, errs: 0 };
    var S = ensure(G);
    if (S._running || targetMs <= S.cursor) return { ran: 0, cursor: S.cursor, errs: S.errs.length };
    S._running = true;
    var ran = 0;
    try {
      var tasks = tasksBetween(G, S.cursor, targetMs);
      for (var i = 0; i < tasks.length; i++) {
        var t = tasks[i];
        if (t.at > targetMs) break;
        if (S.done[t.key] !== undefined) continue;
        if (t.at > S.cursor) S.cursor = t.at;
        S.done[t.key] = t.at;
        try {
          t.fn(G, t, calOf(t.at, G));
        } catch (e) {
          if (S.errs.length < 60) S.errs.push({ key: t.key, at: fmt(t.at).text, err: String(e && (e.stack || e.message) || e).slice(0, 260) });
        }
        S.log.push({ key: t.key, at: t.at, text: fmt(t.at).text, label: String(t.label || t.key).slice(0, 80) });
        ran++;
      }
      S.cursor = targetMs;
      /* 清理 400 天以前的 done 时间戳：游标只前进不后退，旧键永远不会再触发 */
      var cut = targetMs - 400 * DAY, ks = Object.keys(S.done);
      for (var k = 0; k < ks.length; k++) { var v = S.done[ks[k]]; if (typeof v === "number" && v < cut) delete S.done[ks[k]]; }
      if (S.log.length > 80) S.log.splice(0, S.log.length - 80);
    } finally {
      S._running = false;
    }
    return { ran: ran, cursor: S.cursor, errs: S.errs.length, reason: reason || "" };
  }

  /* 把当前游戏状态换算为北京墙面时刻目标：槽位在当月内按 12 格（或 shortMonth 格）线性展开 */
  function stateTargetMs(G) {
    G = G || root.G; if (!G) return 0;
    var ay = absYOf(G), m = Math.max(1, Math.min(12, fin(G.month, 1)));
    var cells = 12;
    try { if (typeof root.monthCellsN === "function") cells = root.monthCellsN(); } catch (e) { }
    if (cells < 1) cells = 12;
    var cur = (G.sched && typeof G.sched.cur === "number") ? G.sched.cur : 0;
    if (m === 1 && cur >= cells) return ms(ay, 1, 1, 23, 0); /* 跨年结算后尚未开 1 月时段的窗口 */
    if (cur < 0) cur = 0;
    var t0 = ms(ay, m, 1, 0, 0), t1 = ms(ay, m + 1, 1, 0, 0);
    var c = Math.min(cells - 1, cur);
    var t = t0 + Math.floor(((c + 1) / cells) * (t1 - t0)) - 60000;
    return Math.min(t, t1 - 60000);
  }
  function syncNow(reason) {
    var G = root.G; if (!G || !ensure(G)) return { ran: 0 };
    return catchUp(G, stateTargetMs(G), reason || "sync");
  }

  function wrap(name, onAfter, skipBefore) {
    var fn = root[name];
    if (typeof fn !== "function") return false;
    if (fn.__hxWt) return true;
    var wrapped = function () {
      var skip = false;
      if (skipBefore) { try { skip = skipBefore.apply(this, arguments); } catch (eB) { } }
      if (skip) {
        var r0 = (onAfter && onAfter.retOnSkip) ? null : undefined;
        try { syncNow("skip:" + name); } catch (eS0) { }
        return r0;
      }
      var out = fn.apply(this, arguments);
      try { if (onAfter) onAfter(out); } catch (eA) { try { var S = ensure(root.G); if (S && S.errs.length < 60) S.errs.push({ key: "hook:" + name, at: cursorText(root.G), err: String(eA && eA.message || eA) }); } catch (e2) { } }
      return out;
    };
    wrapped.__hxWt = true;
    wrapped.__origWt = fn;
    root[name] = wrapped;
    return true;
  }

  function install() {
    wrap("advanceSlot", function () { syncNow("advanceSlot"); });
    wrap("advanceMonth", function () { syncNow("advanceMonth"); });
    wrap("yearEnd", function () {
      var G = root.G; if (!G) return;
      var ayCur = absYOf(G); /* yearEnd 时 G.year 已加一，ayCur 是新历元年 */
      catchUp(G, ms(ayCur, 1, 1, 23, 0), "yearEnd");
    });
    wrap("confirmYear", function () { syncNow("confirmYear"); });
    wrap("startNewYearMonth", null, function () {
      var G = root.G; if (!G) return false;
      return guardOnce(G, "snym:" + fin(G.year, 0));
    });
    _installed = true;
    return true;
  }

  /* 新年开场存档补建：读档后继续游戏或新开一局时确保游标不落后于当前日程位置 */
  function alignOnLoad(G) {
    G = G || root.G; if (!G) return false;
    var S = ensure(G);
    var st = stateTargetMs(G);
    /* 读档时不把游标往回拨，只在游标为空或明显落后于当前状态时补齐（已 done 的不重复） */
    if (st > S.cursor) catchUp(G, st, "load");
    return true;
  }

  root.HX.wtime = {
    ms: ms, fmt: fmt, calOf: calOf, relYear: relYear, absYOf: absYOf,
    ensure: ensure, register: register, catchUp: catchUp, syncNow: syncNow,
    tasksBetween: tasksBetween, stateTargetMs: stateTargetMs,
    cursorText: cursorText, cursor: function (G) { var S = ensure(G); return S ? S.cursor : 0; },
    guardOnce: guardOnce, isDone: isDone, markDone: markDone,
    install: install, alignOnLoad: alignOnLoad,
    providerCount: function () { return PROVIDERS.length; },
    installed: function () { return _installed; }
  };

  try { install(); } catch (eI) { }
})(typeof window !== "undefined" ? window : globalThis);
