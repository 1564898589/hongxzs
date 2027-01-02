(function (root) {
  "use strict";
  /* HX.opinion —— 社会舆论、群众反馈与新闻传播链（世界生态升级 阶段五 / 第七部分）
     原则：
     1) 不另建第二套群体满意度账本：8 类口径映射到 HX.intGroups 的 8 个群体 id（原 6 群 id 保留，
        新增 student/civil），群体满意度仍以 HX.intGroups.compute 为准；本模块只在事件上记录
        「针对这件事各群体怎么评价」（evals），并通过 intGroups.impulses 把情绪回写到真实群体账。
     2) 10 类舆论来源全部读取真实账本/事件（企业破产、政策实施、建材与住宅指数、失业率、教育医疗缺口率、
        实时灾害、重大项目、问责通报、家庭遭遇链与信访压力、新闻报道），不凭空掷骰子。
     3) 统一六段传播状态机：局部反映 → 地方媒体关注 → 相关部门回应 → 上级关注 → 处理结果 → 后续评价。
        是否跨省/全国扩散由严重度、涉及人数、媒体级别、热度与处置情况动态决定，普通群众投诉可止于属地。
     4) 打通三条链：新闻督办（HX.news.watch/replyWatch/inspectWatch/closeWatch 与共享 eventKey 后续稿）、
        多声部各说（HX.multiVoice.land/respond/findForNews）、政府会议与督查（HX.gov.pending / watchInspect /
        policy.act 政策调整 / economy.addBudgetSpend 财政预算），处置动作真实改变这些台账。
     5) 按职位与辖区权限开放 7 类处置动作，不同处理方式带来不同后果（含「只解释不办事」反噬热度）。
     6) 存档有界：items 保留进行中（上限 14）+ 最近 8 条已办结（总量 ≤22），日志 ≤40，月度脉搏 ≤18。 */

  if (!root.HX) root.HX = {};
  var HX = root.HX;

  function G_() { return root.G || null; }
  function absY(G, y) {
    var v = fin(y, 0);
    if (v >= 1900) return v;
    try { if (typeof root.absYearOf === "function") return root.absYearOf(v); } catch (e) { }
    return fin(G && G.startYear, 2000) + v - 1;
  }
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
  function shortProv(name) { return String(name || "").replace(/(壮族自治区|回族自治区|维吾尔自治区|自治区|省|市|特别行政区|区)$/, ""); }
  function provRows(G) {
    try { return ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function provRow(G, name) {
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
    var rs = provRows(G);
    return rs.length ? rs[0].name : "";
  }
  function curAbsY(G) {
    try { if (root.absYear) return root.absYear(); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(G && G.year, 1) - 1;
  }
  function ymNow(G) { return fin(G.year, 1) * 12 + fin(G.month, 1); }
  function provOutlet(G, prov) {
    try {
      if (HX.news && HX.news.provMediaId) { var id = HX.news.provMediaId(prov); if (id) return id; }
    } catch (e) { }
    return "mszk";
  }
  function dimOf(G, prov, k) {
    var row = provRow(G, prov);
    if (row && row.dims && typeof row.dims[k] === "number") return row.dims[k];
    return fin(G.local && G.local[k], 50);
  }
  function macroProv(G, prov) {
    try {
      if (HX.macro && HX.macro.ensure) {
        var M = HX.macro.ensure(G);
        return (M && M.prov && M.prov[prov]) || {};
      }
    } catch (e) { }
    return {};
  }

  /* ============================================================
     一、常量：10 来源、8 群体口径、6 段传播链、7 类处置权限
     ============================================================ */
  var SRC10 = [
    { k: "news", n: "新闻报道", dept: "宣传与网信部门", cap: "region", note: "已见报的批评性/民生报道与公共事件，自带媒体关注基数" },
    { k: "policy", n: "政策实施", dept: "政策制定牵头部门", cap: "region", note: "在施政策与会议决议改变利益分配，同一政策各群体评价分化" },
    { k: "bankrupt", n: "企业破产", dept: "人社与工信部门", cap: "region", note: "破产连锁台账中的企业倒闭，牵动职工再就业、货款与坏账" },
    { k: "house", n: "房价变化", dept: "住建部门", cap: "prov", note: "楼市建材价格、投资强度与住宅售价指数的涨跌牵动置业预期" },
    { k: "jobs", n: "就业困难", dept: "人社部门", cap: "region", note: "省级失业率与岗位供需账本走高，工人、零工与学生最敏感" },
    { k: "mededu", n: "医疗教育问题", dept: "卫健与教育部门", cap: "prov", note: "学校学位缺口率与医院床位缺口率（社会生态实体账）" },
    { k: "accident", n: "公共安全事故", dept: "应急管理部门", cap: "nation", note: "实时灾害库与地方安全底账事故，严重事件易升级全国传播" },
    { k: "project", n: "地方重大工程", dept: "发改与自然资源部门", cap: "region", note: "重大项目开工投产带来岗位订单，也带来征地噪音与生态分歧" },
    { k: "official", n: "官员行为", dept: "纪检监察部门", cap: "region", note: "约谈问责、干部查处通报与基层窗口作风，公众与体制内感受相反" },
    { k: "complaint", n: "群众投诉", dept: "信访部门", cap: "local", note: "家庭遭遇链求助与群众身边烦心事，涉及面窄、可止于属地" }
  ];
  var SRC_N = {}; SRC10.forEach(function (s) { SRC_N[s.k] = s; });

  function G8() {
    if (HX.intGroups && Array.isArray(HX.intGroups.GROUP8) && HX.intGroups.GROUP8.length === 8) return HX.intGroups.GROUP8;
    return [
      { key: "urban", n: "城镇居民", gid: "flex", ur: "城镇" },
      { key: "rural", n: "农村居民", gid: "farm", ur: "农村" },
      { key: "worker", n: "企业职工", gid: "worker", ur: "城镇" },
      { key: "biz", n: "民营企业经营者", gid: "biz", ur: "城镇" },
      { key: "student", n: "学生", gid: "student", ur: "城镇" },
      { key: "old", n: "老年人", gid: "retired", ur: "城乡" },
      { key: "civil", n: "公务人员", gid: "civil", ur: "城镇" },
      { key: "pro", n: "专业技术人员", gid: "tech", ur: "城镇" }
    ];
  }
  function gids() { return G8().map(function (x) { return x.gid; }); }
  function v0() { var o = {}; gids().forEach(function (g) { o[g] = 0; }); return o; }
  function fullV(m) { var o = v0(); Object.keys(m || {}).forEach(function (k) { if (k in o) o[k] = fin(m[k], 0); }); return o; }

  var ST_N = ["局部反映", "地方媒体关注", "相关部门回应", "上级关注", "处理结果", "后续评价"];
  var ST_GAP = [0, 1, 1, 1, 2, 1];
  var SCOPE_N = { local: "属地局部", prov: "全省范围", region: "跨省传播", nation: "全国传播" };
  var LV_N = { 1: "乡镇/县区级", 2: "地市级", 3: "省级", 4: "部委级", 5: "国家级" };

  var ACT_LIST = [
    { k: "investigate", n: "调查问题", minLv: 1, cost: 4, once: true, desc: "派核查组查事实与症结：弄清是否属实，后续整改/投入/解释效果提升约 35%；核实前盲目发声易被动。" },
    { k: "reply", n: "要求部门回应", minLv: 1, cost: 4, desc: "批转责任部门公开回应；已列督办的直接走新闻批转核查程序。已调查或回应扎实的降温，空泛回应可能被指打官腔。" },
    { k: "coordinate", n: "召开协调会议", minLv: 2, cost: 8, desc: "多部门联席协调，并向政府会议提交议题（HX.gov.pending）。跨部门推诿减少，公职人员短期承压略增。" },
    { k: "modify", n: "修改政策", minLv: 3, cost: 10, desc: "调整利益受损方的政策口径（省级可调本省执行安排 adjustProv，部委可提调整建议）。向受损群体倾斜同时原受益方会让利。" },
    { k: "budget", n: "增加财政投入", minLv: 2, cost: 6, desc: "在本级财政收入 35% 支出上限内核拨专项资金（addBudgetSpend），真金白银补缺口，但财政空间与部分群体有挤占感。" },
    { k: "explain", n: "公开解释", minLv: 1, cost: 3, desc: "召开记者会/发布权威说明。有调查与整改支撑则显著降温；未调查、无实质动作就解释易被批「空泛表态」反而推高热力。" },
    { k: "rectify", n: "督促整改", minLv: 2, cost: 6, desc: "转专项督查与限期整改（优先复用新闻督查 inspectWatch，直接改善省域对应维度），已列督办事项同步联动。" }
  ];
  var ACT = {}; ACT_LIST.forEach(function (a) { ACT[a.k] = a; });
  var ACT_KEYS = ACT_LIST.map(function (a) { return a.k; });

  /* ============================================================
     二、状态
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    if (!G.wsim.opinion || typeof G.wsim.opinion !== "object") G.wsim.opinion = {};
    var O = G.wsim.opinion;
    if (typeof O.v !== "number") O.v = 1;
    if (typeof O.seq !== "number") O.seq = 0;
    if (typeof O.ym !== "number") O.ym = 0;
    if (!Array.isArray(O.items)) O.items = [];
    if (!Array.isArray(O.log)) O.log = [];
    if (!Array.isArray(O.pulse)) O.pulse = [];
    if (!O.seen || typeof O.seen !== "object" || Array.isArray(O.seen)) O.seen = {};
    if (!O.newsSeen || typeof O.newsSeen !== "object" || Array.isArray(O.newsSeen)) O.newsSeen = {};
    if (!O.houseSnap || typeof O.houseSnap !== "object" || Array.isArray(O.houseSnap)) O.houseSnap = {};
    if (!O.bkCnt || typeof O.bkCnt !== "object" || Array.isArray(O.bkCnt)) O.bkCnt = {};
    if (!O.srcLast || typeof O.srcLast !== "object" || Array.isArray(O.srcLast)) O.srcLast = {};
    if (!O.stat || typeof O.stat !== "object") O.stat = {};
    if (!O.stat.src) O.stat.src = {};
    SRC10.forEach(function (s) { if (typeof O.stat.src[s.k] !== "number") O.stat.src[s.k] = 0; });
    ["months", "total", "resolved", "localOnly", "spreadN", "nationN", "watchLinked", "mvLinked", "govLinked", "good", "mixed", "intgPush"].forEach(function (k) {
      if (typeof O.stat[k] !== "number") O.stat[k] = 0;
    });
    if (!O.stat.acts) O.stat.acts = {};
    ACT_KEYS.forEach(function (k) { if (typeof O.stat.acts[k] !== "number") O.stat.acts[k] = 0; });
    if (!O.ui || typeof O.ui !== "object") O.ui = { tab: "board", sel: "", filter: "all" };
    return O;
  }

  function findItem(O, id) {
    for (var i = O.items.length - 1; i >= 0; i--) if (O.items[i] && O.items[i].id === id) return O.items[i];
    return null;
  }
  function activeCount(O) {
    var n = 0; O.items.forEach(function (x) { if (x && x.status === "active") n++; }); return n;
  }

  /* ============================================================
     三、群体评价模型（事件评价向量 + 政策八群分歧评估）
     ============================================================ */
  function evalWord(v) {
    if (v >= 20) return "支持";
    if (v >= 7) return "倾向支持";
    if (v > -7) return "观望";
    if (v > -20) return "倾向反对";
    return "反对";
  }
  function vecMaxMin(vec) {
    var vs = gids().map(function (g) { return fin(vec[g], 0); });
    var mx = Math.max.apply(null, vs), mn = Math.min.apply(null, vs);
    var hiG = gids().filter(function (g) { return vec[g] === mx; })[0], loG = gids().filter(function (g) { return vec[g] === mn; })[0];
    return { max: mx, min: mn, span: mx - mn, hiG: hiG, loG: loG };
  }
  function topNegGroup(it) {
    var bestG = null, bestV = 0;
    if (it && it.evals) gids().forEach(function (g) { if (fin(it.evals[g], 0) < bestV) { bestV = it.evals[g]; bestG = g; } });
    return bestG ? gNameOf(bestG) : "基层群众";
  }
  function gNameOf(gid) {
    var arr = G8();
    for (var i = 0; i < arr.length; i++) if (arr[i].gid === gid) return arr[i].n;
    return gid;
  }

  /* 政策八群净评价：以 intGroups.agendaGroupImpact 为底座，叠加行业政策分配矩阵与执行率 */
  var POL_RULES = [
    { re: /城管|占道|市容|摊位|流动摊/, v: { flex: -22, farm: 2, worker: -6, biz: -8, student: -2, retired: 14, civil: 10, tech: 12 } },
    { re: /工资|欠薪|加班|劳动|薪酬|底线/, v: { worker: 24, flex: 18, farm: 6, biz: -22, student: 8, retired: 4, civil: -2, tech: 8 } },
    { re: /养老|养老金|退休/, v: { retired: 26, worker: 8, flex: 6, biz: -14, student: -6, tech: -4, civil: -5, farm: 8 } },
    { re: /医保|医疗|看病|卫生|医院/, v: { retired: 22, worker: 10, farm: 12, flex: 10, student: 4, tech: 5, biz: -10, civil: -3 } },
    { re: /教育|学校|学位|助学|奖学|学费/, v: { student: 24, tech: 10, farm: 6, worker: 6, retired: -2, flex: 4, biz: -5, civil: -3 } },
    { re: /人才|公寓|住房|买房|房补|购房|置业/, v: { tech: 22, student: 12, worker: -10, farm: -12, flex: -8, biz: 4, retired: -5, civil: 3 } },
    { re: /基层减负|文山会海|报表|督查规范/, v: { civil: 26, tech: 5, worker: 3, biz: 2, retired: 1, farm: 1, flex: 1, student: 1 } },
    { re: /减税|税收|减负|小微|个体|营商/, v: { biz: 24, flex: 8, worker: -4, retired: -9, civil: -8, tech: 4, farm: 3, student: 2 } },
    { re: /环保|排污|绿色|生态|污染|低碳/, v: { tech: 12, retired: 14, farm: 10, student: 12, worker: -10, biz: -18, flex: -4, civil: 1 } },
    { re: /科技|创新|数字|智能|研发/, v: { tech: 22, student: 12, worker: -8, flex: -7, biz: 6, retired: -5, farm: -7, civil: 1 } },
    { re: /补贴|扶持|托底|助农|粮/, v: { farm: 22, biz: 8, worker: 5, student: 2, retired: -8, tech: -4, flex: 2, civil: -3 } },
    { re: /产业|园区|招商|工业|制造|项目/, v: { worker: 15, biz: 14, tech: 11, student: 6, flex: 7, civil: 4, retired: -5, farm: -8 } },
    { re: /安全|安监|消防|应急|整治/, v: { worker: 14, retired: 10, tech: 7, student: 9, biz: -11, flex: -5, farm: 5, civil: -4 } },
    { re: /债务|化债|财政|紧缩|节约/, v: { civil: -14, biz: -9, retired: -6, worker: -4, tech: 1, farm: -3, flex: 2, student: -2 } },
    { re: /外贸|开放|出口|外资/, v: { biz: 15, worker: 11, tech: 8, student: 5, flex: 4, farm: 2, retired: -2, civil: 1 } }
  ];

  function policyEval8(G, pol) {
    G = G || G_();
    var p = pol || {}, name = String(p.name || p.t || "政策方案"), tid = p.tplId || p.id || "";
    var fx = p.fx || {};
    try {
      if (!p.fx && HX.policy && HX.policy.TPL && HX.policy.TPL[tid] && HX.policy.TPL[tid].fx) fx = HX.policy.TPL[tid].fx;
    } catch (e) { }
    var ag = { id: tid, topic: p.topic || "", t: name };
    var opt = { t: name, fx: fx };
    var base = null;
    try { base = HX.intGroups.agendaGroupImpact(G, ag, opt, 0); } catch (eB) { }
    var exec = (typeof p.lastExec === "number") ? p.lastExec : 0.85;
    var txt = name + " " + tid + " " + (p.dept || "");
    var out = [], vals = {};
    G8().forEach(function (g) {
      var v = base && typeof base[g.gid] === "number" ? base[g.gid] * 1.8 : 0;
      vals[g.gid] = v;
    });
    var firstHit = -1;
    POL_RULES.forEach(function (r, ri) {
      if (!r.re.test(txt)) return;
      G8().forEach(function (g) {
        if (typeof r.v[g.gid] !== "number") return;
        if (firstHit < 0) vals[g.gid] = r.v[g.gid] + base[g.gid] * 0.2; /* 主领域向量为主，议题 fx 账本微调 */
        else vals[g.gid] += r.v[g.gid] * 0.22;
      });
      if (firstHit < 0) firstHit = ri;
    });
    G8().forEach(function (g) {
      var v = vals[g.gid];
      if (exec < 0.6) v -= (g.gid === "civil" ? 4 : 8);
      v = Math.round(clamp(v, -95, 95));
      out.push({ key: g.key, gid: g.gid, name: g.n, val: v, word: evalWord(v) });
    });
    return out;
  }

  /* 其他 9 类来源的 8 群体初始评价向量（各有利益与压力） */
  function srcVec(src, ctx) {
    ctx = ctx || {};
    var v = v0(), k;
    if (src === "bankrupt") {
      v = { worker: -16, flex: -13, biz: -5, student: -7, tech: -3, retired: -4, farm: -3, civil: -2 };
    } else if (src === "house") {
      if (ctx.rising !== false) v = { flex: -13, student: -11, worker: -7, retired: -4, tech: 3, civil: 3, biz: 11, farm: 3 };
      else v = { flex: 10, student: 10, worker: 5, retired: 2, tech: -5, civil: -4, biz: -12, farm: -3 };
    } else if (src === "jobs") {
      v = { flex: -17, worker: -15, student: -14, tech: -4, retired: -3, farm: 1, civil: 0, biz: 2 };
    } else if (src === "mededu") {
      if (ctx.kind === "med") v = { retired: -18, worker: -7, farm: -6, flex: -5, student: -3, tech: -2, biz: 0, civil: -2 };
      else v = { student: -16, tech: -8, worker: -6, farm: -4, flex: -3, retired: -2, biz: 2, civil: -2 };
    } else if (src === "accident") {
      v = { worker: -17, flex: -15, farm: -14, retired: -13, biz: -10, student: -9, tech: -8, civil: -5 };
    } else if (src === "project") {
      v = { worker: 13, biz: 11, flex: 8, tech: 8, civil: 6, student: 4, retired: -8, farm: -13 };
    } else if (src === "official") {
      v = { tech: 12, worker: 11, farm: 10, flex: 9, student: 8, retired: 8, biz: 6, civil: -9 };
    } else if (src === "complaint") {
      v = { flex: -12, worker: -11, farm: -10, retired: -8, tech: -5, biz: -4, student: -5, civil: -3 };
    } else if (src === "policy") {
      v = fullV(ctx.vec || {});
    } else { /* news */
      v = fullV(ctx.vec || { tech: -5, retired: -7, worker: -8, flex: -6, student: -4, biz: 2, farm: -3, civil: 1 });
    }
    return fullV(v);
  }

  /* 新闻标题 → 8 群体分歧向量 */
  function vecForText(txt, ctx) {
    txt = String(txt || "");
    var p = { name: txt, t: txt }, arr = policyEval8(ctx.G, p), o = {};
    arr.forEach(function (x) { o[x.gid] = x.val; });
    if (vecMaxMin(o).span < 18) {
      var b = srcVec(ctx.src || "news", {}), out = {};
      gids().forEach(function (g) { out[g] = Math.round(clamp(o[g] * 0.5 + b[g] * 0.6, -90, 90)); });
      return out;
    }
    return o;
  }

  /* ============================================================
     四、权限与辖区
     ============================================================ */
  function tierOf(G) {
    try { if (root.postTier) return root.postTier() || "county"; } catch (e) { }
    try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "county"; } catch (e) { return "county"; }
  }
  function tierLv(tier) {
    if (tier === "town" || tier === "county") return 1;
    if (tier === "city") return 2;
    if (tier === "prov") return 3;
    if (tier === "nation") return 4;
    if (tier === "state") return 5;
    return 1;
  }
  function roleTitle(G) {
    try { if (typeof root.titleOf === "function") return root.titleOf(G.rank); } catch (e) { }
    try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部"; } catch (e) { return "干部"; }
  }
  function govLevelForTier(tier) {
    if (tier === "town" || tier === "county") return "county";
    if (tier === "city") return "city";
    if (tier === "prov") return "prov";
    return "nation";
  }

  /* 预算余量（与 intGroups 倾斜同源：本级财政收入 35% 支出上限） */
  function budgetRoom(G, tier) {
    try {
      var row = null, t = tier || tierOf(G), b = G.juris && G.juris[t];
      var selfRow = typeof root.selfJurisRow === "function" ? root.selfJurisRow() : null;
      row = selfRow || provRow(G, playerProv(G));
      var led = row && row.ledger;
      if (!led || !(fin(led.revenue, 0) > 0)) return { ok: true, cost: 500, room: 99999 };
      var cost = Math.max(300, Math.min(30000, Math.round(led.revenue * 0.018)));
      var room = Math.floor(led.revenue * 0.35 - fin(led.queueSpend, 0));
      return { ok: cost <= room, cost: cost, room: room, rev: led.revenue };
    } catch (e) { return { ok: true, cost: 500, room: 99999 }; }
  }

  function permOf(G, key, item) {
    G = G || G_();
    var A = ACT[key];
    if (!A) return { ok: false, why: "未知处置方式" };
    if (!G) return { ok: false, why: "无存档" };
    if (G.ended) return { ok: false, why: "这一代已经落幕" };
    var tier = tierOf(G), lv = tierLv(tier), pp = playerProv(G);
    if (lv < A.minLv) return { ok: false, why: "权限不足：需" + LV_N[A.minLv] + "职务（当前：" + roleTitle(G) + "）", lv: lv, minLv: A.minLv };
    if (item) {
      if (item.status !== "active") return { ok: false, why: "该舆情事件已办结归档（后续评价已发布）", lv: lv };
      /* 辖区权限：地市级及以下只能处置本省辖内舆情；省级可处置本省或全国性议题；部委及以上全国可处置 */
      if (lv <= 2 && item.prov !== pp) return { ok: false, why: "越出本级辖区：你的辖区在" + pp + "，该事件属地在" + item.prov + "（地市级及以下限处置本省舆情）", lv: lv };
      if (lv === 3 && item.prov !== pp && item.scope !== "nation") return { ok: false, why: "省级干部对非本省的一般事件只能批转关注：仅当事件属地为" + pp + "或已扩散为全国舆情时可直处", lv: lv };
      if (item.cool && fin(item.cool[key], 0) > ymNow(G)) return { ok: false, why: "刚办理过该动作，还需 " + (item.cool[key] - ymNow(G)) + " 个月避免重复扎堆", lv: lv };
      if (key === "investigate" && item.invest && item.invest.done) return { ok: false, why: "这件事已经完成实地调查（结论已写入档案）", lv: lv };
      if (key === "modify" && item.modDone) return { ok: false, why: "本事件的政策口径已经完成针对性修订，不能反复改同一方案", lv: lv };
      if (key === "budget") {
        var br = budgetRoom(G, tier);
        if (!br.ok) return { ok: false, why: "本级财政支出已达收入 35% 上限（剩余可支额度约 " + Math.max(0, Math.round(br.room)) + " 万元）", lv: lv };
      }
    }
    var needCost = key === "budget" && item ? budgetRoom(G, tier).cost : A.cost;
    var energyNeed = A.cost;
    if (key === "reply" && item && item.watchId) {
      var w0 = findWatch(G, item.watchId);
      if (w0 && w0.status === "open") energyNeed = 4; /* HX.news.replyWatch 自带 4 精力 */
    }
    if (fin(G.energy, 0) < energyNeed) return { ok: false, why: "精力不足（需 " + energyNeed + " 精力）", lv: lv };
    return { ok: true, why: "", lv: lv, tier: tier, cost: needCost, energy: energyNeed };
  }

  function findWatch(G, wid) {
    try {
      var N = HX.news.ensure(G), arr = (N && N.watch) || [];
      for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === wid) return arr[i];
    } catch (e) { }
    return null;
  }

  /* ============================================================
     五、新闻发布与联动辅助
     ============================================================ */
  function pubNews(G, it, ctx, o) {
    if (!(HX.news && HX.news.add)) return null;
    var nIds = it.newsIds || [];
    var outlet = o.outlet || (it.scope === "nation" ? "zsrb" : (it.scope === "region" ? "ggpl" : provOutlet(G, it.prov)));
    var art = HX.news.add(G, {
      cat: o.cat || "local", col: o.col || (o.cat === "politics" ? "shizheng" : "difang"), outlet: outlet,
      title: String(o.title || it.title).slice(0, 44),
      sub: String(o.sub || it.sub || "").slice(0, 56),
      body: o.body || [],
      importance: fin(o.importance, 2),
      year: fin(ctx.y, G.year), month: fin(ctx.m, G.month), day: fin(o.day, 8 + (nIds.length * 3) % 18), time: "10:20",
      eventKey: "op:" + it.id,
      related: { regions: (it.spreadProvs || [it.prov]).slice(0, 6) },
      place: it.prov,
      facts: o.facts || [{ k: "事件来源", v: SRC_N[it.src] ? SRC_N[it.src].n : it.src }, { k: "传播范围", v: SCOPE_N[it.scope] || it.scope }],
      noAlt: true, noWatch: true, noVoice: true
    });
    if (art) {
      nIds.push(art.id);
      while (nIds.length > 8) nIds.shift();
      it.newsIds = nIds;
      if (!it.firstNewsId) it.firstNewsId = art.id;
    }
    return art;
  }

  function pushIntgImpulse(G, gid, amt, left, src, statKey) {
    try {
      if (!(HX.intGroups && HX.intGroups.ensure)) return;
      if (gids().indexOf(gid) < 0) return;
      var IG = HX.intGroups.ensure(G);
      IG.impulses.push({ gid: gid, amt: r1(clamp(amt, -14, 14)), left: left || 3, src: String(src || "舆情反馈").slice(0, 26) });
      if (statKey) statKey.n++;
    } catch (e) { }
  }

  /* 向政府会议提交议题（直推 HX.gov.pending，由 consumePending 并入下次政府会议议程） */
  /* 舆情转会议议题标题：标题已含省名简称时不再重复前缀（避免「岭西岭西省…」） */
  function topicTxt(it, pre, suf) {
    var sp = shortProv(it.prov || ""), ti = String(it.title || "");
    var body = (!sp || !ti || ti.indexOf(sp) === 0) ? ti : (sp + ti);
    return pre + body + suf;
  }
  function pushGovTopic(G, O, it, text, byWho, levelOverride, isAuto) {
    try {
      var Gv = HX.gov && HX.gov.ensure ? HX.gov.ensure(G) : null;
      if (!Gv || !Array.isArray(Gv.pending)) return "";
      /* 只管理本模块提出的议题，绝不截断或挤掉经济运行监测等其他模块的 pending */
      var ownPend = Gv.pending.filter(function (q) { return q && q.opId && q.status === "待上会"; });
      if (isAuto) {
        var curYm = ymNow(G);
        if (O.autoGovYm !== curYm) { O.autoGovYm = curYm; O.autoGovN = 0; }
        if (O.autoGovN >= 1 || ownPend.length >= 2) return "";
      } else if (ownPend.length >= 4) {
        /* 玩家主动协调：最多顶掉本模块最早一条仍待上会的议题，不动其他模块议题 */
        for (var oi = 0; oi < Gv.pending.length; oi++) {
          if (Gv.pending[oi] && Gv.pending[oi].opId && Gv.pending[oi].status === "待上会") { Gv.pending.splice(oi, 1); break; }
        }
      }
      var lv = levelOverride || (it.scope === "nation" ? "nation" : (it.scope === "prov" ? "prov" : "city"));
      if (lv === "local") lv = "county";
      Gv.seq = fin(Gv.seq, 0) + 1;
      var pd = {
        id: "gop" + (++O.seq),
        text: String(text).slice(0, 56),
        level: lv,
        prov: lv === "nation" ? "" : it.prov,
        city: lv === "city" ? (playerProvCity(G) || "") : "",
        county: "",
        by: byWho || "舆情交办",
        ym: ymNow(G) + 1,
        status: "待上会",
        opId: it.id
      };
      Gv.pending.push(pd);
      if (isAuto) { O.autoGovN = (O.autoGovN || 0) + 1; }
      O.stat.govLinked++;
      return pd.id;
    } catch (e) { return ""; }
  }
  function playerProvCity(G) { try { return (G.place2 && G.place2.city) || (root.WORLD && root.WORLD.city) || ""; } catch (e) { return ""; } }

  function pushLogText(G, txt, tone) {
    try { if (typeof root.pushLog === "function") root.pushLog(txt, tone || "info"); } catch (e) { }
  }

  /* ============================================================
     六、创建舆论事件与六段状态机
     ============================================================ */
  function spawn(G, spec) {
    G = G || G_(); if (!G || !spec || !SRC_N[spec.src]) return null;
    var O = ensure(G), sm = SRC_N[spec.src], ym = ymNow(G);
    var prov = spec.prov;
    if (!prov || !provRow(G, prov)) prov = playerProv(G) || (provRows(G)[0] && provRows(G)[0].name) || "";
    if (spec.dkey) {
      var prev = fin(O.seen[spec.dkey], -9999), cd = fin(spec.cd, 6);
      if (ym - prev < cd) return null;
      O.seen[spec.dkey] = ym;
    }
    var h = h32(prov + "|" + spec.src + "|" + (O.seq + 1) + "|" + (spec.title || ""));
    var rawVec = spec.vec ? fullV(spec.vec) : srcVec(spec.src, spec.ctx || {});
    var evals = {};
    gids().forEach(function (g) { evals[g] = Math.round(clamp(fin(rawVec[g], 0) + ((h32(g + "|" + h) % 9) - 4), -95, 95)); });
    var D_fin = dimOf(G, prov, "finance");
    var it = {
      id: "op" + (++O.seq),
      src: spec.src,
      title: String(spec.title || (shortProv(prov) + "群众关切事项")).slice(0, 38),
      sub: String(spec.sub || "").slice(0, 52),
      prov: prov,
      dept: spec.dept || sm.dept,
      sev: clamp(fin(spec.sev, 3), 1, 5),
      people: Math.max(40, Math.round(fin(spec.people, 1500))),
      cap: spec.spreadCap || sm.cap,
      scope: "local",
      spreadProvs: [prov],
      spreadLv: 0,
      everSpread: false,
      localOnly: true,
      stage: 0,
      stages: [],
      heat: clamp(Math.round(20 + fin(spec.sev, 3) * 7 + fin(spec.mediaBoost, 0) * 0.55), 15, 88),
      trust: clamp(Math.round(54 - fin(spec.sev, 3) * 2), 30, 62),
      deptResp: clamp(Math.round(30 + D_fin * 0.25), 24, 58),
      handle: 0,
      evals: evals,
      polId: spec.polId || "",
      mvId: "", watchId: "", govId: "",
      newsIds: [], firstNewsId: "",
      invest: null, modDone: false, modText: "", polOp: null,
      investWan: 0, govDone: false, backlash: false,
      acts: {}, cool: {},
      mediaBoost: fin(spec.mediaBoost, 0),
      basis: spec.basis || {},
      status: "active", closeWhy: "",
      ym0: ym, closedYm: 0
    };
    /* 阶段 0：局部反映 */
    var vecMM = vecMaxMin(it.evals);
    var s0Txt = shortProv(prov) + "群众通过信访窗口、社区议事与网络留言反映「" + it.title + "」（涉及约 " + fmtNum(it.people) + " 人）；"
      + gNameOf(vecMM.hiG) + "评价偏正（" + (it.evals[vecMM.hiG] >= 0 ? "+" : "") + it.evals[vecMM.hiG] + "），"
      + gNameOf(vecMM.loG) + "意见较大（" + it.evals[vecMM.loG] + "）。";
    it.stages.push({ k: 0, n: ST_N[0], y: G.year, m: G.month, ym: ym, txt: s0Txt, newsId: spec.newsId || "" });
    if (spec.newsId) {
      it.firstNewsId = spec.newsId;
      it.newsIds = [spec.newsId];
    } else {
      var art0 = pubNews(G, it, { y: G.year, m: G.month }, {
        cat: "local", outlet: provOutlet(G, prov), importance: 2, noAlt: true,
        title: shortProv(prov) + "群众反映：" + it.title,
        sub: it.sub || ("涉及约 " + fmtNum(it.people) + " 人，属地部门已接报登记"),
        body: [
          shortProv(prov) + "近日有群众反映" + it.title + "，涉及约 " + fmtNum(it.people) + " 人。",
          "属地" + it.dept + "已接报登记，表示将核实具体情况并依法依规处理。",
          "目前该诉求主要在属地范围内传播，不同群体对此看法不一。"
        ],
        facts: [{ k: "涉及人数", v: fmtNum(it.people) + " 人" }, { k: "承办部门", v: it.dept }, { k: "传播阶段", v: "局部反映" }]
      });
      if (it.stages[0] && art0) it.stages[0].newsId = art0.id;
    }
    O.items.push(it);
    O.stat.src[it.src]++; O.stat.total++;
    O.srcLast[it.src] = ym;
    O.ui.sel = O.ui.sel || it.id;
    return it;
  }

  function fmtNum(n) { n = Math.round(fin(n, 0)); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function runNextStage(G, O, it, ctx, force) {
    if (!it || it.status !== "active") return false;
    var k = it.stages.length;
    if (k < 1 || k > 5) return false;
    var last = it.stages[it.stages.length - 1], gap = ST_GAP[k];
    if (k === 1 && it.mediaBoost >= 18) gap = 0;
    if (!force && fin(ctx.ym, ymNow(G)) - last.ym < gap) return false;
    var h = h32(it.id + ":st" + k + ":" + ctx.ym), y = ctx.y, m = ctx.m, ym = ctx.ym, art = null, txt = "";
    var minorLocal = it.sev <= 2 && it.src !== "accident";
    var fullPress = it.sev >= 4 || it.src === "accident" || it.everSpread || it.scope === "region" || it.scope === "nation" || it.mediaBoost >= 18;
    var midPress = !fullPress && it.sev === 3;
    var mm = vecMaxMin(it.evals);

    if (k === 1) {
      /* 1. 地方媒体关注 */
      var provMed = provOutlet(G, it.prov);
      if (it.cap !== "local" || it.heat >= 34) it.scope = "prov";
      var imp = (it.sev >= 3 || it.people >= 3000 || it.cap !== "local") ? 3 : 2;
      if (!minorLocal) art = pubNews(G, it, ctx, {
        cat: "local", col: "difang", outlet: provMed, importance: imp,
        title: "记者走访" + shortProv(it.prov) + "：「" + shortTitle(it.title, 18) + "」背后的心声",
        sub: gNameOf(mm.hiG) + "较为支持，" + gNameOf(mm.loG) + "呼吁尽快拿出办法",
        body: [
          "本报驻" + shortProv(it.prov) + "记者实地走访了解到，近期「" + it.title + "」持续引发关注，初步估算涉及约 " + fmtNum(it.people) + " 人。",
          "采访中各方评价并不一致：相对受益的" + gNameOf(mm.hiG) + "净评价为 +" + Math.max(0, it.evals[mm.hiG]) + "，而" + gNameOf(mm.loG) + "净评价降至 " + it.evals[mm.loG] + "，诉求集中在切身利益兑现。",
          "属地有关部门表示已关注到相关舆情，正在研究处理办法。本报将持续跟踪。"
        ],
        facts: [{ k: "受访分歧", v: gNameOf(mm.hiG) + " +" + Math.max(0, it.evals[mm.hiG]) + " / " + gNameOf(mm.loG) + " " + it.evals[mm.loG] }, { k: "热度", v: String(it.heat) }]
      });
      txt = "地方媒体（" + outletNameSafe(G, provMed) + "）跟进报道并实地采访，事件由街头巷议进入公共版面；受访群体意见分化明显（" + gNameOf(mm.loG) + "最不满）。";
      if (art) {
        it.firstNewsId = it.firstNewsId || art.id;
        /* 新闻督办链互认：重要度≥3 列入督办台账 */
        if (imp >= 3) {
          try {
            var wr = HX.news.watch(G, art.id);
            if (wr && wr.ok) {
              var N = HX.news.ensure(G);
              for (var wi = 0; wi < N.watch.length; wi++) if (N.watch[wi] && N.watch[wi].newsId === art.id) { it.watchId = N.watch[wi].id; break; }
              if (it.watchId) O.stat.watchLinked++;
            }
          } catch (eW) { }
        }
        /* 多声部各说链互认：重要事件落四声自述（news 已禁自动 voice，这里显式落一条并回记 mvId） */
        if (it.sev >= 3 || it.cap !== "local" || it.src === "policy") {
          try {
            if (HX.multiVoice && HX.multiVoice.land) {
              var mkind = it.src === "accident" ? "accident" : (it.src === "policy" ? "policy" : (it.src === "official" ? "personnel" : "policy"));
              var mev = HX.multiVoice.land(G, {
                kind: mkind === "personnel" ? "policy" : mkind,
                title: art.title, sub: art.sub || it.sub, place: it.prov, outlet: provMed,
                newsId: art.id, eventKey: art.eventKey, cat: art.cat
              });
              if (mev && mev.id) { it.mvId = mev.id; O.stat.mvLinked++; }
            }
          } catch (eMv) { }
        }
      }
      it.heat = clamp(it.heat + 6, 0, 100);
    } else if (k === 2) {
      /* 2. 相关部门回应 */
      var D_fin = dimOf(G, it.prov, "finance");
      var dAdd = 4 + Math.round((D_fin - 50) * 0.2) + (it.handle >= 20 ? 8 : 0) + ((h % 7) - 3);
      it.deptResp = clamp(Math.round(it.deptResp + dAdd), 15, 96);
      var formal = it.deptResp >= 50;
      if (formal) it.trust = clamp(it.trust + 5, 0, 100);
      else { it.trust = clamp(it.trust - 2, 0, 100); it.heat = clamp(it.heat + 3, 0, 100); }
      if (fullPress) { art = pubNews(G, it, ctx, {
        cat: "local", col: "shizheng", outlet: (it.scope === "region" || it.scope === "nation") ? "zsrb" : provOutlet(G, it.prov), importance: 2,
        title: it.dept + "就「" + shortTitle(it.title, 16) + "」作出回应",
        sub: formal ? "表示将分类施策、限期反馈办理进展" : "表示已启动核实，具体方案仍在研究",
        body: [
          "针对舆论关注的「" + it.title + "」，" + it.dept + "今日公开回应，称已组织专人核实有关情况。",
          formal ? "回应提出具体办理步骤与时间节点，表示将按涉及群体分类推进落实，并及时公布阶段性结果。" : "回应主要重申将依法依规处理，未给出具体时间表，部分受访者认为仍偏原则性。",
          "（本事件后续进展将持续公开。）"
        ],
        facts: [{ k: "回应部门", v: it.dept }, { k: "回应扎实度", v: it.deptResp + " 分" }]
      }); }
      txt = it.dept + "公开回应（回应扎实度 " + it.deptResp + " 分）：" + (formal ? "给出分类办理方向与时间表，舆论情绪有所缓和。" : "回应偏原则性，部分群众仍在观望具体兑现。");
    } else if (k === 3) {
      /* 3. 上级关注与传播范围动态判定 */
      var monthsOpen = Math.max(0, ym - it.ym0);
      var logP = Math.min(22, Math.log(Math.max(10, it.people)) / Math.LN10 * 7);
      var sc = it.sev * 12 + logP + it.mediaBoost + it.heat * 0.18 + monthsOpen * 2 - it.handle * 0.3 - it.trust * 0.1 + (h % 15);
      var cand = sc >= 80 ? 3 : sc >= 60 ? 2 : sc >= 38 ? 1 : 0;
      var maxLv = it.cap === "local" ? (it.sev >= 4 ? 1 : 0) : (it.cap === "prov" ? (it.sev >= 5 && it.handle < 15 ? 2 : 1) : (it.cap === "region" ? (sc > 88 && it.sev >= 4 ? 3 : 2) : 3));
      var lv = Math.min(cand, maxLv);
      if (it.handle >= 45 && lv > 0) lv--; /* 前期实质处置到位，显著压制跨省/全国扩散 */
      it.spreadLv = lv;
      if (lv === 0) { it.scope = "local"; it.spreadProvs = [it.prov]; }
      else if (lv === 1) { it.scope = "prov"; it.spreadProvs = [it.prov]; }
      else if (lv === 2) {
        it.scope = "region";
        it.spreadProvs = pickOtherProvs(G, it.prov, 2);
      } else {
        it.scope = "nation";
        it.spreadProvs = pickOtherProvs(G, it.prov, 5);
      }
      if (it.scope === "region" || it.scope === "nation") {
        if (!it.everSpread) { it.everSpread = true; O.stat.spreadN++; if (it.scope === "nation") O.stat.nationN++; }
        it.localOnly = false;
      } else if (it.scope === "prov" && it.cap === "local" && it.sev <= 2) {
        it.localOnly = true;
      }
      var outlet3 = lv === 3 ? "zsrb" : (lv === 2 ? "ggpl" : provOutlet(G, it.prov));
      if (fullPress || lv >= 2) { art = pubNews(G, it, ctx, {
        cat: lv >= 2 ? "society" : "local", col: lv >= 2 ? "shehui" : "difang", outlet: outlet3, importance: lv >= 2 ? 3 : 2,
        title: lv === 0 ? "上级信访部门批转属地限时办理「" + shortTitle(it.title, 14) + "」"
          : (lv === 1 ? shortProv(it.prov) + "上级部门关注「" + shortTitle(it.title, 14) + "」办理进展"
          : (lv === 2 ? "跨省媒体聚焦「" + shortTitle(it.title, 12) + "」：周边地区跟进核查" : "全国媒体聚焦「" + shortTitle(it.title, 14) + "」")),
        sub: lv === 0 ? "舆情止于属地办理，未出现跨地区扩散" : (lv === 1 ? "省内舆论持续关注，跨省扩散风险暂未形成" : ("事件已扩散至" + SCOPE_N[it.scope] + "，上级要求挂牌督办")),
        body: [
          lv === 0 ? "鉴于「" + it.title + "」主要涉及属地局部群众切身利益，上级信访与行业主管部门批转属地限期核查办理，要求按月反馈，不层层升级。" : "随着「" + it.title + "」热度持续，上级部门与更高层级媒体开始关注此事。",
          "从传播态势看，当前事件影响范围为「" + SCOPE_N[it.scope] + "」（覆盖地区：" + it.spreadProvs.map(shortProv).join("、") + "），综合严重度 " + it.sev + " 级、涉及人数、前期处置进展与媒体关注后评估扩散等级为 " + lv + " 级。",
          "上级有关部门要求把解决实际问题与回应社会关切结合起来，防止矛盾积压或处置不当引发次生舆情。"
        ],
        facts: [{ k: "传播范围", v: SCOPE_N[it.scope] }, { k: "涉及地区", v: it.spreadProvs.map(shortProv).join("、") }]
      }); }
      txt = lv === 0 ? "上级批转属地限期办理，舆情止于属地局部，未向全省/跨省扩散。" : ("上级关注并挂牌跟踪，传播范围评估为「" + SCOPE_N[it.scope] + "」（覆盖 " + it.spreadProvs.map(shortProv).join("、") + "）。");
      /* 上级关注后仍无多声部的大事补落各说 */
      if (!it.mvId && it.scope !== "local") {
        try {
          if (HX.multiVoice && HX.multiVoice.land) {
            var mev3 = HX.multiVoice.land(G, { kind: it.src === "accident" ? "accident" : "policy", title: art ? art.title : it.title, sub: it.sub, place: it.prov, outlet: outlet3, newsId: art ? art.id : "", eventKey: "opmv:" + it.id, cat: "policy" });
            if (mev3 && mev3.id) { it.mvId = mev3.id; O.stat.mvLinked++; }
          }
        } catch (eMv3) { }
      }
      if (!it.govId && (lv >= 2 || (lv === 1 && it.sev >= 3 && it.heat >= 40) || it.sev >= 5)) it.govId = pushGovTopic(G, O, it, topicTxt(it, "督办", "办理进展（舆情" + SCOPE_N[it.scope] + "）"), "上级交办", lv >= 2 ? "prov" : (lv === 1 ? "prov" : "city"), true);
    } else if (k === 4) {
      /* 4. 处理结果 */
      var resScore = it.handle * 0.65 + it.deptResp * 0.35 + (it.invest && it.invest.done ? 8 : -6) + (h % 11) - 5;
      var good = resScore >= 50;
      var line = "";
      if (good) {
        it.handle = clamp(it.handle + 12, 0, 100);
        it.trust = clamp(it.trust + 12, 0, 100);
        it.heat = clamp(it.heat - 28, 5, 100);
        Object.keys(it.evals).forEach(function (g) {
          it.evals[g] = it.evals[g] < 0 ? Math.round(it.evals[g] * 0.45) : clamp(it.evals[g] + 3, -95, 95);
        });
        var dimK = it.src === "accident" ? "safety" : (it.src === "mededu" ? "livelihood" : (it.src === "house" || it.src === "project" ? "economy" : "livelihood"));
        var row = provRow(G, it.prov);
        if (row && row.dims) row.dims[dimK] = clamp(fin(row.dims[dimK], 50) + 1, 0, 100);
        line = "实质处置见效（成效分 " + Math.round(resScore) + "）：矛盾根源得到化解，舆情热度回落至 " + it.heat + "，群众信任回升至 " + it.trust + "。";
      } else {
        it.trust = clamp(it.trust - 9, 5, 100);
        it.heat = clamp(it.heat + 8, 0, 100);
        Object.keys(it.evals).forEach(function (g) { if (it.evals[g] < 0) it.evals[g] = clamp(it.evals[g] - 6, -95, 95); });
        if (it.heat > 72 && it.scope !== "local") it.backlash = true;
        line = "处置未达预期（成效分 " + Math.round(resScore) + "）：问题尚未彻底兑现，群众质疑处置停留在纸面，热度反弹至 " + it.heat + "。";
      }
      art = pubNews(G, it, ctx, {
        cat: "local", col: "shizheng", outlet: it.scope === "nation" ? "zsrb" : provOutlet(G, it.prov), importance: 2,
        title: "「" + shortTitle(it.title, 14) + "」处理结果公布：" + (good ? "问题清单逐项销号" : "部分问题整改仍未到位"),
        sub: good ? "热度降至 " + it.heat + "，社会信任回升" : "热度反弹至 " + it.heat + "，" + (it.backlash ? "出现次生舆情争议" : "群众要求继续跟进"),
        body: [
          "就社会关注的「" + it.title + "」，属地政府及" + it.dept + "今日通报处理结果。",
          "通报介绍了核查认定情况、已采取的具体措施" + (it.investWan > 0 ? "（累计投入专项资金约 " + Math.round(it.investWan) + " 万元）" : "") + (it.modDone ? "（已调整相关政策执行口径）" : "") + "。",
          "第三方民意回访显示，处理成效综合评分 " + Math.round(resScore) + " 分，" + (good ? "多数受访者认可办理诚意与结果，网络讨论热度明显回落。" : "仍有较多受访者对整改进度表示不满，讨论热度出现回升。")
        ],
        facts: [{ k: "成效评分", v: Math.round(resScore) + " 分" }, { k: "当前热度", v: String(it.heat) }, { k: "社会信任", v: String(it.trust) }]
      });
      txt = line;
    } else if (k === 5) {
      /* 5. 后续评价（写回 intGroups 脉冲、信访与舆情温度账本，办结督办闭环） */
      var mmEnd = vecMaxMin(it.evals), goodEnd = !it.backlash && (it.trust >= 40 || it.handle >= 55);
      var statBag = { n: 0 };
      G8().forEach(function (g) {
        var val = it.evals[g.gid];
        if (Math.abs(val) >= 8) pushIntgImpulse(G, g.gid, clamp(val * 0.14, -10, 10), 4, "舆情后续评价·" + shortTitle(it.title, 10), statBag);
      });
      O.stat.intgPush += statBag.n;
      G.local.petition = clamp(fin(G.local.petition, 20) + (goodEnd ? -3 : 2), 0, 100);
      G.local.sentiment = clamp(fin(G.local.sentiment, 20) + (goodEnd ? -3 : 2), 0, 100);
      if (G.stats) {
        G.stats.trust = clamp(fin(G.stats.trust, 50) + (goodEnd ? 1.2 : -1.2), 0, 100);
        G.stats.popularity = clamp(fin(G.stats.popularity, 50) + (goodEnd ? 0.8 : -0.8), 0, 100);
      }
      /* 办结新闻督办 */
      if (it.watchId) {
        try { HX.news.closeWatch(G, it.watchId); } catch (eCw) { }
      }
      if (fullPress) { art = pubNews(G, it, ctx, {
        cat: "local", col: "difang", outlet: provOutlet(G, it.prov), importance: 2,
        title: "回访「" + shortTitle(it.title, 14) + "」后续：当事人怎么看处理结果",
        sub: "支持面： " + gNameOf(mmEnd.hiG) + "；仍有保留意见：" + gNameOf(mmEnd.loG),
        body: [
          "距离「" + it.title + "」集中处理已过去一段时间，本报回访了相关当事群体与基层社区。",
          "回访显示，目前" + gNameOf(mmEnd.hiG) + "对处理结果评价最高（净评价 " + it.evals[mmEnd.hiG] + "），而" + gNameOf(mmEnd.loG) + "仍存有保留意见（净评价 " + it.evals[mmEnd.loG] + "）。",
          goodEnd ? "总体看，大多数受访群众认为问题得到了较妥善解决，当地信访与舆情压力随之回落。" : "部分受访者认为问题只解决了一部分，相关诉求已转入常态化跟踪办理。"
        ],
        facts: [{ k: "回访结论", v: goodEnd ? "总体认可" : "部分认可" }, { k: "净评价最高群体", v: gNameOf(mmEnd.hiG) }, { k: "净评价最低群体", v: gNameOf(mmEnd.loG) }]
      }); }
      it.status = "closed";
      it.closedYm = ym;
      it.closeWhy = goodEnd ? "妥善处置并获多数群体认可" : (it.backlash ? "处置迟缓引发次生争议后逐步降温" : "阶段性办结，部分群体仍有保留意见");
      O.stat.resolved++;
      if (!it.everSpread) O.stat.localOnly++;
      if (goodEnd) O.stat.good++; else O.stat.mixed++;
      txt = "后续回访评价发布：结果已转化为各群体持续 4 个月的情绪脉冲（" + statBag.n + " 项写入群体账），信访与舆情温度相应调整，督办事项办结归档。";
    }
    var stNewsId = art ? art.id : (it.newsIds && it.newsIds.length ? it.newsIds[it.newsIds.length - 1] : (it.firstNewsId || ""));
    it.stages.push({ k: k, n: ST_N[k], y: y, m: m, ym: ym, txt: txt, newsId: stNewsId });
    it.stage = k;
    it.upYm = ym;
    return true;
  }

  function shortTitle(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n) + "…" : s; }
  function outletNameSafe(G, id) {
    try { if (HX.news && HX.news.outletName) return HX.news.outletName(id) || id; } catch (e) { }
    return id;
  }
  function pickOtherProvs(G, baseProv, count) {
    var rs = provRows(G).map(function (r) { return r.name; }).filter(function (n) { return n !== baseProv; });
    var out = [baseProv], h = h32(baseProv + "|spread|" + count), n = rs.length;
    for (var i = 0; out.length < count + 1 && i < 40; i++) {
      var cand = rs[(h + i * 7) % n];
      if (cand && out.indexOf(cand) < 0) out.push(cand);
    }
    return out;
  }

  /* ============================================================
     七、10 类来源真实账本采集
     ============================================================ */
  function collectSources(G, O, ctx) {
    var ym = ctx.ym, spawned = 0, bySrc = {};
    SRC10.forEach(function (s) { bySrc[s.k] = 0; });
    function canSpawn(srcK, prio) {
      /* prio：与重大突发事件（如直播灾害）直接挂钩的舆情不受每月 1 件轮转名额限制，活跃池上限也放宽到 14 */
      if (activeCount(O) >= (prio ? 14 : 10)) return false;
      if (!prio && spawned >= 1) return false;
      if ((bySrc[srcK] || 0) >= 1) return false; /* 每个来源每月最多 1 件，10 类轮转均衡产出 */
      return true;
    }
    function noteSpawn(srcK) { bySrc[srcK] = (bySrc[srcK] || 0) + 1; }
    var steps = [];
    steps.push({ k: "news", fn: function () {

    try {
      var nItems = (G.news && G.news.items) || [];
      for (var i = 0; i < nItems.length && canSpawn("news"); i++) {
        var ni = nItems[i];
        if (!ni || ni.same || fin(ni.importance, 1) < 3) continue;
        if (/^op:/.test(ni.eventKey || "")) continue;
        if (/统计公报|统计月报|经济运行|舆情|作出回应|回访|处理结果|政府工作报告|年度贺词|讲话|出席|会见/.test(ni.title || "")) continue;
        if (!/民生|工资|欠薪|房价|就业|失业|医院|医疗|学校|教育|环境|污染|事故|安全|养老|菜价|补贴|企业|项目|交通|收费|物业/.test((ni.title || "") + (ni.sub || ""))) continue;
        if (O.newsSeen[ni.id]) continue;
        var nprov = pickProvFromText(G, (ni.title || "") + " " + (ni.sub || ""), (ni.related && ni.related.regions && ni.related.regions[0]) || "");
        if (fin(O.seen["nwp:" + nprov], -99) > ym - 4) continue;
        O.newsSeen[ni.id] = ym;
        var nsp = spawn(G, {
          src: "news", prov: nprov, title: ni.title, sub: ni.sub || "", sev: clamp(fin(ni.importance, 3), 2, 4),
          people: 2000 + (h32(ni.id) % 9000), spreadCap: ni.importance >= 4 ? "region" : "prov",
          vec: vecForText((ni.title || "") + (ni.sub || ""), { G: G, src: "news" }),
          mediaBoost: 20, newsId: ni.id, dkey: "nwc:" + ni.id, cd: 99,
          basis: { imp: ni.importance }
        });
        if (nsp) {
          O.seen["nwp:" + nprov] = ym;
          if (nsp.newsIds.indexOf(ni.id) < 0) nsp.newsIds.unshift(ni.id);
        }
      }
      /* 修剪 newsSeen 键数 */
      var nk = Object.keys(O.newsSeen);
      if (nk.length > 140) nk.slice(0, nk.length - 140).forEach(function (k) { delete O.newsSeen[k]; });
    } catch (eN) {}
    } });
    steps.push({ k: "policy", fn: function () {

    try {
      if (canSpawn("policy")) {
        var P = HX.policy && HX.policy.ensure ? HX.policy.ensure(G) : null, term = P && P.terms && P.terms.length ? P.terms[P.terms.length - 1] : null;
        var bestP = null, bestSpan = 25, bestEv = null;
        (term ? (term.policies || []) : []).forEach(function (pid) {
          var p = P.policies[pid];
          if (!p || (p.stage !== "implementing" && p.stage !== "adjusting")) return;
          if (fin(O.seen["pol:" + p.id], -999) > ym - 8) return;
          var ev = policyEval8(G, p), mm = vecMaxMin(ev);
          if (mm.span >= bestSpan) { bestSpan = mm.span; bestP = p; bestEv = ev; }
        });
        if (!bestP && ym - fin(O.srcLast.policy, -99) >= 5 && term) {
          (term.policies || []).some(function (pid) {
            var p = P.policies[pid];
            if (!p || (p.stage !== "implementing" && p.stage !== "adjusting")) return false;
            bestP = p; bestEv = policyEval8(G, p); return true;
          });
        }
        if (bestP && bestEv) {
          var vecP = {}; bestEv.forEach(function (x) { vecP[x.gid] = x.val; });
          var mmP = vecMaxMin(vecP);
          var pprov = pickPolicyProv(G, bestP, ym);
          spawn(G, {
            src: "policy", prov: pprov,
            title: "「" + shortTitle(bestP.name || "新政策", 18) + "」实施反响分化",
            sub: gNameOf(mmP.hiG) + "叫好，" + gNameOf(mmP.loG) + "担心自身利益受损",
            sev: bestSpan >= 45 ? 4 : 3, people: 8000 + (h32(bestP.id + ym) % 32000),
            spreadCap: "region", vec: vecP, polId: bestP.id, mediaBoost: 8,
            dkey: "pol:" + bestP.id, cd: 8,
            basis: { exec: Math.round(fin(bestP.lastExec, 0.85) * 100), tpl: bestP.tplId || "" }
          });
        }
      }
    } catch (eP) {}
    } });
    steps.push({ k: "bankrupt", fn: function () {

    try {
      if (canSpawn("bankrupt")) {
        var chs = (HX.econ && HX.econ.chainsOf) ? HX.econ.chainsOf(G) : [];
        for (var ci = chs.length - 1; ci >= 0 && ci >= chs.length - 8; ci--) {
          var ch = chs[ci];
          if (!ch || !ch.entName) continue;
          if (spawn(G, {
            src: "bankrupt", prov: ch.prov,
            title: ch.entName + "破产后的职工安置与债务处置引热议",
            sub: "涉及职工 " + fmtNum(ch.jobs || 500) + " 人，再就业与欠薪清偿受关注",
            sev: (ch.jobs || 0) >= 800 ? 4 : 3, people: Math.max(300, ch.jobs || 500),
            spreadCap: (ch.jobs || 0) >= 1000 ? "region" : "prov",
            basis: { jobs: ch.jobs || 0, debt: Math.round(ch.debt || 0) },
            dkey: "bk:" + ch.id, cd: 36
          })) { break; }
        }
      }
    } catch (eB) {}
    } });
    steps.push({ k: "house", fn: function () {

    try {
      var hsChanged = false;
      provRows(G).forEach(function (r) {
        var mp = macroProv(G, r.name), bp = fin(mp.goods && mp.goods.build && mp.goods.build.p, 100), invR = fin(mp.investmentRate, 0.35);
        var hv = r2(bp * (1 + (invR - 0.32) * 0.5));
        var snap = O.houseSnap[r.name];
        if (!snap || ym - snap.ym >= 3) {
          var chg = snap && snap.v > 0 ? (hv / snap.v - 1) * 100 : 0;
          O.houseSnap[r.name] = { v: hv, chg: r2(chg), ym: ym };
          if (snap && Math.abs(chg) >= 2.0) hsChanged = true;
        }
      });
      if (canSpawn("house") && (hsChanged || ym - fin(O.srcLast.house, -99) >= 5)) {
        var pickP = null, pickAbs = -1;
        provRows(G).forEach(function (r) {
          var sn = O.houseSnap[r.name]; if (!sn) return;
          if (fin(O.seen["hp:" + r.name], -999) > ym - 6) return;
          var a = Math.abs(fin(sn.chg, 0)) + (ym - fin(O.srcLast.house, -99) >= 5 ? 0.5 : 0);
          if (a > pickAbs) { pickAbs = a; pickP = { r: r, sn: sn }; }
        });
        if (pickP && pickAbs >= 0.4) {
          var chgP = fin(pickP.sn.chg, 0), rising = chgP >= 0;
          if (spawn(G, {
            src: "house", prov: pickP.r.name,
            title: shortProv(pickP.r.name) + "楼市价格" + (rising ? "上行" : "回落") + "，购房者与有房者反应两极",
            sub: "季度价格指标变动 " + (chgP >= 0 ? "+" : "") + r1(chgP) + "%，置业成本与资产预期分歧加大",
            sev: Math.abs(chgP) >= 4 ? 4 : 3, people: 15000 + (h32(pickP.r.name + ym) % 30000),
            spreadCap: "prov", vec: srcVec("house", { rising: rising }),
            ctx: { rising: rising }, basis: { chg: r2(chgP) },
            dkey: "hp:" + pickP.r.name, cd: 6
          }));
        }
      }
    } catch (eH) {}
    } });
    steps.push({ k: "jobs", fn: function () {

    try {
      if (canSpawn("jobs") && (ym - fin(O.srcLast.jobs, -99) >= 3)) {
        var candJ = [];
        provRows(G).forEach(function (r) {
          if (fin(O.seen["jb:" + r.name], -999) > ym - 7) return;
          var u = fin(macroProv(G, r.name).unemployment, 5.2);
          candJ.push({ r: r, u: u });
        });
        candJ.sort(function (a, b) { return b.u - a.u; });
        var cj = candJ[0], strongJ = cj && cj.u >= 5.6;
        if (cj && (strongJ || ym - fin(O.srcLast.jobs, -99) >= 6)) {
          var popJ = fin(cj.r.pop, 4000), peopleJ = Math.max(2000, Math.round(popJ * 10000 * (cj.u / 100) * 0.05));
          if (spawn(G, {
            src: "jobs", prov: cj.r.name,
            title: shortProv(cj.r.name) + "就业压力显现：青年与灵活零工求职竞争加剧",
            sub: "城镇调查失业率约 " + r1(cj.u) + "%，岗位供给与求职预期错位",
            sev: cj.u >= 7 ? 4 : 3, people: peopleJ, spreadCap: cj.u >= 7 ? "region" : "prov",
            basis: { unemp: r1(cj.u) }, dkey: "jb:" + cj.r.name, cd: 7
          }));
        }
      }
    } catch (eJ) {}
    } });
    steps.push({ k: "mededu", fn: function () {

    try {
      if (canSpawn("mededu") && (ym - fin(O.srcLast.mededu, -99) >= 3)) {
        var S = HX.society && HX.society.ensure ? HX.society.ensure(G) : null, gaps = (S && S.gaps) || {};
        var topG = null, topR = -1;
        provRows(G).forEach(function (r) {
          var g = gaps[r.name]; if (!g) return;
          if (fin(O.seen["me:" + r.name], -999) > ym - 7) return;
          var rate = Math.max(fin(g.eduR, 0), fin(g.medR, 0));
          if (rate > topR) { topR = rate; topG = { r: r.name, g: g }; }
        });
        if (topG && (topR >= 0.05 || ym - fin(O.srcLast.mededu, -99) >= 6)) {
          var isMed = fin(topG.g.medR, 0) > fin(topG.g.eduR, 0);
          var rGap = isMed ? fin(topG.g.medR, 0) : fin(topG.g.eduR, 0), gapN = isMed ? fin(topG.g.med, 0) : fin(topG.g.edu, 0);
          if (spawn(G, {
            src: "mededu", prov: topG.r,
            title: shortProv(topG.r) + (isMed ? "看病床位紧张" : "学位供给缺口") + "，群众集中反映" + (isMed ? "就医难" : "入学难"),
            sub: (isMed ? "床位缺口率约 " : "学位缺口率约 ") + r1(rGap * 100) + "%（缺口约 " + fmtNum(gapN) + (isMed ? " 张）" : " 个）"),
            sev: rGap >= 0.15 ? 4 : 3, people: Math.max(1200, Math.round(gapN * 3)), spreadCap: "prov",
            vec: srcVec("mededu", { kind: isMed ? "med" : "edu" }), ctx: { kind: isMed ? "med" : "edu" },
            basis: { kind: isMed ? "med" : "edu", rate: r2(rGap), gap: gapN },
            dkey: "me:" + topG.r, cd: 7
          }));
        }
      }
    } catch (eM) {}
    } });
    steps.push({ k: "accident", fn: function () {

    try {
      /* 直播灾害→公共安全事故舆情：每 3 个月最多 1 起（优先主政地灾害），避免重大灾害频繁时挤占其他来源 */
      if (canSpawn("accident", 2) && ym - fin(O.srcLast.accident, -99) >= 3) {
        var evs = (G.live && G.live.ev) || [];
        var pvA = playerProv(G), pickA = null;
        for (var li = evs.length - 1; li >= 0; li--) {
          var lvEv = evs[li];
          if (!lvEv || lvEv.kind !== "disaster") continue;
          if (O.seen["acc:" + lvEv.id]) continue;
          var lp0 = pickProvFromText(G, (lvEv.place || "") + (lvEv.title || ""), "");
          if (!pickA) pickA = lvEv;
          if (pvA && lp0 === pvA) { pickA = lvEv; break; }
        }
        if (pickA) {
          var lprov = pickProvFromText(G, (pickA.place || "") + (pickA.title || ""), "");
          spawn(G, {
            src: "accident", prov: lprov,
            title: pickA.title || (shortProv(lprov) + "发生突发灾害事故"),
            sub: pickA.sub || "抢险救援、伤亡善后与物资保障牵动舆论神经",
            sev: 5, people: 25000 + (h32(pickA.id) % 50000), spreadCap: "nation", mediaBoost: 16,
            basis: { liveId: pickA.id }, dkey: "accl:" + pickA.id, cd: 36
          });
          O.seen["acc:" + pickA.id] = ym;
        }
      }
      if (canSpawn("accident") && ym - fin(O.srcLast.accident, -99) >= 3) {
        var worstS = null;
        provRows(G).forEach(function (r) {
          if (fin(O.seen["sfl:" + r.name], -999) > ym - 7) return;
          var sf = dimOf(G, r.name, "safety");
          if (!worstS || sf < worstS.sf) worstS = { name: r.name, sf: sf };
        });
        if (worstS && (worstS.sf < 40 || ym - fin(O.srcLast.accident, -99) >= 7)) {
          var sevA = worstS.sf < 38 ? 4 : 3;
          if (spawn(G, {
            src: "accident", prov: worstS.name,
            title: shortProv(worstS.name) + (sevA >= 4 ? "一企业发生安全生产事故，善后与追责受关注" : "安全生产隐患整治不力引群众担忧"),
            sub: "辖区平安建设/安全底账评分降至 " + Math.round(worstS.sf) + " 分，职工与周边居民要求彻查",
            sev: sevA, people: sevA >= 4 ? 12000 + (h32(worstS.name + ym) % 18000) : 4500,
            spreadCap: sevA >= 4 ? "nation" : "region", basis: { safety: Math.round(worstS.sf) },
            dkey: "sfl:" + worstS.name, cd: 7
          }));
        }
      }
    } catch (eA) {}
    } });
    steps.push({ k: "project", fn: function () {

    try {
      if (canSpawn("project")) {
        var evs2 = (G.live && G.live.ev) || [], foundP = false;
        for (var li2 = evs2.length - 1; li2 >= 0; li2--) {
          var pe = evs2[li2];
          if (!pe || (pe.kind !== "project" && pe.kind !== "completion") || O.seen["prj:" + pe.id]) continue;
          O.seen["prj:" + pe.id] = ym;
          var pprov2 = pickProvFromText(G, (pe.place || "") + (pe.title || ""), "");
          if (spawn(G, {
            src: "project", prov: pprov2,
            title: shortTitle(pe.title || (shortProv(pprov2) + "重大工程开工"), 24) + "引发多方评价",
            sub: pe.sub || "建设方、周边群众与未来用工者各有期待与顾虑",
            sev: 3, people: 9000 + (h32(pe.id) % 22000), spreadCap: "region", basis: { liveId: pe.id },
            dkey: "prjl:" + pe.id, cd: 36
          })) { foundP = true; break; }
        }
        if (!foundP && canSpawn("project") && ym - fin(O.srcLast.project, -99) >= 4) {
          var topInv = null;
          provRows(G).forEach(function (r) {
            if (fin(O.seen["pjv:" + r.name], -999) > ym - 6) return;
            var inv = fin(macroProv(G, r.name).investmentRate, 0.3);
            if (!topInv || inv > topInv.inv) topInv = { name: r.name, inv: inv };
          });
          if (topInv && spawn(G, {
            src: "project", prov: topInv.name,
            title: shortProv(topInv.name) + "重大产业项目集中开工，就业红利与征地顾虑并存",
            sub: "投资强度约 " + r1(topInv.inv * 100) + "%，沿线村社关注补偿与施工影响",
            sev: 3, people: 11000 + (h32(topInv.name + ym) % 15000), spreadCap: "region",
            basis: { invRate: r2(topInv.inv) }, dkey: "pjv:" + topInv.name, cd: 6
          }));
        }
      }
    } catch (ePr) {}
    } });
    steps.push({ k: "official", fn: function () {

    try {
      if (canSpawn("official")) {
        var nList = (G.news && G.news.items) || [], doneO = false;
        for (var oi = 0; oi < Math.min(50, nList.length); oi++) {
          var on = nList[oi];
          if (!on || on.same || fin(on.importance, 1) < 2) continue;
          if (!/约谈|问责|处分|被查|免职|通报批评|作风/.test(on.title || "")) continue;
          if (O.newsSeen["of:" + on.id]) continue;
          O.newsSeen["of:" + on.id] = ym;
          var oprov = pickProvFromText(G, (on.title || "") + " " + (on.sub || ""), "");
          if (fin(O.seen["ofp:" + oprov], -999) > ym - 5) continue;
          var osp = spawn(G, {
            src: "official", prov: oprov, title: on.title, sub: on.sub || "",
            sev: 4, people: 6000 + (h32(on.id) % 14000), spreadCap: "region",
            newsId: on.id, mediaBoost: 14, basis: { imp: on.importance },
            dkey: "ofc:" + on.id, cd: 99
          });
          if (osp) {
            O.seen["ofp:" + oprov] = ym; doneO = true;
            if (osp.newsIds.indexOf(on.id) < 0) osp.newsIds.unshift(on.id);
            break;
          }
        }
        if (!doneO && canSpawn("official") && ym - fin(O.srcLast.official, -99) >= 5) {
          var petP = null;
          provRows(G).forEach(function (r) {
            if (fin(O.seen["ofb:" + r.name], -999) > ym - 6) return;
            var pet = dimOf(G, r.name, "petition");
            if (!petP || pet > petP.pet) petP = { name: r.name, pet: pet };
          });
          if (petP && spawn(G, {
            src: "official", prov: petP.name,
            title: shortProv(petP.name) + "多名群众投诉窗口推诿与办事拖延，干部作风问题曝光",
            sub: "辖区治理/信访压力指标处于高位（" + Math.round(petP.pet) + "），问责呼声升温",
            sev: 3, people: 5200 + (h32(petP.name + ym) % 9000), spreadCap: "region",
            basis: { pet: Math.round(petP.pet) }, dkey: "ofb:" + petP.name, cd: 6
          }));
        }
      }
    } catch (eO) {}
    } });
    steps.push({ k: "complaint", fn: function () {

    try {
      if (canSpawn("complaint")) {
        var hc = (G.hhChain && G.hhChain.events) || [], foundC = false;
        for (var hi = hc.length - 1; hi >= 0; hi--) {
          var ce = hc[hi];
          if (!ce || ce.dir !== "bad" || ce.done || O.seen["cm:" + ce.id]) continue;
          O.seen["cm:" + ce.id] = ym;
          var cprov = ce.provName || playerProv(G);
          if (spawn(G, {
            src: "complaint", prov: cprov,
            title: shortTitle(ce.title || "群众家庭遭遇求助", 22) + "：受影响家庭反映诉求",
            sub: "相关家庭希望属地尽快给出救助与解决方案",
            sev: fin(ce.sev, 0.5) >= 0.65 ? 3 : 2, people: 240 + (h32(ce.id) % 680),
            spreadCap: fin(ce.sev, 0.5) >= 0.7 ? "prov" : "local",
            basis: { hcId: ce.id, sev: r2(ce.sev || 0.5) }, dkey: "cmc:" + ce.id, cd: 36
          })) { foundC = true; break; }
        }
        if (!foundC && canSpawn("complaint") && ym - fin(O.srcLast.complaint, -99) >= 3) {
          var cpProv = playerProv(G), cpPet = fin(G.local && G.local.petition, 20);
          provRows(G).forEach(function (r) {
            var pet = dimOf(G, r.name, "petition");
            if (pet > cpPet && fin(O.seen["cmp:" + r.name], -999) <= ym - 5) { cpProv = r.name; cpPet = pet; }
          });
          if (spawn(G, {
            src: "complaint", prov: cpProv,
            title: shortProv(cpProv) + "部分群众集中反映物业、办证与欠薪等身边烦心事",
            sub: "诉求来自社区信访接待记录，涉及规模有限、属地区域性强",
            sev: cpPet >= 45 ? 2 : 1, people: 180 + (h32(cpProv + ym) % 420),
            spreadCap: "local", basis: { pet: Math.round(cpPet) },
            dkey: "cmp:" + cpProv, cd: 4
          }));
        }
      }
    } catch (eC) {}
    } });

    /* 按月轮转执行顺序，避免前序来源挤占后序来源的名额 */
    var startIdx = ((Math.round(ym) % 10) + 10) % 10;
    for (var si = 0; si < steps.length; si++) {
      var st = steps[(startIdx + si) % steps.length];
      if (spawned >= 3 || activeCount(O) >= 14) break;
      var before = O.stat.src[st.k] || 0;
      try { st.fn(); } catch (eStep) {}
      var gained = (O.stat.src[st.k] || 0) - before;
      spawned += gained; bySrc[st.k] = (bySrc[st.k] || 0) + gained;
    }
    return spawned;
  }

  function pickProvFromText(G, txt, firstCand) {
    txt = String(txt || "");
    var rs = provRows(G);
    if (firstCand) {
      for (var i = 0; i < rs.length; i++) if (rs[i].name === firstCand || shortProv(rs[i].name) === shortProv(firstCand)) return rs[i].name;
    }
    for (var j = 0; j < rs.length; j++) if (rs[j].name && txt.indexOf(rs[j].name) >= 0) return rs[j].name;
    for (var k = 0; k < rs.length; k++) if (shortProv(rs[k].name).length >= 2 && txt.indexOf(shortProv(rs[k].name)) >= 0) return rs[k].name;
    return playerProv(G) || (rs[0] && rs[0].name) || "";
  }
  function pickPolicyProv(G, p, ym) {
    var pp = playerProv(G);
    if (p && p.scope && /全国/.test(String(p.scope))) return pp;
    if (p && p.regional && p.regional[pp]) return pp;
    return pp;
  }

  /* ============================================================
     八、玩家 7 类处置动作（不同动作 → 不同账本与群体后果）
     ============================================================ */
  function adjustEvals(it, table, mul) {
    Object.keys(table || {}).forEach(function (g) {
      if (g in it.evals) it.evals[g] = Math.round(clamp(it.evals[g] + table[g] * (mul || 1), -95, 95));
    });
  }

  function act(G, id, key) {
    G = G || G_(); if (!G) return { ok: false, msg: "无存档" };
    var O = ensure(G), it = findItem(O, id), A = ACT[key];
    if (!A) return { ok: false, msg: "未知的处置动作" };
    var p = permOf(G, key, it);
    if (!p.ok) return { ok: false, msg: p.why || "当前不可执行" };
    var ctx = { y: G.year, m: G.month, ym: ymNow(G) };
    var msg = "", detail = {}, bonusMul = (it.invest && it.invest.done) ? 1.35 : 1.0;
    var row = provRow(G, it.prov), costWan = 0, energySpent = A.cost;
    var watchW = it.watchId ? findWatch(G, it.watchId) : null;

    if (key === "investigate") {
      /* 1. 调查问题：查明事实与根因（结果影响后续所有动作效果） */
      var h = h32(it.id + "|inv"), D_saf = dimOf(G, it.prov, "safety");
      var truth = h % 10 < (it.src === "news" && it.mediaBoost < 25 ? 6 : 8); /* 真实账本问题多属实，个别媒体夸大稿存部分失实 */
      if (it.src === "news" && (h % 7 === 0)) truth = false; /* 少数报道存在夸大/失实成分 */
      G.energy = clamp(fin(G.energy, 0) - A.cost, 0, 100);
      it.invest = {
        done: true, truth: truth, by: G.pcName || "你", y: G.year, m: G.month,
        txt: truth ? ("核查确认群众反映的核心问题属实（涉及 " + fmtNum(it.people) + " 人），症结在" + it.dept + "政策执行/资源配置环节，已锁定责任清单") : ("核查发现报道部分情况被放大或存在误读，核心矛盾主要集中在局部环节（约 " + Math.round(it.people * 0.35) + " 人受影响），需澄清并针对性补救")
      };
      it.handle = clamp(it.handle + 14, 0, 100);
      it.deptResp = clamp(it.deptResp + 8, 0, 100);
      if (truth) { it.trust = clamp(it.trust + 3, 0, 100); it.heat = clamp(it.heat - 5, 0, 100); }
      else {
        it.heat = clamp(it.heat - 14, 0, 100);
        Object.keys(it.evals).forEach(function (g) { if (it.evals[g] < 0) it.evals[g] = Math.round(it.evals[g] * 0.65); });
      }
      detail.dimNote = "辖区安全底账 " + Math.round(D_saf) + " 分";
      var artI = pubNews(G, it, ctx, {
        cat: "local", outlet: provOutlet(G, it.prov), importance: 2,
        title: (G.pcName || "工作组") + "牵头核查「" + shortTitle(it.title, 12) + "」：" + (truth ? "反映主要问题属实" : "部分报道情况存在出入"),
        sub: "调查结论公开，后续处置将按核查清单推进",
        body: [it.invest.txt + "。", "调查组要求属地部门对照清单拿出具体整改时限，并向社会公布核查依据。"],
        facts: [{ k: "核查结论", v: truth ? "问题属实" : "部分失实/放大" }, { k: "后续处置加成", v: "+35%" }]
      });
      detail.newsId = artI && artI.id;
      it.cool.investigate = ctx.ym + 99;
      msg = it.invest.txt + "（后续整改与财政投入效果 +35%）";
    } else if (key === "reply") {
      /* 2. 要求部门回应：优先复用新闻督办批转（HX.news.replyWatch 自带 4 精力与正式回应稿） */
      var usedWatch = false;
      if (watchW && watchW.status === "open" && HX.news.replyWatch) {
        var rr = HX.news.replyWatch(G, watchW.id);
        if (rr && rr.ok) { usedWatch = true; energySpent = 4; }
      }
      if (!usedWatch) {
        G.energy = clamp(fin(G.energy, 0) - A.cost, 0, 100);
        energySpent = A.cost;
        pubNews(G, it, ctx, {
          cat: "local", outlet: provOutlet(G, it.prov), importance: 2,
          title: "经批转督办，" + it.dept + "就「" + shortTitle(it.title, 12) + "」公开回应",
          sub: (it.invest && it.invest.done) ? "按核查结论给出分类办理步骤" : "承诺核实后限期反馈",
          body: [
            "针对舆情关切，经上级/本级批转，" + it.dept + "今日作出公开回应。",
            (it.invest && it.invest.done && it.invest.truth) ? "回应援引核查报告列出的问题清单，提出逐项整改措施与完成时限。" : "回应表示已责成下属单位核查，将视情况公布进一步处理办法。"
          ]
        });
      }
      var sharp = (it.invest && it.invest.done) || it.deptResp >= 50 || usedWatch;
      it.deptResp = clamp(it.deptResp + (sharp ? 14 : 8), 0, 100);
      it.handle = clamp(it.handle + 6, 0, 100);
      if (sharp) {
        it.heat = clamp(it.heat - 10, 0, 100); it.trust = clamp(it.trust + 6, 0, 100);
        adjustEvals(it, { worker: 4, flex: 4, retired: 4, student: 3, farm: 3 });
        msg = "已批转责任部门回应并公开办理路径，热度回落至 " + it.heat + "（耗精力 " + energySpent + "）" + (usedWatch ? "，同步更新新闻督办台账" : "");
      } else {
        it.heat = clamp(it.heat - 2, 0, 100);
        adjustEvals(it, { worker: -2, flex: -2 });
        msg = "部门已回应，但因前期未实地核查、口径偏原则，仅小幅降温（热度 " + it.heat + "，耗精力 " + energySpent + "）";
      }
      /* 若传播链正卡在阶段 1→2 之间，玩家批转可直接促成「相关部门回应」阶段 */
      if (it.stages.length === 2) runNextStage(G, O, it, ctx, true);
    } else if (key === "coordinate") {
      /* 3. 召开协调会议：写政府 pending 议题 + 减推诿 + 公职人员短期承压 */
      G.energy = clamp(fin(G.energy, 0) - A.cost, 0, 100);
      var pdId = pushGovTopic(G, O, it, topicTxt(it, "召开协调会专题研究", "处置（舆情交办）"), G.pcName || "你", it.scope === "nation" ? "nation" : "prov");
      it.govId = pdId || it.govId;
      it.handle = clamp(it.handle + 18, 0, 100);
      it.deptResp = clamp(it.deptResp + 14, 0, 100);
      it.trust = clamp(it.trust + 5, 0, 100);
      it.heat = clamp(it.heat - 8, 0, 100);
      adjustEvals(it, { civil: -3, worker: 6, biz: 5, farm: 6, flex: 5, retired: 4, student: 4, tech: 4 });
      pubNews(G, it, ctx, {
        cat: "politics", col: "shizheng", outlet: provOutlet(G, it.prov), importance: 2,
        title: "多部门协调会研究解决「" + shortTitle(it.title, 14) + "」",
        sub: "明确牵头单位与协办责任，议题已提请政府会议审议",
        body: ["围绕「" + it.title + "」暴露出的跨部门职责交叉问题，有关方面召开协调会议，" + it.dept + "及相关部门负责人参加。", "会议逐项明确牵头单位、配合单位与办理时限，并将相关处置方案提请政府会议集体研究。"]
      });
      msg = "协调会已召开并形成责任清单，议题已提交政府会议（" + (pdId || "纳入既有议题") + "）；跨部门推诿减少，基层公职人员短期协调负担略增。";
    } else if (key === "modify") {
      /* 4. 修改政策：真实调用 HX.policy.act（adjustProv/proposeAdjust 满足条件时）+ 利益重新分配 */
      G.energy = clamp(G.energy - A.cost, 0, 100);
      var polRes = null, polName = "相关民生与分配政策", chosen = null;
      try {
        var P = HX.policy.ensure(G);
        if (it.polId && P.policies[it.polId]) chosen = P.policies[it.polId];
        if (!chosen) {
          var term = P.terms && P.terms.length ? P.terms[P.terms.length - 1] : null;
          (term ? (term.policies || []) : []).some(function (pid) {
            var p0 = P.policies[pid];
            if (p0 && p0.stage === "implementing") { chosen = p0; return true; }
            return false;
          });
        }
        if (chosen) {
          polName = chosen.name || polName;
          if (it.prov === playerProv(G) && HX.policy.canOp(G, chosen, "adjustProv").ok) polRes = { op: "adjustProv", r: HX.policy.act(G, "adjustProv", chosen.id) };
          else if (HX.policy.canOp && HX.policy.canOp(G, chosen, "proposeAdjust").ok) polRes = { op: "proposeAdjust", r: HX.policy.act(G, "proposeAdjust", chosen.id) };
        }
      } catch (ePol) { polRes = { err: String(ePol && ePol.message || ePol) }; }
      it.polOp = polRes ? (polRes.op ? { op: polRes.op, ok: !!(polRes.r && polRes.r.ok), msg: (polRes.r && polRes.r.msg) || "" } : { err: polRes.err || "" }) : null;
      it.modDone = true;
      /* 按各群体当前净评价重新分配：负评群体补偿性上调，正评群体让渡一部分红利（不免费午餐） */
      var negCnt = 0, posCnt = 0;
      Object.keys(it.evals).forEach(function (g) { if (it.evals[g] <= -6) negCnt++; else if (it.evals[g] >= 10) posCnt++; });
      Object.keys(it.evals).forEach(function (g) {
        var v = it.evals[g];
        if (v < -6) it.evals[g] = clamp(v + Math.round(22 * bonusMul), -95, 95);
        else if (v >= 10) it.evals[g] = clamp(v - 8, -95, 95);
      });
      if (row && row.dims) row.dims.finance = clamp(fin(row.dims.finance, 50) - 1, 0, 100);
      if (G.local) G.local.finance = clamp(fin(G.local.finance, 50) - 1, 0, 100);
      it.handle = clamp(it.handle + 22, 0, 100);
      it.heat = clamp(it.heat - 16, 0, 100);
      it.trust = clamp(it.trust + 8, 0, 100);
      pubNews(G, it, ctx, {
        cat: "policy", col: "jingji", outlet: it.scope === "nation" ? "zsrb" : "cygc", importance: 2,
        title: "针对舆情反映调整政策口径：" + shortTitle(polName, 18),
        sub: "向利益受损群体倾斜补偿，同步规范执行边界",
        body: [
          "为回应「" + it.title + "」中不同群体反映集中的利益冲突，有关部门对《" + polName + "》相关执行口径作出针对性调整。",
          "调整重点照顾此前评价偏负的群体（如" + topNegGroup(it) + "），同时适度收敛此前获益偏高群体的超额优惠，避免政策反复架空其他群体。",
          (it.polOp && it.polOp.msg) ? ("政策系统记录：" + it.polOp.msg) : "相关调整已记入本级执行方案与政策评估台账。"
        ],
        facts: [{ k: "调整对象", v: polName }, { k: "受损群体补偿", v: "+" + Math.round(22 * bonusMul) }, { k: "受益群体让利", v: "-8" }]
      });
      msg = "已完成针对「" + shortTitle(polName, 14) + "」的政策口径调整：原不满群体评价大幅回升，原获益群体让利约 8 点，地方财政压力微增" + (it.polOp && it.polOp.ok ? "；已同步执行 HX.policy " + it.polOp.op : "") + "。";
    } else if (key === "budget") {
      /* 5. 增加财政投入：真实走 HX.economy.addBudgetSpend（受 35% 财政收入上限约束） */
      var br = budgetRoom(G, p.tier), cost = br.cost;
      G.energy = clamp(G.energy - A.cost, 0, 100);
      costWan = cost;
      var tierStr = tierOf(G), rowSelf = (typeof root.selfJurisRow === "function" && root.selfJurisRow()) || row, led = rowSelf && rowSelf.ledger, b0 = led ? fin(led.queueSpend, 0) : 0;
      try {
        if (HX.economy && HX.economy.addBudgetSpend) HX.economy.addBudgetSpend(G.juris, tierStr, cost);
        else if (led) led.queueSpend = b0 + cost;
      } catch (eB) { if (led) led.queueSpend = b0 + cost; }
      if (led && !(fin(led.queueSpend, 0) >= b0 + cost)) led.queueSpend = b0 + cost;
      it.investWan = fin(it.investWan, 0) + cost;
      it.handle = clamp(it.handle + Math.round(26 * bonusMul), 0, 100);
      it.heat = clamp(it.heat - 14, 0, 100);
      it.trust = clamp(it.trust + 9, 0, 100);
      it.deptResp = clamp(it.deptResp + 6, 0, 100);
      adjustEvals(it, { worker: 12, flex: 12, farm: 12, student: 10, retired: 10, tech: 8, civil: -2, biz: -3 });
      pubNews(G, it, ctx, {
        cat: "finance", col: "jingji", outlet: "cjgc", importance: 2,
        title: shortProv(it.prov) + "增拨专项资金 " + cost + " 万元回应「" + shortTitle(it.title, 12) + "」",
        sub: "资金列入本级预算执行（受收入 35% 支出上限约束）",
        body: [
          "针对「" + it.title + "」反映的资金缺口，本级财政核拨专项经费 " + cost + " 万元，用于问题处置与受影响群众帮扶。",
          "财政部门表示，该项支出已纳入本级预算执行控制口径（不超过本级收入 35% 的支出上限），后续将跟踪资金拨付与使用效果。"
        ],
        facts: [{ k: "核拨资金", v: cost + " 万元" }, { k: "累计投入", v: it.investWan + " 万元" }]
      });
      msg = "已增拨财政资金 " + cost + " 万元投入处置（累计 " + it.investWan + " 万元），实质进度升至 " + it.handle + "，民生相关群体普遍加分，财政与其他领域略感挤占。";
    } else if (key === "explain") {
      /* 6. 公开解释：有事实与整改则降温，只说不做则反噬热度 */
      G.energy = clamp(G.energy - A.cost, 0, 100);
      var solid = (it.invest && it.invest.done) || it.handle >= 30;
      var hE = h32(it.id + "|explain|" + ctx.ym), sincere = solid || (hE % 10 >= 7); /* 即便没实质动作也有少数靠透明说明过关的情况 */
      if (sincere) {
        it.heat = clamp(it.heat - (solid ? 16 : 7), 0, 100);
        it.trust = clamp(it.trust + (solid ? 8 : 3), 0, 100);
        adjustEvals(it, { tech: 5, student: 5, civil: 3, retired: 3, worker: solid ? 5 : 1, flex: solid ? 5 : 1 });
        msg = "召开公开说明会并公布依据（有调查或整改进展支撑），舆论热度降至 " + it.heat + "，社会信任升至 " + it.trust + "。";
      } else {
        it.heat = clamp(it.heat + 9, 0, 100);
        it.trust = clamp(it.trust - 6, 0, 100);
        it.mediaBoost = fin(it.mediaBoost, 0) + 4; /* 反噬带来额外媒体关注 */
        adjustEvals(it, { worker: -5, flex: -6, farm: -4, student: -5, retired: -5, tech: -3 });
        msg = "未实地调查也无实质整改进展便公开解释，被舆论批评「空泛表态、回避问题」：热度不降反升至 " + it.heat + "，信任跌至 " + it.trust + "，扩散风险加大！";
      }
      detail.sincere = sincere;
      pubNews(G, it, ctx, {
        cat: "society", col: "shehui", outlet: it.scope === "nation" ? "ggpl" : provOutlet(G, it.prov), importance: 2,
        title: "官方就「" + shortTitle(it.title, 12) + "」举行公开说明会回应质疑",
        sub: sincere ? "摆事实、列进度，回应社会关切" : "舆论对说明内容评价不一，部分质疑仍存",
        body: [
          "围绕「" + it.title + "」，有关负责人出席公开说明会，回应媒体和群众代表提问。",
          sincere ? "说明会通报了核查依据与正在落实的具体举措，现场展示了工作台账与时间表，多数到场记者表示解答较为清晰。" : "说明会主要介绍了工作原则和总体考虑，面对具体赔偿、时限与责任追问时多次表示「正在研究」，现场部分群众代表并不满意。"
        ],
        facts: [{ k: "说明效果", v: sincere ? "有效降温" : "被指空泛、热度反升" }, { k: "当前热度", v: String(it.heat) }]
      });
    } else if (key === "rectify") {
      /* 7. 督促整改：优先复用 HX.news.inspectWatch（自带 6 精力、省域维度修正、督查通报、gov.watchInspect） */
      var usedInspect = false, inspMsg = "";
      if (watchW && !watchW.inspected && watchW.status !== "closed" && HX.news.inspectWatch) {
        var ir = HX.news.inspectWatch(G, watchW.id);
        if (ir && ir.ok) { usedInspect = true; energySpent = 6; inspMsg = ir.msg || ""; }
      }
      if (!usedInspect) {
        G.energy = clamp(G.energy - A.cost, 0, 100);
        energySpent = A.cost;
        if (row && row.dims) {
          var dk = it.src === "accident" ? "safety" : (it.src === "mededu" || it.src === "jobs" ? "livelihood" : "petition");
          row.dims[dk] = clamp(fin(row.dims[dk], 50) + (dk === "petition" ? -3 : 3), 0, 100);
        }
        G.local.petition = clamp(fin(G.local.petition, 20) - 2, 0, 100);
        pubNews(G, it, ctx, {
          cat: "politics", col: "shizheng", outlet: provOutlet(G, it.prov), importance: 2,
          title: "专项整改督促组进驻" + shortProv(it.prov) + "：限期整改「" + shortTitle(it.title, 12) + "」",
          sub: "下发问题清单，两个月后通报整改结果",
          body: ["针对「" + it.title + "」，督促整改工作组进驻属地，调阅台账并实地核查整改落实情况。", "工作组要求对查摆出的问题限期销号，并将整改进度纳入部门考核。"]
        });
        inspMsg = "已派工作组督促整改并修正属地对应维度账本";
      } else {
        it.watchInspected = true;
      }
      it.handle = clamp(it.handle + Math.round(22 * bonusMul), 0, 100);
      it.deptResp = clamp(it.deptResp + 10, 0, 100);
      it.heat = clamp(it.heat - 12, 0, 100);
      it.trust = clamp(it.trust + 6, 0, 100);
      adjustEvals(it, { worker: 7, flex: 7, retired: 6, farm: 6, student: 5, tech: 5, biz: 3, civil: -3 });
      /* 若对应多声部各说尚未处置，督促整改同步触发各说「照单处置」后账（精力充足时） */
      if (it.mvId && HX.multiVoice && HX.multiVoice.respond) {
        try {
          var M = HX.multiVoice.ensure(G), foundE = (M.events || []).filter(function (x) { return x && x.id === it.mvId; })[0];
          if (foundE && !foundE.resp && fin(G.energy, 0) >= 2) {
            var mr = HX.multiVoice.respond(G, it.mvId, "handle");
            if (mr && mr.ok) detail.mvResp = true;
          }
        } catch (eMvr) { }
      }
      msg = (inspMsg || "督促整改已下达") + "：实质整改进度升至 " + it.handle + "，热度回落至 " + it.heat + (it.invest && it.invest.done ? "（经调查核实加成 +35%）" : "") + "。";
    }

    it.acts[key] = fin(it.acts[key], 0) + 1;
    if (key !== "investigate" && key !== "modify") it.cool[key] = ctx.ym + 2;
    O.stat.acts[key]++;
    O.log.unshift({
      id: it.id, src: it.src, title: shortTitle(it.title, 22), k: key, n: A.n,
      y: G.year, m: G.month, ok: true, msg: msg.slice(0, 110)
    });
    while (O.log.length > 40) O.log.pop();
    pushLogText(G, "舆情处置 · " + A.n + "：「" + it.title + "」— " + shortTitle(msg, 46), detail.sincere === false ? "warn" : "good");
    try { if (typeof root.save === "function") root.save(); } catch (eS) { }
    return { ok: true, msg: msg, detail: detail, fx: { energy: -energySpent, costWan: costWan, heat: it.heat, trust: it.trust, handle: it.handle } };
  }

  function actDom(key, id) {
    var G = G_(); if (!G) return false;
    var r = act(G, id, key);
    try { if (!r.ok && root.toast) root.toast(r.msg || "操作未完成"); else if (root.toast) root.toast(r.msg || "已办理"); } catch (e) { }
    try { if (root.render) root.render(); } catch (e2) { }
    return r;
  }

  /* ============================================================
     九、月度推进与有界清理
     ============================================================ */
  function pruneSeen(O, ym) {
    Object.keys(O.seen).forEach(function (k) { if (ym - fin(O.seen[k], ym) > 12) delete O.seen[k]; });
  }
  function pruneItems(O) {
    var actArr = [], closedArr = [];
    O.items.forEach(function (x) { if (x && x.status === "active") actArr.push(x); else if (x) closedArr.push(x); });
    while (actArr.length > 14) {
      /* 超上限时把最老的进行中事件直接推进到后续评价收尾，不无声消失 */
      var oldest = actArr[0], G = G_();
      try {
        var ctx = { y: G.year, m: G.month, ym: ymNow(G) };
        while (oldest && oldest.status === "active" && oldest.stages.length <= 5) runNextStage(G, O, oldest, ctx, true);
      } catch (eP) { }
      if (oldest && oldest.status === "active") { oldest.status = "closed"; oldest.closeWhy = "转入常态跟踪办理"; oldest.closedYm = ymNow(G); closedArr.push(oldest); }
      actArr.shift();
    }
    closedArr.sort(function (a, b) { return fin(a.closedYm, 0) - fin(b.closedYm, 0); });
    while (closedArr.length > 8) closedArr.shift();
    O.items = closedArr.concat(actArr);
  }

  function monthTick(G, c) {
    G = G || G_(); if (!G) return null;
    var O = ensure(G), y = fin(c && c.year, G.year), m = fin(c && c.month, G.month), ym = y * 12 + m;
    if (O.ym === ym) return O;
    var ctx = { y: y, m: m, ym: ym };
    O.ym = ym;
    O.stat.months++;
    pruneSeen(O, ym);
    try { collectSources(G, O, ctx); } catch (eC) { }

    /* 政府议题上会反馈（consumePending 把 pending 置「已上会」后回流修正处置） */
    O.items.forEach(function (it) {
      if (!it || it.status !== "active" || it.govDone || !it.govId) return;
      try {
        var Gv = HX.gov.ensure(G), pend = Gv.pending || [];
        for (var i = 0; i < pend.length; i++) {
          var q = pend[i];
          if (q && (q.id === it.govId || q.opId === it.id) && q.status !== "待上会") {
            it.govDone = true;
            it.handle = clamp(it.handle + 12, 0, 100);
            it.deptResp = clamp(it.deptResp + 8, 0, 100);
            it.heat = clamp(it.heat - 6, 0, 100);
            break;
          }
        }
      } catch (eG) { }
    });

    /* 推进六段传播链 */
    O.items.slice().forEach(function (it) {
      if (!it || it.status !== "active") return;
      var last = it.stages[it.stages.length - 1] || { ym: it.ym0 };
      /* 每月政府与部门也在推进基础性工作（NPC 不等玩家才运转世界） */
      it.handle = clamp(it.handle + (it.deptResp >= 55 ? 4 : 2), 0, 100);
      if (it.src !== "policy" && it.heat > 35) it.heat = clamp(it.heat - 1, 0, 100);
      if (it.stages.length <= 5) {
        var advanced = runNextStage(G, O, it, ctx, false);
        if (!advanced && ym - last.ym >= 4) runNextStage(G, O, it, ctx, true); /* 防卡死兜底 */
      }
    });

    /* 活跃舆情对现有 G.local 舆情温度/信访账本的月度压力反馈（不新建独立压力账） */
    var actN = 0, hotSum = 0, badN = 0;
    O.items.forEach(function (it) {
      if (!it || it.status !== "active") return;
      actN++; hotSum += it.heat;
      if (it.heat >= 62 && it.handle < 30) badN++;
    });
    if (actN > 0) {
      var avgH = hotSum / actN;
      if (avgH > 62) G.local.sentiment = clamp(fin(G.local.sentiment, 20) + 1, 0, 100);
      else if (avgH < 38) G.local.sentiment = clamp(fin(G.local.sentiment, 20) - 1, 0, 100);
      if (badN >= 3) G.local.petition = clamp(fin(G.local.petition, 20) + (badN >= 6 ? 2 : 1), 0, 100);
    }
    O.pulse.push({ ym: ym, a: actN, h: Math.round(actN ? hotSum / actN : 0), pet: Math.round(fin(G.local.petition, 0)) });
    while (O.pulse.length > 18) O.pulse.shift();
    pruneItems(O);
    return O;
  }

  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        out.push({
          key: "opinion:month:" + Y + ":" + mm, at: ms(Y, mm, 6, 10, 0),
          label: Y + "年" + mm + "月社会舆情与传播链推进",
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

  /* ============================================================
     十、查询视图
     ============================================================ */
  function groupOpinion(G) {
    G = G || G_();
    var O = ensure(G), arr = [];
    try { arr = HX.intGroups.compute(G) || []; } catch (e) { }
    var byG = {}; arr.forEach(function (g) { byG[g.id] = g; });
    var gs = G8(), out = [];
    gs.forEach(function (g) {
      var wSum = 0, vSum = 0, pos = 0, neg = 0, topIt = null, topAbs = 0;
      O.items.forEach(function (it) {
        if (!it || it.status !== "active") return;
        var v = fin(it.evals[g.gid], 0);
        if (Math.abs(v) > topAbs) { topAbs = Math.abs(v); topIt = it; }
        if (v >= 10) pos++; else if (v <= -10) neg++;
        var w = 0.5 + it.heat / 100;
        wSum += w; vSum += v * w;
      });
      var net = wSum > 0 ? Math.round(vSum / wSum) : 0, ig = byG[g.gid];
      out.push({
        key: g.key, gid: g.gid, name: g.n, ur: g.ur,
        sat: ig ? ig.sat : 50, igWord: ig ? ig.word : "观望", share: ig ? ig.share : 10,
        topWorry: ig ? ig.topWorry : "",
        net: net, netWord: evalWord(net), pos: pos, neg: neg,
        topTitle: topIt ? topIt.title : "", topId: topIt ? topIt.id : ""
      });
    });
    return out;
  }

  function overviewOf(G) {
    G = G || G_();
    var O = ensure(G), sc = { local: 0, prov: 0, region: 0, nation: 0 }, stg = [0, 0, 0, 0, 0, 0];
    O.items.forEach(function (it) {
      if (!it || it.status !== "active") return;
      sc[it.scope] = (sc[it.scope] || 0) + 1;
      stg[clamp(it.stage, 0, 5)]++;
    });
    var lastAnnual = null;
    try { lastAnnual = HX.econ && HX.econ.overviewOf ? HX.econ.overviewOf(G).phase : null; } catch (e) { }
    return {
      activeN: activeCount(O), scopeC: sc, stageC: stg, srcStat: O.stat.src, stat: O.stat,
      groups: groupOpinion(G), pulse: O.pulse.slice(-12), cyclePhase: lastAnnual,
      petition: r1(fin(G.local && G.local.petition, 0)), sentiment: r1(fin(G.local && G.local.sentiment, 0))
    };
  }

  function linksOf(G, id) {
    G = G || G_();
    var O = ensure(G), it = findItem(O, id), out = { news: [], watch: null, mv: null, gov: [], polName: "" };
    if (!it) return out;
    try {
      var N = HX.news.ensure(G), ek = "op:" + it.id;
      out.news = (N.items || []).filter(function (x) { return x && (x.eventKey === ek || it.newsIds.indexOf(x.id) >= 0); }).slice(0, 10);
      out.watch = it.watchId ? findWatch(G, it.watchId) : null;
      if (!out.watch) {
        /* 若 ring 队列轮转掉了原条目，按 eventKey 找仍在台账中的督办 */
        (N.watch || []).forEach(function (w) { if (!out.watch && w && w.eventKey === ek) out.watch = w; });
      }
    } catch (e) { }
    try {
      if (it.mvId && HX.multiVoice && HX.multiVoice.ensure) {
        var M = HX.multiVoice.ensure(G);
        (M.events || []).some(function (e) { if (e && e.id === it.mvId) { out.mv = e; return true; } return false; });
      }
    } catch (e2) { }
    try {
      var Gv = HX.gov.ensure(G);
      (Gv.pending || []).forEach(function (p) { if (p && (p.id === it.govId || p.opId === it.id)) out.gov.push(p); });
      (Gv.meet || []).slice(-8).forEach(function (m) {
        if (m && Array.isArray(m.tasks)) m.tasks.forEach(function (t) {
          if (t && typeof t.t === "string" && (t.t.indexOf(shortProv(it.prov)) >= 0) && t.t.indexOf("舆情") >= 0) out.gov.push({ id: m.id, text: t.t, status: t.status || "在办", ym: m.ym });
        });
      });
    } catch (e3) { }
    try {
      if (it.polId && HX.policy && HX.policy.ensure) {
        var P = HX.policy.ensure(G), p = P.policies[it.polId];
        if (p) out.polName = p.name;
      }
    } catch (e4) { }
    return out;
  }

  /* ============================================================
     十一、界面（G.screen === "opinion"）
     ============================================================ */
  function injectCss() {
    if (!root.document || root.document.getElementById("op-css")) return;
    var st = root.document.createElement("style"); st.id = "op-css";
    st.textContent = [
      ".op-wrap{max-width:1360px;margin:0 auto}",
      ".op-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}",
      ".op-tab{min-height:44px;padding:0 16px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);font-size:13px;cursor:pointer}",
      ".op-tab.on,.op-pickbtn.on{background:var(--navy)!important;border-color:var(--navy)!important;color:var(--paper)!important}",
      ".op-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:14px 16px;margin-bottom:14px}",
      ".op-panel h3{margin:0 0 10px;font-size:15px;color:var(--ink)}",
      ".op-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".op-kpi{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:10px 12px}",
      ".op-kpi span{display:block;font-size:11px;color:var(--ink-3)}",
      ".op-kpi b{display:block;font-size:16px;margin-top:4px;color:var(--ink)}",
      ".op-g8{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".op-gcard{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px;cursor:pointer;text-align:left}",
      ".op-gcard.on{border-color:var(--seal);background:var(--paper)}",
      ".op-row{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px 14px;margin-bottom:10px;cursor:pointer}",
      ".op-row.on{border-color:var(--seal);background:var(--paper)}",
      ".op-row .t{font-size:14px;font-weight:600;color:var(--ink)}",
      ".op-meta{font-size:12px;color:var(--ink-3);line-height:1.65;margin-top:4px;word-break:break-word}",
      ".op-badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper-3);color:var(--ink-2);margin:2px 5px 0 0}",
      ".op-badge.seal{color:var(--seal);border-color:var(--seal-soft);background:var(--seal-soft)}",
      ".op-badge.pine{color:var(--pine);border-color:var(--pine-soft);background:var(--pine-soft)}",
      ".op-badge.gold{color:var(--gold);border-color:var(--gold-soft);background:var(--gold-soft)}",
      ".op-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
      ".op-btn{min-height:44px;padding:6px 13px;border-radius:var(--r);border:1px solid var(--navy);background:var(--navy);color:var(--paper);font-size:12.5px;cursor:pointer;text-align:left}",
      ".op-btn.ghost{background:var(--paper-2);color:var(--ink-2);border-color:var(--line-2)}",
      ".op-btn[disabled]{opacity:.55;cursor:not-allowed;background:var(--paper-3);color:var(--ink-3);border-color:var(--line-2)}",
      ".op-step{border-left:2px solid var(--line-2);padding:4px 0 10px 12px;margin-left:4px}",
      ".op-step.done{border-left-color:var(--pine)}",
      ".op-step.cur{border-left-color:var(--gold)}",
      ".op-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
      ".op-chip{font-size:11.5px;padding:3px 8px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper)}",
      ".op-ok{color:var(--pine)}.op-bad{color:var(--seal)}",
      ".op-bar{height:6px;border-radius:4px;background:var(--paper-3);overflow:hidden;margin-top:5px}",
      ".op-bar i{display:block;height:100%;background:var(--navy)}",
      ".op-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
      "@media (max-width:980px){.op-kpis,.op-g8{grid-template-columns:repeat(2,minmax(0,1fr))}.op-grid2{grid-template-columns:minmax(0,1fr)}}",
      "@media (max-width:760px){.op-panel{padding:12px}.op-tab{flex:1 1 40%;padding:0 10px}.op-btn{flex:1 1 100%}}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(st);
    try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
  }

  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var O = ensure(G);
    if (opts && opts.tab) O.ui.tab = opts.tab;
    if (opts && opts.id) { O.ui.sel = opts.id; O.ui.tab = "detail"; }
    if (typeof root.openScreen === "function") root.openScreen("opinion");
    else { G.screen = "opinion"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function setTab(tab) { var G = G_(); if (!G) return; var O = ensure(G); O.ui.tab = tab; if (typeof root.render === "function") root.render(); }
  function setFilter(f) { var G = G_(); if (!G) return; var O = ensure(G); O.ui.filter = f; if (typeof root.render === "function") root.render(); }
  function sel(id) { var G = G_(); if (!G) return; var O = ensure(G); O.ui.sel = id; O.ui.tab = "detail"; if (typeof root.render === "function") root.render(); }
  function canBack() { var G = G_(); if (!G || !G.wsim || !G.wsim.opinion) return false; return G.wsim.opinion.ui && G.wsim.opinion.ui.tab === "detail"; }
  function back() { var G = G_(); if (!G) return false; var O = ensure(G); if (O.ui.tab === "detail") { O.ui.tab = "board"; if (typeof root.render === "function") root.render(); return true; } return false; }
  function onPop() { if (!back()) { if (typeof root.closeScreen === "function") root.closeScreen(); } }

  function tabBar(O) {
    var tabs = [["board", "舆情总览与群体"], ["detail", "传播链与处置"], ["src", "来源与政策分歧"], ["log", "处置记录与联动"]];
    return '<div class="op-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="op-tab' + (O.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (O.ui.tab === t[0]) + '" onclick="HX.opinion.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
  }
  function scopeBadge(scope) {
    var cls = scope === "nation" ? "seal" : (scope === "region" ? "gold" : (scope === "prov" ? "" : "pine"));
    return '<span class="op-badge ' + cls + '">' + (SCOPE_N[scope] || scope) + "</span>";
  }
  function evalChipsHtml(it) {
    var h = '<div class="op-chips">';
    G8().forEach(function (g) {
      var v = fin(it.evals[g.gid], 0), col = v >= 7 ? "var(--pine)" : (v <= -7 ? "var(--seal)" : "var(--ink-3)");
      h += '<span class="op-chip" style="color:' + col + '" title="' + esc(g.n + "：" + evalWord(v)) + '">' + esc(g.n) + " " + (v > 0 ? "+" : "") + v + "</span>";
    });
    return h + "</div>";
  }

  function boardHtml(G, O) {
    var ov = overviewOf(G), h = "";
    h += '<div class="op-kpis">'
      + '<div class="op-kpi"><span>进行中舆情事件</span><b>' + ov.activeN + ' 件</b></div>'
      + '<div class="op-kpi"><span>属地局部 / 全省</span><b>' + ov.scopeC.local + " / " + ov.scopeC.prov + ' 件</b></div>'
      + '<div class="op-kpi"><span>跨省 / 全国传播</span><b>' + ov.scopeC.region + " / " + ov.scopeC.nation + ' 件</b></div>'
      + '<div class="op-kpi"><span>舆情温度 / 信访压力</span><b>' + ov.sentiment + " / " + ov.petition + '</b></div>'
      + "</div>";
    if (HX.viz && ov.groups && ov.groups.length) {
      h += '<div class="op-panel"><h3>八类群体满意度</h3>' + HX.viz.bars(ov.groups.map(function (g) { return { n: g.name, v: clamp(fin(g.sat, 0), 0, 100), t: g.sat + " · " + g.igWord, c: (g.sat >= 60 ? "#2f7a4f" : (g.sat >= 45 ? "#b8912f" : "#b4552d")) }; }), { max: 100 }) + "</div>";
    }
    h += '<div class="op-panel"><h3>八类群体态度与利益分歧（对应官方 8 类口径 · 沿用 intGroups 同一套群体账）</h3>'
      + '<div class="op-meta" style="margin-bottom:8px">「满意度」来自既有六类扩展为八类的 HX.intGroups 真账；「事件净评价」汇总当前进行中舆情事件对该群体的冲击（−100~+100）。点击群体卡查看最关心的事件。黑色正号倾向支持、红色倾向反对。</div>'
      + '<div class="op-g8">';
    ov.groups.forEach(function (g) {
      h += '<button type="button" class="op-gcard" onclick="HX.opinion.sel(\'' + esc(g.topId || O.ui.sel) + '\')">'
        + '<div style="font-size:13px;font-weight:600;color:var(--ink)">' + esc(g.name) + ' <span class="op-meta" style="display:inline;font-size:11px">（' + g.ur + " · 占 " + g.share + '%）</span></div>'
        + '<div style="margin-top:6px;font-size:12.5px;color:var(--ink-2)">满意度 <b>' + g.sat + '</b>（' + esc(g.igWord) + '） · 事件净评价 <b class="' + (g.net < 0 ? "op-bad" : "op-ok") + '">' + (g.net > 0 ? "+" : "") + g.net + '</b>（' + esc(g.netWord) + "）</div>"
        + '<div class="op-meta">本批事件中受益面 ' + g.pos + ' 件 / 受损面 ' + g.neg + ' 件</div>'
        + (g.topTitle ? '<div class="op-meta" style="color:var(--ink-2)">最关切：' + esc(shortTitle(g.topTitle, 18)) + '</div>' : "") + "</button>";
    });
    h += "</div></div>";

    /* 进行中事件列表 + 筛选 */
    var filters = [["all", "全部来源"]].concat(SRC10.map(function (s) { return [s.k, s.n]; }));
    h += '<div class="op-picks" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">';
    filters.forEach(function (f) {
      h += '<button type="button" class="op-pickbtn' + (O.ui.filter === f[0] ? " on" : "") + '" style="min-height:44px;padding:0 10px;font-size:12px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);cursor:pointer" onclick="HX.opinion.setFilter(\'' + f[0] + '\')">' + esc(f[1]) + "</button>";
    });
    h += "</div>";
    var list = O.items.filter(function (it) { return it && (O.ui.filter === "all" || it.src === O.ui.filter); });
    list = list.slice().sort(function (a, b) { return (a.status === b.status ? b.upYm - a.upYm : (a.status === "active" ? -1 : 1)); });
    h += '<div class="op-panel"><h3>舆情事件台账（局部反映 → 地方媒体 → 部门回应 → 上级关注 → 处理结果 → 后续评价）</h3>';
    if (!list.length) h += '<div class="op-meta">当前筛选下暂无事件，世界时钟推进后会从真实账本持续采集。</div>';
    list.slice(0, 18).forEach(function (it) {
      h += '<div class="op-row" onclick="HX.opinion.sel(\'' + esc(it.id) + '\')">'
        + '<div class="t">' + esc(it.title) + '</div>'
        + '<div style="margin-top:5px"><span class="op-badge gold">' + esc(SRC_N[it.src].n) + '</span>' + scopeBadge(it.scope)
        + '<span class="op-badge">' + esc(shortProv(it.prov)) + '</span>'
        + '<span class="op-badge ' + (it.status === "closed" ? "pine" : "seal") + '">' + (it.status === "closed" ? "已办结" : ("阶段 " + (it.stage + 1) + "/6 · " + esc(ST_N[it.stage]))) + '</span>'
        + (it.watchId ? '<span class="op-badge">督办互认</span>' : "") + (it.mvId ? '<span class="op-badge">各说互认</span>' : "") + "</div>"
        + '<div class="op-meta">热度 ' + it.heat + ' · 处置进度 ' + it.handle + ' · 信任 ' + it.trust + ' · 已推进 ' + it.stages.length + '/6 段' + (it.status === "closed" ? " · " + esc(it.closeWhy) : "") + "</div>"
        + evalChipsHtml(it) + "</div>";
    });
    return h + "</div>";
  }

  function detailHtml(G, O) {
    var it = findItem(O, O.ui.sel);
    if (!it) {
      O.ui.sel = (O.items.slice(-1)[0] || {}).id || "";
      it = findItem(O, O.ui.sel);
    }
    var h = '<div class="op-btns" style="margin-bottom:12px"><button type="button" class="op-btn ghost" onclick="HX.opinion.setTab(\'board\')">← 返回舆情列表</button></div>';
    if (!it) return h + '<div class="op-panel"><div class="op-meta">尚未有舆情事件记录。推进世界时钟后，10 类真实来源会陆续生成事件。</div></div>';
    var lk = linksOf(G, it.id), tier = tierOf(G), lv = tierLv(tier);
    h += '<div class="op-panel"><h3>' + esc(it.title) + ' <span class="op-badge gold">' + esc(SRC_N[it.src].n) + '</span>' + scopeBadge(it.scope) + '</h3>'
      + '<div class="op-meta">' + esc(it.prov) + ' · 责任部门：' + esc(it.dept) + ' · 严重程度 ' + it.sev + ' 级 · 涉及约 ' + fmtNum(it.people) + ' 人 · 最大扩散边界：' + esc(SCOPE_N[it.cap] || it.cap) + '</div>'
      + '<div class="op-meta">当前身份：' + esc(roleTitle(G)) + '（' + LV_N[lv] + '）。地市级及以下限处置本省舆情，省级限本省或全国性舆情，部委及以上全国可处置。</div>'
      + (HX.viz ? '<div class="op-panel" style="margin-top:10px"><div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center">'
        + HX.viz.gauge(clamp(fin(it.heat, 0), 0, 100), { label: "舆情热度", sub: "高=烧得旺", color: "#b4552d", size: 64, stroke: 8 })
        + HX.viz.gauge(clamp(fin(it.trust, 0), 0, 100), { label: "社会信任", sub: "公众对处置的信任", color: "#2f7a4f", size: 64, stroke: 8 })
        + HX.viz.gauge(clamp(fin(it.handle, 0), 0, 100), { label: "实质处置进度", sub: "调查/整改/问责", color: "#3f6ea8", size: 64, stroke: 8 })
        + HX.viz.gauge(clamp(fin(it.deptResp, 0), 0, 100), { label: "部门回应扎实度", sub: "回应是否具体", color: "#b8912f", size: 64, stroke: 8 })
        + "</div></div>" : '<div class="op-kpis" style="margin-top:10px">'
      + '<div class="op-kpi"><span>舆情热度（高=烧得旺）</span><b>' + it.heat + '</b></div>'
      + '<div class="op-kpi"><span>社会信任</span><b>' + it.trust + '</b></div>'
      + '<div class="op-kpi"><span>实质处置进度</span><b>' + it.handle + '</b></div>'
      + '<div class="op-kpi"><span>部门回应扎实度</span><b>' + it.deptResp + '</b></div></div>')
      + '<div style="margin-top:6px;font-size:12.5px;color:var(--ink-2)"><b>八类群体针对此事的净评价</b>（非单一满意度数字）：</div>'
      + evalChipsHtml(it);
    if (it.invest && it.invest.done) h += '<div class="op-meta" style="margin-top:8px"><b>调查结论：</b>' + esc(it.invest.txt) + '</div>';
    if (it.modDone) h += '<div class="op-meta"><b>政策修订：</b>已调整利益分配口径（原不满群体获补偿，原获益群体适度让利）' + (it.polOp && it.polOp.msg ? " · " + esc(it.polOp.msg) : "") + '</div>';
    if (it.investWan > 0) h += '<div class="op-meta"><b>财政投入：</b>累计核拨 ' + it.investWan + ' 万元专项资金。</div>';

    /* 7 类处置按钮 */
    h += '<div style="margin-top:12px;font-size:13px;font-weight:600;color:var(--ink)">群众意见处置（7 类动作 · 按职位权限开放）</div><div class="op-btns">';
    ACT_LIST.forEach(function (A) {
      var p = permOf(G, A.k, it);
      var label = A.n + (A.k === "budget" ? " · 财政拨款" : " · 精力 " + A.cost);
      var title = A.desc + (p.ok ? "" : "\n不可办理原因：" + p.why);
      h += '<button type="button" class="op-btn" data-act="' + A.k + '" ' + (p.ok ? "" : "disabled ") + 'title="' + esc(title) + '" onclick="HX.opinion.actDom(\'' + A.k + '\',\'' + esc(it.id) + '\')">' + esc(label) + (p.ok ? "" : "（受限）") + "</button>";
    });
    h += '</div><div class="op-meta" style="margin-top:6px">动作细则：调查核实后其余实质动作效果 +35%；修改政策需省级职务且一次性调整利益分配；公开解释若没有调查/整改进展支撑可能反噬热度。点鼠标悬停可查看受限原因。</div>';
    h += '<div style="margin-top:8px;font-size:12px;color:var(--ink-2)">权限速览：'
      + ACT_LIST.map(function (A) { return esc(A.n) + "（" + LV_N[A.minLv].replace("（", " ").slice(0, 6) + "起）"; }).join(" · ") + "</div></div>";

    /* 六段传播链 */
    h += '<div class="op-grid2"><div class="op-panel"><h3>舆情传播链（六段状态机）</h3>';
    for (var i = 0; i < 6; i++) {
      var done = it.stages[i], cur = it.status === "active" && it.stages.length - 1 === i;
      h += '<div class="op-step ' + (done ? "done" : (cur ? "cur" : "")) + '"><div style="font-size:12.5px;color:var(--ink)"><b>' + (i + 1) + ". " + esc(ST_N[i]) + "</b> " + (done ? '<span class="op-meta" style="display:inline">' + esc(absY(G, done.y) + "年" + done.m + "月") + "</span>" : '<span class="op-meta" style="display:inline">（待推进）</span>') + "</div>";
      if (done) {
        h += '<div class="op-meta">' + esc(done.txt) + "</div>";
        if (done.newsId) h += '<div style="margin-top:5px"><button type="button" class="op-btn ghost" style="min-height:44px" onclick="HX.news.openArticle(\'' + esc(done.newsId) + '\')">查看对应报道</button></div>';
      }
      h += "</div>";
    }
    h += "</div>";

    /* 联动台账 */
    h += '<div class="op-panel"><h3>跨系统联动台账（督办 · 各说 · 政府会议 · 群体账）</h3>'
      + '<div class="op-meta"><b>新闻督办：</b>' + (lk.watch ? ("已列入督办台账 " + esc(lk.watch.id) + " · 状态：" + esc(lk.watch.status) + (lk.watch.inspected ? "（已转专项督查）" : "") + (lk.watch.replyNewsId ? " · 已有回应稿" : "")) : (it.watchId ? "曾列入督办，已办结出列或归档" : "未达重要度 3 督办门槛（一般地方小事不滥入督办）")) + '</div>'
      + '<div class="op-meta" style="margin-top:6px"><b>多声部各说：</b>' + (lk.mv ? (esc(lk.mv.title) + " · 4 份自述已生成" + (lk.mv.resp ? (" · 已各说处置：" + esc(lk.mv.resp.name || lk.mv.resp.k)) : " · 尚未各说处置")) : "该事件尚未生成四声自述") + '</div>'
      + (it.mvId ? '<div style="margin-top:6px"><button type="button" class="op-btn ghost" onclick="HX.multiVoice.openDom()">打开「各说」看四份自述与回声</button></div>' : "");
    if (lk.news.length) {
      h += '<div class="op-meta" style="margin-top:8px"><b>同源后续报道（共享 eventKey）：</b></div>';
      lk.news.slice(0, 6).forEach(function (n) {
        h += '<div class="op-meta">· ' + esc(n.title) + '（' + esc(outletNameSafe(G, n.outlet)) + '） <a href="javascript:void(0)" onclick="HX.news.openArticle(\'' + esc(n.id) + '\')">阅读</a></div>';
      });
    }
    h += '<div class="op-meta" style="margin-top:8px"><b>政府会议议题：</b>' + (lk.gov.length ? lk.gov.map(function (g) { return esc(g.text + "（" + g.status + "）"); }).join("；") : "尚无专项议题；重大事件进入上级关注或召开协调会时自动提交") + '</div>';
    h += '<div class="op-meta" style="margin-top:8px"><b>群体情绪回写：</b>后续评价阶段将八群净评价按 ±10 上限写入 intGroups.impulses（持续 4 个月），并调整 G.local 信访、舆情温度与信任/口碑。</div></div></div>';
    return h;
  }

  function srcTabHtml(G, O) {
    var P = HX.policy && HX.policy.ensure ? HX.policy.ensure(G) : null, term = P && P.terms && P.terms.length ? P.terms[P.terms.length - 1] : null, polRows = "";
    (term ? (term.policies || []) : []).forEach(function (pid) {
      var p = P.policies[pid];
      if (!p || (p.stage !== "implementing" && p.stage !== "adjusting")) return;
      var ev = policyEval8(G, p), mm = vecMaxMin(polValMap(ev));
      polRows += '<div class="op-row" style="cursor:default"><div class="t">' + esc(p.name || "政策") + ' <span class="op-badge">' + esc(p.stage) + '</span></div>'
        + '<div class="op-meta">政策执行率 ' + Math.round(fin(p.lastExec, 0.85) * 100) + '% · 群体评价极差 ' + mm.span + ' 分</div>' + polEvalChips(ev) + "</div>";
    });
    var h = '<div class="op-panel"><h3>十类舆论来源与触发账本（累计产出事件数）</h3><div class="op-grid2">';
    SRC10.forEach(function (s) {
      h += '<div class="op-row" style="cursor:default;margin:0"><div class="t">' + esc(s.n) + ' <span class="op-badge pine">已产生 ' + (O.stat.src[s.k] || 0) + ' 件</span></div>'
        + '<div class="op-meta">主管联动部门：' + esc(s.dept) + ' · 默认扩散上限：' + esc(SCOPE_N[s.cap] || s.cap) + '</div>'
        + '<div class="op-meta">' + esc(s.note) + "</div></div>";
    });
    h += '</div></div><div class="op-panel"><h3>在施政策 → 八类群体评价分歧（与群体博弈同源计算）</h3>'
      + '<div class="op-meta" style="margin-bottom:8px">同一项政策在不同群体身上的得失不同：例如工资底线提升工人净评价却增加小微用工成本，城管整治让市民老人满意却压缩零工摊贩生计。</div>'
      + (polRows || '<div class="op-meta">当前届暂无正在实施的政策。</div>') + "</div>";
    return h;
  }
  function polValMap(ev) { var o = {}; (ev || []).forEach(function (x) { o[x.gid] = x.val; }); return o; }
  function polEvalChips(ev) {
    var h = '<div class="op-chips">';
    (ev || []).forEach(function (x) {
      var col = x.val >= 7 ? "var(--pine)" : (x.val <= -7 ? "var(--seal)" : "var(--ink-3)");
      h += '<span class="op-chip" style="color:' + col + '">' + esc(x.name) + " " + (x.val > 0 ? "+" : "") + x.val + "·" + esc(x.word) + "</span>";
    });
    return h + "</div>";
  }

  function logTabHtml(G, O) {
    var h = '<div class="op-panel"><h3>玩家处置记录（最近 40 条）</h3>';
    if (!O.log.length) h += '<div class="op-meta">尚未处置过舆情事件。可在「传播链与处置」标签中针对选中事件采取行动。</div>';
    O.log.forEach(function (l) {
      h += '<div class="op-row" style="cursor:default"><div class="t">' + esc(absY(G, l.y) + "年" + l.m + "月") + " · " + esc(l.n) + ' <span class="op-badge">' + esc(l.title) + "</span></div>"
        + '<div class="op-meta">' + esc(l.msg) + "</div></div>";
    });
    var st = O.stat;
    h += '</div><div class="op-panel"><h3>长期运行统计</h3>'
      + '<div class="op-meta">累计生成舆情 <b>' + st.total + '</b> 件 · 已办结 <b>' + st.resolved + '</b> 件 · 其中从未扩散到外省的局部/省内事件 <b>' + st.localOnly + '</b> 件 · 发生跨省扩散 <b>' + st.spreadN + '</b> 件（全国级 <b>' + st.nationN + '</b> 件） · 善后获多数认可 <b>' + st.good + '</b> 件</div>'
      + '<div class="op-meta" style="margin-top:4px">督办链互认 <b>' + st.watchLinked + '</b> 次 · 多声部各说互认 <b>' + st.mvLinked + '</b> 次 · 政府会议议题联动 <b>' + st.govLinked + '</b> 条 · 情绪脉冲回写 intGroups <b>' + st.intgPush + '</b> 条</div></div>';
    return h;
  }

  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var O = ensure(G);
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("社会舆情与群众意见", "10 类舆论来源 · 8 类群体分歧 · 六段传播链 · 7 类处置权限", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var body = tabBar(O);
    if (O.ui.tab === "detail") body += detailHtml(G, O);
    else if (O.ui.tab === "src") body += srcTabHtml(G, O);
    else if (O.ui.tab === "log") body += logTabHtml(G, O);
    else body += boardHtml(G, O);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="op-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     十二、自检
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var O = ensure(G);
      if (!O) return ["HX.opinion 未就绪"];
      if (O.items.length > 22) flags.push("舆情 items 超上限：" + O.items.length);
      if (O.log.length > 40) flags.push("舆情处置日志超上限");
      if (O.pulse.length > 18) flags.push("舆情脉搏超上限");
      var active = 0;
      O.items.forEach(function (it) {
        if (!it || !it.id) flags.push("舆情缺 ID");
        if (it.status === "active") active++;
        if (!SRC_N[it.src]) flags.push("未知来源：" + it.src);
        if (!SCOPE_N[it.scope]) flags.push("未知范围：" + it.scope);
        if (!(it.heat >= 0 && it.heat <= 100)) flags.push("热度越界：" + it.heat);
        if (!Array.isArray(it.stages) || it.stages.length > 6) flags.push("阶段数组异常：" + it.id);
        gids().forEach(function (g) { if (typeof it.evals[g] !== "number" || isNaN(it.evals[g])) flags.push("群体评价缺失：" + it.id + "/" + g); });
        if (it.cap === "local" && it.sev <= 2 && (it.scope === "region" || it.scope === "nation" || (it.status === "closed" && (it.scope !== "local" || it.everSpread)))) flags.push("局部小事越界全国/跨省扩散：" + it.id);
      });
      if (active > 14) flags.push("进行中舆情超上限：" + active);
      try {
        var gs = HX.intGroups.compute(G);
        if (!gs || gs.length !== 8) flags.push("intGroups 未扩展为 8 群");
        var sh = 0; (gs || []).forEach(function (g) { sh += g.share; });
        if (gs && Math.abs(sh - 100) > 1) flags.push("八群占比合计不为 100：" + sh);
      } catch (eG) { flags.push("intGroups 八群计算异常：" + (eG && eG.message)); }
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  HX.opinion = {
    SRC10: SRC10, SRC_N: SRC_N, ST_N: ST_N, SCOPE_N: SCOPE_N, LV_N: LV_N, ACT_LIST: ACT_LIST, ACT: ACT,
    ensure: ensure, open: open, setTab: setTab, setFilter: setFilter, sel: sel, screenHtml: screenHtml,
    canBack: canBack, back: back, onPop: onPop, monthTick: monthTick, selfTest: selfTest,
    overviewOf: overviewOf, groupOpinion: groupOpinion, linksOf: linksOf,
    policyEval8: policyEval8, evalWord: evalWord, permOf: permOf, tierLv: tierLv, act: act, actDom: actDom,
    spawn: spawn, srcVec: srcVec,
    _injectCss: injectCss, _runNextStage: function (G, it, force) { var O = ensure(G); return runNextStage(G, O, it, { y: G.year, m: G.month, ym: ymNow(G) }, !!force); },
    _collect: collectSources, _findItem: findItem, _budgetRoom: budgetRoom
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
