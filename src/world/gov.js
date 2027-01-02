(function (root) {
  "use strict";
  /* HX.gov —— 政府真实运转：NPC 自治会议、四级年度工作报告、政策月度执行、统一督查（世界生态升级 阶段二）
     原则：
     1) 所有数值读既有系统：juris 省/市/县账本、macro 失业与物价、policy 分省执行、admin 批办、agendaLedger 台账、
        news.watch 督办、live 灾害、projects 工程；不另建一套平行底账；
     2) NPC 会议按级别与职责选人：国家（G.leadership）、省（juris.prov 主官 + 省名册）、市/县（juris 行主官与同辖区干部），
        每场会都有议题、参加人员、讨论结果、后续任务；玩家可按职位列席或提交议题；
     3) 年度工作报告（国家/省/市/县）8 段全部由真实数据生成，量化目标分解到部门并落账跟踪，次年对照评价；
     4) 政策执行按月推进：地方执行差异（积极/缓慢/资金不足/部门推诿/基层落实困难/效果不符预期）落记录、发新闻；
     5) 统一督查引擎：问题与整改率由关联政策执行率、财政质量、台账回告、批办办结率与对象态度（认真/敷衍/推诿/隐瞒）
        共同决定，三套督办（admin / agendaLedger / news.watch）用映射字段互认，不合并数据结构；
     6) 调度挂 HX.wtime（北京时间游标），任务纯函数 + 种子哈希，快推不漏、同年不重复；状态存 G.wsim.gov，严格有界。 */

  if (!root.HX) root.HX = {};
  var HX = root.HX;

  function G_() { return root.G || null; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function r2(v) { return Math.round(fin(v, 0) * 100) / 100; }
  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function h32(s) {
    s = String(s === undefined || s === null ? "" : s);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rngFrom(seedStr) {
    var s = (h32(seedStr) || 1) >>> 0;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }
  function pickSeed(arr, seedStr) { return (arr && arr.length) ? arr[h32(seedStr) % arr.length] : ""; }
  function curAbsY(G) {
    try { if (root.absYear) return root.absYear(); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(G && G.year, 1) - 1;
  }
  function absYOfG(G, y) {
    try { if (root.absYearOf) return root.absYearOf(y); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(y, 1) - 1;
  }
  function fmtYi(v) {
    v = Math.round(fin(v, 0) * 10) / 10;
    return v.toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 亿元";
  }
  function fmtW(v) { return Math.round(fin(v, 0)) + " 万元"; }
  function pct(v) { return r1(v) + "%"; }
  function ymOf(y, m) { return fin(y, 0) * 12 + fin(m, 1); }

  var DIMK = ["economy", "finance", "livelihood", "environment", "safety", "petition"];
  var DIMN = { economy: "经济发展动能", finance: "财政可持续", livelihood: "民生保障", environment: "生态环境", safety: "安全治理", petition: "基层矛盾化解" };
  var LEVEL_N = { nation: "全国", prov: "省级", city: "市级", county: "县级" };
  var LEVEL_ORG = { nation: "政务院", prov: "省政府", city: "市政府", county: "县政府" };
  var LOCAL_DEPT = {
    drc: "发展改革部门", miit: "工业和信息化部门", mof: "财政部门", mca: "民政部门", mee: "生态环境部门",
    mot: "交通运输部门", mara: "农业农村部门", mem: "应急管理部门", edu: "教育部门", nhc: "卫生健康部门",
    mohrss: "人力资源和社会保障部门", mohurd: "住房和城乡建设部门", mwr: "水利部门", mofcom: "商务部门",
    mct: "文化和旅游部门", most: "科技部门"
  };
  function deptNameOf(level, k) {
    if (level === "nation") {
      try { var d = (root.DEPT_MAP || {})[k]; if (d) return d.n; } catch (e) { }
      return k;
    }
    return LOCAL_DEPT[k] || k;
  }
  function dimDept(k) {
    if (k === "finance") return "mof";
    if (k === "livelihood") return "mca";
    if (k === "environment") return "mee";
    if (k === "safety") return "mem";
    if (k === "petition") return "mca";
    return "drc";
  }

  /* ---------- 会议类型（NPC 自治七类） ---------- */
  var MEET_TYPES = {
    exec: { k: "exec", n: "常务会议", col: "shizheng" },
    econ: { k: "econ", n: "经济工作会议", col: "jingji" },
    special: { k: "special", n: "专题工作会议", col: "shizheng" },
    summary: { k: "summary", n: "年度总结会议", col: "shizheng" },
    project: { k: "project", n: "项目协调会议", col: "jingji" },
    emergency: { k: "emergency", n: "应急工作会议", col: "minsheng" },
    personnel: { k: "personnel", n: "人事会议", col: "renshi" }
  };
  var ATT_N = { serious: "认真整改", perfunctory: "敷衍整改", shirk: "推诿扯皮", conceal: "隐瞒不报" };
  var KIND_N = { project: "重点项目", fund: "财政资金", livelihood: "民生工程", policy: "政策落实" };

  /* ---------- 状态 ---------- */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var S = G.wsim.gov;
    if (!S || typeof S !== "object" || Array.isArray(S)) S = G.wsim.gov = {};
    if (typeof S.seq !== "number" || isNaN(S.seq)) S.seq = 0;
    if (!Array.isArray(S.meet)) S.meet = [];
    if (!Array.isArray(S.reports)) S.reports = [];
    if (!Array.isArray(S.natRep)) S.natRep = [];
    if (!Array.isArray(S.goals)) S.goals = [];
    if (!Array.isArray(S.insp)) S.insp = [];
    if (!Array.isArray(S.polLog)) S.polLog = [];
    if (!Array.isArray(S.pending)) S.pending = [];
    if (!S.ui || typeof S.ui !== "object") S.ui = { tab: "meet", lvl: "nation", reg: "", repId: "", meetId: "", inspId: "" };
    if (!S.stat || typeof S.stat !== "object") S.stat = { meetN: 0, repN: 0, inspN: 0, rectN: 0, polN: 0 };
    ["meetN", "repN", "inspN", "rectN", "polN"].forEach(function (k) { if (typeof S.stat[k] !== "number" || isNaN(S.stat[k])) S.stat[k] = 0; });
    return S;
  }

  /* ---------- 地区与人物索引 ---------- */
  function provRows(G) {
    try { return ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; }
  }
  function provRowByName(G, name) {
    if (!name) return null;
    var rs = provRows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    var short = String(name).replace(/(省|市|区|县)$/, "");
    for (var j = 0; j < rs.length; j++) if (String(rs[j].name).replace(/(省|市|区|县)$/, "") === short) return rs[j];
    return null;
  }
  function cityRows(G) {
    try { return ((G.juris && G.juris.city && G.juris.city.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function countyRows(G) {
    try { return ((G.juris && G.juris.county && G.juris.county.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function cityRowOf(G, prov, city) {
    if (!city) return null;
    var cs = cityRows(G);
    for (var i = 0; i < cs.length; i++) if (cs[i].name === city) return cs[i];
    return null;
  }
  function countyRowOf(G, prov, city, county) {
    if (!county) return null;
    var ks = countyRows(G);
    for (var i = 0; i < ks.length; i++) if (ks[i].name === county) return ks[i];
    return null;
  }
  function regOfProvName(name) {
    var rs = root.MAP_REGIONS || [];
    for (var i = 0; i < rs.length; i++) if (rs[i] && rs[i].n === name) return rs[i];
    return null;
  }
  function regionLabel(level, prov, city, county) {
    if (level === "nation") return "全国";
    if (level === "prov") return prov || "本省";
    if (level === "city") return city || "本市";
    return county || "本县";
  }
  function orgLabel(level, prov, city, county) {
    if (level === "nation") return "政务院";
    if (level === "prov") return (prov || "") + "人民政府";
    if (level === "city") return (city || "") + "人民政府";
    return (county || "") + "人民政府";
  }

  /* 模块级人物索引缓存（只缓存对象引用，不落盘；G 变化或名册长度变化即重建） */
  var _idxG = null, _idxLen = -1, _idx = null;
  function npcIdx(G) {
    var npcs = (G && G.world && G.world.npcs) || [];
    if (_idxG === G && _idxLen === npcs.length && _idx) return _idx;
    var byId = {}, byPlace = {}, byTier = {};
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i]; if (!n || !n.id) continue;
      byId[n.id] = n;
      if (n.alive === false || n.status !== "active") continue;
      var pl = n.jur || n.place || "";
      if (pl) { (byPlace[pl] || (byPlace[pl] = [])).push(n); }
      if (n.tier) { (byTier[n.tier] || (byTier[n.tier] = [])).push(n); }
    }
    _idxG = G; _idxLen = npcs.length; _idx = { byId: byId, byPlace: byPlace, byTier: byTier, list: npcs };
    return _idx;
  }
  function npcOf(G, id) {
    if (!id) return null;
    if (id === "pc") return null;
    var idx = npcIdx(G);
    var n = idx.byId[id];
    if (n) return n;
    try { if (typeof root.findNpc === "function") return root.findNpc(id) || null; } catch (e) { }
    return null;
  }
  function npcBrief(n, fallbackTitle) {
    if (!n) return null;
    return { id: n.id || "", name: n.name || "", title: n.title || fallbackTitle || "" };
  }
  function playerPlace(G) {
    var pl = null;
    try { if (HX.speech && HX.speech.playerLevelInfo) pl = HX.speech.playerLevelInfo(G); } catch (e) { }
    if (!pl) {
      var p2 = G.place2 || {};
      pl = {
        level: (typeof root.postTier === "function" ? root.postTier() : "county"),
        prov: p2.prov || (root.WORLD && root.WORLD.province) || "",
        city: p2.city || (root.WORLD && root.WORLD.city) || "",
        county: p2.county || (root.WORLD && root.WORLD.county) || "",
        title: (typeof root.titleOf === "function" ? root.titleOf(G.rank) : "") || "干部"
      };
    }
    return pl;
  }

  /* ---------- 真实数据（报告 / 会议共用） ---------- */
  function compactDims(dims) {
    var out = [];
    for (var i = 0; i < DIMK.length; i++) out.push(r1(clamp(fin(dims && dims[DIMK[i]], 55), 0, 100)));
    return out;
  }
  function weakestOf(dm) {
    var wk = DIMK[0], wv = 999;
    for (var i = 0; i < DIMK.length; i++) if (fin(dm[i], 60) < wv) { wv = fin(dm[i], 60); wk = DIMK[i]; }
    return { k: wk, v: r1(wv), n: DIMN[wk] };
  }
  function fromDossier(out, ds, label) {
    out.name = label;
    out.gdp = r1(ds.gdpYi); out.gy = r1(ds.gdpYoY); out.pop = r1(ds.popWan); out.inc = r2(ds.income);
    out.un = r1(ds.unemp); out.rv = r1(ds.revYi); out.ex = r1(ds.expYi); out.df = r1(ds.deficitYi);
    out.dt = r1(ds.debtYi); out.dr = r1(ds.debtRatio);
    out.en = Math.max(0, Math.round(fin(ds.entN, 0))); out.fd = Math.max(0, Math.round(fin(ds.founded, 0))); out.cl = Math.max(0, Math.round(fin(ds.closed, 0)));
    out.dm = compactDims(ds.dims);
    var wk = weakestOf(out.dm);
    out.wk = wk.k; out.wv = wk.v; out.wn = DIMN[wk.k];
    out.pb = (ds.projBuilding || []).slice(0, 3); out.pd = (ds.projDone || []).slice(0, 3);
    out.pn = (ds.policyNames || []).slice(0, 4);
    out.ds = (ds.disasters || []).slice(0, 2).map(function (x) { return (x.kind || "灾害") + "·" + (x.place || ""); });
    out.src = "dossier";
    return out;
  }
  function liveSubData(G, out, level, prov, city, county) {
    var sp = (root.HX && HX.speech) || null;
    var psc = (sp && sp.buildScope) ? sp.buildScope(G, "prov", prov) : null;
    var pds = (psc && sp.dossier) ? sp.dossier(G, psc, false) : null;
    var reg = regOfProvName(prov);
    var gdp = 0, pop = 0, label = level === "city" ? city : county;
    try {
      if (level === "city" && root.liveCitiesOf) {
        var cs = root.liveCitiesOf(reg ? reg.k : "");
        for (var i = 0; i < cs.length; i++) if (cs[i] && cs[i].n === city) { gdp = fin(cs[i].gdp, 0); pop = fin(cs[i].pop, 0); break; }
      } else if (level === "county" && root.liveCountiesOf) {
        var ks = root.liveCountiesOf(reg ? reg.k : "", city);
        for (var j = 0; j < ks.length; j++) if (ks[j] && ks[j].n === county) { gdp = fin(ks[j].gdp, 0); pop = fin(ks[j].pop, 0); break; }
      }
    } catch (eL) { }
    var prow = provRowByName(G, prov);
    var sh = level === "city" ? 0.09 : 0.012;
    if (!gdp && prow) gdp = fin(prow.gdp, 0) * sh;
    if (!pop && prow) pop = fin(prow.pop, 0) * sh;
    var pg = Math.max(1, fin(prow && prow.gdp, 1));
    var L = (prow && prow.ledger) || {};
    var revR = fin(L.revenue, pg * 10000 * 0.16) / (pg * 10000);
    var expR = fin(L.expenditure, fin(L.revenue, pg * 1600) * 1.02) / (pg * 10000);
    var debtR = fin(L.debt, pg * 10000 * 0.30) / (pg * 10000);
    var hh = h32(prov + "|" + city + "|" + county + "|" + label + "|" + (G && G.seed));
    var gy = pds ? r1(fin(pds.gdpYoY, 3) * (0.82 + (hh % 40) / 100)) : 3;
    var inc = pds ? r2(fin(pds.income, 0) * (level === "city" ? 1.0 : 0.86) * (0.94 + (hh % 12) / 100)) : 0;
    var un = pds ? r1(clamp(fin(pds.unemp, 5.5) + ((hh % 9) - 4) * 0.08, 2.5, 13)) : 5.5;
    var dm = [];
    for (var d = 0; d < DIMK.length; d++) {
      var base = pds && pds.dims ? fin(pds.dims[DIMK[d]], 60) : 60;
      dm.push(r1(clamp(base + (((hh >>> (d * 2)) % 9) - 4) * 0.7, 20, 90)));
    }
    out.name = label;
    out.gdp = r1(gdp); out.gy = gy; out.pop = r1(pop); out.inc = inc; out.un = un;
    out.rv = r1(gdp * revR); out.ex = r1(gdp * expR); out.df = r1(gdp * (expR - revR)); out.dt = r1(gdp * debtR); out.dr = r1(debtR * 100);
    out.en = Math.max(0, Math.round(fin(pds && pds.entN, 0) * sh));
    out.fd = Math.max(0, Math.round(fin(pds && pds.founded, 0) * sh));
    out.cl = Math.max(0, Math.round(fin(pds && pds.closed, 0) * sh));
    out.dm = dm;
    var wk = weakestOf(dm);
    out.wk = wk.k; out.wv = wk.v; out.wn = DIMN[wk.k];
    out.pb = []; out.pd = [];
    out.pn = pds ? (pds.policyNames || []).slice(0, 3) : [];
    out.ds = pds ? (pds.disasters || []).slice(0, 2).map(function (x) { return (x.kind || "灾害") + "·" + (x.place || ""); }) : [];
    out.src = "live";
    return out;
  }
  function dataOf(G, level, prov, city, county) {
    try { if (root.HX && HX.macro && HX.macro.ensure) HX.macro.ensure(G); } catch (eM) { }
    var sp = (root.HX && HX.speech) || null;
    var out = { level: level, prov: prov || "", city: city || "", county: county || "" };
    if (level === "nation") {
      if (sp && sp.buildScope) {
        var sc = sp.buildScope(G, "national", "");
        if (sc) return fromDossier(out, sp.dossier(G, sc, false), "全国");
      }
      return null;
    }
    if (level === "prov") {
      var pr = provRowByName(G, prov);
      if (pr && sp && sp.buildScope) {
        var scp = sp.buildScope(G, "prov", pr.name);
        if (scp) return fromDossier(out, sp.dossier(G, scp, false), pr.name);
      }
      return liveSubData(G, out, "prov", prov, city, county);
    }
    if (level === "city") {
      var cr = cityRowOf(G, prov, city);
      if (cr && sp && sp.buildScope) {
        var scc = sp.buildScope(G, "city", prov, city);
        if (scc && scc.level === "city" && scc.row) return fromDossier(out, sp.dossier(G, scc, false), cr.name);
      }
      return liveSubData(G, out, "city", prov, city, "");
    }
    if (level === "county") {
      var kr = countyRowOf(G, prov, city, county);
      if (kr && sp && sp.buildScope) {
        var sck = sp.buildScope(G, "county", prov, city, county);
        if (sck && sck.level === "county" && sck.row) return fromDossier(out, sp.dossier(G, sck, false), kr.name);
      }
      return liveSubData(G, out, "county", prov, city, county);
    }
    return null;
  }

  /* ---------- 真实问题与成效（阈值与讲话底稿同源） ---------- */
  function problemsOf(d) {
    var pr = [];
    if (fin(d.gy, 0) < 0) pr.push("地区生产总值同比回落 " + Math.abs(r1(d.gy)) + "%，经济面临负增长压力，稳企业保就业任务艰巨");
    else if (fin(d.gy, 0) < 2) pr.push("经济增速仅 " + r1(d.gy) + "%，增长动能偏弱，需求收缩与预期偏弱问题突出");
    if (fin(d.un, 0) >= 6.5) pr.push("调查失业率 " + r1(d.un) + "%，青年群体与就业困难人员岗位供给偏紧");
    else if (fin(d.un, 0) >= 5.8) pr.push("调查失业率 " + r1(d.un) + "%，结构性就业矛盾仍需正视");
    if (fin(d.df, 0) > 0) pr.push("财政收支缺口约 " + fmtYi(d.df) + "，支出刚性增长与收入增速放缓形成挤压");
    if (fin(d.dr, 0) >= 50) pr.push("政府债务率约 " + r1(d.dr) + "%，付息与化债对发展的约束上升");
    if (fin(d.cl, 0) > Math.max(4, fin(d.fd, 0) * 2)) pr.push("市场主体注销 " + r1(d.cl) + " 万户、新设 " + r1(d.fd) + " 万户，经营预期需要提振");
    if (fin(d.wv, 0) < 62) pr.push((d.wn || "民生保障") + "仍是群众感受最直接的短板（约 " + r1(d.wv) + "/100），资源配置与基层执行还有落差");
    if (d.ds && d.ds.length) pr.push("年内发生" + d.ds.join("、") + "，暴露基础设施抗灾韧性与基层应急准备短板");
    if (!pr.length) pr.push("经济运行总体平稳，但结构性矛盾、基层落实温差与潜在风险仍需重视");
    return pr.slice(0, 4);
  }
  function goodsOf(d) {
    var g = [];
    if (fin(d.gy, 0) >= 5.5) g.push("地区生产总值同比增长 " + r1(d.gy) + "%，经济大盘保持扩张态势");
    else if (fin(d.gy, 0) >= 2) g.push("地区生产总值实现 " + r1(d.gy) + "% 的增长，在压力中守住基本盘");
    if (fin(d.un, 0) <= 5.5) g.push("就业形势总体平稳，调查失业率约 " + r1(d.un) + "%");
    if (fin(d.dr, 0) > 0 && fin(d.dr, 0) < 45) g.push("政府债务率约 " + r1(d.dr) + "%，处于可控区间");
    if (fin(d.fd, 0) > fin(d.cl, 0)) g.push("市场主体净增 " + r1(fin(d.fd, 0) - fin(d.cl, 0)) + " 万户，创业活力有所回升");
    if (d.pd && d.pd.length) g.push("建成投用：" + d.pd.join("、"));
    if (d.pn && d.pn.length) g.push("重点政策推进：" + d.pn.join("、"));
    if (!g.length) g.push("各项工作有序推进，民生保障与基层治理保持稳定");
    return g.slice(0, 4);
  }

  /* ---------- 量化目标 ---------- */
  function goalTextOf(k, target, unit, d) {
    if (k === "gdp") return "地区生产总值增长 " + target + "% 左右";
    if (k === "un") return "城镇调查失业率控制在 " + target + "% 以内";
    if (k === "inc") return "居民人均可支配收入增长 " + target + "% 左右";
    if (k === "dr") return "政府债务率压降至 " + target + "% 左右";
    if (k === "df") return "财政收支缺口压减至 " + target + " 亿元以内";
    if (k === "fd") return "新增市场主体 " + target + " 万户以上";
    if (k === "dim") return (d && d.wn ? d.wn : "短板指标") + "评价提升至 " + target + " 分";
    return k + " 目标 " + target + unit;
  }
  function goalDefs(G, d, level) {
    var gs = [];
    var gyT = clamp(r1(Math.max(2.5, Math.min(9, fin(d.gy, 3) * 0.55 + 3.2))), 2.5, 9);
    gs.push({ k: "gdp", target: gyT, unit: "%", op: ">=", dept: "drc" });
    var unT = clamp(r1(Math.max(3.2, Math.min(7.5, fin(d.un, 5) - 0.3))), 3.2, 7.5);
    gs.push({ k: "un", target: unT, unit: "%", op: "<=", dept: "mohrss" });
    var inT = clamp(r1(Math.max(3.5, Math.min(8.5, fin(d.gy, 3) * 0.8 + 1))), 3.5, 8.5);
    gs.push({ k: "inc", target: inT, unit: "%", op: ">=", dept: "drc" });
    if (fin(d.dr, 0) >= 45) gs.push({ k: "dr", target: r1(fin(d.dr, 0) - 0.5), unit: "%", op: "<=", dept: "mof" });
    if (fin(d.df, 0) > 0) gs.push({ k: "df", target: r1(fin(d.df, 0) * 0.92), unit: "亿元", op: "<=", dept: "mof" });
    if (fin(d.fd, 0) > 0) gs.push({ k: "fd", target: Math.max(1, Math.round(fin(d.fd, 0) * 1.05)), unit: "万户", op: ">=", dept: "miit" });
    if (d.wk && d.wn) gs.push({ k: "dim", dimKey: d.wk, target: clamp(Math.round(fin(d.wv, 60) + 2), 20, 95), unit: "分", op: ">=", dept: dimDept(d.wk) });
    gs.forEach(function (g) {
      g.name = (g.k === "dim" ? d.wn : ({ gdp: "地区生产总值增速", un: "城镇调查失业率", inc: "居民收入增速", dr: "政府债务率", df: "财政收支缺口", fd: "新增市场主体" }[g.k] || g.k));
      g.text = goalTextOf(g.k, g.target, g.unit, d);
      g.deptName = deptNameOf(level, g.dept);
    });
    return gs;
  }
  function evalOneGoal(g, d, prevInc) {
    var cur = null, ok = null;
    if (g.k === "gdp") { cur = r1(d.gy); ok = cur >= fin(g.target, 0) - 0.2; }
    else if (g.k === "un") { cur = r1(d.un); ok = cur <= fin(g.target, 0) + 0.1; }
    else if (g.k === "inc") {
      if (prevInc > 0 && fin(d.inc, 0) > 0) { cur = r1((d.inc / prevInc - 1) * 100); ok = cur >= fin(g.target, 0) - 0.3; }
    }
    else if (g.k === "dr") { cur = r1(d.dr); ok = cur <= fin(g.target, 0) + 0.2; }
    else if (g.k === "df") { cur = r1(d.df); ok = cur <= fin(g.target, 0) + 0.05; }
    else if (g.k === "fd") { cur = Math.round(d.fd); ok = cur >= fin(g.target, 0); }
    else if (g.k === "dim") {
      var i = DIMK.indexOf(g.dimKey || "");
      if (i >= 0) { cur = r1(d.dm[i]); ok = cur >= fin(g.target, 0) - 0.5; }
    }
    if (cur === null) return { cur: null, ok: null, status: "无同期口径" };
    var status = ok ? "达成" : (cur !== null && g.op === ">=" ? (cur >= fin(g.target, 0) * 0.9 ? "基本达成" : "未达成") : (cur <= fin(g.target, 0) * 1.1 + 0.5 ? "基本达成" : "未达成"));
    return { cur: cur, ok: ok, status: status };
  }
  function samePlace(a, level, prov, city, county) {
    if (a.level !== level) return false;
    if (level === "nation") return true;
    if (level === "prov") return a.prov === prov;
    if (level === "city") return a.prov === prov && a.city === city;
    return a.prov === prov && a.city === city && a.county === county;
  }

  /* ---------- 报告查找与存储 ---------- */
  function findReport(G, level, prov, city, county, ay) {
    var S = ensure(G); if (!S) return null;
    var arr = level === "nation" ? S.natRep : S.reports;
    for (var i = arr.length - 1; i >= 0; i--) {
      var r = arr[i];
      if (r && r.ay === ay && samePlace(r, level, prov || "", city || "", county || "")) return r;
    }
    return null;
  }
  function latestReport(G, level, prov, city, county) {
    var S = ensure(G); if (!S) return null;
    var arr = level === "nation" ? S.natRep : S.reports;
    for (var i = arr.length - 1; i >= 0; i--) {
      var r = arr[i];
      if (r && samePlace(r, level, prov || "", city || "", county || "")) return r;
    }
    return null;
  }
  function trimReports(S, curAy) {
    while (S.reports.length > 90) {
      var i = 0;
      while (i < S.reports.length && S.reports[i] && S.reports[i].ay >= curAy - 1) i++;
      if (i >= S.reports.length) i = 0;
      S.reports.splice(i, 1);
    }
  }
  function trimGoals(S, curAy) {
    /* 只保留仍在报告清单中的目标（报告被挤掉后目标台账随之清理，避免超上限截头丢评价） */
    try {
      var alive = {};
      (S.natRep || []).forEach(function (r) { if (r && r.id) alive[r.id] = 1; });
      (S.reports || []).forEach(function (r) { if (r && r.id) alive[r.id] = 1; });
      S.goals = S.goals.filter(function (g) { return g && alive[g.repId]; });
    } catch (e) { }
    if (S.goals.length > 600) S.goals.splice(0, S.goals.length - 600);
  }
  function goalsOfReport(G, rep) {
    var S = ensure(G); if (!S || !rep) return [];
    var out = [];
    for (var i = 0; i < S.goals.length; i++) if (S.goals[i] && S.goals[i].repId === rep.id) out.push(S.goals[i]);
    return out.length ? out : (rep.g || []);
  }
  function evalGoalsFor(G, S, level, prov, city, county, d, ay) {
    var prevRep = findReport(G, level, prov, city, county, ay - 1);
    var prevInc = prevRep && prevRep.d ? fin(prevRep.d.inc, 0) : 0;
    for (var i = 0; i < S.goals.length; i++) {
      var g = S.goals[i];
      if (!g || g.ay !== ay - 1 || g.done) continue;
      if (!samePlace(g, level, prov, city, county)) continue;
      var ev = evalOneGoal(g, d, prevInc);
      g.cur = ev.cur; g.ok = ev.ok; g.status = ev.status; g.done = true; g.evalAy = ay;
      if (prevRep) {
        if (prevRep.g) for (var j = 0; j < prevRep.g.length; j++) {
          if (prevRep.g[j] && prevRep.g[j].id === g.id) { prevRep.g[j].cur = ev.cur; prevRep.g[j].ok = ev.ok; prevRep.g[j].status = ev.status; prevRep.g[j].done = true; }
        }
      }
    }
  }

  function buildReport(G, level, prov, city, county, opts) {
    opts = opts || {};
    var S = ensure(G); if (!S) return null;
    var ay = fin(opts.ay, curAbsY(G));
    var exist = findReport(G, level, prov || "", city || "", county || "", ay);
    if (exist) return exist;
    var d = dataOf(G, level, prov, city, county);
    if (!d) return null;
    evalGoalsFor(G, S, level, prov || "", city || "", county || "", d, ay);
    var goals = goalDefs(G, d, level);
    var region = regionLabel(level, prov, city, county);
    var rep = {
      id: "gr" + (++S.seq), ay: ay, level: level, prov: prov || "", city: city || "", county: county || "",
      region: region, title: region + ay + "年政府工作报告", d: d, g: [], newsId: "", src: opts.src || ""
    };
    goals.forEach(function (g, i) {
      g.id = rep.id + "_" + i;
      g.ay = ay; g.repId = rep.id; g.level = level; g.region = region;
      g.prov = prov || ""; g.city = city || ""; g.county = county || "";
      g.status = "跟踪中"; g.cur = null; g.ok = null; g.done = false;
      rep.g.push({ id: g.id, k: g.k, name: g.name, text: g.text, target: g.target, unit: g.unit, op: g.op, dept: g.dept, deptName: g.deptName, status: "跟踪中", cur: null, ok: null });
      S.goals.push(g);
    });
    if (level === "nation") {
      S.natRep.push(rep);
      while (S.natRep.length > 36) S.natRep.shift();
    } else {
      S.reports.push(rep);
      trimReports(S, ay);
    }
    S.stat.repN++;
    trimGoals(S, ay);
    return rep;
  }

  /* ---------- 报告 8 段（全部读 rep.d） ---------- */
  function sections(G, rep) {
    var d = rep && rep.d || {};
    var goals = goalsOfReport(G, rep);
    var out = [];
    var head = fin(d.gy, 0) >= 5.5 ? "经济运行总体向好，主要指标好于预期。"
      : fin(d.gy, 0) >= 2 ? "经济运行保持在合理区间，但增长动能仍需巩固。"
      : fin(d.gy, 0) >= 0 ? "经济增速回落至 " + r1(d.gy) + "%，稳增长压力上升。"
      : "经济出现负增长（" + r1(d.gy) + "%），保运行、保就业任务繁重。";
    out.push({
      h: "一、上年度主要工作", ps: [
        (rep.ay - 1) + "年，" + rep.region + "认真落实上级决策部署，统筹稳增长、促改革、惠民生、防风险各项工作。" + head,
        goodsOf(d).join("；") + "。"
      ]
    });
    var eco = fin(d.dm && d.dm[0], 60);
    out.push({
      h: "二、经济发展", ps: [
        "初步核算，全年地区生产总值 " + fmtYi(d.gdp) + "，同比增长 " + r1(d.gy) + "%；年末常住人口约 " + r1(d.pop) + " 万人。经济发展动能评价 " + r1(eco) + " 分。",
        (d.pn && d.pn.length ? "重点政策「" + d.pn.join("」「") + "」落地推进，" : "") + (d.pb && d.pb.length ? "在建重点项目包括" + d.pb.join("、") + "。" : "重点项目建设按计划推进。")
      ]
    });
    out.push({
      h: "三、财政运行", ps: [
        "全年财政收入 " + fmtYi(d.rv) + "，支出 " + fmtYi(d.ex) + "，" + (fin(d.df, 0) > 0 ? ("收支缺口 " + fmtYi(d.df)) : ("收支结余 " + fmtYi(-fin(d.df, 0)))) + "；年末政府债务余额 " + fmtYi(d.dt) + "，债务率约 " + r1(d.dr) + "%。",
        fin(d.dr, 0) >= 50 ? "债务率处于偏高水平，需统筹化债与“三保”支出，严控新增隐性债务。" : (fin(d.df, 0) > 0 ? "收支矛盾较为突出，需压减一般性支出、提高资金使用效益。" : "财政运行总体稳健，重点支出保障有力。")
      ]
    });
    out.push({
      h: "四、就业和民生", ps: [
        "城镇调查失业率约 " + r1(d.un) + "%，居民人均可支配收入约 " + r2(d.inc) + " 万元；民生保障评价 " + r1(fin(d.dm && d.dm[2], 60)) + " 分。",
        fin(d.un, 0) <= 5.5 ? "就业形势总体平稳，社会保障和公共服务供给持续改善。" : "就业压力仍然较大，需突出抓好高校毕业生、农民工等重点群体就业。"
      ]
    });
    out.push({
      h: "五、基础设施", ps: [
        (d.pd && d.pd.length ? "建成投用项目：" + d.pd.join("、") + "。" : "一批基础设施项目按期推进。") + (d.pb && d.pb.length ? "在建项目：" + d.pb.join("、") + "。" : ""),
        "安全治理评价 " + r1(fin(d.dm && d.dm[4], 60)) + " 分、生态环境评价 " + r1(fin(d.dm && d.dm[3], 60)) + " 分，基础设施与公共服务短板仍需持续补齐。"
      ]
    });
    out.push({
      h: "六、企业发展", ps: [
        "年末重点监测企业约 " + Math.round(fin(d.en, 0)) + " 家，全年新设市场主体 " + r1(d.fd) + " 万户、注销 " + r1(d.cl) + " 万户。",
        fin(d.fd, 0) >= fin(d.cl, 0) ? "市场主体总量保持增长，但部分行业企业盈利承压，需持续优化营商环境。" : "市场主体退出多于新设，需加大助企纾困和稳岗支持力度。"
      ]
    });
    out.push({
      h: "七、存在的问题", ps: problemsOf(d).map(function (t) { return t + "。"; })
    });
    var gtxt = goals.length ? goals.map(function (g) { return g.text + "（" + g.deptName + "）"; }).join("；") : "按上级下达指标执行";
    out.push({
      h: "八、下一年度工作目标", ps: [
        rep.ay + "年主要预期目标：" + gtxt + "。",
        "上述目标已按职责分解到" + (rep.level === "nation" ? "政务院有关部门" : "本级政府有关部门") + "，纳入年度督查与跟踪评价；年中检查进展，年末对照评价。"
      ]
    });
    return out;
  }
  function reportPlain(G, rep) {
    return sections(G, rep).map(function (s) { return s.h + "\n" + s.ps.join("\n"); }).join("\n\n");
  }

  /* ============================================================
     一、NPC 自治政府会议
     ============================================================ */
  function activeDisasters(G) {
    var out = [];
    try {
      var evs = (G && G.live && G.live.ev) || [];
      var nowAy = curAbsY(G);
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (!ev || ev.kind !== "disaster" || ev.ended) continue;
        if (nowAy - absYOfG(G, fin(ev.year, G.year)) > 1) continue;
        var prov = (ev.disaster && ev.disaster.prov) || ev.place || "";
        var kind = (ev.disaster && ev.disaster.kind) || "灾害";
        if (prov) out.push({ prov: prov, kind: kind, title: ev.title || kind });
      }
    } catch (e) { }
    return out;
  }
  function quickNums(G, row, provName) {
    var gdp = fin(row && row.gdp, 0), prev = fin(row && row.prevGdp, 0);
    var gy = prev > 0 ? r1((gdp - prev) / prev * 100) : 0;
    var L = (row && row.ledger) || {};
    var rev = r1(fin(L.revenue, 0) / 10000), exp = r1(fin(L.expenditure, 0) / 10000), debt = r1(fin(L.debt, 0) / 10000);
    var dr = fin(L.debtRatio, 0); if (dr > 0 && dr < 2) dr = dr * 100; if (!dr && gdp > 0) dr = r1(debt / gdp * 100);
    var un = 5.5;
    try { if (G.macro && G.macro.prov && G.macro.prov[provName]) un = r1(fin(G.macro.prov[provName].unemployment, 5.5)); } catch (e) { }
    return { gdp: r1(gdp), gy: gy, rev: rev, exp: exp, df: r1(exp - rev), debt: debt, dr: r1(dr), un: un };
  }
  function nationNums(G) {
    var rs = provRows(G), gdp = 0, prev = 0, rev = 0, exp = 0, debt = 0;
    rs.forEach(function (r) {
      gdp += fin(r.gdp, 0); prev += fin(r.prevGdp, 0);
      var L = r.ledger || {};
      rev += fin(L.revenue, 0) / 10000; exp += fin(L.expenditure, 0) / 10000; debt += fin(L.debt, 0) / 10000;
    });
    var un = 5.5;
    try { if (G.macro && G.macro.nation) un = r1(fin(G.macro.nation.unemployment, 5.5)); } catch (e) { }
    return { gdp: r1(gdp), gy: prev > 0 ? r1((gdp - prev) / prev * 100) : 0, rev: r1(rev), exp: r1(exp), df: r1(exp - rev), debt: r1(debt), dr: gdp > 0 ? r1(debt / gdp * 100) : 0, un: un };
  }
  function hostOf(G, ctx, level, prov, city, county) {
    if (level === "nation") {
      var Ls = G.leadership || [];
      var order = ["政务院总理", "东澜国总议事长", "国家主席"];
      for (var o = 0; o < order.length; o++) {
        for (var i = 0; i < Ls.length; i++) {
          var L = Ls[i];
          if (!L || L.post !== order[o]) continue;
          if (L.pc) return { id: "pc", name: G.pcName || "你", title: order[o], pc: true };
          if (L.npc) return { id: L.npc.id || "", name: L.npc.name || "", title: order[o] };
        }
      }
      for (var j = 0; j < Ls.length; j++) {
        var L2 = Ls[j];
        if (L2 && L2.npc) return { id: L2.npc.id || "", name: L2.npc.name || "", title: L2.post || "政务院领导" };
        if (L2 && L2.pc) return { id: "pc", name: G.pcName || "你", title: L2.post || "领导", pc: true };
      }
      return { id: "", name: "", title: "政务院总理" };
    }
    var row = level === "prov" ? provRowByName(G, prov) : (level === "city" ? cityRowOf(G, prov, city) : countyRowOf(G, prov, city, county));
    var place = level === "prov" ? prov : (level === "city" ? city : county);
    var chiefTitle = level === "prov" ? "省长" : (level === "city" ? "市长" : "县长");
    var govRe = level === "prov" ? /省长/ : (level === "city" ? /市长/ : /县长|区长/);
    var cands = (ctx.idx.byPlace[place] || []);
    for (var k = 0; k < cands.length; k++) {
      if (cands[k].alive === false || (cands[k].status && cands[k].status !== "active")) continue;
      if (cands[k].tier === level && govRe.test(cands[k].title || "")) return { id: cands[k].id, name: cands[k].name, title: cands[k].title };
    }
    var cid = row && row.chiefId;
    if (cid === "pc") return { id: "pc", name: G.pcName || "你", title: chiefTitle, pc: true };
    var n = cid ? npcOf(G, cid) : null;
    if (n) return { id: n.id, name: n.name, title: n.title || chiefTitle };
    for (var q = 0; q < cands.length; q++) if (cands[q].alive !== false && (!cands[q].status || cands[q].status === "active") && cands[q].tier === level && /省长|市长|县长|区长|书记/.test(cands[q].title || "")) return { id: cands[q].id, name: cands[q].name, title: cands[q].title };
    return { id: "", name: "", title: chiefTitle };
  }
  function posLabels(level) {
    if (level === "prov") return ["常务副省长", "省政府秘书长", "省发展改革委负责人", "省财政厅负责人"];
    if (level === "city") return ["常务副市长", "市政府秘书长", "市发展改革委负责人", "市财政局负责人"];
    return ["常务副县长", "县政府办公室主任", "县发展改革局负责人", "县财政局负责人"];
  }
  function attOf(G, ctx, level, prov, city, county, host, seed) {
    var out = [];
    if (host && host.name) out.push(host.name + "（" + host.title + "）");
    else if (host && host.title) out.push(host.title);
    var used = {}; if (host && host.id) used[host.id] = 1;
    var cands = [];
    if (level === "nation") {
      (G.leadership || []).forEach(function (L) {
        if (L && L.npc && L.npc.id && !used[L.npc.id] && L.npc.alive !== false && (!L.npc.status || L.npc.status === "active")) { cands.push(L.npc); used[L.npc.id] = 1; }
      });
    } else {
      var place = level === "prov" ? prov : (level === "city" ? city : county);
      var list = (ctx.idx.byPlace[place] || []).slice();
      if (level === "city" || level === "county") {
        var plist = (ctx.idx.byPlace[prov] || []).slice();
        list = list.concat(plist);
      }
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (!n || !n.id || used[n.id]) continue;
        if (n.alive === false || (n.status && n.status !== "active")) continue;
        if (level === "prov" && n.tier !== "prov") continue;
        if (level === "city" && n.tier !== "city" && n.tier !== "prov") continue;
        if (level === "county" && n.tier !== "county" && n.tier !== "city") continue;
        used[n.id] = 1; cands.push(n);
      }
    }
    var r = rngFrom(seed + "|att");
    for (var a = cands.length - 1; a > 0; a--) { var j = Math.floor(r() * (a + 1)); var t = cands[a]; cands[a] = cands[j]; cands[j] = t; }
    for (var k = 0; k < cands.length && out.length < 5; k++) {
      var c = cands[k];
      var lb = (c.name || "") + (c.title ? "（" + c.title + "）" : "");
      if (lb && out.indexOf(lb) < 0) out.push(lb);
    }
    var pos = posLabels(level);
    for (var p = 0; p < pos.length && out.length < 4; p++) {
      if (out.indexOf(pos[p]) < 0) out.push(pos[p]);
    }
    return out.slice(0, 6);
  }
  function agendaOf(type, region, nums, year, extra) {
    var cands = [];
    if (type === "exec") {
      cands = [
        "研究" + region + "当前经济运行与稳增长措施",
        "审议" + region + "年度财政预算执行情况",
        "听取" + region + "安全生产与信访稳定工作汇报",
        "研究" + region + "重点项目建设与要素保障",
        "审议" + region + "民生实事办理进展"
      ];
    } else if (type === "econ") {
      cands = [
        "分析" + region + "经济形势，部署下阶段经济工作",
        "研究" + region + "扩大有效投资与促进消费的年度举措",
        "安排" + region + "稳就业与重点群体就业帮扶工作",
        "研究" + region + "产业升级与中小企业纾困措施"
      ];
    } else if (type === "special") {
      cands = [
        "专题研究" + region + (fin(nums.dr, 0) >= 50 ? "债务风险化解与财政收支平衡" : "财政收支保障与“三保”支出"),
        "专题研究" + region + "重点行业安全生产与风险隐患排查",
        "专题研究" + region + "基层治理与信访积案化解",
        "专题研究" + region + "生态环境保护突出问题整改"
      ];
    } else if (type === "summary") {
      cands = [
        "总结" + region + yrAbs(year - 1) + "年政府工作，部署" + yrAbs(year) + "年重点任务",
        "通报" + region + "年度目标完成情况与考核结果"
      ];
    } else if (type === "project") {
      cands = [
        "协调推进" + region + "重点项目建设",
        "研究" + region + "项目资金、用地与审批堵点",
        "调度" + region + "在建项目进度与竣工投产安排"
      ];
    } else if (type === "emergency") {
      cands = [
        "部署" + region + "应急抢险与群众转移安置",
        "研究" + region + "汛期与重点行业安全风险排查",
        "部署" + region + "应急值守、物资保障与信息报送"
      ];
    } else {
      cands = [
        "研究" + region + "有关部门与下属单位干部调整事项",
        "研究" + region + "年度考核与干部队伍建设",
        "研究" + region + "基层一线干部配备与激励措施"
      ];
    }
    if (extra && extra.length) return cands.slice(0, 1).concat(extra).slice(0, 3);
    var r = rngFrom(region + "|ag|" + type + "|" + year);
    var copy = cands.slice();
    for (var i = copy.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = copy[i]; copy[i] = copy[j]; copy[j] = t; }
    var n = type === "exec" ? 2 : (type === "summary" || type === "econ" ? 1 : 2);
    return copy.slice(0, Math.min(n, copy.length));
  }
  function resultOf(type, region, nums, year, disp) {
    if (type === "exec") return "会议听取了" + region + "经济运行和重点工作汇报：地区生产总值同比增长 " + r1(nums.gy) + "%，财政收入 " + fmtYi(nums.rev) + "、支出 " + fmtYi(nums.exp) + "，债务率约 " + r1(nums.dr) + "%。会议原则通过有关安排，要求各有关部门逐项抓好落实。";
    if (type === "econ") return "会议认为，" + region + "经济总体" + (fin(nums.gy, 0) >= 5 ? "运行在较快区间" : "保持恢复态势") + "，地区生产总值同比增长 " + r1(nums.gy) + "%，调查失业率约 " + r1(nums.un) + "%。会议确定下阶段重点：稳住投资与消费、支持实体经济和中小微企业、保障重点群体就业，并将目标任务分解到发展改革、财政、工业和信息化、人力资源社会保障等部门。";
    if (type === "special") return "会议围绕上述专题听取汇报、逐项研究，通报了" + region + "财政收支与风险防控有关情况（收支缺口 " + fmtYi(nums.df) + "，债务率约 " + r1(nums.dr) + "%），要求有关部门建立问题清单和整改台账，明确责任人和完成时限，限期整改销号。";
    if (type === "summary") return "会议总结了" + region + yrAbs(year - 1) + "年工作：地区生产总值 " + fmtYi(nums.gdp) + "、同比增长 " + r1(nums.gy) + "%，财政收入 " + fmtYi(nums.rev) + "。会议对未完成事项逐一说明原因，明确新一年重点任务、责任部门和完成时限。";
    if (type === "project") return "会议逐项调度在建项目进展，要求对资金、用地、审批堵点建立台账、挂图作战，确保按期开工、竣工投产，并对进度滞后项目说明原因。";
    if (type === "emergency") return "会议决定立即启动应急值守和风险排查，落实人员转移安置、抢险物资和救援力量，严格执行信息报送时限，坚决防止迟报、漏报、瞒报。";
    return "会议按程序研究了干部调整与考核事项，强调凭实绩用干部、向基层一线倾斜，具体名单按程序报批后公布。";
  }
  function tasksOf(type, ymNow, r) {
    var due = ymNow + 2, due2 = ymNow + 3;
    if (type === "exec") return [{ t: "建立月度调度台账，跟踪重点指标与项目进度", dept: "drc", due: due, status: "在办" }];
    if (type === "econ") return [
      { t: "分解年度经济目标到各县区、各部门", dept: "drc", due: due, status: "在办" },
      { t: "落实稳就业举措，保障重点群体就业", dept: "mohrss", due: due2, status: "在办" }
    ];
    if (type === "special") return [{ t: "形成问题清单与整改台账，限期销号", dept: "mem", due: due, status: "在办" }];
    if (type === "summary") return [{ t: "对照年度目标查漏补缺，形成新一年任务清单", dept: "drc", due: due, status: "在办" }];
    if (type === "project") return [{ t: "协调解决项目资金、用地与审批堵点", dept: "drc", due: due, status: "在办" }];
    if (type === "emergency") return [{ t: "组织风险排查与群众转移安置，落实值班值守", dept: "mem", due: ymNow + 1, status: "在办" }];
    return [{ t: "按程序办理干部任免与备案手续", dept: "mohrss", due: due, status: "在办" }];
  }
  function mkMeeting(G, S, ctx, level, typeKey, prov, city, county, opt) {
    opt = opt || {};
    var c = ctx.c;
    var y = c.year, m = c.month, ymNow = ymOf(y, m);
    var mt = MEET_TYPES[typeKey] || MEET_TYPES.exec;
    var region = regionLabel(level, prov, city, county);
    var seed = fin(G.seed, 1) + "|gm|" + level + "|" + (prov || "") + "|" + (city || "") + "|" + (county || "") + "|" + typeKey + "|" + y + "|" + m;
    var r = rngFrom(seed);
    var host = hostOf(G, ctx, level, prov, city, county);
    var att = attOf(G, ctx, level, prov, city, county, host, seed);
    var nums = level === "nation" ? nationNums(G) : quickNums(G, level === "prov" ? provRowByName(G, prov) : (level === "city" ? cityRowOf(G, prov, city) : countyRowOf(G, prov, city, county)), prov);
    var extraAg = opt.agenda ? [opt.agenda] : null;
    var ag = agendaOf(typeKey, region, nums, y, extraAg);
    var disp = "";
    var dh = h32(seed + "|disp") % 100;
    if (dh < 16 && att.length >= 3) {
      var whoA = String(att[1] || "").split("（")[0] || "分管负责同志";
      var whoB = String(att[2] || "").split("（")[0] || "有关部门负责同志";
      disp = whoA + "与" + whoB + "在" + (typeKey === "project" ? "项目资金安排" : (typeKey === "emergency" ? "应急物资调配" : "追加投入与压减支出")) + "上意见不一致，会议决定暂缓表决、会后专题协调。";
    }
    var res = resultOf(typeKey, region, nums, y, disp);
    if (disp) res += disp;
    var tasks = tasksOf(typeKey, ymNow, r).map(function (t) { t.deptName = deptNameOf(level, t.dept); return t; });
    var rec = {
      id: "gm" + (++S.seq), ay: c.ay, y: y, m: m, d: 5, time: "09:00",
      level: level, prov: prov || "", city: city || "", county: county || "", region: region,
      type: typeKey, typeName: mt.n,
      title: (level === "nation" ? "政务院" : region) + mt.n,
      host: host, att: att, ag: ag, res: res, tasks: tasks, disp: disp, newsId: "", attended: false
    };
    S.meet.push(rec);
    S.stat.meetN++;
    try { meetingNews(G, rec, c); } catch (eN) { }
    return rec;
  }
  function meetingNews(G, rec, c) {
    var N = (root.HX && HX.news) || null;
    if (!N || !N.add) return null;
    var pp = playerPlace(G);
    var mine = false;
    if (rec.level === "nation") mine = true;
    else if (rec.level === "prov") mine = (rec.prov === pp.prov);
    else if (rec.level === "city") mine = (rec.city === pp.city && rec.prov === pp.prov);
    else if (rec.level === "county") mine = (rec.county === pp.county);
    var gate = false;
    if (rec.level === "nation") gate = (rec.type !== "exec" || rec.m % 3 === 1);
    else if (rec.level === "prov") gate = (rec.type === "econ" || rec.type === "summary" || rec.type === "emergency") && (mine || h32("gmnews|" + c.ay + "|" + rec.prov + "|" + rec.type) % 4 === 0);
    else gate = mine && (rec.type === "econ" || rec.type === "summary" || rec.type === "project" || rec.type === "emergency");
    if (!gate) return null;
    var outlet = "zsrb";
    if (rec.level === "prov" && N.provMediaId) outlet = N.provMediaId(rec.prov);
    else if (rec.level === "city" && N.cityMediaId) outlet = N.cityMediaId(rec.city, rec.prov);
    else if (rec.level === "county" && N.countyMediaId) outlet = N.countyMediaId(rec.county, rec.prov);
    try { if (N.ensureMedia) N.ensureMedia(G); } catch (eM) { }
    var attNames = (rec.att || []).slice(0, 3).join("、");
    var taskTxt = (rec.tasks || []).map(function (t) { return t.t + "（" + t.deptName + "）"; }).join("；");
    var it = N.add(G, {
      cat: rec.level === "nation" ? "politics" : "local",
      col: rec.col || "shizheng",
      outlet: outlet,
      title: rec.title + "召开：" + (rec.ag[0] || "研究重点工作"),
      sub: rec.region + " · " + rec.typeName + " · 会议议题与后续任务公布",
      importance: rec.level === "nation" ? 2 : 1, noAlt: true, noVoice: true, noWatch: true,
      year: c.year, month: c.month, day: 5, time: "10:00",
      eventKey: "gm:" + rec.id,
      facts: [{ k: "会议", v: rec.title }, { k: "议题", v: (rec.ag || []).join("；") }, { k: "后续任务", v: taskTxt }],
      body: [
        rec.title + "近日召开。会议由" + (rec.host && rec.host.name ? (rec.host.title + " " + rec.host.name) : (rec.host && rec.host.title || "主要负责同志")) + "主持，参加人员包括" + (attNames || "有关部门负责同志") + "。",
        "会议议题：" + (rec.ag || []).join("；") + "。会议结果：" + rec.res,
        "会议明确后续任务：" + taskTxt + "。"
      ]
    });
    if (it) rec.newsId = it.id;
    return it;
  }
  function advanceTasks(G, S, nowYm) {
    var list = S.meet;
    for (var i = 0; i < list.length; i++) {
      var rec = list[i]; if (!rec || !rec.tasks) continue;
      for (var j = 0; j < rec.tasks.length; j++) {
        var t = rec.tasks[j];
        if (!t || t.status !== "在办") continue;
        if (fin(t.due, 0) > nowYm) continue;
        var ok = (h32(fin(G.seed, 1) + "|tk|" + rec.id + "|" + j) % 100) < 68;
        t.status = ok ? "已办结" : "延期";
        t.doneYm = nowYm;
      }
    }
  }
  function nationMeet(G, S, ctx, c) {
    var m = c.month, y = c.year;
    var dis = activeDisasters(G);
    if (dis.length) mkMeeting(G, S, ctx, "nation", "emergency", "", "", "", {});
    mkMeeting(G, S, ctx, "nation", "exec", "", "", "", {});
    if (m === 1) mkMeeting(G, S, ctx, "nation", "econ", "", "", "", {});
    if (m === 12) mkMeeting(G, S, ctx, "nation", "summary", "", "", "", {});
    if (m === 3 || m === 9) mkMeeting(G, S, ctx, "nation", "personnel", "", "", "", {});
    if (m === 4 || m === 10) mkMeeting(G, S, ctx, "nation", "project", "", "", "", {});
    if (m === 7) mkMeeting(G, S, ctx, "nation", "special", "", "", "", {});
  }
  function provMeet(G, S, ctx, c) {
    var y = c.year, m = c.month, prs = ctx.prs, n = prs.length;
    if (!n) return;
    var pp = playerPlace(G);
    var dis = activeDisasters(G);
    var disProv = {};
    dis.forEach(function (d) { disProv[d.prov] = d; });
    var disDone = {};
    // 常务会议：每月轮值 1 省
    var rowE = prs[(h32(fin(G.seed, 1) + "|pme|" + y + "|" + m) % n)];
    if (rowE && !disProv[rowE.name]) mkMeeting(G, S, ctx, "prov", "exec", rowE.name, "", "", {});
    // 经济工作会议（1 月，每年 8 省轮值 + 玩家所在省）/ 年度总结会议（12 月，同样）
    var rotN = Math.min(8, n);
    var pickEcon = {}, pickSum = {};
    for (var k = 0; k < rotN; k++) {
      pickEcon[prs[(y * 5 + k * 4 + 1) % n].name] = 1;
      pickSum[prs[(y * 3 + k * 4 + 2) % n].name] = 1;
    }
    if (pp.prov) { pickEcon[pp.prov] = 1; pickSum[pp.prov] = 1; }
    if (m === 1) prs.forEach(function (row) { if (pickEcon[row.name]) mkMeeting(G, S, ctx, "prov", "econ", row.name, "", "", {}); });
    if (m === 12) prs.forEach(function (row) { if (pickSum[row.name]) mkMeeting(G, S, ctx, "prov", "summary", row.name, "", "", {}); });
    // 专题会议：每月 1 省轮值
    var rowS = prs[(h32(fin(G.seed, 1) + "|pms|" + y + "|" + m) % n)];
    if (rowS) mkMeeting(G, S, ctx, "prov", "special", rowS.name, "", "", {});
    // 项目协调（4/7/10 月，2 省）、人事会议（3/9 月，2 省）
    if (m === 4 || m === 7 || m === 10) {
      for (var j = 0; j < 2; j++) {
        var rowP = prs[(h32(fin(G.seed, 1) + "|pmp|" + y + "|" + m + "|" + j) % n)];
        if (rowP) mkMeeting(G, S, ctx, "prov", "project", rowP.name, "", "", {});
      }
    }
    if (m === 3 || m === 9) {
      for (var q = 0; q < 2; q++) {
        var rowH = prs[(h32(fin(G.seed, 1) + "|pmh|" + y + "|" + m + "|" + q) % n)];
        if (rowH) mkMeeting(G, S, ctx, "prov", "personnel", rowH.name, "", "", {});
      }
    }
    // 应急会议：受灾省份（每月一次，按省去重）
    dis.forEach(function (d) {
      var row = provRowByName(G, d.prov);
      if (!row || disDone[row.name]) return;
      disDone[row.name] = 1;
      mkMeeting(G, S, ctx, "prov", "emergency", row.name, "", "", {});
    });
  }
  function subMeetings(G, S, ctx, c, level, rows, prov, city, perMonth) {
    var n = rows.length; if (!n) return;
    var y = c.year, m = c.month;
    var types = ["exec", "special", "project", "exec", "personnel", "summary", "econ", "exec", "special", "project", "exec", "personnel"];
    var baseType = m === 1 ? "econ" : (m === 12 ? "summary" : (m === 3 || m === 9 ? "personnel" : (m === 4 || m === 7 || m === 10 ? "project" : (m === 6 || m === 11 ? "special" : "exec"))));
    for (var k = 0; k < perMonth; k++) {
      var idx = h32(fin(G.seed, 1) + "|" + level + "|" + y + "|" + m + "|" + k) % n;
      var row = rows[idx]; if (!row) continue;
      var type = k === 0 ? baseType : types[(h32("t" + y + m + k) % types.length)];
      if (level === "city") mkMeeting(G, S, ctx, "city", type, prov, row.name, "", {});
      else mkMeeting(G, S, ctx, "county", type, prov, city, row.name, {});
    }
  }
  function consumePending(G, S, ctx, c) {
    if (!S.pending.length) return;
    var keep = [];
    for (var i = 0; i < S.pending.length; i++) {
      var pd = S.pending[i];
      if (!pd) continue;
      if (pd.status !== "待上会") { keep.push(pd); continue; }
      if (ymOf(c.year, c.month) < fin(pd.ym, 0)) { keep.push(pd); continue; }
      var lv = pd.level || "county";
      var rec = null;
      for (var j = S.meet.length - 1; j >= 0 && j >= S.meet.length - 12; j--) {
        var mrec = S.meet[j];
        if (!mrec || mrec.level !== lv) continue;
        if (lv !== "nation" && mrec.prov !== (pd.prov || "")) continue;
        if ((lv === "city" || lv === "county") && mrec.city !== (pd.city || "")) continue;
        if (lv === "county" && mrec.county !== (pd.county || "")) continue;
        rec = mrec; break;
      }
      if (!rec) {
        rec = mkMeeting(G, S, ctx, lv, "special", pd.prov || "", pd.city || "", pd.county || "", { agenda: "研究" + (pd.by || "有关同志") + "提交的议题：" + pd.text });
        rec.res = (rec.res || "") + "会议专题研究了" + (pd.by || "有关同志") + "提交的议题「" + pd.text + "」，要求有关部门纳入台账、限期反馈办理结果。";
        rec.tasks = (rec.tasks || []).concat([{ t: "办理提交议题：" + pd.text, dept: "drc", deptName: deptNameOf(lv, "drc"), due: ymOf(c.year, c.month) + 2, status: "在办" }]);
      } else {
        rec.ag = (rec.ag || []).concat(["研究" + (pd.by || "有关同志") + "提交的议题：" + pd.text]).slice(0, 4);
        rec.res = (rec.res || "") + "会议同时研究了" + (pd.by || "有关同志") + "提交的议题「" + pd.text + "」，要求有关部门纳入台账、限期反馈。";
        rec.tasks = (rec.tasks || []).concat([{ t: "办理提交议题：" + pd.text, dept: "drc", deptName: deptNameOf(lv, "drc"), due: ymOf(c.year, c.month) + 2, status: "在办" }]);
      }
      pd.status = "已上会"; pd.meetId = rec.id; pd.doneYm = ymOf(c.year, c.month);
      keep.push(pd);
    }
    S.pending = keep.slice(-36);
  }
  function runMonthMeetings(G, c) {
    var S = ensure(G); if (!S) return;
    var ctx = { c: c, idx: npcIdx(G), prs: provRows(G), crs: cityRows(G), krs: countyRows(G) };
    advanceTasks(G, S, ymOf(c.year, c.month));
    nationMeet(G, S, ctx, c);
    provMeet(G, S, ctx, c);
    var wp = (root.WORLD && root.WORLD.province) || playerPlace(G).prov || "";
    var wc = (root.WORLD && root.WORLD.city) || playerPlace(G).city || "";
    subMeetings(G, S, ctx, c, "city", ctx.crs, wp, "", 2);
    subMeetings(G, S, ctx, c, "county", ctx.krs, wp, wc, 2);
    consumePending(G, S, ctx, c);
    while (S.meet.length > 110) S.meet.shift();
  }

  /* ============================================================
     二、四级年度工作报告（发布与目标跟踪）
     ============================================================ */
  function publishReportNews(G, rep, c) {
    var N = (root.HX && HX.news) || null;
    if (!N || !N.add) return null;
    var d = rep.d;
    var outlet = "zsrb";
    if (rep.level === "prov" && N.provMediaId) outlet = N.provMediaId(rep.prov);
    else if (rep.level === "city" && N.cityMediaId) outlet = N.cityMediaId(rep.city, rep.prov);
    else if (rep.level === "county" && N.countyMediaId) outlet = N.countyMediaId(rep.county, rep.prov);
    try { if (N.ensureMedia) N.ensureMedia(G); } catch (eM) { }
    var gtxt = (rep.g || []).slice(0, 3).map(function (g) { return g.text; }).join("；");
    var month = rep.level === "nation" ? 3 : (rep.level === "prov" ? 1 : 2);
    var day = rep.level === "nation" ? 5 : 8;
    var it = N.add(G, {
      cat: rep.level === "nation" ? "politics" : "local",
      col: rep.level === "nation" ? "shizheng" : "difang",
      outlet: outlet,
      title: "《" + rep.title + "》发布：" + (rep.level === "nation" ? "今年重点抓好 " + rep.g.length + " 项预期目标" : "明确 " + rep.g.length + " 项年度目标"),
      sub: (rep.level === "nation" ? "全国议会审议 · " : "本级议会审议 · ") + "数据取自年度账本与统计快报",
      importance: rep.level === "nation" ? 2 : 1, noAlt: true, noVoice: true, noWatch: true,
      year: c.year, month: month, day: day, time: "09:00",
      eventKey: "govrep:" + rep.id,
      facts: [{ k: "地区生产总值", v: fmtYi(d.gdp) }, { k: "同比增长", v: r1(d.gy) + "%" }, { k: "预期目标", v: gtxt }],
      body: [
        rep.region + rep.ay + "年政府工作报告已经本级议会审议。报告回顾了上年度工作：地区生产总值 " + fmtYi(d.gdp) + "、同比增长 " + r1(d.gy) + "%，城镇调查失业率约 " + r1(d.un) + "%，年末政府债务率约 " + r1(d.dr) + "%。",
        "报告提出" + rep.ay + "年主要预期目标：" + gtxt + "。目标已按职责分解到" + (rep.level === "nation" ? "政务院有关部门" : "本级政府有关部门") + "，将纳入年中检查与年末评价。",
        "报告在“存在的问题”部分指出：" + problemsOf(d).slice(0, 2).join("；") + "。"
      ]
    });
    if (it) rep.newsId = it.id;
    return it;
  }
  function yearReports(G, c, level) {
    var S = ensure(G); if (!S) return;
    var ay = c.ay;
    if (level === "nation") {
      var rn = buildReport(G, "nation", "", "", "", { ay: ay });
      if (rn) { publishReportNews(G, rn, c); S.ui.lvl = "nation"; }
      return;
    }
    var pp = playerPlace(G);
    var wp = (root.WORLD && root.WORLD.province) || pp.prov || "";
    var wc = (root.WORLD && root.WORLD.city) || pp.city || "";
    if (level === "prov") {
      var prs = provRows(G), n = prs.length;
      var picks = {};
      if (pp.prov) picks[pp.prov] = 1;
      for (var k = 0; k < Math.min(6, n); k++) picks[prs[(c.ay * 5 + k * 7 + 3) % n].name] = 1;
      prs.forEach(function (row) {
        var rep = buildReport(G, "prov", row.name, "", "", { ay: ay });
        if (rep && picks[row.name]) publishReportNews(G, rep, c);
      });
      return;
    }
    if (level === "city") {
      var crs = cityRows(G);
      var seen = {};
      crs.forEach(function (row) {
        seen[row.name] = 1;
        var rep = buildReport(G, "city", wp, row.name, "", { ay: ay });
        if (rep && (row.name === pp.city || h32("repcity|" + c.ay + "|" + row.name) % 4 === 0)) publishReportNews(G, rep, c);
      });
      if (pp.city && !seen[pp.city]) {
        var r2 = buildReport(G, "city", pp.prov || wp, pp.city, "", { ay: ay });
        if (r2) publishReportNews(G, r2, c);
      }
      return;
    }
    if (level === "county") {
      var krs = countyRows(G);
      var seenK = {};
      krs.forEach(function (row) {
        seenK[row.name] = 1;
        var rep = buildReport(G, "county", wp, wc, row.name, { ay: ay });
        if (rep && (row.name === pp.county || h32("repcounty|" + c.ay + "|" + row.name) % 4 === 0)) publishReportNews(G, rep, c);
      });
      if (pp.county && !seenK[pp.county]) {
        var r3 = buildReport(G, "county", pp.prov || wp, pp.city || wc, pp.county, { ay: ay });
        if (r3) publishReportNews(G, r3, c);
      }
    }
  }

  /* ============================================================
     三、政策月度执行（地方差异 → 记录 / 新闻 / 执行修正）
     ============================================================ */
  var POL_EV = {
    active: { n: "执行积极", sev: 0, d: 0.010 },
    slow: { n: "执行缓慢", sev: 1, d: -0.010 },
    fund: { n: "资金不足", sev: 2, d: -0.012 },
    shirk: { n: "部门推诿", sev: 3, d: -0.015 },
    grassroots: { n: "基层落实困难", sev: 2, d: -0.012 },
    mismatch: { n: "效果不符预期", sev: 2, d: -0.012 }
  };
  function monthlyExecEvent(G, p, row, reg, y, m) {
    var h = h32(fin(G.seed, 1) + "|polm|" + p.id + "|" + row.name + "|" + y + "|" + m) % 100;
    var st = (reg && reg.status) || "pending";
    var type;
    if (st === "paused" || st === "delayed") type = h < 55 ? "fund" : (h < 80 ? "slow" : "grassroots");
    else if (st === "partial") type = h < 30 ? "grassroots" : (h < 55 ? "shirk" : (h < 78 ? "slow" : "fund"));
    else if (st === "adjusted") type = h < 35 ? "mismatch" : (h < 60 ? "shirk" : (h < 80 ? "slow" : "active"));
    else type = h < 68 ? "active" : (h < 82 ? "slow" : (h < 92 ? "grassroots" : "shirk"));
    return { type: type, n: POL_EV[type].n, sev: POL_EV[type].sev, d: POL_EV[type].d };
  }
  function polEventText(G, p, row, reg, ev) {
    var region = row.name;
    var L = row.ledger || {};
    var dr = fin(L.debtRatio, 0); if (dr > 0 && dr < 2) dr = dr * 100;
    if (ev.type === "active") return region + "对《" + p.name + "》落实积极：配套资金按时到位，牵头部门按月调度，执行进度好于预期。";
    if (ev.type === "slow") return "《" + p.name + "》在" + region + "推进缓慢：年度计划下达滞后，部分县区尚未形成实物工作量。";
    if (ev.type === "fund") return "《" + p.name + "》在" + region + "面临资金不足：财政收支矛盾突出（债务率约 " + r1(dr) + "%），配套资金到位率偏低。";
    if (ev.type === "shirk") return "《" + p.name + "》在" + region + "出现部门推诿：牵头部门与配合部门在职责边界上相互推诿，协调事项迟迟未落地。";
    if (ev.type === "grassroots") return "《" + p.name + "》在" + region + "基层落实困难：政策口径与基层实际存在落差，一线人手不足、台账负担较重。";
    return "《" + p.name + "》在" + region + "执行效果不符预期：目标与本地条件匹配度偏低，部分措施出现“水土不服”。";
  }
  function policyMonth(G, c) {
    var P = G && G.policy;
    if (!P || !P.policies) return;
    var S = ensure(G); if (!S) return;
    var y = c.year, m = c.month, ay = c.ay, ymNow = ymOf(y, m);
    var prs = provRows(G); if (!prs.length) return;
    var ids = Object.keys(P.policies);
    var act = ids.filter(function (id) { var p = P.policies[id]; return p && (p.stage === "implementing" || p.stage === "adjusting"); });
    if (!act.length) return;
    var best = null;
    for (var i = 0; i < act.length; i++) {
      var p = P.policies[act[i]];
      if (!p || !p.regional) continue;
      for (var j = 0; j < 3; j++) {
        var row = prs[h32(fin(G.seed, 1) + "|polp|" + p.id + "|" + y + "|" + m + "|" + j) % prs.length];
        var reg = p.regional[row.name];
        if (!reg) continue;
        var ev = monthlyExecEvent(G, p, row, reg, y, m);
        var txt = polEventText(G, p, row, reg, ev);
        reg.execBonus = clamp(fin(reg.execBonus, 0) + ev.d, -0.12, 0.2);
        var lg = { id: "pl" + (++S.seq), ay: ay, y: y, m: m, polId: p.id, polName: p.name, prov: row.name, type: ev.type, n: ev.n, sev: ev.sev, text: txt };
        S.polLog.push(lg);
        S.stat.polN++;
        if (ev.sev >= 3 && p._mRecY !== y) {
          p._mRecY = y;
          if (!p.records) p.records = [];
          p.records.push({ y: ay, g: G.year, phase: "实施", text: "【月度执行·" + row.name + "】" + ev.n + "：" + txt });
          if (p.records.length > 70) p.records.splice(0, p.records.length - 70);
        }
        if (ev.sev >= 2 && (!best || ev.sev > best.ev.sev)) best = { p: p, row: row, ev: ev, txt: txt };
      }
    }
    while (S.polLog.length > 60) S.polLog.shift();
    if (best && h32(fin(G.seed, 1) + "|polnews|" + ay + "|" + m) % 3 === 0) {
      var N = (root.HX && HX.news) || null;
      if (N && N.add) {
        var outlet = N.provMediaId ? N.provMediaId(best.row.name) : "zsrb";
        try { if (N.ensureMedia) N.ensureMedia(G); } catch (eM) { }
        N.add(G, {
          cat: "local", col: "jingji", outlet: outlet,
          title: "《" + best.p.name + "》在" + best.row.name + best.ev.n + "，有关方面表示将限期协调",
          sub: "政策执行月度观察 · 来自各地落实一线",
          importance: 1, noAlt: true, noVoice: true, noWatch: true,
          year: c.year, month: m, day: 12, time: "09:00",
          eventKey: "pol:" + best.p.id + ":" + best.row.name,
          facts: [{ k: "政策", v: best.p.name }, { k: "地区", v: best.row.name }, { k: "情况", v: best.ev.n }],
          body: [
            best.txt,
            "据" + best.row.name + "有关部门介绍，已就存在的问题建立协调台账，明确责任单位和办理时限，落实情况将按月报送。",
            "《" + best.p.name + "》自实施以来，分省执行差异逐步显现；省级层面表示将结合本地实际完善配套措施。"
          ]
        });
      }
    }
  }

  /* ============================================================
     四、统一督查引擎（项目 / 财政资金 / 民生工程 / 政策落实）
     ============================================================ */
  function ledgerAdjFor(G, prov, kind) {
    var L = (G && G.agendaLedger) || [], adj = 0;
    var short = String(prov || "").replace(/(省|市|区|县)$/, "");
    for (var i = 0; i < L.length; i++) {
      var lg = L[i]; if (!lg) continue;
      var hit = (lg.plc && short && String(lg.plc).indexOf(short) >= 0) || (lg.t && short && String(lg.t).indexOf(short) >= 0);
      if (!hit) continue;
      if (lg.gap === "filled" || lg.gap === "late" || lg.gap === "moot" || lg.gap === "again") adj += 4;
      else if (lg.gap === "paper" || lg.gap === "rewind" || lg.gap === "rot" || lg.gap === "handed") adj -= 7;
      else if (lg.outcome === "pass" && lg.stage >= 1) adj += 2;
    }
    return clamp(adj, -12, 12);
  }
  function adminAdjFor(G) {
    try {
      var A = G.admin; if (!A || !A.tally || !A.tally.closed) return 0;
      var t = A.tally;
      var realRate = fin(t.real, 0) / Math.max(1, fin(t.closed, 1));
      return clamp((realRate - 0.6) * 10, -4, 4);
    } catch (e) { return 0; }
  }
  function isPlayerTarget(G, level, prov, city, county) {
    var pp = playerPlace(G);
    if (level === "nation") return pp.level === "national";
    if (level === "prov") return pp.prov === prov;
    if (level === "city") return pp.prov === prov && pp.city === city;
    return pp.prov === prov && pp.city === city && pp.county === county;
  }
  function chiefOf(G, ctx, level, prov, city, county) {
    if (level === "nation") {
      var h = hostOf(G, ctx, "nation", "", "", "");
      if (h && h.id && h.id !== "pc") return ctx.idx.byId[h.id] || null;
      return null;
    }
    var row = level === "prov" ? provRowByName(G, prov) : (level === "city" ? cityRowOf(G, prov, city) : countyRowOf(G, prov, city, county));
    var cid = row && row.chiefId;
    if (!cid || cid === "pc") return null;
    return npcOf(G, cid);
  }
  function firstProvInText(G, txt) {
    var prs = provRows(G);
    for (var i = 0; i < prs.length; i++) {
      var nm = prs[i].name, sh = String(nm).replace(/(省|市|区)$/, "");
      if (nm && String(txt || "").indexOf(nm) >= 0) return nm;
      if (sh && sh.length >= 2 && String(txt || "").indexOf(sh) >= 0) return nm;
    }
    return "";
  }
  function attitudeOf(G, ctx, level, prov, city, county, seed) {
    var npc = chiefOf(G, ctx, level, prov, city, county);
    var ps = (npc && npc.persona) || null;
    var guile = ps ? fin(ps.guile, 0.5) : 0.5, warm = ps ? fin(ps.warm, 0.5) : 0.5;
    var ah = h32(seed + "|att") % 100;
    var pSer = 38 + warm * 22;
    if (ah < pSer) return "serious";
    if (ah < pSer + 20) return "perfunctory";
    if (ah < pSer + 34 + guile * 10) return "shirk";
    return "conceal";
  }
  function calcRect(G, insp, row, pol) {
    var finq = (row && row.dims) ? fin(row.dims.finance, 60) : 55;
    var exec = 0.55;
    if (insp.kind === "policy" && pol) {
      var reg = pol.regional && pol.regional[insp.prov];
      exec = fin(reg && reg.exec, fin(pol.lastExec, 0.55));
    }
    var base = 36 + 24 * clamp(finq / 70, 0, 1.25) + 20 * clamp(exec, 0, 1);
    base += ledgerAdjFor(G, insp.prov, insp.kind);
    if (insp.mine) base += adminAdjFor(G);
    if (insp.watchId) base += 4;
    var bonus = { serious: 16, perfunctory: 1, shirk: -12, conceal: -20 }[insp.att] || 0;
    var jit = (h32(fin(G.seed, 1) + "|rj|" + insp.id) % 9) - 4;
    var actual = clamp(Math.round(base + bonus + jit), 6, 99);
    var rate = insp.att === "conceal" ? Math.min(98, actual + 26) : (insp.att === "shirk" ? Math.min(96, actual + 6) : actual);
    return { actual: actual, rate: rate };
  }
  function findingsOf(G, insp, row, pol, nums) {
    var out = [], region = insp.region || "";
    if (insp.kind === "policy" && pol) {
      var reg = pol.regional && pol.regional[insp.prov] || {};
      var exec = fin(reg.exec, fin(pol.lastExec, 0.55));
      var stn = "执行中";
      try { stn = (HX.policy && HX.policy.STATUS_N && HX.policy.STATUS_N[reg.status]) || reg.status || "执行中"; } catch (e) { }
      out.push("《" + pol.name + "》在" + insp.prov + "年度执行率 " + Math.round(exec * 100) + "%，状态为「" + stn + "」" + (reg.reason ? ("：" + reg.reason) : "。"));
      out.push(exec < 0.72 ? "配套资金与项目开工进度滞后于计划节点，部分县区尚未形成实物工作量。" : "政策宣传解读到基层不够充分，个别部门对政策口径理解不一。");
    } else if (insp.kind === "fund") {
      out.push((region ? region + "：" : "") + "财政收支缺口约 " + fmtYi(fin(nums.df, 0)) + "，政府债务率约 " + r1(nums.dr) + "%，财政可持续压力较大。");
      out.push("抽查发现部分专项资金拨付滞后，个别项目存在以拨代支、重投入轻绩效现象。");
    } else if (insp.kind === "project") {
      var pn = "";
      try {
        var ps = (G.projects || []).filter(function (p) { return p && !p.done; });
        if (ps.length) pn = ps[h32(insp.id + "|pr") % ps.length].name || "";
      } catch (e) { }
      out.push(pn ? ("在建项目「" + pn + "」进度滞后于计划节点，投资完成率低于序时进度。") : (region + "重点项目建设进度不均衡，部分项目未按计划节点开工。"));
      out.push("部分项目前期手续不完备，用地、环评与配套资金衔接不畅。");
    } else {
      var liv = (row && row.dims) ? fin(row.dims.livelihood, 60) : 60;
      out.push(region + "民生保障评价约 " + r1(liv) + " 分，教育、医疗、养老等公共服务供给仍有缺口。");
      out.push("部分民生实事项目公示不到位，群众诉求办理反馈不及时，基层台账负担偏重。");
    }
    return out.slice(0, 3);
  }
  function resultCopy(insp) {
    var actual = fin(insp.actual, insp.rate);
    var region = insp.region || "相关地区", kn = KIND_N[insp.kind] || "重点事项";
    var head;
    if (actual >= 90) head = "问题清单基本销号，整改完成率 " + insp.rate + "%";
    else if (actual >= 70) head = "多数问题已整改，整改完成率 " + insp.rate + "%，仍有事项限期补办";
    else if (actual >= 50) head = "整改明显滞后，完成率仅 " + insp.rate + "%，多项问题未按期销号";
    else head = "整改推进不力，完成率仅 " + insp.rate + "%，已责成重新整改";
    var attLine = {
      serious: "被督查单位主要负责同志逐项认领问题，现场办公推动整改，整改台账与销号情况已按要求报送。",
      perfunctory: "整改停留在制发文件、召开会议层面，实质进展有限，督查组已要求重新细化措施。",
      shirk: "有关方面以“职责交叉、正在协调”作答，整改停在纸面，督查组已约谈相关负责人。",
      conceal: "督查组复查发现，上报台账与实际不符，部分问题被隐瞒，已责成重新排查并严肃处理。"
    }[insp.att] || "";
    var body = [
      "专项督查组通报：针对" + region + kn + "专项督查已完成，" + head + "。",
      attLine,
      (insp.polName ? "督查组要求把整改成果与「" + insp.polName + "」政策落实衔接起来，避免一阵风式整改。" : "督查组要求举一反三，把整改成果固化为日常制度。")
    ];
    return {
      title: "专项督查通报：" + region + kn + "整改完成率 " + insp.rate + "%",
      sub: "督查通报 · " + (insp.att ? ATT_N[insp.att] : "整改反馈") + " · 实际核查 " + actual + "%",
      body: body,
      facts: [{ k: "督查对象", v: region }, { k: "督查领域", v: kn }, { k: "整改完成率", v: insp.rate + "%" }, { k: "整改态度", v: ATT_N[insp.att] || "" }]
    };
  }
  function inspMedia(G, insp) {
    var N = (root.HX && HX.news) || null;
    var out = "zsrb";
    if (insp.toLevel === "prov" && insp.fromLevel !== "nation" && N && N.provMediaId) out = N.provMediaId(insp.prov);
    else if (insp.toLevel === "city" && N && N.cityMediaId) out = N.cityMediaId(insp.city, insp.prov);
    else if (insp.toLevel === "county" && N && N.countyMediaId) out = N.countyMediaId(insp.county, insp.prov);
    try { if (N && N.ensureMedia) N.ensureMedia(G); } catch (e) { }
    return out;
  }
  function inspNews(G, insp, phase, c) {
    var N = (root.HX && HX.news) || null;
    if (!N || !N.add) return null;
    var region = insp.region || "相关地区", kn = KIND_N[insp.kind] || "重点事项";
    if (phase === "launch") {
      var it = N.add(G, {
        cat: insp.toLevel === "prov" ? "politics" : "local", col: "shizheng", outlet: inspMedia(G, insp),
        title: "专项督查组进驻" + region + "：围绕" + kn + "开展实地督查",
        sub: "督查进驻 · 预计两个月内通报整改结果",
        importance: insp.mine ? 2 : 1, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: c.month, day: 9, time: "10:00", eventKey: "gi:" + insp.id,
        facts: [{ k: "督查对象", v: region }, { k: "督查领域", v: kn }, { k: "督查方式", v: "实地督查" }],
        body: [
          "专项督查组已进驻" + region + "，围绕" + kn + "开展实地督查，调阅台账、走访现场并听取群众意见。",
          "督查组通报了初步发现的问题：" + (insp.findings || []).join("；") + "。",
          "督查组已提出整改要求：" + (insp.demand || "限期整改并报送销号台账。")
        ]
      });
      if (it) insp.newsId = it.id;
      return it;
    }
    var rc = resultCopy(insp);
    var art = N.add(G, {
      cat: insp.toLevel === "prov" ? "politics" : "local", col: "shizheng", outlet: inspMedia(G, insp),
      title: rc.title, sub: rc.sub, body: rc.body, facts: rc.facts,
      importance: insp.mine ? 2 : 1, noAlt: true, noVoice: true, noWatch: true,
      year: c.year, month: c.month, day: 20, time: "16:00", eventKey: "gi:" + insp.id
    });
    if (art) insp.resNewsId = art.id;
    return art;
  }
  function mkInsp(G, S, ctx, fromLevel, toLevel, prov, city, county, opt) {
    opt = opt || {};
    var c = ctx.c;
    var y = c.year, m = c.month, ymNow = ymOf(y, m);
    var region = regionLabel(toLevel, prov, city, county);
    var row = toLevel === "prov" ? provRowByName(G, prov) : (toLevel === "city" ? cityRowOf(G, prov, city) : countyRowOf(G, prov, city, county));
    var nums = toLevel === "prov" ? quickNums(G, row, prov) : quickNums(G, row, prov);
    var kind = opt.kind || "", pol = null;
    if (kind === "policy") {
      var cands = [];
      try {
        var P = G.policy;
        if (P && P.policies) Object.keys(P.policies).forEach(function (id) {
          var p = P.policies[id];
          if (p && (p.stage === "implementing" || p.stage === "adjusting") && p.regional && p.regional[prov]) cands.push(p);
        });
      } catch (e) { }
      if (cands.length) pol = cands[h32(fin(G.seed, 1) + "|ikp|" + region + y + m) % cands.length];
      else kind = "";
    }
    if (!kind) {
      var h = h32(fin(G.seed, 1) + "|ik|" + region + "|" + y + "|" + m) % 100;
      var actPols = [];
      try {
        var P2 = G.policy;
        if (P2 && P2.policies) Object.keys(P2.policies).forEach(function (id) {
          var p = P2.policies[id];
          if (p && (p.stage === "implementing" || p.stage === "adjusting") && p.regional && p.regional[prov]) actPols.push(p);
        });
      } catch (e2) { }
      if (actPols.length && h < 38) { kind = "policy"; pol = actPols[h % actPols.length]; }
      else if ((fin(nums.dr, 0) >= 48 || fin(nums.df, 0) > 0) && h < 62) kind = "fund";
      else if (h < 86) kind = "project";
      else kind = "livelihood";
    }
    var insp = {
      id: "gi" + (++S.seq), ay: c.ay, y: y, m: m, fromLevel: fromLevel, toLevel: toLevel,
      prov: prov || "", city: city || "", county: county || "", region: region,
      kind: kind, kindName: KIND_N[kind], mine: isPlayerTarget(G, toLevel, prov || "", city || "", county || ""),
      title: (fromLevel === "nation" ? "国家督查" : (fromLevel === "watch" ? "专项督查" : (LEVEL_N[fromLevel] || "上级") + "督查")) + " · " + region + KIND_N[kind],
      findings: [], demand: "限期 2 个月内完成整改并报送销号台账，逾期将挂牌督办。",
      att: opt.att || attitudeOf(G, ctx, toLevel, prov || "", city || "", county || "", fin(G.seed, 1) + "|" + region + "|" + kind + "|" + c.ay + "|" + c.month),
      attName: "", rate: 0, actual: 0, status: "rect", due: ymNow + 2, doneAy: 0, doneYm: 0,
      newsId: "", resNewsId: "", watchId: opt.watchId || "", ledgerId: "", adminNo: "", polId: pol ? pol.id : "", polName: pol ? pol.name : "",
      by: opt.by || "", urged: false, recheck: false
    };
    insp.attName = ATT_N[insp.att] || "";
    /* 三套督办互认：按地区与领域匹配在办批办件编号、会议台账编号 */
    try {
      var shortP = String(prov || "").replace(/(省|市|区|县)$/, "");
      var regShort = String(region || "").replace(/(省|市|区|县)$/, "");
      var A0 = (G.admin && G.admin.issues) || [];
      var pickA = null, pickRel = 0;
      for (var ai = A0.length - 1; ai >= 0; ai--) {
        var iss = A0[ai]; if (!iss || iss.stage === "closed") continue;
        var itxt = String(iss.t || "") + " " + String(iss.d || "");
        var hit = (shortP && itxt.indexOf(shortP) >= 0) || (regShort && itxt.indexOf(regShort) >= 0);
        var rel = 0;
        if (hit) rel = 3;
        else {
          var dm0 = String(iss.dim || "");
          if (kind === "fund" && /finance|debt/.test(dm0)) rel = 2;
          else if (kind === "policy" && /achievement|economy/.test(dm0)) rel = 2;
          else if (kind === "project" && /economy/.test(dm0)) rel = 2;
          else if (kind === "livelihood" && /livelihood|sentiment|popularity/.test(dm0)) rel = 2;
          if (!rel && /督查|整改|通报/.test(itxt)) rel = 1;
        }
        if (rel > pickRel) { pickRel = rel; pickA = iss; if (rel >= 3) break; }
      }
      if (pickA) { insp.adminNo = pickA.no; insp.adminT = pickA.t || ""; }
      var L0 = G.agendaLedger || [];
      for (var li = L0.length - 1; li >= 0; li--) {
        var lg0 = L0[li]; if (!lg0) continue;
        var ltxt = String(lg0.plc || "") + " " + String(lg0.t || "");
        if ((shortP && ltxt.indexOf(shortP) >= 0) || (regShort && ltxt.indexOf(regShort) >= 0)) { insp.ledgerId = String(lg0.id || ""); break; }
      }
    } catch (eM0) { }
    insp.findings = findingsOf(G, insp, row, pol, nums);
    var rr = calcRect(G, insp, row, pol);
    insp.actual = rr.actual; insp.rate = rr.rate;
    S.insp.push(insp);
    S.stat.inspN++;
    try {
      var gate = insp.mine || insp.watchId || h32(fin(G.seed, 1) + "|gn|" + insp.id) % 3 === 0;
      if (gate) inspNews(G, insp, "launch", c);
    } catch (eN) { }
    return insp;
  }
  function inspDueTick(G, S, c, ctx) {
    var nowYm = ymOf(c.year, c.month);
    for (var i = 0; i < S.insp.length; i++) {
      var insp = S.insp[i];
      if (!insp || insp.status !== "rect") continue;
      if (fin(insp.due, 0) > nowYm) continue;
      insp.status = "done"; insp.doneAy = c.ay; insp.doneYm = nowYm;
      S.stat.rectN++;
      try {
        if (insp.watchId) continue;   /* 新闻督办转入的由 rectifyWatch 出通报稿，不重复发 */
        var gate = insp.mine || h32(fin(G.seed, 1) + "|gr|" + insp.id) % 2 === 0;
        if (gate) inspNews(G, insp, "result", c);
        if (insp.att === "conceal" && insp.mine) {
          var N = (root.HX && HX.news) || null;
          if (N && N.add) {
            N.add(G, {
              cat: "local", col: "shizheng", outlet: inspMedia(G, insp),
              title: "复查发现：" + insp.region + (KIND_N[insp.kind] || "") + "上报整改台账与实际不符",
              sub: "督查“回头看” · 实际核查完成率约 " + insp.actual + "%",
              importance: 1, noAlt: true, noVoice: true, noWatch: true,
              year: c.year, month: c.month, day: 22, time: "16:00", eventKey: "gi:" + insp.id,
              facts: [{ k: "督查对象", v: insp.region }, { k: "上报完成率", v: insp.rate + "%" }, { k: "实际核查", v: insp.actual + "%" }],
              body: [
                "督查组在“回头看”复查中发现，" + insp.region + "上报的整改销号台账与实际不符，部分问题未真正整改到位。",
                "经现场核查，实际整改完成率约 " + insp.actual + "%，与上报的 " + insp.rate + "% 存在明显差距。督查组已责成重新排查整改，并对相关责任人进行约谈。"
              ]
            });
            insp.recheck = true;
          }
        }
      } catch (eR) { }
    }
  }
  function monthInsp(G, c) {
    var S = ensure(G); if (!S) return;
    var ctx = { c: c, idx: npcIdx(G), prs: provRows(G), crs: cityRows(G), krs: countyRows(G) };
    inspDueTick(G, S, c, ctx);
    var prs = ctx.prs, crs = ctx.crs, krs = ctx.krs;
    var wp = (root.WORLD && root.WORLD.province) || playerPlace(G).prov || "";
    var wc = (root.WORLD && root.WORLD.city) || playerPlace(G).city || "";
    if (prs.length) {
      var rowP = prs[h32(fin(G.seed, 1) + "|inspn|" + c.ay + "|" + c.month) % prs.length];
      if (rowP) mkInsp(G, S, ctx, "nation", "prov", rowP.name, "", "", {});
    }
    if (crs.length) {
      var cnt = 1 + (h32(fin(G.seed, 1) + "|inspc|" + c.ay + c.month) % 2);
      for (var j = 0; j < cnt; j++) {
        var crow = crs[h32(fin(G.seed, 1) + "|inspc|" + c.ay + "|" + c.month + "|" + j) % crs.length];
        if (crow) mkInsp(G, S, ctx, "prov", "city", wp, crow.name, "", {});
      }
    }
    if (krs.length) {
      for (var q = 0; q < 2; q++) {
        var krow = krs[h32(fin(G.seed, 1) + "|inspk|" + c.ay + "|" + c.month + "|" + q) % krs.length];
        if (krow) mkInsp(G, S, ctx, "city", "county", wp, wc, krow.name, {});
      }
    }
    while (S.insp.length > 70) S.insp.shift();
  }
  /* 新闻督办 → 专项督查：建立映射记录，由统一引擎算整改率与文案 */
  function watchInspect(G, w, dim, regs, pol) {
    var S = ensure(G); if (!S || !w) return "";
    var exist = null;
    for (var i = 0; i < S.insp.length; i++) if (S.insp[i] && S.insp[i].watchId === w.id) { exist = S.insp[i]; break; }
    if (exist) return exist.id;
    var prov = (regs && regs.length) ? regs[0] : firstProvInText(G, [w.title, w.inspectRegion, w.eventKey].join(" "));
    if (prov && provRows(G).filter(function (r) { return r.name === prov; }).length === 0) prov = firstProvInText(G, prov);
    var ctx = { c: { year: fin(G.year, 1), month: fin(G.month, 1), ay: curAbsY(G) }, idx: npcIdx(G) };
    var kind = "livelihood";
    if (dim && dim.k === "finance") kind = "fund";
    else if (dim && dim.k === "economy") kind = "policy";
    else if (dim && (dim.k === "safety" || dim.k === "environment")) kind = "project";
    var opt = { kind: kind, watchId: w.id };
    var insp = mkInsp(G, S, ctx, "watch", prov ? "prov" : "prov", prov || "相关地区", "", "", opt);
    if (insp && dim) insp.dimName = dim.d || "";
    return insp ? insp.id : "";
  }
  function rectifyWatch(G, w, dim, pol) {
    var S = ensure(G); if (!S || !w) return null;
    var insp = null;
    for (var i = 0; i < S.insp.length; i++) if (S.insp[i] && S.insp[i].watchId === w.id) { insp = S.insp[i]; break; }
    if (!insp) {
      watchInspect(G, w, dim, [w.inspectRegion || ""], pol);
      for (var j = S.insp.length - 1; j >= 0; j--) if (S.insp[j] && S.insp[j].watchId === w.id) { insp = S.insp[j]; break; }
    }
    if (!insp) return null;
    if (insp.status === "rect") {
      insp.status = "done"; insp.doneAy = curAbsY(G); insp.doneYm = ymOf(G.year, G.month);
      S.stat.rectN++;
      if (!insp.polName && pol) insp.polName = pol.name || "";
    }
    var rc = resultCopy(insp);
    return { rate: insp.rate, actual: insp.actual, att: insp.att, title: rc.title, sub: rc.sub, body: rc.body, facts: rc.facts };
  }

  /* ============================================================
     五、玩家参与（提交议题 / 列席会议 / 派出督查 / 督促整改）
     ============================================================ */
  function mapLevel(lv) {
    if (lv === "national") return "nation";
    if (lv === "prov" || lv === "city" || lv === "county") return lv;
    return "county";
  }
  function act(G, op, arg) {
    if (!G || G.ended) return { ok: false, msg: "当前无法办理" };
    var S = ensure(G); if (!S) return { ok: false, msg: "政府运转系统尚未就绪" };
    var pp = playerPlace(G);
    var rank = fin(G.rank, 0);
    var nowYm = ymOf(G.year, G.month);
    if (op === "submitTopic") {
      var txt = String((arg && arg.text) || "").replace(/^\s+|\s+$/g, "");
      if (rank < 1) return { ok: false, msg: "提交议题需副科级及以上职务（当前：" + (pp.title || "干部") + "）" };
      if (txt.length < 4) return { ok: false, msg: "议题内容至少 4 个字" };
      if (txt.length > 60) txt = txt.slice(0, 60);
      for (var i = 0; i < S.pending.length; i++) {
        if (S.pending[i] && S.pending[i].by === (G.pcName || "你") && fin(S.pending[i].ym, 0) >= nowYm) return { ok: false, msg: "本月已提交过议题，下月再提" };
      }
      if (fin(G.energy, 0) < 2) return { ok: false, msg: "精力不足：提交议题需 2 精力" };
      G.energy = clamp(fin(G.energy, 0) - 2, 0, 100);
      var lv = mapLevel(pp.level);
      var pd = {
        id: "gp" + (++S.seq), text: txt, level: lv,
        prov: lv === "nation" ? "" : (pp.prov || ""),
        city: (lv === "city" || lv === "county") ? (pp.city || "") : "",
        county: lv === "county" ? (pp.county || "") : "",
        by: G.pcName || "你", ym: nowYm + 1, status: "待上会"
      };
      S.pending.push(pd);
      if (S.pending.length > 36) S.pending = S.pending.slice(-36);
      try { if (typeof root.pushLog === "function") root.pushLog("提交政府会议议题：" + txt, ""); } catch (e) { }
      return { ok: true, msg: "已提交议题「" + txt + "」，将列入下一场" + LEVEL_N[lv] + "政府会议研究（耗 2 精力）" };
    }
    if (op === "attend") {
      var mid = arg && arg.id;
      var rec = null;
      for (var k = S.meet.length - 1; k >= 0; k--) if (S.meet[k] && S.meet[k].id === mid) { rec = S.meet[k]; break; }
      if (!rec) return { ok: false, msg: "会议记录不存在" };
      if (rec.attended) return { ok: false, msg: "已经列席过这场会议" };
      var lv2 = rec.level, okPlace = false;
      if (lv2 === "nation") okPlace = (pp.level === "national" || rank >= 9);
      else if (lv2 === "prov") okPlace = (pp.prov === rec.prov && (rank >= 5 || pp.level === "prov"));
      else if (lv2 === "city") okPlace = (pp.city === rec.city && (rank >= 3 || pp.level === "city"));
      else okPlace = (pp.county === rec.county && rank >= 1);
      if (!okPlace) return { ok: false, msg: "这场会议不在你的辖区或职级范围内，无法列席" };
      if (fin(G.energy, 0) < 1) return { ok: false, msg: "精力不足：列席会议需 1 精力" };
      G.energy = clamp(fin(G.energy, 0) - 1, 0, 100);
      rec.attended = true;
      try { if (root.applyFx && root.RNG) root.applyFx({ trust: [0, 1], competence: [0, 1] }, new root.RNG(fin(G.seed, 1) + nowYm + h32(rec.id))); } catch (eA) { }
      try { if (typeof root.pushLog === "function") root.pushLog("列席" + rec.title + "，记录了会议要点", ""); } catch (eL) { }
      return { ok: true, msg: "已列席" + rec.title + "（耗 1 精力）" };
    }
    if (op === "inspect") {
      if (rank < 1) return { ok: false, msg: "派出督查需副科级及以上职务" };
      if (fin(G.energy, 0) < 5) return { ok: false, msg: "精力不足：派出督查组需 5 精力" };
      for (var q = 0; q < S.insp.length; q++) {
        var ix = S.insp[q];
        if (ix && ix.by === "pc" && fin(ix.y, 0) === fin(G.year, 0) && Math.abs(nowYm - (fin(ix.m, 0) + fin(ix.y, 0) * 12)) < 3) return { ok: false, msg: "三个月内已派出过督查组，稍后再安排" };
      }
      var toLv, tProv = "", tCity = "", tCounty = "";
      var plv = mapLevel(pp.level);
      if (plv === "nation") { toLv = "prov"; var prs = provRows(G); if (!prs.length) return { ok: false, msg: "暂无可督查的省级地区" }; tProv = prs[h32(fin(G.seed, 1) + "|pi|" + nowYm) % prs.length].name; }
      else if (plv === "prov") { toLv = "city"; var crs = cityRows(G); if (crs.length) { tProv = pp.prov || ""; tCity = crs[h32(fin(G.seed, 1) + "|pci|" + nowYm) % crs.length].name; } else { toLv = "prov"; tProv = pp.prov || ""; } }
      else if (plv === "city") { toLv = "county"; var krs = countyRows(G); if (krs.length) { tProv = pp.prov || ""; tCity = pp.city || ""; tCounty = krs[h32(fin(G.seed, 1) + "|pki|" + nowYm) % krs.length].name; } else { toLv = "city"; tProv = pp.prov || ""; tCity = pp.city || ""; } }
      else { toLv = "county"; tProv = pp.prov || ""; tCity = pp.city || ""; tCounty = pp.county || ""; }
      G.energy = clamp(fin(G.energy, 0) - 5, 0, 100);
      var ctx = { c: { year: fin(G.year, 1), month: fin(G.month, 1), ay: curAbsY(G) }, idx: npcIdx(G) };
      var insp = mkInsp(G, S, ctx, plv, toLv, tProv, tCity, tCounty, { kind: (arg && arg.kind) || "", by: "pc" });
      insp.mine = true;
      try { if (typeof root.pushLog === "function") root.pushLog("派出督查组：" + insp.title, "warn"); } catch (eP) { }
      return { ok: true, msg: "已派出督查组进驻" + insp.region + "（" + insp.kindName + "，耗 5 精力）；整改要求：" + insp.demand };
    }
    if (op === "urge") {
      var iid = arg && arg.id;
      var one = null;
      for (var z = 0; z < S.insp.length; z++) if (S.insp[z] && S.insp[z].id === iid) { one = S.insp[z]; break; }
      if (!one) return { ok: false, msg: "督查记录不存在" };
      if (one.status !== "rect") return { ok: false, msg: "该督查事项已办结" };
      if (one.urged) return { ok: false, msg: "已对这项督查作出督促整改批示" };
      if (!isPlayerTarget(G, one.toLevel, one.prov, one.city, one.county) && !(one.level === "prov" && pp.prov === one.prov)) {
        if (pp.prov !== one.prov) return { ok: false, msg: "该督查事项不在你的辖区，无法督促整改" };
      }
      if (rank < 1) return { ok: false, msg: "督促整改需副科级及以上职务" };
      if (fin(G.energy, 0) < 3) return { ok: false, msg: "精力不足：督促整改需 3 精力" };
      G.energy = clamp(fin(G.energy, 0) - 3, 0, 100);
      one.urged = true;
      one.actual = clamp(fin(one.actual, 0) + 6, 0, 99);
      one.rate = one.att === "conceal" ? Math.min(98, one.actual + 26) : one.actual;
      one.demand = (one.demand || "") + " 已收到上级督促整改批示，要求加快销号。";
      try { if (typeof root.pushLog === "function") root.pushLog("督促整改：" + one.title, "warn"); } catch (eU) { }
      return { ok: true, msg: "已对" + one.region + "作出督促整改批示（耗 3 精力），实际整改率提升至 " + one.actual + "%" };
    }
    return { ok: false, msg: "未知操作" };
  }

  /* 玩家执行「作政府工作报告」类行动时：生成真实报告、发稿、落目标 */
  function onAction(G, a, v) {
    if (!G || !a) return null;
    var key = a.key || "";
    if (key !== "ta_npc_report" && key !== "ta_prov_report" && key !== "te_gov_report") return null;
    var pp = playerPlace(G);
    var level = "county", prov = "", city = "", county = "";
    if (key === "te_gov_report") level = "nation";
    else if (key === "ta_prov_report") { level = "prov"; prov = pp.prov || ""; }
    else {
      if (pp.level === "city") { level = "city"; prov = pp.prov || ""; city = pp.city || ""; }
      else if (pp.level === "prov") { level = "prov"; prov = pp.prov || ""; }
      else if (pp.level === "county") { level = "county"; prov = pp.prov || ""; city = pp.city || ""; county = pp.county || ""; }
      else { level = "county"; prov = pp.prov || ""; city = pp.city || ""; county = pp.county || ""; }
    }
    var S = ensure(G); if (!S) return null;
    var rep = buildReport(G, level, prov, city, county, { ay: curAbsY(G), src: "player" });
    if (!rep) return null;
    if (!rep.src) rep.src = "player";
    if (!rep.newsId) {
      try { publishReportNews(G, rep, { year: fin(G.year, 1), ay: curAbsY(G), month: fin(G.month, 1) }); } catch (eN) { }
    }
    S.lastRepId = rep.id;
    return rep;
  }
  function attachRecord(G, rec, a) {
    if (!G || !rec || !a) return;
    var S = ensure(G);
    if (S && S.lastRepId && (a.key === "ta_npc_report" || a.key === "ta_prov_report" || a.key === "te_gov_report")) {
      rec.govRepId = S.lastRepId;
      var rep = findReportById(G, S.lastRepId);
      rec.govRepTitle = rep ? rep.title : "政府工作报告";
      rec.target = (rec.target || "") + "本次报告《" + rec.govRepTitle + "》所列量化目标已分解到责任部门，纳入政府运转目标台账跟踪。";
      rec.check = (rec.check || "") + "下一年度报告与年中督查将逐项对照目标评价。";
      S.lastRepId = "";
    }
  }
  function findReportById(G, id) {
    var S = ensure(G); if (!S || !id) return null;
    var all = (S.natRep || []).concat(S.reports || []);
    for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) return all[i];
    return null;
  }

  /* ============================================================
     六、单位年度工作总结（升级 sumDocFor 的真实数据源，修 D-04）
     ============================================================ */
  function unitSummary(G, opts) {
    if (!G) return null;
    var ay = curAbsY(G);
    var rank = (typeof G.rank === "number") ? G.rank : 3;
    var info = (typeof root.sumUnitInfo === "function") ? root.sumUnitInfo(rank) : { unit: "本单位", short: "本单位", office: "办公室", scope: "", noPre: "办" };
    if (!info) return null;
    var tl = (G.admin && G.admin.tally) ? G.admin.tally : { opened: 0, closed: 0, real: 0, half: 0, empty: 0, overdue: 0, tasks: 0 };
    var liveN = ((G.admin && G.admin.issues) || []).filter(function (it) { return it && it.stage !== "closed"; }).length;
    var idx = (typeof root.dutyIndexRows === "function") ? root.dutyIndexRows() : [];
    var merits = (typeof root.dutyMerits === "function") ? root.dutyMerits() : [];
    var honors = (typeof root.sumHonorsOf === "function") ? root.sumHonorsOf(ay) : [];
    var pp = playerPlace(G);
    var lvl = pp.level === "national" ? "nation" : (pp.level === "prov" ? "prov" : (pp.level === "city" ? "city" : "county"));
    var d = null;
    try {
      d = dataOf(G, lvl, lvl === "nation" ? "" : (pp.prov || ""), (lvl === "city" || lvl === "county") ? (pp.city || "") : "", lvl === "county" ? (pp.county || "") : "");
    } catch (eD) { d = null; }
    var head = d ? (fin(d.gy, 0) >= 5.5 ? "经济运行总体向好，主要指标好于预期"
      : fin(d.gy, 0) >= 2 ? "经济运行保持在合理区间，但增长动能仍需巩固"
      : fin(d.gy, 0) >= 0 ? "经济增速回落至 " + r1(d.gy) + "%，稳增长压力上升"
      : "经济出现负增长（" + r1(d.gy) + "%），保运行、保就业任务繁重") : "各项工作平稳有序推进";
    var opening = "一年来，在上级党委、政府的领导下，" + info.unit + "坚持稳中求进工作总基调，统筹推进稳增长、促改革、惠民生、防风险各项工作，" + (info.scope || "") + head + "。现将全年工作总结如下。";
    var dataLines = [];
    if (d) {
      dataLines.push("经济发展：地区生产总值 " + fmtYi(d.gdp) + "，同比增长 " + r1(d.gy) + "%；年末常住人口约 " + r1(d.pop) + " 万人，经济发展动能评价 " + r1(fin(d.dm && d.dm[0], 60)) + " 分。");
      dataLines.push("财政运行：财政收入 " + fmtYi(d.rv) + "、支出 " + fmtYi(d.ex) + "，" + (fin(d.df, 0) > 0 ? ("收支缺口 " + fmtYi(d.df)) : ("收支结余 " + fmtYi(-fin(d.df, 0)))) + "，政府债务率约 " + r1(d.dr) + "%。");
      dataLines.push("就业民生：城镇调查失业率约 " + r1(d.un) + "%，居民人均可支配收入约 " + r2(d.inc) + " 万元，民生保障评价 " + r1(fin(d.dm && d.dm[2], 60)) + " 分。");
      dataLines.push("企业发展：年末重点监测企业约 " + Math.round(fin(d.en, 0)) + " 家，全年新设市场主体 " + r1(d.fd) + " 万户、注销 " + r1(d.cl) + " 万户。");
      if ((d.pb && d.pb.length) || (d.pd && d.pd.length)) {
        dataLines.push("基础设施与项目：" + (d.pb && d.pb.length ? "在建 " + d.pb.join("、") : "") + (d.pd && d.pd.length ? "；建成投用 " + d.pd.join("、") : "") + "。");
      }
      if (d.pn && d.pn.length) dataLines.push("重点政策：" + d.pn.join("、") + "按计划推进，分省执行差异纳入月度跟踪。");
    }
    if (fin(tl.opened, 0) > 0 || fin(tl.closed, 0) > 0) {
      dataLines.push("全年批办台账累计登记 " + fin(tl.opened, 0) + " 件，办结 " + fin(tl.closed, 0) + " 件，其中办实 " + fin(tl.real, 0) + " 件、半办成 " + fin(tl.half, 0) + " 件、空转 " + fin(tl.empty, 0) + " 件，逾期 " + fin(tl.overdue, 0) + " 件次。");
      if (fin(tl.closed, 0) > 0) dataLines.push("已办结批办件中，办实率 " + Math.round(fin(tl.real, 0) / fin(tl.closed, 0) * 100) + "%。");
    }
    merits.forEach(function (s) { dataLines.push("建成投用：" + s); });
    honors.forEach(function (s) { dataLines.push("获得肯定：" + s); });
    if (!dataLines.length) dataLines.push("全年以日常审批、协调和督办事务为主，各项工作有序推进。");
    var gaps = [];
    if (d) gaps = gaps.concat(problemsOf(d));
    try { if (typeof root.sumGapsOf === "function") gaps = gaps.concat(root.sumGapsOf(tl) || []); } catch (eG) { }
    gaps = gaps.filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 4);
    if (!gaps.length) gaps.push("工作中仍存在统筹协调不够、基层落实温差等问题，需在下一步认真解决。");
    var nextSteps = [];
    if (d) {
      var gs = goalDefs(G, d, lvl);
      nextSteps = gs.map(function (g) { return g.text + "（责任部门：" + g.deptName + "）"; });
    }
    try { if (typeof root.sumNextOf === "function") nextSteps = nextSteps.concat(root.sumNextOf(tl, liveN) || []); } catch (eN2) { }
    nextSteps = nextSteps.filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 5);
    return {
      id: "sm" + ay, ay: ay, date: ay + "年12月",
      org: info.unit, short: info.short, office: info.office, scope: info.scope,
      no: info.noPre + "〔" + ay + "〕第 1 号",
      title: info.unit + ay + "年度工作总结",
      signer: (G.pcName || ""),
      opening: opening, index: idx, dataLines: dataLines,
      gaps: gaps, nextSteps: nextSteps,
      sign: { org: info.unit, date: ay + "年12月", stamp: info.short }
    };
  }

  /* ============================================================
     七、界面
     ============================================================ */
  function injectCss() {
    if (root.document && root.document.getElementById("gv-css")) return;
    if (!root.document) return;
    var st = root.document.createElement("style"); st.id = "gv-css";
    st.textContent = [
      ".gv-wrap{max-width:1240px;margin:0 auto}",
      ".gv-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}",
      ".gv-tab{min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);font-size:13px;cursor:pointer}",
      ".gv-tab.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".gv-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:14px 16px;margin-bottom:14px}",
      ".gv-panel h3{margin:0 0 10px;font-size:15px;color:var(--ink)}",
      ".gv-row{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px 14px;margin-bottom:10px}",
      ".gv-row .t{font-size:14px;font-weight:600;color:var(--ink)}",
      ".gv-meta{font-size:12px;color:var(--ink-3);line-height:1.65}",
      ".gv-badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper-3);color:var(--ink-2);margin-right:5px}",
      ".gv-badge.seal{color:var(--seal);border-color:var(--seal-soft);background:var(--seal-soft)}",
      ".gv-badge.pine{color:var(--pine);border-color:var(--pine-soft);background:var(--pine-soft)}",
      ".gv-badge.gold{color:var(--gold);border-color:var(--gold-soft);background:var(--gold-soft)}",
      ".gv-btn{min-height:44px;padding:0 15px;border-radius:var(--r);border:1px solid var(--navy);background:var(--navy);color:var(--paper);font-size:13px;cursor:pointer}",
      ".gv-btn.ghost{background:var(--paper-2);color:var(--ink-2);border-color:var(--line-2)}",
      ".gv-btn.seal{background:var(--seal);border-color:var(--seal);color:var(--paper)}",
      ".gv-btnrow{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center}",
      ".gv-in{flex:1;min-width:180px;min-height:44px;padding:8px 11px;border:1px solid var(--line-2);border-radius:8px;background:var(--paper);color:var(--ink);font-size:13px;box-sizing:border-box}",
      ".gv-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".gv-kpi{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:10px 12px}",
      ".gv-kpi span{display:block;font-size:11px;color:var(--ink-3)}",
      ".gv-kpi b{display:block;font-size:16px;margin-top:4px;color:var(--ink)}",
      ".gv-doc{background:var(--paper);border:1px solid var(--line);border-radius:var(--r);padding:24px 28px;max-width:960px;margin:0 auto}",
      ".gv-doc h1{font-size:20px;line-height:1.5;margin:0 0 8px;text-align:center;color:var(--ink)}",
      ".gv-doc .dh{text-align:center;font-size:12px;color:var(--ink-3);border-bottom:2px solid var(--seal);padding-bottom:12px;margin-bottom:16px}",
      ".gv-doc h3{font-size:15px;margin:18px 0 8px;color:var(--ink)}",
      ".gv-doc p{font-size:14px;line-height:1.95;margin:0 0 10px;color:var(--ink)}",
      ".gv-goal{display:flex;justify-content:space-between;gap:10px;border-top:1px dashed var(--line);padding:7px 0;font-size:12.5px;color:var(--ink-2);flex-wrap:wrap}",
      ".gv-list{margin:6px 0 0;padding-left:18px;font-size:12.5px;color:var(--ink-2);line-height:1.75}",
      ".gv-ok{color:var(--pine)}",
      ".gv-bad{color:var(--seal)}",
      "@media (max-width:980px){.gv-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media (max-width:760px){.gv-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.gv-doc{padding:16px 14px}.gv-doc h1{font-size:17px}.gv-tab{flex:1 1 auto}}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(st);
    try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
  }
  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var S = ensure(G);
    if (opts && opts.tab) S.ui.tab = opts.tab;
    if (opts && opts.repId) { S.ui.repId = opts.repId; S.ui.tab = "report"; }
    else S.ui.repId = "";
    if (opts && opts.lvl) S.ui.lvl = opts.lvl;
    if (typeof root.openScreen === "function") root.openScreen("gov");
    else { G.screen = "gov"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function openReport(id) {
    var G = G_(); if (!G) return false;
    var S = ensure(G);
    S.ui.repId = id; S.ui.tab = "report";
    if (G.screen === "gov") { if (typeof root.render === "function") root.render(); }
    else if (typeof root.openScreen === "function") root.openScreen("gov");
    else { G.screen = "gov"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function canBack() {
    var G = G_(); if (!G) return false;
    var S = ensure(G);
    return !!(S.ui && S.ui.repId);
  }
  function back() {
    var G = G_(); if (!G) return false;
    var S = ensure(G);
    if (S.ui.repId) { S.ui.repId = ""; if (typeof root.render === "function") root.render(); return true; }
    return false;
  }
  function onPop() {
    var G = G_(); if (!G) return false;
    if (G.screen === "gov" && canBack()) return back();
    return false;
  }
  function uiTab(t) { var G = G_(); if (!G) return; var S = ensure(G); S.ui.tab = t; S.ui.repId = ""; if (typeof root.render === "function") root.render(); }
  function uiLvl(l) { var G = G_(); if (!G) return; var S = ensure(G); S.ui.lvl = l; if (typeof root.render === "function") root.render(); }
  function uiCloseReport() { var G = G_(); if (!G) return; var S = ensure(G); S.ui.repId = ""; if (typeof root.render === "function") root.render(); }
  function uiOpenReport(id) { return openReport(id); }
  function uiSubmitTopic() {
    var G = G_(); if (!G) return;
    var el = root.document && root.document.getElementById("gv-topic");
    var txt = el ? String(el.value || "").replace(/^\s+|\s+$/g, "") : "";
    var r = act(G, "submitTopic", { text: txt });
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (eS) { } if (typeof root.render === "function") root.render(); }
  }
  function uiAttend(id) {
    var G = G_(); if (!G) return;
    var r = act(G, "attend", { id: id });
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (eS) { } if (typeof root.render === "function") root.render(); }
  }
  function uiInspect(kind) {
    var G = G_(); if (!G) return;
    var r = act(G, "inspect", { kind: kind });
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (eS) { } if (typeof root.render === "function") root.render(); }
  }
  function uiUrge(id) {
    var G = G_(); if (!G) return;
    var r = act(G, "urge", { id: id });
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (eS) { } if (typeof root.render === "function") root.render(); }
  }
  function ymText(ym) {
    ym = fin(ym, 0); if (!ym) return "";
    var y = Math.floor((ym - 1) / 12), m = ym - y * 12;
    var ay = y;
    try { if (y >= 1 && typeof root.absYearOf === "function") ay = root.absYearOf(y); } catch (e) { }
    return ay + "年" + m + "月";
  }
  function yrAbs(yy) {
    try { if (yy >= 1 && typeof root.absYearOf === "function") return root.absYearOf(yy); } catch (e) { }
    return yy;
  }
  function badge(text, cls) { return '<span class="gv-badge' + (cls ? " " + cls : "") + '">' + esc(text) + "</span>"; }
  function meetBelongsToPlayer(G, rec, pp) {
    if (!rec) return false;
    if (rec.level === "nation") return pp.level === "national";
    if (rec.level === "prov") return rec.prov === pp.prov && (pp.level === "prov" || pp.level === "city" || pp.level === "county");
    if (rec.level === "city") return rec.prov === pp.prov && rec.city === pp.city;
    return rec.prov === pp.prov && rec.city === pp.city && rec.county === pp.county;
  }
  function meetTabHtml(G, S, pp) {
    var h = "";
    h += '<div class="gv-panel"><h3>NPC 自治政府会议 · 提交议题</h3>'
      + '<div class="gv-meta">各级政府按职责定期召开常务会议、经济工作会议、专题工作会议、年度总结会议、项目协调会议、应急工作会议、人事会议；每场会议都有议题、参加人员、讨论结果与后续任务。你现任' + esc(pp.title || "干部") + '，可向本级政府会议提交议题（每月 1 次，耗 2 精力），也可列席本级会议。</div>'
      + '<div class="gv-btnrow"><input class="gv-in" id="gv-topic" maxlength="60" placeholder="输入议题，如：研究本县农村饮水安全工程后续管护"><button class="gv-btn" onclick="HX.gov.uiSubmitTopic()">提交议题</button></div>';
    if (S.pending && S.pending.length) {
      h += '<div class="gv-meta" style="margin-top:8px">待上会议题：';
      S.pending.slice(-3).forEach(function (pd) {
        if (pd) h += "「" + esc(pd.text) + "」(" + esc(pd.status || "") + ") ";
      });
      h += "</div>";
    }
    h += "</div>";
    var list = S.meet.slice().reverse();
    var mine = [], other = [];
    list.forEach(function (rec) {
      if (!rec) return;
      if (meetBelongsToPlayer(G, rec, pp)) mine.push(rec); else other.push(rec);
    });
    function card(rec) {
      var t = '<div class="gv-row">';
      t += '<div><span class="t">' + esc(rec.title) + "</span> " + badge(rec.typeName || "", "seal") + badge(rec.ay + "年" + rec.m + "月", "") + badge(LEVEL_N[rec.level] || "", "") + (rec.attended ? badge("已列席", "pine") : "") + "</div>";
      t += '<div class="gv-meta">主持人：' + esc(rec.host && rec.host.name ? (rec.host.title + " " + rec.host.name) : (rec.host && rec.host.title || "主要负责同志")) + "　|　参加人员：" + esc((rec.att || []).join("、")) + "</div>";
      t += '<div class="gv-meta">议题：' + esc((rec.ag || []).join("；")) + "</div>";
      t += '<div class="gv-meta" style="color:var(--ink-2)">讨论结果：' + esc(rec.res || "") + "</div>";
      if (rec.tasks && rec.tasks.length) {
        t += '<ul class="gv-list">' + rec.tasks.map(function (tk) {
          var cls = tk.status === "已办结" ? "gv-ok" : (tk.status === "延期" ? "gv-bad" : "");
          return "<li>" + esc(tk.t) + "（" + esc(tk.deptName || "") + "，期限 " + esc(ymText(tk.due)) + "）<span class=\"" + cls + "\">" + esc(tk.status || "") + "</span></li>";
        }).join("") + "</ul>";
      }
      t += '<div class="gv-btnrow">';
      if (meetBelongsToPlayer(G, rec, pp) && !rec.attended) t += '<button class="gv-btn ghost" onclick="HX.gov.uiAttend(\'' + esc(rec.id) + '\')">列席会议（耗 1 精力）</button>';
      if (rec.newsId) t += '<button class="gv-btn ghost" onclick="HX.news.openArticle(\'' + esc(rec.newsId) + '\')">查看报道</button>';
      t += "</div></div>";
      return t;
    }
    if (mine.length) {
      h += '<div class="gv-panel"><h3>本级与辖区会议（' + mine.length + "）</h3>" + mine.slice(0, 8).map(card).join("") + "</div>";
    }
    h += '<div class="gv-panel"><h3>其他地区与上级会议（' + other.length + "）</h3>" + (other.length ? other.slice(0, 16).map(card).join("") : '<div class="gv-meta">暂无会议记录。会议将在每月月初自动召开并记入本页。</div>') + "</div>";
    return h;
  }
  function reportRowHtml(G, rep) {
    var d = rep.d || {};
    var gtxt = (rep.g || []).slice(0, 2).map(function (g) { return g.text; }).join("；");
    var h = '<div class="gv-row"><div><span class="t">' + esc(rep.title) + "</span> " + badge(LEVEL_N[rep.level] || "", "seal") + badge(rep.ay + "年", "") + "</div>";
    h += '<div class="gv-meta">地区生产总值 ' + esc(fmtYi(d.gdp)) + "（同比 " + esc(r1(d.gy)) + "%）· 财政收入 " + esc(fmtYi(d.rv)) + " · 债务率 " + esc(r1(d.dr)) + "% · 失业率 " + esc(r1(d.un)) + "%</div>";
    h += '<div class="gv-meta">预期目标：' + esc(gtxt || "—") + "</div>";
    h += '<div class="gv-btnrow"><button class="gv-btn" onclick="HX.gov.uiOpenReport(\'' + esc(rep.id) + '\')">阅读报告全文</button>';
    if (rep.newsId) h += '<button class="gv-btn ghost" onclick="HX.news.openArticle(\'' + esc(rep.newsId) + '\')">查看报道</button>';
    h += "</div></div>";
    return h;
  }
  function reportTabHtml(G, S, pp) {
    var lvl = S.ui.lvl || "nation";
    var levels = [["nation", "国家"], ["prov", "省级"], ["city", "市级"], ["county", "县级"]];
    var h = '<div class="gv-panel"><h3>四级年度工作报告</h3><div class="gv-meta">国家、省、市、县每年发布年度工作报告，包含上年度主要工作、经济发展、财政运行、就业和民生、基础设施、企业发展、存在的问题、下一年度工作目标 8 个部分；数据取自年度账本与统计快报，量化目标已分解到部门并纳入跟踪评价。</div>'
      + '<div class="gv-btnrow">' + levels.map(function (l) { return '<button class="gv-tab' + (lvl === l[0] ? " on" : "") + '" onclick="HX.gov.setLvl(\'' + l[0] + '\')">' + l[1] + "</button>"; }).join("") + "</div></div>";
    var arr = [];
    if (lvl === "nation") arr = (S.natRep || []).slice().reverse().slice(0, 12);
    else {
      var latest = {};
      (S.reports || []).slice().reverse().forEach(function (r) {
        if (!r || r.level !== lvl) return;
        var k = r.prov + "|" + r.city + "|" + r.county;
        if (!latest[k]) latest[k] = r;
      });
      arr = Object.keys(latest).map(function (k) { return latest[k]; });
    }
    h += '<div class="gv-panel"><h3>' + (LEVEL_N[lvl] || "") + "年度报告（" + arr.length + " 份）</h3>" + (arr.length ? arr.slice(0, 20).map(function (rep) { return reportRowHtml(G, rep); }).join("") : '<div class="gv-meta">暂无该层级报告。报告每年年初自动发布，你也可在年度政治日历中「作政府工作报告」时直接生成。</div>') + "</div>";
    return h;
  }
  function reportDocHtml(G, S, id) {
    var rep = findReportById(G, id);
    if (!rep) return '<div class="gv-panel"><div class="gv-meta">未找到这份报告。</div><div class="gv-btnrow"><button class="gv-btn ghost" onclick="HX.gov.closeReport()">返回列表</button></div></div>';
    var secs = sections(G, rep);
    var goals = goalsOfReport(G, rep);
    var d = rep.d || {};
    var h = '<div class="gv-doc">';
    h += '<div class="dh">' + esc(orgLabel(rep.level, rep.prov, rep.city, rep.county)) + " · 年度工作报告</div>";
    h += "<h1>" + esc(rep.title) + "</h1>";
    h += '<div class="dh" style="border-bottom:1px solid var(--line)">报告时间：' + esc(rep.ay) + "年" + (rep.level === "nation" ? "3" : "1") + "月　|　数据口径：年度账本与统计快报　|　地区生产总值 " + esc(fmtYi(d.gdp)) + "（同比 " + esc(r1(d.gy)) + "%）</div>";
    secs.forEach(function (s) {
      h += "<h3>" + esc(s.h) + "</h3>";
      s.ps.forEach(function (p) { h += "<p>" + esc(p) + "</p>"; });
    });
    h += '<h3>目标分解与跟踪</h3>';
    goals.forEach(function (g) {
      var st = g.status || "跟踪中";
      var cls = /达成/.test(st) ? "gv-ok" : (/未达成/.test(st) ? "gv-bad" : "");
      h += '<div class="gv-goal"><span>' + esc(g.text || "") + "（" + esc(g.deptName || g.dept || "") + "）</span><span class=\"" + cls + "\">" + esc(st) + (g.cur !== null && g.cur !== undefined ? "　实际 " + esc(g.cur) + esc(g.unit || "") : "") + "</span></div>";
    });
    h += '<div class="gv-btnrow" style="justify-content:center;margin-top:18px"><button class="gv-btn ghost" onclick="HX.gov.closeReport()">← 返回报告列表</button>';
    if (rep.newsId) h += '<button class="gv-btn" onclick="HX.news.openArticle(\'' + esc(rep.newsId) + '\')">查看相关报道</button>';
    h += "</div></div>";
    return h;
  }
  function inspTabHtml(G, S, pp) {
    var h = '<div class="gv-panel"><h3>政府工作督查</h3><div class="gv-meta">上级对下级检查项目、财政资金、民生工程和政策落实情况。发现问题后提出整改要求；被督查对象可能认真整改，也可能推诿、隐瞒或敷衍，整改完成率由关联政策执行率、财政质量、台账回告、批办办结率与对象态度共同决定。三套督办（批办件 / 会议台账 / 新闻督办）以关联编号互认。</div>'
      + '<div class="gv-btnrow"><button class="gv-btn seal" onclick="HX.gov.uiInspect(\'project\')">派出督查组 · 项目</button><button class="gv-btn ghost" onclick="HX.gov.uiInspect(\'fund\')">财政资金</button><button class="gv-btn ghost" onclick="HX.gov.uiInspect(\'livelihood\')">民生工程</button><button class="gv-btn ghost" onclick="HX.gov.uiInspect(\'policy\')">政策落实</button></div>'
      + '<div class="gv-meta" style="margin-top:6px">派出督查组需副科级及以上、耗 5 精力，三个月内限一次；对象由你的辖区自动选定。</div></div>';
    var list = (S.insp || []).slice().reverse();
    var live = list.filter(function (x) { return x && x.status === "rect"; });
    var done = list.filter(function (x) { return x && x.status !== "rect"; });
    function card(x) {
      var t = '<div class="gv-row">';
      t += '<div><span class="t">' + esc(x.title || "") + "</span> " + badge(ATT_N[x.att] || "", /serious/.test(x.att) ? "pine" : (x.att === "perfunctory" ? "" : "seal")) + badge(x.status === "rect" ? "整改中" : "已办结", x.status === "rect" ? "gold" : "pine") + (x.mine ? badge("本辖区", "") : "") + "</div>";
      t += '<div class="gv-meta">' + esc(x.ay + "年" + x.m + "月") + "　|　领域：" + esc(x.kindName || "") + "　|　上报整改率 " + esc(fin(x.rate, 0)) + "%　|　实际核查 " + esc(fin(x.actual, 0)) + "%" + (x.polName ? "　|　关联政策：《" + esc(x.polName) + "》" : "") + "</div>";
      if (x.watchId) t += '<div class="gv-meta">关联督办：新闻督办台账 ' + esc(x.watchId) + (x.adminNo ? " · 批办件第 " + esc(x.adminNo) + " 号" : "") + (x.ledgerId ? " · 会议台账 " + esc(x.ledgerId) : "") + "</div>";
      else if (x.ledgerId || x.adminNo) t += '<div class="gv-meta">关联督办：' + (x.adminNo ? "批办件第 " + esc(x.adminNo) + " 号 " : "") + (x.ledgerId ? "会议台账 " + esc(x.ledgerId) : "") + "</div>";
      if (x.findings && x.findings.length) t += '<ul class="gv-list">' + x.findings.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>";
      t += '<div class="gv-meta">整改要求：' + esc(x.demand || "") + (x.att === "conceal" ? "（复查已发现上报台账与实际不符）" : "") + "</div>";
      t += '<div class="gv-btnrow">';
      if (x.status === "rect" && !x.urged) t += '<button class="gv-btn ghost" onclick="HX.gov.uiUrge(\'' + esc(x.id) + '\')">督促整改（耗 3 精力）</button>';
      if (x.newsId) t += '<button class="gv-btn ghost" onclick="HX.news.openArticle(\'' + esc(x.newsId) + '\')">督查进驻报道</button>';
      if (x.resNewsId) t += '<button class="gv-btn ghost" onclick="HX.news.openArticle(\'' + esc(x.resNewsId) + '\')">督查通报</button>';
      t += "</div></div>";
      return t;
    }
    h += '<div class="gv-panel"><h3>整改中（' + live.length + "）</h3>" + (live.length ? live.slice(0, 10).map(card).join("") : '<div class="gv-meta">当前没有整改中的督查事项。</div>') + "</div>";
    h += '<div class="gv-panel"><h3>已办结（' + done.length + "）</h3>" + (done.length ? done.slice(0, 10).map(card).join("") : '<div class="gv-meta">暂无已办结的督查事项。</div>') + "</div>";
    return h;
  }
  function goalTabHtml(G, S, pp) {
    var lvl = mapLevel(pp.level);
    var rep = lvl === "nation" ? (S.natRep || [])[S.natRep.length - 1] : latestReport(G, lvl, pp.prov || "", (lvl === "city" || lvl === "county") ? (pp.city || "") : "", lvl === "county" ? (pp.county || "") : "");
    var h = '<div class="gv-panel"><h3>本级年度目标台账</h3><div class="gv-meta">报告中的量化目标逐项落账，明确责任部门，下一年度报告与年中督查对照评价。</div></div>';
    if (rep) {
      var goals = goalsOfReport(G, rep);
      var gCnt = { ok: 0, basic: 0, no: 0, track: 0 };
      goals.forEach(function (g) { var st0 = g.status || "跟踪中"; if (/基本/.test(st0)) gCnt.basic++; else if (/达成/.test(st0)) gCnt.ok++; else if (/未达成/.test(st0)) gCnt.no++; else gCnt.track++; });
      h += '<div class="gv-panel"><h3>' + esc(rep.title) + " · " + goals.length + " 项目标</h3>";
      if (HX.viz) h += HX.viz.stats([{ n: "已达成", v: gCnt.ok + " 项" }, { n: "基本达成", v: gCnt.basic + " 项" }, { n: "未达成", v: gCnt.no + " 项" }, { n: "跟踪中", v: gCnt.track + " 项" }])
        + HX.viz.bars([{ n: "已达成", v: gCnt.ok, t: gCnt.ok + " 项", c: "#2f7a4f" }, { n: "基本达成", v: gCnt.basic, t: gCnt.basic + " 项", c: "#b8912f" }, { n: "未达成", v: gCnt.no, t: gCnt.no + " 项", c: "#9a2b2b" }, { n: "跟踪中", v: gCnt.track, t: gCnt.track + " 项", c: "#3f6ea8" }], { unit: " 项" });
      goals.forEach(function (g) {
        var st = g.status || "跟踪中";
        var cls = /达成/.test(st) ? "gv-ok" : (/未达成/.test(st) ? "gv-bad" : "");
        h += '<div class="gv-goal"><span>' + esc(g.text || "") + "（" + esc(g.deptName || "") + "）</span><span class=\"" + cls + "\">" + esc(st) + (g.cur !== null && g.cur !== undefined ? "　实际 " + esc(g.cur) + esc(g.unit || "") : "") + "</span></div>";
      });
      h += "</div>";
    } else h += '<div class="gv-panel"><div class="gv-meta">本级暂无可对照的年度报告。</div></div>';
    var nat = (S.natRep || [])[S.natRep.length - 1];
    if (nat) {
      h += '<div class="gv-panel"><h3>全国最新目标（' + esc(nat.title) + "）</h3>";
      goalsOfReport(G, nat).forEach(function (g) {
        var st = g.status || "跟踪中";
        var cls = /达成/.test(st) ? "gv-ok" : (/未达成/.test(st) ? "gv-bad" : "");
        h += '<div class="gv-goal"><span>' + esc(g.text || "") + "（" + esc(g.deptName || "") + "）</span><span class=\"" + cls + "\">" + esc(st) + (g.cur !== null && g.cur !== undefined ? "　实际 " + esc(g.cur) + esc(g.unit || "") : "") + "</span></div>";
      });
      h += "</div>";
    }
    return h;
  }
  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var S = ensure(G);
    var pp = playerPlace(G);
    var tabs = [["meet", "政府会议"], ["report", "年度报告"], ["insp", "督查整改"], ["goal", "目标台账"]];
    var liveInsp = (S.insp || []).filter(function (x) { return x && x.status === "rect"; }).length;
    var activeGoals = (S.goals || []).filter(function (g) { return g && !g.done; }).length;
    var body = "";
    if (S.ui.repId) body = reportDocHtml(G, S, S.ui.repId);
    else {
      var bar = '<div class="gv-tabs">' + tabs.map(function (t) { return '<button class="gv-tab' + (S.ui.tab === t[0] ? " on" : "") + '" onclick="HX.gov.setTab(\'' + t[0] + '\')">' + t[1] + "</button>"; }).join("") + "</div>";
      var content = "";
      if (S.ui.tab === "report") content = reportTabHtml(G, S, pp);
      else if (S.ui.tab === "insp") content = inspTabHtml(G, S, pp);
      else if (S.ui.tab === "goal") content = goalTabHtml(G, S, pp);
      else content = meetTabHtml(G, S, pp);
      body = bar + content;
    }
    var sub = "NPC 会议 " + (S.meet || []).length + " 场记录 · 年度报告 " + ((S.natRep || []).length + (S.reports || []).length) + " 份 · 督查 " + liveInsp + " 项整改中 · 目标 " + activeGoals + " 项跟踪中";
    var right = '<button class="icon-btn" onclick="closeScreen()">返回</button>';
    var top = (typeof root.screenTop === "function") ? root.screenTop("政府运转", sub, right) : "";
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="gv-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     八、自检
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var S = ensure(G);
      if (!S) return ["HX.gov 没挂上"];
      if ((S.meet || []).length > 110) flags.push("会议记录超上限");
      (S.meet || []).forEach(function (m) {
        if (!m) return;
        if (!m.ag || !m.ag.length) flags.push("会议缺议题：" + m.id);
        if (!m.att || !m.att.length) flags.push("会议缺参加人员：" + m.id);
        if (!m.res) flags.push("会议缺讨论结果：" + m.id);
        if (!m.tasks || !m.tasks.length) flags.push("会议缺后续任务：" + m.id);
        if (m.type && !MEET_TYPES[m.type]) flags.push("未知会议类型：" + m.type);
      });
      (S.reports || []).concat(S.natRep || []).forEach(function (rep) {
        if (!rep || !rep.d) { flags.push("报告缺数据：" + (rep && rep.id)); return; }
        if (!rep.g || !rep.g.length) flags.push("报告缺目标：" + rep.id);
        (rep.g || []).forEach(function (g) {
          if (!g.dept || !g.deptName) flags.push("目标缺责任部门：" + rep.id);
          if (!isFinite(g.target)) flags.push("目标非数值：" + rep.id);
        });
        if (typeof rep.d.gdp !== "number" || isNaN(rep.d.gdp)) flags.push("报告 GDP 异常：" + rep.id);
        if (rep.level === "nation" && (!rep.d || rep.d.name !== "全国")) flags.push("国家报告地区名异常");
      });
      (S.goals || []).forEach(function (g) {
        if (!g || !g.repId) flags.push("目标缺来源报告");
        else if (!isFinite(g.target)) flags.push("目标数值异常");
      });
      (S.insp || []).forEach(function (x) {
        if (!x) return;
        if (!KIND_N[x.kind]) flags.push("督查类型异常：" + x.id);
        if (!ATT_N[x.att]) flags.push("督查态度异常：" + x.id);
        if (fin(x.actual, -1) < 0 || fin(x.rate, -1) < 0) flags.push("督查整改率异常：" + x.id);
        if (x.rate < x.actual && x.att !== "conceal" && x.att !== "shirk") flags.push("督查上报率低于实际：" + x.id);
      });
      if ((S.polLog || []).length > 60) flags.push("政策月报超上限");
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  /* ============================================================
     九、调度（HX.wtime provider）
     ============================================================ */
  function pushTask(out, key, atMs, label, fn) { out.push({ key: key, at: atMs, label: label, fn: fn }); }
  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        pushTask(out, "gov:meet:" + Y + ":" + mm, ms(Y, mm, 5, 9, 0), Y + "年" + mm + "月NPC政府会议", function (G, t, c) { runMonthMeetings(G, c); });
        pushTask(out, "gov:pol:" + Y + ":" + mm, ms(Y, mm, 6, 9, 30), Y + "年" + mm + "月政策执行", function (G, t, c) { policyMonth(G, c); });
        pushTask(out, "gov:insp:" + Y + ":" + mm, ms(Y, mm, 9, 9, 0), Y + "年" + mm + "月政府督查", function (G, t, c) { monthInsp(G, c); });
      })(m);
    }
    pushTask(out, "gov:rep:prov:" + Y, ms(Y, 1, 8, 9, 0), Y + "年省级政府工作报告", function (G, t, c) { yearReports(G, c, "prov"); });
    pushTask(out, "gov:rep:city:" + Y, ms(Y, 2, 6, 9, 0), Y + "年市级政府工作报告", function (G, t, c) { yearReports(G, c, "city"); });
    pushTask(out, "gov:rep:county:" + Y, ms(Y, 2, 8, 9, 0), Y + "年县级政府工作报告", function (G, t, c) { yearReports(G, c, "county"); });
    pushTask(out, "gov:rep:nation:" + Y, ms(Y, 3, 5, 9, 0), Y + "年国家政府工作报告", function (G, t, c) { yearReports(G, c, "nation"); });
  }
  function registerProviders() {
    var wt = root.HX && root.HX.wtime; if (!wt) return false;
    wt.register(function (t0, t1) {
      var out = [];
      var y1 = new Date(t0).getUTCFullYear(), y2 = new Date(t1).getUTCFullYear();
      for (var Y = y1 - 1; Y <= y2 + 1; Y++) buildYearTasks(Y, out);
      return out;
    });
    return true;
  }

  HX.gov = {
    ensure: ensure, open: open, openReport: openReport, setTab: uiTab, setLvl: uiLvl, closeReport: uiCloseReport,
    uiOpenReport: uiOpenReport, uiSubmitTopic: uiSubmitTopic, uiAttend: uiAttend, uiInspect: uiInspect, uiUrge: uiUrge,
    canBack: canBack, back: back, onPop: onPop, screenHtml: screenHtml,
    act: act, onAction: onAction, attachRecord: attachRecord,
    unitSummary: unitSummary, rectifyWatch: rectifyWatch, watchInspect: watchInspect,
    runMonthMeetings: runMonthMeetings, yearReports: yearReports, policyMonth: policyMonth, monthInsp: monthInsp,
    dataOf: dataOf, sections: sections, reportPlain: reportPlain, buildReport: buildReport,
    latestReport: latestReport, findReport: findReport, goalsOfReport: goalsOfReport,
    selfTest: selfTest, MEET_TYPES: MEET_TYPES, ATT_N: ATT_N, KIND_N: KIND_N, POL_EV: POL_EV,
    _provRows: provRows, _injectCss: injectCss
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
