/* ============================================================
   HX.weather —— 天气、自然灾害与应急管理（世界生态升级 阶段六 / 第八部分）
   ------------------------------------------------------------
   · 动态环境：32 省逐月气候（春/夏/秋/冬、气温、降雨、旱情指数、防灾能力），
     全部由真实省域地理（地形/沿海/气候/产业形态）与种子确定性推导，不落第二本天气账。
   · 九类灾害与季节、地理、基础设施、防灾能力相关：
     强降雨 / 高温热浪 / 寒潮 / 洪涝 / 干旱 / 台风 / 暴雪 / 森林火灾 / 地质灾害。
     沿海才有台风，山地丘陵才有地质灾害与森林火灾，北方才有暴雪寒潮，农业省才易旱涝。
     防灾能力 d 由省情（平安/民生/经济）+ 救灾物资储备 + 地形折算，越高则成灾概率与伤亡越低。
   · 应急处理八环节：灾害预警 → 信息报告 → 应急响应 → 人员转移 → 救援 → 灾后恢复 → 责任调查 → 后续评估。
   · 不同级别领导职责不同：乡镇/县（信息报告、先期处置）、市（启动响应、组织转移、现场救援）、
     省（协调全省资源、调拨物资、派出工作组、问责建议）、中央（全国统筹、派出国家工作组、督办）。
   · 信息不对称：基层可能迟报（delay 1~2 月）、漏报（完整性 <1）、误判（初判等级偏低）。
     玩家按职务与辖区在不同阶段才掌握消息，看到的数字是初报口径，核实后才见真实灾情。
   · 真实历史过程：事件只存紧凑事实（相位/数字/动作/结论），八个环节的日期与正文按事实重建，
     归档后仍可逐环节回看；不存长文本，长局存档有界。
   · 联动：重大事件生成 HX.live 灾害直播（复用原应急调度落账：省财政/省情/GDP/受灾户/伤亡/物资），
     并自动进入 HX.gov 应急会议与年度报告、HX.opinion 公共安全事故舆情、HX.news 与历史档案。
   · 调度：挂 HX.wtime 月度任务（北京时间游标），快推不漏、同年不重复；状态存 G.wsim.weather。
   ============================================================ */
(function (root) {
  "use strict";
  if (!root.HX) root.HX = {};
  var HX = root.HX;

  function G_() { return root.G || null; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : +v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function r2(v) { return Math.round(fin(v, 0) * 100) / 100; }
  function r3(v) { return Math.round(fin(v, 0) * 1000) / 1000; }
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
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }

  /* ============================================================
     一、常量：季节 / 灾种 / 八环节
     ============================================================ */
  var SEASON_N = ["春", "夏", "秋", "冬"];
  var SEASON_FULL = ["春季", "夏季", "秋季", "冬季"];
  function seasonOf(m) { m = ((Math.round(fin(m, 1)) - 1) % 12 + 12) % 12 + 1; return m >= 3 && m <= 5 ? 0 : (m >= 6 && m <= 8 ? 1 : (m >= 9 && m <= 11 ? 2 : 3)); }

  /* months: 易发月份；isFlood: 与旧直播伤亡口径兼容；cfk: 非洪涝类伤亡折算；img: 场景图 */
  var KIND = {
    rain: { k: "rain", n: "强降雨", months: [4, 5, 6, 7, 8, 9, 10], isFlood: true, cfk: 1.0, img: "ev-flood", loss: 0.004, agency: "气象部门" },
    heat: { k: "heat", n: "高温热浪", months: [6, 7, 8], isFlood: false, cfk: 3.5, img: "ev-drought-field", loss: 0.003, agency: "气象部门" },
    cold: { k: "cold", n: "寒潮", months: [11, 12, 1, 2], isFlood: false, cfk: 3.0, img: "ev-accident", loss: 0.003, agency: "气象部门" },
    flood: { k: "flood", n: "洪涝", months: [6, 7, 8, 9], isFlood: true, cfk: 1.15, img: "ev-flood", loss: 0.006, agency: "水利与水文部门" },
    drought: { k: "drought", n: "干旱", months: [4, 5, 6, 7, 8, 9], isFlood: false, cfk: 1.5, img: "ev-drought-field", loss: 0.005, agency: "水利与水文部门" },
    typhoon: { k: "typhoon", n: "台风", months: [7, 8, 9, 10], isFlood: true, cfk: 1.05, img: "ev-flood", loss: 0.006, agency: "气象部门" },
    snow: { k: "snow", n: "暴雪", months: [12, 1, 2], isFlood: false, cfk: 3.0, img: "ev-accident", loss: 0.003, agency: "气象部门" },
    fire: { k: "fire", n: "森林火灾", months: [1, 2, 3, 4, 10, 11, 12], isFlood: false, cfk: 4.0, img: "ev-accident", loss: 0.003, agency: "林业与应急管理部门" },
    geo: { k: "geo", n: "地质灾害", months: [4, 5, 6, 7, 8, 9], isFlood: false, cfk: 7.0, img: "ev-accident", loss: 0.004, agency: "自然资源部门" }
  };
  var KIND_ORDER = ["rain", "heat", "cold", "flood", "drought", "typhoon", "snow", "fire", "geo"];
  var PHASES = [
    { k: "warn", n: "灾害预警" },
    { k: "report", n: "信息报告" },
    { k: "resp", n: "应急响应" },
    { k: "move", n: "人员转移" },
    { k: "rescue", n: "救援" },
    { k: "recover", n: "灾后恢复" },
    { k: "probe", n: "责任调查" },
    { k: "eval", n: "后续评估" }
  ];
  var LV_N = { 1: "特别重大（一级）", 2: "重大（二级）", 3: "较大（三级）", 4: "一般（四级）" };
  var LV_SHORT = { 1: "一级", 2: "二级", 3: "三级", 4: "四级" };
  var WARN_COLOR = { 1: "红色", 2: "橙色", 3: "黄色", 4: "蓝色" };
  var RESP_N = { full: "启动一级响应，全力抢险", standard: "按预案分级响应", lite: "保生产为主，核灾后再说", none: "未作专项调度" };
  var IQ_N = { none: "尚未掌握", raw: "基层初报", summary: "已核实口径", public: "公开报道" };
  var TIER_N = { town: "乡镇", county: "县", city: "市", prov: "省", nation: "中央部委", state: "中枢" };

  /* ============================================================
     二、世界读取辅助
     ============================================================ */
  function provRows(G) {
    try { return ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function provNames(G) {
    var a = provRows(G).map(function (x) { return x.name; });
    return a.length ? a : ["中枢省", "东澜省", "江岚省"];
  }
  function provRow(G, name) {
    var rs = provRows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    return null;
  }
  function absOf(G, y) {
    try { if (root.absYearOf) return root.absYearOf(y); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(y, 1) - 1;
  }
  function ymOf(y, m) { return fin(y, 0) * 12 + fin(m, 1); }
  function addMonth(y, m, n) {
    var t = fin(y, 0) * 12 + fin(m, 1) - 1 + fin(n, 0);
    return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 };
  }
  function dateTxt(G, y, m) { return absOf(G, y) + " 年 " + m + " 月"; }
  function playerInfo(G) {
    G = G || G_(); if (!G) return { tier: "", prov: "", city: "", county: "", rank: 0, title: "干部" };
    var rank = fin(G.rank, 0);
    var role = (root.ROLES && root.ROLES[rank]) || {};
    var tier = role.tier || "town";
    var p2 = G.place2 || {};
    var prov = p2.prov || (root.WORLD && root.WORLD.province) || "";
    var city = p2.city || (root.WORLD && root.WORLD.city) || "";
    var county = p2.county || (root.WORLD && root.WORLD.county) || "";
    return { tier: tier, prov: prov, city: city, county: county, rank: rank, title: role.title || "干部", tierN: TIER_N[tier] || "" };
  }
  function npcNameOf(G, id) {
    if (!id) return "";
    try {
      if (typeof root.findNpc === "function") { var n = root.findNpc(id); if (n && n.name) return n.name; }
    } catch (e) { }
    try {
      var ns = (G.world && G.world.npcs) || [];
      for (var i = 0; i < ns.length; i++) if (ns[i] && ns[i].id === id && ns[i].name) return ns[i].name;
    } catch (e2) { }
    return "";
  }

  /* ============================================================
     三、省域地理与气候（读 HX.world 32 省真实地理；缺省按辖区行兜底）
     ============================================================ */
  function geoOf(G, name) {
    try {
      var W = (HX.world && HX.world.get) ? HX.world.get("hx2027") : null;
      if (W && W.provinces) {
        for (var i = 0; i < W.provinces.length; i++) {
          var pv = W.provinces[i];
          if (pv && pv.name === name) {
            return {
              name: name, terrain: pv.terrain || "plain", terrainLabel: pv.terrainLabel || "平原", coastal: !!pv.coastal,
              temp: fin(pv.climate && pv.climate.temp, 15), rain: fin(pv.climate && pv.climate.rain, 700),
              trait: pv.trait || "", traitLabel: pv.traitLabel || "", capName: pv.capName || "", areaKm2: pv.areaKm2 || 0
            };
          }
        }
        var short = String(name || "").replace(/(省|市|自治区)$/, "");
        for (var j = 0; j < W.provinces.length; j++) {
          var p2 = W.provinces[j];
          if (p2 && p2.name && p2.name.indexOf(short) >= 0) {
            return {
              name: name, terrain: p2.terrain || "plain", terrainLabel: p2.terrainLabel || "平原", coastal: !!p2.coastal,
              temp: fin(p2.climate && p2.climate.temp, 15), rain: fin(p2.climate && p2.climate.rain, 700),
              trait: p2.trait || "", traitLabel: p2.traitLabel || "", capName: p2.capName || "", areaKm2: p2.areaKm2 || 0
            };
          }
        }
      }
    } catch (e) { }
    var row = provRow(G, name);
    var coastal = !!(row && row.coastal);
    return { name: name, terrain: coastal ? "coast" : "plain", terrainLabel: coastal ? "沿海平原" : "平原", coastal: coastal, temp: 15, rain: 700, trait: (row && row.trait) || "", traitLabel: "", capName: "", areaKm2: 0 };
  }

  /* 防灾能力 d（0.15~0.92）：省情平安/民生/经济 + 救灾物资储备到位率 + 地形 */
  function defenseOf(G, row, geo) {
    if (!row) return 0.4;
    var dims = row.dims || {};
    var cap = 1, st = 0;
    try { if (HX.live && HX.live.reliefCap) { cap = Math.max(1, HX.live.reliefCap(row)); st = HX.live.reliefStock(row); } } catch (e) { }
    var v = 0.24 + fin(dims.safety, 50) * 0.0034 + fin(dims.livelihood, 50) * 0.0012 + fin(dims.economy, 50) * 0.0008
      + clamp(st / cap, 0, 1) * 0.14 + (geo && geo.coastal ? 0.02 : 0);
    return clamp(r2(v), 0.15, 0.92);
  }

  /* 某灾种在某省当月的风险分（0 表示该月不可能） */
  function kindScore(k, geo, mN, temp, rain, dry, d) {
    var K = KIND[k];
    if (!K || K.months.indexOf(mN) < 0) return 0;
    var terr = geo.terrain || "plain";
    var rf = rain / Math.max(1, geo.rain * 0.8);
    var s = 0;
    if (k === "rain") s = 0.42 + rf * 0.35 + (geo.coastal ? 0.12 : 0) + (terr === "mountain" ? 0.15 : terr === "hill" ? 0.08 : 0);
    else if (k === "heat") s = (temp > 25 ? (temp - 23) / 9 : 0.05) + (terr === "plain" || terr === "coast" ? 0.18 : 0.06) + (geo.coastal ? 0 : 0.1);
    else if (k === "cold") s = (geo.temp < 15 ? (15 - geo.temp) / 11 : 0.12) + (terr === "mountain" ? 0.18 : terr === "hill" ? 0.1 : 0);
    else if (k === "flood") s = rf * 0.55 + (terr === "plain" ? 0.42 : terr === "coast" ? 0.34 : terr === "hill" ? 0.22 : 0.12) + (/agri|logi/.test(geo.trait) ? 0.12 : 0);
    else if (k === "drought") s = dry * 0.9 + (terr === "plain" ? 0.18 : terr === "hill" ? 0.1 : 0) + (/agri|energy/.test(geo.trait) ? 0.12 : 0);
    else if (k === "typhoon") s = geo.coastal ? (0.85 + (/port_trade|tourism|metro|coastal_mfg/.test(geo.trait) ? 0.2 : 0)) : 0;
    else if (k === "snow") s = (geo.temp < 10 ? (10 - geo.temp) / 9 : 0.03) + (terr === "mountain" ? 0.25 : terr === "hill" ? 0.15 : 0.05);
    else if (k === "fire") s = (terr === "mountain" ? 0.75 : terr === "hill" ? 0.5 : terr === "plain" ? 0.12 : 0.08) + (/eco|tourism/.test(geo.trait) ? 0.35 : 0) + dry * 0.35 + (rain < geo.rain * 0.6 ? 0.15 : 0);
    else if (k === "geo") s = (terr === "mountain" ? 0.9 : terr === "hill" ? 0.55 : terr === "plain" ? 0.08 : 0.05) + rf * 0.35 + (rain > geo.rain ? 0.15 : 0);
    if (s <= 0) return 0;
    s = s * (1.25 - 0.65 * d);
    return s > 0 ? r3(s) : 0;
  }

  /* 单省当月天气：气温/降雨/旱情指数/防灾能力/九灾种风险排序（确定性，纯函数） */
  function monthWx(G, name, y, m) {
    var geo = geoOf(G, name);
    var seed = String(fin(G && G.seed, 1));
    var mN = ((Math.round(fin(m, 1)) - 1) % 12 + 12) % 12 + 1;
    var season = seasonOf(mN);
    var amp = clamp(8 + (20 - geo.temp) * 0.55, 6, 16);
    var baseT = geo.temp + amp * Math.cos(2 * Math.PI * (mN - 7) / 12);
    var h = h32(seed + "|wx|" + y + "|" + mN + "|" + name);
    var tAnom = ((h % 1000) / 1000 - 0.5) * 5.0;
    var temp = r1(baseT + tAnom);
    function rainOf(mm, yy) {
      var rf = 0.42 + 0.78 * Math.max(0, Math.cos(2 * Math.PI * (mm - 7) / 12));
      if (geo.coastal && mm >= 7 && mm <= 10) rf += 0.18;
      var hh = h32(seed + "|wxr|" + yy + "|" + mm + "|" + name);
      var an = 0.55 + ((hh % 1000) / 1000) * 1.25;
      return { normal: geo.rain * rf, rain: geo.rain * rf * an };
    }
    var cur = rainOf(mN, y);
    var sumR = 0, sumN = 0;
    for (var i = 0; i < 3; i++) { var mm = mN - i, yy = y; while (mm < 1) { mm += 12; yy--; } var w = rainOf(mm, yy); sumR += w.rain; sumN += w.normal; }
    var dry = clamp(1 - sumR / Math.max(1, sumN * 1.15), 0, 1);
    var row = provRow(G, name);
    var d = defenseOf(G, row, geo);
    var risks = [];
    for (var j = 0; j < KIND_ORDER.length; j++) {
      var k = KIND_ORDER[j];
      var sc = kindScore(k, geo, mN, temp, cur.rain, dry, d);
      if (sc > 0) risks.push({ k: k, n: KIND[k].n, score: sc });
    }
    risks.sort(function (a, b) { return b.score - a.score; });
    return {
      name: name, y: y, m: mN, season: season, seasonN: SEASON_N[season], temp: temp,
      rain: Math.round(cur.rain), normal: Math.round(cur.normal), dry: r2(dry), d: d, geo: geo,
      risks: risks, top: risks[0] || null
    };
  }
  function provWx(G, name, y, m) {
    G = G || G_(); if (!G) return null;
    return monthWx(G, name, fin(y, G.year), fin(m, G.month));
  }
  function wxAll(G, y, m) {
    G = G || G_(); if (!G) return [];
    var names = provNames(G), out = [];
    for (var i = 0; i < names.length; i++) out.push(monthWx(G, names[i], fin(y, G.year), fin(m, G.month)));
    return out;
  }

  /* ============================================================
     四、状态账本 G.wsim.weather（严格有界）
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var W = G.wsim.weather;
    if (!W || typeof W !== "object" || Array.isArray(W)) W = G.wsim.weather = {};
    if (typeof W.v !== "number") W.v = 1;
    if (typeof W.seq !== "number" || !isFinite(W.seq)) W.seq = 0;
    if (typeof W.ym !== "number" || !isFinite(W.ym)) W.ym = 0;
    if (typeof W.y !== "number") W.y = fin(G.year, 0);
    if (typeof W.m !== "number") W.m = fin(G.month, 1);
    if (!Array.isArray(W.inc)) W.inc = [];
    if (!Array.isArray(W.arc)) W.arc = [];
    if (!Array.isArray(W.log)) W.log = [];
    if (!W.stat || typeof W.stat !== "object") W.stat = {};
    var st = W.stat;
    ["n", "dead", "inj", "moved", "respN", "lateN", "misN", "accN", "clearN", "evalN"].forEach(function (k) { if (typeof st[k] !== "number" || !isFinite(st[k])) st[k] = 0; });
    if (!st.byKind || typeof st.byKind !== "object") st.byKind = {};
    if (!W.ui || typeof W.ui !== "object") W.ui = { tab: "wx", prov: "" };
    if (!W.ui.tab) W.ui.tab = "wx";
    return W;
  }
  function logW(W, y, m, txt) {
    if (!W) return;
    W.log.unshift({ y: y, m: m, t: String(txt || "").slice(0, 80) });
    if (W.log.length > 30) W.log.length = 30;
  }
  function incOf(G, id) {
    var W = ensure(G); if (!W) return null;
    for (var i = 0; i < W.inc.length; i++) if (W.inc[i] && W.inc[i].id === id) return W.inc[i];
    for (var j = 0; j < W.arc.length; j++) if (W.arc[j] && W.arc[j].id === id) return W.arc[j];
    return null;
  }
  function findLive(G, id) {
    try {
      var evs = (G.live && G.live.ev) || [];
      for (var i = 0; i < evs.length; i++) if (evs[i] && evs[i].id === id) return evs[i];
    } catch (e) { }
    return null;
  }
  function liveOfWx(G, inc) {
    if (!inc) return null;
    if (inc.liveId) { var ev = findLive(G, inc.liveId); if (ev) return ev; }
    try {
      var evs = (G.live && G.live.ev) || [];
      for (var i = evs.length - 1; i >= 0; i--) if (evs[i] && evs[i].disaster && evs[i].disaster.wxId === inc.id) { inc.liveId = evs[i].id; return evs[i]; }
    } catch (e2) { }
    return null;
  }

  /* ============================================================
     五、八环节文本（按事实重建，不落长文本）
     ============================================================ */
  function lvTxt(lv) { return LV_N[lv] || LV_N[4]; }
  function kindN(k) { return (KIND[k] || KIND.rain).n; }
  function someLeader(G, prov) {
    try {
      var ls = (G.leadership || []).filter(function (l) { return l && l.npc && l.npc.name; });
      if (!ls.length) return null;
      var idx = h32(String(prov || "") + "|ld") % ls.length;
      var l = ls[idx];
      return { name: l.npc.name, post: l.post, dept: l.dept };
    } catch (e) { return null; }
  }
  function phaseText(G, inc, ph) {
    var p = inc.p, k = inc.k, K = KIND[k] || KIND.rain, kn = K.n;
    var lv = inc.lv, rlv = inc.rlv;
    var d = inc.defD === undefined ? 0.5 : inc.defD;
    var mv = fin(inc.mv, 0), tr = fin(inc.tr, 0);
    if (ph === 0) {
      var color = WARN_COLOR[lv] || "黄色";
      var txt = "";
      if (k === "rain") txt = "受强对流云团影响，预计未来 24 小时" + p + "部分地区将出现暴雨到大暴雨，局地伴有雷电和短时强降水。";
      else if (k === "flood") txt = "受上游来水与本地强降雨叠加影响，" + p + "多处河段水位快速上涨，部分站点已超过警戒水位，低洼地段面临进水风险。";
      else if (k === "typhoon") txt = "台风中心正向" + p + "沿海靠近，预计沿海风力可达 12 级，伴有特大暴雨和风暴潮。";
      else if (k === "drought") txt = p + "连续少雨，主要水库蓄水量低于常年同期，部分灌区出现旱情，农业与城乡供水承压。";
      else if (k === "heat") txt = p + "受持续晴热高温控制，最高气温可达 38 摄氏度以上，户外作业与用电负荷面临考验。";
      else if (k === "cold") txt = "强冷空气自北向南影响" + p + "，48 小时内气温将骤降 10 摄氏度以上，并伴有大风。";
      else if (k === "snow") txt = "预计" + p + "将出现暴雪天气，部分地区积雪深度可达 15 厘米以上，道路结冰风险高。";
      else if (k === "fire") txt = p + "持续干燥少雨，森林火险气象等级达到最高级，林区严禁一切野外用火。";
      else if (k === "geo") txt = "连续降雨导致" + p + "山区土壤含水量饱和，地质灾害气象风险等级高，滑坡、泥石流风险上升。";
      return {
        head: K.agency + "发布" + kn + color + "预警",
        text: txt + "应急部门已向重点乡镇发出通知，要求提前转移危险区域群众；" + p + "当前防灾能力指数 " + Math.round(d * 100) + "%，" + (d >= 0.55 ? "预警叫应与隐患排查基础较好。" : "基层预警叫应和转移条件偏弱，需重点盯守。"),
        ticker: p + "发布" + kn + color + "预警"
      };
    }
    if (ph === 1) {
      var pc = Math.round(fin(inc.rep && inc.rep.c, 1) * 100);
      var dl = fin(inc.rep && inc.rep.d, 0);
      var mis = !!(inc.rep && inc.rep.mis) && !inc.acts.verify && !inc.acts.honest;
      return {
        head: mis ? "基层初报：情况尚不完整，初判" + LV_SHORT[rlv] + "级" : "基层信息报告：受灾人口约 " + r1(mv * fin(inc.rep && inc.rep.c, 1)) + " 万人",
        text: (dl > 0 ? "该灾情在发生后 " + dl + " 个月才收到正式书面报告，存在迟报情形；" : "") + "基层首报口径：受灾人口约 " + r1(mv * fin(inc.rep && inc.rep.c, 1)) + " 万人，数据完整度约 " + pc + "%" + (mis ? "；初判灾情等级偏低，与实际情况可能不符，有待上级核实。" : "。") + (inc.acts.honest ? "经续报核实，数据已补正。" : ""),
        ticker: "基层上报" + kn + "灾情"
      };
    }
    if (ph === 2) {
      var rl = inc.resp ? (RESP_N[inc.resp] || "") : "响应等级待定";
      return {
        head: inc.resp ? p + "启动应急响应：" + rl : p + "按预案启动先期处置，响应等级待定",
        text: inc.resp
          ? p + "已" + (RESP_N[inc.resp] || "启动响应") + "，应急指挥部成立，各成员单位进驻值守；"
          : "灾情发生后，" + p + "有关部门已开展先期处置，响应等级将由属地政府与上级根据核实后的灾情确定；",
        ticker: p + "启动应急响应"
      };
    }
    if (ph === 3) {
      return {
        head: "紧急转移安置 " + r1(tr) + " 万人",
        text: "截至本阶段，" + p + "已紧急转移安置 " + r1(tr) + " 万人，设置集中安置点并发放基本生活物资；" + (inc.acts.transfer ? "转移工作按预案提前组织，危险区域群众做到应转尽转。" : (d >= 0.6 ? "转移以基层干部逐户通知为主。" : "转移力量不足，部分偏远村组通知到户滞后。")),
        ticker: "紧急转移安置 " + r1(tr) + " 万人"
      };
    }
    if (ph === 4) {
      var cas = inc.dead || inc.inj ? "；据核实，此次灾害造成死亡 " + fin(inc.dead, 0) + " 人、受伤 " + fin(inc.inj, 0) + " 人" : "";
      var rk = inc.resp || "none";
      var act = rk === "full" ? "救援队伍、民兵与基层干部全部投入抢险，救灾物资按一级响应调拨到位" : rk === "standard" ? "抢险力量按预案集结，重点险段安排专人值守，救灾物资按标准调拨" : rk === "lite" ? "抢险力量主要保障重点企业和主干道路，受灾群众救助等待核灾后安排" : "未安排专项抢险调度，灾情主要靠属地自行处置";
      return {
        head: "抢险救援展开：" + act,
        text: p + "抢险救援进入关键阶段：" + act + cas + "。" + (inc.acts.rescue ? "现场救援按网格分组推进，搜救与排险同步进行。" : ""),
        ticker: "抢险力量抵达重点险段"
      };
    }
    if (ph === 5) {
      return {
        head: "转入灾后恢复：安置、鉴定与重建同步推进",
        text: "险情总体趋缓，" + p + "转入灾后恢复：开展房屋安全鉴定、卫生防疫与农业补种，启动水毁设施修复；灾害直接损失与重建支出将计入省财政账本，受灾户按救助政策得到安置与补助。",
        ticker: "灾后恢复与重建启动"
      };
    }
    if (ph === 6) {
      var a = inc.acc;
      if (!a) return { head: "责任调查：未发现明显失职失责", text: "调查组对" + p + "此次" + kn + "的预警叫应、信息报送、应急响应与转移安置进行核查，未发现明显失职失责问题，相关情况予以备案。" };
      return {
        head: "责任调查：" + (a.who ? a.who + "（" + a.post + "）" : "有关方面") + a.result,
        text: "调查认定，" + p + "此次" + kn + "应急处置中存在" + (a.failN || []).join("、") + "等问题。" + (a.who ? a.who + "（" + a.post + "）" : "有关方面") + "被" + a.result + "。" + (a.player ? "你作为属地负责人被追究相应责任。" : "相关责任人已按干部管理权限处理，整改要求同步下达。"),
        ticker: "责任调查结果公布"
      };
    }
    if (ph === 7) {
      var ev = inc.ev || {};
      var ls = (ev.lessons && ev.lessons.length) ? ev.lessons.join("；") : "预警叫应、转移安置与物资保障总体到位";
      var rc = (ev.rect && ev.rect.length) ? ev.rect.join("；") : "总结此次处置经验，纳入年度应急演练";
      return {
        head: "后续评估：直接损失 " + (fin(inc.costWan, 0) ? (Math.round(fin(inc.costWan, 0) / 100) / 100) + " 亿元" : "已核定") + "，形成整改清单",
        text: "评估认为，此次" + kn + "暴露出" + ls + "。后续整改要求：" + rc + "。评估结论已纳入年度应急管理与防灾减灾工作报告，并作为来年物资储备与基础设施投入的依据。",
        ticker: "灾后评估与整改清单公布"
      };
    }
    return { head: "", text: "" };
  }
  function phaseDate(G, inc, ph) {
    var d = addMonth(inc.y, inc.m, ph);
    return dateTxt(G, d.y, d.m);
  }

  /* ============================================================
     六、信息掌握（玩家不一定每次都能及时掌握）
     ============================================================ */
  function updateKnown(G, inc, ph, y, m) {
    if (!inc || inc.known) return false;
    var pi = playerInfo(G);
    var inProv = !!pi.prov && pi.prov === inc.p;
    var ymNow = ymOf(y, m);
    var dly = fin(inc.rep && inc.rep.d, 0);
    if (ph >= 1) {
      if (inProv && (pi.tier === "town" || pi.tier === "county" || pi.tier === "city")) { inc.known = true; inc.iq = "raw"; inc.kym = ymNow; return true; }
      if (inProv && pi.tier === "prov" && ph >= 1 + dly) { inc.known = true; inc.iq = "summary"; inc.kym = ymNow; return true; }
      if ((pi.tier === "nation" || pi.tier === "state") && ph >= (inc.lv <= 2 ? 1 + dly : 2)) { inc.known = true; inc.iq = "summary"; inc.kym = ymNow; return true; }
      var pubPh = inc.lv <= 2 ? 2 : 3;
      if (ph >= pubPh) { inc.known = true; inc.iq = "public"; inc.kym = ymNow; return true; }
    }
    return false;
  }
  function notifyKnown(G, inc, y, m) {
    try {
      if (typeof root.pushLog === "function") {
        root.pushLog(dateTxt(G, y, m) + " 获悉" + inc.p + "发生" + kindN(inc.k) + "（" + (inc.iq === "raw" ? "基层初报，数据待核实" : inc.iq === "public" ? "公开报道" : "已核实口径") + "）", "");
      }
    } catch (e) { }
  }

  /* ============================================================
     七、生成与推进
     ============================================================ */
  function casOf(G, inc, key) {
    var K = KIND[inc.k] || KIND.rain;
    var moved = fin(inc.mv, 1);
    var mult = { full: 0.55, standard: 0.8, lite: 1.25, none: 1.6 }[key];
    if (mult === undefined) mult = 1;
    var cf = fin(inc.cf, 1) * (K.cfk || 1);
    var dead = Math.round(moved * 10000 * (K.isFlood ? 0.000045 : 0.000006) * mult * cf);
    var injured = Math.round(moved * 10000 * (K.isFlood ? 0.00018 : 0.00003) * mult * cf);
    var missing = Math.round(dead * 0.2);
    return { dead: dead, injured: injured, missing: missing };
  }
  function spawn(G, o) {
    G = G || G_(); if (!G || !o) return null;
    var W = ensure(G); if (!W) return null;
    var prov = o.prov, k = o.kind;
    if (!prov || !KIND[k]) return null;
    var y = fin(o.year, G.year), m = fin(o.month, G.month);
    var ym = ymOf(y, m);
    var geo = geoOf(G, prov);
    var row = provRow(G, prov);
    var r = rng(fin(G.seed, 1) + "|wxsp|" + prov + "|" + k + "|" + ym + "|" + (W.seq + 1));
    var lv = clamp(Math.round(fin(o.lv, 3)), 1, 4);
    var pop = row ? fin(row.pop, 300) : 300;
    var d = defenseOf(G, row, geo);
    var lvF = { 1: 0.035, 2: 0.018, 3: 0.008, 4: 0.003 }[lv] || 0.008;
    var mv = Math.max(0.1, r1(pop * lvF * (0.7 + r() * 0.7) * (1.1 - 0.4 * d)));
    /* 基层信息失真：迟报 / 漏报 / 误判 */
    var rem = (geo.terrain === "mountain" ? 0.12 : geo.terrain === "hill" ? 0.06 : 0) + (1 - d) * 0.14;
    var rd = r();
    var dly = rd < rem * 0.5 ? 2 : (rd < rem * 1.8 ? 1 : 0);
    var c = clamp(r2(0.5 + r() * 0.35 + d * 0.25 - (lv <= 2 ? 0.08 : 0)), 0.4, 1);
    var mis = (lv >= 2 && r() < (0.3 - d * 0.12 + (geo.terrain === "mountain" ? 0.1 : 0))) ? 1 : 0;
    if (lv === 4) mis = 0;
    var rlv = mis ? Math.max(1, lv - 1) : lv;
    var inc = {
      id: "wx" + (++W.seq), p: prov, k: k, y: y, m: m, ph: 0, lv: lv, rlv: rlv, mv: mv,
      dead: 0, inj: 0, miss: 0, tr: 0, costWan: 0,
      rep: { d: dly, c: c, mis: mis },
      defD: d, cf: clamp(r3(1.1 - 0.35 * d), 0.55, 1.1), pre: d >= 0.55 ? 1 : 0,
      known: false, kym: 0, iq: "none",
      resp: "", respBy: "", respYm: 0,
      acts: {}, liveId: "", acc: null, ev: null
    };
    W.inc.push(inc);
    W.stat.n++;
    W.stat.byKind[k] = (W.stat.byKind[k] || 0) + 1;
    if (dly >= 1) W.stat.lateN++;
    if (mis) W.stat.misN++;
    logW(W, y, m, prov + "发生" + kindN(k) + "（" + lvTxt(lv) + "）");
    try { onPhase(G, W, inc, 0, y, m, ym); } catch (e0) { }
    return inc;
  }

  function spawnMonth(G, W, y, m, ym) {
    if (!W || W.inc.length >= 6) return null;
    var seed = String(fin(G.seed, 1));
    var names = provNames(G);
    var cands = [];
    for (var i = 0; i < names.length; i++) {
      var nm = names[i];
      if (recentInProv(W, nm, ym, 6)) continue;
      if (liveDisasterRecent(G, nm, ym, 2)) continue;
      var wx = monthWx(G, nm, y, m);
      if (!wx.top || wx.top.score < 0.5) continue;
      cands.push({ name: nm, wx: wx });
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.wx.top.score - a.wx.top.score; });
    var r = rng(seed + "|wxgen|" + y + "|" + m);
    if (r() > 0.6) return null;
    var topN = Math.min(3, cands.length);
    var c = cands[Math.min(topN - 1, Math.floor(r() * topN))];
    var top = c.wx.top;
    var rr = rng(seed + "|wxspawn|" + y + "|" + m + "|" + c.name);
    var rl = rr();
    var sc = top.score;
    var lv = (sc >= 1.15 && rl < 0.16) ? 1 : (sc >= 0.9 && rl < 0.52) ? 2 : (sc >= 0.66 ? 3 : 4);
    return spawn(G, { prov: c.name, kind: top.k, lv: lv, year: y, month: m });
  }
  function recentInProv(W, name, ym, months) {
    var i, it;
    for (i = 0; i < W.inc.length; i++) { it = W.inc[i]; if (it && it.p === name && ym - ymOf(it.y, it.m) < months) return true; }
    for (i = 0; i < W.arc.length; i++) { it = W.arc[i]; if (it && it.p === name && ym - ymOf(it.y, it.m) < months) return true; }
    return false;
  }
  function liveDisasterRecent(G, name, ym, months) {
    try {
      var evs = (G.live && G.live.ev) || [];
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (!ev || ev.kind !== "disaster") continue;
        if ((ev.place || (ev.disaster && ev.disaster.prov)) !== name) continue;
        if (ym - ymOf(ev.year, ev.month) < months) return true;
      }
    } catch (e) { }
    return false;
  }

  function monthTick(G, c) {
    G = G || G_(); if (!G) return null;
    var W = ensure(G); if (!W) return null;
    var y = fin(c && c.year, G.year), m = fin(c && c.month, G.month);
    var ym = ymOf(y, m);
    if (W.ym === ym) return W;
    W.ym = ym; W.y = y; W.m = m;
    var list = W.inc.slice();
    for (var i = 0; i < list.length; i++) { try { advanceOne(G, W, list[i], y, m, ym); } catch (eA) { } }
    try { spawnMonth(G, W, y, m, ym); } catch (eS) { }
    try { pruneW(W); } catch (eP) { }
    return W;
  }
  function advanceOne(G, W, inc, y, m, ym) {
    if (!inc || inc.ph >= 8) return;
    var target = ym - ymOf(inc.y, inc.m);
    while (inc.ph < 8 && inc.ph < target) {
      inc.ph++;
      if (inc.ph >= 8) { finishInc(G, W, inc, y, m, ym); break; }
      try { onPhase(G, W, inc, inc.ph, y, m, ym); } catch (e) { }
    }
  }
  function pruneW(W) {
    if (!W) return;
    if (W.arc.length > 10) W.arc = W.arc.slice(W.arc.length - 10);
    if (W.inc.length > 10) W.inc = W.inc.slice(W.inc.length - 10);
  }
  function finishInc(G, W, inc, y, m, ym) {
    inc.ph = 8; inc.doneYm = ym;
    var i = W.inc.indexOf(inc);
    if (i >= 0) W.inc.splice(i, 1);
    if (!W.arc.some(function (x) { return x && x.id === inc.id; })) W.arc.push(inc);
    if (W.arc.length > 10) W.arc = W.arc.slice(W.arc.length - 10);
  }

  function onPhase(G, W, inc, ph, y, m, ym) {
    var wasKnown = inc.known;
    updateKnown(G, inc, ph, y, m);
    if (!wasKnown && inc.known) notifyKnown(G, inc, y, m);
    var K = KIND[inc.k] || KIND.rain;
    if (ph === 0) {
      inc.warnYm = ym;
      if (inc.lv <= 2) addWxNews(G, inc, y, m, "warn", {
        cat: "breaking", title: inc.p + "发布" + K.n + WARN_COLOR[inc.lv] + "预警", sub: "应急部门要求提前转移危险区域群众",
        body: [phaseText(G, inc, 0).text, "当地已启动值班值守，重点乡镇和险工险段安排专人巡查。"],
        outlet: "hqss", importance: 2, img: K.img, ticker: true, facts: [{ k: "地区", v: inc.p }, { k: "灾种", v: K.n }]
      });
      return;
    }
    if (ph === 1) {
      logW(W, y, m, inc.p + "上报" + K.n + "初报（完整度 " + Math.round(inc.rep.c * 100) + "%" + (inc.rep.d ? "，迟报 " + inc.rep.d + " 个月" : "") + (inc.rep.mis ? "，初判偏低" : "") + "）");
      return;
    }
    if (ph === 2) {
      if (inc.lv <= 2 || (playerInfo(G).prov === inc.p)) ensureLive(G, W, inc);
      if (inc.lv <= 2) addWxNews(G, inc, y, m, "resp", {
        cat: "breaking", title: inc.p + "启动" + K.n + "应急响应", sub: "应急指挥部成立，抢险力量与物资陆续到位",
        body: [phaseText(G, inc, 2).text, "受灾区域已设置集中安置点，卫生防疫与治安秩序维护同步展开。"],
        outlet: "hqss", importance: 2, img: K.img, ticker: true, facts: [{ k: "地区", v: inc.p }, { k: "灾种", v: K.n }]
      });
      logW(W, y, m, inc.p + K.n + "进入应急响应阶段");
      return;
    }
    if (ph === 3) {
      var tr = inc.mv * clamp(0.55 + 0.35 * fin(inc.defD, 0.5) + (inc.acts.transfer ? 0.2 : 0) + (inc.pre ? 0.1 : 0), 0.4, 1.15);
      inc.tr = r1(Math.min(inc.mv, tr));
      var ev3 = liveOfWx(G, inc);
      if (ev3 && ev3.disaster && !ev3.relief) ev3.disaster.casFactor = r3(inc.cf * (K.cfk || 1));
      logW(W, y, m, inc.p + "紧急转移安置 " + inc.tr + " 万人");
      return;
    }
    if (ph === 4) {
      var ev = liveOfWx(G, inc);
      if (!inc.resp && ev && ev.relief) syncRespFromLive(inc, ev);
      if (!inc.resp) {
        var key = inc.rlv <= 1 ? "full" : (inc.rlv === 2 ? "standard" : "lite");
        applyResponse(G, W, inc, key, "npc", y, m);
      }
      if (!inc.acts.rescue) inc.cf = r3(inc.cf * 0.95);
      logW(W, y, m, inc.p + K.n + "抢险救援：死亡 " + fin(inc.dead, 0) + " 人、受伤 " + fin(inc.inj, 0) + " 人（" + (RESP_N[inc.resp] || "已处置") + "）");
      return;
    }
    if (ph === 5) {
      logW(W, y, m, inc.p + "转入灾后恢复与重建");
      return;
    }
    if (ph === 6) {
      if (!inc.acc) decideAccountability(G, W, inc, y, m);
      logW(W, y, m, inc.p + K.n + "责任调查：" + (inc.acc ? (inc.acc.result || "已调查") : "未发现明显失职"));
      return;
    }
    if (ph === 7) {
      onEval(G, W, inc, y, m);
      return;
    }
  }

  function addWxNews(G, inc, y, m, tag, o) {
    try {
      if (!(HX.news && HX.news.add)) return null;
      o = o || {};
      o.year = absOf(G, y); o.month = m;
      o.eventKey = "wx:" + inc.id + ":" + tag;
      return HX.news.add(G, o);
    } catch (e) { return null; }
  }

  /* 生成直播事件（复用 HX.live 的灾害时间线与应急调度面板） */
  function liveTitle(inc) {
    var K = KIND[inc.k] || KIND.rain;
    if (inc.k === "typhoon") return inc.p + "沿海遭遇台风：紧急转移 " + r1(inc.mv) + " 万人";
    if (inc.k === "drought") return inc.p + "出现" + K.n + "：农业与供水承压，启动抗旱调度";
    if (inc.k === "geo") return inc.p + "发生" + K.n + "：滑坡体威胁居民点，紧急转移 " + r1(inc.mv) + " 万人";
    if (inc.k === "fire") return inc.p + "林区发生" + K.n + "：扑救力量集结，过火面积待核";
    if (inc.k === "heat") return inc.p + "遭遇" + K.n + "：用电负荷创新高，户外作业受限";
    if (inc.k === "cold") return inc.p + "遭遇" + K.n + "：气温骤降，交通与农业受考验";
    if (inc.k === "snow") return inc.p + "出现" + K.n + "：道路结冰，紧急转移 " + r1(inc.mv) + " 万人";
    return inc.p + "遭遇" + K.n + "：启动应急响应，紧急转移 " + r1(inc.mv) + " 万人";
  }
  function liveStages(G, inc, geo) {
    var K = KIND[inc.k] || KIND.rain;
    var ld = someLeader(G, inc.p);
    var p = inc.p;
    var q = ld ? { who: ld.name, role: ld.post + " · " + (ld.dept || "") } : { who: "应急指挥部负责人", role: p + "应急部门" };
    return [
      { at: 0, tag: "响应", head: p + "启动应急响应，指挥部进驻值守", text: "针对" + K.n + "， " + p + "启动应急响应，应急、水利、气象、卫健等部门进驻指挥部联合值守，重点乡镇落实值班与巡查责任。", quote: { who: q.who, role: q.role, say: "先保人，再保财产。每一个转移群众的安置点都要有人负责到底。" }, ticker: p + "启动应急响应", map: "地图变化：" + p + "受灾风险图层亮起" },
      { at: 1, tag: "转移", head: "紧急转移安置 " + r1(inc.tr || inc.mv * 0.8) + " 万人", text: "危险区域群众连夜转移，集中安置点启用，基本生活物资陆续发放；" + (geo && geo.terrain === "mountain" ? "山区道路多处塌方，转移通道受到一定影响。" : "转移通道保持畅通。"), quote: { who: "受灾村民", role: p + "居民", say: "半夜敲门叫我们往高处走，家里东西没顾上拿。" }, ticker: "紧急转移安置 " + r1(inc.tr || inc.mv * 0.8) + " 万人", map: "地图变化：" + p + "部分道路中断、安置点启用" },
      { at: 2, tag: "救援", head: "抢险力量与救灾物资投入一线", text: "救援队伍、民兵与基层干部投入抢险，重点部位昼夜值守；救灾物资按响应等级调拨，卫生防疫与房屋安全鉴定陆续展开。", ticker: "抢险力量抵达重点险段", map: "地图变化：抢险通道与安置点标注更新" },
      { at: 3, tag: "恢复", head: "险情趋缓，转入安置与灾后恢复", text: "随着天气过程减弱，险情总体趋缓。安置、鉴定、补种与水毁设施修复陆续展开；此次灾害暴露的短板将进入责任调查与整改清单。", ticker: "灾后恢复与责任调查启动", map: "地图变化：灾情图层逐步降级" }
    ];
  }
  function ensureLive(G, W, inc) {
    var ev0 = liveOfWx(G, inc);
    if (ev0) return ev0;
    if (!(HX.live && HX.live.start)) return null;
    var K = KIND[inc.k] || KIND.rain;
    var geo = geoOf(G, inc.p);
    var o = {
      kind: "disaster", img: K.img, cat: "breaking", outlet: "hqss",
      title: liveTitle(inc), sub: "突发 · " + inc.p + " · 现场持续更新", place: inc.p,
      disaster: { prov: inc.p, kind: K.n, isFlood: !!K.isFlood, moved: inc.mv, casFactor: r3(inc.cf * (K.cfk || 1)), wxId: inc.id, lv: inc.lv, rlv: inc.rlv },
      stages: liveStages(G, inc, geo),
      total: 5,
      result: {
        head: "后续结果",
        text: inc.p + K.n + "应急处置进入收尾，转移群众陆续返回或得到安置；相关支出与责任调查结果将体现在省财政与后续评估中。",
        facts: [{ k: "地区", v: inc.p }, { k: "灾种", v: K.n }, { k: "受灾人口", v: inc.mv + " 万人" }],
        news: null
      }
    };
    var ev = null;
    try { ev = HX.live.start(G, o); } catch (e) { ev = null; }
    if (ev) {
      inc.liveId = ev.id;
      if (ev.disaster) { ev.disaster.wxId = inc.id; ev.disaster.lv = inc.lv; ev.disaster.rlv = inc.rlv; }
      try { if (ev.stages && ev.stages[1]) ev.stages[1].head = "紧急转移安置 " + r1(inc.tr || inc.mv * 0.8) + " 万人"; } catch (e2) { }
    }
    return ev;
  }
  function syncRespFromLive(inc, ev) {
    var r = ev && ev.relief; if (!r) return;
    inc.resp = r.key; inc.respBy = r.auto ? "auto" : "player"; inc.respYm = ymOf(inc.y, inc.m) + fin(inc.ph, 0);
    inc.costWan = fin(r.costWan, 0);
    var cas = r.casualties || casOf(null, inc, r.key);
    inc.dead = fin(cas.dead, 0); inc.inj = fin(cas.injured, 0); inc.miss = fin(cas.missing, 0);
  }
  function applyResponse(G, W, inc, key, by, y, m) {
    if (!inc || inc.resp) return;
    key = key || "standard";
    if (key !== "full" && key !== "standard" && key !== "lite" && key !== "none") key = "standard";
    var ev = liveOfWx(G, inc);
    if (ev) {
      if (!ev.relief) {
        try {
          if (HX.live.respondSilent) HX.live.respondSilent(ev.id, key);
          else if (HX.live.respond) HX.live.respond(ev.id, key);
        } catch (e) { }
      }
      if (ev.relief) {
        inc.resp = ev.relief.key; inc.respBy = by || (ev.relief.auto ? "auto" : "player");
        inc.respYm = ymOf(fin(y, G.year), fin(m, G.month));
        inc.costWan = fin(ev.relief.costWan, 0);
        var cas = ev.relief.casualties || casOf(G, inc, inc.resp);
        inc.dead = fin(cas.dead, 0); inc.inj = fin(cas.injured, 0); inc.miss = fin(cas.missing, 0);
        if (ev.relief.gdpBefore != null) { inc.gdpBefore = ev.relief.gdpBefore; inc.gdpAfter = ev.relief.gdpAfter; }
        W.stat.respN++;
        return;
      }
    }
    inc.resp = key; inc.respBy = by || "npc"; inc.respYm = ymOf(fin(y, G.year), fin(m, G.month));
    applyMinor(G, inc, key);
    W.stat.respN++;
  }
  /* 无直播事件的较小灾害：直接落省账（小口径） */
  function applyMinor(G, inc, key) {
    var row = provRow(G, inc.p); if (!row) return;
    var K = KIND[inc.k] || KIND.rain;
    var opt = {
      full: { cost: 0.004, gdp: 0.0015, dims: { safety: 1.2, livelihood: 0.6 } },
      standard: { cost: 0.002, gdp: 0.003, dims: { safety: 0.5, livelihood: 0.2 } },
      lite: { cost: 0.0006, gdp: 0.006, dims: { safety: -0.8, livelihood: -0.5 } },
      none: { cost: 0, gdp: 0.009, dims: { safety: -1.2, livelihood: -0.8 } }
    }[key] || { cost: 0.002, gdp: 0.003, dims: { safety: 0.5, livelihood: 0.2 } };
    var lvF = { 1: 1.2, 2: 1.0, 3: 0.75, 4: 0.5 }[inc.lv] || 0.7;
    var gdp0 = fin(row.gdp, 0);
    var costWan = Math.round(gdp0 * 10000 * opt.cost * lvF);
    row.gdp = Math.max(1, Math.round(gdp0 * (1 - opt.gdp * lvF) * 10) / 10);
    if (row.dims) {
      Object.keys(opt.dims).forEach(function (k) {
        if (typeof row.dims[k] !== "number") return;
        row.dims[k] = Math.round(clamp(row.dims[k] + opt.dims[k] * lvF, 18, 90) * 10) / 10;
      });
    }
    if (!row.ledger) row.ledger = {};
    if (costWan > 0) {
      row.ledger.queueSpend = Math.round(fin(row.ledger.queueSpend, 0) + costWan);
      row.ledger.disasterSpend = Math.round(fin(row.ledger.disasterSpend, 0) + costWan);
      row.ledger.disasterYear = fin(G.year, 0);
    }
    var cas = casOf(G, inc, key);
    inc.dead = cas.dead; inc.inj = cas.injured; inc.miss = cas.missing; inc.costWan = costWan;
    inc.gdpBefore = gdp0; inc.gdpAfter = row.gdp;
    row.ledger.disasterDead = Math.round(fin(row.ledger.disasterDead, 0) + cas.dead);
    row.ledger.disasterInjured = Math.round(fin(row.ledger.disasterInjured, 0) + cas.injured);
    row.ledger.disasterMissing = Math.round(fin(row.ledger.disasterMissing, 0) + cas.missing);
    try { if (root.syncNationalTotals) root.syncNationalTotals(); } catch (e) { }
  }

  /* 责任调查：按真实处置事实认定（迟报/误判/响应偏弱/未转移/压情），玩家若为责任领导一并追责 */
  function provOfficial(G, prov) {
    var row = provRow(G, prov);
    if (row) { var n = npcNameOf(G, row.chiefId); if (n) return { name: n, post: prov + "主要负责人", level: "prov" }; }
    try {
      if (HX.seats && HX.seats.rosterNpc) {
        var s = HX.seats.rosterNpc(G, "prov", prov, "副省长");
        if (s && s.name) return { name: s.name, post: prov + "分管应急副省长", level: "prov" };
      }
    } catch (e) { }
    return { name: "", post: prov + "分管领导", level: "prov" };
  }
  function cityOfficial(G, prov, geo) {
    var cap = (geo && geo.capName) || prov;
    try {
      if (HX.seats && HX.seats.rosterNpc) {
        var s = HX.seats.rosterNpc(G, "city", cap, "市长");
        if (s && s.name) return { name: s.name, post: cap + "市长", level: "city", capName: cap };
      }
    } catch (e) { }
    return { name: "", post: cap + "分管负责人", level: "city", capName: cap };
  }
  function failNames(fail) {
    var map = { hide: "隐瞒不报", late: "信息迟报", mis: "研判失误", weak: "响应处置不力", nomove: "转移安置不到位" };
    return fail.map(function (f) { return map[f] || f; });
  }
  function decideAccountability(G, W, inc, y, m) {
    var fail = [];
    if (inc.acts.hide) fail.push("hide");
    if (fin(inc.rep && inc.rep.d, 0) >= 1) fail.push("late");
    if (inc.rep && inc.rep.mis && !inc.acts.verify && !inc.acts.honest) fail.push("mis");
    if (!inc.resp || inc.resp === "lite" || inc.resp === "none") fail.push("weak");
    if (inc.lv <= 2 && !inc.acts.transfer) fail.push("nomove");
    var probe = !!inc.acts.probe;
    if (!fail.length) {
      if (probe) {
        inc.acc = { who: "", post: "", level: "", result: "澄清正名", fail: [], failN: [], text: "调查组核实：预警叫应、信息报送、转移安置与响应处置均有据可查，未发现失职失责，予以澄清正名。", player: false };
        W.stat.clearN++;
      }
      return;
    }
    var strong = inc.lv <= 2 && (fail.indexOf("hide") >= 0 || fail.indexOf("weak") >= 0 || fail.indexOf("late") >= 0 || fail.indexOf("mis") >= 0 || fail.indexOf("nomove") >= 0);
    if (!strong && !probe && fail.indexOf("hide") < 0) return;
    var geo = geoOf(G, inc.p);
    var off, res;
    if (fail.indexOf("hide") >= 0) { off = provOfficial(G, inc.p); res = "免职并立案审查"; }
    else if (fail.indexOf("weak") >= 0) { off = cityOfficial(G, inc.p, geo); res = "记过处分"; }
    else if (fail.indexOf("late") >= 0) { off = cityOfficial(G, inc.p, geo); off.post = (geo.capName || inc.p) + "分管应急负责人"; res = "诫勉谈话并通报批评"; }
    else if (fail.indexOf("mis") >= 0) { off = cityOfficial(G, inc.p, geo); off.post = (geo.capName || inc.p) + "应急管理部门负责人"; res = "诫勉谈话"; }
    else { off = cityOfficial(G, inc.p, geo); res = "通报批评"; }
    inc.acc = { who: off.name, post: off.post, level: off.level, result: res, fail: fail, failN: failNames(fail), player: false,
      text: "调查认定存在" + failNames(fail).join("、") + "等问题，" + (off.name ? off.name + "（" + off.post + "）" : off.post) + "被" + res + "。" };
    W.stat.accN++;
    /* 玩家为责任领导：压情不报由本人担责；市级/省级响应不力按辖区与层级对应 */
    var pi = playerInfo(G);
    var playerHit = false;
    if (inc.acts.hide && pi.prov === inc.p && (pi.tier === "town" || pi.tier === "county" || pi.tier === "city")) playerHit = true;
    else if (strong && pi.prov === inc.p) {
      if (off.level === "city" && pi.tier === "city" && (!off.capName || pi.city === off.capName)) playerHit = true;
      if (off.level === "prov" && pi.tier === "prov") playerHit = true;
    }
    if (playerHit) {
      inc.acc.player = true;
      try {
        if (typeof root.applyFx === "function") root.applyFx({ achievement: [-3, -2], popularity: [-4, -2], integrity: [-3, -2], trust: [-3, -1] }, { range: function (a, b) { return Math.round((fin(a, 0) + fin(b, 0)) / 2); } });
      } catch (e) { }
      try { if (typeof root.pushLog === "function") root.pushLog(dateTxt(G, y, m) + " 因" + inc.p + kindN(inc.k) + "处置问题（" + failNames(fail).join("、") + "）被问责：" + res, "bad"); } catch (e2) { }
    }
  }

  function onEval(G, W, inc, y, m) {
    var fail = [];
    if (inc.acts.hide) fail.push("hide");
    if (fin(inc.rep && inc.rep.d, 0) >= 1) fail.push("late");
    if (inc.rep && inc.rep.mis && !inc.acts.verify && !inc.acts.honest) fail.push("mis");
    if (!inc.resp || inc.resp === "lite" || inc.resp === "none") fail.push("weak");
    if (inc.lv <= 2 && !inc.acts.transfer) fail.push("nomove");
    var lessons = [], rect = [];
    if (fail.indexOf("late") >= 0) { lessons.push("信息报送迟缓"); rect.push("严格执行灾害信息报送时限，迟报漏报一律倒查"); }
    if (fail.indexOf("mis") >= 0) { lessons.push("灾情研判失误"); rect.push("加强气象水文会商，建立灾情等级复核机制"); }
    if (fail.indexOf("weak") >= 0) { lessons.push("应急响应偏弱"); rect.push("完善分级响应预案，明确启动条件与责任人"); }
    if (fail.indexOf("nomove") >= 0) { lessons.push("转移安置不及时"); rect.push("落实预警叫应与转移避险包保责任"); }
    if (fail.indexOf("hide") >= 0) { lessons.push("隐瞒灾情"); rect.push("对瞒报行为从严追责并公开通报"); }
    if (fin(inc.defD, 0.5) < 0.45) { lessons.push("防灾基础薄弱"); rect.push("加大排涝、除险加固与应急物资储备投入"); }
    if (inc.resp && inc.resp !== "none" && inc.resp !== "lite" && fin(inc.costWan, 0) > 0) {
      var row = provRow(G, inc.p);
      if (row && row.ledger && typeof row.ledger.reliefStock === "number" && HX.live && HX.live.reliefCap) {
        try { if (row.ledger.reliefStock < HX.live.reliefCap(row) * 0.3) { lessons.push("救灾物资储备消耗较大"); rect.push("汛前汛后及时补库，重点县乡前置储备"); } } catch (e0) { }
      }
    }
    inc.ev = {
      lossWan: fin(inc.costWan, 0), dead: fin(inc.dead, 0), inj: fin(inc.inj, 0), miss: fin(inc.miss, 0),
      moved: fin(inc.tr, 0) || fin(inc.mv, 0), resp: inc.resp || "none",
      lessons: lessons, rect: rect
    };
    W.stat.evalN++;
    W.stat.dead += fin(inc.dead, 0); W.stat.inj += fin(inc.inj, 0);
    W.stat.moved = r1(fin(W.stat.moved, 0) + (fin(inc.tr, 0) || fin(inc.mv, 0)));
    /* 直播事件后续结果：补评估结论，最终由 live.finalize 收官发稿 */
    var ev = liveOfWx(G, inc);
    if (ev && ev.result) {
      var facts = (ev.result.facts || []).slice();
      function hasF(k) { for (var i = 0; i < facts.length; i++) if (facts[i] && facts[i].k === k) return true; return false; }
      if (inc.acc && !hasF("责任调查")) facts.push({ k: "责任调查", v: (inc.acc.who ? inc.acc.who + " " : "") + inc.acc.result });
      if (inc.ev.lessons.length && !hasF("主要短板")) facts.push({ k: "主要短板", v: inc.ev.lessons.join("、") });
      if (inc.ev.rect.length && !hasF("整改要求")) facts.push({ k: "整改要求", v: inc.ev.rect[0] });
      ev.result.facts = facts;
      ev.result.text = inc.p + kindN(inc.k) + "应急处置与灾后评估完成：" + (inc.resp ? RESP_N[inc.resp] : "按预案处置") + "，转移安置 " + inc.ev.moved + " 万人"
        + (inc.ev.lessons.length ? "；暴露" + inc.ev.lessons.join("、") + "等短板，已列入整改清单。" : "；预警叫应、转移安置与物资保障总体到位。")
        + (inc.acc ? "责任调查：" + (inc.acc.who ? inc.acc.who + " " : "") + inc.acc.result + "。" : "");
    }
    /* 玩家处置得力：正向评价（仅一次） */
    var pi = playerInfo(G);
    if (!inc.acc || !inc.acc.player) {
      var goodAct = !!(inc.acts.verify || inc.acts.transfer || inc.acts.rescue || inc.acts.support);
      var goodResp = (inc.resp === "full" || inc.resp === "standard");
      if (pi.prov === inc.p && (pi.tier === "county" || pi.tier === "city" || pi.tier === "prov") && goodAct && goodResp && !inc.acts.hide) {
        inc.rewarded = 1;
        try {
          if (typeof root.applyFx === "function") root.applyFx({ achievement: [2, 3], popularity: [2, 3], trust: [1, 2] }, { range: function (a, b) { return Math.round((fin(a, 0) + fin(b, 0)) / 2); } });
        } catch (e1) { }
        try { if (typeof root.pushLog === "function") root.pushLog(dateTxt(G, y, m) + " 在" + inc.p + kindN(inc.k) + "应急处置中履职到位，受到肯定", "good"); } catch (e2) { }
      }
    }
    logW(W, y, m, inc.p + kindN(inc.k) + "后续评估完成（" + (inc.ev.lessons.length ? "短板：" + inc.ev.lessons.join("、") : "处置总体到位") + "）");
  }

  /* ============================================================
     八、玩家动作与权限（不同级别领导不同职责）
     ============================================================ */
  function knownView(G, inc) {
    var pi = playerInfo(G);
    if (!inc.known) return { known: false, prov: inc.p, ph: inc.ph, id: inc.id };
    var shownLv = inc.iq === "public" ? Math.min(inc.rlv, inc.lv) : inc.rlv;
    if (inc.acts.verify || inc.acts.honest) shownLv = inc.lv;
    var raw = inc.iq === "raw" && fin(inc.rep && inc.rep.c, 1) < 1;
    var shownMv = raw ? r1(inc.mv * fin(inc.rep && inc.rep.c, 1)) : inc.mv;
    return {
      known: true, iq: inc.iq, iqN: IQ_N[inc.iq] || "", shownLv: shownLv, shownLvN: LV_N[shownLv] || "",
      misJudge: !!(inc.rep && inc.rep.mis) && !inc.acts.verify && !inc.acts.honest,
      late: fin(inc.rep && inc.rep.d, 0) >= 1, delay: fin(inc.rep && inc.rep.d, 0), completeness: fin(inc.rep && inc.rep.c, 1),
      shownMv: shownMv, mv: inc.mv
    };
  }
  function inProv(G, inc) { var pi = playerInfo(G); return !!pi.prov && pi.prov === inc.p; }
  function actsFor(G, inc) {
    var pi = playerInfo(G);
    var out = [];
    if (!inc) return out;
    var ph = fin(inc.ph, 0);
    var ip = inProv(G, inc);
    var high = pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state";
    var mid = pi.tier === "county" || pi.tier === "city";
    var low = pi.tier === "town";
    var known = !!inc.known;
    function add(k, n, desc, ok, why, cost, opt) { out.push({ k: k, n: n, desc: desc, ok: !!ok, why: why || "", cost: cost || 0, opt: opt || null }); }
    if (known && !inc.acts.report && (low || mid) && ip && ph >= 1 && ph <= 2) {
      add("report", "如实续报", "补正初报口径：完整度 100%，纠正等级误判", true, "", 1, { honest: true });
      add("report", "压情缓报", "维持初报口径不补报（事后若被查实将被追责）", true, "", 1, { honest: false });
    }
    if (known && !inc.acts.verify && ph >= 1 && ph <= 3 && (high || mid || low)) {
      add("verify", "要求核实", "调取续报与现场核查，摸清真实灾情与等级", true, "", 2);
    }
    if (known && !inc.acts.transfer && (low || mid || (pi.tier === "prov" && ip)) && ip && ph >= 2 && ph <= 3) {
      add("transfer", "组织转移", "危险区域群众应转尽转，降低伤亡", true, "", 3);
    }
    if (known && !inc.acts.rescue && (low || mid || (pi.tier === "prov" && ip)) && ip && ph >= 3 && ph <= 4) {
      add("rescue", "现场救援", "投入搜救排险力量，稳定受灾群众情绪", true, "", 3);
    }
    if (known && !inc.resp && ph >= 2 && ph <= 5) {
      if (high) {
        add("resp", "启动一级响应", "省级以上可决定全力抢险，列支相应救灾资金", true, "", 2, { key: "full" });
        add("resp", "按预案分级响应", "按标准调拨力量与物资", true, "", 2, { key: "standard" });
      } else if (mid) {
        add("resp", "按预案分级响应", "市县级可决定按标准响应并申请上级支援", true, "", 2, { key: "standard" });
        add("resp", "保生产为主", "仅保重点企业与主干道（风险自担）", true, "", 2, { key: "lite" });
      } else {
        add("resp", "启动响应", "乡镇需报请县级启动响应", false, "乡镇无响应启动权限，请先上报并申请支援", 2, null);
      }
    }
    if (known && !inc.acts.support && high && ph >= 2 && ph <= 5) {
      add("support", "调拨物资与派工作组", "动用省级储备调拨入库、下派工作组", true, "", 3);
    }
    if (known && !inc.acts.publish && ph >= 3 && ph <= 5) {
      add("publish", "公开通报", "发布灾情与处置进展，回应社会关切", true, "", 1);
    }
    if (known && !inc.acts.probe && (pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state") && ph >= 5 && ph <= 6) {
      add("probe", "派出调查组", "核查预警叫应、报送、转移与响应，认定责任", true, "", 2);
    }
    return out;
  }
  function act(G, k, id, opt) {
    G = G || G_(); if (!G) return { ok: false, msg: "未开局" };
    var W = ensure(G); if (!W) return { ok: false, msg: "系统未就绪" };
    var inc = incOf(G, id);
    if (!inc) return { ok: false, msg: "没有这起灾害记录" };
    if (!inc.known) return { ok: false, msg: "尚未掌握这起灾情" };
    var pi = playerInfo(G);
    var y = fin(G.year, 0), m = fin(G.month, 1);
    var K = KIND[inc.k] || KIND.rain;
    var cost = ({ report: 1, verify: 2, transfer: 3, rescue: 3, resp: 2, support: 3, publish: 1, probe: 2 }[k] || 1);
    if (fin(G.energy, 0) < cost) return { ok: false, msg: "精力不足：该动作需 " + cost + " 精力" };
    if (k === "report") {
      if (!(inProv(G, inc)) || !(pi.tier === "town" || pi.tier === "county" || pi.tier === "city")) return { ok: false, msg: "只有属地乡镇/县市负责人可报送灾情" };
      if (inc.acts.report) return { ok: false, msg: "已报送过，不可重复" };
      var honest = !(opt && opt.honest === false);
      inc.acts.report = 1;
      if (honest) {
        inc.acts.honest = 1; inc.rep.c = 1; inc.rep.mis = 0; inc.rlv = inc.lv;
        if (inc.iq === "raw") inc.iq = "summary";
      } else {
        inc.acts.hide = 1;
      }
      cost = 1;
    } else if (k === "verify") {
      if (inc.acts.verify) return { ok: false, msg: "已核实过" };
      inc.acts.verify = 1; inc.rep.c = 1; inc.rep.mis = 0; inc.rlv = inc.lv;
      if (inc.iq === "raw" || inc.iq === "public") inc.iq = "summary";
      cost = 2;
    } else if (k === "transfer") {
      if (inc.acts.transfer) return { ok: false, msg: "已组织过转移" };
      if (!inProv(G, inc)) return { ok: false, msg: "不在你辖区范围内" };
      inc.acts.transfer = 1; inc.cf = r3(inc.cf * 0.72);
      var evT = liveOfWx(G, inc);
      if (evT && evT.disaster && !evT.relief) evT.disaster.casFactor = r3(inc.cf * (K.cfk || 1));
      cost = 3;
    } else if (k === "rescue") {
      if (inc.acts.rescue) return { ok: false, msg: "已部署过现场救援" };
      if (!inProv(G, inc)) return { ok: false, msg: "不在你辖区范围内" };
      inc.acts.rescue = 1; inc.cf = r3(inc.cf * 0.85);
      var evR = liveOfWx(G, inc);
      if (evR && evR.disaster && !evR.relief) evR.disaster.casFactor = r3(inc.cf * (K.cfk || 1));
      cost = 3;
    } else if (k === "resp") {
      if (inc.resp) return { ok: false, msg: "已启动响应，不可重复决定" };
      if (fin(inc.ph, 0) < 2) return { ok: false, msg: "尚未进入应急响应阶段" };
      var key = (opt && opt.key) || "standard";
      if (key === "full" && !(pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state")) return { ok: false, msg: "一级响应需省级以上领导决定" };
      if (!(pi.tier === "county" || pi.tier === "city" || pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state")) return { ok: false, msg: "乡镇无响应启动权限" };
      applyResponse(G, W, inc, key, "player", y, m);
      if (!inc.resp) return { ok: false, msg: "响应未能生效" };
      cost = 2;
    } else if (k === "support") {
      if (!(pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state")) return { ok: false, msg: "调拨省级资源需省级以上领导决定" };
      if (inc.acts.support) return { ok: false, msg: "已调拨过" };
      inc.acts.support = 1;
      var row = provRow(G, inc.p);
      if (row) {
        if (!row.ledger) row.ledger = {};
        var cap = 10;
        try { if (HX.live && HX.live.reliefCap) cap = HX.live.reliefCap(row); } catch (e) { }
        var add = Math.max(1, Math.round(cap * 0.15));
        row.ledger.reliefStock = Math.round((fin(row.ledger.reliefStock, Math.round(cap * 0.5)) + add) * 10) / 10;
        var spend = Math.round(add * 40);
        row.ledger.queueSpend = Math.round(fin(row.ledger.queueSpend, 0) + spend);
        row.ledger.reliefSpend = Math.round(fin(row.ledger.reliefSpend, 0) + spend);
        if (row.dims && typeof row.dims.livelihood === "number") row.dims.livelihood = Math.round(clamp(row.dims.livelihood + 0.6, 18, 90) * 10) / 10;
        inc.supportAdd = add;
      }
      inc.cf = r3(inc.cf * 0.92);
      cost = 3;
    } else if (k === "publish") {
      if (inc.acts.publish) return { ok: false, msg: "已公开通报过" };
      inc.acts.publish = 1;
      addWxNews(G, inc, y, m, "pub", {
        cat: "breaking", title: inc.p + "通报" + K.n + "灾情与处置进展", sub: "回应社会关切，公布转移安置与物资保障情况",
        body: [phaseText(G, inc, Math.max(1, Math.min(6, fin(inc.ph, 1)))).text, "有关部门表示将及时发布后续处置与调查结果。"],
        outlet: "hqss", importance: 2, img: K.img, ticker: true, facts: [{ k: "地区", v: inc.p }, { k: "灾种", v: K.n }]
      });
      cost = 1;
    } else if (k === "probe") {
      if (inc.acts.probe) return { ok: false, msg: "已派出调查组" };
      if (!(pi.tier === "prov" || pi.tier === "nation" || pi.tier === "state")) return { ok: false, msg: "派出调查组需省级以上领导决定" };
      inc.acts.probe = 1;
      if (fin(inc.ph, 0) >= 6 && !inc.acc) decideAccountability(G, W, inc, y, m);
      cost = 2;
    } else return { ok: false, msg: "不支持的动作" };
    G.energy = clamp(fin(G.energy, 0) - cost, 0, 100);
    logW(W, y, m, "你办理：" + (ACT_N[k] || k) + "（" + inc.p + K.n + "）");
    try { if (typeof root.pushLog === "function") root.pushLog(dateTxt(G, y, m) + " " + (ACT_N[k] || k) + "：" + inc.p + K.n, ""); } catch (e2) { }
    return { ok: true, msg: "已办理：" + (ACT_N[k] || k) };
  }
  var ACT_N = { report: "灾情续报", verify: "要求核实", transfer: "组织转移", rescue: "现场救援", resp: "启动应急响应", support: "调拨物资与派工作组", publish: "公开通报", probe: "派出调查组" };
  function actDom(k, id, opt) {
    var G = G_(); if (!G) return null;
    var r = act(G, k, id, opt);
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e2) { }
    return r;
  }

  /* ============================================================
     九、视图数据（给探针与界面）
     ============================================================ */
  function overviewOf(G) {
    G = G || G_(); var W = ensure(G); if (!W) return null;
    var y = fin(G.year, 0), m = fin(G.month, 1);
    var all = wxAll(G, y, m);
    var hot = all.slice().sort(function (a, b) { return (b.top ? b.top.score : 0) - (a.top ? a.top.score : 0); });
    var st = W.stat;
    return {
      y: y, m: m, season: SEASON_N[seasonOf(m)], seasonFull: SEASON_FULL[seasonOf(m)],
      avgTemp: r1(all.reduce(function (s, x) { return s + x.temp; }, 0) / Math.max(1, all.length)),
      avgRain: Math.round(all.reduce(function (s, x) { return s + x.rain; }, 0) / Math.max(1, all.length)),
      hot: hot.slice(0, 5).map(function (x) { return { name: x.name, kind: x.top ? x.top.n : "", score: x.top ? x.top.score : 0, d: x.d, temp: x.temp, rain: x.rain }; }),
      active: W.inc.length, arc: W.arc.length, stat: { n: st.n, dead: st.dead, inj: st.inj, moved: st.moved, respN: st.respN, lateN: st.lateN, misN: st.misN, accN: st.accN, clearN: st.clearN, evalN: st.evalN, byKind: st.byKind }
    };
  }
  function historyOf(G) {
    G = G || G_(); var W = ensure(G); if (!W) return [];
    var out = W.arc.slice().reverse().concat(W.inc.slice().reverse().filter(function (x) { return x.known; }));
    return out;
  }
  function timelineOf(G, inc) {
    G = G || G_; var out = [];
    if (!inc) return out;
    var lim = Math.min(7, fin(inc.ph, 0));
    for (var i = 0; i <= lim; i++) {
      var t = phaseText(G, inc, i);
      out.push({ ph: i, n: PHASES[i].n, date: phaseDate(G, inc, i), head: t.head, text: t.text, ticker: t.ticker || "", done: i < fin(inc.ph, 0) || inc.ph >= 8 });
    }
    return out;
  }
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var W = ensure(G); if (!W) return ["HX.weather 未就绪"];
      if (W.inc.length > 10) flags.push("进行中灾害超上限：" + W.inc.length);
      if (W.arc.length > 10) flags.push("归档灾害超上限：" + W.arc.length);
      if (W.log.length > 30) flags.push("日志超上限：" + W.log.length);
      var seen = {};
      W.inc.concat(W.arc).forEach(function (it) {
        if (!it || !it.id) { flags.push("灾害缺 ID"); return; }
        if (seen[it.id]) flags.push("灾害重复：" + it.id); seen[it.id] = 1;
        if (!KIND[it.k]) flags.push("未知灾种：" + it.k);
        if (!(it.lv >= 1 && it.lv <= 4)) flags.push("等级越界：" + it.id);
        if (!(it.rlv >= 1 && it.rlv <= 4)) flags.push("上报等级越界：" + it.id);
        if (!(it.ph >= 0 && it.ph <= 8)) flags.push("相位越界：" + it.id);
        if (!(it.mv > 0)) flags.push("受灾人口异常：" + it.id);
        if (!(it.cf > 0 && it.cf <= 3)) flags.push("伤亡系数异常：" + it.id);
        if (it.resp && !RESP_N[it.resp]) flags.push("响应等级非法：" + it.id);
      });
      var st = W.stat;
      if (st.n < W.inc.length + W.arc.length) flags.push("统计计数不一致");
      if (!(st.dead >= 0 && st.inj >= 0 && st.moved >= 0)) flags.push("伤亡统计异常");
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  /* ============================================================
     十、界面（G.screen === "weather"）
     ============================================================ */
  function injectCss() {
    if (root.document && root.document.getElementById("wx-css")) return;
    if (!root.document || !root.document.head) return;
    var st = root.document.createElement("style");
    st.id = "wx-css";
    st.textContent = ""
      + ".wx-wrap{max-width:1120px;margin:0 auto;padding:0 2px}"
      + ".wx-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}"
      + ".wx-tab{min-height:44px;padding:0 14px;border:1px solid var(--line-2,#d8d2c4);border-radius:8px;background:var(--paper-2,#f7f3ea);color:var(--ink-2,#4a4438);font-size:13px;cursor:pointer}"
      + ".wx-tab.on{background:var(--ink,#2f2a22);color:var(--paper,#fffdf6);border-color:var(--ink,#2f2a22)}"
      + ".wx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}"
      + ".wx-card{border:1px solid var(--line-2,#d8d2c4);border-radius:10px;background:var(--paper,#fffdf6);padding:10px 12px}"
      + ".wx-card.hot{border-color:#b4552d}"
      + ".wx-ch{display:flex;align-items:center;gap:6px;justify-content:space-between;font-size:13px;font-weight:600}"
      + ".wx-badge{display:inline-block;padding:1px 6px;border-radius:6px;font-size:11px;background:var(--paper-2,#f2ede2);color:var(--ink-2,#4a4438);margin-left:4px}"
      + ".wx-badge.warn{background:#fbe9d7;color:#9a4a1e}.wx-badge.bad{background:#f7dcdc;color:#9a2b2b}.wx-badge.ok{background:#dcefe0;color:#25603a}"
      + ".wx-meta{font-size:12px;color:var(--ink-3,#6b6455);line-height:1.6;margin-top:4px}"
      + ".wx-sec{border:1px solid var(--line-2,#d8d2c4);border-radius:10px;background:var(--paper,#fffdf6);padding:12px;margin-bottom:10px}"
      + ".wx-h{font-size:14px;font-weight:600;margin:0 0 6px}"
      + ".wx-tl{list-style:none;margin:8px 0 0;padding:0}"
      + ".wx-tl li{position:relative;padding:6px 0 6px 18px;border-left:2px solid var(--line-2,#e3dccb);margin-left:6px}"
      + ".wx-tl li:before{content:'';position:absolute;left:-6px;top:11px;width:10px;height:10px;border-radius:50%;background:var(--ink-3,#b9b09c)}"
      + ".wx-tl li.on:before{background:#2f7a4f}.wx-tl li.cur:before{background:#b4552d}"
      + ".wx-tl li.lock{opacity:.55}"
      + ".wx-ph{font-size:12px;color:var(--ink-3,#6b6455)}"
      + ".wx-pt{font-size:13px;font-weight:600;margin:2px 0}"
      + ".wx-px{font-size:12px;line-height:1.65;color:var(--ink-2,#4a4438);margin:0}"
      + ".wx-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}"
      + ".wx-btn{min-height:44px;padding:0 12px;border:1px solid var(--ink,#2f2a22);border-radius:8px;background:var(--paper,#fffdf6);color:var(--ink,#2f2a22);font-size:12px;cursor:pointer}"
      + ".wx-btn[disabled]{opacity:.45;cursor:not-allowed}"
      + ".wx-btn.pri{background:var(--ink,#2f2a22);color:var(--paper,#fffdf6)}"
      + ".wx-note{font-size:12px;color:var(--ink-3,#6b6455);margin-top:6px;line-height:1.6}"
      + ".wx-empty{padding:18px;text-align:center;color:var(--ink-3,#6b6455);font-size:13px}"
      + ".wx-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}"
      + ".wx-mrow{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;gap:6px;font-size:11.5px;color:var(--ink-3,#6b6455);margin-top:4px}"
      + ".wx-mtrack{height:8px;border-radius:4px;background:var(--paper-3,#efe9dc);overflow:hidden}"
      + ".wx-mfill{height:100%;border-radius:4px}"
      + ".wx-card.lv2{border-color:#c9a24a}.wx-card.lv3{border-color:#b4552d}.wx-card.lv4{border-color:#9a2b2b;box-shadow:inset 0 0 0 1px #9a2b2b}"
      + ".wx-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}"
      + "@media (max-width:760px){.wx-grid2{grid-template-columns:1fr}}";
    root.document.head.appendChild(st);
  }
  function tabBar(W) {
    var tabs = [["wx", "全国天气与风险"], ["inc", "灾害与应急"], ["hist", "历史过程与评估"]];
    return '<div class="wx-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="wx-tab' + (W.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (W.ui.tab === t[0] ? "true" : "false") + '" onclick="HX.weather.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
  }
  function wxTabHtml(G, W) {
    var y = fin(G.year, 0), m = fin(G.month, 1);
    var all = wxAll(G, y, m);
    var ov = overviewOf(G);
    var V = HX.viz || null;
    var sorted = all.slice().sort(function (a, b) { return (b.top ? b.top.score : 0) - (a.top ? a.top.score : 0); });
    var hiN = all.filter(function (x) { return x.top && x.top.score >= 1.0; }).length;
    var h = '<div class="wx-sec"><div class="wx-h">' + esc(absOf(G, y) + " 年 " + m + " 月 · " + ov.seasonFull) + '</div>';
    if (V) {
      h += V.stats([
        { n: "全国平均气温", v: ov.avgTemp + "℃", s: "32 省算术平均" },
        { n: "平均降水量", v: ov.avgRain + " 毫米", s: "本月" },
        { n: "进行中灾害", v: W.inc.length + " 起", s: "累计 " + W.stat.n + " 起" },
        { n: "高风险省份", v: hiN + " 个", s: "风险指数 ≥ 1.0" }
      ]);
    } else {
      h += '<div class="wx-meta">全国 32 省平均气温 ' + ov.avgTemp + '℃ · 平均降水量 ' + ov.avgRain + ' 毫米 · 进行中灾害 ' + W.inc.length + ' 起 · 累计 ' + W.stat.n + ' 起</div>';
    }
    h += '<div class="wx-meta">沿海省份夏季易受台风影响，山地丘陵雨季易发地质灾害与森林火灾，北方冬季易发寒潮暴雪，农业主产区易旱易涝；防灾能力越高（省情平安/民生 + 物资储备），成灾概率与伤亡越低。</div></div>';
    h += '<div class="wx-grid">';
    sorted.forEach(function (x) {
      var top = x.top;
      var sc = top ? top.score : 0;
      var lv = sc >= 1.6 ? 4 : (sc >= 1.0 ? 3 : (sc >= 0.55 ? 2 : 1));
      var lvTxt = ["平稳", "关注", "较高", "高"][lv - 1];
      var lvCol = ["#2f7a4f", "#b8912f", "#b4552d", "#9a2b2b"][lv - 1];
      var hotCls = lv >= 2 ? " lv" + lv : "";
      /* 气温条：-15℃ ~ 40℃ 映射 0~100% */
      var tPct = Math.max(3, Math.min(100, Math.round((x.temp + 15) / 55 * 100)));
      var tCol = x.temp >= 30 ? "#b4552d" : (x.temp <= 2 ? "#3f6ea8" : "#2f7a4f");
      var rainPct = Math.max(3, Math.min(100, Math.round(x.rain / Math.max(1, x.normal * 2) * 100)));
      var dPct = Math.max(3, Math.min(100, Math.round(x.d * 100)));
      h += '<div class="wx-card' + hotCls + '">'
        + '<div class="wx-ch"><span>' + esc(x.name) + '</span><span class="wx-badge" style="background:' + lvCol + ';color:#fff">' + lvTxt + (top ? " " + sc.toFixed(2) : "") + '</span></div>'
        + '<div class="wx-meta">' + esc(x.seasonN) + ' · ' + esc(x.geo.terrainLabel || "") + (x.geo.coastal ? " · 沿海" : " · 内陆") + '</div>'
        + '<div class="wx-mrow"><span>气温 ' + x.temp + '℃</span><div class="wx-mtrack"><div class="wx-mfill" style="width:' + tPct + '%;background:' + tCol + '"></div></div><span></span></div>'
        + '<div class="wx-mrow"><span>降水 ' + x.rain + 'mm</span><div class="wx-mtrack"><div class="wx-mfill" style="width:' + rainPct + '%;background:#3f6ea8"></div></div><span>常年 ' + x.normal + '</span></div>'
        + '<div class="wx-mrow"><span>防灾 ' + Math.round(x.d * 100) + '%</span><div class="wx-mtrack"><div class="wx-mfill" style="width:' + dPct + '%;background:#2f7a4f"></div></div><span>旱情 ' + Math.round(x.dry * 100) + '%</span></div>'
        + '<div class="wx-meta">首要风险：' + (top ? '<b style="color:' + lvCol + '">' + esc(top.n) + "（" + top.score.toFixed(2) + "）</b>" : "无明显风险") + '</div>'
        + '</div>';
    });
    h += '</div>';
    return h;
  }
  function incCardHtml(G, W, inc) {
    var pi = playerInfo(G);
    if (!inc.known) {
      if (pi.prov === inc.p) {
        return '<div class="wx-sec"><div class="wx-h">' + esc(inc.p) + '有关地区反映出现灾情 <span class="wx-badge warn">尚未接到正式报告</span></div>'
          + '<div class="wx-note">基层尚未上报或报告仍在途中（可能迟报），目前无法掌握灾种、等级与伤亡情况。可等待正式报告，或由上级要求核实。</div></div>';
      }
      return "";
    }
    var kv = knownView(G, inc);
    var K = KIND[inc.k] || KIND.rain;
    var tl = timelineOf(G, inc);
    var h = '<div class="wx-sec" data-wx="' + esc(inc.id) + '">';
    h += '<div class="wx-h">' + esc(inc.p + " · " + K.n) + ' <span class="wx-badge ' + (kv.shownLv <= 2 ? "bad" : "warn") + '">' + esc(kv.shownLvN) + '</span>';
    if (kv.iq === "raw" && kv.completeness < 1) h += ' <span class="wx-badge warn">基层初报 · 完整度 ' + Math.round(kv.completeness * 100) + '%</span>';
    if (kv.misJudge) h += ' <span class="wx-badge bad">初判等级偏低，待核实</span>';
    if (inc.acts.verify || inc.acts.honest) h += ' <span class="wx-badge ok">已核实</span>';
    if (kv.late) h += ' <span class="wx-badge warn">迟报 ' + kv.delay + ' 个月</span>';
    h += '</div>';
    h += '<div class="wx-meta">受灾人口（' + (kv.iq === "raw" ? "初报口径" : "核实口径") + '）约 ' + kv.shownMv + ' 万人 · 转移安置 ' + (inc.tr || 0) + ' 万人 · 响应：' + esc(inc.resp ? RESP_N[inc.resp] : "尚未决定（属地按预案先期处置）") + (inc.respBy === "player" ? "（你决定）" : "") + '</div>';
    h += '<ul class="wx-tl">';
    tl.forEach(function (t, i) {
      var cls = i === tl.length - 1 ? "cur" : "on";
      if (t.ph > inc.ph) cls = "lock";
      h += '<li class="' + cls + '"><div class="wx-ph">' + esc(t.date) + ' · ' + esc(t.n) + '</div><div class="wx-pt">' + esc(t.head) + '</div><p class="wx-px">' + esc(t.text) + '</p></li>';
    });
    for (var p = tl.length; p < 8; p++) {
      var d = addMonth(inc.y, inc.m, p);
      h += '<li class="lock"><div class="wx-ph">预计 ' + esc(dateTxt(G, d.y, d.m)) + ' · ' + esc(PHASES[p].n) + '</div><p class="wx-px">随月份推进依次进入后续环节。</p></li>';
    }
    h += '</ul>';
    if (inc.acc) h += '<div class="wx-note"><b>责任调查：</b>' + esc((inc.acc.who ? inc.acc.who + "（" + inc.acc.post + "）" : "") + inc.acc.result) + (inc.acc.player ? "（你被追责）" : "") + '</div>';
    var acts = actsFor(G, inc);
    if (acts.length) {
      h += '<div class="wx-acts">';
      acts.forEach(function (a) {
        var oc = "HX.weather.actDom('" + a.k + "','" + esc(inc.id) + "'" + (a.opt ? "," + JSON.stringify(a.opt).replace(/"/g, "&quot;") : "") + ")";
        h += '<button type="button" class="wx-btn' + (a.ok ? " pri" : "") + '"' + (a.ok ? "" : " disabled") + ' title="' + esc(a.why || a.desc) + '" onclick="' + oc + '">' + esc(a.n) + '（耗 ' + a.cost + ' 精力）</button>';
      });
      h += '</div>';
      var why = acts.filter(function (a) { return !a.ok && a.why; }).map(function (a) { return a.why; });
      if (why.length) h += '<div class="wx-note">受限：' + esc(why.join("；")) + '</div>';
    }
    h += '</div>';
    return h;
  }
  function incTabHtml(G, W) {
    var pi = playerInfo(G);
    var h = '<div class="wx-sec"><div class="wx-h">你的职责</div><div class="wx-meta">'
      + esc("当前职务：" + pi.title + "（" + pi.tierN + "）· 属地：" + (pi.prov || "—") + (pi.city ? " · " + pi.city : "") + (pi.county ? " · " + pi.county : "")) + '<br>'
      + esc(dutyText(pi.tier)) + '</div></div>';
    var list = W.inc.slice().reverse();
    var shown = 0;
    list.forEach(function (inc) { var c = incCardHtml(G, W, inc); if (c) { h += c; shown++; } });
    if (!shown) h += '<div class="wx-empty">当前没有已掌握的进行中灾害。每月推进后，全国各省的气象风险与灾害处置会在这里更新。</div>';
    if (W.log.length) {
      h += '<div class="wx-sec"><div class="wx-h">近期动态</div><div class="wx-meta">' + W.log.slice(0, 8).map(function (x) { return esc(dateTxt(G, x.y, x.m) + " " + x.t); }).join("<br>") + '</div></div>';
    }
    return h;
  }
  function dutyText(tier) {
    if (tier === "town") return "乡镇职责：灾害信息报告（初报/续报）、先期处置与组织群众转移，重大灾情报请县级启动响应。";
    if (tier === "county") return "县级职责：核实灾情、启动本级响应、组织转移安置与现场救援，申请上级支援。";
    if (tier === "city") return "市级职责：决定市级响应等级、调度全市救援力量、组织转移安置与灾后恢复，请求省级支援。";
    if (tier === "prov") return "省级职责：协调全省资源，决定省级响应等级、调拨救灾物资、派出工作组、督促市县落实并开展责任调查。";
    return "中央职责：全国统筹，派出国家工作组、跨省调拨支援、督办问责，重大灾害决定一级响应。";
  }
  function histTabHtml(G, W) {
    var st = W.stat;
    var V = HX.viz || null;
    var byK = KIND_ORDER.map(function (k) { return { n: KIND[k].n, v: fin(st.byKind[k], 0) }; }).filter(function (x) { return x.v > 0; });
    var h = '<div class="wx-sec"><div class="wx-h">长期运行统计</div>';
    if (V) {
      h += V.stats([
        { n: "累计灾害", v: st.n + " 起", s: "迟报 " + st.lateN + " · 初判偏低 " + st.misN },
        { n: "启动响应", v: st.respN + " 起", s: "完成评估 " + st.evalN + " 起" },
        { n: "累计死亡 / 受伤", v: st.dead + " / " + st.inj + " 人", s: "转移安置 " + st.moved + " 万人" },
        { n: "责任问责 / 澄清正名", v: st.accN + " / " + st.clearN + " 起", s: "整改清单入档" }
      ]);
      if (byK.length) h += '<div style="margin:8px 0 2px;font-size:12px;color:var(--ink-3,#6b6455)">灾种分布（起）</div>' + V.bars(byK.map(function (x, i) { return { n: x.n, v: x.v, t: x.v + " 起", c: V.pal[i % V.pal.length] }; }), { unit: " 起" });
    } else {
      h += '<div class="wx-meta">累计灾害 <b>' + st.n + '</b> 起 · 其中迟报 <b>' + st.lateN + '</b> 起、初判偏低 <b>' + st.misN + '</b> 起 · 启动响应 <b>' + st.respN + '</b> 起 · 完成评估 <b>' + st.evalN + '</b> 起</div>'
        + '<div class="wx-meta">累计死亡 <b>' + st.dead + '</b> 人 · 受伤 <b>' + st.inj + '</b> 人 · 转移安置 <b>' + st.moved + '</b> 万人 · 责任调查问责 <b>' + st.accN + '</b> 起 · 澄清正名 <b>' + st.clearN + '</b> 起</div>'
        + '<div class="wx-meta">灾种分布：' + (byK.length ? byK.map(function (x) { return x.n + " " + x.v + " 起"; }).join(" · ") : "暂无") + '</div>';
    }
    h += '</div>';
    var hist = historyOf(G);
    if (!hist.length) return h + '<div class="wx-empty">还没有已记录的灾害历史。灾害的八个处置环节与结论会归档在这里，逐年可查。</div>';
    hist.slice(0, 10).forEach(function (inc) {
      var K = KIND[inc.k] || KIND.rain;
      var tl = timelineOf(G, inc);
      h += '<div class="wx-sec"><div class="wx-h">' + esc(dateTxt(G, inc.y, inc.m) + " · " + inc.p + " · " + K.n) + ' <span class="wx-badge">' + esc(lvTxt(inc.lv)) + '</span>'
        + (inc.resp ? ' <span class="wx-badge ok">' + esc(RESP_N[inc.resp]) + '</span>' : "") + '</div>';
      h += '<div class="wx-meta">受灾人口 ' + inc.mv + ' 万人 · 转移 ' + (inc.tr || 0) + ' 万人 · 死亡 ' + fin(inc.dead, 0) + ' 人 · 受伤 ' + fin(inc.inj, 0) + ' 人' + (inc.costWan ? ' · 列支 ' + Math.round(inc.costWan / 100) / 100 + ' 亿元' : "") + '</div>';
      h += '<ul class="wx-tl">';
      tl.forEach(function (t, i) {
        h += '<li class="' + (i === tl.length - 1 ? "cur" : "on") + '"><div class="wx-ph">' + esc(t.date) + ' · ' + esc(t.n) + '</div><div class="wx-pt">' + esc(t.head) + '</div></li>';
      });
      h += '</ul></div>';
    });
    return h;
  }
  function open() {
    var G = G_(); if (!G) return;
    if (typeof root.openScreen === "function") root.openScreen("weather");
    else { G.screen = "weather"; if (typeof root.render === "function") root.render(); }
  }
  function setTab(t) {
    var G = G_(); if (!G) return;
    var W = ensure(G);
    if (t !== "wx" && t !== "inc" && t !== "hist") t = "wx";
    W.ui.tab = t;
    if (typeof root.render === "function") root.render();
  }
  function canBack() { var G = G_(); if (!G || !G.wsim || !G.wsim.weather) return false; return G.wsim.weather.ui && G.wsim.weather.ui.tab !== "wx"; }
  function back() {
    var G = G_(); if (!G) return false;
    var W = ensure(G);
    if (W.ui.tab !== "wx") { W.ui.tab = "wx"; if (typeof root.render === "function") root.render(); return true; }
    return false;
  }
  function onPop() { if (!back()) { if (typeof root.closeScreen === "function") root.closeScreen(); } }
  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var W = ensure(G); if (!W) return "";
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("天气与应急管理", "九类气象灾害 · 季节与地理风险 · 八环节应急处置 · 分级职责", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var body = tabBar(W);
    if (W.ui.tab === "inc") body += incTabHtml(G, W);
    else if (W.ui.tab === "hist") body += histTabHtml(G, W);
    else body += wxTabHtml(G, W);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="wx-wrap">' + body + '</div></div></div></div>';
  }

  /* ============================================================
     十一、对接旧直播灾害生成（live.genDisaster 优先走这里：灾种与省份随季节/地理）
     ============================================================ */
  function liveEvent(G, r, year) {
    G = G || G_(); if (!G) return null;
    var names = provNames(G); if (!names.length) return null;
    var m = fin(G.month, 1);
    var cands = [];
    for (var i = 0; i < names.length; i++) {
      var wx = monthWx(G, names[i], fin(year, G.year), m);
      if (wx.top && wx.top.score >= 0.4) cands.push({ name: names[i], wx: wx });
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.wx.top.score - a.wx.top.score; });
    var rr = typeof r === "function" ? r : function () { return 0.5; };
    var topN = Math.min(4, cands.length);
    var c = cands[Math.min(topN - 1, Math.floor(Math.abs(fin(rr(), 0)) * topN) % topN)];
    var K = KIND[c.wx.top.k] || KIND.rain;
    var row = provRow(G, c.name);
    var pop = row ? fin(row.pop, 300) : 300;
    var d = c.wx.d;
    var moved = Math.max(0.2, r1(pop * (0.004 + Math.abs(fin(rr(), 0)) * 0.01) * (1.1 - 0.3 * d)));
    var sc = c.wx.top.score;
    var lv = sc >= 1.1 ? 2 : (sc >= 0.75 ? 3 : 4);
    var fake = { id: "", p: c.name, k: K.k, lv: lv, rlv: lv, mv: moved, tr: r1(moved * 0.8), rep: { d: 0, c: 1, mis: 0 }, acts: {}, defD: d };
    var casF = r3(clamp(1.1 - 0.35 * d, 0.55, 1.1) * (K.cfk || 1));
    return {
      kind: "disaster", img: K.img, cat: "breaking", outlet: "hqss",
      title: liveTitle(fake), sub: "突发 · " + c.name + " · 现场持续更新", place: c.name,
      disaster: { prov: c.name, kind: K.n, isFlood: !!K.isFlood, moved: moved, casFactor: casF, lv: lv, rlv: lv },
      stages: liveStages(G, fake, c.wx.geo),
      total: 3,
      result: {
        head: "后续结果", text: c.name + "遭遇" + K.n + "，险情总体趋缓，转移群众得到安置；灾后恢复与总结启动。",
        facts: [{ k: "地区", v: c.name }, { k: "灾种", v: K.n }, { k: "受灾人口", v: moved + " 万人" }],
        news: { cat: "breaking", title: c.name + K.n + "趋缓：转移群众得到安置，重建与总结启动", sub: "突发灾害追踪报道", body: [c.name + "遭遇" + K.n + "，紧急转移安置 " + moved + " 万人。", "目前险情总体趋缓，卫生防疫、房屋鉴定与农业补种陆续展开。", "此次灾害暴露的短板已列入整改清单，相关重建支出将体现在来年财政预算中。"], outlet: "hqss", importance: 3, img: K.img, ticker: true, facts: [{ k: "地区", v: c.name }, { k: "转移安置", v: moved + " 万人" }] }
      }
    };
  }

  /* ============================================================
     十二、调度（HX.wtime provider）
     ============================================================ */
  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        out.push({
          key: "wx:month:" + Y + ":" + mm, at: ms(Y, mm, 4, 6, 0),
          label: Y + "年" + mm + "月天气与灾害应急推进",
          fn: function (G, t, c) { monthTick(G, c); }
        });
      })(m);
    }
  }
  function registerProviders() {
    var wt = root.HX && root.HX.wtime; if (!wt) return false;
    wt.register(function (t0, t1) {
      var out = [], y1 = new Date(t0).getUTCFullYear(), y2 = new Date(t1).getUTCFullYear();
      for (var Y = y1 - 1; Y <= y2 + 1; Y++) buildYearTasks(Y, out);
      return out;
    });
    return true;
  }

  HX.weather = {
    KIND: KIND, KIND_ORDER: KIND_ORDER, PHASES: PHASES, LV_N: LV_N, RESP_N: RESP_N, SEASON_N: SEASON_N,
    ensure: ensure, monthTick: monthTick, spawn: spawn, advanceOne: advanceOne, incOf: incOf,
    geoOf: geoOf, defenseOf: defenseOf, monthWx: monthWx, provWx: provWx, wxAll: wxAll, seasonOf: seasonOf, kindScore: kindScore,
    playerInfo: playerInfo, actsFor: actsFor, act: act, actDom: actDom, knownView: knownView,
    phaseText: phaseText, timelineOf: timelineOf, overviewOf: overviewOf, historyOf: historyOf,
    open: open, setTab: setTab, canBack: canBack, back: back, onPop: onPop, screenHtml: screenHtml,
    liveEvent: liveEvent, selfTest: selfTest, dutyText: dutyText,
    _spawn: spawn, _advance: function (G, inc, n) {
      G = G || G_(); var W = ensure(G); if (!inc) return null;
      var base = ymOf(inc.y, inc.m);
      for (var i = 0; i < fin(n, 1); i++) { var t = addMonth(inc.y, inc.m, inc.ph + 1); advanceOne(G, W, inc, t.y, t.m, ymOf(t.y, t.m)); if (inc.ph >= 8) break; }
      return inc;
    },
    _applyResponse: applyResponse, _syncRespFromLive: syncRespFromLive, _ensureLive: ensureLive,
    _spawnMonth: spawnMonth, _decideAccountability: decideAccountability, _liveOfWx: liveOfWx, _prune: pruneW
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
