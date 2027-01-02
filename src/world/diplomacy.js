/* ============================================================
   HX.diplomacy —— 外交与国际世界动态（世界生态升级 阶段七 / 第九部分）
   ------------------------------------------------------------
   · 月度国际动态月历（读 HX.intlSim 同一份世界状态，不另起第二本国际账）：
     外国领导人更替 / 外交访问 / 国际会议 / 双边贸易 / 国际投资 / 外汇变化 /
     国际经济波动 / 国际科技合作 / 国际冲突 / 国际文化交流 十类动态，
     每月按真实国家状态（关系/协定/制裁/战争/全球气候/油价/冲击）确定性生成。
   · 外汇指数（东元汇率指数，基期 100）：由贸易与投资顺差、制裁与战争拖累、
     油价与全球需求、本国威望、均值回归逐月推导，存 G.wsim.dip.fx（历史 24 期有界），
     并影响国内沿海贸易省份的经济与财政（小幅），剧烈波动时进入政府政策议题。
   · 外交事件影响国内经济、新闻与政策：重大动态落 HX.news（intl/breaking/finance），
     经贸与外部冲击调整沿海贸易省经济面，重大外部风险推入 HX.gov.pending 议题。
   · 玩家按职务权限参与：出席国际会议/随访出访（省级以上）、出席经贸推介会（地市级以上）、
     出席国际文化交流（地市级以上）、召开涉外经济形势通气会（部委级以上）。
   · 状态存 G.wsim.dip（随 wsim 存档），挂 HX.wtime 月度任务（key dip:month:Y:M）。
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
  function absOf(G, y) {
    try { if (root.absYearOf) return root.absYearOf(y); } catch (e) { }
    return fin(G && G.startYear, 2000) + fin(y, 1) - 1;
  }
  function ymOf(y, m) { return fin(y, 0) * 12 + fin(m, 1); }
  function dateTxt(G, y, m) { return absOf(G, y) + " 年 " + m + " 月"; }

  var CAT_N = { leader: "领导人更替", visit: "外交访问", summit: "国际会议", trade: "双边贸易", invest: "国际投资", econ: "外汇与经济波动", tech: "国际科技合作", conflict: "国际冲突", culture: "国际文化交流" };
  var CAT_ORDER = ["leader", "visit", "summit", "trade", "invest", "econ", "tech", "conflict", "culture"];

  /* ============================================================
     一、状态账本 G.wsim.dip（严格有界）
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var D = G.wsim.dip;
    if (!D || typeof D !== "object" || Array.isArray(D)) D = G.wsim.dip = {};
    if (typeof D.v !== "number") D.v = 1;
    if (typeof D.ym !== "number" || !isFinite(D.ym)) D.ym = 0;
    if (typeof D.seq !== "number" || !isFinite(D.seq)) D.seq = 0;
    if (!D.fx || typeof D.fx !== "object") D.fx = { v: 100, hist: [] };
    if (typeof D.fx.v !== "number" || !isFinite(D.fx.v)) D.fx.v = 100;
    if (!Array.isArray(D.fx.hist)) D.fx.hist = [];
    if (!Array.isArray(D.feed)) D.feed = [];
    if (!Array.isArray(D.log)) D.log = [];
    if (!D.seenLead || typeof D.seenLead !== "object" || Array.isArray(D.seenLead)) D.seenLead = {};
    if (!D.stat || typeof D.stat !== "object") D.stat = {};
    ["leaderN", "visitN", "summitN", "tradeN", "investN", "econN", "techN", "conflictN", "cultN", "newsN", "actsN", "policyN", "fxWeak", "fxStrong"].forEach(function (k) {
      if (typeof D.stat[k] !== "number" || !isFinite(D.stat[k])) D.stat[k] = 0;
    });
    if (!D.ui || typeof D.ui !== "object") D.ui = { tab: "feed" };
    if (!D.ui.tab) D.ui.tab = "feed";
    if (typeof D.lastPolicyYm !== "number") D.lastPolicyYm = -99;
    return D;
  }
  function logD(D, y, m, txt) {
    if (!D) return;
    D.log.unshift({ y: y, m: m, t: String(txt || "").slice(0, 90) });
    if (D.log.length > 20) D.log.length = 20;
  }
  function intlOf(G) {
    try {
      if (HX.intlSim && HX.intlSim.ensure) {
        var I = HX.intlSim.ensure(G);
        if (I && I.c && HX.intlSim.C) return I;
      }
    } catch (e) { }
    return null;
  }
  function coName(BY, id) { return (BY && BY[id] && BY[id].name) || id || "有关国家"; }
  function relOf(I, id) { return I && I.c && I.c[id] ? fin(I.c[id].rel, 50) : 50; }
  function lvlOf(G) {
    try { if (HX.intl && HX.intl._lvl) return HX.intl._lvl(G); } catch (e) { }
    var tier = (G && root.ROLES && root.ROLES[G.rank] && root.ROLES[G.rank].tier) || "town";
    return tier === "town" || tier === "county" ? 1 : tier === "city" ? 2 : tier === "prov" ? 3 : tier === "nation" ? 4 : 5;
  }
  var LV_N = ["", "乡镇/县区级", "地市级", "省级", "部委级", "国家级"];

  /* ============================================================
     二、外汇指数（东元汇率指数）与国内经济传导
     ============================================================ */
  function fxTrend(D) {
    var h = D.fx.hist || [];
    if (h.length < 2) return { d: 0, txt: "持平", cls: "" };
    var prev = fin(h[h.length - 2].v, 100), cur = fin(h[h.length - 1].v, 100);
    var d = cur - prev;
    if (d > 0.35) return { d: r2(d), txt: "升值", cls: "ok" };
    if (d < -0.35) return { d: r2(d), txt: "贬值", cls: "bad" };
    return { d: r2(d), txt: "基本稳定", cls: "" };
  }
  function stepFx(G, D, I, y, m, ym, r) {
    var prev = fin(D.fx.v, 100);
    var delta = 0, cl = (I && I.climate) || {}, W = (I && I.w) || {};
    if (I) {
      delta += fin(cl.net, 0) * 0.20;                              /* 贸易/投资/科技顺差 → 升值压力 */
      delta -= Math.max(0, fin(W.oil, 55) - 55) * 0.012;           /* 油价高企 → 进口成本上升 → 贬值压力 */
      delta -= fin(cl.sancCost, 0) * 0.45 + fin(cl.warCost, 0) * 0.5;
      delta += (fin(I.own && I.own.prestige, 40) - 40) * 0.012;
      delta += clamp(fin(W.cyc, 0), -3, 3) * 0.08;
      if (W.shock) delta -= 0.55;
    }
    delta += (r() - 0.5) * 0.5;
    delta += (100 - prev) * 0.035;                                 /* 均值回归 */
    var v = clamp(prev * (1 + delta / 100), 70, 130);
    D.fx.v = r2(v);
    D.fx.hist.push({ ym: ym, y: y, m: m, v: D.fx.v });
    if (D.fx.hist.length > 24) D.fx.hist = D.fx.hist.slice(D.fx.hist.length - 24);
    var chg = (D.fx.v - prev) / Math.max(1, prev);
    if (chg <= -0.012) D.stat.fxWeak++;
    if (chg >= 0.012) D.stat.fxStrong++;
    /* 汇率传导到沿海贸易省份（小幅，可逆） */
    try { applyProvEcon(G, chg, "fx"); } catch (e) { }
    return { prev: prev, v: D.fx.v, chg: r2(chg * 100) };
  }
  function applyProvEcon(G, chg, kind) {
    var rows = ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation && x.name; });
    if (!rows.length) return 0;
    var touched = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var coastal = !!row.coastal || /port_trade|coastal_mfg/.test(String(row.trait || ""));
      if (!coastal) continue;
      var g = fin(row.gdp, 0);
      if (!(g > 0)) continue;
      var gd = clamp(chg * (kind === "fx" ? 0.35 : 0.5), -0.004, 0.004);
      row.gdp = Math.max(1, Math.round(g * (1 + gd) * 10) / 10);
      if (row.dims && typeof row.dims.economy === "number") {
        row.dims.economy = Math.round(clamp(row.dims.economy + gd * 220, 18, 90) * 10) / 10;
      }
      touched++;
    }
    return touched;
  }
  function pushPolicy(G, D, y, m, ym, text) {
    try {
      if (!(HX.gov && HX.gov.ensure)) return false;
      var S = HX.gov.ensure(G); if (!S) return false;
      if (!Array.isArray(S.pending)) S.pending = [];
      if (ym - fin(D.lastPolicyYm, -99) < 3) return false;
      for (var i = 0; i < S.pending.length; i++) if (S.pending[i] && S.pending[i].by === "国际动态" && S.pending[i].status === "待上会") return false;
      S.pending.push({ id: "gp" + (++S.seq), text: String(text).slice(0, 60), level: "nation", prov: "", city: "", county: "", by: "国际动态", ym: ym + 1, status: "待上会" });
      if (S.pending.length > 36) S.pending = S.pending.slice(-36);
      D.lastPolicyYm = ym; D.stat.policyN++;
      logD(D, y, m, "重大外部动态已列入政务院会议议题：" + text);
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
     三、月度动态生成
     ============================================================ */
  function addFeed(G, D, y, m, o) {
    var ev = {
      id: "dp" + (++D.seq), y: y, m: m, ym: ymOf(y, m), k: o.k, catN: CAT_N[o.k] || o.k,
      title: String(o.title || "").slice(0, 60), sub: String(o.sub || "").slice(0, 70),
      body: (o.body || []).slice(0, 3), place: o.place || "", co: o.co || "", coName: o.coName || "",
      imp: clamp(Math.round(fin(o.imp, 1)), 1, 3), facts: (o.facts || []).slice(0, 4),
      acted: "", newsId: "", dx: o.dx || ""
    };
    D.feed.push(ev);
    var _sk = (o.k === "culture" ? "cult" : o.k) + "N";
    D.stat[_sk] = (D.stat[_sk] || 0) + 1;
    if (ev.imp >= 2 || o.k === "leader" || o.k === "trade" || o.k === "invest" || o.k === "culture") {
      try {
        if (HX.news && HX.news.add) {
          var n = HX.news.add(G, {
            cat: o.newsCat || (ev.k === "econ" || ev.k === "invest" || ev.k === "trade" ? "finance" : (ev.k === "conflict" ? "breaking" : "intl")),
            title: ev.title, sub: ev.sub, body: ev.body, outlet: o.outlet || (ev.k === "econ" || ev.k === "invest" ? "cjgc" : "hqss"),
            year: absOf(G, y), month: m, place: ev.place, related: ev.co ? { country: ev.co } : {},
            eventKey: "dip:" + ev.id, facts: ev.facts, importance: ev.imp, ticker: ev.imp >= 3
          });
          if (n) { ev.newsId = n.id; D.stat.newsN++; }
        }
      } catch (eN) { }
    }
    logD(D, y, m, ev.title);
    return ev;
  }

  function genFeed(G, D, I, y, m, ym, r) {
    var C = (HX.intlSim && HX.intlSim.C) || [], BY = (HX.intlSim && HX.intlSim.BY) || {};
    var seed = String(fin(G.seed, 1));
    var made = 0, C0 = 0;

    /* 1) 外国领导人更替：比对上次记录的领导人，真实变化才报 */
    if (I) {
      for (var i = 0; i < C.length; i++) {
        var co = C[i], c = I.c[co.id]; if (!co || !c) continue;
        var lead = String(c.lead || co.leader || "");
        if (!D.seenLead[co.id]) { D.seenLead[co.id] = lead; continue; }
        if (lead && D.seenLead[co.id] !== lead) {
          var oldL = D.seenLead[co.id];
          D.seenLead[co.id] = lead;
          var stance = c.rel >= 60 ? "对东澜态度总体友好，预计延续现有合作" : (c.rel <= 25 ? "对东澜立场偏硬，双边关系可能面临调整" : "对东澜政策尚待观察");
          addFeed(G, D, y, m, {
            k: "leader", co: co.id, coName: co.name, imp: 2, place: co.capital,
            title: co.name + "领导人更替：" + lead + "就任" + (co.leadTitle || "领导人"),
            sub: "前任 " + oldL + " 卸任；" + stance,
            body: [co.name + "宣布完成最高权力交接，" + lead + "正式就任" + (co.leadTitle || "领导人") + "，前任 " + oldL + " 卸任。",
              "新领导人在就职讲话中强调" + (co.interest || "国家发展") + "，并表示将根据国家利益调整对外政策。",
              "观察人士认为，" + stance + "。当前双边关系指数为 " + Math.round(relOf(I, co.id)) + "。"],
            facts: [{ k: "新任", v: lead }, { k: "双边关系", v: Math.round(relOf(I, co.id)) }, { k: "取向", v: stance }]
          });
          made++;
        }
      }
    }
    /* 候选国家（按关系与协定排序） */
    var cands = [];
    if (I) {
      for (var j = 0; j < C.length; j++) {
        var c2 = I.c[C[j].id]; if (!c2) continue;
        if (c2.war && c2.war.status === "ongoing") continue;
        if (c2.sanction || c2.sanctionBy) continue;
        cands.push({ co: C[j], c: c2, w: fin(c2.rel, 50) + (c2.treaties && c2.treaties.trade ? 15 : 0) + (c2.treaties && c2.treaties.invest ? 8 : 0) + (C[j].gdp > 30000 ? 8 : 0) });
      }
      cands.sort(function (a, b) { return b.w - a.w; });
    }
    function pickCo(lo, hi) {
      if (!cands.length) return null;
      var pool = cands.filter(function (x) { return x.c.rel >= (lo || 0) && x.c.rel < (hi || 101); });
      if (!pool.length) pool = cands;
      var k = Math.min(pool.length - 1, Math.floor(r() * Math.min(8, pool.length)));
      return pool[k];
    }

    /* 2) 外交访问 */
    if (r() < 0.5 && cands.length) {
      var pv = pickCo(50, 101);
      if (pv) {
        var inbound = (ym % 2 === 0);
        if (I) pv.c.rel = clamp(pv.c.rel + 3, 0, 100);
        addFeed(G, D, y, m, {
          k: "visit", co: pv.co.id, coName: pv.co.name, imp: 2, place: inbound ? "中京市" : pv.co.capital,
          title: inbound ? (pv.co.name + "领导人" + pv.c.lead + "抵达中京，对东澜进行国事访问") : ("东澜代表团访问" + pv.co.name + "，双方签署多项合作文件"),
          sub: "围绕" + (pv.co.interest || "经贸合作") + "等议题会谈，双边关系升至 " + Math.round(pv.c.rel),
          body: [inbound ? (pv.co.name + "领导人" + pv.c.lead + "应邀抵达中京，开始对东澜进行国事访问。") : ("东澜代表团抵达" + pv.co.capital + "，对" + pv.co.name + "进行正式访问。"),
            "双方就" + (pv.co.interest || "经贸合作") + "、地区安全与人文交流等议题举行会谈。",
            "访问后双边关系指数升至 " + Math.round(pv.c.rel) + "，双方同意在经贸与人员往来上进一步便利化。"],
          facts: [{ k: "国家", v: pv.co.name }, { k: "双边关系", v: Math.round(pv.c.rel) }]
        });
        made++;
      }
    }
    /* 3) 国际会议（每季度一次） */
    if (m % 3 === 1) {
      var hostCity = "云台城";
      var orgN = ["环球理事会年度峰会", "区域经贸合作部长级会议", "全球发展论坛", "国际货币与金融治理会议", "世界科技与产业大会"][(Math.floor(ym / 3) + h32(seed + "|sum|" + ym)) % 5];
      if (I) I.own.prestige = clamp(fin(I.own.prestige, 40) + 1.5, 0, 100);
      addFeed(G, D, y, m, {
        k: "summit", imp: 2, place: hostCity,
        title: orgN + "在" + hostCity + "举行，各方就全球经济治理磋商",
        sub: "会议通过联合声明，关注贸易便利化、供应链稳定与气候变化",
        body: [orgN + "在" + hostCity + "开幕，来自数十个国家和国际组织的代表出席。",
          "与会各方围绕全球经济治理、贸易与投资便利化、供应链稳定等议题磋商，并通过联合声明。",
          "会议期间，东澜方面提出加强宏观政策协调、反对单边制裁的倡议，获得多个发展中国家响应。"],
        facts: [{ k: "会议", v: orgN }, { k: "地点", v: hostCity }]
      });
      made++;
    }
    /* 4) 双边贸易月度简报（每月必出） */
    var tradeSum = 0, topCo = null, topW = -1;
    if (I) {
      for (var a = 0; a < C.length; a++) {
        var ca = I.c[C[a].id]; if (!ca) continue;
        var w = (fin(ca.gdp, 1000) / 20000) * (relOf(I, C[a].id) / 55) * (ca.treaties && ca.treaties.trade ? 1.45 : 1) * (ca.sanction || ca.sanctionBy ? 0.35 : 1);
        if (ca.war && ca.war.status === "ongoing") w *= 0.25;
        tradeSum += w;
        if (w > topW) { topW = w; topCo = C[a]; }
      }
    }
    var tradeVal = Math.round(Math.max(50, tradeSum * 320));
    D.stat.tradeLast = tradeVal;
    addFeed(G, D, y, m, {
      k: "trade", co: topCo ? topCo.id : "", coName: topCo ? topCo.name : "", imp: 1, place: "中京市", dx: "trade",
      title: "月度对外贸易：进出口总额约 " + tradeVal + " 亿元" + (topCo ? "，" + topCo.name + "为第一大贸易伙伴" : ""),
      sub: "贸易协定与关系回暖带动订单一增一减，沿海省份出口订单分化",
      body: ["海关与商务部门发布月度数据：本月进出口总额约 " + tradeVal + " 亿元。",
        topCo ? (topCo.name + "为第一大贸易伙伴，占比较上月" + (r() < 0.5 ? "上升" : "基本持平") + "。") : "主要贸易伙伴保持稳定。",
        "分析人士指出，贸易便利化协定与双边关系走势直接影响出口企业订单与沿海省份财政。"],
      facts: [{ k: "进出口", v: tradeVal + " 亿元" }, { k: "第一大伙伴", v: topCo ? topCo.name : "—" }]
    });
    made++;
    /* 5) 国际投资简报 */
    if (r() < 0.6) {
      var invCo = pickCo(55, 101), invVal = Math.round((0.6 + r() * 2.4) * 10) / 10;
      addFeed(G, D, y, m, {
        k: "invest", co: invCo ? invCo.co.id : "", coName: invCo ? invCo.co.name : "", imp: 1, place: "中京市", dx: "invest",
        title: "国际投资动态：本月实际利用外资约 " + invVal + " 亿美元" + (invCo ? "，" + invCo.co.name + "企业加码布局" : ""),
        sub: "投资合作协定与营商环境改善吸引制造业与研发项目落地",
        body: ["商务部门数据显示，本月实际利用外资约 " + invVal + " 亿美元，制造业与研发领域占比提升。",
          invCo ? (invCo.co.name + "多家企业宣布扩大在东澜的投资，涉及" + (invCo.co.interest || "先进制造") + "等领域。") : "外资来源保持多元。",
          "专家认为，汇率稳定与投资协定是外资决策的重要考量，外部金融波动可能影响后续节奏。"],
        facts: [{ k: "利用外资", v: invVal + " 亿美元" }]
      });
      made++;
    }
    /* 6) 国际经济波动与外汇 */
    var W = (I && I.w) || {};
    if (r() < 0.55 || W.shock) {
      var oil = r1(fin(W.oil, 58)), cyc = r1(fin(W.cyc, 0));
      var shockTxt = W.shock ? ("国际金融市场出现「" + W.shock + "」冲击，避险情绪升温") : (cyc >= 0 ? "全球经济温和复苏，外需订单有所回升" : "全球需求走弱，大宗商品价格震荡");
      addFeed(G, D, y, m, {
        k: "econ", imp: W.shock ? 2 : 1, place: "中京市", dx: "econ",
        title: shockTxt + "；东元汇率指数 " + r2(D.fx.v),
        sub: "油价 " + oil + " 美元/桶，全球景气 " + cyc + "；汇率与外部需求传导至沿海贸易省份",
        body: ["国际油价报 " + oil + " 美元/桶，全球景气指数 " + cyc + "。" + shockTxt + "。",
          "东元汇率指数本月报 " + r2(D.fx.v) + "，" + fxTrend(D).txt + "；汇率变化直接影响进口成本与出口报价。",
          "沿海贸易省份的工业订单与财政收入对外部波动最为敏感，相关部门正密切监测。"],
        facts: [{ k: "汇率指数", v: r2(D.fx.v) }, { k: "油价", v: oil + " 美元" }, { k: "全球景气", v: cyc }]
      });
      made++;
    }
    /* 7) 国际科技合作 */
    if (r() < 0.4) {
      var tc = pickCo(55, 101);
      if (I && tc) I.own.tech = clamp(fin(I.own.tech, 60) + 0.15, 0, 100);
      addFeed(G, D, y, m, {
        k: "tech", co: tc ? tc.co.id : "", coName: tc ? tc.co.name : "", imp: 1, place: "中京市",
        title: "国际科技合作：" + (tc ? ("东澜与" + tc.co.name + "启动联合研发项目") : "多国联合研发计划启动"),
        sub: "聚焦" + ["人工智能", "清洁能源", "生物医药", "先进材料", "航天与深海探测"][Math.floor(r() * 5)] + "，共享实验平台与人才交流",
        body: ["东澜与" + (tc ? tc.co.name : "多国") + "科研机构签署联合研发协议，围绕前沿领域组建联合实验室。",
          "双方将互派研究人员、共享实验数据，并推动科研成果在产业端转化。",
          "科技部门表示，国际科技合作有助于缩短关键技术攻关周期，也要防范技术外流风险。"],
        facts: [{ k: "伙伴", v: tc ? tc.co.name : "多国" }, { k: "领域", v: "前沿技术" }]
      });
      made++;
    }
    /* 8) 国际冲突动态（外国间战事 / 本国战事 / 制裁 / 地区摩擦） */
    var wars = [], sanc = [], pairWars = [];
    if (I) {
      for (var b = 0; b < C.length; b++) {
        var cb = I.c[C[b].id]; if (!cb) continue;
        if (cb.war && cb.war.status === "ongoing") wars.push(C[b]);
        if (cb.sanction || cb.sanctionBy) sanc.push(C[b]);
      }
      try {
        var aw = HX.intlSim.activeWars ? HX.intlSim.activeWars(I) : [];
        for (var wi = 0; wi < aw.length; wi++) {
          if (aw[wi] && BY[aw[wi].a] && BY[aw[wi].b]) pairWars.push({ a: BY[aw[wi].a], b: BY[aw[wi].b] });
        }
      } catch (eW) { }
    }
    if (pairWars.length && r() < 0.8) {
      var pw = pairWars[Math.floor(r() * pairWars.length) % pairWars.length];
      addFeed(G, D, y, m, {
        k: "conflict", co: pw.a.id, coName: pw.a.name, imp: 2, place: pw.a.capital,
        title: "国际冲突：" + pw.a.name + "与" + pw.b.name + "战事持续，地区安全与供应链承压",
        sub: "双方在边境与关键基础设施附近交火；能源与航运风险溢价上升，东澜呼吁停火止战",
        body: [pw.a.name + "与" + pw.b.name + "之间的战事仍在持续，双方在边境与关键基础设施附近交火。",
          "冲突推高能源与航运风险溢价，国际社会呼吁保持克制并通过对话解决分歧。",
          "东澜外交部表示，主张尊重各国主权与领土完整，反对单边制裁与火上浇油，愿为停火止战发挥建设性作用。"],
        facts: [{ k: "交战方", v: pw.a.name + " / " + pw.b.name }, { k: "状态", v: "战事持续" }]
      });
      made++;
    } else if ((wars.length || sanc.length) && r() < 0.75) {
      var wco = wars.length ? wars[0] : sanc[0];
      addFeed(G, D, y, m, {
        k: "conflict", co: wco.id, coName: wco.name, imp: 2, place: wco.capital,
        title: wars.length ? ("国际冲突：" + wars[0].name + "战事持续，地区安全与供应链承压") : ("国际冲突：制裁与反制升级，" + sanc[0].name + "相关贸易受限"),
        sub: "进行中战事 " + wars.length + " 场、制裁涉及 " + sanc.length + " 国；油价与航运风险溢价上升",
        body: [wars.length ? (wars[0].name + "方向战事仍在持续，双方在边境与关键基础设施附近交火。") : (sanc[0].name + "与相关国家相互加码制裁，贸易与投资限制扩大。"),
          "冲突推高能源与航运风险溢价，国际社会呼吁保持克制并通过对话解决分歧。",
          "东澜外交部表示，主张尊重各国主权与领土完整，反对单边制裁与火上浇油。"],
        facts: [{ k: "战事", v: wars.length + " 场" }, { k: "制裁", v: sanc.length + " 国" }]
      });
      made++;
    } else if (cands.length && (fin(W.tension, 0) >= 22 || r() < 0.5)) {
      /* 无大规模战事时的地区摩擦与外交争端（真实取自关系最低的国家） */
      var lowC = cands.slice().sort(function (a, b) { return a.c.rel - b.c.rel; })[0];
      if (lowC && lowC.c.rel < 55) {
        addFeed(G, D, y, m, {
          k: "conflict", co: lowC.co.id, coName: lowC.co.name, imp: 1, place: lowC.co.capital,
          title: "国际冲突与摩擦：" + lowC.co.name + "在争议海域与边境动作频频，双边关系偏紧",
          sub: "双边关系 " + Math.round(lowC.c.rel) + "；地区安全形势与航运风险受到关注",
          body: [lowC.co.name + "近期在争议海域与边境地带加强活动，与周边国家摩擦增多，地区紧张态势受到关注。",
            "分析人士指出，摩擦升级可能影响能源运输与地区供应链稳定，推高风险溢价。",
            "东澜外交部呼吁有关各方保持克制，通过对话协商解决分歧。"],
          facts: [{ k: "国家", v: lowC.co.name }, { k: "双边关系", v: Math.round(lowC.c.rel) }]
        });
        made++;
      }
    }
    /* 9) 国际文化交流 */
    if (r() < 0.45) {
      var cc = pickCo(50, 101);
      var kinds = ["文化年", "艺术展", "电影节", "联合申遗", "青年交流营", "图书互译计划"];
      var kd = kinds[Math.floor(r() * kinds.length)];
      if (I && cc) cc.c.rel = clamp(cc.c.rel + 1.5, 0, 100);
      addFeed(G, D, y, m, {
        k: "culture", co: cc ? cc.co.id : "", coName: cc ? cc.co.name : "", imp: 1, place: cc ? cc.co.capital : "中京市",
        title: "国际文化交流：" + (cc ? ("东澜与" + cc.co.name + "互办" + kd) : ("多国" + kd + "在东澜开幕")),
        sub: "文艺团体、普通市民与青年志愿者广泛参与，带动文旅与民间往来",
        body: [cc ? ("东澜与" + cc.co.name + "共同举办" + kd + "，双方文艺团体互访演出并开展艺术展览。") : (kd + "在东澜多个城市开幕，来自多国的艺术家与市民参与。"),
          "活动期间还将举办青年交流营、图书互译与城市文化体验，普通市民和志愿者成为参与主体。",
          "文化界人士认为，民间交流有助于增进相互理解，也为双边关系积累社会基础。"],
        facts: [{ k: "形式", v: kd }, { k: "伙伴", v: cc ? cc.co.name : "多国" }]
      });
      made++;
      try { if (HX.culture && HX.culture.intlExchange) HX.culture.intlExchange(G, { country: cc ? cc.co.name : "多国", form: kd, y: y, m: m }); } catch (eC) { }
    }
    /* 10) 汇率剧烈波动事件（真实阈值触发） */
    var tr = fxTrend(D);
    if (tr.d <= -1.2 || tr.d >= 1.2) {
      addFeed(G, D, y, m, {
        k: "econ", imp: 2, place: "中京市", dx: "fx",
        title: "东元汇率指数本月" + tr.txt + " " + Math.abs(tr.d).toFixed(2) + " 点，报 " + r2(D.fx.v),
        sub: "进口成本与出口订单价格同步调整，沿海贸易省份经济面随之波动",
        body: ["东元汇率指数本月" + tr.txt + "，报 " + r2(D.fx.v) + "，创近月较大波动。",
          "汇率变化直接影响进口原材料成本与出口报价：贬值利于出口但推高进口成本，升值则相反。",
          "金融与商务部门表示将密切监测跨境资金流动，必要时采取措施稳定市场预期。"],
        facts: [{ k: "汇率指数", v: r2(D.fx.v) }, { k: "月度变动", v: tr.d }]
      });
      made++;
      try { applyProvEcon(G, tr.d / 100, "fxe"); } catch (eF) { }
      if (tr.d <= -1.8) pushPolicy(G, D, y, m, ym, "研究应对东元汇率波动，稳定外贸与外资预期");
    }
    /* 重大外部冲击入政策议题 */
    if (W.shock || (wars.length >= 2)) {
      pushPolicy(G, D, y, m, ym, "研究国际形势变化对能源、供应链与外贸的影响");
    }
    return made;
  }

  function monthTick(G, c) {
    G = G || G_(); if (!G) return null;
    var D = ensure(G); if (!D) return null;
    var y = fin(c && c.year, G.year), m = fin(c && c.month, G.month), ym = ymOf(y, m);
    if (D.ym === ym) return D;
    D.ym = ym;
    var I = intlOf(G);
    var r = rng(String(fin(G.seed, 1)) + "|dip|" + ym);
    try { stepFx(G, D, I, y, m, ym, r); } catch (e1) { }
    try { genFeed(G, D, I, y, m, ym, r); } catch (e2) { }
    try { if (D.feed.length > 30) D.feed = D.feed.slice(D.feed.length - 30); } catch (e3) { }
    try { if (D.log.length > 20) D.log = D.log.slice(D.log.length - 20); } catch (e4) { }
    return D;
  }

  /* ============================================================
     四、玩家参与（按职务权限）
     ============================================================ */
  var ACT_DEF = {
    attend: { n: "出席并发言", desc: "出席国际会议或外事活动并发表讲话，提升威望与政绩", cost: 2, lvl: 3 },
    promote: { n: "出席经贸推介会", desc: "向外资与外商推介本地产业，带动经贸与口碑", cost: 2, lvl: 2 },
    exchange: { n: "出席文化交流活动", desc: "出席国际文化交流，促进民间往来", cost: 1, lvl: 2 },
    brief: { n: "召开形势通气会", desc: "就涉外经济与安全形势向社会通报，稳定预期", cost: 2, lvl: 4 }
  };
  function actsFor(G, ev) {
    var out = []; if (!ev) return out;
    var lv = lvlOf(G);
    function add(k) {
      var a = ACT_DEF[k]; if (!a) return;
      var ok = lv >= a.lvl && !ev.acted;
      out.push({ k: k, n: a.n, desc: a.desc, cost: a.cost, ok: ok, why: ev.acted ? "已办理过" : (lv < a.lvl ? "需" + LV_N[a.lvl] + "及以上职权" : "") });
    }
    if (ev.k === "summit" || ev.k === "visit") add("attend");
    if (ev.k === "trade" || ev.k === "invest") add("promote");
    if (ev.k === "culture" || ev.k === "tech") add("exchange");
    if (ev.k === "econ" || ev.k === "conflict") add("brief");
    return out;
  }
  function act(G, id, k) {
    G = G || G_(); if (!G) return { ok: false, msg: "未开局" };
    var D = ensure(G), a = ACT_DEF[k];
    if (!D || !a) return { ok: false, msg: "未知动作" };
    var ev = null;
    for (var i = D.feed.length - 1; i >= 0; i--) if (D.feed[i] && D.feed[i].id === id) { ev = D.feed[i]; break; }
    if (!ev) return { ok: false, msg: "没有这条国际动态" };
    if (ev.acted) return { ok: false, msg: "该动态已办理过" };
    if (lvlOf(G) < a.lvl) return { ok: false, msg: "需" + LV_N[a.lvl] + "及以上职权才能「" + a.n + "」" };
    if (fin(G.energy, 0) < a.cost) return { ok: false, msg: "精力不足：该动作需 " + a.cost + " 精力" };
    G.energy = clamp(fin(G.energy, 0) - a.cost, 0, 100);
    ev.acted = k; D.stat.actsN++;
    var I = intlOf(G), y = fin(G.year, 0), m = fin(G.month, 1);
    if (I) {
      if (k === "attend") I.own.prestige = clamp(fin(I.own.prestige, 40) + 2, 0, 100);
      if (k === "promote" && ev.co && I.c[ev.co]) I.c[ev.co].rel = clamp(I.c[ev.co].rel + 2, 0, 100);
      if (k === "exchange" && ev.co && I.c[ev.co]) I.c[ev.co].rel = clamp(I.c[ev.co].rel + 1.5, 0, 100);
    }
    try {
      if (typeof root.applyFx === "function") {
        if (k === "attend") root.applyFx({ achievement: [1, 2], popularity: [1, 2] }, { range: function (a2, b2) { return Math.round((fin(a2, 0) + fin(b2, 0)) / 2); } });
        if (k === "promote") root.applyFx({ achievement: [1, 1], popularity: [1, 2] }, { range: function (a2, b2) { return Math.round((fin(a2, 0) + fin(b2, 0)) / 2); } });
        if (k === "exchange") root.applyFx({ popularity: [1, 1] }, { range: function (a2, b2) { return Math.round((fin(a2, 0) + fin(b2, 0)) / 2); } });
        if (k === "brief") root.applyFx({ trust: [1, 2], popularity: [1, 1] }, { range: function (a2, b2) { return Math.round((fin(a2, 0) + fin(b2, 0)) / 2); } });
      }
    } catch (eF) { }
    try {
      if (HX.news && HX.news.add) {
        HX.news.add(G, {
          cat: "intl", title: "我出席「" + ev.title.slice(0, 22) + "」相关活动并" + a.n, sub: a.desc,
          body: ["在「" + ev.title + "」期间，我按职责" + a.n + "，同与会各方就经贸合作与人文交流交换意见。", "有关方面表示，将进一步用好国际平台，服务本地经济社会发展。"],
          outlet: "hqss", year: absOf(G, y), month: m, place: ev.place || "中京市", related: ev.co ? { country: ev.co } : {},
          eventKey: "dipact:" + ev.id, importance: 2, facts: [{ k: "动态", v: ev.catN }, { k: "动作", v: a.n }]
        });
        D.stat.newsN++;
      }
    } catch (eN) { }
    logD(D, y, m, "你办理：" + a.n + "（" + ev.title.slice(0, 24) + "）");
    try { if (typeof root.pushLog === "function") root.pushLog(dateTxt(G, y, m) + " " + a.n + "：" + ev.title.slice(0, 30), "good"); } catch (eL) { }
    return { ok: true, msg: "已办理：" + a.n + "（耗 " + a.cost + " 精力）" };
  }
  function actDom(id, k) {
    var G = G_(); if (!G) return null;
    var r = act(G, id, k);
    try { if (typeof root.save === "function") root.save(); } catch (e) { }
    try { if (typeof root.render === "function") root.render(); } catch (e2) { }
    return r;
  }

  /* ============================================================
     五、查询与视图
     ============================================================ */
  function feedOf(G, opt) {
    var D = ensure(G); if (!D) return [];
    var list = D.feed.slice().reverse();
    if (opt && opt.k) list = list.filter(function (x) { return x && x.k === opt.k; });
    if (opt && opt.limit) list = list.slice(0, opt.limit);
    return list;
  }
  function overviewOf(G) {
    G = G || G_; var D = ensure(G); if (!D) return null;
    var I = intlOf(G), C = (HX.intlSim && HX.intlSim.C) || [];
    var partners = [];
    if (I) {
      for (var i = 0; i < C.length; i++) {
        var c = I.c[C[i].id]; if (!c) continue;
        partners.push({ id: C[i].id, name: C[i].name, rel: Math.round(c.rel), gdp: c.gdp, treaties: c.treaties, war: !!(c.war && c.war.status === "ongoing"), sanction: !!c.sanction, sanctionBy: !!c.sanctionBy });
      }
      partners.sort(function (a, b) { return b.rel - a.rel; });
    }
    return {
      ym: D.ym, fx: D.fx.v, trend: fxTrend(D), fxHist: D.fx.hist.slice(-12),
      stat: { leaderN: D.stat.leaderN, visitN: D.stat.visitN, summitN: D.stat.summitN, tradeN: D.stat.tradeN, investN: D.stat.investN, econN: D.stat.econN, techN: D.stat.techN, conflictN: D.stat.conflictN, cultN: D.stat.cultN, newsN: D.stat.newsN, actsN: D.stat.actsN, policyN: D.stat.policyN, fxWeak: D.stat.fxWeak, fxStrong: D.stat.fxStrong, tradeLast: fin(D.stat.tradeLast, 0) },
      partners: partners.slice(0, 10),
      climate: I && I.climate ? I.climate : null,
      own: I && I.own ? { prestige: Math.round(fin(I.own.prestige, 40)), tech: Math.round(fin(I.own.tech, 60)), rank: I.own.rank || 0 } : null,
      feed: feedOf(G, { limit: 8 }), log: D.log.slice(0, 8)
    };
  }
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var D = ensure(G); if (!D) return ["HX.diplomacy 未就绪"];
      if (D.feed.length > 30) flags.push("动态超上限：" + D.feed.length);
      if (D.log.length > 20) flags.push("日志超上限：" + D.log.length);
      if (D.fx.hist.length > 24) flags.push("汇率历史超上限：" + D.fx.hist.length);
      if (!(D.fx.v >= 60 && D.fx.v <= 140)) flags.push("汇率指数越界：" + D.fx.v);
      var seen = {};
      D.feed.forEach(function (x) {
        if (!x || !x.id) { flags.push("动态缺 ID"); return; }
        if (seen[x.id]) flags.push("动态重复：" + x.id); seen[x.id] = 1;
        if (!CAT_N[x.k]) flags.push("未知动态类别：" + x.k);
        if (!(x.imp >= 1 && x.imp <= 3)) flags.push("重要度越界：" + x.id);
      });
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  /* ============================================================
     六、界面（G.screen === "dip"）
     ============================================================ */
  function injectCss() {
    if (root.document && root.document.getElementById("dp-css")) return;
    if (!root.document || !root.document.head) return;
    var st = root.document.createElement("style"); st.id = "dp-css";
    st.textContent = ""
      + ".dp-wrap{max-width:1120px;margin:0 auto;padding:0 2px}"
      + ".dp-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}"
      + ".dp-tab{min-height:44px;padding:0 14px;border:1px solid var(--line-2,#d8d2c4);border-radius:8px;background:var(--paper-2,#f7f3ea);color:var(--ink-2,#4a4438);font-size:13px;cursor:pointer}"
      + ".dp-tab.on{background:var(--ink,#2f2a22);color:var(--paper,#fffdf6);border-color:var(--ink,#2f2a22)}"
      + ".dp-panel{border:1px solid var(--line-2,#d8d2c4);border-radius:10px;background:var(--paper,#fffdf6);padding:12px;margin-bottom:10px}"
      + ".dp-h{font-size:14px;font-weight:600;margin:0 0 6px}"
      + ".dp-row{border:1px solid var(--line-2,#e3dccb);border-radius:8px;background:var(--paper-2,#fbf8f0);padding:9px 11px;margin-bottom:8px}"
      + ".dp-t{font-size:13.5px;font-weight:600;color:var(--ink,#2f2a22);line-height:1.5}"
      + ".dp-meta{font-size:12px;color:var(--ink-3,#6b6455);line-height:1.65;margin-top:3px}"
      + ".dp-badge{display:inline-block;padding:1px 6px;border-radius:6px;font-size:11px;background:var(--paper-3,#efe9dc);color:var(--ink-2,#4a4438);margin-right:4px}"
      + ".dp-badge.ok{background:#dcefe0;color:#25603a}.dp-badge.bad{background:#f7dcdc;color:#9a2b2b}.dp-badge.warn{background:#fbe9d7;color:#9a4a1e}"
      + ".dp-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}"
      + ".dp-kpi{border:1px solid var(--line-2,#d8d2c4);border-radius:8px;background:var(--paper,#fffdf6);padding:8px 10px}"
      + ".dp-kpi span{display:block;font-size:11px;color:var(--ink-3,#6b6455)}.dp-kpi b{display:block;font-size:15px;margin-top:3px}"
      + ".dp-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}"
      + ".dp-btn{min-height:44px;padding:0 12px;border:1px solid var(--ink,#2f2a22);border-radius:8px;background:var(--ink,#2f2a22);color:var(--paper,#fffdf6);font-size:12.5px;cursor:pointer}"
      + ".dp-btn[disabled]{opacity:.45;cursor:not-allowed}"
      + ".dp-note{font-size:11.5px;color:var(--ink-3,#6b6455);line-height:1.5}"
      + ".dp-tbl{width:100%;border-collapse:collapse;font-size:12px}"
      + ".dp-tbl th{text-align:left;padding:5px 6px;border-bottom:1px solid var(--line-2,#d8d2c4);color:var(--ink-3,#6b6455);white-space:nowrap}"
      + ".dp-tbl td{padding:5px 6px;border-bottom:1px dashed var(--line-2,#e3dccb)}"
      + ".dp-scroll{overflow-x:auto}"
      + ".dp-empty{font-size:12.5px;color:var(--ink-3,#6b6455);padding:8px 0}"
      + "@media (max-width:760px){.dp-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.dp-panel{padding:10px}}";
    (root.document.head || root.document.documentElement).appendChild(st);
    try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
  }
  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var D = ensure(G);
    if (opts && opts.tab) D.ui.tab = opts.tab;
    if (typeof root.openScreen === "function") root.openScreen("dip");
    else { G.screen = "dip"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function setTab(tab) {
    var G = G_(); if (!G) return; var D = ensure(G);
    D.ui.tab = tab;
    if (typeof root.render === "function") root.render();
  }
  function canBack() { return false; }
  function back() { return false; }
  function onPop() { if (typeof root.closeScreen === "function") root.closeScreen(); }

  function feedTab(G, D) {
    var h = '<div class="dp-panel"><h3 class="dp-h">本月国际动态（' + esc(dateTxt(G, fin(G.year, 1), fin(G.month, 1))) + '）</h3>';
    var curYm = ymOf(fin(G.year, 0), fin(G.month, 1));
    var list = D.feed.slice().reverse().filter(function (x) { return x && x.ym === curYm; });
    if (!list.length) list = D.feed.slice(-4).reverse();
    if (!list.length) h += '<div class="dp-empty">尚无国际动态记录，推进月份后自动生成。</div>';
    list.forEach(function (ev) {
      var acts = actsFor(G, ev);
      h += '<div class="dp-row"><div class="dp-t"><span class="dp-badge">' + esc(ev.catN) + '</span>' + esc(ev.title) + '</div>'
        + '<div class="dp-meta">' + esc(ev.sub) + '</div>'
        + '<div class="dp-meta">' + (ev.body || []).map(esc).join(" ") + '</div>'
        + (ev.facts && ev.facts.length ? '<div class="dp-meta">' + ev.facts.map(function (f) { return esc(f.k + "：" + f.v); }).join(" · ") + '</div>' : "")
        + (ev.acted ? '<div class="dp-meta"><span class="dp-badge ok">已办理</span></div>' : "");
      if (acts.length) {
        h += '<div class="dp-acts">' + acts.map(function (a) {
          return '<button class="dp-btn" ' + (a.ok ? 'onclick="HX.diplomacy.actDom(\'' + ev.id + '\',\'' + a.k + '\')"' : 'disabled title="' + esc(a.why) + '"') + '>' + esc(a.n) + ' · ' + a.cost + ' 精力' + (a.ok ? "" : "（" + esc(a.why) + "）") + '</button>';
        }).join("") + '</div>';
      }
      h += '</div>';
    });
    h += '</div>';
    if (D.log.length) {
      h += '<div class="dp-panel"><h3 class="dp-h">近期国际事务日志</h3>' + D.log.slice(0, 10).map(function (x) {
        return '<div class="dp-meta">' + esc(dateTxt(G, x.y, x.m) + " · " + x.t) + '</div>';
      }).join("") + '</div>';
    }
    return h;
  }
  function summaryTab(G, D) {
    var o = overviewOf(G), st = o.stat;
    var V = HX.viz || null;
    var h = "";
    if (V) {
      h += V.stats([
        { n: "东元汇率指数", v: r2(o.fx) + " · " + o.trend.txt, s: "汇率显著波动 弱/强 " + st.fxWeak + "/" + st.fxStrong },
        { n: "本月进出口", v: st.tradeLast + " 亿元", s: "外汇与贸易联动" },
        { n: "外交访问 / 国际会议", v: st.visitN + " / " + st.summitN, s: "出访、峰会与多边活动" },
        { n: "领导人更替 / 国际冲突", v: st.leaderN + " / " + st.conflictN, s: "对外口径随之同步" }
      ]);
      h += V.stats([
        { n: "国际科技合作 / 文化交流", v: st.techN + " / " + st.cultN, s: "带动科技指数与民心相通" },
        { n: "投资 / 经济波动动态", v: st.investN + " / " + st.econN, s: "外资净流与全球景气" },
        { n: "玩家外事办理 / 政策议题", v: st.actsN + " / " + st.policyN, s: "按职级参与外事" },
        { n: "本国威望 / 科技 / 排名", v: (o.own ? o.own.prestige : "—") + " / " + (o.own ? o.own.tech : "—") + " / " + (o.own && o.own.rank ? "第 " + o.own.rank : "—"), s: "国际地位" }
      ]);
    } else {
      h += '<div class="dp-kpis">'
        + '<div class="dp-kpi"><span>东元汇率指数</span><b>' + r2(o.fx) + ' · ' + esc(o.trend.txt) + '</b></div>'
        + '<div class="dp-kpi"><span>本月进出口</span><b>' + st.tradeLast + ' 亿元</b></div>'
        + '<div class="dp-kpi"><span>外交访问 / 国际会议</span><b>' + st.visitN + " / " + st.summitN + '</b></div>'
        + '<div class="dp-kpi"><span>领导人更替 / 国际冲突</span><b>' + st.leaderN + " / " + st.conflictN + '</b></div></div>';
    }
    if (o.partners.length) {
      h += '<div class="dp-panel"><h3 class="dp-h">主要国家关系（按双边关系排序）</h3>';
      if (V) {
        h += '<div style="margin-bottom:8px">' + V.bars(o.partners.slice(0, 8).map(function (p, i) {
          return { n: p.name, v: Math.max(0, p.rel), t: p.rel + (p.war ? " · 交战" : (p.sanction ? " · 已制裁" : "")), c: p.war ? "#9a2b2b" : (p.sanction ? "#b4552d" : V.pal[i % V.pal.length]) };
        }), { max: 100, unit: "" }) + "</div>";
      }
      h += '<div class="dp-scroll"><table class="dp-tbl"><thead><tr><th>国家</th><th>关系</th><th>协定</th><th>状态</th></tr></thead><tbody>';
      o.partners.forEach(function (p) {
        var tr = [];
        if (p.treaties && p.treaties.trade) tr.push("贸易");
        if (p.treaties && p.treaties.invest) tr.push("投资");
        if (p.treaties && p.treaties.tech) tr.push("科技");
        if (p.treaties && p.treaties.energy) tr.push("能源");
        h += '<tr><td>' + esc(p.name) + '</td><td>' + p.rel + '</td><td>' + esc(tr.join("、") || "—") + '</td><td>' + (p.war ? '<span class="dp-badge bad">交战</span>' : (p.sanction ? '<span class="dp-badge warn">已制裁</span>' : (p.sanctionBy ? '<span class="dp-badge warn">被制裁</span>' : '<span class="dp-badge ok">正常</span>'))) + '</td></tr>';
      });
      h += '</tbody></table></div></div>';
    }
    return h;
  }
  function fxTab(G, D) {
    var o = overviewOf(G), cl = o.climate || {}, h = "";
    var V = HX.viz || null;
    var hist = D.fx.hist.slice(-12);
    h += '<div class="dp-panel"><h3 class="dp-h">东元汇率指数走势（近 ' + hist.length + ' 期）</h3>';
    if (hist.length >= 2 && V) {
      var vs = hist.map(function (x) { return x.v; });
      var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
      h += V.line(vs, { color: "#3f6ea8", label: "东元汇率指数", w: 320, h: 92, l0: esc(hist[0].m + "月"), l1: esc(hist[hist.length - 1].m + "月"), l0v: vs[0], l1v: vs[vs.length - 1], min: mn - 0.5, max: mx + 0.5, d: 1, unit: "" })
        + '<div class="dp-meta">区间最低 ' + r1(mn) + ' · 最高 ' + r1(mx) + ' · 当前 ' + r2(o.fx) + '（' + esc(o.trend.txt) + '）</div>';
    } else if (hist.length) {
      h += '<div class="dp-meta">' + hist.map(function (x) { return x.m + "月 " + r1(x.v); }).join(" · ") + '</div>';
    } else h += '<div class="dp-empty">尚无汇率记录。</div>';
    h += '<div class="dp-meta">汇率指数由贸易与投资顺差、制裁与战争拖累、油价与全球景气、本国威望与均值回归逐月推导；剧烈波动会传导至沿海贸易省份经济面，并在必要时进入政务院会议议题。</div></div>';
    h += '<div class="dp-panel"><h3 class="dp-h">全球宏观经济环境</h3>';
    if (V) {
      h += V.stats([
        { n: "全球景气", v: r1(fin(cl.net, 0)), s: "综合拉动减去拖累" },
        { n: "贸易 / 投资拉动", v: r2(fin(cl.trade, 0)) + " / " + r2(fin(cl.invest, 0)), s: "进出口与外资" },
        { n: "科技 / 能源", v: r2(fin(cl.tech, 0)) + " / " + r1(fin(cl.energy, 0)), s: "技术合作与油价" },
        { n: "制裁 / 战争成本", v: r2(fin(cl.sancCost, 0)) + " / " + r2(fin(cl.warCost, 0)), s: "外资净流 " + r2(fin(cl.fdi, 0)) }
      ]);
    } else {
      h += '<div class="dp-kpis">'
        + '<div class="dp-kpi"><span>全球景气</span><b>' + r1(fin(cl.net, 0)) + '</b></div>'
        + '<div class="dp-kpi"><span>贸易 / 投资 / 科技拉动</span><b>' + r2(fin(cl.trade, 0)) + " / " + r2(fin(cl.invest, 0)) + " / " + r2(fin(cl.tech, 0)) + '</b></div>'
        + '<div class="dp-kpi"><span>制裁成本 / 战争成本</span><b>' + r2(fin(cl.sancCost, 0)) + " / " + r2(fin(cl.warCost, 0)) + '</b></div>'
        + '<div class="dp-kpi"><span>能源价格 / 外资净流</span><b>' + r1(fin(cl.energy, 0)) + " / " + r2(fin(cl.fdi, 0)) + '</b></div></div>';
    }
    h += '<div class="dp-meta">本国威望 ' + (o.own ? o.own.prestige : "—") + ' · 科技指数 ' + (o.own ? o.own.tech : "—") + ' · 世界排名 ' + (o.own && o.own.rank ? "第 " + o.own.rank + " 位" : "—") + '</div></div>';
    return h;
  }
  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var D = ensure(G);
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("外交与国际动态", "国际动态 · 外交与经贸 · 外汇与全球波动", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var tabs = [["feed", "国际动态"], ["summary", "外交与经贸"], ["fx", "外汇与全球波动"]];
    var body = '<div class="dp-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="dp-tab' + (D.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (D.ui.tab === t[0]) + '" onclick="HX.diplomacy.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
    if (D.ui.tab === "summary") body += summaryTab(G, D);
    else if (D.ui.tab === "fx") body += fxTab(G, D);
    else body += feedTab(G, D);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="dp-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     七、调度（HX.wtime provider）
     ============================================================ */
  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        out.push({
          key: "dip:month:" + Y + ":" + mm, at: ms(Y, mm, 5, 6, 0),
          label: Y + "年" + mm + "月国际动态与外交",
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

  HX.diplomacy = {
    ensure: ensure, monthTick: monthTick, feedOf: feedOf, overviewOf: overviewOf, fxTrend: fxTrend,
    actsFor: actsFor, act: act, actDom: actDom, lvlOf: lvlOf,
    open: open, setTab: setTab, canBack: canBack, back: back, onPop: onPop, screenHtml: screenHtml,
    selfTest: selfTest, CAT_N: CAT_N, CAT_ORDER: CAT_ORDER, ACT_DEF: ACT_DEF,
    _stepFx: stepFx, _genFeed: genFeed, _applyProvEcon: applyProvEcon, _pushPolicy: pushPolicy
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
