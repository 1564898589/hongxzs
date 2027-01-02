(function (root) {
  "use strict";
  /* HX.society —— 真实社会生态：年度社会生活日历（14 项）、春节全社会状态、普通市民连续生活轨迹、
     学校与医院实体名录及月度运行、教育医疗缺口 → 新闻 → 政府督查/会议议题联动（世界生态升级 阶段三）
     原则：
     1) 不另建平行底账：人口/财政/发展水平一律读既有省账本（juris.prov 行 pop/gdp/dims/ledger），
        家户抽样挂 HX.hh，新闻走 HX.news，督查/议题走 HX.gov，调度挂 HX.wtime；
     2) 节日不是一条新闻：每个节令产出社会活动与量化状态（出行/消费/旅游/开工率/学校状态/农忙/招聘/结算），
        春节额外产出完整「国家进入另一种生活状态」对象（客流、企业放假、消费旅游、走访慰问、文化活动、NPC 团聚）；
     3) 市民轨迹稳定抽样：14 位市民 ID 固定，跨月连续记录上班/下班/休息/购物/看病/上学/结婚/生育/养老/搬家/失业/创业/退休；
     4) 学校/医院按省生成实体名录，数据随人口、财政、发展水平与月份节令变化，有界存档。 */

  if (!root.HX) root.HX = {};
  var HX = root.HX;

  function G_() { return root.G || null; }
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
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
  function rngFrom(seedStr) {
    var s = (h32(seedStr) || 1) >>> 0;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }
  function curAbsY(G) {
    try { if (root.absYear) return root.absYear(); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(G && G.year, 1) - 1;
  }
  function ymOf(y, m) { return fin(y, 0) * 12 + fin(m, 1); }
  function shortProv(name) { return String(name || "").replace(/(省|市|自治区|特别行政区|区)$/, ""); }
  function provRows(G) {
    try { return ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function provRowByName(G, name) {
    var rs = provRows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    return null;
  }
  function playerProv(G) {
    try {
      if (G.place2 && G.place2.prov) return G.place2.prov;
      if (root.WORLD && root.WORLD.province) return root.WORLD.province;
      var prs = provRows(G);
      for (var i = 0; i < prs.length; i++) if (prs[i].self) return prs[i].name;
    } catch (e) { }
    var r = provRows(G);
    return r[0] ? r[0].name : "";
  }

  /* ============================================================
     一、年度社会生活日历（14 项）
     ============================================================ */
  var CAL14 = [
    { id: "yuandan", n: "元旦", months: [1], nm: [], act: "公历新年，机关企业值班轮休，跨年消费与短途出行增多" },
    { id: "chunyun", n: "春运和节日出行高峰", months: [1, 2], nm: [1], act: "节前节后客流叠加，铁路加开临客、公路民航加密，返乡与返程高峰持续" },
    { id: "chunjie", n: "春节", months: [2], nm: [], act: "企业放假停工、人口大规模返乡流动、商业消费与旅游升温、困难群众走访慰问、各地举办文化活动、家庭团聚" },
    { id: "yuanxiao", n: "元宵节", months: [2], nm: [2], act: "灯会庙会、猜灯谜、吃汤圆，夜间消费与文化场馆人气上升" },
    { id: "kaixue", n: "学校开学季", months: [2, 8, 9], nm: [2, 9], act: "中小学开学上课、新生入学、教材与校车保障、校园周边交通与租房升温" },
    { id: "qingming", n: "清明节", months: [4], nm: [4], act: "返乡祭扫出行增加，鲜花与祭扫用品热销，林区防火巡查加强" },
    { id: "laodong", n: "劳动节", months: [5], nm: [5], act: "小长假旅游出行与消费升温，重点行业安全生产检查加强" },
    { id: "nongmang", n: "农忙季", months: [5, 10], nm: [5, 10], act: "夏收夏种与秋收秋种，农机跨区作业，农资与粮食收购市场活跃" },
    { id: "duanwu", n: "端午节", months: [6], nm: [6], act: "包粽子、赛龙舟等民俗活动开展，短途旅游与餐饮消费增加" },
    { id: "biye", n: "毕业季", months: [6, 7], nm: [6], act: "高校毕业生离校求职，校园招聘与租房市场升温，家庭聚餐送别" },
    { id: "zhaopin", n: "招聘季", months: [3, 10], nm: [3, 10], act: "春季与秋季招聘会密集举办，企业招工与失业人员求职集中" },
    { id: "zhongqiu", n: "中秋节", months: [9], nm: [9], act: "家庭团圆赏月、月饼消费与短途探亲出行增加" },
    { id: "guoqing", n: "国庆节", months: [10], nm: [10], act: "七天长假旅游出行高峰，重点景区客流与消费大幅上升，值班值守与安全生产并重" },
    { id: "nianzhong", n: "年终结算", months: [11, 12], nm: [12], act: "企业年终结算与奖金发放，财政年终对账，根治欠薪排查与困难帮扶" }
  ];
  var CAL_EFF = {
    yuandan: { travel: 10, consume: 12, tourism: 8, work: 0.97 },
    chunyun: { travel: 55, consume: 8, tourism: 12 },
    chunjie: { travel: 20, consume: 42, tourism: 22, work: 0.68, visit: true, culture: true, reunion: true, spring: true },
    yuanxiao: { travel: 8, consume: 10, tourism: 10, culture: true },
    kaixue: { travel: 15, consume: 8, school: "开学" },
    qingming: { travel: 18, consume: 6, tourism: 10 },
    laodong: { travel: 28, consume: 18, tourism: 30, work: 0.90 },
    nongmang: { travel: 6, consume: 4, farm: true },
    duanwu: { travel: 10, consume: 10, tourism: 12, culture: true },
    biye: { travel: 10, consume: 6, jobs: true, school: "毕业" },
    zhaopin: { travel: 4, consume: 4, jobs: true },
    zhongqiu: { travel: 12, consume: 12, tourism: 12, culture: true },
    guoqing: { travel: 48, consume: 32, tourism: 48, work: 0.88 },
    nianzhong: { travel: 10, consume: 10, work: 0.96, settle: true }
  };
  function calDef(id) {
    for (var i = 0; i < CAL14.length; i++) if (CAL14[i].id === id) return CAL14[i];
    return null;
  }

  /* ============================================================
     二、状态
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var S = G.wsim.soc;
    if (!S || typeof S !== "object" || Array.isArray(S)) S = G.wsim.soc = {};
    if (typeof S.seq !== "number" || isNaN(S.seq)) S.seq = 0;
    if (typeof S.ym !== "number" || isNaN(S.ym)) S.ym = 0;
    if (!Array.isArray(S.calHist)) S.calHist = [];
    if (!S.cur || typeof S.cur !== "object" || Array.isArray(S.cur)) S.cur = null;
    if (!Array.isArray(S.citizens)) S.citizens = [];
    S.citizens.forEach(function (ct) { if (ct && !Array.isArray(ct.life)) ct.life = []; });
    if (!Array.isArray(S.schools)) S.schools = [];
    if (!Array.isArray(S.hospitals)) S.hospitals = [];
    if (!S.gaps || typeof S.gaps !== "object" || Array.isArray(S.gaps)) S.gaps = {};
    if (!Array.isArray(S.gapTop)) S.gapTop = [];
    if (!S.gapLast || typeof S.gapLast !== "object" || Array.isArray(S.gapLast)) S.gapLast = {};
    if (!Array.isArray(S.gapNews)) S.gapNews = [];
    if (!Array.isArray(S.events)) S.events = [];
    if (!S.spring || typeof S.spring !== "object" || Array.isArray(S.spring)) S.spring = null;
    if (typeof S.provSig !== "string") S.provSig = "";
    if (!S.stat || typeof S.stat !== "object" || Array.isArray(S.stat)) S.stat = {};
    ["months", "newsN", "visitsN", "cultureN", "gapN", "accN", "pubN", "reunionN", "calN"].forEach(function (k) {
      if (typeof S.stat[k] !== "number" || isNaN(S.stat[k])) S.stat[k] = 0;
    });
    if (!S.ui || typeof S.ui !== "object" || Array.isArray(S.ui)) S.ui = { tab: "cal", prov: "", cid: "" };
    if (!S.ui.tab) S.ui.tab = "cal";
    if (!S.ui.prov) S.ui.prov = playerProv(G);
    if (typeof S.ui.cid !== "string") S.ui.cid = "";
    return S;
  }

  function pushEvent(S, ctx, type, prov, text) {
    var yy = fin(ctx.year, 0);
    try { if (yy >= 1 && yy < 1900 && typeof root.absYearOf === "function") yy = root.absYearOf(yy); } catch (e) { }
    S.events.push({ ym: ctx.ym, y: yy, m: ctx.month, t: type, p: prov || "", x: String(text || "").slice(0, 180) });
    if (S.events.length > 40) S.events.shift();
  }

  /* ============================================================
     三、日历状态（纯计算）
     ============================================================ */
  function buildCal(G, y, m, ctx) {
    var items = [], ids = [], names = [];
    for (var i = 0; i < CAL14.length; i++) {
      var def = CAL14[i];
      if (def.months.indexOf(m) < 0) continue;
      items.push({ id: def.id, n: def.n, act: def.act });
      ids.push(def.id); names.push(def.n);
    }
    var st = {
      travel: 100, consume: 100, tourism: 100, work: 1, school: "学期中",
      farm: false, jobs: false, settle: false, visit: false, culture: false, reunion: false, spring: false
    };
    items.forEach(function (it) {
      var e = CAL_EFF[it.id] || {};
      st.travel += fin(e.travel, 0); st.consume += fin(e.consume, 0); st.tourism += fin(e.tourism, 0);
      if (e.work !== undefined) st.work = r2(st.work * e.work);
      if (e.school) st.school = e.school;
      if (e.farm) st.farm = true;
      if (e.jobs) st.jobs = true;
      if (e.settle) st.settle = true;
      if (e.visit) st.visit = true;
      if (e.culture) st.culture = true;
      if (e.reunion) st.reunion = true;
      if (e.spring) st.spring = true;
    });
    st.school = (m === 1 || m === 7) ? "放假" : st.school;
    return { ay: ctx.ay, y: y, m: m, ym: ctx.ym, items: items, ids: ids, names: names, st: st };
  }
  /* 读取/计算某年某月的日历状态（不改 G，供界面与探针查询） */
  function calOf(G, y, m) {
    G = G || G_(); if (!G) return null;
    var S = ensure(G);
    var ay = fin(G.startYear, 2000) + fin(y, 1) - 1;
    var ym = ymOf(y, m);
    if (S && S.cur && S.cur.ym === ym) return S.cur;
    for (var i = S.calHist.length - 1; i >= 0; i--) if (S.calHist[i] && S.calHist[i].ym === ym) return S.calHist[i];
    return buildCal(G, y, m, { ay: ay, ym: ym });
  }

  /* ============================================================
     四、学校与医院实体名录（按省，随人口/财政/发展水平生成）
     ============================================================ */
  var SCHOOL_KINDS = [
    { k: "primary", n: "小学", share: 0.072, ratio: 17.0, short: "第一小学" },
    { k: "junior", n: "初中", share: 0.038, ratio: 14.5, short: "实验初级中学" },
    { k: "senior", n: "高中", share: 0.026, ratio: 13.0, short: "第一中学" },
    { k: "voc", n: "职业院校", share: 0.014, ratio: 15.0, short: "职业技术学院" }
  ];
  var HOSP_KINDS = [
    { k: "general", n: "综合医院", share: 0.52, short: "第一人民医院" },
    { k: "tcm", n: "中医院", share: 0.26, short: "中医院" },
    { k: "local", n: "基层医疗机构", share: 0.22, short: "第二人民医院" }
  ];
  var GRADE_NAME = ["一级", "二级乙等", "二级甲等", "三级乙等", "三级甲等"];
  var LEVEL_NAME = { 1: "基础达标", 2: "优质", 3: "示范" };

  function provDev(row) {
    var d = (row && row.dims) || {};
    return {
      live: clamp(fin(d.livelihood, 50), 5, 95),
      econ: clamp(fin(d.economy, 50), 5, 95),
      pop: Math.max(5, fin(row && row.pop, 100)),
      rev: fin(row && row.ledger && row.ledger.revenue, 0)
    };
  }

  function makeSchool(G, row, prov, i) {
    var def = SCHOOL_KINDS[i];
    var seed = fin(G.seed, 0);
    var r = rngFrom(seed + "|sch|" + prov + "|" + i);
    var v = provDev(row);
    var sp = shortProv(prov);
    var students = Math.round(v.pop * 10000 * def.share * (0.9 + r() * 0.2));
    var capacity = Math.round(students * (0.78 + v.live * 0.0022 + r() * 0.12));
    var teachers = Math.max(3, Math.round(students / (def.ratio - 1.5 + v.live * 0.045 + r() * 3)));
    var revPC = v.rev > 0 ? v.rev / Math.max(1, v.pop) : 0;
    var funding = Math.round(clamp(4600 + v.live * 120 + v.econ * 35 + clamp(revPC * 0.012, -500, 900) + r() * 900, 3000, 26000));
    var score = v.live * 0.5 + v.econ * 0.25 + funding / 1400;
    var lvl = score >= 52 ? 3 : (score >= 46 ? 2 : 1);
    return {
      id: "sc:" + prov + ":" + i, prov: prov, name: sp + def.short, kind: def.k, kindName: def.n,
      level: lvl, levelName: LEVEL_NAME[lvl],
      students: students, capacity: capacity, teachers: teachers, ratio: r2(students / Math.max(1, teachers)),
      funding: funding, rate: Math.round(clamp(70 + v.live * 0.28 + r() * 10, 68, 99)),
      admit: 0, grad: 0, transfers: 0, status: "学期中",
      build: (capacity < students && r() < 0.55) ? "扩建中" : "正常", updatedYm: 0
    };
  }
  function buildSchools(G, S, names) {
    var rows = provRows(G), map = {};
    rows.forEach(function (r) { map[r.name] = r; });
    var out = [];
    names.forEach(function (pn) {
      for (var i = 0; i < SCHOOL_KINDS.length; i++) out.push(makeSchool(G, map[pn] || {}, pn, i));
    });
    S.schools = out;
  }

  function makeHospital(G, row, prov, i) {
    var def = HOSP_KINDS[i];
    var seed = fin(G.seed, 0);
    var r = rngFrom(seed + "|hosp|" + prov + "|" + i);
    var v = provDev(row);
    var sp = shortProv(prov);
    var totalTarget = v.pop * 22; /* 2.2 张/千人 */
    var rate = clamp(0.74 + (v.live - 40) / 60 * 0.42 + r() * 0.26, 0.55, 1.35);
    var beds = Math.max(8, Math.round(totalTarget * rate * def.share));
    var doctors = Math.max(2, Math.round(beds * (0.24 + r() * 0.12)));
    var nurses = Math.max(3, Math.round(beds * (0.42 + r() * 0.16)));
    var gradeIdx = clamp(Math.floor((v.live * 0.6 + v.econ * 0.4 - 38) / 8), 0, 4);
    var baseOut = Math.round(beds * 7.2 * (0.9 + r() * 0.4));
    var fee = Math.round(clamp(150 + v.econ * 3.1 + v.live * 0.6 + r() * 90, 120, 700));
    var insurance = Math.round(clamp(50 + v.live * 0.36 + r() * 6, 40, 92));
    var util = clamp(0.70 + v.live * 0.0032 + r() * 0.18, 0.55, 1.18);
    return {
      id: "hp:" + prov + ":" + i, prov: prov, name: sp + def.short, kind: def.k, kindName: def.n,
      grade: GRADE_NAME[gradeIdx], gradeIdx: gradeIdx,
      beds: beds, doctors: doctors, nurses: nurses, baseOut: baseOut, out: baseOut,
      inpatient: Math.round(beds * util), fee: fee, insurance: insurance, util: r2(util),
      build: (beds < totalTarget * def.share && r() < 0.5) ? "扩建中" : "正常",
      accidents: 0, publicEv: 0, updatedYm: 0
    };
  }
  function buildHospitals(G, S, names) {
    var rows = provRows(G), map = {};
    rows.forEach(function (r) { map[r.name] = r; });
    var out = [];
    names.forEach(function (pn) {
      for (var i = 0; i < HOSP_KINDS.length; i++) out.push(makeHospital(G, map[pn] || {}, pn, i));
    });
    S.hospitals = out;
  }

  /* ============================================================
     五、普通市民稳定抽样（14 位，跨月连续生活轨迹）
     ============================================================ */
  var SUR = ["陈", "林", "周", "吴", "郑", "许", "何", "罗", "宋", "谢", "唐", "韩", "沈", "顾"];
  var GN = ["建国", "秀英", "志强", "丽华", "文博", "晓燕", "国强", "桂兰", "明远", "小梅", "振华", "春生", "海燕", "子涵", "永平", "玉兰", "俊杰", "静怡", "德明", "红梅"];
  var JOBS_C = [
    { n: "工厂工人", tier: "工薪", pay: 5200 },
    { n: "外卖骑手", tier: "灵活", pay: 4800 },
    { n: "中学教师", tier: "事业", pay: 6800 },
    { n: "护士", tier: "事业", pay: 6200 },
    { n: "基层公务员", tier: "事业", pay: 6000 },
    { n: "个体店主", tier: "个体", pay: 7000 },
    { n: "技术员", tier: "工薪", pay: 8200 },
    { n: "农民", tier: "务农", pay: 3400 },
    { n: "建筑工人", tier: "工薪", pay: 5600 },
    { n: "超市店员", tier: "灵活", pay: 3800 },
    { n: "出租车司机", tier: "灵活", pay: 5400 },
    { n: "退休职工", tier: "退休", pay: 3200 },
    { n: "在读大学生", tier: "在读", pay: 1500 },
    { n: "厨师", tier: "个体", pay: 6000 }
  ];
  var JOBS_WORK = JOBS_C.slice(0, 12);
  var CIT_N = 14;

  function makeCitizens(G, S, names) {
    var seed = fin(G.seed, 0);
    var rows = provRows(G), map = {};
    rows.forEach(function (r) { map[r.name] = r; });
    var out = [];
    for (var i = 0; i < CIT_N; i++) {
      var r = rngFrom(seed + "|ct|" + i);
      var prov = names[(i * 2 + (h32(seed + "|ctp|" + i) % 2)) % names.length];
      var homeProv = (h32(seed + "|cth|" + i) % 10 < 3) ? prov : names[h32(seed + "|cthome|" + i) % names.length];
      var row = map[prov] || {};
      var v = provDev(row);
      var jd = JOBS_C[i % JOBS_C.length];
      var age = 22 + (h32(seed + "|cta|" + i) % 44);
      var income = Math.round(jd.pay * (0.60 + v.econ / 100 * 0.75) * (0.9 + r() * 0.2));
      var state = jd.tier === "在读" ? "在读" : (jd.tier === "退休" ? "退休" : "在职");
      if (state === "在读" && age > 23) age = 20 + (i % 3);
      var married = age >= 26 && r() < 0.7;
      var children = married ? (r() < 0.75 ? 1 + (r() < 0.4 ? 1 : 0) : 0) : 0;
      var housing = jd.tier === "务农" ? "农村自建房" : (r() < 0.5 ? "自有住房" : (r() < 0.78 ? "租房" : "单位宿舍"));
      var name = SUR[i % SUR.length] + GN[(i * 3 + (h32(seed + "|ctn|" + i) % GN.length)) % GN.length];
      out.push({
        id: "ct" + (i + 1), name: name, gender: i % 2 ? "女" : "男", age: age,
        prov: prov, homeProv: homeProv, jobName: jd.n, tier: jd.tier, income: income,
        state: state, married: married, children: children, elder: r() < 0.35,
        housing: housing, life: [], trail: [{ ym: 0, y: fin(G.year, 1), m: fin(G.month, 1), t: "", a: "抽样建档：" + prov + "，" + age + "岁，" + jd.n + "，月收入约 " + income + " 元" }]
      });
    }
    S.citizens = out;
  }

  function bootstrap(G, S) {
    var names = provRows(G).map(function (r) { return r.name; });
    if (!names.length) return;
    var sig = names.slice().sort().join("|");
    if (S.provSig !== sig || !S.schools.length || !S.hospitals.length || S.citizens.length !== CIT_N) {
      S.provSig = sig;
      buildSchools(G, S, names);
      buildHospitals(G, S, names);
      if (S.citizens.length !== CIT_N) makeCitizens(G, S, names);
    }
  }

  function pick(arr, h) { return arr[h % arr.length]; }
  function dailyAct(ct, h) {
    if (ct.state === "在读") return pick(["上课", "去图书馆复习", "和同学打球", "在食堂兼职", "准备考试"], h);
    if (ct.state === "失业") return pick(["去劳务市场找活", "在家投简历", "打零工", "去社区问就业帮扶", "在招聘栏前看了半天"], h);
    if (ct.state === "退休") return pick(["早起买菜", "在小区下棋", "带孙辈", "去公园锻炼", "和老同事喝茶"], h);
    if (ct.jobName === "外卖骑手") return pick(["跑了一整天单", "雨天送餐摔了一跤", "休息半天", "早晚高峰连轴转"], h);
    if (ct.jobName === "农民") return pick(["下地干活", "去镇上买化肥", "农闲在家修农具", "去集市卖菜"], h);
    if (ct.jobName === "个体店主") return pick(["守店到晚上", "进货盘点", "给老顾客送货", "算这个月的流水"], h);
    if (ct.jobName === "中学教师" || ct.jobName === "护士") return pick(["上班", "下班回家", "值夜班", "休息", "去超市购物", "陪家人"], h);
    return pick(["上班", "下班回家", "休息", "去超市购物", "陪家人吃饭", "接送孩子", "加班到晚上", "去菜市场买菜", "逛公园"], h);
  }

  function citizenTick(G, S, cal, c) {
    var ym = ymOf(c.year, c.month), m = c.month, seed = fin(G.seed, 0);
    var ayC = fin(c.ay, 0) || (typeof root.absYearOf === "function" ? root.absYearOf(c.year) : c.year);
    var rows = provRows(G), rmap = {};
    rows.forEach(function (r) { rmap[r.name] = r; });
    function has(id) { return cal.ids.indexOf(id) >= 0; }
    var isCJ = has("chunjie"), isCY = has("chunyun"), isYX = has("yuanxiao"), isQM = has("qingming");
    var isLD = has("laodong"), isDW = has("duanwu"), isZQ = has("zhongqiu"), isGQ = has("guoqing");
    var isKX = has("kaixue"), isBY = has("biye"), isZP = has("zhaopin"), isNM = has("nongmang"), isNZ = has("nianzhong");
    S.citizens.forEach(function (ct) {
      var row = rmap[ct.prov] || rows[0] || {};
      var v = provDev(row);
      var econ = v.econ;
      var h = h32(seed + "|ctm|" + ct.id + "|" + ym);
      var acts = [], tag = "";
      if (m === 1) {
        ct.age = fin(ct.age, 30) + 1;
        var rr = rngFrom(seed + "|ctinc|" + ct.id + "|" + c.year);
        ct.income = Math.max(800, Math.round(ct.income * (1 + (econ - 50) * 0.0018 + (rr() - 0.5) * 0.04)));
      }
      /* 生命周期事件（互斥主事件） */
      if (ct.state === "在职" && ct.age >= 60) {
        ct.state = "退休"; ct.jobName = "退休职工"; ct.tier = "退休";
        ct.income = Math.max(1400, Math.round(ct.income * 0.55));
        acts.push("到了退休年龄，办完手续开始领养老金"); tag = "retire";
      } else if (ct.state === "在读" && ct.age >= 22 && isBY) {
        var jd = JOBS_WORK[(h >>> 2) % JOBS_WORK.length];
        ct.state = "在职"; ct.jobName = jd.n; ct.tier = jd.tier;
        ct.income = Math.round(jd.pay * (0.6 + econ / 100 * 0.75));
        acts.push("大学毕业，参加毕业典礼，入职成为" + jd.n); tag = "grad";
      } else if (ct.state === "在职" && (h % 170) === 0) {
        ct.state = "失业"; acts.push("单位裁员，暂时失业，开始领失业保险金"); tag = "unemp";
      } else if (ct.state === "失业" && isZP && ((h >>> 3) % 3) === 0) {
        var jd2 = JOBS_WORK[(h >>> 5) % JOBS_WORK.length];
        ct.state = "在职"; ct.jobName = jd2.n; ct.tier = jd2.tier;
        ct.income = Math.round(jd2.pay * (0.6 + econ / 100 * 0.75));
        acts.push("参加招聘会，重新找到工作：" + jd2.n); tag = "rejob";
      } else if (ct.state === "在职" && ct.age >= 28 && ct.age <= 50 && (h % 230) === 0) {
        ct.jobName = "个体店主"; ct.tier = "个体"; ct.income = Math.round(ct.income * 1.25);
        acts.push("辞职创业，在" + ct.prov + "开了一家小店"); tag = "startup";
      } else if (!ct.married && ct.age >= 24 && ct.age <= 38 && (h % 150) === 0) {
        ct.married = true; acts.push("登记结婚，办了几桌酒席"); tag = "marry";
      } else if (ct.married && ct.children < 3 && ct.age >= 25 && ct.age <= 42 && (h % 110) === 0) {
        ct.children++; acts.push("家里添了孩子，取名" + SUR[h % SUR.length] + GN[(h >>> 4) % GN.length]); tag = "birth";
      } else if ((h % 190) === 0) {
        var oldH = ct.housing;
        ct.housing = oldH === "租房" ? "自有住房（贷款）" : (oldH === "农村自建房" ? "镇上商品房" : "租房");
        acts.push("搬家了，从" + oldH + "搬到" + ct.housing); tag = "move";
      }
      /* 节令社会活动 */
      if (isCY && m === 1 && ct.homeProv !== ct.prov) acts.push("春运抢票，准备回" + ct.homeProv + "过年");
      if (isCJ) {
        if (ct.homeProv !== ct.prov) acts.push("回" + ct.homeProv + "与家人团聚过年，坐了" + ((h & 1) ? "高铁" : "长途汽车"));
        else acts.push("在" + ct.prov + "和家人吃年夜饭、走亲戚拜年");
        if (ct.age >= 30 && ct.children > 0) acts.push("给孩子发了压岁钱，年货花了约" + (600 + (h % 9) * 100) + "元");
      }
      if (isYX) acts.push("元宵节" + pick(["看花灯", "吃汤圆", "逛庙会"], h));
      if (isQM) acts.push("清明回老家祭扫，路上堵了" + (1 + h % 3) + "小时");
      if (isLD) acts.push("五一" + ((h % 3) === 0 ? "值班" : "带家人去附近景区玩了一天"));
      if (isDW) acts.push("端午" + ((h & 1) ? "看龙舟赛" : "在家包粽子"));
      if (isZQ) acts.push("中秋与家人吃团圆饭、赏月");
      if (isGQ) acts.push("国庆" + ((h % 3) === 0 ? "值班两天" : "出门旅游，景区人很多"));
      if (isKX) {
        if (ct.state === "在读") acts.push("开学返校，交了学费和住宿费");
        else if (ct.children > 0) acts.push("开学季，给孩子交学费、买教材");
      }
      if (isZP && ct.state !== "失业" && ct.state !== "退休" && !tag) acts.push("招聘季，看了看市场上的岗位");
      if (isNM) {
        if (/农民/.test(ct.jobName)) acts.push("农忙抢收抢种，天不亮就下地");
        else acts.push("农忙季，菜市场的菜价有涨有落");
      }
      if (isNZ) {
        if (ct.state === "在职") acts.push("年终结算，发了年终奖约" + (1000 + (h % 12) * 300) + "元");
        else if (ct.tier === "个体") acts.push("年末结账，盘完一年的流水");
        else acts.push("年底算账，盘算这一年的开销");
      }
      if (ct.state === "退休" && ct.age >= 70 && (h % 120) === 0) acts.push("在社区养老服务站做理疗，和老伙计下棋");
      if ((h % 28) === 0) acts.push("感冒发烧去" + ct.prov + "医院看门诊，自付" + (60 + h % 140) + "元");
      if (ct.age >= 65 && (h % 24) === 0) acts.push("去医院复查高血压，医保报销后自付" + (40 + h % 90) + "元");
      acts.push(dailyAct(ct, (h >>> 6)));
      if (tag) {
        if (!Array.isArray(ct.life)) ct.life = [];
        ct.life.push({ ym: ym, y: ayC, m: m, t: tag, a: acts[0] });
        if (ct.life.length > 16) ct.life.shift();
      }
      ct.trail.push({ ym: ym, y: ayC, m: m, t: tag, a: acts.slice(0, 4).join("；") });
      if (ct.trail.length > 30) ct.trail.splice(0, ct.trail.length - 30);
    });
  }

  /* ============================================================
     六、春节全社会状态
     ============================================================ */
  var CULT_ACTS = ["新春灯会", "庙会", "社火巡游", "舞龙舞狮", "戏曲惠民演出", "非遗市集", "年画展", "乡村春晚", "书法家送福", "迎春花市"];
  function buildSpring(G, S, cal, ctx) {
    var seed = fin(G.seed, 0), ay = ctx.ay;
    var prs = provRows(G);
    function h(k) { return h32(seed + "|cj|" + k + "|" + ay); }
    var totPop = 0; prs.forEach(function (r) { totPop += Math.max(1, fin(r.pop, 50)); });
    /* 人次口径：全国跨区域流动量 = 常住人口 × 人均出行次数（4.2–6.1 人次/人），公路约 84%、铁路 7–9%、民航 2%，其余为水运等 */
    var flowYi = Math.max(1, Math.round(totPop * (4.2 + (h("flow") % 20) / 10) / 10000 * 10) / 10);
    var railYi = Math.round(flowYi * (0.07 + (h("rail") % 20) / 1000) * 10) / 10;
    var roadYi = Math.round(flowYi * 0.84 * 10) / 10;
    var airYi = Math.round(flowYi * 0.02 * 10) / 10;
    var otherYi = Math.max(0, Math.round((flowYi - railYi - roadYi - airYi) * 10) / 10);
    var firmsClosed = 28 + (h("firm") % 16);
    var workFactor = r2(1 - firmsClosed / 100 * 0.62);
    var consumeBoost = 26 + (h("cons") % 14);
    var tourismBoost = 20 + (h("tour") % 16);
    var H = (root.HX && root.HX.hh && root.HX.hh.ensure) ? root.HX.hh.ensure(G) : null;
    var leaders = [];
    (G.leadership || []).forEach(function (l) { if (l && l.npc && l.npc.name) leaders.push({ post: l.post, name: l.npc.name }); });
    var visits = [], visitWan = 0, visitFund = 0;
    prs.forEach(function (row) {
      var hh = null;
      if (H && H.prov && H.prov[row.name] && H.prov[row.name].samples && H.prov[row.name].samples.length) {
        var ss = H.prov[row.name].samples.slice().sort(function (a, b) { return fin(a.income, 0) - fin(b.income, 0); });
        hh = ss[0];
      }
      var ld = leaders.length ? leaders[h("ld" + row.name) % leaders.length] : { post: "当地负责同志", name: "慰问组" };
      var amt = 300 + (h("amt" + row.name) % 6) * 100;
      var wan = 1 + (h("wan" + row.name) % 3);
      visits.push({ prov: row.name, leader: ld.name, post: ld.post, household: hh ? hh.name : (row.name + "困难群众家庭"), amount: amt, wan: wan });
      visitWan += wan;
      visitFund += wan * 10000 * amt;
      if (hh) { try { hh.note = "春节收到走访慰问金 " + amt + " 元"; } catch (e) { } }
    });
    var culture = [];
    prs.forEach(function (row) {
      var nm = CULT_ACTS[h("cul" + row.name) % CULT_ACTS.length];
      culture.push({ prov: row.name, name: nm, place: row.name + "主会场及重点街区" });
    });
    var npcs = (G.world && G.world.npcs) || [];
    var alive = [];
    for (var i = 0; i < npcs.length; i++) { var n = npcs[i]; if (n && n.alive !== false && n.status === "active" && n.name) alive.push(n); }
    var reunionN = Math.round(alive.length * (0.28 + (h("rn") % 12) / 100));
    var reunion = [], pnames = prs.map(function (r) { return r.name; });
    for (var k = 0; k < alive.length && reunion.length < 6; k++) {
      var np = alive[(h("ri" + k) + k * 7) % alive.length];
      if (!np) continue;
      var dup = false;
      for (var q = 0; q < reunion.length; q++) if (reunion[q].name === np.name) { dup = true; break; }
      if (dup) continue;
      var from = String(np.place || np.jur || "").split(/[·\s]/)[0] || pnames[0];
      var to = pnames[h("rt" + (np.id || k)) % pnames.length];
      reunion.push({ name: np.name, post: np.title || np.post || "", from: from, to: to });
    }
    var hot = prs.slice().sort(function (a, b) { return (fin(b.gdp, 0) / Math.max(1, fin(b.pop, 1))) - (fin(a.gdp, 0) / Math.max(1, fin(a.pop, 1))); });
    var tourism = [];
    for (var t = 0; t < Math.min(5, hot.length); t++) {
      var r0 = hot[t], tv = Math.round(Math.max(20, fin(r0.pop, 100) * (0.10 + (h("tv" + r0.name) % 8) / 100)));
      tourism.push({ prov: r0.name, visitors: tv, revenue: Math.round(tv * (0.8 + (h("tr" + r0.name) % 10) / 10)) });
    }
    var sp = {
      ay: ay, y: ctx.year, flowYi: flowYi, railYi: railYi, roadYi: roadYi, airYi: airYi, otherYi: otherYi, cadreN: alive.length,
      firmsClosed: firmsClosed, workFactor: workFactor, consumeBoost: consumeBoost, tourismBoost: tourismBoost,
      visits: visits, visitWan: visitWan, visitFundYi: r2(visitFund / 100000000),
      culture: culture, cultureN: culture.length,
      reunionN: reunionN, reunion: reunion, tourism: tourism,
      transportIndex: 160 + (h("ti") % 30), freightIndex: Math.round((1 - firmsClosed / 100 * 0.35) * 100)
    };
    S.spring = sp;
    S.stat.visitsN += visitWan; S.stat.cultureN += culture.length; S.stat.reunionN += reunionN;
    pushEvent(S, ctx, "visit", "", "全国约 " + visitWan + " 万户困难群众收到春节慰问金和年货，慰问金合计约 " + sp.visitFundYi + " 亿元");
    pushEvent(S, ctx, "culture", "", "各地举办春节文化活动 " + culture.length + " 场（灯会、庙会、社火等）");
    pushEvent(S, ctx, "reunion", "", "在册干部中约 " + reunionN + " 人春节返乡探亲团聚（占在册干部 " + Math.round(reunionN / Math.max(1, alive.length) * 100) + "%）");
    pushEvent(S, ctx, "travel", "", "春运期间跨区域人员流动量约 " + flowYi + " 亿人次，铁路约 " + railYi + " 亿人次");
    return sp;
  }

  /* ============================================================
     七、学校与医院月度运行
     ============================================================ */
  function schoolsTick(G, S, cal, c) {
    var m = c.month, seed = fin(G.seed, 0);
    var status = (m === 1 || m === 7) ? "放假" : ((m === 2 || m === 8 || m === 9) ? "开学" : "学期中");
    var rows = provRows(G), dmap = {};
    rows.forEach(function (r) { dmap[r.name] = provDev(r); });
    S.schools.forEach(function (sc) {
      sc.updatedYm = ymOf(c.year, m);
      sc.status = status;
      var h = h32(seed + "|scht|" + sc.id + "|" + c.year + "|" + m);
      var dv = dmap[sc.prov] || { live: 50 };
      if (m === 9) {
        var target = clamp(0.10 - (dv.live - 40) * 0.001, 0.025, 0.10);
        var sg = 0.176 + ((h % 21) - 10) / 1000;
        var gNet = 0.85 * (1 + sg) - 1 + 0.006;
        sc.admit = Math.round(sc.students * sg);
        sc.students += sc.admit;
        var g0 = (sc.students - sc.capacity) / Math.max(1, sc.students);
        var cg = gNet + (g0 - target) * 0.35 + (((h >>> 4) % 21) - 10) / 1000;
        sc.capacity = Math.max(10, Math.round(sc.capacity * (1 + cg)));
        if (sc.build === "扩建中") { sc.capacity += Math.round(sc.capacity * 0.03); if (h % 100 < 60) sc.build = "正常"; }
        sc.teachers = Math.max(3, Math.round(sc.teachers * (1 + gNet * 0.8 + ((h % 20) - 10) / 1000)));
      } else if (m === 2) {
        sc.admit = Math.round(sc.students * 0.006);
        sc.students += sc.admit;
      } else if (m === 6) {
        sc.grad = Math.round(sc.students * (0.15 + (((h >>> 9) % 21) - 10) / 1000));
        sc.students = Math.max(10, sc.students - sc.grad);
      } else {
        sc.admit = 0; sc.grad = 0;
      }
      if (m === 3 || m === 9) {
        if (h % 100 < 28) {
          var mv = 1 + (h % 4);
          sc.transfers = mv;
          sc.teachers = Math.max(3, sc.teachers + (((h >>> 8) & 1) ? mv : -Math.min(mv, sc.teachers - 3)));
        } else sc.transfers = 0;
      } else sc.transfers = 0;
      if (sc.build === "正常" && sc.capacity < sc.students * 0.89 && (h % 100) < 10) sc.build = "扩建中";
      sc.ratio = r2(sc.students / Math.max(1, sc.teachers));
    });
  }

  function medAccident(G, S, hp, c) {
    var ctx = { ym: ymOf(c.year, c.month), year: c.year, month: c.month };
    pushEvent(S, ctx, "medacc", hp.prov, hp.name + "发生医疗事故，涉事科室停诊整改");
    publish(G, S, {
      cat: "society", col: "yiliao", outlet: provOutlet(G, hp.prov),
      title: hp.prov + hp.name + "发生医疗事故：涉事科室停诊整改，卫健部门介入调查",
      sub: "院方致歉并启动赔付程序，全市医疗机构开展医疗质量专项排查",
      importance: 2, noAlt: true, noVoice: true, noWatch: true,
      year: c.year, month: c.month, day: 12, time: "15:00",
      eventKey: "soc:medacc:" + hp.id + ":" + ctx.ym,
      facts: [{ k: "机构", v: hp.name }, { k: "等级", v: hp.grade }, { k: "处理", v: "科室停诊整改" }],
      body: [
        hp.prov + hp.name + "近日发生一起医疗事故，患者家属与院方就诊疗过程产生争议。",
        "当地卫生健康部门已介入调查，责成涉事科室停诊整改，并对全院医疗质量与安全制度开展排查。",
        "院方表示将依法依规承担相应责任，做好家属沟通与赔付工作。"
      ]
    });
  }
  function pubHealthEvent(G, S, hp, c) {
    var ctx = { ym: ymOf(c.year, c.month), year: c.year, month: c.month };
    pushEvent(S, ctx, "pubhealth", hp.prov, hp.prov + "报告一起聚集性呼吸道感染，医疗机构加强预检分诊");
    publish(G, S, {
      cat: "society", col: "yiliao", outlet: provOutlet(G, hp.prov),
      title: hp.prov + "报告一起聚集性呼吸道感染：医疗机构加强预检分诊",
      sub: "疾控部门开展流调，倡导冬季做好个人防护",
      importance: 2, noAlt: true, noVoice: true, noWatch: true,
      year: c.year, month: c.month, day: 16, time: "11:00",
      eventKey: "soc:pubh:" + hp.id + ":" + ctx.ym,
      facts: [{ k: "地区", v: hp.prov }, { k: "机构", v: hp.name }, { k: "措施", v: "预检分诊与流调" }],
      body: [
        hp.prov + "卫生健康部门通报一起聚集性呼吸道感染事件，病例集中在" + hp.name + "周边社区。",
        "疾控部门已开展流行病学调查，医疗机构加强预检分诊与院感防控。",
        "有关部门提醒公众冬季注意通风与个人防护，出现症状及时就医。"
      ]
    });
  }
  function hospitalsTick(G, S, cal, c) {
    var m = c.month, seed = fin(G.seed, 0);
    var season = (m === 12 || m === 1 || m === 2) ? 1.12 : ((m === 7 || m === 8) ? 0.93 : 1);
    S.hospitals.forEach(function (hp) {
      hp.updatedYm = ymOf(c.year, m);
      var h = h32(seed + "|hpt|" + hp.id + "|" + c.year + "|" + m);
      hp.out = Math.round(hp.baseOut * season * (0.94 + (h % 130) / 1000));
      hp.inpatient = Math.round(hp.beds * hp.util * season * (0.96 + (h % 80) / 1000));
      if (m === 1) hp.fee = Math.max(100, Math.round(hp.fee * (1 + ((h % 50) - 20) / 1000)));
      hp.accidents = 0; hp.publicEv = 0;
      if (hp.build === "扩建中" && m === 12) {
        hp.beds = Math.round(hp.beds * 1.04);
        hp.doctors = Math.round(hp.doctors * 1.03);
        if (h % 100 < 55) hp.build = "正常";
      }
      var g = S.gaps && S.gaps[hp.prov];
      if (hp.build === "正常" && m === 6 && g && g.medR > 0.06 && (h % 100) < 30) hp.build = "扩建中";
      if ((h % 1800) === 0) { hp.accidents = 1; S.stat.accN++; medAccident(G, S, hp, c); }
      else if ((m === 12 || m === 1 || m === 2) && (h % 6000) === 0) { hp.publicEv = 1; S.stat.pubN++; pubHealthEvent(G, S, hp, c); }
    });
  }

  /* ============================================================
     八、缺口核算与 新闻 → 督办 / 会议议题 联动
     ============================================================ */
  function computeGaps(G, S, c) {
    var ym = ymOf(c.year, c.month), byProv = {}, rows = provRows(G);
    rows.forEach(function (r) {
      byProv[r.name] = { prov: r.name, stu: 0, cap: 0, tea: 0, teaNeed: 0, beds: 0, doctors: 0, pop: Math.max(1, fin(r.pop, 50)) };
    });
    S.schools.forEach(function (sc) {
      var g = byProv[sc.prov]; if (!g) return;
      g.stu += sc.students; g.cap += sc.capacity; g.tea += sc.teachers;
      g.teaNeed += sc.students / (sc.kind === "primary" ? 19 : (sc.kind === "junior" ? 16 : 14.5));
    });
    S.hospitals.forEach(function (hp) {
      var g = byProv[hp.prov]; if (!g) return;
      g.beds += hp.beds; g.doctors += hp.doctors;
    });
    var top = [];
    rows.forEach(function (r) {
      var g = byProv[r.name]; if (!g) return;
      var eduGap = Math.max(0, g.stu - g.cap);
      var eduR = g.stu > 0 ? eduGap / g.stu : 0;
      var teaGap = Math.max(0, Math.round(g.teaNeed - g.tea));
      var bedTarget = Math.round(g.pop * 22);
      var medGap = Math.max(0, bedTarget - g.beds);
      var medR = bedTarget > 0 ? medGap / bedTarget : 0;
      var docGap = Math.max(0, Math.round(g.beds * 0.36 - g.doctors));
      S.gaps[r.name] = {
        edu: eduGap, eduR: r3(eduR), tea: teaGap, med: medGap, medR: r3(medR), doc: docGap,
        stu: g.stu, cap: g.cap, beds: g.beds, bedTarget: bedTarget, pop: g.pop,
        perK: r2(g.beds / Math.max(1, g.pop * 10)), ym: ym
      };
      if (eduR >= medR) top.push({ prov: r.name, kind: "edu", r: r3(eduR), gap: eduGap, tea: teaGap, ym: ym });
      else top.push({ prov: r.name, kind: "med", r: r3(medR), gap: medGap, doc: docGap, ym: ym });
    });
    top.sort(function (a, b) { return b.r - a.r; });
    S.gapTop = top.slice(0, 8);
    return S.gapTop;
  }

  function provOutlet(G, prov) {
    var N = root.HX && HX.news;
    try { if (N && N.provMediaId) return N.provMediaId(prov); } catch (e) { }
    return "mszk";
  }
  function newsHas(G, key) {
    var items = (G.news && G.news.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].eventKey === key) return true;
    return false;
  }
  function publish(G, S, o) {
    var N = root.HX && HX.news; if (!N || !N.add) return null;
    if (o.eventKey && newsHas(G, o.eventKey)) return null;
    try { if (N.ensureMedia) N.ensureMedia(G); } catch (e) { }
    var it = null;
    try { it = N.add(G, o); } catch (e2) { it = null; }
    if (it) S.stat.newsN++;
    return it;
  }

  function gapCheck(G, S, cal, c) {
    var top = S.gapTop || []; if (!top.length) return null;
    var best = top[0], m = c.month, ym = ymOf(c.year, m);
    var ay = c.ay || curAbsY(G), seed = fin(G.seed, 0);
    if (best.r < 0.05) return null;
    var isEdu = best.kind === "edu";
    var high = best.r >= 0.09;
    var season = (m === 2 || m === 3 || m === 6 || m === 8 || m === 9 || m === 12);
    if (!high && !season && (h32(seed + "|gapg|" + ym) % 2)) return null;
    var gk = best.prov + "|" + best.kind;
    var last = fin(S.gapLast[gk], 0);
    if (ym - last < (high ? 3 : 6)) return null;
    var g = S.gaps[best.prov] || {};
    var row = provRowByName(G, best.prov); if (!row) return null;
    var it = null, o = null;
    if (isEdu) {
      var gapWan = r2(best.gap / 10000), stuWan = r1((g.stu || 0) / 10000), capWan = r1((g.cap || 0) / 10000);
      o = {
        cat: "society", col: "jiaoyu", outlet: provOutlet(G, best.prov),
        title: best.prov + "中小学学位缺口约 " + gapWan + " 万个：部分学校班额超标",
        sub: "在校生 " + stuWan + " 万人、学位供给 " + capWan + " 万个，教师缺口 " + fin(g.tea, 0) + " 人",
        importance: high ? 3 : 2, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: m, day: 10, time: "09:30",
        eventKey: "soc:gap:edu:" + best.prov + ":" + ay + ":" + m,
        facts: [{ k: "地区", v: best.prov }, { k: "学位缺口", v: gapWan + " 万个" }, { k: "教师缺口", v: fin(g.tea, 0) + " 人" }],
        body: [
          "据教育部门与统计口径测算，" + best.prov + "义务教育与普通高中阶段学位供给约 " + capWan + " 万个，在校生约 " + stuWan + " 万人，学位缺口约 " + gapWan + " 万个。",
          "部分城区学校班额超过标准，教师编制缺口约 " + fin(g.tea, 0) + " 人，家长反映" + (high ? "“一个班挤了五十多个孩子”" : "“入学越来越紧张”") + "。",
          "当地教育部门表示将统筹新建、改扩建学校并补充教师，具体进度将纳入年度民生实事跟踪。"
        ]
      };
    } else {
      var bedWan = r2(best.gap / 10000);
      o = {
        cat: "society", col: "yiliao", outlet: provOutlet(G, best.prov),
        title: best.prov + "医疗床位缺口约 " + bedWan + " 万张：每千人床位数 " + r2(g.perK) + " 张",
        sub: "低于 2.2 张/千人的配置标准，医生缺口约 " + fin(g.doc, 0) + " 人",
        importance: high ? 3 : 2, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: m, day: 11, time: "10:00",
        eventKey: "soc:gap:med:" + best.prov + ":" + ay + ":" + m,
        facts: [{ k: "地区", v: best.prov }, { k: "床位缺口", v: bedWan + " 万张" }, { k: "每千人床位", v: r2(g.perK) + " 张" }],
        body: [
          "按常住人口测算，" + best.prov + "现有医疗床位约 " + r1((g.beds || 0) / 10000) + " 万张，距 2.2 张/千人的配置标准仍有约 " + bedWan + " 万张缺口。",
          "每千人床位数 " + r2(g.perK) + " 张，医生缺口约 " + fin(g.doc, 0) + " 人，冬季就诊高峰部分医院床位使用率偏高。",
          "卫生健康部门表示将通过改扩建医院、补充医护人员等方式逐步补齐，进展接受社会监督。"
        ]
      };
    }
    it = publish(G, S, o);
    if (!it) return null;
    S.gapLast[gk] = ym;
    S.stat.gapN++;
    var watched = false, pending = false;
    if (high) {
      try { var w = root.HX && HX.news && HX.news.watch ? HX.news.watch(G, it.id) : null; watched = !!(w && w.ok); } catch (eW) { }
      try {
        var Gv = root.HX && HX.gov;
        var Sg = (Gv && Gv.ensure) ? Gv.ensure(G) : null;
        if (Sg && Array.isArray(Sg.pending)) {
          var dup = 0, live = 0;
          for (var i = 0; i < Sg.pending.length; i++) {
            var pd = Sg.pending[i]; if (!pd || pd.status !== "待上会") continue;
            live++;
            if (pd.prov === best.prov && pd.by === "社会民生监测") dup = 1;
          }
          if (!dup && live < 3) {
            Sg.seq++;
            Sg.pending.push({
              id: "gs" + Sg.seq,
              text: (isEdu ? "补齐" + best.prov + "中小学学位与教师缺口" : "补齐" + best.prov + "医疗床位与医生缺口") + "（缺口约 " + (isEdu ? r2(best.gap / 10000) + " 万个学位" : r2(best.gap / 10000) + " 万张床位") + "）",
              level: "prov", prov: best.prov, city: "", county: "",
              by: "社会民生监测", ym: ym + 1, status: "待上会"
            });
            if (Sg.pending.length > 36) Sg.pending = Sg.pending.slice(-36);
            pending = true;
          }
        }
      } catch (eP) { }
    }
    S.gapNews.push({ ym: ym, y: ay, m: m, prov: best.prov, kind: best.kind, r: best.r, gap: best.gap, newsId: it.id, high: high, watch: watched, pending: pending });
    if (S.gapNews.length > 20) S.gapNews.shift();
    pushEvent(S, { ym: ym, year: c.year, month: m }, "gap", best.prov,
      (isEdu ? "学位缺口" : "床位缺口") + "约 " + (isEdu ? r2(best.gap / 10000) + " 万个" : r2(best.gap / 10000) + " 万张") + (watched ? "，报道列入督办台账" : "") + (pending ? "，提交省政府会议议题" : ""));
    return it;
  }

  /* ============================================================
     九、节令新闻（不同节日不同社会活动）
     ============================================================ */
  var CAL_NEWS = {
    chunyun: function (G, S, cal, c) {
      var totPop = 0; provRows(G).forEach(function (r) { totPop += Math.max(1, fin(r.pop, 50)); });
      var ay0 = (c && c.ay) || curAbsY(G), seed0 = fin(G.seed, 0);
      var hf = h32(seed0 + "|cj|flow|" + ay0);
      var flowYi = Math.max(1, Math.round(totPop * (4.2 + (hf % 20) / 10) / 10000 * 10) / 10);
      return {
        title: "春运大幕拉开：全国跨区域人员流动量预计约 " + flowYi + " 亿人次",
        sub: "铁路加开临客、公路民航同步加密，返乡与返程高峰叠加",
        col: "minsheng", importance: 2,
        facts: [{ k: "预计流动量", v: "约 " + flowYi + " 亿人次" }, { k: "出行高峰", v: "节前 5 日与节后 6 日" }],
        body: [
          "一年一度的春运今日启动。据交通运输部门预测，春运期间全国跨区域人员流动量预计约 " + flowYi + " 亿人次。",
          "铁路部门加开临客列车，公路客运加密班次，民航热门航线增加运力；各地车站、机场加强志愿服务与秩序维护。",
          "有关部门提醒，自驾出行注意雨雪天气和道路结冰，务工人员返乡返岗可关注点对点专车服务。"
        ]
      };
    },
    yuanxiao: function (G, S, cal, c) {
      return {
        title: "元宵节灯会点亮各地：夜间消费与文旅市场迎来小高峰",
        sub: "猜灯谜、吃汤圆、看花灯，传统民俗带动商圈人气",
        col: "wenhua", importance: 1,
        facts: [{ k: "活动", v: "灯会、庙会、猜灯谜" }, { k: "消费", v: "餐饮与文创夜间消费上升" }],
        body: [
          "元宵节前后，各地灯会、庙会相继点亮，猜灯谜、吃汤圆、赏花灯等民俗活动吸引市民游客参与。",
          "多个商圈延长营业时间，餐饮、文创与夜间文旅消费迎来一波小高峰。",
          "民俗专家表示，传统节令正成为城市文化消费的重要场景。"
        ]
      };
    },
    kaixue: function (G, S, cal, c) {
      var autumn = c.month === 9;
      return {
        title: (autumn ? "秋季开学：全国中小学迎来新学期，新生入学与教材保障到位" : "春季开学：全国中小学陆续开学上课，校园周边交通升温"),
        sub: "教材、校车与校园安全排查同步开展，部分城区学位仍然紧张",
        col: "jiaoyu", importance: 1,
        facts: [{ k: "学段", v: "中小学及职业院校" }, { k: "保障", v: "教材、校车、校园安全" }],
        body: [
          (autumn ? "秋季新学期今日开始，全国中小学陆续开学上课，一年级新生入学工作同步完成。" : "寒假结束，全国中小学陆续开学上课，各地做好教材发放和校园安全排查。"),
          "教育部门要求做好校车安全、食堂卫生与校园周边交通疏导，减轻家长接送负担。",
          "部分城区学校班额偏大、学位紧张，家长对新建改扩建学校进度较为关注。"
        ]
      };
    },
    qingming: function (G, S, cal, c) {
      return {
        title: "清明假期迎来祭扫出行高峰：各地倡导文明祭扫、鲜花祭扫",
        sub: "墓园周边交通压力增大，林区防火巡查加强",
        col: "minsheng", importance: 1,
        facts: [{ k: "出行", v: "祭扫与短途踏青叠加" }, { k: "防火", v: "林区禁火巡查" }],
        body: [
          "清明节前后，各地迎来祭扫出行高峰，墓园周边道路通行压力明显增大。",
          "民政部门倡导鲜花祭扫、网络祭扫等文明方式，林区加强防火巡查与火源管控。",
          "不少家庭借假期回乡祭扫、踏青出游，短途旅游与餐饮消费有所升温。"
        ]
      };
    },
    laodong: function (G, S, cal, c) {
      return {
        title: "五一假期旅游消费升温：重点景区接待量同比增长，安全生产检查同步加强",
        sub: "短途游、周边游为主，交通与景区秩序总体平稳",
        col: "minsheng", importance: 1,
        facts: [{ k: "出行", v: "短途游、周边游为主" }, { k: "安全", v: "重点行业检查" }],
        body: [
          "五一假期，各地景区、商圈客流明显增加，短途游、周边游成为主流选择。",
          "交通运输、文旅与应急部门加强值班值守，对景区设施、道路交通和重点工地开展安全检查。",
          "有游客反映热门景区排队时间较长，希望预约与分流措施更加精细。"
        ]
      };
    },
    nongmang: function (G, S, cal, c) {
      var autumn = c.month === 10;
      return {
        title: (autumn ? "秋收秋种进入关键期：农机跨区作业，粮食收购市场活跃" : "夏收夏种全面展开：农机跨区作业，农资供应充足"),
        sub: (autumn ? "各地抢抓晴好天气收获秋粮、播种冬小麦" : "主产区抢收抢种，农业农村部门做好服务保障"),
        col: "minsheng", importance: 1,
        facts: [{ k: "节令", v: autumn ? "秋收秋种" : "夏收夏种" }, { k: "服务", v: "农机调度与农资供应" }],
        body: [
          (autumn ? "当前正值秋收秋种关键时期，各地抢抓晴好天气收获秋粮，农机跨区作业有序推进。" : "夏收夏种全面展开，主产区抢收抢种，农机跨区作业和农资供应保障到位。"),
          "农业农村部门组织技术人员下沉一线，做好农机调度、农资打假和粮食收购服务。",
          "种粮农户反映，农资价格和收购价格是当前最关心的问题。"
        ]
      };
    },
    duanwu: function (G, S, cal, c) {
      return {
        title: "端午民俗活动丰富多彩：龙舟赛带动周边消费，粽子市场主打平价",
        sub: "包粽子、挂艾草、赛龙舟，短途旅游与餐饮消费增加",
        col: "wenhua", importance: 1,
        facts: [{ k: "民俗", v: "龙舟赛、包粽子" }, { k: "消费", v: "平价粽子礼盒受欢迎" }],
        body: [
          "端午节前后，多地举办龙舟赛、包粽子比赛等民俗活动，吸引市民游客围观参与。",
          "餐饮与商超备货充足，平价散装粽子与家常食材更受消费者欢迎。",
          "文旅部门提醒，参与水上活动注意安全，观看赛事服从现场秩序管理。"
        ]
      };
    },
    biye: function (G, S, cal, c) {
      var grads = 0; provRows(G).forEach(function (r) { grads += Math.max(1, fin(r.pop, 50)); });
      var gradWan = Math.round(grads * 0.9);
      return {
        title: "毕业季来临：高校毕业生规模约 " + gradWan + " 万人，求职与租房市场升温",
        sub: "校园招聘、毕业典礼与离校手续集中办理",
        col: "jiaoyu", importance: 1,
        facts: [{ k: "毕业生", v: "约 " + gradWan + " 万人" }, { k: "关注", v: "就业与租房" }],
        body: [
          "又到一年毕业季，各高校陆续举行毕业典礼，毕业生离校求职进入关键阶段。",
          "今年高校毕业生规模约 " + gradWan + " 万人，各地举办校园招聘与专场对接活动。",
          "毕业季也带热了租房市场，部分城市合租房源需求明显上升。"
        ]
      };
    },
    zhaopin: function (G, S, cal, c) {
      var fairs = 800 + (h32(fin(G.seed, 0) + "|zph|" + c.year + "|" + c.month) % 600);
      return {
        title: "招聘季启动：各地举办招聘会 " + fairs + " 场，制造业与服务业用工需求旺盛",
        sub: "企业招工与失业人员求职集中，技能培训同步开展",
        col: "minsheng", importance: 1,
        facts: [{ k: "招聘会", v: fairs + " 场" }, { k: "热门岗位", v: "制造、物流、养老护理" }],
        body: [
          (c.month === 3 ? "春季" : "秋季") + "招聘季启动，各地公共就业服务机构密集举办招聘会，累计约 " + fairs + " 场。",
          "制造业、物流配送、养老护理与餐饮服务等行业用工需求较为旺盛。",
          "人社部门同步开展职业技能培训与失业人员帮扶，提醒求职者警惕虚假招聘。"
        ]
      };
    },
    zhongqiu: function (G, S, cal, c) {
      return {
        title: "中秋假期消费平稳：月饼市场主打平价，家庭团圆与短途探亲出行增加",
        sub: "商超餐饮备货充足，传统文化活动丰富",
        col: "minsheng", importance: 1,
        facts: [{ k: "消费", v: "平价月饼与家常餐饮" }, { k: "出行", v: "短途探亲为主" }],
        body: [
          "中秋节临近，商超与餐饮企业备货充足，平价月饼礼盒和散装月饼更受欢迎。",
          "不少在外工作的市民选择回乡与家人团圆，短途探亲出行增加。",
          "各地举办中秋诗会、灯谜会等文化活动，社区组织邻里团圆宴。"
        ]
      };
    },
    guoqing: function (G, S, cal, c) {
      var totPop = 0; provRows(G).forEach(function (r) { totPop += Math.max(1, fin(r.pop, 50)); });
      var tripsYi = Math.max(1, Math.round(totPop * 1.6 / 10000 * 10) / 10);
      return {
        title: "国庆黄金周：全国旅游出行约 " + tripsYi + " 亿人次，重点景区客流创新高",
        sub: "值班值守与安全生产并重，文旅消费成为假期亮点",
        col: "minsheng", importance: 2,
        facts: [{ k: "出行", v: "约 " + tripsYi + " 亿人次" }, { k: "重点", v: "文旅消费与安全值守" }],
        body: [
          "国庆七天长假，全国旅游出行约 " + tripsYi + " 亿人次，重点景区与热门城市客流明显增加。",
          "各地推出文旅惠民活动，夜间经济、乡村旅游与红色旅游受到欢迎。",
          "有关部门强调做好值班值守和安全生产，加强景区客流管控与交通疏导。"
        ]
      };
    },
    nianzhong: function (G, S, cal, c) {
      return {
        title: "年终结算：多地开展根治欠薪专项行动，企业年终奖发放进入高峰",
        sub: "财政年终对账与困难群众帮扶同步推进",
        col: "minsheng", importance: 1,
        facts: [{ k: "重点", v: "根治欠薪" }, { k: "同步", v: "年终对账与困难帮扶" }],
        body: [
          "岁末年终，各地开展根治欠薪专项行动，重点排查工程建设领域欠薪隐患。",
          "企业进入年终结算与奖金发放阶段，部分行业经营压力较大，工资发放情况受到关注。",
          "民政部门同步做好困难群众兜底帮扶，确保群众温暖过冬、安心过年。"
        ]
      };
    }
  };

  function calNews(G, S, cal, c) {
    var seed = fin(G.seed, 0), ay = cal.ay;
    if (cal.st.spring && S.spring) {
      var sp = S.spring;
      var ctx = { ym: cal.ym, year: c.year, month: c.month };
      var o1 = {
        cat: "society", col: "minsheng", outlet: "mszk",
        title: "春节消费市场回暖：重点零售餐饮企业销售额同比增长约 " + sp.consumeBoost + "%",
        sub: "年货、餐饮与文旅消费升温，县域商业人气旺",
        importance: 2, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: c.month, day: 15, time: "10:00",
        eventKey: "soc:cj:consume:" + ay,
        facts: [{ k: "消费增幅", v: "约 " + sp.consumeBoost + "%" }, { k: "旅游热度", v: "+" + sp.tourismBoost + "%" }],
        body: [
          "春节假期，年货采购、餐饮团聚与文旅消费集中释放，重点零售和餐饮企业销售额同比增长约 " + sp.consumeBoost + "%。",
          "各地商圈、庙会与灯会人气旺盛，冰雪游、避寒游与周边乡村游受到青睐，旅游市场热度同比提升约 " + sp.tourismBoost + "%。",
          "有商户表示，今年春节客流恢复明显，但节后能否留住人气还要看日常经营。"
        ]
      };
      publish(G, S, o1);
      var o2 = {
        cat: "society", col: "minsheng", outlet: "mszk",
        title: "春节走访慰问：全国约 " + sp.visitWan + " 万户困难群众收到慰问金和年货",
        sub: "各级干部进村入户，送去慰问金、米面油和春联",
        importance: 2, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: c.month, day: 9, time: "09:00",
        eventKey: "soc:cj:visit:" + ay,
        facts: [{ k: "慰问户数", v: "约 " + sp.visitWan + " 万户" }, { k: "慰问金", v: "约 " + sp.visitFundYi + " 亿元" }],
        body: [
          "春节前夕，各地组织开展走访慰问活动，全国约 " + sp.visitWan + " 万户困难群众、优抚对象和坚守岗位职工收到慰问金与年货。",
          "各级干部走进低保户、残疾人家庭和留守老人家中，了解过冬取暖、就医用药和子女上学等实际困难。",
          "有关部门要求把节日慰问与常态化帮扶衔接起来，避免“节日热、平时冷”。"
        ]
      };
      publish(G, S, o2);
      var o3 = {
        cat: "society", col: "wenhua", outlet: "mszk",
        title: "各地举办春节文化活动 " + sp.cultureN + " 场：灯会、庙会、社火轮番上演",
        sub: "非遗市集与乡村春晚成亮点，公共文化场馆延时开放",
        importance: 1, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: c.month, day: 12, time: "19:30",
        eventKey: "soc:cj:culture:" + ay,
        facts: [{ k: "活动场次", v: sp.cultureN + " 场" }, { k: "形式", v: "灯会、庙会、社火、戏曲" }],
        body: [
          "春节期间，各地共举办 " + sp.cultureN + " 场重点文化活动，" + (sp.culture[0] ? sp.culture[0].prov + sp.culture[0].name : "灯会庙会") + "等吸引大量市民游客参与。",
          "非遗市集、书法家送福、乡村春晚等活动走进社区和乡村，公共文化场馆延时开放。",
          "有市民表示，年味不仅在鞭炮和年夜饭里，也在这些看得见、参与得了的文化活动里。"
        ]
      };
      publish(G, S, o3);
      var o4 = {
        cat: "society", col: "minsheng", outlet: "mszk",
        title: "春节假期：约 " + sp.firmsClosed + "% 企业放假停工，部分重点企业保持连续生产",
        sub: "春运客流指数 " + sp.transportIndex + "，货运指数 " + sp.freightIndex,
        importance: 1, noAlt: true, noVoice: true, noWatch: true,
        year: c.year, month: c.month, day: 6, time: "08:30",
        eventKey: "soc:cj:firm:" + ay,
        facts: [{ k: "放假企业", v: "约 " + sp.firmsClosed + "%" }, { k: "客流指数", v: sp.transportIndex }],
        body: [
          "春节期间，全国约 " + sp.firmsClosed + "% 的企业安排放假停工，生产节奏整体放缓。",
          "能源保供、交通运输、医疗卫生等重点行业和部分订单充足的企业保持连续生产，值班人员在岗。",
          "有企业负责人表示，节后招工与订单恢复情况将决定一季度开工率。"
        ]
      };
      publish(G, S, o4);
      void ctx;
    }
    for (var i = 0; i < CAL14.length; i++) {
      var def = CAL14[i];
      if (def.months.indexOf(c.month) < 0) continue;
      if (!def.nm || def.nm.indexOf(c.month) < 0) continue;
      if (def.id === "chunjie") continue;
      if (h32(seed + "|caln|" + def.id + "|" + ay + "|" + c.month) % 100 >= 70) continue;
      var fn = CAL_NEWS[def.id]; if (!fn) continue;
      var o = null;
      try { o = fn(G, S, cal, c); } catch (eN) { o = null; }
      if (!o) continue;
      o.cat = "society";
      o.outlet = "mszk";
      o.noAlt = true; o.noVoice = true; o.noWatch = true;
      o.year = c.year; o.month = c.month; o.day = 14; o.time = "10:30";
      o.eventKey = "soc:cal:" + def.id + ":" + ay + ":" + c.month;
      publish(G, S, o);
    }
    S.stat.calN++;
  }

  /* ============================================================
     十、月度推进（HX.wtime 调度入口）
     ============================================================ */
  function monthTick(G, c) {
    G = G || G_(); if (!G || !c) return null;
    var S = ensure(G); if (!S) return null;
    var y = fin(c.year, fin(G.year, 1)), m = fin(c.month, fin(G.month, 1));
    var ym = ymOf(y, m);
    if (S.ym === ym && S.cur && S.cur.ym === ym) return S.cur;
    var ay = c.ay || (fin(G.startYear, 2000) + y - 1);
    var ctx = { ay: ay, year: y, month: m, ym: ym };
    bootstrap(G, S);
    var cal = buildCal(G, y, m, ctx);
    S.ym = ym;
    S.cur = cal;
    S.stat.months++;
    if (cal.st.spring) { try { buildSpring(G, S, cal, ctx); } catch (eSp) { } }
    try { calNews(G, S, cal, c); } catch (e1) { }
    try { citizenTick(G, S, cal, c); } catch (e2) { }
    try { schoolsTick(G, S, cal, c); } catch (e3) { }
    try { hospitalsTick(G, S, cal, c); } catch (e4) { }
    try { computeGaps(G, S, c); } catch (e5) { }
    try { gapCheck(G, S, cal, c); } catch (e6) { }
    /* 存历史（去掉大对象，春节详情只在 S.spring 保留） */
    var rec = {
      ay: ay, y: y, m: m, ym: ym, ids: cal.ids, names: cal.names, st: cal.st,
      items: cal.items.map(function (x) { return { id: x.id, n: x.n, act: x.act }; })
    };
    var hi = -1;
    for (var i = S.calHist.length - 1; i >= 0; i--) if (S.calHist[i] && S.calHist[i].ym === ym) { hi = i; break; }
    if (hi >= 0) S.calHist[hi] = rec; else S.calHist.push(rec);
    if (S.calHist.length > 24) S.calHist.splice(0, S.calHist.length - 24);
    return cal;
  }

  /* ============================================================
     十一、调度（HX.wtime provider）
     ============================================================ */
  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        out.push({
          key: "soc:month:" + Y + ":" + mm, at: ms(Y, mm, 3, 8, 0),
          label: Y + "年" + mm + "月社会日历与民生",
          fn: function (G, t, c) { monthTick(G, c); }
        });
      })(m);
    }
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

  /* ============================================================
     十二、查询辅助（供界面、探针与其它系统）
     ============================================================ */
  function citizensOf(G) { var S = ensure(G); return S ? S.citizens : []; }
  function schoolsOf(G, prov) {
    var S = ensure(G); if (!S) return [];
    if (!S.schools.length) bootstrap(G, S);
    return prov ? S.schools.filter(function (x) { return x.prov === prov; }) : S.schools;
  }
  function hospitalsOf(G, prov) {
    var S = ensure(G); if (!S) return [];
    if (!S.hospitals.length) bootstrap(G, S);
    return prov ? S.hospitals.filter(function (x) { return x.prov === prov; }) : S.hospitals;
  }
  function gapsOf(G) {
    var S = ensure(G); if (!S) return { byProv: {}, top: [] };
    if (!S.schools.length || !S.hospitals.length) bootstrap(G, S);
    if (!Object.keys(S.gaps).length) {
      try { computeGaps(G, S, { year: fin(G.year, 1), month: fin(G.month, 1) }); } catch (e) { }
    }
    return { byProv: S.gaps, top: S.gapTop };
  }
  function springState(G) { var S = ensure(G); return S ? S.spring : null; }

  /* ============================================================
     十三、界面
     ============================================================ */
  function injectCss() {
    if (root.document && root.document.getElementById("so-css")) return;
    if (!root.document) return;
    var st = root.document.createElement("style"); st.id = "so-css";
    st.textContent = [
      ".so-wrap{max-width:1240px;margin:0 auto}",
      ".so-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}",
      ".so-tab{min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);font-size:13px;cursor:pointer}",
      ".so-tab.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".so-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:14px 16px;margin-bottom:14px}",
      ".so-panel h3{margin:0 0 10px;font-size:15px;color:var(--ink)}",
      ".so-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".so-kpi{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:10px 12px}",
      ".so-kpi span{display:block;font-size:11px;color:var(--ink-3)}",
      ".so-kpi b{display:block;font-size:16px;margin-top:4px;color:var(--ink)}",
      ".so-row{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px 14px;margin-bottom:10px}",
      ".so-row.on{border-color:var(--seal);background:var(--paper)}",
      ".so-row .t{font-size:14px;font-weight:600;color:var(--ink)}",
      ".so-meta{font-size:12px;color:var(--ink-3);line-height:1.65}",
      ".so-badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper-3);color:var(--ink-2);margin-right:5px}",
      ".so-badge.seal{color:var(--seal);border-color:var(--seal-soft);background:var(--seal-soft)}",
      ".so-badge.pine{color:var(--pine);border-color:var(--pine-soft);background:var(--pine-soft)}",
      ".so-badge.gold{color:var(--gold);border-color:var(--gold-soft);background:var(--gold-soft)}",
      ".so-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
      ".so-picks{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}",
      ".so-pick{min-height:44px;padding:0 12px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper);color:var(--ink-2);font-size:12.5px;cursor:pointer}",
      ".so-pick.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".so-tbl{width:100%;border-collapse:collapse;font-size:12.5px}",
      ".so-tbl th{text-align:left;font-weight:600;color:var(--ink-3);padding:6px 8px;border-bottom:1px solid var(--line-2);white-space:nowrap}",
      ".so-tbl td{padding:7px 8px;border-bottom:1px dashed var(--line);color:var(--ink-2);vertical-align:top}",
      ".so-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}",
      ".so-trail{margin:6px 0 0;padding-left:16px;font-size:12px;color:var(--ink-2);line-height:1.7}",
      ".so-btn{min-height:44px;padding:0 14px;border-radius:var(--r);border:1px solid var(--navy);background:var(--navy);color:var(--paper);font-size:13px;cursor:pointer}",
      ".so-btn.ghost{background:var(--paper-2);color:var(--ink-2);border-color:var(--line-2)}",
      ".so-ok{color:var(--pine)}.so-bad{color:var(--seal)}",
      "@media (max-width:980px){.so-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.so-grid{grid-template-columns:1fr}}",
      "@media (max-width:760px){.so-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.so-panel{padding:12px}.so-tab{flex:1 1 auto}.so-grid{grid-template-columns:1fr}}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(st);
    try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
  }

  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var S = ensure(G);
    if (opts && opts.tab) S.ui.tab = opts.tab;
    if (opts && opts.prov) S.ui.prov = opts.prov;
    if (typeof root.openScreen === "function") root.openScreen("soc");
    else { G.screen = "soc"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function setTab(tab) {
    var G = G_(); if (!G) return; var S = ensure(G);
    S.ui.tab = tab;
    if (typeof root.render === "function") root.render();
  }
  function setProv(prov) {
    var G = G_(); if (!G) return; var S = ensure(G);
    S.ui.prov = prov;
    if (typeof root.render === "function") root.render();
  }
  function canBack() { return false; }
  function back() { return false; }
  function onPop() { if (typeof root.closeScreen === "function") root.closeScreen(); }

  function tabBar(S) {
    var tabs = [["cal", "社会日历"], ["people", "市民生活"], ["school", "教育学校"], ["hosp", "医疗医院"], ["gap", "民生缺口"]];
    return '<div class="so-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="so-tab' + (S.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (S.ui.tab === t[0]) + '" onclick="HX.society.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
  }

  function calTabHtml(G, S, cal) {
    var st = cal.st, items = cal.items;
    var h = "";
    h += '<div class="so-kpis">'
      + '<div class="so-kpi"><span>本月节令</span><b>' + esc(cal.names.join(" · ") || "无重大节令") + '</b></div>'
      + '<div class="so-kpi"><span>出行 / 消费指数</span><b>' + st.travel + " / " + st.consume + '</b></div>'
      + '<div class="so-kpi"><span>旅游指数 / 企业开工率</span><b>' + st.tourism + " / " + Math.round(st.work * 100) + '%</b></div>'
      + '<div class="so-kpi"><span>学校状态</span><b>' + esc(st.school) + "</b></div></div>";
    h += '<div class="so-panel"><h3>年度社会生活日历 · 月份分布</h3><div class="hxv-chips" style="gap:6px">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (mm) {
      var nms = CAL14.filter(function (d) { return d.months.indexOf(mm) >= 0; }).map(function (d) { return d.n; });
      var cur = mm === fin(cal.m, 0);
      return '<span class="hxv-chip" style="' + (cur ? "background:#2f2a22;color:#fffdf6" : "") + '" title="' + esc(nms.join("、") || "常态") + '">' + mm + " 月" + (nms.length ? " · " + esc(nms[0]) + (nms.length > 1 ? " 等" + nms.length + " 项" : "") : "") + "</span>";
    }).join("") + "</div></div>";
    if (cal.items.length) {
      h += '<div class="so-panel"><h3>本月社会活动（' + esc(cal.ay + " 年 " + cal.m + " 月") + '）</h3>';
      items.forEach(function (it) {
        h += '<div class="so-row on"><div class="t">' + esc(it.n) + '</div><div class="so-meta">' + esc(it.act) + "</div></div>";
      });
      h += "</div>";
    } else {
      h += '<div class="so-panel"><h3>本月社会活动</h3><div class="so-meta">本月无重大节令，社会生产生活按常态运转。</div></div>';
    }
    /* 春节专区 */
    var sp = S.spring;
    if (sp) {
      h += '<div class="so-panel"><h3>春节全社会状态（' + esc((sp.ay || sp.y) + " 年") + '）</h3>'
        + '<div class="so-kpis">'
        + '<div class="so-kpi"><span>跨区域人员流动</span><b>' + sp.flowYi + ' 亿人次</b></div>'
        + '<div class="so-kpi"><span>企业放假比例</span><b>' + sp.firmsClosed + '%</b></div>'
        + '<div class="so-kpi"><span>消费 / 旅游热度</span><b>+' + sp.consumeBoost + "% / +" + sp.tourismBoost + '%</b></div>'
        + '<div class="so-kpi"><span>走访慰问 / 文化活动</span><b>' + sp.visitWan + " 万户 / " + sp.cultureN + " 场</b></div>"
        + "</div>"
        + (HX.viz ? '<div style="margin:6px 0 8px"><div class="so-meta" style="margin-bottom:4px">跨区域流动方式拆分（亿人次）</div>' + HX.viz.bars([
          { n: "铁路", v: sp.railYi, t: sp.railYi + " 亿人次", c: "#3f6ea8" }, { n: "公路", v: sp.roadYi, t: sp.roadYi + " 亿人次", c: "#2f7a4f" },
          { n: "民航", v: sp.airYi, t: sp.airYi + " 亿人次", c: "#b8912f" }, { n: "水运等其他", v: fin(sp.otherYi, 0), t: fin(sp.otherYi, 0) + " 亿人次", c: "#7a4f8a" }
        ], { unit: " 亿人次", max: Math.max(fin(sp.railYi, 0), fin(sp.roadYi, 0), fin(sp.airYi, 0), fin(sp.otherYi, 0)) }) + "</div>" : "")
        + '<div class="so-meta">铁路约 ' + sp.railYi + " 亿人次、公路约 " + sp.roadYi + " 亿人次、民航约 " + sp.airYi + " 亿人次、水运等其他约 " + fin(sp.otherYi, 0) + " 亿人次；客流指数 " + sp.transportIndex + "，货运指数 " + sp.freightIndex + "；在册干部中约 " + sp.reunionN + " 人返乡探亲（占在册干部 " + Math.round(sp.reunionN / Math.max(1, fin(sp.cadreN, 1)) * 100) + "%）。</div>"
        + '<div class="so-meta" style="margin-top:6px"><b>各地春节文化活动：</b>' + sp.culture.slice(0, 8).map(function (x) { return esc(x.prov + "·" + x.name); }).join("、") + (sp.culture.length > 8 ? " 等 " + sp.culture.length + " 场" : "") + "</div>"
        + '<div class="so-meta" style="margin-top:6px"><b>走访慰问：</b>' + sp.visits.slice(0, 4).map(function (x) { return esc(x.prov + " " + x.post + " " + x.leader + " 走访 " + x.household + "（" + x.amount + " 元）"); }).join("；") + " 等 " + sp.visits.length + " 个省份</div>"
        + '<div class="so-meta" style="margin-top:6px"><b>返乡团聚的在册干部：</b>' + (sp.reunion.length ? sp.reunion.map(function (x) { return esc(x.name + (x.post ? "（" + x.post + "）" : "") + " 从 " + x.from + " 回 " + x.to); }).join("；") : "—") + "</div>"
        + '<div class="so-meta" style="margin-top:6px"><b>热门旅游目的地：</b>' + sp.tourism.map(function (x) { return esc(x.prov + "（约 " + x.visitors + " 万人次）"); }).join("、") + "</div>"
        + "</div>";
    }
    /* 全年 14 项日历 */
    h += '<div class="so-panel"><h3>年度社会生活日历（14 项）</h3>';
    CAL14.forEach(function (def) {
      var on = cal.ids.indexOf(def.id) >= 0;
      h += '<div class="so-row' + (on ? " on" : "") + '"><div class="t">' + esc(def.n) + ' <span class="so-badge' + (on ? " seal" : "") + '">' + esc(def.months.join("、") + " 月") + (on ? " · 本月" : "") + '</span></div><div class="so-meta">' + esc(def.act) + "</div></div>";
    });
    h += "</div>";
    /* 近期社会事件 */
    var evs = (S.events || []).slice(-8).reverse();
    if (evs.length) {
      h += '<div class="so-panel"><h3>近期社会事件</h3>';
      evs.forEach(function (e) { h += '<div class="so-row"><div class="so-meta">' + esc((e.y || "") + " 年 " + (e.m || "") + " 月") + " · " + esc(e.x) + "</div></div>"; });
      h += "</div>";
    }
    return h;
  }

  function peopleTabHtml(G, S) {
    var h = '<div class="so-panel"><h3>普通市民抽样（' + S.citizens.length + ' 位 · 跨月连续轨迹）</h3><div class="so-meta" style="margin-bottom:8px">稳定抽样 ID，按月记录上班、下班、休息、购物、看病、上学、结婚、生育、养老、搬家、失业、创业、退休与节令活动。</div><div class="so-grid">';
    S.citizens.forEach(function (ct) {
      var tr = (ct.trail || []).slice(-5).reverse();
      h += '<div class="so-row"><div class="t">' + esc(ct.name) + ' <span class="so-badge">' + esc(ct.age + " 岁 · " + ct.gender) + '</span><span class="so-badge' + (ct.state === "失业" ? " seal" : " pine") + '">' + esc(ct.state) + '</span></div>'
        + '<div class="so-meta">' + esc(ct.prov + " · " + ct.jobName + "（" + ct.tier + "）· 月收入约 " + ct.income + " 元 · " + ct.housing) + "</div>"
        + '<div class="so-meta">' + esc((ct.married ? "已婚" : "未婚") + " · 子女 " + ct.children + " 人" + (ct.homeProv !== ct.prov ? " · 老家 " + ct.homeProv : "")) + "</div>"
        + ((ct.life && ct.life.length) ? '<div class="so-meta"><b>人生节点：</b>' + ct.life.slice(-4).map(function (x) { return esc((x.y ? x.y + "年" + x.m + "月 " : "") + x.a); }).join("；") + "</div>" : "")
        + '<ul class="so-trail">' + tr.map(function (x) { return "<li>" + esc((x.y ? x.y + "年" + x.m + "月：" : "") + x.a) + "</li>"; }).join("") + "</ul></div>";
    });
    h += "</div></div>";
    return h;
  }

  function provPicks(G, S) {
    var names = provRows(G).map(function (r) { return r.name; });
    if (S.ui.prov && names.indexOf(S.ui.prov) < 0) S.ui.prov = names[0] || "";
    return '<div class="so-picks">' + names.map(function (n) {
      return '<button class="so-pick' + (S.ui.prov === n ? " on" : "") + '" onclick="HX.society.setProv(\'' + esc(n) + '\')">' + esc(shortProv(n)) + "</button>";
    }).join("") + "</div>";
  }

  function schoolTabHtml(G, S) {
    var prov = S.ui.prov;
    var list = schoolsOf(G, prov);
    if (!S.gaps[prov]) { try { computeGaps(G, S, { year: fin(G.year, 1), month: fin(G.month, 1), ay: curAbsY(G) }); } catch (eG) { } }
    var g = S.gaps[prov] || {};
    var h = provPicks(G, S);
    h += '<div class="so-kpis">'
      + '<div class="so-kpi"><span>学位缺口</span><b class="' + ((g.edu || 0) > 0 ? "so-bad" : "so-ok") + '">' + (g.edu || 0) + " 个</b></div>"
      + '<div class="so-kpi"><span>缺口率</span><b>' + r1((g.eduR || 0) * 100) + '%</b></div>'
      + '<div class="so-kpi"><span>教师缺口</span><b>' + (g.tea || 0) + ' 人</b></div>'
      + '<div class="so-kpi"><span>在校生 / 学位供给</span><b>' + Math.round((g.stu || 0) / 10000) + " 万 / " + Math.round((g.cap || 0) / 10000) + ' 万个</b></div></div>';
    h += '<div class="so-panel"><h3>' + esc(prov) + ' 学校名录</h3><div class="so-scroll"><table class="so-tbl"><thead><tr><th>学校</th><th>学段</th><th>等级</th><th>在校生</th><th>学位供给</th><th>教师</th><th>师生比</th><th>生均经费</th><th>升学率</th><th>状态</th><th>建设</th><th>教师调动</th></tr></thead><tbody>';
    list.forEach(function (sc) {
      var gap = Math.max(0, sc.students - sc.capacity);
      h += "<tr><td>" + esc(sc.name) + "</td><td>" + esc(sc.kindName) + "</td><td>" + esc(sc.levelName) + "</td><td>" + sc.students + "</td><td>" + sc.capacity + (gap > 0 ? ' <span class="so-bad">缺 ' + gap + "</span>" : "") + "</td><td>" + sc.teachers + "</td><td>" + sc.ratio + "</td><td>" + sc.funding + " 元</td><td>" + sc.rate + "%</td><td>" + esc(sc.status) + "</td><td>" + esc(sc.build) + "</td><td>" + (sc.transfers ? sc.transfers + " 人" : "—") + "</td></tr>";
    });
    h += "</tbody></table></div></div>";
    return h;
  }

  function hospTabHtml(G, S) {
    var prov = S.ui.prov;
    var list = hospitalsOf(G, prov);
    if (!S.gaps[prov]) { try { computeGaps(G, S, { year: fin(G.year, 1), month: fin(G.month, 1), ay: curAbsY(G) }); } catch (eG) { } }
    var g = S.gaps[prov] || {};
    var h = provPicks(G, S);
    h += '<div class="so-kpis">'
      + '<div class="so-kpi"><span>床位缺口</span><b class="' + ((g.med || 0) > 0 ? "so-bad" : "so-ok") + '">' + (g.med || 0) + " 张</b></div>"
      + '<div class="so-kpi"><span>每千人床位</span><b>' + r2(g.perK || 0) + ' 张</b></div>'
      + '<div class="so-kpi"><span>医生缺口</span><b>' + (g.doc || 0) + ' 人</b></div>'
      + '<div class="so-kpi"><span>床位 / 配置目标</span><b>' + (g.beds || 0) + " / " + (g.bedTarget || 0) + '</b></div></div>';
    h += '<div class="so-panel"><h3>' + esc(prov) + ' 医院名录</h3><div class="so-scroll"><table class="so-tbl"><thead><tr><th>医院</th><th>类型</th><th>等级</th><th>床位</th><th>医生</th><th>护士</th><th>月门诊</th><th>在院</th><th>次均费用</th><th>医保报销</th><th>使用率</th><th>建设</th><th>事故/公卫</th></tr></thead><tbody>';
    list.forEach(function (hp) {
      h += "<tr><td>" + esc(hp.name) + "</td><td>" + esc(hp.kindName) + "</td><td>" + esc(hp.grade) + "</td><td>" + hp.beds + "</td><td>" + hp.doctors + "</td><td>" + hp.nurses + "</td><td>" + hp.out + "</td><td>" + hp.inpatient + "</td><td>" + hp.fee + " 元</td><td>" + hp.insurance + "%</td><td>" + hp.util + "</td><td>" + esc(hp.build) + "</td><td>" + (hp.accidents ? '<span class="so-bad">医疗事故</span>' : "") + (hp.publicEv ? '<span class="so-bad">公共卫生事件</span>' : "") + (!hp.accidents && !hp.publicEv ? "—" : "") + "</td></tr>";
    });
    h += "</tbody></table></div></div>";
    return h;
  }

  function gapTabHtml(G, S) {
    var top = (S.gapTop || []).slice(0, 8);
    var h = "";
    if (HX.viz && top.length) h += '<div class="so-panel"><h3>缺口率排序（%）</h3>' + HX.viz.bars(top.map(function (t) { return { n: t.prov + " · " + (t.kind === "edu" ? "学位" : "床位"), v: r1(t.r * 100), t: r1(t.r * 100) + "%", c: (t.r >= 0.09 ? "#9a2b2b" : "#b4552d") }; }), { unit: "%" }) + "</div>";
    h += '<div class="so-panel"><h3>教育医疗缺口排序</h3><div class="so-scroll"><table class="so-tbl"><thead><tr><th>地区</th><th>缺口类型</th><th>缺口规模</th><th>缺口率</th><th>教师/医生缺口</th></tr></thead><tbody>';
    top.forEach(function (t) {
      var g = S.gaps[t.prov] || {};
      h += "<tr><td>" + esc(t.prov) + "</td><td>" + (t.kind === "edu" ? "中小学学位" : "医疗床位") + "</td><td>" + (t.kind === "edu" ? r2(t.gap / 10000) + " 万个" : r2(t.gap / 10000) + " 万张") + "</td><td>" + r1(t.r * 100) + "%</td><td>" + (t.kind === "edu" ? "教师缺 " + fin(g.tea, 0) + " 人" : "医生缺 " + fin(g.doc, 0) + " 人") + "</td></tr>";
    });
    if (!top.length) h += '<tr><td colspan="5" class="so-meta">暂无缺口数据</td></tr>';
    h += "</tbody></table></div></div>";
    var news = (S.gapNews || []).slice(-10).reverse();
    h += '<div class="so-panel"><h3>缺口报道与督办联动</h3>';
    if (!news.length) h += '<div class="so-meta">尚无缺口报道。缺口率超过 5% 且达到节奏条件时，将发布报道；缺口显著（≥9%）时列入新闻督办台账并提交省政府会议议题。</div>';
    news.forEach(function (x) {
      h += '<div class="so-row"><div class="t">' + esc((x.kind === "edu" ? "学位缺口" : "床位缺口") + " · " + x.prov) + ' <span class="so-badge' + (x.high ? " seal" : "") + '">' + esc((x.y || "") + " 年 " + (x.m || "") + " 月") + "</span>"
        + (x.watch ? '<span class="so-badge gold">已列督办</span>' : "") + (x.pending ? '<span class="so-badge pine">已提会议议题</span>' : "") + "</div>"
        + '<div class="so-meta">缺口率 ' + r1((x.r || 0) * 100) + "% · 规模 " + (x.kind === "edu" ? r2(x.gap / 10000) + " 万个学位" : r2(x.gap / 10000) + " 万张床位") + "</div>"
        + (x.newsId ? '<div style="margin-top:6px"><button class="so-btn ghost" onclick="HX.news.openArticle(\'' + esc(x.newsId) + '\')">查看报道</button></div>' : "")
        + "</div>";
    });
    h += "</div>";
    return h;
  }

  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var S = ensure(G);
    bootstrap(G, S);
    if (!S.cur) {
      var cal0 = buildCal(G, fin(G.year, 1), fin(G.month, 1), { ay: curAbsY(G), ym: ymOf(fin(G.year, 1), fin(G.month, 1)) });
      cal0.ay = curAbsY(G); S.cur = cal0;
    }
    var cal = S.cur;
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("社会民生", "年度社会日历 · 普通人的一年 · 教育与医疗", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var body = tabBar(S);
    if (S.ui.tab === "people") body += peopleTabHtml(G, S);
    else if (S.ui.tab === "school") body += schoolTabHtml(G, S);
    else if (S.ui.tab === "hosp") body += hospTabHtml(G, S);
    else if (S.ui.tab === "gap") body += gapTabHtml(G, S);
    else body += calTabHtml(G, S, cal);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="so-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     十四、自检
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var S = ensure(G);
      if (!S) return ["HX.society 没挂上"];
      try { bootstrap(G, S); } catch (eB) { }
      if (S.calHist.length > 24) flags.push("日历历史超上限");
      if (S.citizens.length !== CIT_N) flags.push("市民样本数异常：" + S.citizens.length);
      S.citizens.forEach(function (ct) {
        if (!ct || !/^ct\d+$/.test(ct.id || "")) flags.push("市民 ID 不稳定");
        if (!Array.isArray(ct.trail) || !ct.trail.length) flags.push("市民缺轨迹：" + (ct && ct.id));
        if (ct.trail && ct.trail.length > 30) flags.push("市民轨迹超上限：" + ct.id);
        if (ct.life && ct.life.length > 16) flags.push("市民人生节点超上限：" + ct.id);
      });
      var names = provRows(G).map(function (r) { return r.name; });
      if (S.schools.length !== names.length * SCHOOL_KINDS.length) flags.push("学校数异常：" + S.schools.length + "/" + names.length * SCHOOL_KINDS.length);
      if (S.hospitals.length !== names.length * HOSP_KINDS.length) flags.push("医院数异常：" + S.hospitals.length + "/" + names.length * HOSP_KINDS.length);
      S.schools.forEach(function (sc) {
        if (!(sc.students > 0) || !(sc.capacity > 0) || !(sc.teachers > 0)) flags.push("学校数据异常：" + sc.id);
        if (!(sc.ratio > 0) || !(sc.funding > 0)) flags.push("学校比率异常：" + sc.id);
      });
      S.hospitals.forEach(function (hp) {
        if (!(hp.beds > 0) || !(hp.doctors > 0)) flags.push("医院数据异常：" + hp.id);
        if (!(hp.fee > 0) || !(hp.insurance >= 0 && hp.insurance <= 100)) flags.push("医院费用/医保异常：" + hp.id);
      });
      if (S.spring) {
        if (!(S.spring.flowYi > 0)) flags.push("春节客流异常");
        if (!(S.spring.firmsClosed >= 0 && S.spring.firmsClosed <= 100)) flags.push("春节企业放假比例异常");
        if (!S.spring.visits || !S.spring.visits.length) flags.push("春节缺走访慰问");
        if (!S.spring.culture || !S.spring.culture.length) flags.push("春节缺文化活动");
        if (!S.spring.reunion || !S.spring.reunion.length) flags.push("春节缺NPC团聚");
      }
      if (S.events.length > 40) flags.push("社会事件超上限");
      if (S.gapNews.length > 20) flags.push("缺口报道超上限");
      if (CAL14.length !== 14) flags.push("日历不是 14 项");
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  HX.society = {
    ensure: ensure, open: open, setTab: setTab, setProv: setProv, screenHtml: screenHtml,
    canBack: canBack, back: back, onPop: onPop,
    calOf: calOf, springState: springState, citizensOf: citizensOf, schoolsOf: schoolsOf, hospitalsOf: hospitalsOf, gapsOf: gapsOf,
    monthTick: monthTick, selfTest: selfTest,
    CAL14: CAL14, CAL_EFF: CAL_EFF, SCHOOL_KINDS: SCHOOL_KINDS, HOSP_KINDS: HOSP_KINDS, CIT_N: CIT_N,
    _injectCss: injectCss, _computeGaps: computeGaps, _buildCal: buildCal
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
