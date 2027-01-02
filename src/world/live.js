/* ============================================================
   HX.live —— 重大事件直播与现场报道（V13 第二十部分）
   ------------------------------------------------------------
   · 8 类重大事件：国际峰会 / 重大会议 / 城市庆典 / 重大工程竣工 /
     自然灾害 / 大型产业项目 / 国际危机 / 重大人物活动
   · 事件不预写死：每年由真实世界状态生成（竣工项目、战争、企业、
     地区增速、年度报告关键词、涉外行动），内容引用真实名称与数值。
   · 根据游戏时间逐步更新：事件分若干阶段（按“月”偏移解锁），
     每月推进后自动露出新的现场报道、人物发言、最新消息与地图变化；
     全部阶段结束后自动收官，写出“后续结果”并向新闻中心投一篇追踪稿。
   · 状态落在 G.live：{ v, seq, ev:[], sel, lastYear }
   · 年度钩子：yearEnd() 调 HX.live.tick(G, reports)
   · 月度钩子：advanceMonth() 调 HX.live.monthTick(G)
   · 挂载：window.HX.live
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function n1(v) { return Math.round(fin(v, 0) * 10) / 10; }
  function wan(v) {
    v = fin(v, 0);
    if (Math.abs(v) >= 10000) return (Math.round(v / 100) / 100) + " 亿元";
    return Math.round(v) + " 亿元";
  }
  function absY(y) {
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    return fin(y, 1);
  }
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }

  var KINDS = {
    summit: { n: "国际峰会", img: "intl-summit", cat: "intl", outlet: "hqss" },
    congress: { n: "重大会议", img: "meet-gov", cat: "politics", outlet: "zsrb" },
    festival: { n: "城市庆典", img: "city-park", cat: "society", outlet: "dfrb" },
    completion: { n: "重大工程竣工", img: "ev-completion", cat: "local", outlet: "dfrb" },
    disaster: { n: "自然灾害", img: "ev-flood", cat: "breaking", outlet: "hqss" },
    project: { n: "大型产业项目", img: "ev-groundbreaking", cat: "finance", outlet: "cygc" },
    crisis: { n: "国际危机", img: "intl-war", cat: "intl", outlet: "hqss" },
    figure: { n: "重大人物活动", img: "reception-room", cat: "people", outlet: "mszk" }
  };
  var KIND_ORDER = ["crisis", "completion", "summit", "disaster", "project", "congress", "festival", "figure"];
  var DISASTER_RESP = {
    full: {
      label: "启动一级响应，全力抢险", desc: "急调救援力量与安置物资，先保人、再保财产",
      costPct: 0.008, gdpLoss: 0.002, dims: { safety: 2.2, livelihood: 1.2, finance: -1.0 },
      hhLoss: 0.02, hhSat: 10, hhNote: "救灾款与安置物资及时到位，房屋抢修有着落",
      fx: { energy: [-8, -6], popularity: [3, 4], achievement: [2, 3], trust: [1, 2] }
    },
    standard: {
      label: "按预案分级响应", desc: "按灾情等级调拨力量，重点险段值守，不搞运动式加码",
      costPct: 0.004, gdpLoss: 0.005, dims: { safety: 0.8, livelihood: 0.4, finance: -0.3 },
      hhLoss: 0.05, hhSat: 2, hhNote: "按程序领到基本救助，损失需自己再撑一撑",
      fx: { energy: [-5, -4], competence: [1, 2], integrity: [1, 2] }
    },
    lite: {
      label: "保生产为主，核灾后再说", desc: "抢险力量只保重点企业，救灾款等核完灾再定",
      costPct: 0.001, gdpLoss: 0.012, dims: { safety: -2.0, livelihood: -1.4, economy: 0.6 },
      hhLoss: 0.12, hhSat: -8, hhNote: "企业很快复工，家里的损失却迟迟没等到说法",
      fx: { energy: [-3, -2], achievement: [1, 2], popularity: [-4, -2] }
    },
    none: {
      label: "未作专项调度", desc: "未安排专项抢险资金，灾情按一般口径自行消化",
      costPct: 0, gdpLoss: 0.018, dims: { safety: -2.5, livelihood: -2.0, economy: -0.6 },
      hhLoss: 0.18, hhSat: -16, hhNote: "没有等到专项救助，灾后恢复只能靠自己撑",
      fx: null
    }
  };
  /* 救灾物资储备（万件）：上限按受灾省 GDP 折出，开局半仓；灾时按响应等级调拨，不够的按市价外购；
     受过灾的省每年末按上限的一半补齐。伤亡按受灾人口、灾种与响应等级折算，记进省账本。 */
  var RELIEF = { unitCost: 40, buyCost: 120, share: { full: 1, standard: 0.6, lite: 0.25, none: 0 } };
  function reliefCap(row) {
    return Math.max(4, Math.round(fin(row && row.gdp, 0) * 0.004));
  }
  function reliefStock(row) {
    if (!row) return 0;
    if (!row.ledger) row.ledger = {};
    if (typeof row.ledger.reliefStock !== "number" || isNaN(row.ledger.reliefStock)) row.ledger.reliefStock = Math.round(reliefCap(row) * 0.5);
    return Math.max(0, Math.round(row.ledger.reliefStock));
  }
  function reliefNeed(ev, key) {
    var d = (ev && ev.disaster) || {};
    var moved = fin(d.moved, 0);
    var share = RELIEF.share[key];
    if (share === undefined) share = 0;
    return Math.round(moved * 0.5 * share * 10) / 10;
  }
  function casualtiesOf(ev, key) {
    var d = (ev && ev.disaster) || {};
    var moved = fin(d.moved, 1), isFlood = d.isFlood !== false;
    var mult = { full: 0.55, standard: 0.8, lite: 1.25, none: 1.6 }[key];
    if (mult === undefined) mult = 1;
    /* 阶段六：天气模块可按预警/转移/防灾能力/灾种折算伤亡系数（未传时恒为 1，旧口径不变） */
    var cf = (d.casFactor === undefined || d.casFactor === null || isNaN(d.casFactor)) ? 1 : clamp(+d.casFactor, 0.2, 12);
    var dead = Math.round(moved * 10000 * (isFlood ? 0.000045 : 0.000006) * mult * cf);
    var injured = Math.round(moved * 10000 * (isFlood ? 0.00018 : 0.00003) * mult * cf);
    var missing = Math.round(dead * 0.2);
    return { dead: dead, injured: injured, missing: missing, mult: mult };
  }
  var FX_NAME = { energy: "精力", popularity: "口碑", achievement: "政绩", trust: "组织信任", competence: "能力", integrity: "操守", peers: "同僚关系", heat: "举报热值" };

  function ensure(G) {
    if (!G) return null;
    if (!G.live || typeof G.live !== "object") {
      G.live = { v: 1, seq: 0, ev: [], sel: null, lastYear: 0 };
    }
    var L = G.live;
    if (!L.ev) L.ev = [];
    if (L.seq === undefined) L.seq = 0;
    if (L.sel === undefined) L.sel = null;
    if (L.lastYear === undefined) L.lastYear = 0;
    return L;
  }

  function curAbs(G) { return absY(fin(G.year, 0)) * 12 + (fin(G.month, 1) - 1); }
  function dateOfAbs(a) { return { y: Math.floor(a / 12), m: (a % 12 + 1) }; }
  function dateTxt(a) { var d = dateOfAbs(a); return d.y + " 年 " + d.m + " 月"; }
  function monthTxt(a) { var d = dateOfAbs(a); return d.y + " 年 " + d.m + " 月"; }

  /* ---------- 世界读取辅助 ---------- */
  function provRows(G) {
    try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; }
  }
  function provNames(G) {
    var a = provRows(G).map(function (x) { return x.name; });
    return a.length ? a : ["中枢省", "东澜省", "江岚省"];
  }
  function provByGdp(G) {
    var rows = provRows(G).slice();
    rows.sort(function (a, b) { return fin(b.gdp, 0) - fin(a.gdp, 0); });
    return rows;
  }
  function leaderOf(G, idx) {
    var ls = (G.leadership || []).filter(function (l) { return l && l.npc && l.npc.name; });
    if (!ls.length) return null;
    var l = ls[Math.abs(idx || 0) % ls.length];
    return { name: l.npc.name, post: l.post, dept: l.dept };
  }
  function countriesList() {
    var cs = (root.HX && root.HX.intl && root.HX.intl.COUNTRIES) || [];
    return cs.slice();
  }
  function intlState(G) {
    try { if (root.HX && root.HX.intl && root.HX.intl.ensure) return root.HX.intl.ensure(G); } catch (e) { }
    return (G && G.intl) || null;
  }
  function allEnterprises(G) {
    var out = [];
    provRows(G).forEach(function (pr) { (pr.enterprises || []).forEach(function (en) { if (en && en.name) out.push(en); }); });
    return out;
  }
  function playerTitle(G) {
    try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].title) || "干部"; } catch (e) { return "干部"; }
  }
  function playerPlace(G) {
    try { if (typeof root.placeOf === "function") return root.placeOf(G.rank) || ""; } catch (e) { }
    return "";
  }

  /* ---------- 事件写入 ---------- */
  function start(G, o) {
    var L = ensure(G); if (!L || !o) return null;
    var year = fin(o.year, fin(G.year, 0)), month = fin(o.month, fin(G.month, 1));
    var meta = KINDS[o.kind] || KINDS.figure;
    var st = (o.stages || []).slice().sort(function (a, b) { return fin(a.at, 0) - fin(b.at, 0); });
    if (!st.length) return null;
    var total = fin(o.total, fin(st[st.length - 1].at, 0));
    var ev = {
      id: "lv" + (++L.seq),
      kind: o.kind || "figure", kindName: o.kindName || meta.n,
      title: o.title || meta.n, sub: o.sub || "", place: o.place || "",
      img: o.img || meta.img, outlet: o.outlet || meta.outlet, cat: o.cat || meta.cat,
      year: year, month: month,
      startAbs: curAbs(G), total: total,
      stages: st, result: o.result || null,
      eventKey: o.eventKey || "", disaster: o.disaster || null, relief: null,
      ended: false, endAbs: null, createdAbs: curAbs(G)
    };
    L.ev.push(ev);
    if (L.ev.length > 24) L.ev.splice(0, L.ev.length - 24);
    if (!L.sel) L.sel = ev.id;
    return ev;
  }

  function addNews(G, ev, n) {
    if (!(root.HX && root.HX.news && root.HX.news.add)) return;
    try {
      root.HX.news.add(G, {
        cat: n.cat || ev.cat || "nation", title: n.title, sub: n.sub || "",
        body: n.body || [n.title], outlet: n.outlet || ev.outlet, importance: fin(n.importance, 2),
        place: n.place || ev.place || "", img: n.img || ev.img, ticker: !!n.ticker,
        facts: n.facts || [], eventKey: "live:" + ev.id, year: fin(n.year, fin(G.year, 0)), month: fin(n.month, fin(G.month, 1))
      });
    } catch (e) { }
  }

  /* 事件收官：写后续结果 + 新闻追踪稿（只执行一次） */
  function finalize(G, ev) {
    if (!ev || ev.ended) return;
    if (ev.kind === "disaster" && !ev.relief) applyDisasterImpact(G, ev, "none", { auto: true });
    ev.ended = true;
    ev.endAbs = ev.startAbs + fin(ev.total, 0);
    var res = ev.result || {};
    if (ev.kind === "disaster" && ev.relief && res) {
      var facts = (res.facts || []).slice();
      facts.push({ k: "应急处置", v: ev.relief.label + (ev.relief.costWan ? " · 列支 " + ev.relief.costTxt : "") });
      if (ev.relief.household) facts.push({ k: "受灾户", v: ev.relief.household.name + " · 满意度 " + ev.relief.household.satBefore + " → " + ev.relief.household.satAfter });
      res.facts = facts;
      var pn = ev.relief.prov || ev.place || "灾区";
      var _rt = "";
      if (ev.relief.key === "full") _rt = pn + "启动一级响应，抢险力量与救灾资金先行到位，受灾群众得到转移安置；灾害损失被压到较低水平，重建支出进入省财政账本。";
      else if (ev.relief.key === "standard") _rt = pn + "按预案分级处置，重点险段完成排查与安置；灾害损失与重建支出按常规口径计入省财政账本。";
      else if (ev.relief.key === "lite") _rt = pn + "以保生产为主，抢险与救助投入有限；企业生产较快恢复，但受灾户恢复慢，群众满意度下降。";
      else _rt = pn + "未作专项调度，灾情按一般口径收官；灾区恢复主要靠自身消化，受灾户与省财政均承受损失。";
      /* 天气灾害（HX.weather）在后续评估阶段已写入处置与责任调查结论，这里保留并补充应急调度口径 */
      if (ev.disaster && ev.disaster.wxId && res.text) res.text = res.text + _rt;
      else res.text = _rt;
    }
    if (res.news) {
      var list = Array.isArray(res.news) ? res.news : [res.news];
      list.forEach(function (n) { addNews(G, ev, n); });
    }
  }

  /* 按当前时间同步所有事件：解锁阶段、结束收官 */
  function sync(G) {
    var L = ensure(G); if (!L) return;
    var ca = curAbs(G);
    L.ev.forEach(function (ev) {
      if (ev.ended) return;
      if (ca - fin(ev.startAbs, ca) > fin(ev.total, 0)) finalize(G, ev);
    });
  }
  function revealedCount(ev, ca) {
    var el = ca - fin(ev.startAbs, ca);
    var n = 0;
    (ev.stages || []).forEach(function (s) { if (el >= fin(s.at, 0)) n++; });
    return n;
  }

  /* ============================================================
     八类事件生成器（全部读取真实状态，带缺省兜底）
     ============================================================ */

  /* 1. 重大工程竣工 */
  function genCompletion(G, r, year) {
    var p = (G.projects || []).filter(function (x) { return x && x.done && x.doneYear === year && !x.ruined && !x.stopped; })[0];
    if (!p) return null;
    var place = playerPlace(G) || pick(r, provNames(G));
    var l1 = leaderOf(G, Math.floor(r() * 7));
    var kindTxt = /铁|轨道|站/.test(p.name) ? "交通" : (/桥|路/.test(p.name) ? "交通" : (/水|库|堤/.test(p.name) ? "水利" : (/电|能源/.test(p.name) ? "能源" : "建设")));
    var months = fin(p.elapsed, fin(p.dueMonths, 12));
    return {
      kind: "completion", img: "ev-completion", cat: "local", outlet: "dfrb",
      title: p.name + "竣工：历时 " + Math.round(months) + " 个月，今日正式交付",
      sub: (p.desc || "重大工程项目") + " · 地点：" + place,
      place: place,
      stages: [
        { at: 0, tag: "现场", head: "收尾验收：工程形象进度达到 100%", text: "记者在" + place + "施工现场看到，" + p.name + "主体工程已全部完成，验收组今日进驻开展交工验收。施工方表示，最后一段附属工程于上月收口，现场已转入清理与调试阶段。", quote: { who: "项目指挥部负责人", role: p.name + "建设指挥部", say: "工期比原计划紧，但每一道工序的验收记录都在，交付之后经得起复查。" }, ticker: p.name + "进入交工验收程序", map: "地图变化：" + place + "工地标记由「在建」转为「已竣工」" },
        { at: 1, tag: "仪式", head: "竣工仪式举行，建设者代表与地方群众到场", text: "竣工仪式在" + place + "项目现场举行。参加仪式的有地方负责人、建设者代表与周边群众。仪式简短，没有安排大型演出。", quote: l1 ? { who: l1.name, role: l1.post + " · " + l1.dept, say: "重大工程的价值不在竣工这一天，而在往后十几年里它每天能不能稳稳当当地用。" } : { who: "地方负责人", role: "属地政府", say: "项目建成只是开始，后续运营与维护同样要有人负责。" }, ticker: "竣工仪式在" + place + "举行", map: "地图变化：" + place + "新增「" + kindTxt + "枢纽」标注，周边路网同步接入" },
        { at: 2, tag: "投运", head: "正式交付投运，周边区域开始感受到变化", text: p.name + "今日转入正式运营。按主管部门测算，项目投运后将逐步带动周边投资、物流与人流；建设期形成的债务与运维支出，也将进入地方财政的长期账本。", quote: { who: "周边商户", role: "本地居民", say: "修的时候嫌吵，修好了才知道方便。就是希望后面的维护别松劲。" }, ticker: p.name + "正式投运", map: "地图变化：区域交通与产业图层更新" }
      ],
      total: 2,
      result: {
        head: "后续结果", text: p.name + "已交付投运，进入运营期。项目能否兑现预期效益，取决于后续运维与周边配套；相关支出将列入地方财政常年账目。",
        facts: [{ k: "项目", v: p.name }, { k: "工期", v: Math.round(months) + " 个月" }, { k: "地点", v: place }],
        news: { cat: "local", title: p.name + "正式竣工投运", sub: "历时 " + Math.round(months) + " 个月，项目转入运营期", body: [p.name + "今日在" + place + "举行竣工仪式并正式交付投运。", (p.desc || "该工程为当地重点建设项目。") + "建设期间累计用工与采购带动了周边服务业。", "主管部门表示，项目投运后的运维支出将纳入地方财政常年预算，实际效益需数年观察。"], outlet: "dfrb", importance: 3, img: "ev-completion", ticker: true, facts: [{ k: "项目", v: p.name }, { k: "工期", v: Math.round(months) + " 个月" }] }
      }
    };
  }

  /* 2. 自然灾害：阶段六起由 HX.weather 按季节/地理/防灾能力选省选灾种（灾种与文字随之更新），缺省退回旧抽签 */
  function genDisaster(G, r, year) {
    try {
      if (root.HX && root.HX.weather && root.HX.weather.liveEvent) {
        var wx = root.HX.weather.liveEvent(G, r, year);
        if (wx) return wx;
      }
    } catch (eWx) { }
    var prov = pick(r, provNames(G));
    var rows = provRows(G);
    var row = rows.filter(function (x) { return x.name === prov; })[0] || rows[0];
    var pop = row ? fin(row.pop, 300) : 300;
    var kind = pick(r, ["流域性洪水", "持续强降雨", "台风外围环流", "区域性干旱"]);
    var isFlood = kind !== "区域性干旱";
    var moved = Math.max(0.2, n1(pop * (0.004 + r() * 0.01)));
    var l1 = leaderOf(G, Math.floor(r() * 5));
    var title = isFlood ? (prov + "遭遇" + kind + "：启动应急响应，紧急转移 " + moved + " 万人") : (prov + "出现" + kind + "：农业与供水承压，启动抗旱调度");
    return {
      kind: "disaster", img: "ev-flood", cat: "breaking", outlet: "hqss",
      title: title, sub: "突发 · " + prov + " · 现场持续更新", place: prov,
      disaster: { prov: prov, kind: kind, isFlood: isFlood, moved: moved },
      stages: [
        { at: 0, tag: "预警", head: isFlood ? "水文部门升级发布预警" : "气象部门发布干旱橙色预警", text: (isFlood ? "受上游来水与本地强降雨叠加影响，" + prov + "多处河段水位快速上涨，部分站点超过警戒水位。" : prov + "连续少雨，主要水库蓄水量低于常年同期，部分灌区出现旱情。") + "应急部门已向重点乡镇发出通知，要求提前转移危险区域群众。", ticker: prov + "发布" + (isFlood ? "洪水" : "干旱") + "预警", map: "地图变化：" + prov + "受灾风险图层亮起" },
        { at: 0, tag: "灾情", head: "受灾人口约 " + moved + " 万人，紧急转移安置", text: "据初步统计，" + prov + "受灾人口约 " + moved + " 万人，紧急转移安置 " + moved + " 万人，部分低洼地段进水，若干道路与供电线路中断。", quote: { who: "受灾村民", role: prov + "居民", say: "水来得快，村干部半夜敲门叫我们往高处走，家里东西没顾上拿。" }, ticker: "紧急转移安置 " + moved + " 万人", map: "地图变化：" + prov + "部分道路中断、安置点启用" },
        { at: 1, tag: "抢险", head: "抢险力量集结，重点部位昼夜值守", text: "救援队伍、民兵与基层干部投入抢险，重点堤段与险工险段安排专人值守。物资调拨与群众安置同步展开。", quote: l1 ? { who: l1.name, role: l1.post + " · " + l1.dept, say: "先保人，再保财产。每一个转移群众的安置点都要有人负责到底。" } : { who: "应急指挥部负责人", role: "属地应急部门", say: "先保人，再保财产，安置点必须有人负责到底。" }, ticker: "抢险力量抵达重点险段", map: "地图变化：抢险通道与安置点标注更新" },
        { at: 2, tag: "总结", head: "险情趋缓，转入安置与灾后总结", text: "随着天气过程减弱，险情总体趋缓。卫生防疫、房屋安全鉴定与农业补种陆续展开；此次灾害暴露出的排涝与预警短板，将进入整改清单。", ticker: "灾后安置与总结启动", map: "地图变化：灾情图层逐步降级" }
      ],
      total: 3,
      result: {
        head: "后续结果", text: prov + "灾情总体得到控制，转移群众陆续返回或得到安置。灾害造成的直接损失与重建支出，将体现在地方财政与来年预算中。",
        facts: [{ k: "地区", v: prov }, { k: "受灾人口", v: moved + " 万人" }, { k: "转移安置", v: moved + " 万人" }],
        news: { cat: "breaking", title: prov + (isFlood ? "汛情趋缓：转移群众得到安置，重建与总结启动" : "旱情趋缓：抗旱调度持续，农业损失待评估"), sub: "突发灾害追踪报道", body: [prov + "遭遇" + kind + "，紧急转移安置 " + moved + " 万人。", "目前险情总体趋缓，卫生防疫、房屋鉴定与农业补种陆续展开。", "此次灾害暴露的排涝与预警短板已列入整改清单，相关重建支出将体现在来年财政预算中。"], outlet: "hqss", importance: 3, img: "ev-flood", ticker: true, facts: [{ k: "地区", v: prov }, { k: "转移安置", v: moved + " 万人" }] }
      }
    };
  }

  /* 灾害处置落到省账与受灾户：列支、省情、GDP、家庭样本与个人代价一并结算 */
  function applyDisasterImpact(G, ev, key, o) {
    if (!G || !ev) return null;
    key = key || "none";
    var opt = DISASTER_RESP[key] || DISASTER_RESP.none;
    var prov = ev.place || (ev.disaster && ev.disaster.prov) || "";
    var rows = provRows(G);
    var row = rows.filter(function (x) { return x.name === prov; })[0] || rows[0];
    var year = fin(G.year, 0), nowAbs = curAbs(G);
    var result = { key: key, label: opt.label, desc: opt.desc, auto: !!(o && o.auto),
      atAbs: nowAbs, date: dateTxt(nowAbs), prov: prov, costWan: 0, costTxt: "0 亿元", dims: {}, household: null, fx: [] };
    var cas = null, fill = 1;
    if (row) {
      var gdp0 = fin(row.gdp, 0);
      var costWan = opt.costPct ? Math.round(gdp0 * 10000 * opt.costPct) : 0;
      if (!row.ledger) row.ledger = {};
      /* 救灾物资调度：按响应等级调拨，库存不足的部分按市价外购并计入本次列支 */
      var need = reliefNeed(ev, key), stock0 = reliefStock(row);
      var used = Math.min(stock0, need), short = Math.max(0, Math.round((need - used) * 10) / 10);
      fill = need > 0 ? Math.round(used / need * 100) / 100 : 1;
      var buyCost = short > 0 ? Math.round(short * RELIEF.buyCost) : 0;
      var stock1 = Math.round((stock0 - used) * 10) / 10;
      row.ledger.reliefStock = stock1;
      row.ledger.reliefUsed = Math.round(fin(row.ledger.reliefUsed, 0) + used);
      row.ledger.reliefBuyWan = Math.round(fin(row.ledger.reliefBuyWan, 0) + buyCost);
      costWan += buyCost;
      result.relief = { need: need, used: used, short: short, fill: fill, stockBefore: stock0, stockAfter: stock1, buyCostWan: buyCost };
      if (costWan > 0) {
        row.ledger.queueSpend = Math.round(fin(row.ledger.queueSpend, 0) + costWan);
        row.ledger.disasterSpend = Math.round(fin(row.ledger.disasterSpend, 0) + costWan);
        row.ledger.disasterYear = year;
      }
      row.gdp = Math.max(1, Math.round(gdp0 * (1 - opt.gdpLoss) * 10) / 10);
      if (row.dims) {
        var dk = opt.dims || {};
        Object.keys(dk).forEach(function (k) {
          if (typeof row.dims[k] !== "number") return;
          var v0 = row.dims[k], v1 = Math.round(clamp(v0 + dk[k], 18, 90) * 10) / 10;
          row.dims[k] = v1;
          result.dims[k] = { before: v0, after: v1, delta: Math.round((v1 - v0) * 10) / 10 };
        });
      }
      result.gdpBefore = gdp0; result.gdpAfter = row.gdp; result.gdpLossPct = opt.gdpLoss;
      result.costWan = costWan; result.costTxt = wan(costWan);
      cas = casualtiesOf(ev, key);
      row.ledger.disasterDead = Math.round(fin(row.ledger.disasterDead, 0) + cas.dead);
      row.ledger.disasterInjured = Math.round(fin(row.ledger.disasterInjured, 0) + cas.injured);
      row.ledger.disasterMissing = Math.round(fin(row.ledger.disasterMissing, 0) + cas.missing);
      result.casualties = cas;
    }
    var hhLoss = fin(opt.hhLoss, 0) + (fill < 1 ? Math.round((1 - fill) * 0.02 * 1000) / 1000 : 0);
    var hhSatAdj = fin(opt.hhSat, 0) - (fill < 1 ? Math.round((1 - fill) * 4) : 0);
    try {
      var H = root.HX && root.HX.hh && root.HX.hh.ensure ? root.HX.hh.ensure(G) : null;
      var pack = H && H.prov && (H.prov[prov] || (rows[0] && H.prov[rows[0].name]));
      var samples = pack && pack.samples || [];
      if (samples.length) {
        var h = samples.slice().sort(function (a, b) { return fin(a.sat, 50) - fin(b.sat, 50); })[0];
        var inc0 = Math.round(fin(h.income, 0)), sat0 = Math.round(fin(h.sat, 50));
        var inc1 = Math.max(1200, Math.round(inc0 * (1 - hhLoss)));
        var sat1 = clamp(Math.round(sat0 + hhSatAdj), 5, 98);
        h.income = inc1; h.consumption = Math.round(inc1 * 0.6); h.sat = sat1;
        var kindTxt = (ev.disaster && ev.disaster.kind) || "自然灾害";
        h.disaster = { year: year, prov: prov, kind: kindTxt, reliefKey: key, reliefLabel: opt.label,
          date: dateTxt(nowAbs), incomeBefore: inc0, incomeAfter: inc1, satBefore: sat0, satAfter: sat1, costWan: result.costWan };
        h.disasterNote = dateTxt(nowAbs) + " " + kindTxt + "：" + opt.hhNote + "（家庭月收入 " + inc0 + " → " + inc1 + " 元，满意度 " + sat0 + " → " + sat1 + "）";
        result.household = { id: h.id, name: h.name, incomeBefore: inc0, incomeAfter: inc1, satBefore: sat0, satAfter: sat1, note: h.disasterNote };
        if (root.HX && root.HX.hh && root.HX.hh.ensure) root.HX.hh.ensure(G);
      }
    } catch (e) { }
    try {
      if (ev.result && ev.result.facts) {
        var hasF = function (k) { return ev.result.facts.some(function (f) { return f && f.k === k; }); };
        if (cas && !hasF("伤亡")) ev.result.facts.push({ k: "伤亡", v: "死亡 " + cas.dead + " 人 · 受伤 " + cas.injured + " 人" + (cas.missing ? " · 失联 " + cas.missing + " 人" : "") });
        if (result.relief && !hasF("救灾物资")) ev.result.facts.push({ k: "救灾物资", v: "动用 " + result.relief.used + " 万件" + (result.relief.short ? "（外购 " + result.relief.short + " 万件）" : "") });
      }
    } catch (e) { }
    if (opt.fx) {
      try {
        if (typeof root.applyFx === "function") {
          var got = root.applyFx(opt.fx, { range: function (a, b) { return Math.round((fin(a, 0) + fin(b, 0)) / 2); } }) || [];
          result.fx = got.filter(function (x) { return x && x.k; });
        }
      } catch (e) { }
    }
    if (root.syncNationalTotals) { try { root.syncNationalTotals(); } catch (e) { } }
    ev.relief = result;
    return result;
  }

  function disasterRespond(id, key, silent) {
    var G = root.G; if (!G) return null;
    var L = ensure(G);
    var ev = (L.ev || []).filter(function (x) { return x.id === id; })[0];
    if (!ev) return null;
    sync(G);
    if (ev.kind !== "disaster" || ev.ended || ev.relief || !DISASTER_RESP[key] || key === "none") return null;
    var r = applyDisasterImpact(G, ev, key, { auto: false });
    if (!silent) {
      try { if (typeof root.save === "function") root.save(); } catch (e) { }
      try { if (typeof root.render === "function") root.render(); } catch (e2) { }
    }
    return r;
  }

  /* 3. 国际峰会 */
  function genSummit(G, r, year) {
    var cs = countriesList(); if (!cs.length) return null;
    var I = intlState(G);
    var friendly = cs.filter(function (c) { var s = I && I.c[c.id]; return !s || !(s.war && s.war.status === "ongoing"); });
    var host = pick(r, friendly.length ? friendly : cs);
    var p1 = pick(r, friendly.length ? friendly : cs);
    var p2 = friendly.filter(function (c) { return c.id !== host.id && c.id !== p1.id; })[0] || cs[0];
    var hostState = I && I.c[host.id];
    var rel = hostState ? Math.round(hostState.rel) : 45;
    return {
      kind: "summit", img: "intl-summit", cat: "intl", outlet: "hqss",
      title: host.name + "主办地区峰会：多方代表团抵达" + host.capital + "，聚焦" + host.interest,
      sub: "国际峰会 · " + host.capital + " · 现场持续更新", place: host.capital,
      stages: [
        { at: 0, tag: "开幕", head: "峰会开幕：" + host.capital + "迎来多方代表团", text: "由" + host.name + "主办的峰会今日在" + host.capital + "开幕。会议围绕" + host.interest + "设置议程，" + p1.name + "、" + p2.name + "等派团出席。", quote: { who: host.leader, role: host.name, say: "分歧不会因为坐进同一间屋子就消失，但坐下来谈，总比隔空喊话要好。" }, ticker: "峰会在" + host.capital + "开幕", map: "地图变化：" + host.capital + "会展区临时管制" },
        { at: 0, tag: "会见", head: "双边会见密集排期，会场走廊成为第二谈判桌", text: "开幕当天，多组双边会见接连举行。各方在正式议程之外，就贸易便利、航道安全与产业合作交换了意见。", quote: { who: p1.leader, role: p1.name, say: "我们带着清单来，也带着耐心来。能签的今天签，签不了的继续谈。" }, ticker: "多组双边会见举行" },
        { at: 1, tag: "成果", head: "成果文件草案提交全会审议", text: "峰会进入成果磋商阶段。据了解，草案在贸易便利化、产业协作与危机沟通机制等方面形成初步共识，部分敏感表述仍在讨价还价。", quote: { who: p2.leader, role: p2.name, say: "文件里的每一个形容词，背后都是各自国内的账本。" }, ticker: "成果文件草案提交审议", map: "地图变化：多方航线与代表团驻地标注更新" },
        { at: 2, tag: "闭幕", head: "峰会闭幕：联合公报发布，后续磋商机制落地", text: "峰会今日闭幕并发布联合公报。公报宣布建立常态化磋商机制，下届峰会由轮值方接办。分析人士认为，公报措辞务实，但落实仍取决于各方国内政治。", ticker: "峰会闭幕，联合公报发布", map: "地图变化：双边关系图层刷新" }
      ],
      total: 3,
      result: {
        head: "后续结果", text: "峰会闭幕后，我方与" + p1.name + "、 " + p2.name + "的磋商渠道保持运转；当前与" + host.name + "的双边关系为 " + rel + " / 100。",
        facts: [{ k: "主办方", v: host.name }, { k: "出席", v: p1.name + "、" + p2.name }, { k: "双边关系", v: rel + " / 100" }],
        news: { cat: "intl", title: host.name + "峰会闭幕：联合公报发布，磋商机制常态化", sub: "多方就贸易便利与危机沟通达成初步共识", body: ["由" + host.name + "主办的峰会在" + host.capital + "闭幕，并发布联合公报。", "公报宣布建立常态化磋商机制，涵盖贸易便利、产业协作与危机沟通。", "分析人士认为，公报措辞务实，但具体落实仍取决于各方国内政治与后续谈判。"], outlet: "hqss", importance: 3, img: "intl-summit", ticker: true, facts: [{ k: "主办方", v: host.name }, { k: "地点", v: host.capital }] }
      }
    };
  }

  /* 4. 国际危机 */
  function genCrisis(G, r, year) {
    var cs = countriesList(); if (!cs.length) return null;
    var I = intlState(G);
    var war = null, warSt = null, low = null, lowSt = null, sanc = null, sancSt = null;
    cs.forEach(function (co) {
      var c = I && I.c[co.id]; if (!c) return;
      if (c.war && c.war.status === "ongoing" && !war) { war = co; warSt = c; }
      if (c.sanction && !sanc) { sanc = co; sancSt = c; }
      if (!low || c.rel < lowSt.rel) { low = co; lowSt = c; }
    });
    var target = war || sanc || low;
    if (!target) return null;
    var st = war ? warSt : (sanc ? sancSt : lowSt);
    var rel = Math.round(fin(st.rel, 30));
    var score = war ? Math.round(fin(st.war.score, 0)) : 0;
    var title = war ? ("战事进入第 " + Math.max(1, year - fin(st.war.startYear, year) + 1) + " 个年头：" + target.name + "方向战况胶着")
      : (sanc ? ("制裁与反制持续：" + target.name + "收紧对本国的出口与投资限制") : (target.name + "边境摩擦升级：双方互相召见使节"));
    var st4 = war ? { tag: "和谈", head: "停火与和谈呼声上升，战局进入关键窗口", text: "随着战事消耗加大，国际社会停火呼声上升。当前战果指数 " + score + "，" + (score >= 20 ? "我方处于有利位置，可推动和平条约。" : "尚未达到对方接受和谈的门槛，短期内仍将维持僵持。"), ticker: "停火呼声上升，战局指数 " + score, map: "地图变化：交战区域态势标注更新" }
      : { tag: "评估", head: "对峙持续：危机进入消耗阶段", text: "双方尚未找到体面的下台阶。观察人士指出，此类对峙往往以长期消耗收场，真正决定走向的是各自国内的经济承受力。", ticker: "对峙进入消耗阶段", map: "地图变化：双边关系图层维持低位" };
    return {
      kind: "crisis", img: war ? "intl-war" : "intl-treaty", cat: "intl", outlet: "hqss",
      title: title, sub: "国际危机 · " + target.capital + " · 现场持续更新", place: target.capital,
      stages: [
        { at: 0, tag: "升级", head: war ? "战况通报：双方在边境地带持续交火" : (sanc ? "制裁生效：相关商品与投资渠道收紧" : "事态升级：双方互相召见使节提出交涉"), text: war ? ("我方与" + target.name + "的军事冲突进入新阶段。据通报，双方在边境数个方向发生交火，当前战果指数 " + score + "。") : (sanc ? "针对" + target.name + "的限制措施已生效，涉及部分商品与投资渠道；对方表示将采取反制。" : target.name + "方面就边境摩擦提出交涉，我方回应称将采取必要措施维护权益。"), quote: { who: target.leader, role: target.name, say: war ? "战争从来不是我们想要的结果，但主权问题没有退让的余地。" : (sanc ? "单方面的限制解决不了任何问题，我们保留反制的权利。" : "我们希望对话，但对话必须建立在相互尊重的基础上。") }, ticker: war ? "边境交火持续" : (sanc ? "制裁措施生效" : "双方互相召见使节"), map: "地图变化：" + target.capital + "进入紧张状态" },
        { at: 0, tag: "反应", head: "市场与国际舆论迅速反应", text: "危机消息传出后，相关航线、能源与大宗商品市场出现波动，周边国家纷纷呼吁克制。", quote: { who: "国际问题观察人士", role: "中立智库", say: "这类危机很少在一夜之间解决，关键是双方都要找到不丢面子的退路。" }, ticker: "市场出现避险波动" },
        { at: 1, tag: "博弈", head: "多轮磋商与调停展开，局势仍未明朗", text: "中间方展开穿梭外交，双方在桌面下保持接触。当前双边关系 " + rel + " / 100。", ticker: "中间方穿梭调停" },
        st4
      ],
      total: 3,
      result: {
        head: "后续结果", text: "危机尚未根本解决，但烈度得到控制。当前与" + target.name + "双边关系 " + rel + " / 100" + (war ? "，战争状态仍在持续，后续走向取决于战局与谈判。" : "，对峙进入长期消耗。"),
        facts: [{ k: "当事国", v: target.name }, { k: "双边关系", v: rel + " / 100" }].concat(war ? [{ k: "战果指数", v: String(score) }] : []),
        news: { cat: "intl", title: target.name + "方向危机持续：多方呼吁克制，磋商仍在进行", sub: "双边关系 " + rel + " / 100，局势处于关键窗口", body: ["围绕" + target.name + "的危机仍在持续，多方呼吁保持克制。", "目前双方保持接触渠道，但在核心问题上立场分歧明显。", "分析人士认为，危机的走向将取决于战场态势、经济承受力与外部调停效果。"], outlet: "hqss", importance: 3, img: war ? "intl-war" : "intl-treaty", ticker: true, facts: [{ k: "当事国", v: target.name }, { k: "双边关系", v: rel + " / 100" }] }
      }
    };
  }

  /* 5. 重大会议 */
  function genCongress(G, r, year) {
    var l1 = leaderOf(G, Math.floor(r() * 5));
    var top = provByGdp(G)[0];
    var growthTxt = top ? (top.name + "等经济体量居前地区作交流发言") : "各地区作交流发言";
    return {
      kind: "congress", img: "meet-gov", cat: "politics", outlet: "zsrb",
      title: "年度经济工作会议开幕：定调来年，强调" + (r() < 0.5 ? "稳增长与防风险并重" : "在结构调整中稳就业保民生"),
      sub: "重大会议 · 中枢 · 现场持续更新", place: "中枢市",
      stages: [
        { at: 0, tag: "开幕", head: "会议开幕，工作报告回顾全年、部署来年", text: "年度经济工作会议今日开幕。工作报告总结了全年经济运行情况，分析当前面临的困难与挑战，并对来年重点工作作出部署。", quote: l1 ? { who: l1.name, role: l1.post + " · " + l1.dept, say: "成绩要讲够，问题也要讲透。越是形势复杂，越要把账算清楚、把话说明白。" } : { who: "会议主持人", role: "中枢", say: "成绩要讲够，问题也要讲透。" }, ticker: "年度经济工作会议开幕", map: "地图变化：中枢市会场周边加强安保" },
        { at: 0, tag: "报告", head: "报告解读：就业、财政与地方债务成为关键词", text: "报告强调就业优先与基层「三保」，同时提出化解地方债务风险、严控新增隐性债务。", quote: { who: "参会代表", role: top ? top.name : "地方", say: "目标任务很明确，难的是钱从哪里来、人往哪里去。" }, ticker: "就业与地方债务成关键词" },
        { at: 1, tag: "讨论", head: "分组讨论：" + growthTxt, text: "分组讨论中，各地区与部门围绕目标分解、财力保障与政策衔接提出意见。部分代表直言，基层执行能力与财政空间是最大约束。", ticker: "分组讨论聚焦财力保障" },
        { at: 2, tag: "闭幕", head: "会议闭幕：目标任务分解下达，落实责任到地区到部门", text: "会议闭幕并发布公报，明确来年主要预期目标与重点任务，要求各地区各部门细化落实。", ticker: "会议闭幕，公报发布", map: "地图变化：政策落实图层更新" }
      ],
      total: 2,
      result: {
        head: "后续结果", text: "会议确定的目标任务将分解到各地区各部门，执行情况纳入年度考核；具体效果需观察后续政策与预算安排。",
        facts: [{ k: "会议", v: "年度经济工作会议" }, { k: "重点", v: "稳增长 · 保就业 · 防风险" }],
        news: { cat: "politics", title: "年度经济工作会议闭幕：目标任务分解下达", sub: "强调稳增长与防风险并重，要求细化落实", body: ["年度经济工作会议今日闭幕并发布公报。", "会议明确来年主要预期目标与重点任务，强调就业优先、基层三保与地方债务风险化解。", "会议要求各地区各部门细化落实，执行情况纳入年度考核。"], outlet: "zsrb", importance: 3, img: "meet-gov", ticker: true, facts: [{ k: "会议", v: "年度经济工作会议" }] }
      }
    };
  }

  /* 6. 城市庆典 */
  function genFestival(G, r, year) {
    var provs = provNames(G);
    var top = provByGdp(G)[0];
    var prov = (top && r() < 0.6) ? top.name : pick(r, provs);
    var g = top && top.name === prov ? Math.max(2, Math.round(3 + r() * 4)) : Math.round(2 + r() * 3);
    return {
      kind: "festival", img: "city-park", cat: "society", outlet: "dfrb",
      title: prov + "城市文化节开幕：市集、展览与群众演出连办数日",
      sub: "城市庆典 · " + prov + " · 现场持续更新", place: prov,
      stages: [
        { at: 0, tag: "预热", head: "街区布置就绪，商户备货忙", text: prov + "城市文化节今日启幕。主会场设在老城广场，周边街区设置非遗市集、地方小吃与城市记忆图片展。", quote: { who: "市集摊主", role: prov + "本地商户", say: "这几天备的货比平时多一倍，就盼着人多一点。" }, ticker: prov + "城市文化节开幕", map: "地图变化：" + prov + "老城广场周边道路临时管制" },
        { at: 0, tag: "开幕", head: "开幕式简朴举行，市民成为主角", text: "开幕式没有安排大型焰火，群众合唱与地方戏曲轮番登台。主办方表示，今年更强调「让市民自己演、自己逛」。", quote: { who: "现场观众", role: prov + "市民", say: "比往年热闹，也更有烟火气。希望这样的活动别只办一次。" }, ticker: "开幕式举行，群众演出登场" },
        { at: 1, tag: "活动", head: "周末客流攀升，市集与夜游带动周边消费", text: "周末两天，主会场与周边街区客流明显增加，餐饮、住宿与文创摊位营业额上升。环卫与交通部门延长了值守时间。", ticker: "周末客流攀升", map: "地图变化：热门街区人流热力上升" },
        { at: 2, tag: "落幕", head: "文化节落幕：客流与消费数据公布，城市形象得到展示", text: "文化节今日落幕。主办方公布数据：累计接待游客约 " + g + " 万人次，带动周边消费增长。也有商户反映，活动结束后如何把人气留住才是真问题。", ticker: "文化节落幕，数据公布", map: "地图变化：临时管制解除" }
      ],
      total: 2,
      result: {
        head: "后续结果", text: "文化节落幕，短期消费拉动明显；能否转化为长期的城市吸引力，取决于后续街区运营与业态培育。",
        facts: [{ k: "城市", v: prov }, { k: "接待游客", v: "约 " + g + " 万人次" }],
        news: { cat: "society", title: prov + "城市文化节落幕：接待游客约 " + g + " 万人次", sub: "市集、展览与群众演出带动周边消费", body: [prov + "城市文化节今日落幕，累计接待游客约 " + g + " 万人次。", "活动期间，老城广场周边街区餐饮、住宿与文创消费明显升温。", "有商户与观察者指出，如何把节庆人气转化为长期活力，是下一步要回答的问题。"], outlet: "dfrb", importance: 2, img: "city-park", ticker: true, facts: [{ k: "城市", v: prov }, { k: "接待游客", v: "约 " + g + " 万人次" }] }
      }
    };
  }

  /* 7. 大型产业项目 */
  function genProject(G, r, year) {
    var ens = allEnterprises(G);
    if (!ens.length) return null;
    ens.sort(function (a, b) { return fin(b.revenue, 0) - fin(a.revenue, 0); });
    var en = ens[Math.floor(r() * Math.min(5, ens.length))] || ens[0];
    var inv = Math.round(Math.max(5, fin(en.invest, 10) * (0.3 + r() * 0.4)));
    var jobs = Math.max(30, Math.round(fin(en.employees, 100) * (0.15 + r() * 0.2)));
    var l1 = leaderOf(G, Math.floor(r() * 6));
    var place = en.city || en.prov || pick(r, provNames(G));
    return {
      kind: "project", img: "ev-groundbreaking", cat: "finance", outlet: "cygc",
      title: en.name + "大型" + (en.industryName || "产业") + "项目落地" + place + "：投资约 " + inv + " 万元",
      sub: "大型产业项目 · " + place + " · 现场持续更新", place: place,
      stages: [
        { at: 0, tag: "签约", head: "项目签约：投资约 " + inv + " 万元，预计新增岗位 " + jobs + " 个", text: en.name + "与" + place + "方面签署项目投资协议。项目计划投资约 " + inv + " 万元，建设" + (en.industryName || "产业") + "生产线及配套设施，预计新增就业岗位 " + jobs + " 个。", quote: { who: en.name + "负责人", role: "投资方", say: "选址看了好几个地方，最后定在这里，看中的是产业配套和人。" }, ticker: en.name + "项目签约落地", map: "地图变化：" + place + "产业园区新增项目地块" },
        { at: 1, tag: "开工", head: "项目开工：场地平整与桩基施工启动", text: "项目今日开工。施工现场机械进场，场地平整与桩基施工率先展开。周边村民与商户关注施工期间的噪声、扬尘与用工机会。", quote: l1 ? { who: l1.name, role: l1.post + " · " + l1.dept, say: "项目落地是好事，但环保、安全和用工，一样都不能打折扣。" } : { who: "属地负责人", role: place, say: "项目落地是好事，环保、安全和用工一样都不能打折扣。" }, ticker: "项目开工，桩基施工启动", map: "地图变化：" + place + "新增工地标记" },
        { at: 2, tag: "建设", head: "厂房主体封顶，设备订货与招工同步推进", text: "项目建设进度过半，厂房主体封顶。企业同步启动设备订货与首批招工，部分岗位面向本地劳动力。", ticker: "厂房主体封顶，启动招工", map: "地图变化：园区路网与供电配套接入" },
        { at: 3, tag: "投产", head: "一期投产：生产线运转，首批产品下线", text: en.name + "项目一期今日投产。企业表示，产能爬坡仍需数月；能否达到预期产值与税收，取决于订单与供应链稳定。", ticker: "一期投产，首批产品下线", map: "地图变化：企业名录新增/更新" }
      ],
      total: 3,
      result: {
        head: "后续结果", text: "项目一期投产，进入产能爬坡期。对地方就业、税收与产业链的带动，需在后续年度观察；若订单不及预期，也可能出现产能闲置。",
        facts: [{ k: "企业", v: en.name }, { k: "投资", v: inv + " 万元" }, { k: "预计岗位", v: jobs + " 个" }],
        news: { cat: "finance", title: en.name + "项目一期投产：" + place + "新增 " + jobs + " 个岗位", sub: "投资约 " + inv + " 万元，进入产能爬坡期", body: [en.name + "在" + place + "投资建设的大型" + (en.industryName || "产业") + "项目一期今日投产。", "项目计划投资约 " + inv + " 万元，预计新增就业岗位 " + jobs + " 个。", "企业表示，产能爬坡仍需数月，实际效益取决于订单与供应链稳定。"], outlet: "cygc", importance: 2, img: "ev-groundbreaking", ticker: true, facts: [{ k: "企业", v: en.name }, { k: "投资", v: inv + " 万元" }] }
      }
    };
  }

  /* 8. 重大人物活动 */
  function genFigure(G, r, year) {
    var l1 = leaderOf(G, Math.floor(r() * 7));
    var prov = pick(r, provNames(G));
    var who = l1 ? l1.name : (playerPlace(G) || "有关负责人");
    var role = l1 ? (l1.post + " · " + l1.dept) : "调研组成员";
    var topic = pick(r, ["基层医疗与养老", "县域产业与就业", "秋粮收购与农民增收", "老旧小区改造", "中小企业融资"]);
    return {
      kind: "figure", img: "reception-room", cat: "people", outlet: "mszk",
      title: who + "赴" + prov + "调研：不看展板看现场，聚焦" + topic,
      sub: "重大人物活动 · " + prov + " · 现场持续更新", place: prov,
      stages: [
        { at: 0, tag: "出发", head: "行程从简，首站直奔现场", text: who + "一行今日赴" + prov + "调研，主题为" + topic + "。行程没有安排迎送仪式，首站直接前往基层点位。", ticker: who + "赴" + prov + "调研", map: "地图变化：调研路线标注" },
        { at: 0, tag: "现场", head: "与群众面对面：先问困难，再听汇报", text: "在" + prov + "基层点位，" + who + "与群众、基层干部面对面交流，详细询问收入、就医、子女教育与实际困难。", quote: { who: "当地群众", role: prov + "居民", say: "没想到会问得这么细，连药费报销比例都问到了。" }, ticker: "调研现场：与群众面对面" },
        { at: 1, tag: "座谈", head: "座谈会：基层反映的问题摆上桌面", text: "座谈会上，基层干部与群众代表围绕" + topic + "提出具体问题。有关方面现场回应，能解决的限期解决，一时解决不了的说明原因与时间表。", quote: { who: who, role: role, say: "调研不是来听好话的。你们反映的问题，要一件一件有回音。" }, ticker: "座谈会：问题清单现场交办" },
        { at: 2, tag: "小结", head: "调研结束：问题清单交办，要求限期反馈", text: "调研结束前，" + who + "将收集到的问题形成清单交办有关方面，要求限期反馈办理情况。", ticker: "问题清单交办，限期反馈", map: "地图变化：调研点位标注归档" }
      ],
      total: 2,
      result: {
        head: "后续结果", text: "调研交办的问题清单进入督办程序。能否落地，取决于责任部门与地方财力；群众更关心的是下一次回来时，问题改了多少。",
        facts: [{ k: "人物", v: who }, { k: "地点", v: prov }, { k: "主题", v: topic }],
        news: { cat: "people", title: who + "赴" + prov + "调研" + topic + "：问题清单现场交办", sub: "不看展板看现场，要求限期反馈", body: [who + "一行赴" + prov + "就" + topic + "开展调研。", "调研中，一行人直接前往基层点位，与群众和基层干部面对面交流。", "调研结束前形成问题清单交办有关方面，要求限期反馈办理情况。"], outlet: "mszk", importance: 2, img: "reception-room", ticker: true, facts: [{ k: "人物", v: who }, { k: "地点", v: prov }] }
      }
    };
  }

  var GENS = {
    completion: genCompletion, disaster: genDisaster, summit: genSummit, crisis: genCrisis,
    congress: genCongress, festival: genFestival, project: genProject, figure: genFigure
  };

  /* ---------- 年度生成 ---------- */
  function tick(G, reports) {
    var L = ensure(G); if (!L) return;
    sync(G);
    var year = fin(G.year, 0);
    if (L.lastYear === year) return;
    L.lastYear = year;
    /* 受过灾的省：每年末按储备上限的一半补齐救灾物资，采购款记进省账本 */
    try {
      provRows(G).forEach(function (row) {
        if (!row.ledger || typeof row.ledger.reliefStock !== "number") return;
        var cap = reliefCap(row), st0 = reliefStock(row);
        if (st0 >= cap) return;
        var refill = Math.min(cap - st0, Math.round(cap * 0.5));
        if (refill <= 0) return;
        var cost = Math.round(refill * RELIEF.unitCost);
        row.ledger.reliefStock = st0 + refill;
        row.ledger.reliefRefill = Math.round(fin(row.ledger.reliefRefill, 0) + cost);
        row.ledger.reliefRefillYear = year;
        row.ledger.reliefSpend = Math.round(fin(row.ledger.reliefSpend, 0) + cost);
        row.ledger.queueSpend = Math.round(fin(row.ledger.queueSpend, 0) + cost);
      });
    } catch (e) { }
    var r = rng(fin(G.seed, 0) + "|liveY|" + year);
    var repTxt = (reports || []).join(" ");
    var made = [];
    function tryGen(kind, cond) {
      if (made.length >= 2 || made.indexOf(kind) >= 0) return false;
      if (cond === false) return false;
      var fn = GENS[kind]; if (!fn) return false;
      var o = null;
      try { o = fn(G, r, year); } catch (e) { o = null; }
      if (!o) return false;
      o.kind = kind; o.year = year; o.month = 1;
      var ev = start(G, o);
      if (ev) made.push(kind);
      return !!ev;
    }
    var I = intlState(G);
    var hasWar = false;
    if (I && I.c) { for (var k in I.c) { if (I.c[k].war && I.c[k].war.status === "ongoing") { hasWar = true; break; } } }
    tryGen("crisis", hasWar || r() < 0.18);
    tryGen("completion", true);
    tryGen("summit", r() < 0.5);
    tryGen("disaster", /汛|洪|灾|旱|台风|抢险/.test(repTxt) || r() < 0.22);
    tryGen("project", r() < 0.45);
    tryGen("congress", (year % 2 === 1) || r() < 0.3);
    tryGen("festival", r() < 0.35);
    tryGen("figure", r() < 0.4);
    if (!made.length) tryGen("figure", true);
    if (made.length) L.sel = L.ev[L.ev.length - 1].id;
  }

  /* 月度钩子：只做时间同步（解锁/收官），不生成新事件 */
  function monthTick(G) { sync(G); }

  /* 涉外行动即时开直播：visit/trade/invest/tech → 峰会或签约；war/sanction/ceasefire/peace → 危机 */
  function fromIntl(G, co, k, c) {
    if (!G || !co) return null;
    var L = ensure(G);
    var key = "intl:" + co.id + ":" + k + ":" + fin(G.year, 0);
    if (L.ev.some(function (x) { return x.eventKey === key; })) return null;
    var I = intlState(G);
    var st = (I && I.c && I.c[co.id]) || c || {};
    var rel = Math.round(fin(st.rel, 40));
    var base = { year: fin(G.year, 0), month: fin(G.month, 1), place: co.capital, eventKey: key };
    if (k === "visit") {
      /* 国事访问发生在对方首都：优先用该国专属首都实景，未登记时退回通用峰会图 */
      var capImg = (root.HX && root.HX.assets && root.HX.assets.intlCap && root.HX.assets.intlCap(co.id)) || "intl-summit";
      base.kind = "summit"; base.img = capImg; base.cat = "intl"; base.outlet = "hqss";
      base.title = "国事访问进行时：" + co.capital + "迎接我方代表团，双边关系升至 " + rel;
      base.sub = "国际访问 · " + co.capital + " · 现场持续更新";
      base.stages = [
        { at: 0, tag: "抵达", head: "代表团抵达" + co.capital + "，访问行程展开", text: "我方代表团抵达" + co.name + "首都" + co.capital + "，开始国事访问。"+ co.leader + "到机场迎接，随后举行欢迎仪式。", quote: { who: co.leader, role: co.name, say: "远道而来的是客人，也是可以一起做事的伙伴。" }, ticker: "代表团抵达" + co.capital, map: "地图变化：" + co.capital + "进入访问安保状态" },
        { at: 0, tag: "会谈", head: "会谈聚焦" + co.interest, text: "双方围绕" + co.interest + "及共同关心的议题举行会谈。会谈后，双方同意保持沟通并扩大合作。", quote: { who: "我方代表团负责人", role: "访问团", say: "国与国之间，尊重是前提，互利是基础。" }, ticker: "双边会谈举行" },
        { at: 1, tag: "成果", head: "访问结束：双边关系升至 " + rel + "，多项共识写入联合新闻稿", text: "访问结束，双方发表联合新闻稿。当前双边关系指数 " + rel + " / 100。分析人士认为，后续落实仍取决于两国国内议程。", ticker: "访问结束，双边关系升至 " + rel, map: "地图变化：双边关系图层刷新" }
      ];
      base.total = 1;
      base.result = { head: "后续结果", text: "访问结束，双边关系升至 " + rel + " / 100，为后续贸易、投资与科技协定铺路。", facts: [{ k: "国家", v: co.name }, { k: "双边关系", v: rel + " / 100" }], news: { cat: "intl", title: "我方代表团结束对" + co.name + "国事访问：双边关系升至 " + rel, sub: "双方同意扩大合作，保持沟通", body: ["我方代表团结束对" + co.name + "的国事访问。", "访问期间，双方围绕" + co.interest + "等议题举行会谈。", "访问后双边关系指数升至 " + rel + " / 100。"], outlet: "hqss", importance: 3, img: capImg, ticker: true, facts: [{ k: "双边关系", v: rel + " / 100" }] } };
      return start(G, base);
    }
    if (k === "trade" || k === "invest" || k === "tech") {
      var nm = k === "trade" ? "贸易协定" : (k === "invest" ? "投资合作" : "科技合作框架");
      var pull = k === "trade" ? "+0.15%" : "+0.10%";
      base.kind = "summit"; base.img = "intl-treaty"; base.cat = "intl"; base.outlet = "hqss";
      base.title = "现场直击：" + co.capital + "签署" + nm + "，预计每年拉动全国 GDP 约 " + pull;
      base.sub = "外交签约 · " + co.capital + " · 现场持续更新";
      base.stages = [
        { at: 0, tag: "签约", head: "签字仪式举行：" + nm + "正式签署", text: "经过多轮磋商，我方与" + co.name + "在" + co.capital + "签署" + nm + "。签字仪式后，双方代表握手并简短致辞。", quote: { who: co.leader, role: co.name, say: "文件签下的是一份承诺，接下来要看企业、港口和海关能不能把它变成货真价实的生意。" }, ticker: "签署" + nm, map: "地图变化：" + co.capital + "签署现场标注" },
        { at: 0, tag: "解读", head: "涉及" + co.industry + "等领域，企业界反应积极", text: "协定涵盖" + co.industry + "等领域。相关企业表示，关税与通关便利将直接降低交易成本；也有观察者提醒，效果取决于执行细则。", quote: { who: "外贸企业负责人", role: "相关行业", say: "纸面上的便利要变成报关单上的时间，才算真的省了钱。" }, ticker: "协定涉及" + co.industry + "等领域" },
        { at: 1, tag: "生效", head: "协定进入落实阶段：首批便利化措施启动", text: "协定相关便利化措施开始执行。按测算，每年可带动全国经济总量约 " + pull + "。双边关系当前 " + rel + " / 100。", ticker: "协定便利化措施启动", map: "地图变化：双边贸易通道标注更新" }
      ];
      base.total = 1;
      base.result = { head: "后续结果", text: nm + "进入落实阶段，预计每年带动全国 GDP 约 " + pull + "；实际效果取决于执行细则与双方企业参与度。", facts: [{ k: "国家", v: co.name }, { k: "协定", v: nm }, { k: "GDP 拉动", v: pull + "/年" }], news: { cat: "intl", title: "我方与" + co.name + "签署" + nm, sub: "预计每年拉动全国 GDP 约 " + pull, body: ["我方与" + co.name + "在" + co.capital + "签署" + nm + "。", "协定涵盖" + co.industry + "等领域，双方同意降低壁垒、简化程序。", "按测算，协定生效后每年可带动全国经济总量约 " + pull + "。"], outlet: "hqss", importance: 3, img: "intl-treaty", ticker: true, facts: [{ k: "协定", v: nm }, { k: "GDP 拉动", v: pull + "/年" }] } };
      return start(G, base);
    }
    if (k === "war") {
      base.kind = "crisis"; base.img = "intl-war"; base.cat = "breaking"; base.outlet = "hqss";
      base.title = "突发：" + co.name + "方向进入战争状态，边境交火持续";
      base.sub = "国际危机 · " + co.capital + " · 现场持续更新";
      base.stages = [
        { at: 0, tag: "突发", head: "宣战消息公布，边境地带发生交火", text: "我方宣布对" + co.name + "采取军事行动，双方进入战争状态。首轮交火发生在边境地带，具体战果尚待确认。", quote: { who: co.leader, role: co.name, say: "我们不想打仗，但我们也不会在威胁面前低头。" }, ticker: "进入战争状态", map: "地图变化：交战区域态势标注亮起" },
        { at: 0, tag: "反应", head: "市场避险，国际社会呼吁克制", text: "战争消息引发市场避险情绪，周边国家与国际组织呼吁双方保持克制、恢复对话。", ticker: "国际社会呼吁克制" },
        { at: 1, tag: "战况", head: "战事推进：双方在数个方向投入兵力", text: "战事进入推进阶段。战争将每年消耗大量财政资源，并拖累全国经济与民生。", ticker: "战事持续", map: "地图变化：战线图层更新" },
        { at: 2, tag: "态势", head: "战争进入消耗阶段，停火与和谈成为焦点", text: "随着战事拉长，停火与和谈的呼声上升。当前战果指数 " + Math.round(fin(st.war && st.war.score, 0)) + "，最终走向取决于战局与谈判。", ticker: "战争进入消耗阶段", map: "地图变化：战线态势更新" }
      ];
      base.total = 3;
      base.result = { head: "后续结果", text: "战争仍在持续，财政与经济承压。战争每年拖累全国 GDP 与民生，后续走向取决于战局、财政承受力与外交谈判。", facts: [{ k: "国家", v: co.name }, { k: "状态", v: "战争中" }], news: { cat: "breaking", title: "战事进入消耗阶段：" + co.name + "方向仍无停火迹象", sub: "战争拖累经济与财政，国际社会呼吁克制", body: ["我方与" + co.name + "的军事冲突仍在持续。", "战争每年消耗大量财政资源，并拖累全国经济与民生。", "国际社会呼吁双方保持克制，通过谈判解决争端。"], outlet: "hqss", importance: 3, img: "intl-war", ticker: true, facts: [{ k: "国家", v: co.name }] } };
      return start(G, base);
    }
    if (k === "sanction") {
      base.kind = "crisis"; base.img = "intl-treaty"; base.cat = "breaking"; base.outlet = "hqss";
      base.title = "制裁生效：" + co.name + "相关贸易与投资渠道收紧";
      base.sub = "国际危机 · " + co.capital + " · 现场持续更新";
      base.stages = [
        { at: 0, tag: "生效", head: "制裁措施公布：部分商品与投资受限", text: "我方宣布对" + co.name + "部分商品与投资实施限制。双边关系降至 " + rel + " / 100。", ticker: "对" + co.name + "制裁生效", map: "地图变化：双边关系图层降级" },
        { at: 0, tag: "反制", head: co.name + "表示将采取反制措施", text: co.leader + "发表谈话，称制裁解决不了问题，对方保留反制权利。", quote: { who: co.leader, role: co.name, say: "单方面的限制解决不了任何问题，我们保留反制的权利。" }, ticker: co.name + "酝酿反制" },
        { at: 1, tag: "评估", head: "双方经济均受影响，对峙进入消耗阶段", text: "制裁与可能的反制将给双方经济带来损失。当前双边关系 " + rel + " / 100。", ticker: "制裁影响评估", map: "地图变化：贸易通道标注更新" }
      ];
      base.total = 2;
      base.result = { head: "后续结果", text: "制裁持续生效，双方经济均受损失，双边关系降至 " + rel + " / 100。后续是否松动取决于外交博弈。", facts: [{ k: "国家", v: co.name }, { k: "双边关系", v: rel + " / 100" }], news: { cat: "breaking", title: "对" + co.name + "制裁持续：双方经济均受影响", sub: "双边关系降至 " + rel, body: ["我方对" + co.name + "的制裁措施持续生效。", "制裁涉及部分商品与投资，双方经济均受影响。", "双边关系降至 " + rel + " / 100，后续走向取决于外交博弈。"], outlet: "hqss", importance: 3, img: "intl-treaty", ticker: true, facts: [{ k: "双边关系", v: rel + " / 100" }] } };
      return start(G, base);
    }
    if (k === "ceasefire" || k === "peace") {
      var isPeace = k === "peace";
      base.kind = "crisis"; base.img = isPeace ? "intl-treaty" : "intl-war"; base.cat = "breaking"; base.outlet = "hqss";
      base.title = isPeace ? ("和平条约签署：" + co.name + "方向战争结束，转入战后重建") : ("停火生效：" + co.name + "方向战线冻结");
      base.sub = "国际危机 · " + co.capital + " · 现场持续更新";
      base.stages = [
        { at: 0, tag: "消息", head: isPeace ? "和平条约在第三国签署" : "双方同意自本月起停火", text: isPeace ? "双方在第三国签署和平条约，确认停火线为临时边界，并同意启动战后重建。" : "经过中间方斡旋，双方同意自本月起停火，战线维持现状。", ticker: isPeace ? "和平条约签署" : "停火生效", map: "地图变化：战线冻结标注" },
        { at: 0, tag: "现场", head: isPeace ? "边境趋于平静，重建与返乡开始" : "战线沉寂下来，双方保持戒备", text: isPeace ? "边境地带炮声渐息，部分民众开始返乡。战争留下的财政与民生欠账仍待消化。" : "战线沉寂，但双方仍保持戒备。是否走向和平条约，取决于后续谈判。", quote: { who: "边境居民", role: "当地群众", say: isPeace ? "能不打仗就好，日子总要过下去。" : "停火了，心里还是悬着，盼着别再打起来。" }, ticker: isPeace ? "边境趋于平静" : "战线保持戒备" },
        { at: 1, tag: "后续", head: isPeace ? "重建启动：双边关系恢复至 " + rel : "停火维持：谈判仍在进行", text: isPeace ? "战后重建需要数年时间。当前双边关系恢复至 " + rel + " / 100。" : "停火状态维持，但双边关系仍处低位（" + rel + " / 100）。", ticker: isPeace ? "战后重建启动" : "停火维持", map: "地图变化：双边关系图层刷新" }
      ];
      base.total = 1;
      base.result = { head: "后续结果", text: isPeace ? "战争结束，转入战后重建；战争留下的财政与民生欠账仍待消化。" : "停火维持，战争直接损耗停止；和平条约仍待谈判。", facts: [{ k: "国家", v: co.name }, { k: "状态", v: isPeace ? "和平" : "停火" }], news: { cat: "breaking", title: isPeace ? ("我方与" + co.name + "签署和平条约：战争结束") : ("我方与" + co.name + "停火生效：战线冻结"), sub: isPeace ? "战后重建启动，双边关系恢复至 " + rel : "双方同意停止军事行动，谈判继续", body: [isPeace ? "双方在第三国签署和平条约，确认停火线为临时边界。" : "双方同意自本月起停火，战线维持现状。", "停火或和平安排使战争对经济的直接拖累停止。", "后续关系走向取决于重建进展与双方谈判。"], outlet: "hqss", importance: 3, img: isPeace ? "intl-treaty" : "intl-war", ticker: true, facts: [{ k: "状态", v: isPeace ? "和平" : "停火" }] } };
      return start(G, base);
    }
    return null;
  }

  /* 世界主动发生的大事即时开播：对东澜制裁/反制、解除制裁、自动签协定、被迫或僵局停火、斡旋成功。
     内容直接取国际大事记条目（标题/正文/地点/事实），不另编数字；玩家亲自办的外交行动已由 fromIntl 开播，不重复。 */
  var WORLD_LIVE = {
    retaliate: { kind: "crisis", img: "intl-treaty", tag: "制裁", name: "制裁与反制", minImp: 3 },
    lift: { kind: "summit", img: "intl-treaty", tag: "解禁", name: "解除制裁", minImp: 2 },
    treaty: { kind: "summit", img: "intl-treaty", tag: "签约", name: "国际签约", minImp: 2 },
    war: { kind: "crisis", img: "intl-war", tag: "停火", name: "战事停火", minImp: 2 },
    peace: { kind: "crisis", img: "intl-treaty", tag: "和谈", name: "和平斡旋", minImp: 2 }
  };
  function fromWorld(G, e) {
    if (!G || !e || !e.title) return null;
    var wl = WORLD_LIVE[e.kind]; if (!wl) return null;
    if (fin(e.importance, 1) < wl.minImp) return null;
    var L = ensure(G);
    var key = "wlog:" + (e.eventKey || e.id);
    if (L.ev.some(function (x) { return x.eventKey === key; })) return null;
    var year = fin(e.year, fin(G.year, 0));
    if (L.ev.filter(function (x) { return x.world && x.year === year; }).length >= 2) return null;
    if (L.ev.filter(function (x) { return !x.ended; }).length >= 6) return null;
    var body = (e.body && e.body.length ? e.body : [e.title]).filter(function (x) { return !!x; });
    var tags = [wl.tag, "各方反应", "后续"];
    var factsTxt = (e.facts && e.facts.length) ? e.facts.map(function (f) { return f.k + " " + f.v; }).join("；") : "";
    var heads = [e.title, e.sub || "各方反应", factsTxt || "事态进展"];
    var st = [];
    for (var i = 0; i < Math.min(body.length, 3); i++) {
      st.push({
        at: i === 0 ? 0 : (i === 1 ? 0 : 1),
        tag: tags[i] || "进展",
        head: heads[i] || "事态进展",
        text: body[i],
        ticker: i === 0 ? (e.sub || e.title) : undefined,
        map: i === 0 ? ("地图变化：" + (e.place || "相关地区") + "相关标注更新") : undefined
      });
    }
    var base = {
      year: year, month: fin(e.month, fin(G.month, 6)), place: e.place || "",
      eventKey: key, kind: wl.kind, kindName: wl.name, img: wl.img, cat: "intl", outlet: e.outlet || "hqss",
      title: e.title, sub: e.sub || "", stages: st, total: 1,
      result: { head: "后续结果", text: body[body.length - 1] || e.sub || e.title, facts: e.facts || [] }
    };
    var ev = start(G, base);
    if (ev) { ev.world = true; ev.worldKind = e.kind; }
    return ev;
  }

  /* 政策获批实施即时开播（新闻→玩法联动）：createPolicy 批准分支调用，按政策 id 去重 */
  function moneyTxt(v) {
    v = fin(v, 0);
    if (Math.abs(v) >= 10000) return (Math.round(v / 1000) / 10) + " 亿元";
    return Math.round(v) + " 万元";
  }
  function fromPolicy(G, p) {
    if (!G || !p || p.stage !== "implementing") return null;
    var L = ensure(G);
    var key = "policy:" + p.id;
    if (L.ev.some(function (x) { return x.eventKey === key; })) return null;
    /* 施政纲领一次会成批立项：系统政策每年最多开播 1 场，避免开年刷屏；玩家提请的不受此限 */
    var sameYear = L.ev.filter(function (x) { return x.kindName === "政策发布" && x.year === fin(G.year, 0); }).length;
    if (p.via !== "player" && sameYear >= 1) return null;
    if (L.ev.filter(function (x) { return !x.ended; }).length >= 5) return null;
    var dept = p.dept || "主管部门";
    var alloc = fin(p.budgetAlloc, 0);
    var dur = fin(p.dur, 5);
    var goals = (p.goals || []).map(function (g) { return g.name + (fin(g.delta, 0) >= 0 ? " +" : " ") + n1(g.delta); });
    var gtxt = goals.length ? goals.join("、") : "既定目标";
    var base = {
      kind: "congress", kindName: "政策发布", img: "meet-gov", cat: "politics", outlet: "zsrb",
      year: fin(G.year, 0), month: fin(G.month, 1), place: "中京", eventKey: key,
      title: "《" + p.name + "》正式实施：年度预算 " + moneyTxt(alloc) + "，周期 " + dur + " 年",
      sub: "政策发布 · " + dept + "牵头 · 现场持续更新",
      stages: [
        { at: 0, tag: "发布", head: "政务院常务会议批准，《" + p.name + "》进入实施", text: "经政务院常务会议审议，《" + p.name + "》获批列入本届施政纲领，自本月起进入实施阶段。年度预算安排 " + moneyTxt(alloc) + "，周期 " + dur + " 年。", quote: { who: dept + "负责人", role: dept, say: "文件里的目标写得再满，最后还是要落到每个省的账本和老百姓的感受上。" }, ticker: "《" + p.name + "》获批实施", map: "地图变化：政策覆盖 32 个省级单元" },
        { at: 0, tag: "解读", head: "目标：" + gtxt + "；各省按财力与匹配度差异化落实", text: "政策提出" + gtxt + "等目标，见效滞后期约 " + fin(p.lag, 1) + " 年。各省将按财力与条件编报年度落实安排，中央财政按年度拨付。", quote: { who: "基层干部", role: "省级部门", say: "上面的钱到了，下面的配套能不能跟上，决定了这件事是真干还是纸面干。" }, ticker: "政策目标公布：" + gtxt },
        { at: 1, tag: "落地", head: "首批资金下达，年度计划进入执行", text: "首批资金下达各省，年度计划开始执行。政策执行情况将纳入年度评估，出现偏离时可能被调整或压减预算。", ticker: "首批资金下达", map: "地图变化：政策落实进度图层点亮" }
      ],
      total: 1,
      result: {
        head: "后续结果", text: "《" + p.name + "》进入执行期。能否兑现目标，取决于资金到位、地方配套与执行力度；年度评估将决定后续预算与调整。",
        facts: [{ k: "政策", v: p.name }, { k: "牵头", v: dept }, { k: "年度预算", v: moneyTxt(alloc) }, { k: "目标", v: gtxt }],
        news: { cat: "politics", title: "《" + p.name + "》进入实施：年度预算 " + moneyTxt(alloc), sub: dept + "牵头，周期 " + dur + " 年，目标 " + gtxt, body: ["《" + p.name + "》获政务院常务会议批准并进入实施阶段。", "政策年度预算安排 " + moneyTxt(alloc) + "，周期 " + dur + " 年，提出" + gtxt + "等目标。", "各省按财力与条件编报落实安排，年度评估结果将影响后续预算与调整。"], outlet: "zsrb", importance: 3, img: "meet-gov", ticker: true, facts: [{ k: "政策", v: p.name }, { k: "年度预算", v: moneyTxt(alloc) }] }
      }
    };
    return start(G, base);
  }

  /* 项目竣工即时开播（新闻→玩法联动）：finishProject 调用，按项目 id 去重 */
  function fromProject(G, p) {
    if (!G || !p || p.ruined || p.stopped) return null;
    var L = ensure(G);
    var key = "proj:" + p.id;
    if (L.ev.some(function (x) { return x.eventKey === key; })) return null;
    var ongoing = L.ev.filter(function (x) { return !x.ended; }).length;
    if (ongoing >= 3) return null;
    var place = playerPlace(G) || "项目所在地";
    var months = Math.round(fin(p.elapsed, fin(p.dueMonths, 12)));
    var base = {
      kind: "completion", img: "ev-completion", cat: "local", outlet: "dfrb",
      year: fin(G.year, 0), month: fin(G.month, 1), place: place, eventKey: key,
      title: p.name + "竣工：历时 " + months + " 个月，今日正式交付",
      sub: (p.desc || "重大工程项目") + " · 地点：" + place,
      stages: [
        { at: 0, tag: "验收", head: "交工验收通过，工程转入交付程序", text: place + "的" + p.name + "主体工程全部完成，验收组完成交工验收，现场转入清理与调试。", quote: { who: "项目指挥部负责人", role: p.name + "建设指挥部", say: "工期紧，但每一道工序的验收记录都在，交付之后经得起复查。" }, ticker: p.name + "通过交工验收", map: "地图变化：" + place + "工地标记由「在建」转为「已竣工」" },
        { at: 1, tag: "投运", head: "竣工仪式举行，项目正式交付投运", text: "竣工仪式在" + place + "项目现场举行，仪式简短。项目今日转入正式运营，后续运维支出将纳入地方财政常年预算。", quote: { who: "周边居民", role: "本地群众", say: "修的时候嫌吵，修好了才知道方便。就盼着后面的维护别松劲。" }, ticker: p.name + "正式投运", map: "地图变化：周边路网与产业图层更新" }
      ],
      total: 1,
      result: {
        head: "后续结果", text: p.name + "已交付投运，进入运营期。项目能否兑现预期效益，取决于后续运维与周边配套；相关支出将列入地方财政常年账目。",
        facts: [{ k: "项目", v: p.name }, { k: "工期", v: months + " 个月" }, { k: "地点", v: place }],
        news: { cat: "local", title: p.name + "正式竣工投运", sub: "历时 " + months + " 个月，项目转入运营期", body: [p.name + "今日在" + place + "举行竣工仪式并正式交付投运。", (p.desc || "该工程为当地重点建设项目。") + "建设期间带动了周边用工与采购。", "主管部门表示，项目投运后的运维支出将纳入地方财政常年预算，实际效益需数年观察。"], outlet: "dfrb", importance: 2, img: "ev-completion", ticker: true, facts: [{ k: "项目", v: p.name }, { k: "工期", v: months + " 个月" }] }
      }
    };
    return start(G, base);
  }

  /* ============================================================
     界面
     ============================================================ */
  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-live-css")) return;
    var st = document.createElement("style");
    st.id = "hx-live-css";
    st.textContent = [
      ".lv-wrap{max-width:1040px;margin:0 auto}",
      ".lv-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-bottom:14px}",
      ".lv-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden;cursor:pointer;transition:border-color .15s}",
      ".lv-card:hover{border-color:var(--seal,#8C3A2B)}",
      ".lv-card.on{border-color:var(--seal,#8C3A2B);box-shadow:0 0 0 2px rgba(140,58,43,.12)}",
      ".lv-card .lv-thumb{height:84px;background:#E7E2D6;overflow:hidden}",
      ".lv-card .lv-thumb img{width:100%;height:100%;object-fit:cover;display:block}",
      ".lv-card .lv-cb{padding:8px 10px}",
      ".lv-kind{display:inline-block;font-size:11px;padding:1px 7px;border-radius:4px;background:var(--seal-soft,#F6EEE4);color:var(--seal,#8C3A2B);margin-right:5px}",
      ".lv-card .lv-ct{font-size:13px;font-weight:700;line-height:1.45;color:var(--ink,#27384B);margin:4px 0 2px}",
      ".lv-cs{font-size:11px;color:var(--ink-3,#7A7466)}",
      ".lv-badge{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;padding:1px 7px;border-radius:10px;margin-left:5px}",
      ".lv-badge.live{background:#B03A2E;color:#fff}",
      ".lv-badge.live i{width:6px;height:6px;border-radius:50%;background:#fff;display:inline-block;animation:hxlvPulse 1.2s infinite}",
      ".lv-badge.end{background:#EDE7D8;color:#7A7466}",
      "@keyframes hxlvPulse{0%,100%{opacity:1}50%{opacity:.25}}",
      ".lv-detail{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:14px;overflow:hidden;margin-bottom:14px}",
      ".lv-cover{position:relative;height:220px;background:#E7E2D6}",
      ".lv-cover img{width:100%;height:100%;object-fit:cover;display:block}",
      ".lv-cover .lv-cover-t{position:absolute;left:0;right:0;bottom:0;padding:14px 16px;background:linear-gradient(rgba(12,18,26,0),rgba(12,18,26,.78));color:#F6F2E7}",
      ".lv-cover .lv-cover-t h2{margin:4px 0 2px;font-size:19px;line-height:1.4}",
      ".lv-cover .lv-cover-t span{font-size:12px;opacity:.85}",
      ".lv-body{padding:14px 16px}",
      ".lv-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--ink-2,#4A5666);margin-bottom:12px}",
      ".lv-dots{display:inline-flex;gap:4px;align-items:center}",
      ".lv-dots i{width:16px;height:5px;border-radius:3px;background:#E2DAC8;display:inline-block}",
      ".lv-dots i.on{background:var(--seal,#8C3A2B)}",
      ".lv-tl{position:relative;padding-left:20px}",
      ".lv-tl:before{content:'';position:absolute;left:5px;top:4px;bottom:4px;width:2px;background:#E2DAC8}",
      ".lv-stage{position:relative;padding:0 0 14px}",
      ".lv-stage:before{content:'';position:absolute;left:-19px;top:4px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--seal,#8C3A2B)}",
      ".lv-stage.locked:before{border-color:#CFC6B2;background:#F3EFE5}",
      ".lv-st{font-size:11px;color:var(--ink-3,#7A7466);margin-bottom:2px}",
      ".lv-sh{font-size:14.5px;font-weight:700;color:var(--ink,#27384B);line-height:1.5;margin:2px 0 4px}",
      ".lv-sp{font-size:13.5px;line-height:1.85;color:#2B3542;margin:0 0 6px}",
      ".lv-quote{border-left:3px solid var(--seal,#8C3A2B);background:var(--seal-soft,#F8F3EA);border-radius:0 8px 8px 0;padding:8px 11px;margin:6px 0;font-size:13px;line-height:1.75;color:#333}",
      ".lv-quote b{display:block;font-size:11.5px;color:var(--seal,#8C3A2B);margin-bottom:2px;font-weight:600}",
      ".lv-tick{font-size:12px;color:#2E4A6B;background:#EEF3F8;border-radius:6px;padding:4px 8px;display:inline-block;margin:2px 6px 2px 0}",
      ".lv-map{font-size:12px;color:#2F6B52;background:#EAF3EE;border-radius:6px;padding:4px 8px;display:inline-block;margin:2px 0}",
      ".lv-locked{font-size:12.5px;color:var(--ink-3,#7A7466);background:#FAF7F0;border:1px dashed #D8CFBB;border-radius:8px;padding:8px 10px}",
      ".lv-res{margin-top:10px;border:1px solid #D8CFBB;border-radius:10px;padding:10px 12px;background:#FBF9F3}",
      ".lv-res h3{margin:0 0 4px;font-size:14px;color:var(--seal,#8C3A2B)}",
      ".lv-res p{margin:0 0 8px;font-size:13px;line-height:1.8;color:#2B3542}",
      ".lv-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}",
      ".lv-fact{border:1px solid #E4DDCC;border-radius:8px;padding:6px 9px;background:#fff}",
      ".lv-fact span{display:block;font-size:11px;color:var(--ink-3,#7A7466)}",
      ".lv-fact b{display:block;font-size:13px;margin-top:2px;color:var(--ink,#27384B)}",
      ".lv-newup{font-size:11px;color:#fff;background:var(--seal,#8C3A2B);border-radius:10px;padding:1px 7px;margin-left:6px}",
      ".lv-relief{margin-top:12px;border:1px solid #D8CFBB;border-radius:10px;padding:11px 12px;background:#FBF9F3}",
      ".lv-relief.done{background:#F8F4E8}",
      ".lv-rh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}",
      ".lv-rh b{font-size:14px;color:var(--seal,#8C3A2B)}",
      ".lv-rhint,.lv-rdate{font-size:11.5px;color:var(--ink-3,#5F676E)}",
      ".lv-ropts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}",
      ".lv-ropt{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;cursor:pointer;border:1px solid #D8CFBB;border-radius:9px;background:#fff;padding:9px 10px;color:var(--ink,#27384B);font:inherit;transition:border-color .15s,box-shadow .15s}",
      ".lv-ropt:hover{border-color:var(--seal,#8C3A2B);box-shadow:0 2px 8px rgba(0,0,0,.08)}",
      ".lv-ropt b{font-size:13px}",
      ".lv-ro-desc{font-size:12px;line-height:1.55;color:var(--ink-2,#4A5666)}",
      ".lv-ro-cost{font-size:11.5px;color:#8C3A2B}",
      ".lv-rlabel{font-size:14px;font-weight:700;margin-bottom:8px}",
      ".lv-rgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}",
      ".lv-rgrid span{display:block;font-size:11px;color:var(--ink-3,#5F676E)}",
      ".lv-rgrid b{display:block;font-size:13px;margin-top:2px}",
      ".lv-rnote{font-size:12px;line-height:1.7;color:#6B5A3E;margin-top:8px;border-left:2px solid #D8CFBB;padding-left:8px}",
      ".lv-rfx{font-size:12px;color:var(--ink-2,#4A5666);margin-top:8px}",
      "@media(max-width:640px){.lv-cover{height:160px}.lv-body{padding:12px}.lv-ropts{grid-template-columns:1fr}.lv-relief{padding:9px 10px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function coverImg(id) {
    return '<img src="assets/scenes/' + esc(id) + '.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'">';
  }

  function stageHtml(ev, s, idx, ca) {
    var d = dateOfAbs(fin(ev.startAbs, 0) + fin(s.at, 0));
    var timeTxt = d.y + " 年 " + d.m + " 月 · 第 " + (idx + 1) + " 段";
    return '<div class="lv-stage">'
      + '<div class="lv-st"><span class="lv-kind">' + esc(s.tag || "现场") + '</span>' + esc(timeTxt) + '</div>'
      + '<div class="lv-sh">' + esc(s.head || "") + '</div>'
      + (s.text ? '<p class="lv-sp">' + esc(s.text) + '</p>' : "")
      + (s.quote ? '<div class="lv-quote"><b>' + esc(s.quote.who || "发言人") + (s.quote.role ? "（" + esc(s.quote.role) + "）" : "") + '</b>“' + esc(s.quote.say || "") + '”</div>' : "")
      + (s.ticker ? '<span class="lv-tick">最新消息 · ' + esc(s.ticker) + '</span>' : "")
      + (s.map ? '<div><span class="lv-map">' + esc(s.map) + '</span></div>' : "")
      + '</div>';
  }

  function reliefHtml(G, ev) {
    if (!ev || ev.kind !== "disaster") return "";
    var r = ev.relief;
    if (r) {
      var hh = r.household;
      var fxs = (r.fx || []).map(function (x) { return (FX_NAME[x.k] || x.k) + (x.d > 0 ? " +" : " ") + (Math.round(fin(x.d, 0) * 10) / 10); }).join(" · ");
      return '<div class="lv-relief done"><div class="lv-rh"><b>应急处置已落账</b><span class="lv-rdate">' + esc(r.date || "") + '</span></div>'
        + '<div class="lv-rlabel">' + esc(r.label || "") + (r.auto ? ' <span class="lv-rhint">· 收官自动结算</span>' : '') + '</div>'
        + '<div class="lv-rgrid">'
        + '<div><span>财政列支</span><b>' + esc(r.costTxt || "0 亿元") + '</b></div>'
        + '<div><span>受灾省 GDP</span><b>' + (r.gdpBefore != null ? esc(r.gdpBefore) + ' → ' + esc(r.gdpAfter) + ' 亿元' : '—') + '</b></div>'
        + (r.casualties ? '<div><span>伤亡</span><b>死亡 ' + r.casualties.dead + ' 人 · 受伤 ' + r.casualties.injured + ' 人' + (r.casualties.missing ? ' · 失联 ' + r.casualties.missing + ' 人' : '') + '</b></div>' : '')
        + (r.relief ? '<div><span>救灾物资</span><b>动用 ' + r.relief.used + ' 万件（到位 ' + Math.round(r.relief.fill * 100) + '%）' + (r.relief.short ? ' · 外购 ' + r.relief.short + ' 万件' : '') + ' · 储备余 ' + r.relief.stockAfter + ' 万件</b></div>' : '')
        + '<div><span>受灾户</span><b>' + (hh ? esc(hh.name) : '—') + '</b></div>'
        + '<div><span>家庭月收入</span><b>' + (hh ? hh.incomeBefore + ' → ' + hh.incomeAfter + ' 元' : '—') + '</b></div>'
        + '<div><span>生活满意度</span><b>' + (hh ? hh.satBefore + ' → ' + hh.satAfter : '—') + '</b></div>'
        + '</div>'
        + (hh && hh.note ? '<div class="lv-rnote">' + esc(hh.note) + '</div>' : '')
        + (fxs ? '<div class="lv-rfx">个人影响：' + esc(fxs) + '</div>' : '')
        + '</div>';
    }
    var row = provRows(G).filter(function (x) { return x.name === ev.place; })[0] || provRows(G)[0];
    var gdp = row ? fin(row.gdp, 0) : 0;
    var stock = row ? reliefStock(row) : 0;
    var opts = ["full", "standard", "lite"].map(function (k) {
      var o = DISASTER_RESP[k];
      var cost = Math.round(gdp * 10000 * (o.costPct || 0));
      var need = reliefNeed(ev, k), short = Math.max(0, Math.round((need - stock) * 10) / 10);
      var buy = short > 0 ? Math.round(short * RELIEF.buyCost) : 0;
      return '<button class="lv-ropt" onclick="HX.live.respond(\'' + esc(ev.id) + '\',\'' + k + '\')">'
        + '<b>' + esc(o.label) + '</b><span class="lv-ro-desc">' + esc(o.desc) + '</span>'
        + '<span class="lv-ro-cost">预计列支 ' + esc(wan(cost + buy)) + ' · 调拨物资 ' + need + ' 万件（储备 ' + stock + ' 万件' + (short ? '，缺口外购 ' + short + ' 万件' : '') + '） · 受灾户收入损失约 ' + Math.round((o.hhLoss || 0) * 100) + '%</span></button>';
    }).join("");
    return '<div class="lv-relief"><div class="lv-rh"><b>应急调度</b><span class="lv-rhint">灾情处置只可定一次，直接计入省账与受灾户</span></div>'
      + '<div class="lv-ropts">' + opts + '</div></div>';
  }

  function detailHtml(G, L, ev, ca) {
    var el = ca - fin(ev.startAbs, ca);
    var stages = ev.stages || [];
    var rev = revealedCount(ev, ca);
    var dots = stages.map(function (s, i) { return '<i class="' + (i < rev ? "on" : "") + '"></i>'; }).join("");
    var timeline = "";
    stages.forEach(function (s, i) {
      if (i < rev) {
        timeline += stageHtml(ev, s, i, ca);
      } else {
        var d = dateOfAbs(fin(ev.startAbs, 0) + fin(s.at, 0));
        timeline += '<div class="lv-stage locked"><div class="lv-st">后续阶段</div>'
          + '<div class="lv-locked">预计 ' + d.y + ' 年 ' + d.m + ' 月更新：现场报道、人物发言与最新消息将随游戏时间推进陆续发布。</div></div>';
      }
    });
    var res = "";
    if (ev.ended && ev.result) {
      res = '<div class="lv-res"><h3>' + esc(ev.result.head || "后续结果") + '</h3>'
        + (ev.result.text ? '<p>' + esc(ev.result.text) + '</p>' : "")
        + ((ev.result.facts && ev.result.facts.length) ? '<div class="lv-facts">' + ev.result.facts.map(function (f) {
          return '<div class="lv-fact"><span>' + esc(f.k) + '</span><b>' + esc(f.v) + '</b></div>';
        }).join("") + '</div>' : "")
        + '</div>';
    }
    var badge = ev.ended ? '<span class="lv-badge end">已收官 · ' + esc(dateTxt(fin(ev.endAbs, ev.startAbs + fin(ev.total, 0)))) + '</span>'
      : '<span class="lv-badge live"><i></i>直播中</span>';
    var bar = '<div class="lv-bar">' + badge
      + '<span class="lv-dots">' + dots + '</span>'
      + '<span>已更新 ' + rev + ' / ' + stages.length + ' 段 · 时间跨度约 ' + (fin(ev.total, 0) + 1) + ' 个月</span>'
      + '<span>· 首发 ' + esc(dateTxt(ev.startAbs)) + '</span></div>';
    var sub = (ev.sub || "") + " · 首发媒体：" + outletName(ev.outlet);
    return '<div class="lv-detail" id="lv-detail">'
      + '<div class="lv-cover">' + coverImg(ev.img)
      + '<div class="lv-cover-t"><span class="lv-kind">' + esc(ev.kindName) + '</span>' + (ev.ended ? "" : '<span class="lv-badge live"><i></i>直播中</span>')
      + '<h2>' + esc(ev.title) + '</h2><span>' + esc(sub) + '</span></div></div>'
      + '<div class="lv-body">' + bar + '<div class="lv-tl">' + timeline + '</div>' + reliefHtml(G, ev) + res + '</div></div>';
  }

  function outletName(id) {
    try {
      var o = (root.HX && root.HX.news && root.HX.news._outlets) ? root.HX.news._outlets() : null;
      if (o && o[id]) return o[id].name;
    } catch (e) { }
    return "中枢通讯";
  }

  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var L = ensure(G); if (!L) return "";
    sync(G);
    var ca = curAbs(G);
    var evs = (L.ev || []).slice().sort(function (a, b) { return b.id > a.id ? 1 : (b.id < a.id ? -1 : 0); });
    var live = evs.filter(function (e) { return !e.ended; });
    var selId = L.sel;
    var sel = evs.filter(function (e) { return e.id === selId; })[0] || evs[0] || null;
    if (sel && L.sel !== sel.id) L.sel = sel.id;
    var cards = evs.slice(0, 12).map(function (ev) {
      var rev = revealedCount(ev, ca);
      var badge = ev.ended ? '<span class="lv-badge end">已收官</span>' : '<span class="lv-badge live"><i></i>直播中</span>';
      return '<div class="lv-card' + (sel && sel.id === ev.id ? " on" : "") + '" onclick="HX.live.select(\'' + esc(ev.id) + '\')">'
        + '<div class="lv-thumb">' + coverImg(ev.img) + '</div>'
        + '<div class="lv-cb"><span class="lv-kind">' + esc(ev.kindName) + '</span>' + badge
        + '<div class="lv-ct">' + esc(ev.title) + '</div>'
        + '<div class="lv-cs">' + esc(dateTxt(ev.startAbs)) + ' · ' + esc(ev.place || "") + ' · 已更新 ' + rev + '/' + (ev.stages || []).length + ' 段</div></div></div>';
    }).join("");
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("现场直播", "重大事件 · 实时时间线 · 直播中 " + live.length + " 场 · 累计 " + evs.length + " 场", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var body;
    if (!evs.length) {
      body = '<div class="lv-detail"><div class="lv-body"><div class="lv-locked">还没有直播事件。推进一年（或办理一次国事访问、签约、宣战等涉外事务），这里会出现由真实世界状态生成的现场直播时间线：现场报道、人物发言、最新消息、地图变化与后续结果，并随游戏月份逐步更新。</div></div></div>';
    } else {
      body = '<div class="lv-cards">' + cards + '</div>' + (sel ? detailHtml(G, L, sel, ca) : "");
    }
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body"><div class="lv-wrap">' + body
      + '<div class="stat-help" style="margin-top:10px">直播事件由真实世界状态生成（竣工项目、涉外行动、战争、企业投资、地区数据与年度报告），并非预写脚本；时间每推进一个月，时间线自动露出新的现场报道、人物发言与最新消息；全部阶段结束后自动收官，写出后续结果并向新闻中心投一篇追踪报道。</div>'
      + '</div></div></div></div>';
  }

  function select(id) {
    var G = root.G; if (!G) return;
    var L = ensure(G);
    if (!L.ev.some(function (x) { return x.id === id; })) return;
    L.sel = id;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
    try {
      var sc = root.document ? root.document.querySelector(".screen") : null;
      var el = root.document ? root.document.getElementById("lv-detail") : null;
      if (el && sc) {
        var head = sc.querySelector(".screen-top");
        var off = (head ? head.getBoundingClientRect().height : 0) + 8;
        sc.scrollTop = Math.max(0, el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - off);
      } else if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
    } catch (e) { }
  }
  function back() {
    var G = root.G; if (!G) return;
    if (typeof root.closeScreen === "function") { root.closeScreen(); return; }
    G.screen = null; if (typeof root.render === "function") root.render();
  }

  HX.live = {
    ensure: ensure, start: start, sync: sync, tick: tick, monthTick: monthTick, fromIntl: fromIntl, fromWorld: fromWorld, fromPolicy: fromPolicy, fromProject: fromProject,
    screenHtml: screenHtml, select: select, back: back, respond: disasterRespond, respondSilent: function (id, key) { return disasterRespond(id, key, true); },
    reliefCap: reliefCap, reliefStock: reliefStock, reliefNeed: reliefNeed, casualtiesOf: casualtiesOf,
    KINDS: KINDS, _gen: GENS, _curAbs: curAbs, _revealed: revealedCount, _relief: DISASTER_RESP
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
