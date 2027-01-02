(function (root) {
  "use strict";
  /* HX.speech —— 公开讲话、最高领导人新年贺词与多级新年政治活动（世界生态升级 阶段一）
     原则：
     1) 全文权威存 G.wsim.speech.docs（国家级与玩家讲话永久全文；普通地方 NPC 讲话超期只压缩正文保留题录与目标）；
     2) 所有讲话严格读既有账本（juris/prov/city/county/town、macro、policy、live、projects、policy.snapshot），
        差经济、灾害与事故如实写进问题段，绝不空喊一片大好；
     3) 传播按讲话人层级分级：地方讲话只在本级与选择性上级媒体刊发，不上全国头条；
     4) 调度挂 HX.wtime（北京时间游标），固定节点按真实公历日期落章，快推不漏、同年不重复。 */

  if (!root.HX) root.HX = {};
  function G_() { return root.G || null; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function r1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function r2(v) { return Math.round(fin(v, 0) * 100) / 100; }
  function h32(s) {
    s = String(s === undefined || s === null ? "" : s);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seedStr) {
    var s = (h32(seedStr) || 1) >>> 0;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }
  function pickSeed(arr, seedStr) { return arr && arr.length ? arr[h32(seedStr) % arr.length] : ""; }
  function yi(v) { var n = Math.round(fin(v, 0) * 10) / 10; return n.toLocaleString("zh-CN", { maximumFractionDigits: 1 }); }
  function wanHu(v) { var n = fin(v, 0); return n >= 10000 ? ((Math.round(n / 100) / 100).toLocaleString("zh-CN", { maximumFractionDigits: 2 }) + " 亿户") : ((Math.round(n * 10) / 10).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 万户"); }
  function wanToYi(vWan) { return yi(fin(vWan, 0) / 10000); }

  var STYLES = {
    pragmatic: { n: "务实平实", tag: "少讲套话、多摆实事与账目" },
    steady: { n: "稳健厚重", tag: "讲大局、讲节奏、讲底线" },
    fiery: { n: "激昂动员", tag: "有号召力、重奋斗与担当" },
    scholarly: { n: "理性分析", tag: "重数据比较、结构逻辑与约束条件" },
    stern: { n: "从严要求", tag: "直面差距、点名责任、强调执行" }
  };
  var STYLE_KEYS = ["pragmatic", "steady", "fiery", "scholarly", "stern"];

  var SPEECH_TYPES = [
    { k: "newyear", name: "新年贺词 / 新年致辞", short: "新年致辞", window: "12 月—次年 1 月", gateDesc: "乡镇长及以上正职（或副国级以上）", impBase: 2 },
    { k: "spring", name: "春节团拜致辞", short: "春节致辞", window: "1—2 月", gateDesc: "乡镇长及以上正职", impBase: 2 },
    { k: "national_day", name: "国庆讲话", short: "国庆讲话", window: "9—10 月", gateDesc: "县长（区长）及以上职务", impBase: 2 },
    { k: "work_report", name: "政府工作报告", short: "工作报告", window: "12 月—次年 3 月", gateDesc: "政府正职（镇长/区长/市长/省长/总理）", impBase: 3 },
    { k: "economy", name: "经济工作讲话", short: "经济工作", window: "全年（经济工作节点）", gateDesc: "县处级副职及以上（含分管发改、工信财政副职）", impBase: 2 },
    { k: "project_start", name: "重点项目开工讲话", short: "项目开工", window: "手上有在建/拟开工项目时", gateDesc: "副科级及以上且名下有未竣工项目", impBase: 2 },
    { k: "project_done", name: "重点项目竣工讲话", short: "项目竣工", window: "名下项目竣工一年内", gateDesc: "副科级及以上且名下有已竣工项目", impBase: 2 },
    { k: "interview", name: "媒体专访 / 记者会答问", short: "媒体采访", window: "全年", gateDesc: "副科级及以上职务", impBase: 2 },
    { k: "article", name: "公开署名文章", short: "署名文章", window: "全年", gateDesc: "县处级副职及以上", impBase: 2 },
    { k: "inaugural", name: "履新讲话", short: "履新讲话", window: "履新一年以内", gateDesc: "副科级及以上且任现职未满一年", impBase: 2 },
    { k: "farewell", name: "离任告别讲话", short: "告别讲话", window: "任期两年以上或临近退休", gateDesc: "乡镇长及以上正职且任期≥2年或年满58岁", impBase: 2 }
  ];
  function typeDef(k) { for (var i = 0; i < SPEECH_TYPES.length; i++) if (SPEECH_TYPES[i].k === k) return SPEECH_TYPES[i]; return null; }

  function isChief(rank) {
    try { if (typeof root.isChiefRank === "function") return !!root.isChiefRank(rank); } catch (e) { }
    try { var d = (root.ROLES && root.ROLES[rank] && root.ROLES[rank].duty) || ""; return /全面工作|统揽|代表国家/.test(d); } catch (e2) { return false; }
  }
  function isGovChief(rank) {
    if (rank === 12 || rank === 13 || rank === 14) return true;
    try { var d = (root.ROLES && root.ROLES[rank] && root.ROLES[rank].duty) || ""; return /主持.*政府全面工作/.test(d); } catch (e) { return false; }
  }
  function inWin(typeKey, m) {
    if (typeKey === "newyear") return m === 12 || m === 1;
    if (typeKey === "spring") return m === 1 || m === 2;
    if (typeKey === "national_day") return m === 9 || m === 10;
    if (typeKey === "work_report") return m === 12 || m <= 3;
    return true;
  }

  function playerLevelInfo(G) {
    var rank = fin(G.rank, 0);
    var selfs = { prov: [], city: [], county: [], town: [] };
    try {
      ["prov", "city", "county", "town"].forEach(function (t) {
        var l = (G.juris && G.juris[t] && G.juris[t].list) || [];
        for (var i = 0; i < l.length; i++) if (l[i] && l[i].self) selfs[t].push(l[i].name);
      });
    } catch (e) { }
    var prov = selfs.prov[0] || (root.WORLD && root.WORLD.province) || "东澜省";
    var city = selfs.city[0] || (root.WORLD && root.WORLD.city) || "";
    var county = selfs.county[0] || (root.WORLD && root.WORLD.county) || "";
    var town = selfs.town[0] || (root.WORLD && root.WORLD.town) || "";
    var lvl = "town";
    if (rank >= 13) lvl = "national";
    else if (rank >= 9) lvl = "national"; /* 部委与政务院领导讲话按国家层面媒体体系播发 */
    else if (rank >= 7) lvl = "prov";
    else if (rank >= 5) lvl = "city";
    else if (rank >= 3) lvl = "county";
    else lvl = "town";
    var place = "", title = "";
    try { place = root.placeOf ? root.placeOf(rank) : ""; } catch (e) { }
    try { title = root.titleOf ? root.titleOf(rank) : ""; } catch (e2) { }
    return {
      level: lvl, rank: rank, prov: prov, city: city, county: county, town: town,
      place: place, title: title, name: G.pcName || "玩家", orgPlace: place
    };
  }

  function canSpeak(typeKey, G) {
    G = G || G_(); if (!G) return { ok: false, why: "尚未开局" };
    var t = typeDef(typeKey); if (!t) return { ok: false, why: "未知的讲话类型" };
    var rank = fin(G.rank, 0), m = fin(G.month, 1);
    var pl = playerLevelInfo(G);
    var ok = false, why = t.gateDesc;
    switch (typeKey) {
      case "newyear": ok = (rank >= 2 && isChief(rank)) || rank >= 13; why = "新年贺词需乡镇长及以上正职或国家领导人职务（当前：" + pl.title + "）"; break;
      case "spring": ok = rank >= 2 && isChief(rank); why = "春节团拜致辞需正职领导职务（当前：" + pl.title + "）"; break;
      case "national_day": ok = rank >= 4; why = "国庆讲话需县长（区长）及以上职务（当前：" + pl.title + "）"; break;
      case "work_report": ok = isGovChief(rank); why = "政府工作报告须由政府正职发表（当前：" + pl.title + "）"; break;
      case "economy": ok = rank >= 3; why = "经济工作讲话需县处级副职及以上或分管经济副职（当前：" + pl.title + "）"; break;
      case "project_start":
        ok = rank >= 1 && ((G.projects || []).filter(function (p) { return p && !p.done; }).length > 0);
        if (rank < 1) why = "项目开工讲话需副科级及以上职务"; else why = "当前名下没有在建或待开工项目（可在政务项目中推进后再讲）";
        break;
      case "project_done":
        ok = rank >= 1 && ((G.projects || []).filter(function (p) { return p && p.done; }).length > 0);
        if (rank < 1) why = "项目竣工讲话需副科级及以上职务"; else why = "当前名下近一年没有已竣工项目（竣工后再来讲）";
        break;
      case "interview": ok = rank >= 1; why = "媒体采访需副科级及以上职务（一级科员暂不安排专访）"; break;
      case "article": ok = rank >= 3; why = "公开署名文章需县处级副职及以上（当前：" + pl.title + "）"; break;
      case "inaugural":
        var yp = 0; try { yp = typeof root.yearsInPost === "function" ? root.yearsInPost() : (G.tenure || 0); } catch (e) { yp = G.tenure || 0; }
        ok = rank >= 1 && yp <= 1; why = "履新讲话限履新一年内（任现职已 " + yp + " 年）";
        break;
      case "farewell": ok = rank >= 2 && ((G.tenure || 0) >= 2 || fin(G.age, 0) >= 58); why = "告别讲话需正职且任期两年以上或年满 58 岁"; break;
    }
    if (ok && !inWin(typeKey, m)) { ok = false; why = "当前是 " + m + " 月，不在「" + t.name + "」发表窗口（" + t.window + "）内"; }
    return { ok: ok, why: ok ? "符合条件 · " + t.window : why, label: t.name, win: t.window };
  }

  function allowedTypes(G) {
    return SPEECH_TYPES.filter(function (t) { return canSpeak(t.k, G).ok; });
  }
  function anyAllowed(G) {
    G = G || G_(); if (!G) return false;
    try { return allowedTypes(G).length > 0; } catch (e) { return false; }
  }

  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    if (!G.wsim.pkeep || typeof G.wsim.pkeep !== "object" || Array.isArray(G.wsim.pkeep)) G.wsim.pkeep = {};
    var S = G.wsim.speech;
    if (!S || typeof S !== "object" || Array.isArray(S)) S = G.wsim.speech = {};
    if (typeof S.seq !== "number") S.seq = 0;
    if (!Array.isArray(S.list)) S.list = [];
    if (!S.docs || typeof S.docs !== "object" || Array.isArray(S.docs)) S.docs = {};
    if (!Array.isArray(S.docOrder)) S.docOrder = [];
    if (!Array.isArray(S.localOrder)) S.localOrder = [];
    if (!S.ui || typeof S.ui !== "object") S.ui = { tab: "hall", docId: "", nyYear: 0, arcQ: null };
    return S;
  }

  /* ---------- 真实数据底稿 ---------- */
  function provList(G) {
    try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; }
  }
  function rowByName(list, name) {
    if (!name) return null;
    for (var i = 0; i < (list || []).length; i++) if (list[i] && list[i].name === name) return list[i];
    var short = String(name).replace(/(省|市|区|县)$/, "");
    for (var j = 0; j < (list || []).length; j++) if (list[j] && String(list[j].name).replace(/(省|市|区|县)$/, "") === short) return list[j];
    return null;
  }
  function jurisRow(G, tier, name) {
    try { return rowByName((G.juris && G.juris[tier] && G.juris[tier].list) || [], name); } catch (e) { return null; }
  }

  function buildScope(G, kind, regionName, subName) {
    var prow = rowByName(provList(G), regionName || (root.WORLD && root.WORLD.province)) || provList(G)[0];
    var pName = prow ? prow.name : (regionName || "东澜省");
    var label = pName, r = prow, level = "prov", city = "", county = "", town = "";
    if (kind === "national") {
      level = "national"; label = "全国"; r = null;
    } else if (kind === "city") {
      level = "city"; city = subName || city || "";
      var cr = jurisRow(G, "city", city);
      if (cr) { r = cr; label = cr.name; } else { level = "prov"; label = pName; }
      if (/市$/.test(pName) && label === pName) city = pName;
    } else if (kind === "county") {
      level = "county"; county = subName || "";
      var cor = jurisRow(G, "county", county);
      if (cor) { r = cor; label = cor.name; } else { level = "city"; label = city || pName; }
      if (!city) {
        var crows = (G.juris && G.juris.city && G.juris.city.list) || [];
        for (var i = 0; i < crows.length; i++) { if (crows[i] && label === crows[i].name) city = crows[i].name; }
      }
    } else if (kind === "town") {
      level = "town"; town = subName || "";
      var tr = jurisRow(G, "town", town);
      if (tr) { r = tr; label = tr.name; } else { level = "county"; label = county || pName; }
    }
    return { level: level, kind: kind, prov: pName, provRow: prow, row: r, label: label, city: city, county: county, town: town, shortName: String(label).replace(/(省|市|区|县)$/, "") };
  }

  function playerScope(G, lvlOverride) {
    var pl = playerLevelInfo(G);
    var lvl = lvlOverride || pl.level;
    if (lvl === "national") return buildScope(G, "national", pl.prov);
    if (lvl === "prov") return buildScope(G, "prov", pl.prov);
    if (lvl === "city") return buildScope(G, "city", pl.prov, pl.city);
    if (lvl === "county") return buildScope(G, "county", pl.prov, pl.county);
    return buildScope(G, "town", pl.prov, pl.town || pl.county);
  }

  function dossier(G, scope, isPc) {
    try { if (root.HX.macro && HX.macro.ensure) HX.macro.ensure(G); } catch (eM) { }
    var nat = G.macro && G.macro.nation || {};
    var isNat = scope.level === "national" || scope.level === "ministry";
    var r = scope.row || scope.provRow;
    var rows = provList(G);
    var ds = { scopeName: scope.label, level: scope.level, prov: scope.prov, regionLabel: isNat ? "全国" : scope.label };

    /* 汇总或取本级 yHist 末段 */
    var yh = null, pyh = null, gdp = 0, gdpYoY = 0, revWan = 0, expWan = 0, debtWan = 0, debtRatio = 0, popWan = 0, income = 0, empN = 0, entN = 0, founded = 0, closed = 0, mktStock = 0;
    var u = isNat ? fin(nat.unemployment, 5.5) : fin((G.macro && G.macro.prov && G.macro.prov[scope.prov] && G.macro.prov[scope.prov].unemployment), fin(nat.unemployment, 5.5));
    if (isNat) {
      var gSum = 0, pgSum = 0, rv = 0, ex = 0, dt = 0, pb = 0, ft = 0, cl = 0, incSum = 0, wSum = 0, mkS = 0;
      rows.forEach(function (x) {
        var y = (x.yHist && x.yHist[x.yHist.length - 1]) || x;
        var yPrev = (x.yHist && x.yHist.length > 1) ? x.yHist[x.yHist.length - 2] : null;
        var py = (yPrev && fin(yPrev.gdp, 0) > 0) ? yPrev.gdp : (x.prevGdp || y.gdp || 1);
        gSum += fin(y.gdp, x.gdp); pgSum += fin(py, y.gdp);
        rv += fin(y.rev, x.ledger && x.ledger.revenue); dt += fin(y.debt, x.ledger && x.ledger.debt);
        ex += fin(x.ledger && x.ledger.expenditure, 0);
        pb += fin(y.pop, x.pop); incSum += fin(y.income, 0) * fin(y.pop, 1); wSum += fin(y.pop, 1);
        ft += fin(x.ledger && x.ledger.mktFounded, 0); cl += fin(x.ledger && x.ledger.mktClosed, 0);
        mkS += fin(x.ledger && x.ledger.mktStock, 0);
        entN += (x.enterprises || []).filter(function (e) { return e && e.status !== "bankrupt" && !e.bankruptcyYear; }).length;
      });
      gdp = gSum; gdpYoY = pgSum > 0 ? (gSum - pgSum) / pgSum * 100 : 0;
      revWan = rv; expWan = ex; debtWan = dt; popWan = pb; founded = ft; closed = cl; mktStock = mkS;
      income = wSum > 0 ? incSum / wSum : 0;
      debtRatio = gdp > 0 ? (debtWan / 10000) / gdp * 100 : 0;
      entN = entN || Math.round(rows.length * 10);
    } else {
      var yhArr = r.yHist || [];
      yh = yhArr[yhArr.length - 1] || r; pyh = yhArr[yhArr.length - 2] || null;
      gdp = fin(yh.gdp, fin(r.gdp, 0));
      var pg = pyh && pyh.gdp > 0 ? pyh.gdp : fin(r.prevGdp, 0);
      gdpYoY = pg > 0 ? (gdp - pg) / pg * 100 : 0;
      revWan = fin(yh.rev, fin(r.ledger && r.ledger.revenue, 0));
      expWan = fin(r.ledger && r.ledger.expenditure, 0);
      debtWan = fin(yh.debt, fin(r.ledger && r.ledger.debt, 0));
      debtRatio = fin(yh.debtRatio, fin(r.ledger && r.ledger.debtRatio, 0)) * 100;
      if (debtRatio > 0 && debtRatio < 2) debtRatio = debtRatio * 100;
      if (debtRatio < 0.5 && debtWan > 0 && gdp > 0) debtRatio = (debtWan / 10000) / gdp * 100;
      popWan = fin(yh.pop, fin(r.pop, 0));
      income = fin(yh.income, fin(r.income, 0));
      if (!(income > 0)) {
        try {
          var prI = scope.provRow || (provList(G) || []).filter(function (x) { return x && x.name === scope.prov; })[0];
          var phI = (prI && prI.yHist) || [];
          for (var pi = phI.length - 1; pi >= 0; pi--) {
            if (phI[pi] && fin(phI[pi].income, 0) > 0) { income = phI[pi].income * (scope.level === "county" ? 0.86 : 1.0); break; }
          }
        } catch (eInc) { }
      }
      empN = fin(yh.employment, 0);
      entN = (r.enterprises || []).filter(function (e) { return e && e.status !== "bankrupt" && !e.bankruptcyYear; }).length;
      founded = fin(r.ledger && r.ledger.mktFounded, 0);
      closed = fin(r.ledger && r.ledger.mktClosed, 0);
      mktStock = fin(r.ledger && r.ledger.mktStock, 0);
      if (r.dims && scope.level !== "prov" && scope.provRow && r !== scope.provRow) {
        u = clamp(u + (fin(r.dims.economy, 60) - fin(scope.provRow.dims && scope.provRow.dims.economy, 60)) * (-0.08), 2.2, 13);
      }
    }
    var baseAbs = scope.yhAbs || (yh && yh.absY) || ((root.absYear ? root.absYear() : 2000) - 1);

    /* 项目：玩家读名下真项目，NPC 按辖区基建维度与地域特征给代表工程 */
    var projB = [], projD = [], projStart = null, projDone = null;
    if (isPc) {
      try {
        if (typeof root.ensureProjects === "function" && fin(G.rank, 0) >= 1) root.ensureProjects();
      } catch (eEp) { }
      (G.projects || []).forEach(function (p) {
        if (!p || !p.name) return;
        if (p.done) projD.push(p); else projB.push(p);
      });
      projStart = projB[0] || null; projDone = projD[0] || null;
    }

    /* 灾害与突发：读 HX.live 真实台账与本地区突发新闻 */
    var disasters = [];
    try {
      var evs = (G.live && G.live.ev) || [];
      var curAbs = root.absYear ? root.absYear() : baseAbs + 1;
      evs.forEach(function (ev) {
        if (!ev || ev.kind !== "disaster") return;
        var dprov = (ev.disaster && ev.disaster.prov) || ev.place || "";
        if (!isNat && scope.prov && dprov.indexOf(String(scope.prov).replace(/(省|市)$/, "")) < 0) return;
        var evAbs = (root.absYearOf ? root.absYearOf(ev.year) : ev.year);
        if (curAbs - evAbs > 2) return;
        disasters.push({ title: ev.title, kind: (ev.disaster && ev.disaster.kind) || "灾害", place: dprov, relief: ev.relief && ev.relief.key || (ev.relief ? "已响应" : "已处置"), ended: !!ev.ended });
      });
      disasters = disasters.slice(-3);
    } catch (eL) { }

    var policyNames = [];
    try {
      var P = G.policy;
      if (P && P.policies) {
        Object.keys(P.policies).forEach(function (k) {
          var p = P.policies[k];
          if (p && p.status !== "terminated" && p.status !== "ended" && p.state !== "ended") policyNames.push(p.name || p.title || "重点政策");
        });
      }
      policyNames = policyNames.slice(0, 4);
    } catch (eP) { }

    var dims = (r && r.dims) || { economy: 60, livelihood: 60, environment: 60, safety: 60, finance: 60, petition: 60 };
    var DIM_CN = { economy: "经济发展动能", livelihood: "民生保障", environment: "生态环境", safety: "安全治理", finance: "财政可持续", petition: "基层矛盾化解" };
    var weakK = "livelihood", weakV = 999;
    Object.keys(DIM_CN).forEach(function (k) { var v = fin(dims[k], 60); if (v < weakV) { weakV = v; weakK = k; } });

    ds.gdpYi = gdp; ds.gdpYoY = r1(gdpYoY); ds.revYi = r1(revWan / 10000); ds.expYi = r1(expWan / 10000);
    ds.deficitYi = r1((expWan - revWan) / 10000); ds.debtYi = r1(debtWan / 10000); ds.debtRatio = r1(debtRatio);
    ds.unemp = r1(u); ds.popWan = r1(popWan); ds.income = r2(income); ds.empWan = r1(empN / 10000);
    if (!(mktStock > 0)) mktStock = Math.round(fin(popWan, 0) * 0.085 + fin(gdp, 0) * 0.004);
    ds.entN = entN; ds.founded = fin(founded, 0); ds.closed = fin(closed, 0); ds.mktStock = fin(mktStock, 0);
    ds.weakName = DIM_CN[weakK]; ds.weakVal = r1(weakV); ds.dims = dims;
    ds.projBuilding = projB.slice(0, 4).map(function (p) { return p.name; });
    ds.projDone = projD.slice(0, 4).map(function (p) { return p.name; });
    ds.projStart = projStart; ds.projDoneObj = projDone;
    ds.disasters = disasters; ds.policyNames = policyNames; ds.statAbs = baseAbs;
    ds.prevTargets = [];

    /* 去年公开承诺目标对照（玩家以往讲话写过量化目标时读取） */
    try {
      var S = ensure(G);
      for (var i = S.list.length - 1; i >= 0 && ds.prevTargets.length < 2; i--) {
        var rec = S.list[i];
        if (rec && rec.pc && rec.goals && rec.goals.length && rec.ay < (root.absYear ? root.absYear() : 2000)) {
          ds.prevTargets = rec.goals.slice(0, 3).map(function (g) { return g.text || g; });
        }
      }
    } catch (eT) { }

    /* 成绩与短板：严格按真实数值阈值生成 */
    var goods = [], probs = [];
    if (ds.gdpYoY >= 5.5) goods.push("地区生产总值同比增长 " + ds.gdpYoY + "%，经济大盘保持扩张态势");
    else if (ds.gdpYoY >= 2) goods.push("地区生产总值实现 " + ds.gdpYoY + "% 的增长，在压力中守住基本盘");
    else if (ds.gdpYoY >= 0) probs.push("经济增速仅为 " + ds.gdpYoY + "%，增长动能明显偏弱，不能回避需求收缩与预期偏弱的问题");
    else probs.push("地区生产总值同比回落 " + Math.abs(ds.gdpYoY) + "%，经济面临负增长压力，稳企业保就业任务艰巨");

    if (ds.unemp <= 5.5) goods.push("就业形势总体平稳，调查失业率约为 " + ds.unemp + "%");
    else if (ds.unemp >= 6.5) probs.push("调查失业率达到 " + ds.unemp + "%，青年群体与就业困难人员岗位供给偏紧");
    else probs.push("失业率 " + ds.unemp + "% 不算低，结构性就业矛盾仍需正视");

    if (ds.deficitYi > 0) probs.push("财政收支缺口约 " + yi(ds.deficitYi) + " 亿元，支出刚性增长与收入增速放缓形成挤压");
    if (ds.debtRatio >= 50) probs.push("债务负担偏高（债务与生产总值之比约 " + ds.debtRatio + "%），付息与化债对发展的约束上升");
    if (ds.closed > Math.max(4, ds.founded * 2)) probs.push("市场主体退出偏多（年内注销约 " + yi(ds.closed) + " 万户，新设约 " + yi(ds.founded) + " 万户），经营预期需要提振");

    if (ds.disasters.length) {
      ds.disasters.forEach(function (d) {
        probs.push("年内发生「" + d.kind + "」灾情（" + d.place + "），暴露基础设施抗灾韧性与基层应急准备短板");
      });
    }
    if (ds.weakVal < 62 || !probs.length) probs.push(ds.weakName + "仍是群众感受最直接的一块短板（当前评价约 " + ds.weakVal + "/100），资源配置与基层执行还有落差");
    ds.goods = goods; ds.problems = probs.slice(0, 4);

    /* 下一年度量化目标 */
    var gT = clamp(r1(Math.max(2.5, Math.min(9, ds.gdpYoY * 0.55 + 3.2))), 2.5, 9);
    var uT = clamp(r1(Math.max(3.2, Math.min(7.5, ds.unemp - 0.3))), 3.2, 7.5);
    var inT = clamp(r1(Math.max(3.5, Math.min(8.5, ds.gdpYoY * 0.8 + 1))), 3.5, 8.5);
    ds.goals = [
      { field: "gdpYoY", target: gT, text: "地区生产总值增长 " + gT + "% 左右" },
      { field: "unemployment", target: uT, text: "城镇调查失业率控制在 " + uT + "% 以内" },
      { field: "income", target: inT, text: "居民人均可支配收入增长 " + inT + "% 左右" }
    ];
    if (ds.debtRatio >= 50) ds.goals.push({ field: "debtRatio", target: r1(ds.debtRatio - 0.5), text: "政府债务率压降至 " + r1(ds.debtRatio - 0.5) + "% 左右" });
    return ds;
  }

  /* ---------- 讲话文本生成（5 种语言风格 × 职位层级 × 真实账） ---------- */
  function styleForNpc(npc, seedExtra) {
    if (!npc || !npc.persona) return STYLE_KEYS[h32("npcst|" + ((npc && npc.name) || "") + "|" + (seedExtra || "")) % 5];
    var p = npc.persona;
    if (p.warm >= 0.6 && p.amb < 0.6) return "pragmatic";
    if (p.amb >= 0.68 && p.risk >= 0.42) return "fiery";
    if (p.guile >= 0.72) return "stern";
    if (p.warm < 0.45) return "scholarly";
    return STYLE_KEYS[h32("st|" + npc.name + "|" + (npc.age || 50)) % 5];
  }
  function styleForPlayer(G, typeKey) {
    var map = { work_report: "steady", article: "scholarly", project_start: "fiery", national_day: "fiery", interview: "pragmatic", farewell: "steady", inaugural: "steady", newyear: "pragmatic" };
    var k = map[typeKey];
    return k || STYLE_KEYS[h32("pst|" + (G.pcName || "") + "|" + typeKey) % 3];
  }

  function salutation(typeKey, level) {
    if (typeKey === "interview") return "";
    if (level === "national" && (typeKey === "newyear" || typeKey === "national_day")) return "全国各族同胞，海外侨胞们，女士们、先生们、朋友们：";
    if (typeKey === "work_report") return "各位代表、同志们：";
    if (typeKey === "newyear") return "同志们、乡亲们，各界的朋友们：";
    if (typeKey === "spring") return "各位来宾、各位乡贤，同志们、朋友们：";
    return "同志们、朋友们：";
  }

  function buildParas(typeKey, ds, sp, styleKey, opts) {
    opts = opts || {};
    var r = rng(sp.name + "|" + typeKey + "|" + ds.scopeName + "|" + (opts.ay || 2000) + "|" + (opts.salt || ""));
    function pk(arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
    var ay = opts.ay || 2000, reviewY = (typeKey === "newyear" ? ay : (typeKey === "work_report" ? ay - 1 : opts.reviewY || (ay - 1)));
    var nextY = (typeKey === "newyear" || typeKey === "work_report" || typeKey === "spring") ? (typeKey === "work_report" ? ay : ay + 1) : ay;
    var uname = sp.level === "national" ? "国家" : ds.shortName;
    var orgName = sp.org || (sp.level === "national" ? "党中央、政务院" : (ds.scopeName + "党委、政府"));
    var g = ds.gdpYoY, u = ds.unemp;
    var paras = [];

    var openMap = {
      pragmatic: [
        "今天把大家聚在一起，主要是把账本摆开、把明年的实事定下来。数字有多少就说多少，困难在哪里就讲到哪里，不搞虚头巴脑的东西。"
      ],
      steady: [
        "回望来路，是为了把准方向；谋定新局，更需保持定力。过去一年，" + ds.scopeName + "在复杂环境中稳步前行，我们既要看到基础与底气，也要对风险挑战有充分估计。"
      ],
      fiery: [
        "新的一年就要有新的气象、新的作为！" + ds.scopeName + "的发展等不来、靠不来，靠的是每一位干部群众撸起袖子干出来、拼出来！"
      ],
      scholarly: [
        "判断一个地方的发展成色，不能只看一个总量指标，要把增长速度、就业吸纳、财政可持续与居民体感放在一起对照。下面用几组可比数据说明问题。"
      ],
      stern: [
        "今天这个场合，我不准备多讲成绩，先把差距和责任摆到桌面上。工作干得怎么样，最终要看指标是否兑现、群众的烦心事有没有少。"
      ]
    };
    var pTypeIntro = {
      work_report: "现在，我代表" + orgName + "，报告" + reviewY + "年工作，并对" + nextY + "年工作提出建议，请予审议。",
      economy: "这次经济工作讲话，重点是把" + reviewY + "年经济运行中的得失讲清楚，把" + nextY + "年稳增长、促就业、防风险的着力点定实。",
      national_day: "在庆祝中华人民共和国成立纪念日的庄严时刻，我们缅怀奋斗历程，更要以实际行动回应时代重托。",
      spring: "新春佳节即将到来，向坚守岗位的一线职工、基层干部群众和父老乡亲拜年，祝大家阖家安康！",
      project_start: "今天，我们在这里举行「" + (ds.projStartName || "重点建设项目") + "」开工仪式，这是" + ds.scopeName + "抓项目、扩有效投资的具体落子。",
      project_done: "经过各参建单位和沿线群众的共同努力，「" + (ds.projDoneName || "重点项目") + "」正式竣工交付，这是把蓝图变成实景的扎实一步。",
      article: "关于" + (opts.theme || (ds.weakName + "与高质量发展")) + "的思考——兼谈" + ds.scopeName + "现阶段的约束与选择。",
      interview: "（现场主持人介绍后，" + sp.title + sp.name + "在发布席就座，就社会各界关心的问题接受记者提问。）",
      inaugural: "组织和人民的信任，把" + (ds.scopeName) + "这副担子交到了我们肩上。今天既是履新的表态，也是接受监督的承诺。",
      farewell: "即将离开这个岗位之际，回到和大家共同奋斗过的地方，心里有很多不舍，更想借这个机会把几句心里话讲透。",
      newyear: (sp.level === "national"
        ? (opts.greetYear || nextY) + "年的钟声即将敲响。在这辞旧迎新的时刻，我谨代表国家，向各行各业辛勤耕耘的人民，致以新年的美好祝福！"
        : "值此辞旧迎新之际，谨向" + ds.scopeName + "的全体父老乡亲、基层干部和各界建设者，致以最诚挚的新年问候！")
    };
    if (typeKey !== "interview") paras.push(salutation(typeKey, sp.level) + "\n" + (pTypeIntro[typeKey] || openMap.pragmatic[0]) + (typeKey === "newyear" || typeKey === "spring" || typeKey === "national_day" ? openMap[styleKey][0] : ""));
    else paras.push(pTypeIntro.interview);

    /* 工作回顾 / 数据段 */
    if (typeKey === "interview") {
      var qs = [
        ["记者：", "外界最关心的是" + ds.scopeName + "现在的经济状况，能不能用几个硬数字说明？"],
        ["记者：", "普通群众对就业、收入和公共服务有很多具体感受，下一步最实的抓手是什么？"],
        ["记者：", "预算与债务约束摆在那里，您的承诺靠什么兑现？"]
      ];
      var qa = [];
      qa.push(qs[0][0] + qs[0][1] + "\n" + sp.name + "：" + "先看总账。" + ds.statAbs + "年核算口径下，地区生产总值为 " + yi(ds.gdpYi) + " 亿元，同比增长 " + ds.gdpYoY + "%；财政收入约 " + yi(ds.revYi) + " 亿元、支出约 " + yi(ds.expYi) + " 亿元。就业方面，调查失业率约 " + ds.unemp + "%，居民人均可支配收入约 " + ds.income + " 万元。");
      qa.push(qs[1][0] + qs[1][1] + "\n" + sp.name + "：" + ds.goods.join("；") + "。但我们也清楚，" + ds.problems[0] + "。接下来要把资金更多投向岗位创造、社保兜底与公共服务补短板上。");
      qa.push(qs[2][0] + qs[2][1] + "\n" + sp.name + "：" + (ds.debtRatio >= 50 ? "债务率约 " + ds.debtRatio + "% 的现实决定了不能再靠铺摊子借新债，" : "财政收支缺口约 " + Math.abs(ds.deficitYi) + " 亿元，同样要求精打细算，") + "我们把目标定在："
        + ds.goals.map(function (x) { return x.text; }).join("，") + "。这些数字欢迎媒体和公众逐项对照。");
      return qa;
    }

    if (typeKey === "work_report") paras.push("一、过去一年工作回顾（" + reviewY + " 年）");
    var bodyOpen = pk([
      reviewY + "年，面对外部市场波动与内部结构调整的双重压力，" + ds.scopeName + "上下同心协力，经济社会发展保持了基本稳定。",
      "盘点" + reviewY + "年这本账，有得来不易的收获，也有必须直面的压力。",
      "用数据说话，" + reviewY + "年" + ds.scopeName + "的经济运行呈现「总量有支撑、结构有分化」的特征。"
    ]);
    if (typeKey === "project_start" || typeKey === "project_done") {
      bodyOpen = typeKey === "project_start"
        ? "抓好项目建设，是稳投资、稳就业的直接支撑。当前" + ds.scopeName + "在建重点项目包括 " + (ds.projBuilding.join("、") || "本年度新开工重点项目") + " 等。"
        : "项目竣工不是终点，而是发挥效益的起点。当前" + ds.scopeName + "近期竣工交付了 " + (ds.projDone.join("、") || "一批民生工程") + "。";
    }
    paras.push(bodyOpen + " " + ds.statAbs + "年核算，地区生产总值约 " + yi(ds.gdpYi) + " 亿元，同比增长 " + ds.gdpYoY + "%；地方财政收入约 " + yi(ds.revYi) + " 亿元、一般公共预算支出约 " + yi(ds.expYi) + " 亿元，财政收支" + (ds.deficitYi > 0 ? ("存在约 " + yi(ds.deficitYi) + " 亿元的缺口") : "保持结余") + "。");

    var detail = "民生与就业方面，当前调查失业率约 " + ds.unemp + "%，居民人均可支配收入约 " + ds.income + " 万元"
      + (ds.popWan ? ("，辖区常住人口约 " + yi(ds.popWan) + " 万人") : "")
      + "。重点监测企业约 " + yi(ds.entN) + " 家，全口径市场主体约 " + wanHu(ds.mktStock) + "，年内新设登记约 " + yi(ds.founded) + " 万户、注销约 " + yi(ds.closed) + " 万户。";
    if (ds.policyNames.length) detail += "重大政策层面，「" + ds.policyNames.join("」、「") + "」等正在推进实施，关键在执行末梢能不能接住。";
    paras.push(detail);

    /* 问题与反思段：差经济/灾害/事故必写 */
    if (typeKey === "work_report") paras.push("二、必须清醒面对的困难与短板");
    var probLead = pk([
      "在肯定成绩的同时，我们绝不掩饰问题。当前最突出的矛盾有三点：",
      "成绩要讲够，问题更要讲透。从实际账本和群众来信来访看，以下几处短板不容忽视：",
      "把问题摆上桌面，不是泄气，而是为了让下一步施策打在点子上："
    ]);
    paras.push(probLead + (ds.problems.length ? ds.problems.join("；") : "部分结构性指标仍低于预期") + "。");
    if (ds.disasters.length) {
      paras.push("特别是在应急处置上，" + ds.disasters.map(function (d) { return d.title; }).join("；") + "。灾害面前，第一位的永远是人民生命安全，同时必须倒查预警叫应、物资储备和基层转移安置中的薄弱环节，把灾后重建与防灾补短一并抓起来。");
    }

    /* 来年部署 */
    if (typeKey === "work_report") paras.push("三、" + nextY + " 年目标任务与重点工作");
    var goalStr = ds.goals.map(function (x) { return x.text; }).join("，");
    var dirP = pk([
      nextY + "年的主要预期目标是：" + goalStr + "。目标定得实，是为了跳起来够得着、又不脱离财力物力的约束。",
      "围绕" + nextY + "年的发展，我们提出以下量化目标：" + goalStr + "。实现这些目标，关键在抓落实。"
    ]);
    paras.push(dirP);

    var p1 = pk([
      "第一，把稳岗就业和实体经济放在优先位置。对企业反映集中的订单、用工与融资难题，落实“一企一策”纾困，守住市场主体基本盘。",
      "第一，坚持项目与产业两条腿走路。既抓在建工程按期投产达效，也防止脱离实际需求重复铺摊子，把有限财政资金用在撬动民间投资的刀刃上。",
      "第一，把财政过紧日子的要求落到实处。压减一般性支出，优先保基本民生、保工资、保运转，同时坚决化解存量债务风险。"
    ]);
    var p2 = "第二，针对「" + ds.weakName + "」这一短板集中攻坚。建立问题、责任、时限三张清单，每月调度进展，对弄虚作假、报喜不报忧的严肃追责。";
    if (typeKey === "farewell") {
      p1 = "离开岗位之前，我最放心不下的还是前面提到的几处短板。希望接任的同志保持工作的连续性，一张蓝图绘到底，不必急着另起炉灶换口号。";
      p2 = "这些年和同志们一起摸爬滚打，感谢大家的支持与包容。对于我个人工作中做得不够、决策不够周密的地方，也诚恳接受大家的批评。";
    }
    if (typeKey === "inaugural") {
      p1 = "第一，严守规矩与操守，自觉接受组织和群众监督，绝不拿权力做交易。第二，把手上的项目与民生实事一件一件抓到底，不搞劳民伤财的形象工程。";
    }
    paras.push(p1);
    paras.push(p2);

    if (ds.prevTargets.length) {
      paras.push("还要专门报告一句：上一次公开讲话中，我们曾承诺「" + ds.prevTargets.join("；") + "」。这些承诺都记在档案里，完成情况要接受群众对照检验，不能只说不算。");
    }

    var closeMap = {
      pragmatic: "话说千遍，不如实事一件。让我们把手上的每一项工作干扎实，用实打实的变化迎接新的一年。",
      steady: "路虽远，行则将至；事虽难，做则必成。让我们保持定力、脚踏实地，共同把" + ds.scopeName + "的事情办好。",
      fiery: "号角已经吹响，奋斗正当其时！让我们携手并肩、迎难而上，共同创造" + ds.scopeName + "更加美好的明天！",
      scholarly: "以上判断均基于当前公开账本与统计数据。欢迎学界、媒体和社会各界继续检验这些指标的变化，用事实校准我们的政策。",
      stern: "责任已经明确，关键在于执行。谁分管、谁负责，年底拿结果说话。谢谢大家！"
    };
    paras.push(closeMap[styleKey] || closeMap.steady);
    return paras;
  }

  function speakerForPlayer(G, typeKey) {
    var pl = playerLevelInfo(G);
    var org = pl.orgPlace || pl.title;
    return { isPc: true, npcId: "pc", name: pl.name, title: pl.title, post: pl.title, level: pl.level, org: org, orgPlace: org, prov: pl.prov, city: pl.city, county: pl.county, town: pl.town };
  }

  function buildDraft(G, typeKey, opts) {
    opts = opts || {};
    var ck = canSpeak(typeKey, G);
    if (!ck.ok && !opts.force) return { err: ck.why };
    var sp = speakerForPlayer(G, typeKey);
    var scope = playerScope(G, sp.level);
    if (opts.scopeLevel) scope = playerScope(G, opts.scopeLevel);
    var ds = dossier(G, scope, true);
    if (typeKey === "project_start" && ds.projStart) ds.projStartName = ds.projStart.name;
    if (typeKey === "project_done" && ds.projDoneObj) ds.projDoneName = ds.projDoneObj.name;
    var style = opts.style && STYLES[opts.style] ? opts.style : styleForPlayer(G, typeKey);
    var ay = root.absYear ? root.absYear() : 2000;
    var paras = buildParas(typeKey, ds, sp, style, { ay: ay, reviewY: opts.reviewY, salt: opts.salt || "" });
    var title = draftTitle(typeKey, sp, ay, ds);
    return { type: typeKey, title: title, sub: subTitle(typeKey, sp, ds), style: style, paras: paras, goals: ds.goals.slice(), ds: ds, sp: sp, edited: false };
  }

  function draftTitle(typeKey, sp, ay, ds) {
    var un = sp.level === "national" ? "全国" : ds.scopeName;
    switch (typeKey) {
      case "newyear": return un + " " + (sp.title || "") + " " + sp.name + " 发表 " + (ay + 1) + " 年" + (sp.level === "national" ? "新年贺词" : "新年致辞");
      case "spring": return sp.name + "在" + un + "春节团拜会上的致辞";
      case "national_day": return sp.name + "在庆祝国庆招待会上的讲话";
      case "work_report": return un + "政府工作报告（" + (sp.title || "") + " " + sp.name + "）";
      case "economy": return "坚定发展信心 夯实就业底盘——" + sp.name + "在" + un + "经济工作会议上的讲话";
      case "project_start": return "在「" + (ds.projStartName || "重点工程") + "」开工仪式上的讲话";
      case "project_done": return "在「" + (ds.projDoneName || "重点工程") + "」竣工仪式上的讲话";
      case "interview": return sp.title + sp.name + "就" + ds.shortName + "发展民生热点答记者问";
      case "article": return "把发展的账算细 把民生的事办实——" + sp.name + "署名文章";
      case "inaugural": return "接过接力棒 跑好这一程——" + sp.name + "履新讲话";
      case "farewell": return "不负托付 常怀敬畏——" + sp.name + "离任告别讲话";
    }
    return sp.name + "公开讲话";
  }
  function subTitle(typeKey, sp, ds) {
    if (typeKey === "work_report") return "报告人：" + sp.title + " " + sp.name + " · 数据均取自辖区真实账本";
    return sp.title + " " + sp.name + " · " + (ds.scopeName === "全国" ? "北京" : ds.scopeName);
  }

  function styleForLocalSeed(seed, npc) {
    if (npc && npc.persona) {
      var base = styleForNpc(npc, seed);
      /* 地方多样性与人物性格兼顾：同样性格在不同年份也有变化 */
      if (h32(seed + "|var") % 3 === 0) return STYLE_KEYS[h32(seed + "|alt") % STYLE_KEYS.length];
      return base;
    }
    return STYLE_KEYS[h32(seed) % STYLE_KEYS.length];
  }

  /* ---------- 发布与分级传播 ---------- */
  function saveDoc(G, S, rec, paras, perm) {
    var docId = "doc" + rec.id.slice(2);
    S.docs[docId] = {
      id: docId, kind: "speech", speechType: rec.type, title: rec.title, sub: rec.sub || "",
      speaker: { name: rec.speakerName, title: rec.speakerTitle, level: rec.level, prov: rec.prov, region: rec.region, pc: !!rec.pc, npcId: rec.npcId || "", style: rec.style },
      style: rec.style, styleName: (STYLES[rec.style] || {}).n || "",
      date: { ay: rec.ay, m: rec.m, d: rec.d, time: rec.time }, year: rec.year, abs: rec.ay, month: rec.m, day: rec.d, time: rec.time,
      place: rec.region, paras: paras.slice(), goals: (rec.goals || []).map(function (g) { return { field: g.field, target: g.target, text: g.text }; }),
      perm: !!perm, compact: false, newsIds: [], repostIds: [], createdSeq: ++S.seq
    };
    S.docOrder.push(docId);
    rec.docId = docId;
    return S.docs[docId];
  }

  function keepNews(G, it) {
    if (!it || !it.id) return;
    var S = ensure(G); if (!S) return;
    G.wsim.pkeep[it.id] = {
      id: it.id, cat: it.cat, col: it.col, kind: it.kind || "speech", title: it.title, sub: it.sub || "",
      body: (it.body || []).slice(), outlet: it.outlet, src: it.src, year: it.year, month: it.month, day: it.day || 0, time: it.time || "",
      abs: it.abs, place: it.place || "", people: (it.people || []).slice(), facts: (it.facts || []).slice(), importance: it.importance,
      same: it.same || "", repostOf: it.repostOf || "", speechId: it.speechId || "", docId: it.docId || "", eventKey: it.eventKey || "", follow: []
    };
  }

  function pushArcLine(G, kind, text) {
    try { if (typeof root.hxAnnalsLine === "function") { root.hxAnnalsLine(kind, text); return; } } catch (e) { }
    try { if (G.annals && Array.isArray(G.annals.list)) G.annals.list.push({ year: G.year, month: G.month, kind: kind, text: text }); } catch (e2) { }
  }

  /* NPC 记忆挂钩：让身边人与上下级在后续对话里自然谈到这场讲话 */
  function spreadMemory(G, sp, title, corePoint, provName) {
    var out = { touched: 0 };
    try {
      if (typeof root.remember !== "function" || !G.world || !Array.isArray(G.world.npcs)) return out;
      var pool = G.world.npcs.filter(function (n) {
        if (!n || !n.alive || n.status !== "active" || n.tier === "state" && !sp.isPc && sp.level !== "national") return false;
        if (sp.isPc && sp.npcId === n.id) return false;
        if (n.jur === provName || n.place === provName || n.place === (root.WORLD && root.WORLD.city)) return true;
        if (sp.level === "national" && (n.tier === "state" || n.tier === "prov")) return true;
        return false;
      });
      /* 确定性排序：相关性优先，避免随机源不确定 */
      pool.sort(function (a, b) { return h32(a.id + "|" + title) - h32(b.id + "|" + title); });
      var lim = Math.min(pool.length, sp.level === "national" ? 10 : 6);
      for (var i = 0; i < lim; i++) {
        var n = pool[i];
        var mode = h32((n.id || n.name || "") + "|persp") % 3;
        var persp = mode === 0 ? "觉得「" + corePoint + "」这个说法落到了实处" : (mode === 1 ? "掂量这场讲话里释放的信号" : "在报道里看到后，对其中提的目标有印象");
        try {
          root.remember(n, sp.name + "发表了公开讲话「" + title + "」，提出" + corePoint, "shift", { place: provName || (n.place || ""), persp: persp, role: "bystander" });
          out.touched++;
        } catch (eR) {
          try { root.remember(n, sp.name + "发表了讲话「" + title + "」", "shift"); out.touched++; } catch (eR2) { }
        }
      }
    } catch (eAll) { }
    return out;
  }

  function mediaNameSafe(id) {
    try { return HX.news.outletObj ? HX.news.outletObj(id).name : id; } catch (e) { return id; }
  }

  function emitPress(G, S, doc, rec, opts) {
    var sp = { name: rec.speakerName, title: rec.speakerTitle, level: rec.level, isPc: rec.pc };
    var lv = rec.level;
    var ay = rec.ay, m = rec.m, d = rec.d, time = rec.time;
    var ry = root.HX.wtime ? root.HX.wtime.relYear(ay, G) : G.year;
    var base = {
      cat: opts.cat || (lv === "national" ? "nation" : "local"), col: opts.col || (lv === "national" ? "shizheng" : "difang"),
      kind: "speech", speechId: rec.id, docId: doc.id, noAlt: true, noWatch: true,
      /* NPC 讲话稿不触发多声部反应链：既避免三十二年省致辞反复改写玩家信访/声望，也省去长局里大量重复推演 */
      noVoice: !rec.pc,
      year: ry, month: m, day: d, time: time, place: rec.region || "", importance: opts.imp || 2,
      people: rec.npcId && rec.npcId !== "pc" ? [rec.npcId] : [], src: opts.src || "tonggao"
    };
    var newsIds = [], reposts = [];
    function push(o, extraSame, keep) {
      var merged = {};
      for (var k in base) merged[k] = base[k];
      for (var k2 in o) merged[k2] = o[k2];
      if (extraSame) merged.same = extraSame;
      var it = HX.news.add(G, merged);
      if (it) { newsIds.push(it.id); if (keep !== false) keepNews(G, it); }
      return it;
    }

    if (opts.headlineOnly) {
      var hIt = push(opts.primary);
      if (hIt) { doc.newsIds.push(hIt.id); rec.newsId = hIt.id; doc.headlineId = hIt.id; }
      return { primaryId: hIt && hIt.id, newsIds: newsIds, reposts: 0, memTouched: 0 };
    }

    var pIt = push(opts.primary);
    var pId = pIt && pIt.id;
    if (pIt) doc.newsIds.push(pIt.id);

    var importScore = fin(opts.importScore, rec.pc ? 2.2 : 2);
    /* 上级媒体选择性转载/本地化改写：用 same 关联到首稿（不会挤占首页大卡），repostOf 明确标注来源 */
    (opts.reposts || []).forEach(function (rp) {
      if (importScore < (rp.minScore || 0)) return;
      var localBody = rp.body || [mediaNameSafe(rp.outlet) + "讯：据" + rec.region + "报道，" + rec.speakerTitle + rec.speakerName + "发表了公开讲话。重点提出「" + (rec.corePoint || (rec.goals && rec.goals[0] && rec.goals[0].text) || "抓好落实") + "」。"]
        .concat(doc.paras.slice(1, 3));
      var o = { outlet: rp.outlet, title: rp.title || ("各地落实动态｜" + rec.title), sub: "综合转载 · 来源：" + mediaNameSafe(opts.primary.outlet), body: localBody, imp: rp.imp || 1, src: rp.src || "jizhe", repostOf: pId || "" };
      var it = push(o, pId || "");
      if (it) { reposts.push(it.id); doc.repostIds.push(it.id); }
    });

    rec.newsId = pId || (newsIds[0] || "");
    rec.newsIds = newsIds.slice();
    rec.repostCount = reposts.length;
    doc.newsIds = doc.newsIds.concat(reposts);

    /* 核心观点写入相关干部记忆 */
    var core = rec.corePoint || (rec.goals && rec.goals[0] && rec.goals[0].text) || "抓好经济社会发展各项任务";
    var memR = spreadMemory(G, sp, rec.title, core, rec.prov);
    rec.memTouched = memR.touched;

    if (rec.pc || lv === "national" || importScore >= 3.2) {
      pushArcLine(G, "pol", rec.dateStr + " " + rec.speakerTitle + rec.speakerName + "发表公开讲话《「" + rec.title.slice(0, 40) + "」》，提出：" + core);
    }
    return { primaryId: pId, newsIds: newsIds, reposts: reposts.length, memTouched: memR.touched };
  }

  function publishCommon(G, typeKey, title, paras, goals, sp, scope, opts) {
    opts = opts || {};
    var S = ensure(G); if (!S) return null;
    var ay = opts.ay || (root.absYear ? root.absYear() : 2000);
    var m = fin(opts.m, fin(G.month, 1)), d = fin(opts.d, fin(G.month, 1) === m ? 15 : 1);
    var day = opts.d ? d : (m === G.month && ay === (root.absYear ? root.absYear() : ay) ? Math.max(1, Math.min(28, Math.round((G.sched && G.sched.cur || 0) / 12 * 28) + 1)) : (opts.fixedDay || 15));
    var time = opts.time || "10:00";
    var id = "sp" + (++S.seq);
    var ds = opts.ds || dossier(G, scope, !!sp.isPc);
    var rec = {
      id: id, type: typeKey, title: title, sub: opts.sub || subTitle(typeKey, sp, ds),
      ay: ay, year: root.HX.wtime ? root.HX.wtime.relYear(ay, G) : G.year, m: m, d: day, time: time,
      dateStr: ay + "年" + m + "月" + day + "日 " + time,
      speakerName: sp.name, speakerTitle: sp.title, level: sp.level, region: scope.label || sp.prov,
      prov: sp.prov || scope.prov, city: sp.city || scope.city || "", county: sp.county || scope.county || "", style: opts.style || "pragmatic",
      pc: !!sp.isPc, npcId: sp.npcId || (sp.isPc ? "pc" : ""), goals: goals || [], corePoint: opts.corePoint || ""
    };
    /* 永久全文只给玩家讲话与最高领导人新年贺词（其余国家级 NPC 讲话仍进世界档案折卷与新闻归档，
       文献库按 15 年摘要 / 30 年清理瘦身，避免三百年存档被 NPC 通稿全文撑爆） */
    var doc = saveDoc(G, S, rec, paras, !!(rec.pc || (sp.level === "national" && typeKey === "newyear")));
    doc.d = rec.d;

    /* 首发媒体与转载范围严格按层级 */
    var lv = sp.level, region = rec.region || sp.prov;
    var primaryOutlet = opts.primaryOutlet;
    if (!primaryOutlet) {
      if (lv === "national") primaryOutlet = "zsrb";
      else if (lv === "prov") primaryOutlet = HX.news.provMediaId(sp.prov || scope.prov);
      else if (lv === "city") primaryOutlet = HX.news.cityMediaId(rec.cityName || (sp.city || (scope.city || "")), sp.prov || scope.prov);
      else primaryOutlet = HX.news.countyMediaId(sp.county || (scope.county || scope.label), sp.prov || scope.prov);
    }
    var primary = {
      outlet: primaryOutlet, title: title, sub: rec.sub,
      body: typeKey === "work_report" ? paras.slice() : [rec.speakerTitle + " " + rec.speakerName + "于" + ay + "年" + m + "月" + day + "日发表了题为「" + title + "」的讲话。"].concat(paras.slice(0, 6)),
      imp: opts.imp || (typeDef(typeKey).impBase + (sp.isPc ? 0 : 0)),
      col: opts.col || (lv === "national" ? "shizheng" : (typeKey === "economy" || typeKey === "work_report" ? "jingji" : "difang")),
      cat: opts.cat || (lv === "national" ? "nation" : (opts.primaryCat || "local"))
    };
    /* 让讲话正文完整呈现：首稿即全文或主要正文（不自动配对立视角 alt） */
    primary.body = paras.slice();
    var reposts = [];
    var importScore = fin(opts.importScore, 2.0);
    if (lv === "national") {
      if (primaryOutlet !== "dlgb") reposts.push({ outlet: "dlgb", minScore: 1, title: "广播播发｜" + title, body: [opts.radioLead || (sp.title + sp.name + "的重要讲话今天通过东澜之声向海内外播发。")].concat(paras.slice(0, 2)), imp: 1 });
      if (primaryOutlet !== "cjgc") reposts.push({ outlet: "cjgc", minScore: 2.3, title: "财经解读｜从讲话账本看下一步政策取向", body: commentaryParas(doc, opts.ds || ds, "cjgc"), imp: 2, src: "tongbao" });
    } else if (lv === "prov") {
      /* 省级讲话：省报首发；只有分量足（政策/经济重要节点或数据成色好）才获国家级专业媒体选择性转载 */
      reposts.push({ outlet: "cjgc", minScore: 3.0, title: "省级经济动向｜" + ds.shortName + "领导人谈稳增长与财政约束", body: commentaryParas(doc, opts.ds || ds, "cjgc"), imp: 1, src: "tongbao" });
      if (importScore >= 3.4) reposts.push({ outlet: "cygc", minScore: 3.4, title: "产业观察｜地方主政者最新表态聚焦项目与产业", body: commentaryParas(doc, opts.ds || ds, "cygc"), imp: 1, src: "jizhe" });
    } else if (lv === "city") {
      /* 市级讲话：市报首发；省报只对分量较高者作简讯转载 */
      var provOut = HX.news.provMediaId(sp.prov || scope.prov);
      reposts.push({ outlet: provOut, minScore: 2.6, title: "省内要闻简讯｜" + ds.shortName + "部署重点工作", body: [ds.shortName + "讯：据当地媒体报道，" + sp.name + "在近期讲话中提出「" + (rec.corePoint || "抓好年度目标任务落实") + "」。当地表态将结合实际抓好产业与民生工作。"], imp: 1 });
    } else {
      /* 县乡讲话：县融媒首发；至多被市报一句带过，绝不上省报/全国头条 */
      if (sp.city || scope.city) {
        reposts.push({ outlet: HX.news.cityMediaId(sp.city || scope.city, sp.prov || scope.prov), minScore: 3.6, title: "基层传真｜" + (rec.region || "基层") + "部署年度重点工作", body: [sp.county || rec.region + "讯：当地基层负责人近日在讲话中提出抓好年度目标与民生实事。"], imp: 1 });
      }
    }
    /* 去掉与 primary 同 outlet 的占位转载 */
    reposts = reposts.filter(function (rp) { return rp.outlet !== primaryOutlet; });

    var out = emitPress(G, S, doc, rec, {
      primary: primary, reposts: reposts, importScore: importScore, ds: ds,
      col: primary.col, cat: primary.cat, imp: primary.imp, src: opts.src || "tonggao"
    });
    doc.newsIds = out.newsIds.slice();
    rec.newsIds = out.newsIds.slice();
    rec.newsId = out.primaryId || rec.newsId;
    rec.repostCount = out.reposts || 0;
    S.list.push(rec);

    /* 压缩旧地方 NPC 全文（超 15 年），公文与玩家/国家领导人永远全文 */
    compactOldLocalDocs(G, S, ay);
    return { rec: rec, doc: doc, newsIds: out.newsIds, primaryId: out.primaryId, reposts: rec.repostCount, memTouched: rec.memTouched || 0 };
  }

  function compactOldLocalDocs(G, S, curAy) {
    /* 每年只跑一次：以前每次发表讲话（一年四十余次）都全表扫 localOrder 与 pkeep，三百年长局被拖慢数倍 */
    if (S._lastCompactY === curAy) return;
    S._lastCompactY = curAy;
    /* 先建玩家/国家级永久文献索引，清理 pkeep 时 O(1) 判定，不再逐条 some 全表 */
    var pcDoc = {}, permDoc = {};
    for (var li = 0; li < S.list.length; li++) {
      var lr = S.list[li];
      if (lr && lr.docId) {
        if (lr.pc) pcDoc[lr.docId] = 1;
        if (lr.pc || lr.level === "national") permDoc[lr.docId] = 1;
      }
    }
    var cutC = curAy - 10, cutD = curAy - 20;
    var keepLocal = [];
    for (var i = 0; i < S.localOrder.length; i++) {
      var id = S.localOrder[i], doc = S.docs[id];
      if (!doc) continue;
      if (!doc.perm && !doc.compact && doc.date.ay < cutC) {
        var p0 = doc.paras.slice(0, 2), pLast = doc.paras[doc.paras.length - 1] || "";
        doc.paras = ["【地方讲话档案摘要（原件刊发于 " + doc.date.ay + "年" + doc.date.m + "月" + doc.date.d + "日）】"].concat(p0, ["后续部署要点：" + pLast]);
        doc.compact = true;
      }
      if (!doc.perm && doc.date.ay < cutD) { delete S.docs[id]; continue; }
      keepLocal.push(id);
    }
    S.localOrder = keepLocal.slice(-1000);
    /* S.list 同步清掉 30 年以上非玩家非国家级地方旧条目，题录在 worldArc 归档新闻中永久可查 */
    var dropDoc = {}, keptList = [];
    for (var si = 0; si < S.list.length; si++) {
      var rr = S.list[si];
      if (!rr) continue;
      if (rr.pc || rr.level === "national") { keptList.push(rr); continue; }
      if (rr.ay < cutD) { if (rr.docId) dropDoc[rr.docId] = 1; continue; }
      keptList.push(rr);
    }
    S.list = keptList;
    Object.keys(dropDoc).forEach(function (k) { delete S.docs[k]; });
    /* docOrder 只保留仍在库的文献 */
    if (S.docOrder.length) {
      var seenDoc = {};
      for (var di = 0; di < S.docOrder.length; di++) seenDoc[S.docOrder[di]] = 1;
      S.docOrder = S.docOrder.filter(function (id2) { return !!S.docs[id2]; });
    }
    /* pkeep 瘦身：玩家讲话永久保留；国家级永久文献报道留 10 年；其余地方 NPC 讲话/转载留 2 年。
       全文另有 S.docs（地方 30 年）与世界档案 worldArc（永久折卷），检索不断链。 */
    var pk = G.wsim.pkeep || {}, pks = Object.keys(pk);
    for (var j = 0; j < pks.length; j++) {
      var it = pk[pks[j]];
      if (!it) continue;
      var abs = fin(it.abs, 0) || 0;
      if (it.kind === "speech" || it.kind === "report" || it.kind === "gov") {
        if (it.docId && pcDoc[it.docId]) continue;
        if (it.docId && permDoc[it.docId]) { if (abs && abs < curAy - 5) delete pk[pks[j]]; continue; }
        if (abs && abs < curAy - 1) delete pk[pks[j]];
      }
    }
  }

  function commentaryParas(doc, ds, outlet) {
    var st = doc.speaker && doc.style || doc.style || "steady";
    var common = [
      "讲话把账算到了明处：地区生产总值增长目标定为「" + ((doc.goals[0] || {}).text || "稳步增长") + "」，就业目标定为「" + ((doc.goals[1] || {}).text || "守住底线") + "」。放在当前基数下看，这组目标既有托底考虑，也对财政支出节奏提出了硬约束。",
      "值得注意的是，讲话没有回避短板。当前调查失业率约 " + ds.unemp + "%、债务与生产总值之比约 " + ds.debtRatio + "%，这些是检验后续政策含金量的试金石。",
      "讲话中提出「" + ds.weakName + "」短板要按月调度。目标能不能落地，接下来要看季度核算与财政预算执行数据是否同步改善。"
    ];
    if (outlet === "cygc") common[2] = "从产业链角度看，讲话把项目与产业配套放在了重要位置。企业更关心的是拖欠账款清偿、订单对接与用工保障能否变成具体时间表。";
    return common;
  }

  function publishPlayerDraft(G, opts) {
    opts = opts || {};
    G = G || G_(); if (!G) return { err: "未开局" };
    var S = ensure(G);
    var dr = S.draft;
    var typeKey = opts.type || (dr && dr.type);
    var ck = canSpeak(typeKey, G);
    if (!ck.ok) return { err: ck.why };
    var paras = opts.paras;
    if (!paras && dr && dr.paras) paras = dr.paras;
    if (typeof paras === "string") paras = paras.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!paras || paras.join("").length < 60) return { err: "讲话正文太短（至少 60 字），请补充实质内容" };
    var title = (opts.title || (dr && dr.title) || "").trim();
    if (!title) return { err: "请填写讲话标题" };
    var sp = speakerForPlayer(G, typeKey);
    var scope = playerScope(G, sp.level);
    if (typeKey === "work_report") scope = playerScope(G, "prov" === sp.level ? "prov" : sp.level);
    var ds = (dr && dr.ds && dr.type === typeKey) ? dr.ds : dossier(G, scope, true);
    var goals = (dr && dr.goals) ? dr.goals : ds.goals.slice();
    var out = publishCommon(G, typeKey, title, paras, goals, sp, scope, {
      style: (dr && dr.style) || styleForPlayer(G, typeKey), ds: ds, imp: typeDef(typeKey).impBase + (typeKey === "work_report" ? 0 : 0),
      importScore: importScoreForPlayer(G, typeKey, ds), corePoint: goals[0] ? goals[0].text : ""
    });
    S.draft = null;
    S.ui.tab = "view";
    S.ui.viewId = out.rec.id;
    try { if (typeof root.save === "function") root.save(); } catch (eS) { }
    try { if (typeof root.pushLog === "function") root.pushLog("发表了《「" + title.slice(0, 30) + "」》，刊发媒体与转载见讲话台账", "up"); } catch (eL) { }
    return out;
  }

  function importScoreForPlayer(G, typeKey, ds) {
    var sc = 2.0;
    if (typeKey === "work_report" || typeKey === "economy") sc += 0.6;
    if (typeKey === "project_start" || typeKey === "project_done") sc += 0.5;
    if (ds.gdpYoY >= 6) sc += 0.4;
    if (ds.weakVal < 50) sc -= 0.3;
    if ((G.stats && G.stats.trust || 50) > 75) sc += 0.3;
    if (fin(G.rank, 0) >= 10) sc += 1.0;
    return r2(sc);
  }

  /* NPC 新年致辞内部入口（带世界游标给定的精确日期时刻） */
  function publishNpcNewYear(G, opts) {
    var sp = opts.sp, scope = opts.scope, ds = opts.ds;
    var title = opts.title || (sp.name + "发表" + opts.greetYear + "年新年致辞");
    var paras = buildParas("newyear", ds, sp, opts.style, { ay: opts.greetYear - 1, greetYear: opts.greetYear, salt: opts.salt || "" });
    var out = publishCommon(G, "newyear", title, paras, ds.goals, sp, scope, {
      ay: opts.ay, m: opts.m, d: opts.d, fixedDay: opts.d, time: opts.time, style: opts.style, ds: ds,
      imp: opts.imp || 2, importScore: opts.importScore || 2.2, corePoint: ds.goals[0] ? ds.goals[0].text : ""
    });
    out.doc.nyKind = opts.nyKind || "local";
    S_noteLocal(G, out.doc, opts.nyKind);
    return out;
  }
  function S_noteLocal(G, doc, kind) {
    var S = ensure(G);
    if (!doc.perm && kind !== "national") S.localOrder.push(doc.id);
  }

  /* ---------- 最高领导人新年贺词与多级新年活动（HX.wtime 固定时刻表） ---------- */
  function findSeatNpc(G, posts) {
    var L = G.leadership || [];
    for (var i = 0; i < posts.length; i++) {
      for (var j = 0; j < L.length; j++) if (L[j] && L[j].post === posts[i]) return L[j];
    }
    return null;
  }
  function nationalLeader(G) {
    var unified = !!(G.charter && G.charter.unified);
    var posts = unified ? ["国家主席", "东澜国总议事长"] : ["东澜国总议事长", "国家主席"];
    var seat = findSeatNpc(G, posts) || findSeatNpc(G, ["政务院总理"]);
    if (seat && seat.pc) {
      var pl = playerLevelInfo(G);
      return { isPc: true, npcId: "pc", name: pl.name, title: seat.post, level: "national", org: seat.post, prov: pl.prov, dual: !!(G.charter && G.charter.unified) };
    }
    var n = seat && seat.npc;
    if (!n || !n.alive || n.status !== "active") {
      try { n = typeof root.leadershipNpc === "function" ? (root.leadershipNpc("东澜国总议事长") || root.leadershipNpc("国家主席")) : null; } catch (e) { }
    }
    if (!n) return { isPc: false, npcId: "", name: "国家领导人", title: posts[0], level: "national", org: "最高领导岗位", prov: "全国" };
    return { isPc: false, npcId: n.id, name: n.name, title: n.title || posts[0], level: "national", org: n.title || posts[0], prov: "全国", npc: n, dual: unified && n.title === "国家主席" && !!(G.charter && G.charter.dualTitle) };
  }

  function findNpcSafe(id) {
    if (!id) return null;
    try { if (typeof root.findNpc === "function") { var n = root.findNpc(id); if (n) return n; } } catch (e) { }
    var npcs = (root.G && root.G.world && root.G.world.npcs) || [];
    for (var i = 0; i < npcs.length; i++) if (npcs[i] && npcs[i].id === id) return npcs[i];
    return null;
  }
  function provChiefNpc(G, row) {
    var npcs = (G.world && G.world.npcs) || [];
    if (row.chiefId) {
      var cn = findNpcSafe(row.chiefId);
      if (cn && cn.alive && cn.status === "active") return cn;
      for (var i = 0; i < npcs.length; i++) if (npcs[i] && npcs[i].id === row.chiefId && npcs[i].alive && npcs[i].status === "active") return npcs[i];
    }
    var want = /市$/.test(row.name) ? /市长/ : /省长|党委书记/;
    for (var j = 0; j < npcs.length; j++) {
      var n = npcs[j];
      if (n && n.alive && n.status === "active" && (n.jur === row.name || n.place === row.name) && want.test(n.title || "")) return n;
    }
    for (var k = 0; k < npcs.length; k++) {
      var m = npcs[k];
      if (m && m.alive && m.status === "active" && (m.jur === row.name || m.place === row.name) && /书记|省长|市长/.test(m.title || "")) return m;
    }
    return null;
  }
  function localChiefNpc(G, placeName, tier, preferTitleRe) {
    var jrow = jurisRow(G, tier, placeName);
    if (jrow && jrow.chiefId) {
      var cn = findNpcSafe(jrow.chiefId);
      if (cn && cn.alive && cn.status === "active") return cn;
    }
    var npcs = (G.world && G.world.npcs) || [];
    var cands = npcs.filter(function (n) { return n && n.alive && n.status === "active" && (n.jur === placeName || n.place === placeName); });
    if (preferTitleRe) {
      var p = cands.filter(function (n) { return preferTitleRe.test(n.title || ""); });
      if (p.length) return p[0];
    }
    var t = tier === "city" ? /市长/ : (tier === "county" ? /县长|区长|县委书记|市委书记/ : /镇长|乡长|书记/);
    var m = cands.filter(function (n) { return t.test(n.title || ""); });
    return m[0] || cands[0] || null;
  }

  function registerProviders() {
    var wt = root.HX && root.HX.wtime; if (!wt) return false;
    wt.register(function (t0, t1) {
      var out = [];
      var dt0 = new Date(t0), dt1 = new Date(t1);
      var y1 = dt0.getUTCFullYear(), y2 = dt1.getUTCFullYear();
      for (var Y = y1 - 1; Y <= y2 + 1; Y++) {
        buildYearTasks(Y, out);
      }
      return out;
    });
    return true;
  }

  function pushTask(out, key, atMs, label, fn) {
    out.push({ key: key, at: atMs, label: label, fn: fn });
  }

  function buildYearTasks(Y, out) {
    var wt = root.HX.wtime, ms = wt.ms;
    /* Y 年 12 月 → 迎接 Y+1 年 */
    pushTask(out, "ny:" + Y + ":pre", ms(Y, 12, 30, 10, 0), Y + "贺词预告", function (G, t, c) {
      HX.news.add(G, {
        cat: "politics", col: "shizheng", outlet: "zsrb", title: "岁末迎新安排公布：新年贺词将于 12 月 31 日 19 时播出",
        sub: Y + "年 12 月 30 日 · 官方节目预告", importance: 2, noAlt: true, noWatch: true,
        year: c.year, month: 12, day: 30, time: "10:00", place: "云津市", eventKey: "ny:" + Y,
        body: ["据东澜新闻台与东澜之声消息，国家最高领导人发表新年贺词的实况将于 12 月 31 日 19 时（北京时间）播出。",
          "东澜之声广播电台同步直播广播信号，18 时起各媒体平台推出岁末盘点与收听收看指引。"]
      });
    });

    pushTask(out, "ny:" + Y + ":rev", ms(Y, 12, 31, 9, 0), Y + "年度成就综述", function (G, t, c) {
      var scope = buildScope(G, "national", "");
      var ds = dossier(G, scope, false);
      HX.news.add(G, {
        cat: "finance", col: "jingji", outlet: "cjgc", title: Y + "年经济与社会账本盘点：增长、就业与财政的三本明细账",
        sub: "岁末年度观察 · 数据取自各省级账本汇总", importance: 3, noAlt: true, noWatch: true,
        year: c.year, month: 12, day: 31, time: "09:00", eventKey: "ny:" + Y, src: "tongbao",
        facts: [{ k: "生产总值", v: yi(ds.gdpYi) + " 亿元" }, { k: "同比", v: ds.gdpYoY + "%" }, { k: "失业率", v: ds.unemp + "%" }, { k: "债务比", v: ds.debtRatio + "%" }],
        body: [
          Y + "年即将收官。按各省现行账本汇总测算，全国地区生产总值约 " + yi(ds.gdpYi) + " 亿元，年度同比增长约 " + ds.gdpYoY + "%，城镇调查失业率约 " + ds.unemp + "%。",
          "从财政账看，全年地方财政收入汇总约 " + yi(ds.revYi) + " 亿元、支出约 " + yi(ds.expYi) + " 亿元，收支缺口约 " + yi(ds.deficitYi) + " 亿元；债务与生产总值之比约 " + ds.debtRatio + "%。",
          "一方面，" + ds.goods.join("；") + "；另一方面，" + ds.problems.slice(0, 2).join("；") + "。这些基本面，也将成为今晚新年贺词解读的注脚。"
        ]
      });
    });

    pushTask(out, "ny:" + Y + ":warm", ms(Y, 12, 31, 18, 0), Y + "贺词 18:00 预热", function (G, t, c) {
      HX.news.add(G, {
        cat: "politics", col: "shizheng", outlet: "dlgb", title: "今晚 19 时东澜之声播发新年贺词：各地组织收听收看",
        sub: "贺词播出倒计时一小时 · 现场预热报道", importance: 2, noAlt: true, noWatch: true, src: "tonggao",
        year: c.year, month: 12, day: 31, time: "18:00", eventKey: "ny:" + Y,
        body: [
          "北京时间 12 月 31 日 18 时，距离新年贺词播出还有一小时。东澜之声广播电台预告，国家最高领导人将于今晚 19 时通过广播发表新年贺词。",
          "在各地社区活动中心、车站候车厅和基层值班室，干部群众陆续聚到屏幕与收音机前。许多基层干部表示，最关心新一年的就业、收入和民生实事怎么安排。",
          "各省级党报与地方广播电视台已做好转载准备，19 时 20 分起《中枢日报》将刊发贺词全文，各省级媒体将在今晚至明晨陆续推出转载与本地化解读。"
        ]
      });
    });

    pushTask(out, "ny:" + Y + ":lead", ms(Y, 12, 31, 19, 0), Y + " 19:00 最高领导人新年贺词", function (G, t, c) {
      var S = ensure(G);
      var ly = nationalLeader(G);
      /* 若玩家就是最高领导人且已在本年发表过自己的新年贺词，不重复代发 NPC 版 */
      if (ly.isPc) {
        var already = S.list.some(function (r) { return r.pc && r.type === "newyear" && r.ay === Y; });
        if (already) return;
      }
      var scope = buildScope(G, "national", "");
      var ds = dossier(G, scope, ly.isPc);
      var style = ly.isPc ? styleForPlayer(G, "newyear") : styleForLocalSeed("natny|" + Y + "|" + ly.name, ly.npc);
      var spTitle = ly.dual ? (ly.title + "（总议事长衔）") : ly.title;
      var sp = { isPc: ly.isPc, npcId: ly.npcId, name: ly.name, title: spTitle, level: "national", org: spTitle, prov: ly.prov };
      var greetY = Y + 1;
      var title = (ly.isPc ? spTitle : spTitle) + " " + ly.name + "发表" + greetY + "年新年贺词";
      var paras = buildParas("newyear", ds, sp, style, { ay: Y, greetYear: greetY, salt: "leader19" });
      var id = "sp" + (++S.seq);
      var rec = {
        id: id, type: "newyear", title: title, sub: "东澜国最高领导人新年贺词 · 北京时间 " + Y + " 年 12 月 31 日 19:00",
        ay: Y, year: c.year, m: 12, d: 31, time: "19:00", dateStr: Y + "年12月31日 19:00",
        speakerName: ly.name, speakerTitle: spTitle, level: "national", region: "全国", prov: "全国",
        style: style, pc: !!ly.isPc, npcId: ly.npcId, goals: ds.goals, corePoint: ds.goals[0] ? ds.goals[0].text : ""
      };
      var doc = saveDoc(G, S, rec, paras, true);
      doc.nyKind = "national";
      S.list.push(rec);

      /* 19:00 由东澜之声首发实况快讯，挂载全文索引；19:20 中枢日报全文+权威解读 */
      var it = HX.news.add(G, {
        cat: "nation", col: "shizheng", kind: "speech", outlet: "dlgb", src: "tonggao",
        title: "东澜之声播发：" + title, sub: "新年贺词实况播发 · 全文与权威解读随后刊出",
        body: [
          "【东澜之声 19:00 快讯】国家最高领导人、" + spTitle + " " + ly.name + "今天晚间通过东澜之声发表" + greetY + "年新年贺词。",
          paras[0].replace(/\n/g, ""), paras[1] || "", paras[paras.length - 1],
          "（贺词全文已同步存入国家文献档案，点击文末「阅读讲话全文」或等待 19:20《中枢日报》刊发全文。）"
        ],
        importance: 5, ticker: true, noAlt: true, noWatch: true,
        year: c.year, month: 12, day: 31, time: "19:00", place: "云津市", eventKey: "ny:" + Y, speechId: rec.id, docId: doc.id
      });
      doc.newsIds.push(it.id);
      keepNews(G, it);
      rec.newsId = it.id; rec.newsIds = [it.id]; rec.headlineId = it.id;
      spreadMemory(G, sp, title, ds.goals[0] ? ds.goals[0].text : "新年祝福", ly.prov);
      pushArcLine(G, "pol", Y + "年12月31日 19:00 国家领导人" + ly.name + "发表" + greetY + "年新年贺词，提出「" + (ds.goals[0] ? ds.goals[0].text : "稳中求进") + "」。");
    });

    pushTask(out, "ny:" + Y + ":full", ms(Y, 12, 31, 19, 20), Y + " 19:20 国家媒体全文与解读", function (G, t, c) {
      var S = ensure(G);
      var docRec = null;
      for (var i = S.list.length - 1; i >= 0; i--) if (S.list[i].ay === Y && S.list[i].type === "newyear" && S.list[i].level === "national" && S.list[i].time === "19:00") { docRec = S.list[i]; break; }
      var doc = docRec && S.docs[docRec.docId];
      if (!docRec || !doc) return;
      var scope = buildScope(G, "national", "");
      var ds = dossier(G, scope, false);
      var full = HX.news.add(G, {
        cat: "nation", col: "shizheng", kind: "speech", outlet: "zsrb", src: "tonggao",
        title: "（受权播发）" + docRec.title + "（全文）",
        sub: "新年贺词全文 · 19 时 20 分受权刊发", body: doc.paras.slice(),
        importance: 4, noAlt: true, noWatch: true, same: docRec.headlineId || docRec.newsId,
        year: c.year, month: 12, day: 31, time: "19:20", place: "云津市", eventKey: "ny:" + Y, speechId: docRec.id, docId: doc.id
      });
      var exp = HX.news.add(G, {
        cat: "finance", col: "jingji", kind: "speech", outlet: "cjgc", src: "tongbao",
        title: "权威解读新年贺词：把增长、就业与债务三本账一起读懂",
        sub: "贺词经济政策解读 · 数据对照", body: commentaryParas(doc, ds, "cjgc"),
        importance: 3, noAlt: true, noWatch: true, same: docRec.headlineId || docRec.newsId, repostOf: full && full.id || "",
        year: c.year, month: 12, day: 31, time: "19:20", place: "云津市", eventKey: "ny:" + Y, speechId: docRec.id, docId: doc.id
      });
      if (full) { doc.newsIds.push(full.id); keepNews(G, full); }
      if (exp) { doc.repostIds.push(exp.id); keepNews(G, exp); }
    });

    /* 20:30 起当晚地方转载（32 省全部刊发进各自省级媒体卷宗，主流列表精选本省+轮替省份） */
    for (var pi = 0; pi < 32; pi++) {
      (function (pIdx) {
        var minTotal = 20 * 60 + 30 + pIdx * 4;
        var hh2 = Math.floor(minTotal / 60), mm2 = minTotal % 60;
        var timeStr = (hh2 < 10 ? "0" + hh2 : "" + hh2) + ":" + (mm2 < 10 ? "0" + mm2 : "" + mm2);
        pushTask(out, "ny:" + Y + ":repost:" + pIdx, ms(Y, 12, 31, hh2, mm2), "省级媒体转载 " + pIdx, function (G, t, c) {
          var rows = provList(G); var prow = rows[pIdx]; if (!prow) return;
          var provOut = HX.news.provMediaId(prow.name);
          var pPl = playerLevelInfo(G);
          var isPlayerProv = (prow.name === pPl.prov || provOut === "dfrb" && prow.name === pPl.prov);
          var showMain = isPlayerProv || ((pIdx + Y) % 7 === 0);
          var docRec = null, S = ensure(G);
          for (var i = S.list.length - 1; i >= 0; i--) if (S.list[i].type === "newyear" && S.list[i].ay === Y && S.list[i].level === "national") { docRec = S.list[i]; break; }
          if (!docRec) return;
          var doc = S.docs[docRec.docId]; if (!doc) return;
          var ds = dossier(G, buildScope(G, "prov", prow.name), false);
          var it = HX.news.add(G, {
            cat: "local", col: "difang", kind: "speech", outlet: provOut, src: "tonggao",
            title: prow.name + "各界收听新年贺词：把嘱托化为" + traitCn(prow) + "的年度行动",
            sub: "转载最高领导人新年贺词 · 本省反响", repostOf: doc.newsIds[0] || "",
            body: [prow.name + "媒体今晚全文转载了国家最高领导人新年贺词。" + provShort(prow.name) + "的读者与基层干部在第一时间收看了播发。",
              "结合本地实际看，当前" + provShort(prow.name) + "地区生产总值增长约 " + ds.gdpYoY + "%，调查失业率约 " + ds.unemp + "%。不少受访者表示，贺词中关于稳岗就业与民生保障的部署，回应了基层最关心的问题。"].concat(doc.paras.slice(1, 2)),
            importance: showMain ? 1 : 1, noAlt: true, noWatch: true, same: docRec.headlineId || docRec.newsId,
            year: c.year, month: 12, day: 31, time: timeStr, place: prow.name, eventKey: "ny:" + Y,
            speechId: docRec.id, docId: doc.id
          });
          if (it) keepNews(G, it);
        });
      })(pi);
    }

    /* 次年 1 月 1 日早晨：32 省负责人独立新年致辞 + 市/县负责人独立新年致辞 */
    for (var qi = 0; qi < 32; qi++) {
      (function (qIdx) {
        var pMin = 7 * 60 + 15 + qIdx * 4;
        var pHH = Math.floor(pMin / 60), pMM = pMin % 60;
        var pTime = (pHH < 10 ? "0" + pHH : "" + pHH) + ":" + (pMM < 10 ? "0" + pMM : "" + pMM);
        pushTask(out, "ny:" + (Y + 1) + ":provSpeech:" + qIdx, ms(Y + 1, 1, 1, pHH, pMM), (Y + 1) + " 省级独立新年致辞 " + qIdx, function (G, t, c) {
          var rows = provList(G); var prow = rows[qIdx]; if (!prow) return;
          var pPl = playerLevelInfo(G);
          var chief = provChiefNpc(G, prow);
          var spName = chief ? chief.name : (prow.name + "主要负责人");
          var spTitle = chief ? chief.title : (/市$/.test(prow.name) ? "市长" : "省长");
          var plRank = fin(G.rank, 0);
          /* 玩家本人担任该省主官时，署名玩家名字 */
          var pcHere = false;
          if (prow.name === pPl.prov && (plRank === 8 || (/市$/.test(prow.name) && plRank === 8))) { spName = pPl.name; spTitle = pPl.title || spTitle; pcHere = true; }
          var scope = buildScope(G, "prov", prow.name);
          var ds = dossier(G, scope, pcHere);
          var seed = "provny|" + prow.name + "|" + (Y + 1) + "|" + spName;
          var style = styleForLocalSeed(seed, chief);
          var sp = { isPc: pcHere, npcId: pcHere ? "pc" : (chief && chief.id || ""), name: spName, title: spTitle, level: "prov", org: prow.name, prov: prow.name };
          var title = spTitle + " " + spName + "发表" + (Y + 1) + "年新年致辞";
          var outR = publishNpcNewYear(G, { sp: sp, scope: scope, ds: ds, style: style, ay: Y + 1, m: 1, d: 1, time: pTime, greetYear: Y + 1, salt: seed, nyKind: "prov", imp: pcHere ? 2 : 2 });
          /* 32 省献词并存入省级媒体本台卷宗；主流卷宗放本省 + 4 个轮替省避免刷屏 */
          if (!pcHere && prow.name !== pPl.prov && (qIdx + Y) % 16 !== 1 && outR && outR.primaryId) {
            var N = HX.news.ensure(G);
            var pid = outR.primaryId;
            var pkeepCopy = G.wsim.pkeep[pid];
            var idx = (N.items || []).findIndex(function (x) { return x.id === pid; });
            if (idx >= 0) N.items.splice(idx, 1);
            /* 存档 pkeep 保留，可在讲话档案、地方专栏与媒体名录中完整读到 */
            outR.doc.provOnly = true;
          }
        });
      })(qi);
    }

    /* 城市与县级新年致辞抽样（玩家所在市县必含 + 跨年份轮替城市/县） */
    pushTask(out, "ny:" + (Y + 1) + ":citySpeech", ms(Y + 1, 1, 1, 9, 0), (Y + 1) + " 地市新年致辞", function (G, t, c) {
      emitCityCountyNewYear(G, Y + 1, c, "city", 5);
      emitCityCountyNewYear(G, Y + 1, c, "county", 4);
    });

    /* 春节团拜与走访慰问（2 月春节窗口，Stage 1 接入报道层） */
    pushTask(out, "ny:" + (Y + 1) + ":spring", ms(Y + 1, 2, 12, 10, 0), (Y + 1) + " 春节团拜与走访慰问", function (G, t, c) {
      var S = ensure(G);
      HX.news.add(G, {
        cat: "society", col: "minsheng", outlet: "zsrb", title: (Y + 1) + " 年春节团拜会举行：共度新春佳节、共话民生实事",
        sub: "春节特别报道 · 团圆与奉献", importance: 2, noAlt: true, noWatch: true,
        year: c.year, month: 2, day: 12, time: "10:00", place: "云津市",
        body: ["新春佳节来临之际，春节团拜会在云津举行，各界代表欢聚一堂、互致新春祝福。节日期间，交通运输、能源保供、医疗值守等部门安排一线力量在岗保障。",
          "许多无法回家团圆的建设者与医护人员表示，岗位上的年夜饭同样温暖，最盼望新的一年孩子学业进步、家里老人身体健康。"]
      });
      var pl = playerLevelInfo(G);
      HX.news.add(G, {
        cat: "local", col: "minsheng", outlet: HX.news.provMediaId(pl.prov), title: pl.prov + "开展春节走访慰问：把温暖送到困难群众心坎上",
        sub: "春节走访慰问 · 民生一线", importance: 1, noAlt: true, noWatch: true,
        year: c.year, month: 2, day: 12, time: "15:00", place: pl.prov, src: "jizhe",
        body: [pl.prov + "各地春节前夕组织走访慰问困难家庭、老党员和基层一线值守人员，送去米面粮油与慰问金，现场协调解决就医、取暖等具体困难。",
          "慰问组表示，节后将持续跟踪回访，把节日关怀变成全年常态帮扶。"]
      });
    });
  }

  function provShort(s) { return String(s || "").replace(/(省|市|自治区)$/, ""); }
  var TRAIT_CN = { metro: "实干", coastal_mfg: "制造", port_trade: "开放", logi: "枢纽", tech: "创新", heavy: "转型", energy: "能源", agri: "农业", eco: "生态", tourism: "文旅", outflow: "增收", rich: "提质", transfer: "振兴" };
  function traitCn(row) {
    if (!row) return "实干";
    if (row.traitLabel && !/[a-z_]/.test(String(row.traitLabel))) return String(row.traitLabel);
    var k = String(row.trait || "");
    return TRAIT_CN[k] || "实干";
  }

  function emitCityCountyNewYear(G, greetYear, cal, tier, sampleN) {
    var pPl = playerLevelInfo(G);
    var picked = [];
    var mustPlace = tier === "city" ? (pPl.city || "") : (pPl.county || "");
    if (mustPlace) picked.push({ prov: pPl.prov, name: mustPlace });
    /* 直接从辖区名录 juris[tier].list 挑轮替地市/县，再由 chiefId 找真实负责人 NPC */
    var jlist = (G.juris && G.juris[tier] && G.juris[tier].list) || [];
    var salt = "nyLC|" + greetYear + "|" + tier;
    var pool = jlist.filter(function (r) { return r && r.name; }).slice();
    pool.sort(function (a, b) { return h32(a.name + salt) - h32(b.name + salt); });
    var seen = {}; seen[mustPlace] = 1;
    for (var i = 0; i < pool.length && picked.length < sampleN; i++) {
      var pl = pool[i].name;
      if (seen[pl]) continue;
      seen[pl] = 1;
      picked.push({ prov: pPl.prov, name: pl });
    }
    picked.forEach(function (it, idx) {
      var scope = buildScope(G, tier, it.prov, it.name);
      var ds = dossier(G, scope, !!it.isPcLocal);
      var chief = it.npc || localChiefNpc(G, it.name, tier, tier === "city" ? /市长/ : /县长|区长|书记/);
      var spName = chief ? chief.name : provShort(it.name) + "负责人";
      var spTitle = chief ? chief.title : (tier === "city" ? "市长" : "县长");
      /* 若玩家本人是该地市/县正职 */
      if (it.name === mustPlace && ((tier === "city" && fin(G.rank, 0) === 6) || (tier === "county" && fin(G.rank, 0) === 4))) { spName = pPl.name; spTitle = pPl.title; }
      var seed = "lcny|" + it.name + "|" + greetYear + "|" + spName;
      var style = styleForLocalSeed(seed, chief);
      var lvl = tier === "city" ? "city" : "county";
      var sp = { isPc: spName === pPl.name && (it.isPcLocal || false), npcId: chief && chief.id || "", name: spName, title: spTitle, level: lvl, org: it.name, prov: it.prov, city: tier === "city" ? it.name : "", county: tier === "county" ? it.name : "" };
      sp.isPc = (sp.name === pPl.name && ((lvl === "city" && fin(G.rank, 0) === 6) || (lvl === "county" && fin(G.rank, 0) === 4)));
      if (sp.isPc) sp.npcId = "pc";
      var hh = 9, mm = tier === "city" ? (10 + idx * 5) : (50 + idx * 4);
      if (mm >= 60) { hh += Math.floor(mm / 60); mm = mm % 60; }
      var timeStr = "0" + hh + ":" + (mm < 10 ? "0" + mm : mm);
      publishNpcNewYear(G, {
        sp: sp, scope: scope, ds: ds, style: style, ay: greetYear, m: 1, d: 1, time: timeStr,
        greetYear: greetYear, salt: seed, nyKind: tier, imp: sp.isPc ? 2 : 1, title: spTitle + " " + spName + "发表" + greetYear + "年新年致辞"
      });
    });
  }

  function findProvOf(G, placeName, npc) {
    if (npc && npc.prov) return npc.prov;
    var npcs = (G.world && G.world.npcs) || [];
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i];
      if (n && n.place === placeName && n.prov) return n.prov;
    }
    /* 按 32 省列表名字无法直接推归属时，读 city 行的 self/同名判断，最后用玩家省兜底（仅影响媒体归属标签，不影响正文账本） */
    return playerLevelInfo(G).prov;
  }

  /* ---------- 多维历史档案检索 ---------- */
  function archiveSearch(G, q) {
    G = G || G_(); q = q || {};
    var kw = String(q.kw || "").trim().toLowerCase();
    var fromY = fin(q.fromY, 0), toY = fin(q.toY, 0);
    var reg = String(q.region || "").trim();
    var per = String(q.person || "").trim();
    var kind = q.kind || "all";
    var out = [], seen = {};
    var S = ensure(G);
    function okCommon(absY, regionTxt, pplTxt, titleTxt, bodyTxt) {
      if (fromY && absY < fromY) return false;
      if (toY && absY > toY) return false;
      if (reg && String(regionTxt || "").indexOf(reg) < 0 && String(titleTxt || "").indexOf(reg) < 0) return false;
      if (per && String(pplTxt || "").indexOf(per) < 0 && String(titleTxt || "").indexOf(per) < 0) return false;
      if (kw) {
        var all = (String(titleTxt || "") + " " + String(bodyTxt || "")).toLowerCase();
        if (all.indexOf(kw) < 0) return false;
      }
      return true;
    }
    function addDoc(doc) {
      if (!doc || seen["d" + doc.id]) return;
      var ppl = (doc.speaker && doc.speaker.name) || "";
      if (kind !== "all" && kind !== "speech") return;
      if (!okCommon(doc.date && doc.date.ay || doc.abs, doc.place, ppl, doc.title, (doc.paras || []).join(" "))) return;
      seen["d" + doc.id] = 1;
      out.push({ type: "speech", typeName: doc.speechType === "newyear" ? "新年贺词/致辞" : "公开讲话/文章", id: doc.id, title: doc.title, dateTxt: (doc.date.ay) + "-" + (doc.date.m) + "-" + (doc.date.d), region: doc.place, person: ppl, sub: (doc.paras && doc.paras[0] || "").slice(0, 80), docId: doc.id });
    }
    function addNews(it, srcTag) {
      if (!it || !it.id || seen["n" + it.id]) return;
      if (kind !== "all" && kind !== "news" && !(kind === "speech" && it.speechId)) return;
      if (it.speechId && kind !== "all" && kind !== "speech" && kind !== "news") return;
      var body = (it.body || []).join(" ");
      if (!okCommon(it.abs, it.place, (it.people || []).join(" "), it.title, body)) return;
      seen["n" + it.id] = 1;
      out.push({ type: "news", typeName: it.speechId ? "讲话报道" : (srcTag || "新闻报道"), id: it.id, title: it.title, dateTxt: it.abs + "-" + (it.month || 1) + (it.day ? "-" + it.day : ""), region: it.place || "", person: "", sub: body.slice(0, 80), newsId: it.id });
    }
    if (kind === "all" || kind === "speech") {
      S.docOrder.forEach(function (id) { addDoc(S.docs[id]); });
      /* 人物档案（含退休/死亡人物永久档案） */
      if (per || kw) {
        var npcs = (G.world && G.world.npcs) || [];
        npcs.forEach(function (n) {
          if (!n || seen["p" + n.id]) return;
          var nm = n.name || "";
          if (per && nm.indexOf(per) < 0) return;
          if (kw && (nm + (n.title || "") + (n.place || "")).toLowerCase().indexOf(kw) < 0 && !(per && nm.indexOf(per) >= 0)) return;
          if (!per && nm !== kw) return;
          var stTxt = n.alive ? (n.status === "retire" || n.status === "retired" ? "退休干部" : "在册人物") : "已故人物（永久档案）";
          seen["p" + n.id] = 1;
          out.push({ type: "person", typeName: stTxt, id: n.id, title: nm + " · " + (n.title || "履历档案"), dateTxt: "生年/在任档案", region: n.place || n.jur || "", person: nm, sub: stTxt + " · 点击查看完整履历、关系与人生节点", npcId: n.id });
        });
      }
    }
    if (kind === "all" || kind === "news") {
      (G.news && G.news.items || []).forEach(function (it) { addNews(it); });
      var pk = (G.wsim && G.wsim.pkeep) || {};
      Object.keys(pk).forEach(function (id) { addNews(pk[id], "讲话/文献报道存档"); });
      try {
        if (root.HX.worldArc && HX.worldArc.newsAll) {
          var wa = HX.worldArc.newsAll(G) || [];
          for (var i = 0; i < wa.length; i++) addNews(wa[i], "历史归档新闻");
        }
      } catch (eW) { }
    }
    if (kind === "doc" || kind === "report") {
      /* 预留公文检索入口：玩家既有公文卷宗 */
      (G.sumDocs || []).concat(G.noticeDocs || [], G.dutyDocs || []).forEach(function (d) {
        if (!d) return;
        var txt = JSON.stringify(d).slice(0, 800);
        if (kw && txt.toLowerCase().indexOf(kw) < 0) return;
        out.push({ type: "docText", typeName: "公文卷宗", id: d.id || String(out.length), title: d.title || "机关公文", dateTxt: String(d.ay || d.year || ""), region: "", person: "", sub: txt.slice(0, 80), rawDoc: d });
      });
    }
    out.sort(function (a, b) { return String(b.dateTxt).localeCompare(String(a.dateTxt)); });
    return out.slice(0, 80);
  }

  /* ---------- UI ---------- */
  function openHall(tab) {
    var G = G_(); if (!G) return;
    var S = ensure(G);
    S.ui.tab = tab || "hall"; S.ui.docId = ""; S.ui.viewId = "";
    G.screen = "speech";
    try { if (root.closeScreen && G.flow) G.flow = null; } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e2) { }
    if (typeof root.render === "function") root.render();
  }

  function openCompose(typeKey, opts) {
    var G = G_(); if (!G) return false;
    var ck = canSpeak(typeKey, G);
    if (!ck.ok) { if (root.toast) root.toast(ck.why); return false; }
    var S = ensure(G);
    S.draft = buildDraft(G, typeKey, opts);
    if (!S.draft || S.draft.err) { if (root.toast) root.toast((S.draft && S.draft.err) || "无法起草"); return false; }
    S.ui.tab = "edit"; S.ui.viewId = ""; S.ui.docId = "";
    if (typeof root.render === "function") root.render();
    return true;
  }

  function setStyle(st) {
    var G = G_(); if (!G || !STYLES[st]) return;
    var S = ensure(G); if (!S.draft) return;
    var oldParas = (S.draft.paras || []).join("\n\n");
    var dr = buildDraft(G, S.draft.type, { force: true, style: st, salt: "style" + st });
    /* 若玩家已手动改稿则提醒覆盖（不弹窗，UI 提供撤销提示文案） */
    S.draft = dr;
    S.draft.style = st;
    if (typeof root.render === "function") root.render();
  }

  function setTitle(v) { var S = ensure(G_()); if (S && S.draft) S.draft.title = String(v || ""); }
  function setBody(v) {
    var S = ensure(G_()); if (!S || !S.draft) return;
    S.draft.paras = String(v || "").split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    S.draft.bodyText = String(v || "");
    S.draft.edited = true;
  }
  function saveDraftOnly() {
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    if (root.toast) root.toast("草稿已存入卷宗，可随时回来继续修改");
  }
  function publishUI() {
    var G = G_(); if (!G) return;
    var S = ensure(G);
    if (S.draft && S.draft.bodyText) S.draft.paras = String(S.draft.bodyText).split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    var r = publishPlayerDraft(G);
    if (r && r.err) { if (root.toast) root.toast(r.err); return false; }
    if (typeof root.render === "function") root.render();
    return true;
  }

  function setUiTab(t) {
    var S = ensure(G_()); if (!S) return;
    S.ui.tab = t; S.ui.docId = ""; S.ui.viewId = "";
    if (typeof root.render === "function") root.render();
  }
  function setNyYear(y) {
    var S = ensure(G_()); if (!S) return;
    S.ui.nyYear = parseInt(y, 10) || 0;
    if (typeof root.render === "function") root.render();
  }
  function openDoc(docId, fromTab) {
    var G = G_(); if (!G) return;
    var S = ensure(G); if (!S.docs[docId]) { if (root.toast) root.toast("未找到该文献原件"); return; }
    S.ui.prevTab = S.ui.tab || fromTab || "ny";
    S.ui.tab = "doc"; S.ui.docId = docId; S.ui.viewId = "";
    G.screen = "speech";
    if (typeof root.render === "function") root.render();
  }
  function openSpeechView(spId) {
    var S = ensure(G_()); if (!S) return;
    S.ui.tab = "view"; S.ui.viewId = spId; S.ui.docId = "";
    if (typeof root.render === "function") root.render();
  }
  function openNewsFromSpeech(newsId) {
    var G = G_(); if (!G) return;
    if (HX.news && HX.news.openArticle) { HX.news.openArticle(newsId); }
  }
  function goArchiveSearch() {
    var G = G_(), d = root.document; if (!G || !d) return;
    var S = ensure(G);
    function val(id) { var el = d.getElementById(id); return el ? el.value : ""; }
    S.ui.arcQ = { kw: val("sp-a-kw"), fromY: parseInt(val("sp-a-from"), 10) || 0, toY: parseInt(val("sp-a-to"), 10) || 0, region: val("sp-a-reg"), person: val("sp-a-per"), kind: val("sp-a-kind") || "all" };
    if (typeof root.render === "function") root.render();
  }

  function canBack() {
    var S = ensure(G_()); if (!S || !S.ui) return false;
    return S.ui.tab === "doc" || S.ui.tab === "edit" || S.ui.tab === "view";
  }
  function back() {
    var S = ensure(G_()); if (!S) return;
    if (S.ui.tab === "doc") S.ui.tab = S.ui.prevTab || "ny";
    else S.ui.tab = "hall";
    S.ui.docId = ""; S.ui.viewId = "";
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    if (typeof root.render === "function") root.render();
  }
  function onPop() {
    if (canBack()) { back(); return true; }
    return false;
  }

  function injectCss() {
    if (root.document && root.document.getElementById("sp-css")) return;
    if (!root.document) return;
    var st = root.document.createElement("style"); st.id = "sp-css";
    st.textContent = [
      ".sp-wrap{max-width:1240px;margin:0 auto}",
      ".sp-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}",
      ".sp-tab{min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);font-size:13px;cursor:pointer}",
      ".sp-tab.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".sp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}",
      ".sp-card{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:14px;display:flex;flex-direction:column;gap:8px}",
      ".sp-card h3{margin:0;font-size:15px;color:var(--ink);font-weight:700}",
      ".sp-meta{font-size:12px;color:var(--ink-3);line-height:1.6}",
      ".sp-badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper-3);color:var(--ink-2);margin-right:5px}",
      ".sp-badge.seal{color:var(--seal);border-color:var(--seal-soft);background:var(--seal-soft)}",
      ".sp-badge.pine{color:var(--pine);border-color:var(--pine-soft);background:var(--pine-soft)}",
      ".sp-btn{min-height:44px;padding:0 16px;border-radius:var(--r);border:1px solid var(--navy);background:var(--navy);color:var(--paper);font-size:13px;cursor:pointer}",
      ".sp-btn.ghost{background:var(--paper-2);color:var(--ink-2);border-color:var(--line-2)}",
      ".sp-btn.seal{background:var(--seal);border-color:var(--seal);color:var(--paper)}",
      ".sp-btnrow{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}",
      ".sp-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:16px;margin-bottom:14px}",
      ".sp-panel h3{margin:0 0 10px;font-size:15px}",
      ".sp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}",
      ".sp-kpi{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:10px 12px}",
      ".sp-kpi span{display:block;font-size:11px;color:var(--ink-3)}",
      ".sp-kpi b{display:block;font-size:16px;margin-top:4px;color:var(--ink)}",
      ".sp-ok{font-size:12.5px;color:var(--pine);line-height:1.7}",
      ".sp-bad{font-size:12.5px;color:var(--seal);line-height:1.7}",
      ".sp-in,.sp-sel{width:100%;min-height:44px;padding:8px 11px;border:1px solid var(--line-2);border-radius:8px;background:var(--paper);color:var(--ink);font-size:13px;box-sizing:border-box}",
      ".sp-ta{width:100%;min-height:420px;padding:14px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper);color:var(--ink);font-size:14px;line-height:1.85;box-sizing:border-box;font-family:inherit;resize:vertical}",
      ".sp-doc{background:var(--paper);border:1px solid var(--line);border-radius:var(--r);padding:26px 30px;max-width:920px;margin:0 auto}",
      ".sp-doc h1{font-size:21px;line-height:1.45;margin:0 0 10px;color:var(--ink);text-align:center}",
      ".sp-doc .dh{text-align:center;font-size:12px;color:var(--ink-3);border-bottom:2px solid var(--seal);padding-bottom:14px;margin-bottom:18px}",
      ".sp-doc p{font-size:14.5px;line-height:2.05;text-indent:2em;margin:0 0 13px;color:var(--ink)}",
      ".sp-doc p.noind{text-indent:0}",
      ".sp-row{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px 14px;margin-bottom:10px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}",
      ".sp-row .t{font-size:14px;font-weight:600;color:var(--ink)}",
      ".sp-aform{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".sp-aform label{font-size:12px;color:var(--ink-2);display:block}",
      ".sp-aform label input,.sp-aform label select{margin-top:5px}",
      ".sp-help{font-size:12px;color:var(--ink-3);line-height:1.7;margin-top:10px}",
      "@media (max-width:980px){.sp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.sp-aform{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media (max-width:760px){.sp-grid,.sp-aform{grid-template-columns:1fr}.sp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.sp-doc{padding:16px 14px}.sp-doc h1{font-size:18px}.sp-doc p{font-size:14px}.sp-tab{flex:1 1 auto}}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(st);
  }

  function dossierHtml(ds) {
    if (!ds) return "";
    return '<div class="sp-panel"><h3>真实政绩与账本底稿（系统据实采集，不会替你粉饰）</h3>'
      + '<div class="sp-kpis">'
      + '<div class="sp-kpi"><span>地区生产总值（' + esc(ds.statAbs) + ' 核算）</span><b>' + esc(yi(ds.gdpYi)) + ' 亿元</b></div>'
      + '<div class="sp-kpi"><span>同比增速</span><b>' + esc(ds.gdpYoY) + '%</b></div>'
      + '<div class="sp-kpi"><span>调查失业率</span><b>' + esc(ds.unemp) + '%</b></div>'
      + '<div class="sp-kpi"><span>财政收入 / 支出（亿元）</span><b>' + esc(yi(ds.revYi)) + ' / ' + esc(yi(ds.expYi)) + '</b></div>'
      + '<div class="sp-kpi"><span>财政收支缺口</span><b>' + esc(yi(ds.deficitYi)) + ' 亿元</b></div>'
      + '<div class="sp-kpi"><span>债务与生产总值之比</span><b>' + esc(ds.debtRatio) + '%</b></div>'
      + '<div class="sp-kpi"><span>人均可支配收入</span><b>' + esc(ds.income) + ' 万元</b></div>'
      + '<div class="sp-kpi"><span>短板维度（当前值）</span><b>' + esc(ds.weakName) + ' ' + esc(ds.weakVal) + '</b></div>'
      + '</div>'
      + '<div style="margin-top:10px"><div class="sp-ok">可肯定之处：' + ds.goods.map(esc).join("；") + '</div>'
      + '<div class="sp-bad" style="margin-top:6px">必须正视的问题（将写入讲话）：' + ds.problems.map(esc).join("；") + '</div></div></div>';
  }

  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var S = ensure(G);
    var tab = S.ui.tab || "hall";
    var topR = '<button class="icon-btn" onclick="closeScreen()">返回</button>';
    var titleTxt = "公开讲话与年度政治活动", subTxt = "按职务权限开放 · 数据底稿据实生成 · 分级媒体传播";
    var nav = '<div class="sp-tabs">'
      + '<button class="sp-tab' + (tab === "hall" || tab === "edit" ? " on" : "") + '" onclick="HX.speech.setUiTab(\'hall\')">发表大厅</button>'
      + '<button class="sp-tab' + (tab === "mine" || tab === "view" ? " on" : "") + '" onclick="HX.speech.setUiTab(\'mine\')">我的讲话（' + S.list.filter(function (x) { return x.pc; }).length + '）</button>'
      + '<button class="sp-tab' + (tab === "ny" || tab === "doc" && S.ui.prevTab === "ny" ? " on" : "") + '" onclick="HX.speech.setUiTab(\'ny\')">年度贺词与致辞档案</button>'
      + '<button class="sp-tab' + (tab === "arc" ? " on" : "") + '" onclick="HX.speech.setUiTab(\'arc\')">历史档案检索</button>'
      + '</div>';

    var body = "";
    if (tab === "hall") body = hallHtml(G, S);
    else if (tab === "edit") body = editHtml(G, S);
    else if (tab === "mine") body = mineHtml(G, S);
    else if (tab === "view") body = viewSpeechHtml(G, S);
    else if (tab === "ny") body = nyHtml(G, S);
    else if (tab === "doc") body = docHtml(G, S);
    else if (tab === "arc") body = arcHtml(G, S);

    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop(titleTxt, subTxt + " · " + (root.HX.wtime ? HX.wtime.cursorText(G) : ""), topR) : "")
      + '<div class="screen-body"><div class="sp-wrap">' + nav + body + '</div></div></div></div>';
  }

  function hallHtml(G, S) {
    var pl = playerLevelInfo(G);
    var allowed = allowedTypes(G), locked = SPEECH_TYPES.filter(function (t) { return !canSpeak(t.k, G).ok; });
    var h = '<div class="sp-panel"><b>' + esc(pl.name) + '</b> · 现任 ' + esc(pl.title || "") + ' · 任职地 ' + esc(pl.place || pl.prov)
      + '<div class="sp-help">系统只开放你当前职务、任期与时间节点允许的讲话类型。讲话初稿自动引用辖区经济、财政、就业、企业与灾害实账；发表后按你的层级向媒体供稿，上级媒体是否转载取决于讲话分量与实绩。</div></div>';
    h += '<div class="sp-grid">';
    h += allowed.map(function (t) {
      var ck = canSpeak(t.k, G);
      var label = t.k === "newyear" && pl.level !== "national" ? "新年致辞（地方版）" : t.name;
      return '<div class="sp-card" data-stype-card="' + t.k + '"><h3>' + esc(label) + '</h3>'
        + '<div><span class="sp-badge pine">可发表</span><span class="sp-badge">' + esc(t.window) + '</span></div>'
        + '<div class="sp-meta">' + esc(ck.why) + '</div>'
        + '<div class="sp-btnrow" style="margin-top:auto"><button class="sp-btn" data-speak-type="' + t.k + '" onclick="HX.speech.openCompose(\'' + t.k + '\')">查看政绩底稿并起草</button></div></div>';
    }).join("");
    h += '</div>';
    if (!allowed.length) h += '<div class="sp-panel"><div class="sp-help">当前职位（' + esc(pl.title) + '）暂未开放公开讲话权限。职务晋升或到相应时间节点后，这里会出现可发表的讲话类型。</div></div>';
    if (locked.length) {
      h += '<details class="sp-panel" style="margin-top:14px"><summary style="cursor:pointer;font-size:13px;color:var(--ink-2);min-height:28px">当前未开放的讲话类型（' + locked.length + ' 类，点开看原因）</summary>'
        + locked.map(function (t) { return '<div class="sp-meta" style="padding:6px 0;border-bottom:1px solid var(--line)"><b>' + esc(t.name) + '</b>：' + esc(canSpeak(t.k, G).why) + '</div>'; }).join("") + '</details>';
    }
    return h;
  }

  function editHtml(G, S) {
    var dr = S.draft;
    if (!dr) return '<div class="sp-panel">草稿不存在，<button class="sp-btn ghost" onclick="HX.speech.setUiTab(\'hall\')">返回大厅</button></div>';
    var ck = canSpeak(dr.type, G);
    var bt = (dr.bodyText !== undefined) ? dr.bodyText : (dr.paras || []).join("\n\n");
    var h = dossierHtml(dr.ds);
    h += '<div class="sp-panel"><h3>讲话草稿：' + esc(dr.type === "work_report" ? "政府工作报告" : (typeDef(dr.type) || {}).short) + '</h3>'
      + '<div class="sp-meta" style="margin-bottom:8px">语言风格：</div><div class="sp-tabs" style="margin:0 0 12px">'
      + STYLE_KEYS.map(function (k) { return '<button class="sp-tab' + (dr.style === k ? " on" : "") + '" onclick="HX.speech.setStyle(\'' + k + '\')">' + esc(STYLES[k].n) + '</button>'; }).join("")
      + '</div>'
      + '<label class="sp-meta">讲话标题（可直接修改）</label>'
      + '<input class="sp-in" id="sp-title-in" value="' + esc(dr.title) + '" oninput="HX.speech.setTitle(this.value)" style="margin:6px 0 12px">'
      + '<label class="sp-meta">正文（段落之间空一行；可直接改写增删，所有数字底稿见上方）</label>'
      + '<textarea class="sp-ta" id="sp-body-ta" oninput="HX.speech.setBody(this.value)">' + esc(bt) + '</textarea>'
      + '<div class="sp-help">将记入讲话档案的量化目标：' + (dr.goals || []).map(function (g) { return esc(g.text); }).join("；") + '</div>'
      + '<div class="sp-btnrow">'
      + '<button class="sp-btn seal" id="sp-publish-btn" ' + (ck.ok ? "" : "disabled ") + 'onclick="HX.speech.publishUI()">确认公开发表</button>'
      + '<button class="sp-btn ghost" onclick="HX.speech.saveDraftOnly()">保存草稿</button>'
      + '<button class="sp-btn ghost" onclick="HX.speech.setUiTab(\'hall\')">放弃/返回大厅</button>'
      + '<span class="sp-meta">' + esc(ck.why) + '</span></div></div>';
    return h;
  }

  function mineHtml(G, S) {
    var mine = S.list.filter(function (x) { return x.pc; }).slice().reverse();
    var h = '<div class="sp-panel"><h3>我的公开讲话台账（共 ' + mine.length + ' 篇）</h3><div class="sp-help">每一篇讲话的完整原文永久保存在你的文献档案中；历史新年贺词与政府工作报告会自动对照往年量化目标。</div></div>';
    if (!mine.length) return h + '<div class="sp-panel"><div class="sp-help">你还没有公开发表过讲话。到「发表大厅」选择当前职务允许的讲话类型起草并发表吧。</div></div>';
    h += mine.map(function (r) {
      var dn = S.docs[r.docId];
      var mCount = dn ? dn.newsIds.length : 0;
      return '<div class="sp-row"><div style="flex:1;min-width:220px"><div class="t">' + esc(r.title) + '</div>'
        + '<div class="sp-meta">' + esc(r.dateStr) + ' · ' + esc((STYLES[r.style] || {}).n || "") + ' · 刊发/转载报道 ' + mCount + ' 篇 · ' + (r.repostCount || 0) + ' 篇相关跟进</div></div>'
        + '<div class="sp-btnrow" style="margin:0"><button class="sp-btn ghost" onclick="HX.speech.openSpeechView(\'' + r.id + '\')">传播详情</button>'
        + '<button class="sp-btn" onclick="HX.speech.openDoc(\'' + r.docId + '\',\'mine\')">阅读全文</button></div></div>';
    }).join("");
    return h;
  }

  function viewSpeechHtml(G, S) {
    var r = null;
    for (var i = 0; i < S.list.length; i++) if (S.list[i].id === S.ui.viewId) r = S.list[i];
    if (!r) return mineHtml(G, S);
    var doc = S.docs[r.docId];
    var h = '<div class="sp-panel"><h3>讲话发表回执</h3>'
      + '<div class="sp-meta">' + esc(r.title) + '<br>发表时刻：' + esc(r.dateStr) + '（北京时间） · 讲话人：' + esc(r.speakerTitle) + ' ' + esc(r.speakerName) + '</div>'
      + '<div style="margin-top:10px"><span class="sp-badge seal">传播统计</span><span class="sp-meta">关联报道与转载共 ' + (doc ? doc.newsIds.length : 0) + ' 篇，NPC 记忆提及写入 ' + (r.memTouched || 0) + ' 位人物</span></div>'
      + '<div class="sp-btnrow"><button class="sp-btn" onclick="HX.speech.openDoc(\'' + r.docId + '\',\'mine\')">阅读权威全文</button>'
      + '<button class="sp-btn ghost" onclick="HX.speech.setUiTab(\'mine\')">返回我的讲话</button></div></div>';
    if (doc && doc.newsIds.length) {
      h += '<div class="sp-panel"><h3>刊发、转载与跟进报道（点击读原稿）</h3>' + doc.newsIds.map(function (nid) {
        return '<div class="sp-row"><div class="t">报道编号 ' + esc(nid) + '</div><button class="sp-btn ghost" onclick="HX.speech.openNewsFromSpeech(\'' + nid + '\')">在新闻中心打开</button></div>';
      }).join("") + '</div>';
    }
    return h;
  }

  function nyHtml(G, S) {
    var curAy = root.absYear ? root.absYear() : 2000;
    var avail = {};
    S.list.forEach(function (r) {
      if (r.type !== "newyear") return;
      /* 12-31 的国家贺词归属于次年的年度贺词序列 */
      var k = (r.m === 12 ? r.ay + 1 : r.ay);
      avail[k] = (avail[k] || 0) + 1;
    });
    var keys = Object.keys(avail).map(Number).sort(function (a, b) { return b - a; });
    if (!keys.length) keys = [curAy + 1];
    var sel = S.ui.nyYear && avail[S.ui.nyYear] ? S.ui.nyYear : keys[0];
    var list = S.list.filter(function (r) { return r.type === "newyear" && (r.m === 12 ? r.ay + 1 : r.ay) === sel; });
    var nat = list.filter(function (r) { return r.level === "national"; });
    var prov = list.filter(function (r) { return r.level === "prov"; });
    var city = list.filter(function (r) { return r.level === "city"; });
    var cty = list.filter(function (r) { return r.level === "county"; });

    function group(title, arr, desc) {
      if (!arr.length) return "";
      return '<div class="sp-panel"><h3>' + esc(title) + '（' + arr.length + ' 篇）</h3><div class="sp-help">' + esc(desc) + '</div><div style="margin-top:10px">'
        + arr.map(function (r) {
          var doc = S.docs[r.docId];
          return '<div class="sp-row"><div style="flex:1;min-width:200px"><div class="t">' + esc(r.title) + '</div>'
            + '<div class="sp-meta">' + esc(r.dateStr) + ' · 语言风格：' + esc((STYLES[r.style] || {}).n || "") + ' · 目标：' + esc((r.goals && r.goals[0] && r.goals[0].text) || "") + '</div></div>'
            + '<div class="sp-btnrow" style="margin:0"><button class="sp-btn ghost" onclick="HX.speech.openDoc(\'' + r.docId + '\',\'ny\')">读全文</button>'
            + (r.newsId ? '<button class="sp-btn ghost" onclick="HX.speech.openNewsFromSpeech(\'' + r.newsId + '\')">看报道</button>' : '') + '</div></div>';
        }).join("") + '</div></div>';
    }
    return '<div class="sp-panel"><b>新年政治活动档案（按公历年份归档）</b>'
      + '<div class="sp-help">国家最高领导人新年贺词固定在 12 月 31 日 19:00 发表（19:20 国家媒体刊全文与解读、当晚地方转载）；次年 1 月 1 日早晨，32 个省级行政区负责人及各地市县负责人分别发表各自的新年致辞。</div>'
      + '<div class="sp-btnrow"><span class="sp-meta">选择年度（次年起始年）：</span><select class="sp-sel" style="max-width:220px" onchange="HX.speech.setNyYear(this.value)">'
      + keys.map(function (y) { return '<option value="' + y + '"' + (y === sel ? " selected" : "") + '>' + (y - 1) + ' 岁末—' + y + ' 元旦（共 ' + avail[y] + ' 篇）</option>'; }).join("")
      + '</select></div></div>'
      + group("国家领导人新年贺词", nat, "包含 12 月 31 日 19:00 播发的完整讲话原件。")
      + group("各省级行政区负责人新年致辞", prov, "32 个省份/直辖市各自撰写：不同讲话人、不同经济底账、不同语言风格与目标。")
      + group("地市负责人新年致辞", city, "玩家所在城市及各年轮换的地市负责人致辞。")
      + group("县（区）负责人新年致辞", cty, "玩家所在县（区）及抽样县域负责人致辞。");
  }

  function docHtml(G, S) {
    var doc = S.docs[S.ui.docId];
    if (!doc) return '<div class="sp-panel">未找到该文献，<button class="sp-btn ghost" onclick="HX.speech.setUiTab(\'hall\')">返回</button></div>';
    var related = (doc.newsIds || []).concat(doc.repostIds || []).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    return '<div class="sp-doc" data-doc-id="' + esc(doc.id) + '">'
      + '<div class="dh">' + (doc.speechType === "newyear" ? "国家文献 · 新年政治活动档案" : "公开讲话文献档案") + '　编号 ' + esc(doc.id) + '</div>'
      + '<h1>' + esc(doc.title) + '</h1>'
      + (doc.sub ? '<div style="text-align:center;font-size:13px;color:var(--ink-2);margin-bottom:8px">' + esc(doc.sub) + '</div>' : "")
      + '<div class="sp-meta" style="text-align:center;margin-bottom:16px">讲话人：' + esc(doc.speaker.title) + ' ' + esc(doc.speaker.name)
      + '　|　发表时间（北京时间）：' + doc.date.ay + ' 年 ' + doc.date.m + ' 月 ' + doc.date.d + ' 日 ' + esc(doc.date.time)
      + '　|　语言风格：' + esc(doc.styleName || "") + (doc.compact ? '　|　（地方旧档摘要版）' : '　|　全文完整保存') + '</div>'
      + (doc.paras || []).map(function (p) { return '<p class="' + (/^（|^【|^一、|^二、|^三、/.test(p) ? "noind" : "") + '">' + esc(p).replace(/\n/g, "<br>") + '</p>'; }).join("")
      + '<div class="sp-panel" style="margin-top:20px"><h3>本篇讲话提出的量化目标（纳入后续报告对照）</h3>'
      + (doc.goals || []).map(function (g) { return '<div class="sp-meta">· ' + esc(g.text) + '</div>'; }).join("") + '</div>'
      + (related.length ? '<div class="sp-btnrow">' + related.slice(0, 10).map(function (nid) { return '<button class="sp-btn ghost" onclick="HX.speech.openNewsFromSpeech(\'' + nid + '\')">查看相关报道 ' + esc(nid) + '</button>'; }).join("") + '</div>' : '')
      + '<div class="sp-btnrow"><button class="sp-btn" onclick="HX.speech.back()">← 返回</button></div></div>';
  }

  function arcHtml(G, S) {
    var q = S.ui.arcQ || { kw: "", fromY: 0, toY: 0, region: "", person: "", kind: "all" };
    var res = S.ui.arcQ ? archiveSearch(G, q) : [];
    return '<div class="sp-panel"><h3>历史档案多维检索（讲话 / 公文 / 新闻 / 人物永久档案）</h3>'
      + '<div class="sp-aform">'
      + '<label>关键词<input class="sp-in" id="sp-a-kw" value="' + esc(q.kw || "") + '" placeholder="如：就业、贺词、产业"></label>'
      + '<label>起始公历年<input class="sp-in" id="sp-a-from" type="number" value="' + (q.fromY || "") + '" placeholder="如 2000"></label>'
      + '<label>截止公历年<input class="sp-in" id="sp-a-to" type="number" value="' + (q.toY || "") + '" placeholder="如 2030"></label>'
      + '<label>地区<input class="sp-in" id="sp-a-reg" value="' + esc(q.region || "") + '" placeholder="如 东澜省 / 凤川省"></label>'
      + '<label>人物（含已故/退休）<input class="sp-in" id="sp-a-per" value="' + esc(q.person || "") + '" placeholder="输入姓名"></label>'
      + '<label>档案类型<select class="sp-sel" id="sp-a-kind">'
      + [['all', "全部类型"], ["speech", "讲话 / 贺词 / 人物"], ["news", "新闻与报道"], ["doc", "机关公文卷宗"]].map(function (k) { return '<option value="' + k[0] + '"' + ((q.kind || "all") === k[0] ? " selected" : "") + '>' + k[1] + '</option>'; }).join("")
      + '</select></label></div>'
      + '<div class="sp-btnrow"><button class="sp-btn" onclick="HX.speech.goArchiveSearch()">执行检索</button><span class="sp-meta">' + (S.ui.arcQ ? ("命中 " + res.length + " 条（最多显示 80 条）") : "输入条件后点检索；也可直接点下方本年讲话档案") + '</span></div></div>'
      + (S.ui.arcQ ? res.map(function (r) {
        var btn = r.docId ? '<button class="sp-btn ghost" onclick="HX.speech.openDoc(\'' + r.docId + '\',\'arc\')">读原件</button>'
          : r.newsId ? '<button class="sp-btn ghost" onclick="HX.speech.openNewsFromSpeech(\'' + r.newsId + '\')">读报道</button>'
          : r.npcId ? '<button class="sp-btn ghost" onclick="openPerson(\'' + r.npcId + '\')">看人物档案</button>' : '';
        return '<div class="sp-row"><div style="flex:1;min-width:200px"><span class="sp-badge">' + esc(r.typeName) + '</span><span class="sp-meta">' + esc(r.dateTxt) + ' · ' + esc(r.region || "") + '</span>'
          + '<div class="t" style="margin-top:5px">' + esc(r.title) + '</div><div class="sp-meta">' + esc(r.sub || "") + '</div></div>' + btn + '</div>';
      }).join("") : "");
  }

  HX.speech = {
    STYLES: STYLES, STYLE_KEYS: STYLE_KEYS, SPEECH_TYPES: SPEECH_TYPES,
    ensure: ensure, canSpeak: canSpeak, allowedTypes: allowedTypes, anyAllowed: anyAllowed,
    playerLevelInfo: playerLevelInfo, dossier: dossier, buildScope: buildScope,
    buildDraft: buildDraft, buildParas: buildParas, publishPlayerDraft: publishPlayerDraft,
    publishNpcNewYear: publishNpcNewYear, nationalLeader: nationalLeader, provList: provList,
    provChiefNpc: provChiefNpc, archiveSearch: archiveSearch, keepNews: keepNews,
    registerProviders: registerProviders, openHall: openHall, openCompose: openCompose,
    setStyle: setStyle, setTitle: setTitle, setBody: setBody, saveDraftOnly: saveDraftOnly, publishUI: publishUI,
    setUiTab: setUiTab, setNyYear: setNyYear, openDoc: openDoc, openSpeechView: openSpeechView,
    openNewsFromSpeech: openNewsFromSpeech, goArchiveSearch: goArchiveSearch,
    canBack: canBack, back: back, onPop: onPop, screenHtml: screenHtml
  };

  /* 挂到 HX.wtime（若 wtime 脚本已执行；否则在 load 时再挂） */
  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
  if (root.addEventListener) {
    root.addEventListener("load", function () {
      try { if (root.HX.wtime && !root.HX.wtime.installed()) root.HX.wtime.install(); root.HX.wtime.alignOnLoad(root.G); } catch (e) { }
    });
  }
})(typeof window !== "undefined" ? window : globalThis);
