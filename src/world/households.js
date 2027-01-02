/* ============================================================
   HX.hh —— 居民家庭样本与人口迁移（V13 第九部分）
   ------------------------------------------------------------
   每个省生成 6 户可查看的普通家庭样本（按阶层分层：工薪 2 户、个体 1 户、
   事业 1 户、退休 1 户、灵活就业 1 户；成员/职业/收入/住房/教育与医疗负担/
   满意度），按年随本省经济与企业产出变化；年度计算人口吸引力并迁移。
   状态落在 G.hh：{v, lastYear, sel, prov:{name:{samples[],hist[]}}, lastMig[], hist[]}
   v=2 起每省 6 户；旧档 v=1 只抽了 3 户，读入时按同一注种子补齐到 6 户。
   挂载：window.HX.hh
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function dispYear(y) {
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    return y;
  }
  function rng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  var SUR = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜".split("");
  var GN = ["建国", "秀兰", "志强", "桂英", "海涛", "晓梅", "国强", "玉兰", "建军", "红梅", "文斌", "小燕", "德明", "秀英", "立新", "春梅"];
  var JOBS = [{ n: "工厂工人", pay: 0.92, tier: "工薪" }, { n: "超市店员", pay: 0.78, tier: "工薪" }, { n: "个体摊主", pay: 1.18, tier: "个体" }, { n: "出租车司机", pay: 1.02, tier: "工薪" }, { n: "小学教师", pay: 1.08, tier: "事业" }, { n: "社区卫生站护士", pay: 1.0, tier: "事业" }, { n: "快递员", pay: 0.85, tier: "工薪" }, { n: "建筑工人", pay: 0.95, tier: "工薪" }, { n: "办公室文员", pay: 1.0, tier: "工薪" }, { n: "农技员", pay: 0.88, tier: "事业" }, { n: "退休职工", pay: 0.62, tier: "退休" }, { n: "家政工", pay: 0.72, tier: "工薪" }, { n: "餐馆厨师", pay: 0.94, tier: "个体" }, { n: "公交司机", pay: 0.96, tier: "工薪" }, { n: "打零工", pay: 0.66, tier: "灵活" }, { n: "摆地摊", pay: 0.76, tier: "灵活" }, { n: "跑腿代办", pay: 0.70, tier: "灵活" }];
  var HOUSING = ["老旧小区两居", "自建平房", "商品房小三居", "单位宿舍", "租住城中村", "安置房"];
  /* 分层抽样：每省 6 户各占一个阶层槽位，免得六户全抽成同一类人。
     槽位顺序固定，户号 i 与种子 |i 一一对应：旧档补户、跨年重算都不会换人。 */
  var TIER_SLOTS = ["工薪", "个体", "事业", "退休", "灵活", "工薪"];
  var TIER_ZONE = { "工薪": "居", "个体": "商", "事业": "公", "退休": "居", "灵活": "工" };
  var ZONE_LABEL = { "居": "居住区", "商": "商业区", "工": "工业区", "公": "公共服务区", "农": "农田与近郊", "水": "水域与绿地" };
  /* 分区需求对接（31.4-9，0.93.22）：家庭按阶层住进所在省的某个用地片区，片区满意度按两成并入家庭满意度 */
  function znOfProv(name) {
    var zn = root.HX && root.HX.zoneNeed;
    try { if (zn && zn.computeForProvName) return zn.computeForProvName(name); } catch (eZ) { }
    return null;
  }
  function znFill(h, zn) {
    var zInfo = null;
    if (zn && zn.zones) zn.zones.forEach(function (zz) { if (!zInfo && zz.z === h.zone) zInfo = zz; });
    if (zInfo && zInfo.n > 0) {
      h.zoneSat = Math.round(zInfo.sat * 10) / 10; h.zoneGap = zInfo.gapName; h.zoneGapVal = Math.round(zInfo.gapVal);
      return true;
    }
    h.zoneSat = null; h.zoneGap = ""; h.zoneGapVal = null;
    return false;
  }

  var HH_N = TIER_SLOTS.length;
  var JOBS_BY_TIER = {};
  JOBS.forEach(function (j) { (JOBS_BY_TIER[j.tier] = JOBS_BY_TIER[j.tier] || []).push(j); });
  function jobForTier(tier, r) {
    var pool = JOBS_BY_TIER[tier] || JOBS;
    return pool[Math.floor(r() * pool.length) % pool.length];
  }

  function rows(G) {
    try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); }
    catch (e) { return []; }
  }
  function ensure(G) {
    if (!G) return null;
    if (!G.hh || typeof G.hh !== "object") G.hh = { v: 2, lastYear: 0, sel: null, prov: {}, lastMig: [], hist: [] };
    var H = G.hh;
    if (typeof H.v !== "number") H.v = 1;
    if (!H.prov) H.prov = {};
    if (!H.lastMig) H.lastMig = [];
    if (!Array.isArray(H.hist)) H.hist = [];
    rows(G).forEach(function (r) {
      var pack = H.prov[r.name];
      if (!pack) pack = H.prov[r.name] = { samples: makeSamples(G, r), hist: [] };
      if (!Array.isArray(pack.samples)) pack.samples = [];
      /* 旧档每省只有 3 户：原有 0–2 号原样留着，按同一注种子把 3–5 号补齐 */
      if (pack.samples.length < HH_N) {
        for (var i = pack.samples.length; i < HH_N; i++) pack.samples.push(makeSampleAt(G, r, i));
      }
      /* 分区评分只在有家庭还没打过分时才算一次，平时不重复算 */
      var needZn = false;
      pack.samples.forEach(function (h) { if (!h) return; if (!h.zone) h.zone = TIER_ZONE[h.tier] || "居"; if (h.zoneSat === undefined) needZn = true; });
      if (needZn) { var zn0 = znOfProv(r.name); pack.samples.forEach(function (h) { if (h && h.zoneSat === undefined) znFill(h, zn0); }); }
      if (!Array.isArray(pack.hist)) pack.hist = [];
      recordHist(G, pack);
    });
    if (H.v < 2) H.v = 2;
    if (!H.sel) H.sel = (root.WORLD && root.WORLD.province) || (rows(G)[0] && rows(G)[0].name) || null;
    return H;
  }
  function recordHist(G, pack) {
    if (!pack || !pack.samples || !pack.samples.length) return;
    var n = pack.samples.length, inc = 0, sat = 0;
    pack.samples.forEach(function (h) { inc += fin(h.income, 0); sat += fin(h.sat, 0); });
    var item = { y: fin(G.year, 0), inc: Math.round(inc / n), sat: Math.round(sat / n) };
    if (!Array.isArray(pack.hist)) pack.hist = [];
    var last = pack.hist[pack.hist.length - 1];
    if (last && last.y === item.y) pack.hist[pack.hist.length - 1] = item;
    else pack.hist.push(item);
    if (pack.hist.length > 24) pack.hist.splice(0, pack.hist.length - 24);
  }
  function makeSampleAt(G, row, i) {
    var econ = fin(row.dims && row.dims.economy, 50), live = fin(row.dims && row.dims.livelihood, 50);
    var r = rng(fin(G.seed, 0) + "|hh|" + row.name + "|" + i);
    var sur = SUR[Math.floor(r() * SUR.length)];
    var age = 32 + Math.floor(r() * 22);
    var j0 = jobForTier(TIER_SLOTS[i % TIER_SLOTS.length], r);
    var income = Math.round((2600 + econ * 32) * j0.pay * (0.82 + r() * 0.36) + 400);
    var members = [{ role: "户主", name: sur + GN[Math.floor(r() * GN.length)], age: age, job: j0.n, tier: j0.tier }];
    if (r() < 0.85) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)].n });
    if (r() < 0.75) members.push({ role: "子女", name: sur + GN[Math.floor(r() * GN.length)], age: 6 + Math.floor(r() * 14), job: "在读" });
    if (r() < 0.45) members.push({ role: "老人", name: sur + GN[Math.floor(r() * GN.length)], age: 60 + Math.floor(r() * 18), job: "退休/务农" });
    if (members.length < 2) members.push({ role: "配偶", name: SUR[Math.floor(r() * SUR.length)] + GN[Math.floor(r() * GN.length)], age: age - 2 + Math.floor(r() * 5), job: JOBS[Math.floor(r() * JOBS.length)].n });
    var edu = members.some(function (m) { return m.role === "子女" && m.age >= 6 && m.age <= 22; }) ? Math.round(500 + r() * 1600) : 0;
    var med = Math.round(r() * 700 + (members.length >= 4 ? 300 : 0));
    var h = { id: "hh:" + row.name + ":" + i, prov: row.name, job: j0.n, tier: j0.tier, zone: TIER_ZONE[j0.tier] || "居", name: sur + "家", members: members, income: income, housing: HOUSING[Math.floor(r() * HOUSING.length)], area: 45 + Math.floor(r() * 75), eduBurden: edu, medBurden: med, consumption: Math.round(income * (0.55 + r() * 0.2)), note: "" };
    h.sat = satisfaction(h, live);
    return h;
  }
  function makeSamples(G, row) {
    var out = [];
    for (var i = 0; i < HH_N; i++) out.push(makeSampleAt(G, row, i));
    return out;
  }
  function satisfaction(h, live) {
    var disp = h.income - h.eduBurden - h.medBurden - Math.round(h.consumption * 0.35);
    var s = 42 + (disp / Math.max(1, h.income)) * 30 + (live - 50) * 0.4;
    return Math.round(clamp(s, 5, 98));
  }
  function yearTick(G, reports) {
    var H = ensure(G); if (!H) return;
    var year = fin(G.year, 0);
    if (H.lastYear === year) return;
    H.lastYear = year;
    var rs = rows(G); if (!rs.length) return;
    var r = rng(fin(G.seed, 0) + "|hhY|" + year);
    var avgScore = 0, scores = [];
    rs.forEach(function (row) {
      var d = row.dims || {};
      var g = fin(row.ledger && row.ledger.outputGrowth, 0);
      var score = fin(d.economy, 50) * 0.38 + fin(d.livelihood, 50) * 0.32 + fin(d.safety, 50) * 0.12 + fin(d.environment, 50) * 0.10 + clamp(g * 100, -10, 10) * 0.8;
      var zn = znOfProv(row.name);
      if (zn) score += (zn.totalSat - 60) * 0.12;
      scores.push({ name: row.name, score: score, pop: fin(row.pop, 0), row: row });
      avgScore += score;
      var pack = H.prov[row.name] || (H.prov[row.name] = { samples: makeSamples(G, row) });
      pack.samples.forEach(function (h) {
        var growth = clamp(g, -0.08, 0.08) + (fin(d.livelihood, 50) - 50) * 0.0008 + (r() - 0.5) * 0.02;
        h.income = Math.max(1200, Math.round(h.income * (1 + growth)));
        h.consumption = Math.round(h.income * 0.6);
        h.eduBurden = Math.round(h.eduBurden * (1 + 0.02 * r()));
        h.medBurden = Math.round(h.medBurden * (1 + 0.03 * r()));
        var baseSat = satisfaction(h, fin(d.livelihood, 50));
        h.baseSat = baseSat;
        if (!h.zone) h.zone = TIER_ZONE[h.tier] || "居";
        h.sat = znFill(h, zn) ? Math.round(clamp(baseSat * 0.8 + h.zoneSat * 0.2, 5, 98)) : baseSat;
        h.note = h.sat >= 70 ? "日子还算过得去，最大的盼头是孩子。" : (h.sat >= 50 ? "紧巴巴地过，怕的是家里有人生病。" : "账算到月底总是差一截，正琢磨着换个地方。");
        if (h.zoneSat !== null && h.zoneSat !== undefined && h.zoneSat < 48) h.note = "住在" + (ZONE_LABEL[h.zone] || h.zone) + "，" + h.zoneGap + "跟不上（" + h.zoneGapVal + " 分），日子不顺，正琢磨换个片区。";
      });
      recordHist(G, pack);
    });
    avgScore /= scores.length;
    /* 人口迁移：吸引力高于均值者净流入，低于均值者净流出 */
    scores.forEach(function (s) {
      var dev = s.score - avgScore;
      var rate = clamp(dev * 0.0012 + (r() - 0.5) * 0.002, -0.012, 0.012);
      var delta = s.pop * rate;
      s.row.pop = Math.max(50, Math.round((fin(s.row.pop, 0) + delta) * 10) / 10);
      s.delta = Math.round(delta * 10) / 10;
    });
    scores.sort(function (a, b) { return b.delta - a.delta; });
    var gain = scores.filter(function (x) { return x.delta > 0; }).slice(0, 3);
    var lose = scores.filter(function (x) { return x.delta < 0; }).slice(-3).reverse();
    H.lastMig = { year: year, gain: gain.map(function (x) { return { name: x.name, n: x.delta }; }), lose: lose.map(function (x) { return { name: x.name, n: x.delta }; }) };
    H.hist.push({ y: year, gain: H.lastMig.gain, lose: H.lastMig.lose });
    if (H.hist.length > 20) H.hist.splice(0, H.hist.length - 20);
    if (reports && reports.push) {
      var t = "人口流动：";
      t += gain.length ? ("净流入居前 " + gain.map(function (x) { return x.name + "（+" + x.delta + " 万）"; }).join("、")) : "无明显净流入地区";
      t += "；" + (lose.length ? ("净流出居前 " + lose.map(function (x) { return x.name + "（" + x.delta + " 万）"; }).join("、")) : "无明显净流出地区") + "。";
      reports.push(t);
    }
  }

  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-hh-css")) return;
    var st = document.createElement("style");
    st.id = "hx-hh-css";
    st.textContent = [
      ".hh-wrap{max-width:1060px;margin:0 auto}",
      ".hh-picks{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}",
      ".hh-pick{all:unset;cursor:pointer;padding:4px 10px;border-radius:16px;font-size:12.5px;border:1px solid var(--line,#D8CFBB);background:#fff;color:var(--ink-2,#4A5666)}",
      ".hh-pick.on{background:var(--seal,#8C3A2B);color:#fff;border-color:var(--seal,#8C3A2B)}",
      ".hh-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}",
      ".hh-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:12px 13px}",
      ".hh-card h3{margin:0 0 4px;font-size:15px;color:var(--ink,#27384B)}",
      ".hh-kv{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-top:8px;font-size:12px}",
      ".hh-kv span{display:block;color:var(--ink-3,#7A7466);font-size:11px}",
      ".hh-kv b{font-size:13px;color:var(--ink,#27384B)}",
      ".hh-mem{font-size:12px;line-height:1.8;color:var(--ink-2,#4A5666);margin-top:6px}",
      ".hh-note{font-size:12px;line-height:1.7;color:#6B5A3E;margin-top:8px;border-left:2px solid #D8CFBB;padding-left:8px}",
      ".hh-bar{height:6px;border-radius:3px;background:#EDE7D8;overflow:hidden;margin-top:6px}",
      ".hh-bar i{display:block;height:100%}",
      ".hh-trend{margin:0 0 14px}",
      ".hh-trend-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}",
      ".hh-trend-h b{font-size:14px;color:var(--ink,#27384B)}",
      ".hh-trend-h span{font-size:11.5px;color:var(--ink-3,#5F676E)}",
      ".hh-charts{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
      ".hh-chart{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:10px 12px 8px}",
      ".hh-chart-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px}",
      ".hh-chart-top span{font-size:11.5px;color:var(--ink-3,#5F676E)}",
      ".hh-chart-val{font-size:17px;font-weight:700;color:var(--ink,#27384B);letter-spacing:-.2px}",
      ".hh-chart-val em{font-style:normal;font-size:11px;font-weight:400;color:var(--ink-3,#5F676E);margin-left:2px}",
      ".hh-chart-delta{font-size:11px;color:var(--ink-3,#5F676E);white-space:nowrap}",
      ".hh-chart-delta.up{color:#2F6B52}",
      ".hh-chart-delta.down{color:#B03A2E}",
      ".hh-chart svg{display:block;width:100%;height:auto;margin-top:6px}",
      ".hhc-panel{margin:4px 0 16px}",
      ".hhc-ev{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:11px 12px;margin-bottom:10px}",
      ".hhc-ev-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:14px;color:var(--ink,#27384B)}",
      ".hhc-sub{font-size:11.5px;color:var(--ink-3,#6B655A);line-height:1.6;margin-top:3px}",
      ".hhc-relief{font-size:11.5px;color:#8C3A2B;background:#FAF2EE;border-radius:6px;padding:4px 8px;margin-top:6px;display:inline-block}",
      ".hhc-rows{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}",
      ".hhc-row{border:1px solid #EDE7D8;border-radius:8px;padding:7px 8px;min-width:0;background:#FCFBF8}",
      ".hhc-row-t{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:12px}",
      ".hhc-row-t span{color:var(--ink-3,#7A7466);font-size:11px}",
      ".hhc-row-d{font-size:11.5px;color:var(--ink-2,#4A5666);margin-top:4px}",
      ".hhc-row-l{font-size:11px;color:#6B5A3E;line-height:1.55;margin-top:4px}",
      ".hhc-pill{font-style:normal;font-size:10.5px;padding:1px 6px;border-radius:9px}",
      ".hhc-pill.warn{background:#F7E8D5;color:#8A5A17}",
      ".hhc-pill.bad{background:#F7DED9;color:#A02C20}",
      ".hhc-pill.ok{background:#E2EFE8;color:#2F6B52}",
      ".hhc-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}",
      ".hhc-acts .hhc-aid{flex:0 1 auto;margin:0}",
      ".hhc-acts .hhc-aid.alt{background:#fff;color:var(--seal,#8C3A2B);border:1px solid var(--seal,#8C3A2B)}",
      ".hhc-why{font-size:11px;color:#8A5A17;margin-top:6px}",
      ".hhc-note{font-size:11.5px;line-height:1.6;color:#6B5A3E;margin-top:8px;border-left:3px solid #D8CFBB;padding-left:8px}",
      "@media(max-width:720px){.hh-cards{grid-template-columns:1fr}.hh-charts{grid-template-columns:1fr}.hhc-rows{grid-template-columns:1fr}.hhc-acts .hhc-aid{width:100%;white-space:normal}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }
  /* ============================================================
     HX.hhChain —— 大事件到户直连与家庭遭遇链（31.9-1 / 盘点25，0.93.24「落家」）
     ------------------------------------------------------------
     大事件不再只改省账本上的一个数或随机砸一户：灾害、外部危机、产业项目
     按住房/片区/职业暴露落到 2~3 户样本，逐月走「冲击→硬撑→分岔（转岗/滑落/外迁）」。
     · 救灾联动：灾害链每月读 G.live 的 ev.relief.fill（物资到位率），安置好恢复快；
       若救灾接口已单独击中某户（ev.relief.household.id），该户必在跟踪名单内。
     · 干预闭环：本省可做就业帮扶/临时救助，外省可做对口救助（成本上浮）；走本级
       queueSpend 与年收入 35% 上限；已滑落的户可被二次帮扶拉回再就业（给岗与只给钱路径不同）。
     · 结案回写：全部户落定或满 12 个月时，按回稳/滑落/外迁比例一次性回写省 dims
       （livelihood / petition 信访压力 / sentiment 负面口碑），本省另回写 G.local
       （经 0.93.11 年末回写省账）并记编年史；本省人口随外迁变化。
     不改动 hh.yearTick 与初始抽样公式；收入调整用相对倍率差、满意度用目标值，避免吞掉外部变动。
     ============================================================ */
  var HH_CHAIN = (function () {
    var ST_NAME = { c0: "冲击当月", c1: "硬撑耗蓄", r: "转岗恢复", s: "返贫滑落", m: "举家外迁", g0: "带动初显", g1: "用工扩张", done: "已落定" };
    var OUT_NAME = { rework: "自行回稳", aided: "帮扶脱困", slip: "滑落返贫", moved: "外迁谋生", boom: "向好增收" };
    function absM(G) { return fin(G.year, 0) * 12 + fin(G.month, 1); }
    function r2(v) { return Math.round(v * 100) / 100; }
    function hashJit(str) {
      var s = String(str), h = 0;
      for (var i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
      return ((Math.abs(h) % 1601) / 100) - 8;
    }
    function ensure(G) {
      G = G || root.G;
      if (!G) return null;
      if (!G.hhChain || typeof G.hhChain !== "object") G.hhChain = { seq: 0, lastYm: 0, events: [], seen: {} };
      var S = G.hhChain;
      if (typeof S.seq !== "number") S.seq = 0;
      if (typeof S.lastYm !== "number") S.lastYm = 0;
      if (!Array.isArray(S.events)) S.events = [];
      if (!S.seen || typeof S.seen !== "object") S.seen = {};
      return S;
    }
    function playerProvName(G) {
      G = G || root.G;
      if (!G) return "";
      var pn = (G.place2 && G.place2.prov) || (root.WORLD && root.WORLD.province) || "";
      return pn || "";
    }
    function tierOf(G) {
      try { return (root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || ""; } catch (e) { return ""; }
    }
    function provRowsAll(G) {
      try { return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; }); } catch (e) { return []; }
    }
    function provRowOf(G, str) {
      var rs = provRowsAll(G), s = String(str || "");
      if (!s) return rs[0] || null;
      var i, short = function (x) { return String(x || "").replace(/(壮族自治区|回族自治区|维吾尔自治区|自治区|省|市)$/g, ""); };
      for (i = 0; i < rs.length; i++) if (rs[i].name === s) return rs[i];
      for (i = 0; i < rs.length; i++) { var ns = short(rs[i].name); if (ns && (ns === s || ns === short(s) || (ns.length >= 2 && s.indexOf(ns) >= 0))) return rs[i]; }
      try {
        if (typeof root.MAP_REGIONS !== "undefined" && typeof root.regionName === "function") {
          for (var m = 0; m < root.MAP_REGIONS.length; m++) {
            var mp = root.MAP_REGIONS[m];
            if (mp.n && s.indexOf(mp.n) >= 0) { var rn = root.regionName(mp.k); for (i = 0; i < rs.length; i++) if (rs[i].name === rn) return rs[i]; }
            if (typeof root.citiesOfProvince === "function") {
              var cs = root.citiesOfProvince(mp.k) || [];
              for (var c = 0; c < cs.length; c++) if (cs[c] && cs[c].n && cs[c].n.length >= 2 && s.indexOf(cs[c].n) >= 0) { var rn2 = root.regionName(mp.k); for (i = 0; i < rs.length; i++) if (rs[i].name === rn2) return rs[i]; }
            }
          }
        }
      } catch (eC) { }
      return null;
    }
    function selfRow(G) {
      var t = tierOf(G) || "county", b = G.juris && G.juris[t], row = null, p = G.juris && G.juris.prov && G.juris.prov.list;
      if (b && b.list) b.list.forEach(function (e) { if (!row && e && e.self) row = e; });
      if (!row && p) p.forEach(function (e) { if (!row && e && e.self && !e.isNation) row = e; });
      if (!row && p) p.forEach(function (e) { if (!row && e && e.isNation) row = e; });
      return row;
    }
    function fiscalWhy(G, cost) {
      var row = selfRow(G), led = row && row.ledger;
      if (led && led.revenue > 0) {
        var room = Math.floor(led.revenue * 0.35 - (led.queueSpend || 0));
        if (cost > room) return "本级当年追加支出额度不足（控制在年收入 35% 以内，还差 " + (cost - Math.max(0, room)) + " 万）";
      }
      return "";
    }
    function spendLocal(G, cost) {
      var row = selfRow(G), b0 = 0;
      if (row) { if (!row.ledger) row.ledger = {}; b0 = row.ledger.queueSpend || 0; }
      try { if (root.HX && root.HX.economy && root.HX.economy.addBudgetSpend) root.HX.economy.addBudgetSpend(G.juris, tierOf(G) || "county", cost); } catch (e) { }
      if (row) {
        if (typeof row.ledger.queueSpend !== "number" || row.ledger.queueSpend < b0 + cost) row.ledger.queueSpend = b0 + cost;
      }
      return b0 + cost;
    }
    function pushLogS(G, txt, tone) {
      try { if (typeof root.pushLog === "function") root.pushLog(txt, tone || "info"); } catch (e) { }
    }
    function annalsS(G, txt) {
      try { if (typeof root.hxAnnalsLine === "function") root.hxAnnalsLine("pol", txt); } catch (e) { }
    }
    function logPush(c, G, txt) {
      if (!Array.isArray(c.log)) c.log = [];
      c.log.push({ y: fin(G.year, 0), m: fin(G.month, 1), txt: txt });
      if (c.log.length > 8) c.log.splice(0, c.log.length - 8);
    }
    function tierShockMul(tier, sev, fillQ) {
      var m = 0.62;
      if (tier === "退休") m = 0.89 - sev * 0.04;
      else if (tier === "事业") m = 0.84 - sev * 0.08;
      else if (tier === "工薪") m = 0.64 - sev * 0.14;
      else if (tier === "个体") m = 0.55 - sev * 0.14;
      else if (tier === "灵活") m = 0.47 - sev * 0.12;
      if (fillQ !== null && fillQ !== undefined && fillQ > 0.8) m += Math.min(0.08, (fillQ - 0.8) * 0.35);
      return clamp(m, 0.30, 0.95);
    }
    function expo(h, kind) {
      var s = 0;
      if (kind === "crisis") {
        if (h.tier === "工薪") s += (h.job === "工厂工人" ? 40 : 26);
        if (h.tier === "个体") s += 32;
        if (h.tier === "灵活") s += 34;
        if (h.tier === "事业" || h.tier === "退休") s += 4;
        if (h.zone === "工" || h.zone === "商") s += 10;
      } else {
        if (/自建平房|城中村|老旧/.test(h.housing || "")) s += 24;
        if (h.zone === "农" || h.zone === "工") s += 14;
        if (h.tier === "灵活") s += 22;
        else if (h.tier === "个体" || h.tier === "工薪") s += 16;
        else if (h.tier === "退休") s += 6;
      }
      s += rng("hcExpo|" + (h.id || ""))() * 10;
      return s;
    }
    function goodExpo(h) {
      var s = 0;
      if (h.tier === "工薪" || h.tier === "灵活") s += 30;
      else if (h.tier === "个体") s += 34;
      else s += 5;
      if (h.zone === "商" || h.zone === "工" || h.zone === "居") s += 8;
      return s + rng("hcGood|" + (h.id || ""))() * 10;
    }
    function mkChain(G, evItem, h) {
      var dir = evItem.dir;
      var c = {
        id: evItem.id, dir: dir, kind: evItem.kind, title: evItem.title, provName: evItem.provName,
        stage: 0, stageName: dir === "good" ? ST_NAME.g0 : ST_NAME.c0, branch: "", step: 0, mo: 0,
        dur: dir === "good" ? 1 : 2, mul: 1, satOff: 0, debt: 0,
        aidJob: false, aidCash: 0, aidCashLeft: 0, aidN: 0, aidCashPaid: 0,
        baseInc: Math.round(fin(h.income, 4000)), sat0: Math.round(fin(h.sat, 50)),
        jit: Math.round(hashJit(evItem.eid + "|" + h.id) * 10) / 10,
        st: "act", out: "", movedOut: false, recScore: null, changeJobTo: "", log: []
      };
      logPush(c, G, dir === "good" ? "「" + evItem.title + "」带动周边用工与生意，家里开始尝到甜头。" : "遭遇「" + evItem.title + "」，家里收入开始受影响。");
      return c;
    }
    function trigger(G, o) {
      G = G || root.G; if (!G || !o) return { ok: false, err: "缺少事件参数" };
      var S = ensure(G), eid = o.eid ? String(o.eid) : ("ext:" + (S.seq + 1)), skey = "ev:" + eid;
      if (S.seen[skey]) return { ok: false, err: "该事件已落过家庭" };
      var row = provRowOf(G, o.prov || (o.place || "")), provName = row ? row.name : (o.prov || "");
      var H = root.HX && root.HX.hh ? root.HX.hh.ensure(G) : null;
      if (!H || !H.prov || !provName || !H.prov[provName]) return { ok: false, err: "找不到该省家庭样本" };
      var pack = H.prov[provName];
      var kind = o.kind || "disaster", dir = (kind === "project" || o.good) ? "good" : "bad";
      var n = fin(o.n, dir === "good" ? 2 : 3);
      var pool = pack.samples.filter(function (h) { return h && !(h.chain && h.chain.st === "act"); });
      pool.sort(function (a, b) { return dir === "good" ? goodExpo(b) - goodExpo(a) : expo(b, kind) - expo(a, kind); });
      var chosen = pool.slice(0, n);
      var mustId = o.mustHid || (o.reliefHouseholdId || "");
      if (mustId) {
        var mh = pack.samples.filter(function (h) { return h && h.id === mustId && !(h.chain && h.chain.st === "act"); })[0];
        if (mh && chosen.indexOf(mh) < 0) { if (chosen.length >= n) chosen[chosen.length - 1] = mh; else chosen.push(mh); }
      }
      chosen = chosen.filter(function (h) { return h && !(h.chain && h.chain.st === "act"); });
      if (!chosen.length) return { ok: false, err: "该省受影响家庭均已在处置链中" };
      var kindNames = { disaster: "自然灾害", crisis: "外部冲击", project: "产业项目", policy: "政策调整", shock: "经济波动" };
      var evItem = {
        id: "hc" + (++S.seq), eid: eid, liveId: o.liveId || (String(eid).indexOf("lv") === 0 ? String(eid) : null),
        kind: kind, kindName: o.kindName || kindNames[kind] || "大事件", title: o.title || (kindNames[kind] || "大事件"),
        provName: provName, dir: dir, sev: r2(clamp(fin(o.sev, 0.55), 0.05, 1)),
        fillInit: (o.fill === undefined ? null : o.fill), fillNow: (o.fill === undefined ? null : o.fill),
        y: fin(G.year, 0), m: fin(G.month, 1), ym: absM(G), age: 0, done: false,
        aids: { job: 0, cash: 0 }, targets: chosen.map(function (h) { return h.id; }),
        stats: null, feedback: null, annalsDone: false
      };
      chosen.forEach(function (h) { h.chain = mkChain(G, evItem, h); });
      S.events.push(evItem);
      S.seen[skey] = 1;
      if (S.events.length > 18) {
        var di = S.events.findIndex(function (x) { return x.done; });
        S.events.splice(di >= 0 ? di : 0, 1);
      }
      return { ok: true, item: evItem, ids: evItem.targets.slice() };
    }
    function liveEvOf(G, evItem) {
      var arr = (G.live && G.live.ev) || [], id = evItem.liveId || evItem.eid;
      for (var i = 0; i < arr.length; i++) if (arr[i] && (arr[i].id === id || "live:" + arr[i].id === evItem.eid)) return arr[i];
      return null;
    }
    function fillQualityOf(G, evItem) {
      var q = evItem.fillInit !== null && evItem.fillInit !== undefined ? evItem.fillInit : 0.45;
      if (evItem.kind === "disaster") {
        var le = liveEvOf(G, evItem);
        if (le && le.relief && le.relief.fill !== undefined && le.relief.fill !== null) q = fin(le.relief.fill, 0.45);
        else if (evItem.fillInit !== null && evItem.fillInit !== undefined) q = evItem.fillInit;
      }
      evItem.fillNow = q === null ? null : r2(q);
      return q;
    }
    function finishChain(G, h, c, out) {
      c.st = "done"; c.out = out; c.step = 0;
      c.outName = OUT_NAME[out] || out;
      c.stageName = (out === "slip" ? ST_NAME.s : (out === "moved" ? ST_NAME.m : ST_NAME.done));
      if (out === "rework" || out === "aided") {
        c.changeJobTo = "";
        if (c.kind === "crisis" && h.tier !== "退休") {
          var pool = (JOBS_BY_TIER[h.tier] || []).filter(function (j) { return j.n !== h.job; });
          if (pool.length) {
            var nj = pool[Math.floor(rng("hcJob|" + c.id + "|" + h.id)() * pool.length) % pool.length];
            h.job = nj.n; h.tier = nj.tier; if (h.members && h.members[0]) { h.members[0].job = nj.n; h.members[0].tier = nj.tier; }
            c.changeJobTo = nj.n;
          }
        }
        h.vulnerable = false;
        logPush(c, G, (out === "aided" ? "在就业帮扶下重新上岗" : "靠自己转了岗、重新有了进项") + "，月收回到 " + Math.round(h.income) + " 元。" + (c.changeJobTo ? "新职业：" + c.changeJobTo + "。" : ""));
      } else if (out === "slip") {
        h.vulnerable = true;
        logPush(c, G, "半年下来没能缓过来，家庭落入长期困难（可被临时救助或就业帮扶再次拉起）。");
      } else if (out === "moved") {
        logPush(c, G, "本地实在待不住，收拾东西去外地谋生，样本继续跟踪其异地收支。");
      } else if (out === "boom") {
        logPush(c, G, "产业带动落了地，家里月收较事发前上了一个台阶。");
      }
    }
    function stepOne(G, h, evItem, row, fillQ) {
      var c = h.chain; if (!c || c.st !== "act") return;
      c.mo++; c.step++;
      var econ = fin(row && row.dims && row.dims.economy, 50), live = fin(row && row.dims && row.dims.livelihood, 50);
      var tMul = c.mul, tSat = c.satOff;
      if (c.dir === "good") {
        if (c.stage === 0) { tMul = 1.05; tSat = 3; }
        else { tMul = Math.min(1.12, 1.07 + 0.015 * c.step); tSat = 5; }
      } else if (c.stage === 0) {
        tMul = tierShockMul(h.tier, evItem.sev, fillQ); tSat = -Math.round((1 - tMul) * 28);
      } else if (c.stage === 1) {
        var mBase = tierShockMul(h.tier, evItem.sev, fillQ);
        tMul = fillQ >= 0.85 ? Math.min(0.86, mBase + 0.10 * c.step) : mBase - 0.02 * c.step;
        tSat = -Math.round((1 - tMul) * 30) - (c.debt > c.baseInc * 1.5 ? 4 : 0);
      } else if (c.branch === "r") {
        var endM = c.targetEnd || (c.aidJob ? 0.98 : 0.94), frac = Math.min(1, c.step / Math.max(1, c.dur));
        tMul = (c.startMul || c.mul) + (endM - (c.startMul || c.mul)) * frac;
        tSat = -4 + 6 * frac + (c.aidJob ? 3 : 0);
      } else if (c.branch === "s") {
        tMul = c.aidCashLeft > 0 ? 0.76 : 0.66; tSat = c.aidCashLeft > 0 ? -15 : -24;
      } else if (c.branch === "m") {
        tMul = 0.88; tSat = -18;
      }
      var nMul = (c.stage === 0 || (c.stage === 3 && (c.branch === "s" || c.branch === "m"))) ? tMul : (c.mul + (tMul - c.mul) * 0.7);
      var dMul = nMul / Math.max(0.01, c.mul);
      h.income = Math.max(1200, Math.round(fin(h.income, c.baseInc) * dMul));
      if (c.aidCashLeft > 0) { h.income += c.aidCash; c.aidCashLeft--; c.aidCashPaid += c.aidCash; }
      c.mul = r2(nMul);
      c.satOff = tSat;
      var hCons = c.dir === "good" ? Math.round(h.income * 0.62) : Math.round(h.income * (nMul < 0.8 ? 0.48 : 0.58));
      h.consumption = Math.max(600, hCons);
      var baseSat = satisfaction(h, live);
      h.sat = clamp(Math.round(baseSat + c.satOff), 5, 98);
      var ess = Math.round(fin(h.eduBurden, 0) + fin(h.medBurden, 0) + h.income * 0.5), gap = ess - h.income;
      if (c.dir === "bad") {
        if (gap > 0) c.debt += Math.round(gap * 0.6); else c.debt = Math.max(0, c.debt - Math.round((-gap) * 0.3));
        if (c.debt > c.baseInc * 2 && c.aidCashLeft === 0) h.sat = clamp(h.sat - 2, 5, 98);
      }
      if ((c.step === 1 && c.stage >= 1) || (c.aidCash > 0 && c.aidCashLeft > 0 && c.aidCashLeft < 4)) logPush(c, G, ((c.branch && ST_NAME[c.branch]) || c.stageName) + "：月收 " + Math.round(h.income) + " 元" + (c.debt > 0 ? "，累计欠账 " + c.debt + " 元" : "") + (c.aidCash > 0 && c.aidCashLeft < 4 ? "，含本月救助金 " + c.aidCash + " 元" : "") + "。");
      if (c.step < c.dur) return;
      if (c.dir === "good") {
        if (c.stage === 0) { c.stage = 1; c.stageName = ST_NAME.g1; c.step = 0; c.dur = 3; logPush(c, G, "订单与客流继续放大，家里进入用工扩张期。"); }
        else finishChain(G, h, c, "boom");
        return;
      }
      if (c.stage === 0) {
        c.stage = 1; c.stageName = ST_NAME.c1; c.step = 0; c.dur = 3;
        logPush(c, G, fillQ >= 0.85 ? "安置物资到位及时，家里一边恢复一边缓过劲。" : "冲击过后开始动用积蓄、压缩日常开销。");
      } else if (c.stage === 1) {
        var score = 50 + (econ - 50) * 0.7 + (c.aidJob ? 26 : 0) + (c.aidCashLeft > 0 ? 8 : 0)
          + (fillQ >= 0.85 ? 12 : (fillQ < 0.6 && evItem.kind === "disaster" ? -10 : 0))
          - Math.min(24, (c.debt / Math.max(1, c.baseInc)) * 3.5) + c.jit;
        c.recScore = Math.round(score * 10) / 10;
        if (score >= 52) {
          c.branch = "r"; c.stage = 3; c.stageName = ST_NAME.r; c.step = 0; c.dur = 2;
          c.startMul = c.mul; c.targetEnd = c.aidJob ? 0.98 : 0.94;
          logPush(c, G, "转岗与用工市场接得住（评估 " + c.recScore + " 分），家里进入再就业通道。");
        } else if (!c.aidJob && c.aidCashLeft === 0 && c.debt > c.baseInc * 2.2) {
          c.branch = "m"; c.stage = 3; c.stageName = ST_NAME.m; c.step = 0; c.dur = 1;
          c.movedOut = true;
          if (row && typeof row.pop === "number") row.pop = Math.max(50, Math.round((row.pop - fin(h.members ? h.members.length : 3, 3) * 0.03) * 10) / 10);
          logPush(c, G, "欠账压身（评估仅 " + c.recScore + " 分），决定举家外迁谋生。");
        } else {
          c.branch = "s"; c.stage = 3; c.stageName = ST_NAME.s; c.step = 0; c.dur = 3;
          h.vulnerable = true;
          logPush(c, G, "岗位接不住、积蓄也见底（评估 " + c.recScore + " 分），家庭滑入返贫通道。");
        }
      } else if (c.stage === 3) {
        if (c.branch === "r") finishChain(G, h, c, c.aidJob ? "aided" : "rework");
        else if (c.branch === "s") finishChain(G, h, c, "slip");
        else if (c.branch === "m") finishChain(G, h, c, "moved");
      }
    }
    function targetMap(G, provName) {
      var H = root.HX.hh.ensure(G), pack = H.prov[provName], m = {};
      (pack && pack.samples || []).forEach(function (h) { if (h) m[h.id] = h; });
      return m;
    }
    function settle(G, evItem, row, map) {
      evItem.done = true;
      var n = evItem.targets.length, cnt = { rework: 0, aided: 0, slip: 0, moved: 0, boom: 0, open: 0 }, dSatSum = 0;
      evItem.targets.forEach(function (id) {
        var h = map[id]; if (!h || !h.chain) { cnt.open++; return; }
        var o = h.chain.out || (h.chain.st === "act" ? "open" : "open");
        if (cnt[o] !== undefined) cnt[o]++; else cnt.open++;
        dSatSum += fin(h.sat, 50) - fin(h.chain.sat0, 50);
      });
      evItem.stats = { n: n, rework: cnt.rework, aided: cnt.aided, slip: cnt.slip, moved: cnt.moved, boom: cnt.boom, open: cnt.open, satDiffAvg: n ? Math.round(dSatSum / n * 10) / 10 : 0 };
      evItem.aidN = evItem.aids.job + evItem.aids.cash;
      var dl = 0, dp = 0, ds = 0;
      if (evItem.dir === "good") { dl = 0.8; dp = -0.4; ds = -0.4; }
      else {
        var badR = (cnt.slip + cnt.moved) / Math.max(1, n), backR = (cnt.rework + cnt.aided) / Math.max(1, n);
        if (badR >= 0.5) { dl = -1.6; dp = 2.0; ds = 1.0; }
        else if (backR >= 0.67) { dl = 0.9; dp = -1.0; ds = -0.6; }
        else { dl = -0.5; dp = 0.6; ds = 0; }
      }
      evItem.feedback = { livelihood: dl, petition: dp, sentiment: ds };
      if (row && row.dims) {
        ["livelihood", "petition", "sentiment"].forEach(function (k) {
          var v = fin(row.dims[k], 50) + (k === "livelihood" ? dl : (k === "petition" ? dp : ds));
          row.dims[k] = r2(clamp(v, 5, 98));
        });
      }
      var pName = playerProvName(G);
      if (pName && pName === evItem.provName && !G.ended) {
        try {
          if (typeof root.applyFx === "function") root.applyFx({ livelihood: r2(dl * 0.5), petition: r2(dp * 0.5), sentiment: r2(ds * 0.5) }, { range: function (a, b) { return (a + b) / 2; } });
        } catch (eFx) { }
      }
      if (!evItem.annalsDone) {
        evItem.annalsDone = true;
        annalsS(G, "「" + evItem.title + "」家庭善后落定（" + evItem.provName + "）：跟踪 " + n + " 户，回稳 " + (cnt.rework + cnt.aided + cnt.boom) + " 户、滑落 " + cnt.slip + " 户、外迁 " + cnt.moved + " 户；民生 " + (dl >= 0 ? "+" : "") + dl + "、信访压力 " + (dp >= 0 ? "+" : "") + dp + "。");
      }
    }
    function scan(G) {
      G = G || root.G; if (!G || !(root.HX && root.HX.live)) return { added: 0 };
      ensure(G);
      var S = G.hhChain, L = root.HX.live.ensure(G), arr = (L && L.ev) || [], nowYm = absM(G), added = 0;
      arr.slice().forEach(function (ev) {
        if (!ev || S.seen["live:" + ev.id]) return;
        S.seen["live:" + ev.id] = 1; /* 每起直播大事件只扫描一次，重扫不重复落户 */
        var startYm = ev.year !== undefined ? fin(ev.year, G.year) * 12 + fin(ev.month, 1) : nowYm;
        if (nowYm - startYm > 2) return; /* 读旧档时不把过期大事件倒灌成家庭链 */
        if (ev.kind === "disaster") {
          var prov = (ev.disaster && ev.disaster.prov) || (ev.relief && ev.relief.prov) || ev.place || playerProvName(G);
          var sev = 0.55;
          if (ev.relief && ev.relief.household && ev.relief.household.incomeBefore > 0) sev = clamp((ev.relief.household.incomeBefore - ev.relief.household.incomeAfter) / ev.relief.household.incomeBefore * 2.4, 0.25, 0.95);
          var r = trigger(G, { eid: "live:" + ev.id, liveId: ev.id, kind: "disaster", title: ev.title || (ev.kindName + "冲击"), prov: prov, sev: sev, mustHid: ev.relief && ev.relief.household && ev.relief.household.id });
          if (r.ok) added++;
        } else if (ev.kind === "crisis") {
          var rs = provRowsAll(G).slice(), openMap = {};
          try { if (root.HX && root.HX.macro && root.HX.macro.ensure) { var M = root.HX.macro.ensure(G); Object.keys((M && M.prov) || {}).forEach(function (pk) { openMap[pk] = M.prov[pk] && M.prov[pk].tradeOpen; }); } } catch (eM) { }
          var wOf = function (row) { var v = openMap[row.key || ""], e = fin(row.dims && row.dims.economy, 50); return (v !== undefined && v !== null && !isNaN(v) ? fin(v, 0.3) * 100 : e * 0.5); };
          rs.sort(function (a, b) { return wOf(b) - wOf(a); });
          rs.slice(0, 2).forEach(function (row, idx) {
            var rr = trigger(G, { eid: "live:" + ev.id + ":" + idx, liveId: ev.id, kind: "crisis", title: ev.title || "外部市场危机", prov: row.name, sev: 0.6, n: 2 });
            if (rr.ok) added++;
          });
        } else if (ev.kind === "project") {
          var rp = trigger(G, { eid: "live:" + ev.id, liveId: ev.id, kind: "project", title: ev.title || "产业项目投产", prov: ev.place || playerProvName(G), n: 2 });
          if (rp.ok) added++;
        }
      });
      return { added: added };
    }
    function tickMonth(G, force) {
      G = G || root.G; if (!G || G.ended) return { ok: false, err: "不在进行中" };
      var S = ensure(G), ym = absM(G);
      if (S.lastYm === ym && !force) return { ok: true, ran: false, why: "本月已推进" };
      S.lastYm = ym;
      scan(G);
      var byProv = {};
      S.events.forEach(function (evItem) {
        if (evItem.done) return;
        evItem.age = Math.max(0, ym - evItem.ym);
        if (!byProv[evItem.provName]) byProv[evItem.provName] = targetMap(G, evItem.provName);
        var map = byProv[evItem.provName], row = provRowOf(G, evItem.provName), fq = fillQualityOf(G, evItem);
        evItem.targets.forEach(function (id) { var h = map[id]; if (h && h.chain && h.chain.st === "act") stepOne(G, h, evItem, row, fq); });
        var allDone = true;
        evItem.targets.forEach(function (id) { var h = map[id]; if (h && h.chain && h.chain.st === "act") allDone = false; });
        if (allDone || evItem.age >= 12) settle(G, evItem, row, map);
      });
      return { ok: true, ran: true, activeEvents: S.events.filter(function (x) { return !x.done; }).length };
    }
    function aidQuote(G, id, mode) {
      G = G || root.G;
      if (!G || G.ended) return { ok: false, err: "当前不在任职状态" };
      var S = ensure(G), evItem = S.events.filter(function (x) { return x.id === id || x.eid === id; })[0];
      if (!evItem) return { ok: false, err: "未找到这起事件的家庭跟踪记录" };
      if (mode !== "job" && mode !== "cash") return { ok: false, err: "未知帮扶方式" };
      var t = tierOf(G) || "county", scale = { town: 0.5, county: 1, city: 1.7, prov: 3.2 }[t] || 1;
      var isHome = evItem.provName === playerProvName(G), national = (t === "prov" && !playerProvName(G));
      if (mode === "job" && !isHome && !national) return { ok: false, err: "就业帮扶限本省事件；外省事件可做临时救助对口支援" };
      var cost = Math.round((mode === "job" ? 1500 : 800) * scale * (!isHome && mode === "cash" ? 1.5 : 1));
      if (evItem.aids[mode] >= 2) return { ok: false, err: "这项帮扶已做过 2 轮，额度要留给别的事件" };
      if (evItem.done) {
        var hasSlip = false;
        evItem.targets.forEach(function (hid) { var mm = targetMap(G, evItem.provName)[hid]; if (mm && mm.chain && (mm.chain.out === "slip" || mm.chain.out === "moved")) hasSlip = true; });
        if (!hasSlip) return { ok: false, err: "此事跟踪家庭均已回稳，无需再追加帮扶" };
      }
      var fw = fiscalWhy(G, cost); if (fw) return { ok: false, err: fw };
      return { ok: true, id: evItem.id, mode: mode, cost: cost, isHome: isHome,
        label: mode === "job" ? "就业帮扶" : (isHome ? "临时救助" : "对口救助") };
    }
    function aidWith(G, id, mode) {
      G = G || root.G;
      var q = aidQuote(G, id, mode); if (!q.ok) return { ok: false, err: q.err };
      var S = ensure(G), evItem = S.events.filter(function (x) { return x.id === q.id; })[0];
      var map = targetMap(G, evItem.provName), touched = 0, pulled = 0;
      evItem.targets.forEach(function (hid) {
        var h = map[hid]; if (!h || !h.chain) return;
        var c = h.chain; c.aidN++; touched++;
        if (mode === "job") {
          c.aidJob = true;
          if (c.st === "done" && (c.out === "slip" || c.out === "moved")) {
            c.st = "act"; c.out = ""; c.branch = "r"; c.stage = 3; c.stageName = ST_NAME.r; c.step = 0; c.dur = 2;
            c.startMul = c.mul; c.targetEnd = 0.98; pulled++;
            logPush(c, G, "就业帮扶二次介入（岗位对接+培训），重新进入转岗恢复。");
          } else if (c.st === "act" && c.branch === "s") {
            c.branch = "r"; c.stage = 3; c.stageName = ST_NAME.r; c.step = 0; c.dur = 2; c.startMul = c.mul; c.targetEnd = 0.98;
            pulled++; logPush(c, G, "滑落途中接上岗位帮扶，转入再就业通道。");
          } else if (c.st === "act" && c.stage < 3) {
            c.dur = Math.max(c.step + 1, c.dur - 1); logPush(c, G, "就业帮扶提前介入，硬撑期缩短一个月。");
          }
        } else {
          c.aidCash = Math.max(700, Math.round(c.baseInc * (q.isHome ? 0.32 : 0.26)));
          c.aidCashLeft = 4; c.debt = Math.round(c.debt * 0.4);
          h.sat = clamp(Math.round(h.sat + 7), 5, 98);
          if (c.st === "done" && (c.out === "slip" || c.out === "moved")) {
            c.st = "act"; c.out = ""; c.branch = "r"; c.stage = 3; c.stageName = ST_NAME.r; c.step = 0; c.dur = 3;
            c.startMul = c.mul; c.targetEnd = 0.90; pulled++;
            logPush(c, G, "兜底救助金到位、欠账获减免，凭基本收入回升重新恢复（只给钱不找岗，上限略低）。");
          } else if (c.st === "act") logPush(c, G, "临时救助金按月发放 4 个月（每月 " + c.aidCash + " 元），同时清偿部分欠账。");
        }
      });
      spendLocal(G, q.cost);
      evItem.aids[mode]++;
      if (!G.ended && typeof root.applyFx === "function") {
        try { root.applyFx(mode === "job" ? { livelihood: 0.5, petition: -0.4 } : { livelihood: 0.7, petition: -0.5 }, { range: function (a, b) { return (a + b) / 2; } }); } catch (eA) { }
      }
      evItem.logAid = evItem.logAid || [];
      evItem.logAid.push({ y: G.year, m: G.month, mode: mode, cost: q.cost, touched: touched });
      pushLogS(G, q.label + "·" + evItem.provName + "：围绕「" + evItem.title + "」帮扶家庭 " + touched + " 户（列支 " + q.cost + " 万元走本级账），当月诉求压力缓解。", "good");
      return { ok: true, cost: q.cost, touched: touched, pulled: pulled, mode: mode };
    }
    function chainCardHtml(h) {
      var c = h && h.chain; if (!c) return "";
      var last = c.log && c.log.length ? c.log[c.log.length - 1].txt : "";
      var col = c.st === "act" ? (c.stage >= 1 && c.dir === "bad" ? "#B03A2E" : "#A9792B") : (c.out === "slip" || c.out === "moved" ? "#B03A2E" : "#2F6B52");
      return '<div class="hhc-note" style="border-left-color:' + col + '"><b>遭遇链 · ' + esc(ST_NAME[c.branch] || c.stageName) + '</b>（' + esc(c.title) + '）'
        + (c.debt > 0 ? ' · 欠账 ' + c.debt + ' 元' : '') + (c.outName ? ' · ' + esc(c.outName) : '') + (c.aidN ? ' · 获帮扶 ' + c.aidN + ' 次' : '')
        + (last ? '<div class="hhc-sub">' + esc(last) + '</div>' : '') + '</div>';
    }
    function panelHtml(G) {
      G = G || root.G; if (!G || !(root.HX && root.HX.hh)) return "";
      injectCss();
      ensure(G); scan(G);
      var S = G.hhChain;
      var evs = S.events.slice().sort(function (a, b) { return (b.ym - a.ym) || (b.id < a.id ? -1 : 1); });
      var actEv = evs.filter(function (e) { return !e.done; }).length, actHh = 0, diffHh = 0;
      evs.forEach(function (evItem) {
        if (evItem.done) return;
        var map = targetMap(G, evItem.provName);
        evItem.targets.forEach(function (id) { var h = map[id]; if (h && h.chain && h.chain.st === "act") { actHh++; if (h.chain.debt > h.chain.baseInc || h.sat < 45) diffHh++; } });
      });
      var body = "";
      evs.slice(0, 8).forEach(function (evItem) {
        var map = targetMap(G, evItem.provName), rowsH = "";
        var stCnt = {};
        evItem.targets.forEach(function (id) {
          var h = map[id]; if (!h || !h.chain) return;
          var c = h.chain, key = c.st === "done" ? (c.out || "done") : (c.branch || ("c" + c.stage));
          stCnt[key] = (stCnt[key] || 0) + 1;
          var badge = c.st === "done" ? (OUT_NAME[c.out] || c.out) : (c.branch ? ST_NAME[c.branch] : c.stageName);
          var last = c.log && c.log.length ? c.log[c.log.length - 1].txt : "";
          rowsH += '<div class="hhc-row"><div class="hhc-row-t"><b>' + esc(h.name) + '</b><span>' + esc(h.tier || "") + '</span>'
            + '<em class="hhc-pill ' + (c.st === "done" && (c.out === "slip" || c.out === "moved") ? "bad" : (c.st === "act" && c.dir === "bad" ? "warn" : "ok")) + '">' + esc(badge) + '</em></div>'
            + '<div class="hhc-row-d">月收 ' + Math.round(h.income) + ' 元 · 满意度 ' + Math.round(h.sat) + (c.debt > 0 ? ' · 欠账 ' + c.debt : '') + '</div>'
            + (last ? '<div class="hhc-row-l">' + esc(last) + '</div>' : '') + '</div>';
        });
        var chips = Object.keys(stCnt).map(function (k) {
          var nm = OUT_NAME[k] || ST_NAME[k] || ({ rework: "回稳", aided: "脱困", slip: "滑落", moved: "外迁", open: "观察中", c0: "冲击", c1: "硬撑", c3: "处置" }[k] || k);
          return esc(nm) + " " + stCnt[k];
        }).join(" · ");
        var reliefLine = "";
        if (evItem.kind === "disaster") {
          var le = liveEvOf(G, evItem), rl = le && le.relief;
          reliefLine = '<div class="hhc-relief">救灾联动：' + (rl ? esc(rl.label || rl.key || "已响应") + "，物资到位率 " + Math.round(fin(rl.fill, 1) * 100) + "%" : "尚未选定救灾响应（按未完全到位折算）")
            + (fin(evItem.fillNow, 0) >= 0.85 ? " · 安置减震生效" : "") + '</div>';
        }
        var qJ = aidQuote(G, evItem.id, "job"), qC = aidQuote(G, evItem.id, "cash");
        var btnJ = qJ.ok ? '<button type="button" class="fac-go hhc-aid" data-id="' + esc(evItem.id) + '" data-mode="job" onclick="HX.hhChain.aidDom(this)">' + qJ.label + ' · ' + qJ.cost + '万</button>' : "";
        var btnC = qC.ok ? '<button type="button" class="fac-go hhc-aid alt" data-id="' + esc(evItem.id) + '" data-mode="cash" onclick="HX.hhChain.aidDom(this)">' + qC.label + ' · ' + qC.cost + '万</button>' : "";
        var whyS = "";
        if (!btnJ && !btnC) whyS = '<div class="hhc-why">' + esc(!qC.ok ? qC.err : qJ.err) + '</div>';
        body += '<div class="hhc-ev" data-eid="' + esc(evItem.id) + '"><div class="hhc-ev-h"><b>' + esc(evItem.title) + '</b>'
          + '<span class="pill">' + esc(evItem.provName) + ' · ' + esc(evItem.kindName) + '</span>'
          + '<span class="pill">' + (evItem.done ? "已结案" : "跟踪第 " + Math.max(1, evItem.age + 1) + " 月") + '</span></div>'
          + '<div class="hhc-sub">' + dispYear(evItem.y) + '年' + (evItem.m) + '月波及 ' + evItem.targets.length + ' 户' + (evItem.dir === "bad" ? "（起点月收约 " + (evItem.targets.length && map[evItem.targets[0]] && map[evItem.targets[0]].chain ? map[evItem.targets[0]].chain.baseInc : 0) + " 元）" : "") + ' · ' + chips + '</div>'
          + reliefLine
          + (evItem.done && evItem.stats ? '<div class="hhc-sub">善后结果：满意度平均较事发 ' + (evItem.stats.satDiffAvg >= 0 ? "+" : "") + evItem.stats.satDiffAvg + ' 点；省民生 ' + (evItem.feedback.livelihood >= 0 ? "+" : "") + evItem.feedback.livelihood + '、信访压力 ' + (evItem.feedback.petition >= 0 ? "+" : "") + evItem.feedback.petition + '</div>' : "")
          + '<div class="hhc-rows">' + rowsH + '</div>'
          + ((btnJ || btnC) ? '<div class="hhc-acts">' + btnJ + btnC + '</div>' : "") + whyS + '</div>';
      });
      if (!body) body = '<div class="stat-help" style="margin-bottom:10px">暂未有大事件波及到户。自然灾害处置、国际危机与产业项目落地时会自动建档，逐月跟踪到户。</div>';
      return '<div class="hhc-panel"><div class="sec-t">大事件到户与家庭遭遇链 <span class="pill">在跟踪 ' + actEv + ' 起 · 在链 ' + actHh + ' 户' + (diffHh ? ' · 困难 ' + diffHh + ' 户' : '') + '</span></div>'
        + '<div class="stat-help" style="margin-bottom:10px">大事件按住房、片区与职业波及具体家庭，逐月走「冲击—硬撑—再就业/滑落/外迁」；救助物资到位率与就业帮扶会改变走向，滑落的户能被二次帮扶拉回；结案后按结果回写省民生、信访压力与口碑。</div>'
        + body + '</div>';
    }
    function aidDom(btn) {
      var G = root.G; if (!btn || !G) return null;
      var id = btn.getAttribute("data-id"), mode = btn.getAttribute("data-mode");
      var r = aidWith(G, id, mode);
      if (!r.ok) { pushLogS(G, r.err, "bad"); try { if (typeof root.toast === "function") root.toast(r.err); } catch (e) { } }
      try { if (typeof root.save === "function") root.save(); } catch (e1) { }
      try { if (typeof root.render === "function") root.render(); } catch (e2) { }
      return r;
    }
    return { ensure: ensure, trigger: trigger, scan: scan, tickMonth: tickMonth, stepOne: stepOne,
      aidQuote: aidQuote, aidWith: aidWith, aidDom: aidDom, panelHtml: panelHtml, cardNote: chainCardHtml,
      ST_NAME: ST_NAME, OUT_NAME: OUT_NAME, playerProvName: playerProvName };
  })();

  function chainPanelHtmlRoot(G) { return HH_CHAIN.panelHtml(G); }
  function card(h) {
    var mem = h.members.map(function (m) { return esc(m.role + "：" + m.name + "（" + m.age + " 岁，" + m.job + "）"); }).join("<br>");
    var col = h.sat >= 70 ? "#2F6B52" : (h.sat >= 50 ? "#A9792B" : "#B03A2E");
    return '<div class="hh-card"><h3>' + esc(h.name) + ' <span class="pill" style="font-size:11px">' + esc(h.prov) + '</span></h3>'
      + '<div class="hh-mem">' + mem + '</div>'
      + '<div class="hh-kv">'
      + '<div><span>户主饭碗</span><b>' + esc((h.job || (h.members && h.members[0] && h.members[0].job) || '') + ((h.tier || (h.members && h.members[0] && h.members[0].tier)) ? ' · ' + (h.tier || (h.members && h.members[0] && h.members[0].tier)) : '')) + '</b></div>'
      + '<div><span>家庭月收入</span><b>' + Math.round(h.income) + ' 元</b></div>'
      + '<div><span>住房</span><b>' + esc(h.housing) + ' · ' + h.area + '㎡</b></div>'
      + '<div><span>月消费</span><b>' + Math.round(h.consumption) + ' 元</b></div>'
      + '<div><span>教育 / 医疗月支出</span><b>' + Math.round(h.eduBurden) + ' / ' + Math.round(h.medBurden) + ' 元</b></div>'
      + '<div><span>居住片区</span><b>' + esc(ZONE_LABEL[h.zone] || h.zone || "居住区") + (h.zoneSat !== undefined && h.zoneSat !== null ? ' · 片区 ' + h.zoneSat + ' 分' : '') + '</b></div>'
      + '<div><span>片区最短板</span><b>' + (h.zoneGap ? esc(h.zoneGap + "（" + h.zoneGapVal + " 分）") : '—') + '</b></div>'
      + '</div>'
      + '<div class="hh-bar"><i style="width:' + h.sat + '%;background:' + col + '"></i></div>'
      + '<div class="hh-kv"><div><span>生活满意度</span><b style="color:' + col + '">' + h.sat + ' / 100</b></div></div>'
      + (h.note ? '<div class="hh-note">' + esc(h.note) + '</div>' : '')
      + (h.disasterNote ? '<div class="hh-note" style="border-left-color:#B03A2E;color:#8C3A2B">' + esc(h.disasterNote) + '</div>' : '')
      + HH_CHAIN.cardNote(h)
      + '</div>';
  }
  function trendSvg(vals, years, col, aria) {
    var W = 320, H = 96, x0 = 38, x1 = W - 8, y0 = 10, y1 = H - 22;
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx - mn < 1) { mx += 1; mn = Math.max(0, mn - 1); }
    var pad = (mx - mn) * 0.12; mx += pad; mn = Math.max(0, mn - pad);
    var xy = function (i, v) {
      var x = vals.length > 1 ? x0 + i * (x1 - x0) / (vals.length - 1) : (x0 + x1) / 2;
      var y = y1 - (v - mn) / (mx - mn) * (y1 - y0);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    };
    var line = "", area = "", dots = "";
    vals.forEach(function (v, i) {
      var p = xy(i, v);
      line += (i ? "L" : "M") + p[0] + "," + p[1];
      area += (i ? "L" : "M") + p[0] + "," + p[1];
      dots += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === vals.length - 1 ? 3 : 2.2) + '" fill="' + (i === vals.length - 1 ? col : "#fff") + '" stroke="' + col + '" stroke-width="1.4"/>';
    });
    var fp = xy(0, vals[0]);
    area += "L" + xy(vals.length - 1, vals[vals.length - 1])[0] + "," + y1 + "L" + fp[0] + "," + y1 + "Z";
    var grid = "", digits = (mx - mn) < 6 ? 1 : 0;
    [0, 0.5, 1].forEach(function (t) {
      var gy = Math.round((y0 + (y1 - y0) * t) * 10) / 10;
      var raw = mx - (mx - mn) * t;
      var gv = digits ? (Math.round(raw * 10) / 10).toFixed(1) : String(Math.round(raw));
      grid += '<line x1="' + x0 + '" y1="' + gy + '" x2="' + x1 + '" y2="' + gy + '" stroke="#EDE7D8" stroke-width="1"/>'
        + '<text x="' + (x0 - 5) + '" y="' + (gy + 3.2) + '" text-anchor="end" font-size="9.5" fill="#5F676E">' + gv + '</text>';
    });
    var ya = years[0], yb = years[years.length - 1];
    var one = vals.length === 1;
    var xlab = '<text x="' + (one ? ((x0 + x1) / 2).toFixed(1) : x0) + '" y="' + (H - 6) + '" text-anchor="' + (one ? "middle" : "start") + '" font-size="9.5" fill="#5F676E">' + ya + ' 年</text>';
    if (yb !== ya) xlab += '<text x="' + x1 + '" y="' + (H - 6) + '" text-anchor="end" font-size="9.5" fill="#5F676E">' + yb + ' 年</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria) + '" data-n="' + vals.length + '" data-first="' + ya + '" data-last="' + yb + '">'
      + grid
      + (vals.length > 1 ? '<path d="' + area + '" fill="' + col + '" fill-opacity=".1"/>' : '')
      + (vals.length > 1 ? '<path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' : '')
      + dots + xlab + '</svg>';
  }
  function deltaOf(cur, prev, pct) {
    if (prev === null || prev === undefined) return { t: "首年基线", c: "" };
    var d = cur - prev;
    if (!pct) return { t: "较上年 " + ((d > 0 ? "+" : "") + Math.round(d)) + " 点", c: d > 0 ? "up" : (d < 0 ? "down" : "") };
    var r = prev ? Math.round(d / prev * 1000) / 10 : 0;
    return { t: "较上年 " + ((r > 0 ? "+" : "") + r) + "%", c: d > 0 ? "up" : (d < 0 ? "down" : "") };
  }
  function trendHtml(pack, sel) {
    var all = (pack && Array.isArray(pack.hist)) ? pack.hist : [];
    var hs = all.slice(-12);
    if (!hs.length) return "";
    var last = hs[hs.length - 1], prev = hs.length > 1 ? hs[hs.length - 2] : null;
    var years = hs.map(function (x) { return dispYear(fin(x.y, 0)); });
    var incs = hs.map(function (x) { return fin(x.inc, 0); });
    var sats = hs.map(function (x) { return fin(x.sat, 0); });
    var di = deltaOf(last.inc, prev && prev.inc, true);
    var ds = deltaOf(last.sat, prev && prev.sat, false);
    var tail = all.length > 12 ? ("（最近 12 年，共保留 " + all.length + " 年）") : "";
    var hn = (pack && pack.samples && pack.samples.length) || HH_N;
    var span = hs.length > 1
      ? (years[0] + "—" + years[years.length - 1] + " 年" + tail + " · " + hn + " 户均值")
      : (years[0] + " 年 · 首年基线，待下一次年度结算");
    return '<div class="hh-trend"><div class="hh-trend-h"><b>' + esc(sel) + ' 家庭样本走势</b><span>' + span + '</span></div>'
      + '<div class="hh-charts">'
      + '<div class="hh-chart"><div class="hh-chart-top"><span>家庭月收入均值</span><span class="hh-chart-delta ' + di.c + '">' + di.t + '</span></div>'
      + '<div class="hh-chart-val">' + Math.round(last.inc) + '<em>元</em></div>'
      + trendSvg(incs, years, "#8C3A2B", sel + "家庭样本月收入均值走势：" + years[0] + "年" + Math.round(incs[0]) + "元，最新" + Math.round(last.inc) + "元") + '</div>'
      + '<div class="hh-chart"><div class="hh-chart-top"><span>生活满意度均值</span><span class="hh-chart-delta ' + ds.c + '">' + ds.t + '</span></div>'
      + '<div class="hh-chart-val">' + Math.round(last.sat) + '<em>/ 100</em></div>'
      + trendSvg(sats, years, "#2F6B52", sel + "家庭样本生活满意度均值走势：" + years[0] + "年" + Math.round(sats[0]) + "分，最新" + Math.round(last.sat) + "分") + '</div>'
      + '</div></div>';
  }
  function screenHtml() {
    var G = root.G; if (!G) return "";
    injectCss();
    var H = ensure(G);
    var rs = rows(G);
    var sel = H.sel || (rs[0] && rs[0].name);
    var picks = rs.map(function (r) { return '<button class="hh-pick' + (r.name === sel ? " on" : "") + '" onclick="HX.hh.select(\'' + esc(r.name) + '\')">' + esc(r.name) + '</button>'; }).join("");
    var pack = H.prov[sel];
    var cards = pack ? pack.samples.map(card).join("") : '<div class="stat-help">暂无样本。</div>';
    var trend = pack ? trendHtml(pack, sel) : "";
    var mig = H.lastMig && H.lastMig.year ? ('<div class="sec-t">最近年度人口流动 <span class="pill">' + H.lastMig.year + ' 年</span></div>'
      + '<div class="hh-kv" style="grid-template-columns:1fr 1fr;gap:12px">'
      + '<div><span>净流入居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.gain.length ? H.lastMig.gain.map(function (x) { return esc(x.name) + " +" + x.n + " 万"; }).join("<br>") : "—") + '</b></div>'
      + '<div><span>净流出居前</span><b style="font-weight:400;font-size:12.5px;line-height:1.8">' + (H.lastMig.lose.length ? H.lastMig.lose.map(function (x) { return esc(x.name) + " " + x.n + " 万"; }).join("<br>") : "—") + '</b></div></div>') : "";
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("居民家庭", "普通人的账本 · 样本随经济与民生逐年变化", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="hh-wrap">'
      + ((root.HX && root.HX.assets && root.HX.assets.banner) ? root.HX.assets.banner("hh-life", { h: 170 }) : "")
      + '<div class="stat-help" style="margin-bottom:8px">每省 6 户家庭样本（按阶层分层：工薪 2 户、个体 1 户、事业 1 户、退休 1 户、灵活就业 1 户）：收入随本省企业产出与民生状况逐年变动；满意度由收入扣除教育、医疗与基本消费后的余量决定。人口每年按地区吸引力净流入或净流出。</div>'
      + '<div class="hh-picks">' + picks + '</div>'
      + trend
      + chainPanelHtmlRoot(G)
      + '<div class="hh-cards">' + cards + '</div>'
      + mig
      + '</div></div></div></div>';
  }
  function select(name) {
    var G = root.G; if (!G) return;
    var H = ensure(G); H.sel = name;
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }
  HX.hh = { ensure: ensure, yearTick: yearTick, screenHtml: screenHtml, select: select };
  HX.hhChain = HH_CHAIN;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
