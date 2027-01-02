(function (root) {
  "use strict";
  /* HX.econ —— 真实经济运行：企业生命周期（成立→招聘→生产→扩张→融资→投资→盈利/亏损→重组/破产/被收购）、
     企业管理层与经营目标（NPC 自主经营，不依赖玩家）、经济周期与产业差异化传导、银行坏账与信贷、
     定期统计发布总线（月度经济运行 / 季度经济数据 / 年度统计公报 / 地方统计报告 / 行业专题报告）、
     大型企业破产八环连锁与六个月后追踪（世界生态升级 阶段四）
     原则：
     1) 不重写 HX.economy / HX.macro：只挂既有企业池、省账本、宏观账本，读真实字段生成统计与新闻；
     2) 统计口径与内部账本同源：GDP 增速来自省 GDP 账本同比、企业营收增速来自企业营收账本同比，
        杜绝「新闻公布增长而内部数据下降」（D-05）；
     3) 企业有自己的管理层 NPC 与年度经营目标，融资/招聘/裁员/重组/被收购由企业自身经营状态驱动；
     4) 破产连锁八环：失业→上下游→地方税收→银行坏账→周边商业→政府安置→媒体与问责→六个月后追踪，
        每环落到真实字段/台账/新闻/政府议题，有后续；
     5) 存档有界：月度序列 48、统计发布 30、连锁 14、银行史 24、产业转移 12、人生事件 100。 */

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
  function absY(G, y) {
    var v = fin(y, 0);
    if (v >= 1900) return v;
    try { if (typeof root.absYearOf === "function") return root.absYearOf(v); } catch (e) { }
    return fin(G && G.startYear, 2000) + v - 1;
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
  function fmtWan(v) {
    v = Math.round(fin(v, 0));
    var a = Math.abs(v);
    if (a >= 10000) return (Math.round(v / 1000) / 10) + " 亿元";
    return v + " 万元";
  }
  function fmtYi(v) { return (Math.round(fin(v, 0) * 10) / 10).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 亿元"; }
  function pct(v) { var x = r1(fin(v, 0) * 100); return (x >= 0 ? "+" : "") + x + "%"; }

  /* ============================================================
     一、行业敏感度（不同产业对周期/政策/市场/原料价格反应不同）
     ============================================================ */
  var INDS = ["manufacture", "service", "agri", "energy", "tech"];
  var IND_N = { manufacture: "制造", service: "服务", agri: "农业", energy: "能源", tech: "科技" };
  var SENS = {
    manufacture: { cycle: 0.9, inv: 0.9, cons: 0.25, raw: "build", risk: 1.0, note: "看投资与订单：基建与出口一冷一热都先传到车间" },
    service: { cycle: 0.55, inv: 0.15, cons: 1.0, raw: "light", risk: 0.8, note: "看居民消费与客流：节假日与收入预期影响最直接" },
    agri: { cycle: 0.35, inv: 0.10, cons: 0.6, raw: "food", risk: 1.3, note: "看粮价与农资成本：周期波动小，但抗风险能力最弱" },
    energy: { cycle: 0.8, inv: 0.5, cons: 0.3, raw: "energy", risk: 1.2, note: "看能源价格与工业开工：价格上行时利润弹性最大" },
    tech: { cycle: 1.15, inv: 0.45, cons: 0.2, raw: "equip", risk: 1.4, note: "看融资环境与外部需求：信贷一紧最先收缩" }
  };
  var GOAL_NAME = { open: "建成投产", expand: "扩产增收", margin: "稳定利润率", turn: "扭亏为盈" };
  var STAGE_N = { new: "筹建", growing: "成长", mature: "成熟", declining: "收缩", bankrupt: "破产", merged: "被收购" };
  var STEP_N = ["企业破产·职工失业", "上下游企业受波及", "地方税收下降", "银行坏账风险上升", "周边商业受影响", "政府协调职工安置", "媒体持续报道·领导可能被问责", "破产六个月后追踪"];
  var STEP_OFF = [0, 1, 2, 3, 4, 4, 5, 6];

  /* ============================================================
     二、状态
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var E = G.wsim.econ;
    if (!E || typeof E !== "object" || Array.isArray(E)) E = G.wsim.econ = {};
    if (typeof E.seq !== "number" || isNaN(E.seq)) E.seq = 0;
    if (typeof E.ym !== "number" || isNaN(E.ym)) E.ym = 0;
    if (!Array.isArray(E.series)) E.series = [];
    if (!Array.isArray(E.releases)) E.releases = [];
    if (!E.relCnt || typeof E.relCnt !== "object" || Array.isArray(E.relCnt)) E.relCnt = {};
    ["mon", "q", "year", "local", "ind"].forEach(function (k) { if (typeof E.relCnt[k] !== "number" || isNaN(E.relCnt[k])) E.relCnt[k] = 0; });
    if (!Array.isArray(E.chains)) E.chains = [];
    if (!Array.isArray(E.lifeLog)) E.lifeLog = [];
    if (!Array.isArray(E.transfers)) E.transfers = [];
    if (!E.bank || typeof E.bank !== "object" || Array.isArray(E.bank)) E.bank = {};
    if (typeof E.bank.nplRatio !== "number" || isNaN(E.bank.nplRatio)) E.bank.nplRatio = 0;
    if (typeof E.bank.creditGrowth !== "number" || isNaN(E.bank.creditGrowth)) E.bank.creditGrowth = 0;
    if (typeof E.bank.creditTight !== "boolean") E.bank.creditTight = false;
    if (!Array.isArray(E.bankHist)) E.bankHist = [];
    if (!Array.isArray(E.events)) E.events = [];
    if (!Array.isArray(E.yearAgg)) E.yearAgg = [];
    if (!E.provGdp || typeof E.provGdp !== "object" || Array.isArray(E.provGdp)) E.provGdp = {};
    if (!E.provYoy || typeof E.provYoy !== "object" || Array.isArray(E.provYoy)) E.provYoy = {};
    if (!E.provInd || typeof E.provInd !== "object" || Array.isArray(E.provInd)) E.provInd = {};
    if (!E.prevProvInd || typeof E.prevProvInd !== "object" || Array.isArray(E.prevProvInd)) E.prevProvInd = null;
    if (!E.indSnap || typeof E.indSnap !== "object" || Array.isArray(E.indSnap)) E.indSnap = {};
    if (!E.indPrev || typeof E.indPrev !== "object" || Array.isArray(E.indPrev)) E.indPrev = null;
    if (!E.tilt || typeof E.tilt !== "object" || Array.isArray(E.tilt)) E.tilt = {};
    if (!E.mood || typeof E.mood !== "object" || Array.isArray(E.mood)) E.mood = null;
    if (!E.lastAnnual || typeof E.lastAnnual !== "object" || Array.isArray(E.lastAnnual)) E.lastAnnual = null;
    if (!E.stat || typeof E.stat !== "object" || Array.isArray(E.stat)) E.stat = {};
    ["months", "news", "chain", "restruct", "acquire", "fin", "hired", "laid", "goalsMet", "goalsSet"].forEach(function (k) {
      if (typeof E.stat[k] !== "number" || isNaN(E.stat[k])) E.stat[k] = 0;
    });
    if (!E.ui || typeof E.ui !== "object" || Array.isArray(E.ui)) E.ui = { tab: "overview", prov: "", chainId: "" };
    if (!E.ui.tab) E.ui.tab = "overview";
    if (!E.ui.prov) E.ui.prov = playerProv(G);
    if (typeof E.ui.chainId !== "string") E.ui.chainId = "";
    return E;
  }

  function pushEvent(E, ctx, type, prov, text) {
    E.events.push({ ym: ctx.ym, y: ctx.year, m: ctx.month, t: type, p: prov || "", x: String(text || "").slice(0, 180) });
    if (E.events.length > 40) E.events.shift();
  }
  function lifeLog(E, actY, prov, ent, act, txt) {
    E.lifeLog.push({ y: actY, p: prov || "", e: String(ent || "").slice(0, 20), k: act, x: String(txt || "").slice(0, 90) });
    if (E.lifeLog.length > 60) E.lifeLog.shift();
  }

  /* ============================================================
     三、企业管理层 NPC（确定性生成，不占存档）与经营目标
     ============================================================ */
  var SUR = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦许何吕施张孔曹严华金魏陶姜".split("");
  var GIV = ["明远", "建国", "志强", "海峰", "文华", "国栋", "晓东", "立新", "振华", "永康", "伟民", "卫东", "家豪", "俊杰", "思远", "德明", "长林", "春生", "学军", "振国", "立群", "新华", "子健", "嘉明", "守业", "承志", "亦农", "望舒", "景行", "维桢"];
  function nameOf(h) {
    var s = SUR[h % SUR.length];
    var g = GIV[(h >>> 8) % GIV.length];
    return s + g;
  }
  function mgmtOf(G, en) {
    if (!en) return null;
    var seed = String(fin(G && G.seed, 0)) + "|mg|" + String(en.id || en.name || "");
    var h1 = h32(seed), h2 = h32(seed + "|gm"), h3 = h32(seed + "|cfo");
    return {
      chair: nameOf(h1), gm: nameOf(h2), cfo: nameOf(h3),
      chairAge: 44 + (h1 % 18), gmAge: 38 + (h2 % 19), cfoAge: 35 + (h3 % 17),
      tenure: 1 + (h3 % 9)
    };
  }
  function goalName(k) { return GOAL_NAME[k] || k || "经营"; }
  function setGoal(G, en, year, ay) {
    var st = en.stage || "new";
    if (st === "new") en.goal = { k: "open", b: 0, p: 0 };
    else if (st === "growing") en.goal = { k: "expand", b: Math.max(1, Math.round(fin(en.revenue, 0))), p: 0 };
    else if (st === "mature") en.goal = { k: "margin", b: Math.max(1, Math.round(fin(en.revenue, 0))), p: 0 };
    else en.goal = { k: "turn", b: Math.max(1, Math.round(fin(en.revenue, 0))), p: 0 };
  }
  function goalProg(en) {
    var g = en.goal; if (!g) return 0;
    if (g.k === "open") return (en.stage && en.stage !== "new") ? 100 : 0;
    if (g.k === "expand") return g.b > 0 ? Math.round(clamp((fin(en.revenue, 0) / g.b - 1) / 0.08 * 100, 0, 100)) : 0;
    if (g.k === "margin") {
      var rev = fin(en.revenue, 0);
      return rev > 0 ? Math.round(clamp((fin(en.profit, 0) / rev * 100) / 6 * 100, 0, 100)) : 0;
    }
    var p = fin(en.profit, 0);
    if (p >= 0) return 100;
    return Math.round(clamp(50 + p / Math.max(fin(en.revenue, 0) * 0.05, 1) * 40, 0, 90));
  }
  function lcPush(en, text) {
    if (!Array.isArray(en.lc)) en.lc = [];
    en.lc.push(String(text || "").replace(/\s+/g, "").slice(0, 16));
    while (en.lc.length > 4) {
      var first = String(en.lc[0] || "");
      var keep = (first.indexOf("投产") >= 0 || first.indexOf("成立") >= 0) && en.lc.length <= 5;
      if (keep) break;
      var cut = (first.indexOf("投产") >= 0 || first.indexOf("成立") >= 0) ? 1 : 0;
      en.lc.splice(cut, 1);
    }
  }
  function syncEnts(G, E) {
    var ay = curAbsY(G), y = fin(G.year, 1);
    provRows(G).forEach(function (row) {
      (row.enterprises || []).forEach(function (en) {
        if (!en || typeof en !== "object") return;
        if (!Array.isArray(en.lc)) en.lc = [];
        if (!en.goal || typeof en.goal !== "object") setGoal(G, en, y, ay);
        if (en.fin && typeof en.fin !== "object") en.fin = { loan: 0 };
        if (typeof en.rateAdd !== "number" || isNaN(en.rateAdd)) delete en.rateAdd;
        if (typeof en.econGrow !== "number" || isNaN(en.econGrow)) en.econGrow = 0;
        if (typeof en.econRisk !== "number" || isNaN(en.econRisk)) en.econRisk = 0;
        if (!Number.isFinite(en.empPrev)) en.empPrev = fin(en.employees, 0);
      });
    });
  }

  /* ============================================================
     四、年度复盘（每年 1 月，读上一年度已结算账本）
     ============================================================ */
  function annualReview(G, E, c) {
    var actY = c.year - 1, ay = c.ay - 1, y = c.year;
    syncEnts(G, E);
    var prs = provRows(G);
    var agg = { y: actY, ay: ay, gdp: 0, entOut: 0, profit: 0, emp: 0, tax: 0, fiscal: 0, debt: 0, alive: 0, bankrupt: 0 };
    var indCur = {}, moodSum = {};
    INDS.forEach(function (k) { indCur[k] = { rev: 0, profit: 0, emp: 0, debt: 0, n: 0 }; moodSum[k] = { g: 0, r: 0, n: 0 }; });
    var Ebank = E.bank || {};
    var creditTight = !!Ebank.creditTight;

    prs.forEach(function (row) {
      var led = row.ledger || {};
      agg.gdp += fin(row.gdp, 0);
      agg.entOut += fin(led.enterpriseOutput, 0);
      agg.fiscal += fin(led.revenue, 0);
      var pg = fin(E.provGdp[row.name], 0);
      E.provYoy[row.name] = pg > 0 ? r3(fin(row.gdp, 0) / pg - 1) : 0;
      E.provGdp[row.name] = r1(fin(row.gdp, 0));
      var indRev = {};
      var ents = row.enterprises || [];
      for (var i = 0; i < ents.length; i++) {
        var en = ents[i];
        if (!en || typeof en !== "object") continue;
        if (en.status === "bankrupt") { agg.bankrupt++; continue; }
        if (en.status === "merged") {
          indRev[en.industry] = fin(indRev[en.industry], 0) + fin(en.revenue, 0);
          continue;
        }
        if (en.status && en.status !== "active") continue;
        var k = INDS.indexOf(en.industry) >= 0 ? en.industry : "service";
        var rev = fin(en.revenue, 0), prof = fin(en.profit, 0), emp = fin(en.employees, 0), debt = fin(en.debt, 0), tax = fin(en.tax, 0);
        agg.alive++; agg.profit += prof; agg.emp += emp; agg.tax += tax; agg.debt += debt;
        indCur[k].rev += rev; indCur[k].profit += prof; indCur[k].emp += emp; indCur[k].debt += debt; indCur[k].n++;
        moodSum[k].g += fin(en.econGrow, 0); moodSum[k].r += fin(en.econRisk, 0); moodSum[k].n++;
        indRev[en.industry] = fin(indRev[en.industry], 0) + rev;

        /* 生命周期年度节点：招聘/裁员/投产/盈亏 */
        var ep = fin(en.empPrev, emp);
        if (ep > 0 && emp > ep * 1.02) lcPush(en, ay + "招聘+" + Math.round(emp - ep));
        else if (ep > 0 && emp < ep * 0.97) lcPush(en, ay + "裁员-" + Math.round(ep - emp));
        en.empPrev = emp;
        if (en.stage === "growing" && fin(en.age, 0) === 1) lcPush(en, ay + "投产");
        if (fin(en.winY, 0) === 1) lcPush(en, ay + "盈利");
        if (fin(en.lossY, 0) === 1) lcPush(en, ay + "亏损");

        var rr = rngFrom(fin(G.seed, 0) + "|arev|" + String(en.id || en.name) + "|" + actY);

        /* 融资：成长且盈利的企业在信贷不紧时主动申请贷款扩产 */
        if (en.stage === "growing" && prof > 0 && !creditTight && rr() < 0.42) {
          var loan = Math.round(Math.max(50, fin(en.invest, 0) * (0.04 + rr() * 0.05)));
          if (loan > 0) {
            en.debt = Math.round(fin(en.debt, 0) + loan);
            if (!en.fin || typeof en.fin !== "object") en.fin = { loan: 0 };
            en.fin.loan = Math.round(fin(en.fin.loan, 0) + loan);
            E.stat.fin += loan;
            lcPush(en, ay + "融资" + (Math.round(loan / 100) / 10) + "亿");
            lifeLog(E, actY, row.name, en.name, "融资", en.name + "获得银行贷款 " + fmtWan(loan) + " 用于扩产");
          }
        }
        /* 重组：连续亏损、风险高企的收缩企业，自主实施债务重组 */
        if (en.stage === "declining" && fin(en.lossY, 0) >= 2 && fin(en.risk, 0) >= 60 && !en.rstY) {
          if (rr() < 0.5) {
            en.rstY = actY;
            en.debt = Math.round(fin(en.debt, 0) * 0.72);
            en.risk = clamp(fin(en.risk, 0) - 18, 0, 100);
            en.econGrow = clamp(fin(en.econGrow, 0) + 0.012, -0.035, 0.035);
            if (en.risk < 52) en.stage = "growing";
            lcPush(en, ay + "重组");
            E.stat.restruct++;
            lifeLog(E, actY, row.name, en.name, "重组", en.name + "实施债务重组，压降债务约 28%，管理层调整经营目标");
            if (rr() < 0.5) publish(G, E, {
              cat: "finance", col: "jingji", outlet: "cjgc",
              title: row.name + en.name + "实施债务重组：压降债务约 28%",
              sub: "连续亏损 " + fin(en.lossY, 0) + " 年后由企业管理层自主提出方案",
              importance: 2, noAlt: true, noVoice: true, noWatch: true,
              year: y, month: 1, day: 14, time: "10:00",
              eventKey: "econ:rst:" + String(en.id) + ":" + actY,
              facts: [{ k: "企业", v: en.name }, { k: "地区", v: row.name }, { k: "重组后债务", v: fmtWan(en.debt) }],
              body: [
                en.name + "因连续 " + fin(en.lossY, 0) + " 年亏损、经营风险偏高，经管理层与债权人协商启动债务重组，债务余额压降约 28%。",
                "企业表示将收缩低效业务、保留核心产线，并调整年度经营目标为扭亏为盈。"
              ]
            });
          }
        }
        /* 被收购：风险更高的收缩企业，被同省同业优势企业收购 */
        if (en.stage === "declining" && fin(en.lossY, 0) >= 2 && fin(en.risk, 0) >= 70 && !en.acqY) {
          var buyer = null, br = -1;
          for (var j = 0; j < ents.length; j++) {
            var b = ents[j];
            if (!b || b === en || b.id === en.id) continue;
            if (b.status !== "active" || b.industry !== en.industry) continue;
            if ((b.stage === "growing" || b.stage === "mature") && fin(b.profit, 0) > 0 && fin(b.revenue, 0) > rev * 1.4) {
              if (fin(b.revenue, 0) > br) { br = fin(b.revenue, 0); buyer = b; }
            }
          }
          if (buyer && rr() < 0.45) {
            en.acqY = actY;
            var te = fin(en.employees, 0), ti = fin(en.invest, 0), tr = fin(en.revenue, 0);
            en.status = "merged"; en.stage = "merged"; en.mergedYear = actY; en.mergedInto = buyer.id; en.mergedIntoName = buyer.name;
            en.employees = 0; en.tax = 0;
            buyer.employees = Math.round(fin(buyer.employees, 0) + te * 0.72);
            buyer.invest = Math.round(fin(buyer.invest, 0) + ti * 0.6);
            buyer.revenue = Math.round(fin(buyer.revenue, 0) + tr * 0.62);
            lcPush(en, ay + "被收购");
            lcPush(buyer, ay + "收购" + String(en.name).slice(0, 4));
            E.stat.acquire++;
            lifeLog(E, actY, row.name, en.name, "被收购", en.name + "被" + buyer.name + "收购，承接其约 72% 职工");
            publish(G, E, {
              cat: "finance", col: "jingji", outlet: "cjgc",
              title: buyer.name + "收购" + en.name + "：承接产能与约七成职工",
              sub: "同省同业整合，被收购企业连续 " + fin(en.lossY, 0) + " 年亏损",
              importance: 2, noAlt: true, noVoice: true, noWatch: true,
              year: y, month: 1, day: 15, time: "10:30",
              eventKey: "econ:mna:" + String(en.id) + ":" + actY,
              facts: [{ k: "收购方", v: buyer.name }, { k: "标的", v: en.name }, { k: "承接职工", v: Math.round(te * 0.72) + " 人" }],
              body: [
                buyer.name + "与" + en.name + "达成收购协议，" + en.name + "因连续亏损、债务压力较大退出经营，产能与约 72% 的职工并入收购方。",
                "收购方表示将保留原有生产线并逐步恢复产能，其余职工依法解除劳动合同并纳入再就业帮扶。"
              ]
            });
          }
        }
      }
      E.provInd[row.name] = indRev;
      /* 年度经营目标评价 */
      (row.enterprises || []).forEach(function (en) {
        if (!en || en.status !== "active" || !en.goal) return;
        en.goal.p = goalProg(en);
        E.stat.goalsSet++;
        if (en.goal.p >= 80) E.stat.goalsMet++;
        setGoal(G, en, y, ay);
        en.goal.p = goalProg(en);
      });
    });

    agg.profit = Math.round(agg.profit);
    agg.emp = Math.round(agg.emp);
    agg.tax = Math.round(agg.tax);
    agg.debt = Math.round(agg.debt);
    agg.entOut = Math.round(agg.entOut);
    agg.fiscal = Math.round(agg.fiscal);
    agg.gdp = r1(agg.gdp);
    var prev = E.yearAgg.length ? E.yearAgg[E.yearAgg.length - 1] : null;
    if (prev && prev.y !== actY - 1) prev = null;
    agg.gdpPrev = prev ? prev.gdp : 0;
    agg.gdpYoY = (prev && prev.gdp > 0) ? r3(agg.gdp / prev.gdp - 1) : 0;
    agg.entOutPrev = prev ? prev.entOut : 0;
    agg.entOutYoY = (prev && prev.entOut > 0) ? r3(agg.entOut / prev.entOut - 1) : 0;
    agg.margin = agg.entOut > 0 ? r3(agg.profit / agg.entOut) : 0;
    E.yearAgg.push(agg);
    if (E.yearAgg.length > 2) E.yearAgg.shift();

    /* 行业年度快照与同比 */
    E.indPrev = E.indSnap && Object.keys(E.indSnap).length ? E.indSnap : null;
    E.indSnap = { y: actY, byInd: {} };
    INDS.forEach(function (k) {
      var cur = indCur[k];
      E.indSnap.byInd[k] = { rev: Math.round(cur.rev), profit: Math.round(cur.profit), emp: Math.round(cur.emp), debt: Math.round(cur.debt), n: cur.n };
      var mood = moodSum[k].n ? { grow: r3(moodSum[k].g / moodSum[k].n), risk: r3(moodSum[k].r / moodSum[k].n) } : { grow: 0, risk: 0 };
      E.mood = E.mood || { byInd: {} };
      E.mood.byInd[k] = mood;
    });
    E.mood = E.mood || {};
    E.mood.y = actY;

    /* 产业转移观察 */
    try { transferReview(G, E, c, actY, agg); } catch (eT) { }

    /* 年度统计公报在 statsTick 发布；这里先记录年度财政等供地方报告使用 */
    return agg;
  }

  function transferReview(G, E, c, actY, agg) {
    var cur = E.provInd || {};
    var prev = E.prevProvInd;
    if (prev && typeof prev === "object") {
      var bestGain = -1e18, bestLoss = 1e18, gainProv = "", lossProv = "", gainInd = "", lossInd = "";
      INDS.forEach(function (k) {
        provRows(G).forEach(function (row) {
          var n = row.name;
          var a = fin(cur[n] && cur[n][k], 0), b = fin(prev[n] && prev[n][k], 0);
          var d = a - b;
          if (d > bestGain) { bestGain = d; gainProv = n; gainInd = k; }
          if (d < bestLoss) { bestLoss = d; lossProv = n; lossInd = k; }
        });
      });
      if (gainProv && lossProv && gainProv !== lossProv && bestGain > 0) {
        var t = {
          y: actY, ind: gainInd, indName: IND_N[gainInd] || gainInd,
          from: lossProv, to: gainProv, gain: Math.round(bestGain), loss: Math.round(bestLoss),
          note: (IND_N[gainInd] || gainInd) + "业营收增量向" + shortProv(gainProv) + "集中，" + shortProv(lossProv) + "同行业营收回落"
        };
        E.transfers.push(t);
        if (E.transfers.length > 8) E.transfers.shift();
        var kg = gainProv + "|" + gainInd, kl = lossProv + "|" + gainInd;
        E.tilt[kg] = clamp(fin(E.tilt[kg], 0) + 0.006, -0.012, 0.012);
        E.tilt[kl] = clamp(fin(E.tilt[kl], 0) - 0.006, -0.012, 0.012);
        E.lastTransfer = t;
        publish(G, E, {
          cat: "finance", col: "jingji", outlet: "cygc",
          title: "产业转移观察：" + (IND_N[gainInd] || gainInd) + "业增量向" + shortProv(gainProv) + "集中",
          sub: shortProv(lossProv) + "同行业营收回落约 " + fmtWan(-bestLoss) + "，" + shortProv(gainProv) + "增加约 " + fmtWan(bestGain),
          importance: 2, noAlt: true, noVoice: true, noWatch: true,
          year: c.year, month: 1, day: 18, time: "09:40",
          eventKey: "econ:transfer:" + actY,
          facts: [{ k: "行业", v: IND_N[gainInd] || gainInd }, { k: "转入地", v: gainProv }, { k: "转出地", v: lossProv }],
          body: [
            "按各省企业营收账本口径测算，" + ay + " 年" + (IND_N[gainInd] || gainInd) + "业营收增量最集中在" + gainProv + "，较上年增加约 " + fmtWan(bestGain) + "；" + lossProv + "同行业营收则回落约 " + fmtWan(-bestLoss) + "。",
            "企业选址随成本、市场与政策环境调整，转入地新设与扩产企业增多，转出地部分低效产能收缩。"
          ]
        });
      }
    }
    var copy = {};
    provRows(G).forEach(function (row) {
      copy[row.name] = {};
      INDS.forEach(function (k) { copy[row.name][k] = Math.round(fin(cur[row.name] && cur[row.name][k], 0)); });
    });
    E.prevProvInd = copy;
  }

  /* ============================================================
     五、月度传导：行业差异化景气、周期、原料价格、消费、政策、信贷
     ============================================================ */
  function monthlyEffects(G, E, c) {
    var y = c.year, m = c.month, seed = fin(G.seed, 0);
    var cal = null;
    try { cal = (HX.society && HX.society.calOf) ? HX.society.calOf(G, y, m) : null; } catch (eC) { }
    var st = cal && cal.st ? cal.st : null;
    var work = st ? fin(st.work, 1) : 1;
    var consumeB = st ? fin(st.consume, 0) : 0;
    var cycle = 0;
    try { cycle = (HX.macro && HX.macro.cycle) ? fin(HX.macro.cycle(G).wave, 0) : 0; } catch (eCy) { }
    var M = null;
    try { M = (HX.macro && HX.macro.ensure) ? HX.macro.ensure(G) : null; } catch (eM) { }
    var tight = !!(E.bank && E.bank.creditTight);
    var moodAgg = {};
    INDS.forEach(function (k) { moodAgg[k] = { g: 0, r: 0, n: 0 }; });

    provRows(G).forEach(function (row) {
      var cl = null;
      try { cl = (HX.dyn && HX.dyn.climateForRow) ? HX.dyn.climateForRow(G, row) : null; } catch (eD) { }
      var mp = (M && M.prov && M.prov[row.name]) || {};
      var goods = mp.goods || {};
      function gp(k) { return clamp(fin(goods[k] && goods[k].p, 100) - 100, -40, 40); }
      var dBuild = gp("build"), dEnergy = gp("energy"), dLight = gp("light"), dEquip = gp("equip"), dFood = gp("food");
      var consRate = fin(mp.consumptionRate, 0.55), invRate = fin(mp.investmentRate, 0.35);
      var ents = row.enterprises || [];
      for (var i = 0; i < ents.length; i++) {
        var en = ents[i];
        if (!en || en.status !== "active") continue;
        var k = INDS.indexOf(en.industry) >= 0 ? en.industry : "service";
        var sens = SENS[k];
        var indCl = (cl && cl.byInd && cl.byInd[k]) || {};
        var eg = 0, er = 0;
        /* 周期 */
        eg += sens.cycle * cycle * 0.016;
        /* 需求与价格：不同行业看不同市场（价格偏离限幅 ±40，避免长期饱和） */
        if (k === "manufacture") {
          eg += (invRate - 0.35) * 0.22 + dBuild * 0.00035 + dEquip * 0.0004 - dEnergy * 0.0004;
        } else if (k === "service") {
          eg += (consRate - 0.55) * 0.35 + consumeB * 0.0004 - dLight * 0.00035;
        } else if (k === "agri") {
          eg += dFood * 0.0010 - dEnergy * 0.0003 - dLight * 0.0002;
        } else if (k === "energy") {
          eg += dEnergy * 0.0012 + (invRate - 0.35) * 0.12 - dBuild * 0.0002;
        } else if (k === "tech") {
          eg += dEquip * 0.0009 + (invRate - 0.35) * 0.12 - dEnergy * 0.0002;
        }
        /* 政策与企业气候（HX.dyn 按行业给出） */
        eg += fin(indCl.grow, 0) * 0.35;
        er += fin(indCl.risk, 0) * 0.7;
        /* 节令：开工率与消费 */
        if (k === "manufacture" || k === "energy") eg += (work - 1) * 0.02;
        if (k === "service") eg += (work - 1) * 0.012;
        if (k === "agri" && st && st.farm) eg += 0.004;
        /* 产业转移倾斜 */
        eg += clamp(fin(E.tilt[row.name + "|" + k], 0), -0.01, 0.01);
        /* 信贷与债务 */
        var highDebt = fin(en.debt, 0) > fin(en.invest, 0) * 0.35;
        if (tight) {
          en.rateAdd = highDebt ? 0.012 : 0.004;
          if (highDebt) { eg -= 0.008; er += 0.012; }
        } else {
          if (en.rateAdd !== undefined) delete en.rateAdd;
          if (fin(en.profit, 0) > 0) eg += 0.003;
        }
        if (fin(en.profit, 0) < 0) er += 0.012;
        if (dEnergy > 12 || dBuild > 12) er += 0.006;
        en.econGrow = r3(clamp(eg, -0.035, 0.035));
        en.econRisk = r3(clamp(er, -0.04, 0.04));
        moodAgg[k].g += en.econGrow; moodAgg[k].r += en.econRisk; moodAgg[k].n++;
      }
    });
    E.mood = E.mood || { byInd: {} };
    E.mood.byInd = E.mood.byInd || {};
    INDS.forEach(function (k) {
      var x = moodAgg[k];
      E.mood.byInd[k] = { grow: x.n ? r3(x.g / x.n) : 0, risk: x.n ? r3(x.r / x.n) : 0 };
    });
    E.mood.ym = c.ym;
    E.mood.cycle = r3(cycle);
  }

  /* ============================================================
     六、管理层月度经营动作（招聘/裁员/融资/投资）
     ============================================================ */
  function mgmtMonthly(G, E, c) {
    var ym = c.ym, seed = fin(G.seed, 0);
    var tight = !!(E.bank && E.bank.creditTight);
    provRows(G).forEach(function (row) {
      var ents = row.enterprises || [];
      for (var i = 0; i < ents.length; i++) {
        var en = ents[i];
        if (!en || en.status !== "active") continue;
        if (en.goal) en.goal.p = goalProg(en);
        var r = rngFrom(seed + "|mgm|" + String(en.id || en.name) + "|" + ym);
        if (r() > 0.10) continue;
        var roll = r();
        var prof = fin(en.profit, 0), emp = fin(en.employees, 0), rev = fin(en.revenue, 0);
        if (roll < 0.34 && prof > 0 && (en.stage === "growing" || en.stage === "mature") && emp >= 10) {
          var add = Math.max(1, Math.round(emp * (0.004 + r() * 0.012)));
          en.employees = Math.round(emp + add);
          E.stat.hired += add;
          lifeLog(E, c.year, row.name, en.name, "招聘", en.name + "新招职工 " + add + " 人");
        } else if (roll < 0.56 && prof < 0 && emp > 10) {
          var cut = Math.max(1, Math.round(emp * (0.005 + r() * 0.015)));
          en.employees = Math.max(10, Math.round(emp - cut));
          E.stat.laid += cut;
          lifeLog(E, c.year, row.name, en.name, "裁员", en.name + "因经营亏损裁减 " + cut + " 人");
        } else if (roll < 0.78 && prof > 0 && en.stage === "growing" && !tight && fin(en.debt, 0) < fin(en.invest, 0) * 0.85) {
          var loan = Math.round(Math.max(20, fin(en.invest, 0) * (0.01 + r() * 0.02)));
          en.debt = Math.round(fin(en.debt, 0) + loan);
          if (!en.fin || typeof en.fin !== "object") en.fin = { loan: 0 };
          en.fin.loan = Math.round(fin(en.fin.loan, 0) + loan);
          E.stat.fin += loan;
          lifeLog(E, c.year, row.name, en.name, "融资", en.name + "获得流动资金贷款 " + fmtWan(loan));
        } else if (roll < 0.92 && prof > 0 && en.stage === "mature" && fin(en.risk, 0) < 60) {
          var addInv = Math.round(Math.max(30, fin(en.invest, 0) * (0.01 + r() * 0.02)));
          en.invest = Math.round(fin(en.invest, 0) + addInv);
          lifeLog(E, c.year, row.name, en.name, "投资", en.name + "追加技改投资 " + fmtWan(addInv));
        }
      }
    });
  }

  /* ============================================================
     七、月度观察（统计与报告的唯一数据源：真实企业池 + 省账本 + 宏观账本）
     ============================================================ */
  function currentAgg(G) {
    var agg = { gdp: 0, entOut: 0, profit: 0, emp: 0, tax: 0, fiscal: 0, debt: 0, alive: 0, bankrupt: 0 };
    var byInd = {};
    INDS.forEach(function (k) { byInd[k] = { rev: 0, profit: 0, emp: 0, debt: 0, n: 0 }; });
    provRows(G).forEach(function (row) {
      agg.gdp += fin(row.gdp, 0);
      agg.fiscal += fin(row.ledger && row.ledger.revenue, 0);
      (row.enterprises || []).forEach(function (en) {
        if (!en) return;
        if (en.status === "bankrupt") { agg.bankrupt++; agg.debt += Math.max(0, fin(en.debt, 0)); return; }
        if (en.status === "merged") return;
        if (en.status && en.status !== "active") return;
        var k = INDS.indexOf(en.industry) >= 0 ? en.industry : "service";
        var rev = fin(en.revenue, 0), prof = fin(en.profit, 0), emp = fin(en.employees, 0), debt = Math.max(0, fin(en.debt, 0));
        agg.alive++; agg.entOut += rev; agg.profit += prof; agg.emp += emp; agg.tax += fin(en.tax, 0); agg.debt += debt;
        byInd[k].rev += rev; byInd[k].profit += prof; byInd[k].emp += emp; byInd[k].debt += debt; byInd[k].n++;
      });
    });
    agg.gdp = r1(agg.gdp); agg.entOut = Math.round(agg.entOut); agg.profit = Math.round(agg.profit);
    agg.emp = Math.round(agg.emp); agg.tax = Math.round(agg.tax); agg.fiscal = Math.round(agg.fiscal);
    agg.debt = Math.round(agg.debt);
    return { agg: agg, byInd: byInd };
  }
  function monthlyObserve(G, E, c) {
    var cur = currentAgg(G);
    var agg = cur.agg, byInd = cur.byInd;
    var mn = {};
    try { var M = (HX.macro && HX.macro.ensure) ? HX.macro.ensure(G) : null; mn = (M && M.nation) || {}; } catch (eM) { }
    var cycle = 0, phase = "平稳";
    try { var cy = (HX.macro && HX.macro.cycle) ? HX.macro.cycle(G) : null; if (cy) { cycle = fin(cy.wave, 0); phase = cy.phase || phase; } } catch (eCy) { }
    var ind = {};
    INDS.forEach(function (k) {
      var x = byInd[k];
      ind[k] = [Math.round(x.rev), Math.round(x.profit), Math.round(x.emp), x.n, Math.round(x.debt)];
    });
    var rec = {
      ym: c.ym, y: c.year, m: c.month, ay: c.ay,
      rev: agg.entOut, profit: agg.profit, emp: agg.emp, tax: agg.tax, debt: agg.debt,
      invest: Math.round((byInd.manufacture.debt + byInd.energy.debt + byInd.tech.debt) * 0.1 + agg.entOut * 0.08),
      gdp: agg.gdp, fiscal: agg.fiscal,
      cpi: r2(fin(mn.cpi, 100)), infl: r2(fin(mn.inflation, 0)), unemp: r2(fin(mn.unemployment, 0)),
      cyc: r3(cycle), phase: phase,
      npl: r2(E.bank && E.bank.nplRatio),
      ind: ind
    };
    var last = E.series[E.series.length - 1];
    if (last && last.ym === c.ym) E.series[E.series.length - 1] = rec; else E.series.push(rec);
    if (E.series.length > 24) E.series.splice(0, E.series.length - 24);
    return rec;
  }

  /* ============================================================
     八、银行坏账与信贷
     ============================================================ */
  function bankTick(G, E, c) {
    var bad = 0, tot = 0;
    provRows(G).forEach(function (row) {
      (row.enterprises || []).forEach(function (en) {
        if (!en) return;
        var d = Math.max(0, fin(en.debt, 0));
        if (en.status === "bankrupt") {
          var by = fin(en.bankruptcyYear, fin(en.closedYear, c.year));
          if (c.year - by <= 2) { tot += d; bad += d * 0.85; }
          else { tot += d * 0.5; bad += d * 0.15; }
          return;
        }
        if (en.status && en.status !== "active") return;
        tot += d;
        if (fin(en.risk, 0) >= 75 && en.stage === "declining") bad += d * 0.25;
        if (fin(en.lossY, 0) >= 2) bad += d * 0.08;
      });
    });
    var npl = tot > 0 ? clamp(bad / tot * 100, 0, 35) : 0;
    var cycle = 0, phase = "平稳";
    try { var cy = (HX.macro && HX.macro.cycle) ? HX.macro.cycle(G) : null; if (cy) { cycle = fin(cy.wave, 0); phase = cy.phase || phase; } } catch (eCy) { }
    var u = 5;
    try { var M = (HX.macro && HX.macro.ensure) ? HX.macro.ensure(G) : null; u = fin(M && M.nation && M.nation.unemployment, 5); } catch (eM) { }
    var cg = clamp(11.5 - Math.max(0, npl - 2.2) * 1.35 + cycle * 2.5 - (u - 5) * 0.35, -6, 18);
    var tight = npl >= 5.5 || cg < 2.5;
    E.bank = {
      ym: c.ym, y: c.year, m: c.month,
      badDebt: Math.round(bad), totalDebt: Math.round(tot),
      nplRatio: r2(npl), creditGrowth: r1(cg), creditTight: tight,
      cycle: r3(cycle), phase: phase
    };
    var last = E.bankHist[E.bankHist.length - 1];
    var hrec = { ym: c.ym, y: c.year, m: c.month, npl: r2(npl), cg: r1(cg), tight: tight, bad: Math.round(bad) };
    if (last && last.ym === c.ym) E.bankHist[E.bankHist.length - 1] = hrec; else E.bankHist.push(hrec);
    if (E.bankHist.length > 18) E.bankHist.splice(0, E.bankHist.length - 18);
    /* 当月信贷环境变化即时传导到企业融资利率，避免「信贷已偏紧但当月企业利率未上浮」的错位 */
    try {
      provRows(G).forEach(function (row) {
        (row.enterprises || []).forEach(function (en) {
          if (!en || en.status !== "active") return;
          if (tight) {
            var highDebt = fin(en.debt, 0) > fin(en.invest, 0) * 0.35;
            var prevRate = fin(en.rateAdd, 0);
            en.rateAdd = highDebt ? 0.012 : 0.004;
            if (!(prevRate > 0) && highDebt) {
              en.econGrow = r3(clamp(fin(en.econGrow, 0) - 0.008, -0.035, 0.035));
              en.econRisk = r3(clamp(fin(en.econRisk, 0) + 0.012, -0.04, 0.04));
            }
          } else if (en.rateAdd !== undefined) delete en.rateAdd;
        });
      });
    } catch (eRT) { }
  }

  /* ============================================================
     九、大型企业破产八环连锁
     ============================================================ */
  function provOutlet(G, prov) {
    try { if (HX.news && HX.news.provMediaId) return HX.news.provMediaId(prov); } catch (e) { }
    return "dfrb";
  }
  function leaderOf(G, prov) {
    try {
      var arr = (G.world && G.world.npcs) || [], cands = [];
      for (var i = 0; i < arr.length; i++) {
        var n = arr[i];
        if (!n || !n.name || n.alive === false) continue;
        var t = String(n.title || n.post || "");
        if ((n.jur === prov || n.place === prov || t.indexOf(prov) >= 0) && /副省长|副市长|常务副省长|分管/.test(t)) {
          cands.push({ who: n.name, post: t });
        }
      }
      if (cands.length) {
        var h = h32(String(fin(G.seed, 0)) + "|ld|" + prov);
        return cands[h % cands.length];
      }
      var row = provRowByName(G, prov);
      if (row && row.chiefId && arr.length) {
        for (var j = 0; j < arr.length; j++) {
          var m = arr[j];
          if (m && m.id === row.chiefId && m.alive !== false && m.name) {
            var tt = String(m.title || m.post || "");
            if (/书记|省长|市长/.test(tt) && !/副/.test(tt)) return { who: m.name, post: prov + "政府分管工业负责人" };
            return { who: m.name, post: tt || (prov + "政府分管负责人") };
          }
        }
      }
    } catch (e) { }
    return { who: shortProv(prov) + "政府分管负责人", post: prov + "政府分管工业负责人" };
  }
  function chainNews(G, E, o, ch, stepKey, text) {
    var it = publish(G, E, o);
    var rec = {
      i: stepKey, ym: o._ym, y: o.year, m: o.month, key: STEP_N[stepKey] || "",
      text: String(text || "").slice(0, 160), newsId: it ? it.id : "", title: o.title
    };
    ch.steps.push(rec);
    return it;
  }
  function runChainStep(G, E, ch, step, c) {
    var ym = c.ym, y = c.year, m = c.month, ay = c.ay, seed = fin(G.seed, 0);
    var row = provRowByName(G, ch.prov);
    if (step === 0) {
      var o0 = {
        cat: "finance", col: "jingji", outlet: "cjgc",
        title: ch.entName + "破产清算：" + ch.jobs + "名职工面临失业",
        sub: ch.prov + " · " + ch.indName + "业 · 债务 " + fmtWan(ch.debt),
        importance: 4, noAlt: true, noVoice: true, year: y, month: m, day: 7, time: "09:20",
        eventKey: "econ:chain:" + ch.id + ":0", _ym: ym,
        facts: [{ k: "企业", v: ch.entName }, { k: "地区", v: ch.prov }, { k: "涉及职工", v: ch.jobs + " 人" }, { k: "债务", v: fmtWan(ch.debt) }],
        body: [
          ch.prov + ch.indName + "业重点企业" + ch.entName + "因长期亏损、资不抵债进入破产清算程序，约 " + ch.jobs + " 名职工面临失业，企业债务约 " + fmtWan(ch.debt) + "。",
          "企业已停止主要生产经营活动，厂区设备进入清算评估，职工安置与债权申报工作同步启动。",
          "当地有关部门表示将依法保障职工合法权益，并推动资产处置与再就业对接。"
        ]
      };
      var it0 = chainNews(G, E, o0, ch, 0, "企业破产，约 " + ch.jobs + " 名职工失业，债务 " + fmtWan(ch.debt));
      try { if (it0 && HX.news && HX.news.watch) { var w = HX.news.watch(G, it0.id); ch.watchId = (w && w.ok) ? it0.id : ""; } } catch (eW) { }
      pushEvent(E, { ym: ym, year: y, month: m }, "chain", ch.prov, ch.entName + "破产，涉及职工 " + ch.jobs + " 人");
      return;
    }
    if (step === 1) {
      var ents = (row && row.enterprises) || [];
      var affected = [];
      ents.forEach(function (en) {
        if (!en || en.id === ch.entId || en.status !== "active") return;
        if (en.industry === ch.ind && affected.length < 6) affected.push(en);
      });
      if (affected.length < 3) {
        ents.forEach(function (en) {
          if (!en || en.id === ch.entId || en.status !== "active") return;
          if (en.industry === "service" && affected.length < 5 && affected.indexOf(en) < 0) affected.push(en);
        });
      }
      affected.forEach(function (en) {
        en.risk = clamp(fin(en.risk, 0) + 2, 0, 100);
        en.econGrow = r3(clamp(fin(en.econGrow, 0) - 0.008, -0.035, 0.035));
      });
      ch.up = affected.map(function (en) { return en.name; });
      ch.upN = affected.length;
      chainNews(G, E, {
        cat: "finance", col: "jingji", outlet: "cjgc",
        title: ch.entName + "破产波及上下游：" + affected.length + " 家配套企业订单与回款承压",
        sub: "同行业配套与本地服务企业首当其冲",
        importance: 3, noAlt: true, noVoice: true, year: y, month: m, day: 9, time: "10:10",
        eventKey: "econ:chain:" + ch.id + ":1", _ym: ym,
        facts: [{ k: "波及企业", v: affected.length + " 家" }, { k: "代表企业", v: (affected[0] && affected[0].name) || "—" }],
        body: [
          ch.entName + "停产后，其上游原料供应与下游加工配套企业出现订单减少、货款回收放缓，初步摸排有 " + affected.length + " 家本地企业受到直接影响。",
          "部分配套企业表示正在寻找替代客户，并压缩库存与用工成本以应对回款压力。"
        ]
      }, ch, 1, "波及上下游 " + affected.length + " 家配套企业：" + affected.slice(0, 3).map(function (x) { return x.name; }).join("、"));
      return;
    }
    if (step === 2) {
      var lost = Math.max(1, Math.round(ch.taxLost));
      if (row) {
        row.dims = row.dims || {};
        row.dims.finance = clamp(fin(row.dims.finance, 50) - clamp(lost / Math.max(1, fin(row.ledger && row.ledger.revenue, 1)) * 40, 0.1, 0.8), 18, 90);
      }
      chainNews(G, E, {
        cat: "local", col: "difang", outlet: provOutlet(G, ch.prov),
        title: ch.prov + "财政收入承压：" + ch.entName + "破产减少税收约 " + fmtWan(lost),
        sub: "地方一般公共预算收入增速受影响",
        importance: 2, noAlt: true, noVoice: true, year: y, month: m, day: 11, time: "09:30",
        eventKey: "econ:chain:" + ch.id + ":2", _ym: ym,
        facts: [{ k: "地区", v: ch.prov }, { k: "减收", v: fmtWan(lost) }],
        body: [
          ch.prov + "财税部门测算，" + ch.entName + "破产后每年减少税收约 " + fmtWan(lost) + "，对当地一般公共预算收入形成压力。",
          "当地表示将通过盘活存量资产、培植新税源和压减一般性支出等方式弥补缺口。"
        ]
      }, ch, 2, "地方税收减少约 " + fmtWan(lost));
      return;
    }
    if (step === 3) {
      var npl = r2(fin(E.bank && E.bank.nplRatio, 0));
      var tight = !!(E.bank && E.bank.creditTight);
      ch.badDebt = ch.debt;
      chainNews(G, E, {
        cat: "finance", col: "jingji", outlet: "cjgc",
        title: ch.entName + "债务 " + fmtWan(ch.debt) + "形成不良，银行不良率升至 " + npl + "%",
        sub: tight ? "信贷投放趋紧，高负债企业融资难度上升" : "银行加大拨备计提与风险排查",
        importance: 3, noAlt: true, noVoice: true, year: y, month: m, day: 13, time: "10:00",
        eventKey: "econ:chain:" + ch.id + ":3", _ym: ym,
        facts: [{ k: "不良债务", v: fmtWan(ch.debt) }, { k: "不良率", v: npl + "%" }, { k: "信贷增速", v: fin(E.bank && E.bank.creditGrowth, 0) + "%" }],
        body: [
          ch.entName + "破产清算后，其约 " + fmtWan(ch.debt) + "的银行债务被计入不良，辖内银行业金融机构不良贷款率升至 " + npl + "%。",
          (tight ? "受不良率上升影响，银行收紧信贷审批，高负债企业贷款展期与新增融资难度上升。" : "目前银行体系整体风险可控，但已加强对同行业高负债企业的风险排查。")
        ]
      }, ch, 3, "银行不良债务增加 " + fmtWan(ch.debt) + "，不良率 " + npl + "%");
      return;
    }
    if (step === 4) {
      var near = 0;
      ((row && row.enterprises) || []).forEach(function (en) {
        if (!en || en.status !== "active" || en.industry !== "service") return;
        near++;
        if (near <= 5) {
          en.risk = clamp(fin(en.risk, 0) + 1, 0, 100);
          en.econGrow = r3(clamp(fin(en.econGrow, 0) - 0.006, -0.035, 0.035));
        }
      });
      var drop = clamp(Math.round(8 + ch.jobs / 120), 6, 35);
      ch.nearby = near;
      chainNews(G, E, {
        cat: "society", col: "shehui", outlet: "mszk",
        title: "周边商业受波及：" + ch.entName + "厂区周边 " + near + " 家商户营业额下滑",
        sub: "餐饮、零售、租房等生活服务客流明显减少",
        importance: 2, noAlt: true, noVoice: true, year: y, month: m, day: 15, time: "11:00",
        eventKey: "econ:chain:" + ch.id + ":4", _ym: ym,
        facts: [{ k: "受影响商户", v: near + " 家" }, { k: "客流降幅", v: "约 " + drop + "%" }],
        body: [
          ch.entName + "停产后，厂区周边餐饮、零售与租房市场客流下降约 " + drop + "%，初步统计有 " + near + " 家商户营业额下滑。",
          "部分商户表示正在调整营业时间、减少用工，等待厂区资产盘活后客流恢复。"
        ]
      }, ch, 4, "周边 " + near + " 家商户营业额下滑约 " + drop + "%");
      return;
    }
    if (step === 5) {
      var pd = null;
      try {
        var Gv = HX.gov && HX.gov.ensure ? HX.gov.ensure(G) : null;
        if (Gv && Array.isArray(Gv.pending)) {
          var dup = 0, live = 0;
          for (var i = 0; i < Gv.pending.length; i++) {
            var p = Gv.pending[i]; if (!p || p.status !== "待上会") continue;
            live++;
            if (p.by === "经济运行监测" && p.prov === ch.prov && String(p.text || "").indexOf(ch.entName) >= 0) dup = 1;
          }
          if (!dup && live < 4) {
            Gv.seq = fin(Gv.seq, 0) + 1;
            pd = {
              id: "ge" + Gv.seq,
              text: "做好" + ch.entName + "破产职工安置与再就业工作（涉及职工" + ch.jobs + "人）",
              level: "prov", prov: ch.prov, city: "", county: "",
              by: "经济运行监测", ym: ym + 1, status: "待上会"
            };
            Gv.pending.push(pd);
            if (Gv.pending.length > 36) Gv.pending = Gv.pending.slice(-36);
            ch.pendingId = pd.id;
          }
        }
      } catch (eP) { }
      chainNews(G, E, {
        cat: "local", col: "difang", outlet: provOutlet(G, ch.prov),
        title: ch.prov + "协调" + ch.entName + "职工安置：专场招聘与社保接续同步推进",
        sub: "涉及职工 " + ch.jobs + " 人，安置任务已提请省政府会议研究",
        importance: 3, noAlt: true, noVoice: true, year: y, month: m, day: 17, time: "09:50",
        eventKey: "econ:chain:" + ch.id + ":5", _ym: ym,
        facts: [{ k: "涉及职工", v: ch.jobs + " 人" }, { k: "安置任务", v: pd ? "已提请省政府会议" : "纳入属地台账" }],
        body: [
          ch.prov + "人社部门联合属地政府启动" + ch.entName + "职工安置工作，组织专场招聘会、开展职业技能培训，并做好社保关系接续。",
          "省政府已将职工安置与再就业工作列入专题会议议题，要求限期反馈办理结果。"
        ]
      }, ch, 5, "政府协调职工安置（涉及 " + ch.jobs + " 人）" + (pd ? "，已提交省政府会议议题" : ""));
      return;
    }
    if (step === 6) {
      var ld = leaderOf(G, ch.prov);
      var serious = ch.jobs >= 600 || ch.taxLost >= 500 || fin(E.bank && E.bank.nplRatio, 0) >= 6;
      var r = rngFrom(seed + "|acc|" + ch.id)();
      var act = (serious && r < 0.7) ? "约谈" : "成立工作专班";
      ch.acc = { who: ld.who, post: ld.post, action: act, ym: ym, y: y, m: m };
      chainNews(G, E, {
        cat: "politics", col: "shizheng", outlet: act === "约谈" ? "ggpl" : "zsrb",
        title: act === "约谈" ? ch.prov + "就" + ch.entName + "破产处置约谈有关负责人" : ch.prov + "成立" + ch.entName + "破产处置工作专班",
        sub: act === "约谈" ? "职工安置与风险处置进度滞后" : "统筹职工安置、债务处置与资产盘活",
        importance: 3, noAlt: true, noVoice: true, year: y, month: m, day: 19, time: "10:20",
        eventKey: "econ:chain:" + ch.id + ":6", _ym: ym,
        facts: [{ k: "对象", v: ld.post }, { k: "方式", v: act }],
        body: [
          (act === "约谈" ? ch.prov + "有关方面就" + ch.entName + "破产处置中职工安置与风险化解进度滞后问题，约谈" + ld.post + ld.who + "。" : ch.prov + "宣布成立" + ch.entName + "破产处置工作专班，由" + ld.post + "牵头统筹职工安置、债务处置与资产盘活。"),
          "有关方面要求把职工合法权益保障放在首位，依法依规推进清算与再就业工作，并及时回应社会关切。"
        ]
      }, ch, 6, (act === "约谈" ? "约谈" : "成立专班：") + ld.post + ld.who);
      return;
    }
    if (step === 7) {
      var empNow = 0, empBase = fin(ch.empBase, 0), founded = 0;
      ((row && row.enterprises) || []).forEach(function (en) {
        if (en && en.status === "active") empNow += fin(en.employees, 0);
      });
      if (!empBase) empBase = empNow;
      var gain = Math.max(0, empNow - empBase);
      var reRate = clamp(0.36 + gain / Math.max(1, ch.jobs) * 0.55 + 0.06, 0.2, 0.92);
      var re = Math.round(ch.jobs * reRate);
      ch.reemploy = re;
      ch.recov = { empNow: Math.round(empNow), empBase: Math.round(empBase), npl: r2(fin(E.bank && E.bank.nplRatio, 0)), ym: ym };
      var pstat = "";
      try {
        var Gv2 = HX.gov && HX.gov.ensure ? HX.gov.ensure(G) : null;
        if (Gv2 && Array.isArray(Gv2.pending)) {
          for (var j = 0; j < Gv2.pending.length; j++) {
            if (Gv2.pending[j] && ch.pendingId && Gv2.pending[j].id === ch.pendingId) pstat = Gv2.pending[j].status || "";
          }
        }
      } catch (eP2) { }
      chainNews(G, E, {
        cat: "finance", col: "jingji", outlet: provOutlet(G, ch.prov),
        title: ch.entName + "破产后的第六个月：" + re + "名职工实现再就业",
        sub: "涉及职工 " + ch.jobs + " 人，再就业率约 " + Math.round(reRate * 100) + "%" + (pstat ? " · 安置议题" + pstat : ""),
        importance: 2, noAlt: true, noVoice: true, year: y, month: m, day: 21, time: "09:00",
        eventKey: "econ:chain:" + ch.id + ":7", _ym: ym,
        facts: [{ k: "涉及职工", v: ch.jobs + " 人" }, { k: "实现再就业", v: re + " 人" }, { k: "再就业率", v: Math.round(reRate * 100) + "%" }],
        body: [
          ch.entName + "破产六个月来，通过专场招聘、技能培训与周边企业吸纳，约 " + re + " 名职工实现再就业，再就业率约 " + Math.round(reRate * 100) + "%。",
          "当地同期新增就业岗位有所增加，银行不良率维持在 " + r2(fin(E.bank && E.bank.nplRatio, 0)) + "% 左右，厂区资产处置仍在推进中。"
        ]
      }, ch, 7, "六个月后：" + re + " 名职工再就业（再就业率 " + Math.round(reRate * 100) + "%）");
      ch.status = "done";
      ch.doneYm = ym;
      return;
    }
  }

  function chainTick(G, E, c) {
    var ym = c.ym, ay = c.ay, created = 0;
    var activeN = 0;
    E.chains.forEach(function (ch) { if (ch && ch.status !== "done") activeN++; });
    provRows(G).forEach(function (row) {
      (row.enterprises || []).forEach(function (en) {
        if (!en || en.status !== "bankrupt" || en.chDone) return;
        en.chDone = 1;
        if (created >= 1 || activeN >= 8) return;
        var jobs = Math.max(0, Math.round(fin(en.jobsLost, fin(en.empPrev, 0))));
        var rev = fin(en.revenue, 0), sc = fin(en.scale, 0);
        var big = jobs >= 420 || (sc >= 1.45 && jobs >= 200) || rev >= 18000;
        if (!big) return;
        var empBase = 0;
        (row.enterprises || []).forEach(function (x) { if (x && x.status === "active") empBase += fin(x.employees, 0); });
        var ind = INDS.indexOf(en.industry) >= 0 ? en.industry : "service";
        var taxBase = Math.max(10, rev * 0.05 * 0.25);
        var ch = {
          id: "ec" + (++E.seq), prov: row.name, entId: en.id, entName: en.name,
          ind: ind, indName: IND_N[ind] || ind,
          jobs: jobs, debt: Math.max(0, Math.round(fin(en.debt, 0))),
          revenue: Math.round(rev), taxLost: Math.max(1, Math.round(taxBase)),
          empBase: Math.round(empBase),
          startYm: ym, y: c.year, m: c.month, ay: ay,
          step: 0, steps: [], status: "active", up: [], upN: 0, nearby: 0,
          pendingId: "", watchId: "", acc: null, reemploy: 0
        };
        E.chains.push(ch);
        activeN++; created++;
        E.stat.chain++;
        lcPush(en, ay + " 破产");
        lifeLog(E, c.year, row.name, en.name, "破产", en.name + "破产清算，涉及职工 " + jobs + " 人");
      });
    });
    /* 推进所有未完结连锁 */
    E.chains.forEach(function (ch) {
      if (!ch || ch.status === "done") return;
      var age = ym - fin(ch.startYm, ym);
      var guard = 0;
      while (fin(ch.step, 0) < 8 && age >= STEP_OFF[fin(ch.step, 0)] && guard < 8) {
        var st = fin(ch.step, 0);
        try { runChainStep(G, E, ch, st, c); } catch (eS) { ch.steps.push({ i: st, ym: ym, y: c.year, m: c.month, key: STEP_N[st], text: "（办理中）", newsId: "" }); }
        ch.step = st + 1;
        guard++;
      }
      if (fin(ch.step, 0) >= 8) { ch.status = "done"; ch.doneYm = ym; }
    });
    /* 有界：保留最多 14 条（优先保留进行中与最近完结） */
    if (E.chains.length > 10) {
      var act = E.chains.filter(function (ch) { return ch && ch.status !== "done"; });
      var done = E.chains.filter(function (ch) { return ch && ch.status === "done"; });
      done.sort(function (a, b) { return fin(b.doneYm, 0) - fin(a.doneYm, 0); });
      E.chains = act.concat(done.slice(0, Math.max(0, 10 - act.length))).slice(0, 10);
    }
  }

  /* ============================================================
     十、统计发布总线（月度/季度/年度/地方/行业）
     ============================================================ */
  function newsHas(G, key) {
    var items = (G.news && G.news.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].eventKey === key) return true;
    return false;
  }
  function publish(G, E, o) {
    var N = HX.news; if (!N || !N.add) return null;
    if (o.eventKey && newsHas(G, o.eventKey)) return null;
    try { if (N.ensureMedia) N.ensureMedia(G); } catch (e) { }
    var it = null;
    try { it = N.add(G, o); } catch (e2) { it = null; }
    if (it) E.stat.news++;
    return it;
  }
  function latestAgg(G, E) {
    var last = E.yearAgg.length ? E.yearAgg[E.yearAgg.length - 1] : null;
    if (last) return last;
    var cur = currentAgg(G).agg;
    cur.y = fin(G.year, 1) - 1; cur.gdpYoY = 0; cur.entOutYoY = 0; cur.margin = 0;
    return cur;
  }
  function addRelease(G, E, rel, it) {
    rel.newsId = it ? it.id : "";
    rel.ay = curAbsY(G);
    E.releases.push(rel);
    if (E.releases.length > 20) E.releases.shift();
    E.relCnt[rel.kind] = fin(E.relCnt[rel.kind], 0) + 1;
    if (rel.kind === "year") E.lastAnnual = rel;
    return rel;
  }
  function statsTick(G, E, c) {
    var y = c.year, m = c.month, ym = c.ym, ay = c.ay, seed = fin(G.seed, 0);
    if (!(ay > 0)) ay = (typeof root.absYearOf === "function" ? root.absYearOf(y) : (fin(G.startYear, 2000) + y - 1));
    var baseAbs = ay - y;
    function ayOf(yy) { return yy + baseAbs; } /* 内部相对年 → 展示用绝对年 */
    var agg = latestAgg(G, E);
    var bank = E.bank || {};
    var obs = E.series.length ? E.series[E.series.length - 1] : null;
    var cpi = obs ? obs.cpi : 100, unemp = obs ? obs.unemp : 5, phase = (obs && obs.phase) || "平稳";
    var day = 6;

    /* 1) 月度经济运行情况（每月） */
    (function () {
      var o = {
        cat: "finance", col: "jingji", outlet: "cjgc",
        title: ay + "年" + m + "月经济运行情况：重点监测企业营收同比" + pct(agg.entOutYoY) + "，城镇调查失业率" + unemp + "%",
        sub: "月度统计快报 · 企业池与省账本同口径",
        importance: 1, noAlt: true, noVoice: true, noWatch: true,
        year: y, month: m, day: day, time: "08:30",
        eventKey: "stat:mon:" + y + ":" + m,
        facts: [
          { k: "重点监测企业营收", v: fmtWan(agg.entOut) },
          { k: "营收同比", v: pct(agg.entOutYoY) },
          { k: "从业人员", v: agg.emp + " 人" },
          { k: "不良率", v: r2(bank.nplRatio) + "%" }
        ],
        body: [
          "统计部门发布" + ay + "年" + m + "月经济运行情况：重点监测企业营业收入 " + fmtWan(agg.entOut) + "，同比" + pct(agg.entOutYoY) + "；利润总额 " + fmtWan(agg.profit) + "，利润率 " + r1(agg.margin * 100) + "%。",
          "重点监测企业从业人员 " + agg.emp + " 人，一般公共预算收入 " + fmtWan(agg.fiscal) + "；CPI 同比" + pct(obs ? obs.infl / 100 : 0) + "，失业率 " + unemp + "%，周期处于「" + phase + "」区间；银行业不良率 " + r2(bank.nplRatio) + "%，信贷增速 " + r1(bank.creditGrowth) + "%" + (bank.creditTight ? "，信贷偏紧。" : "。")
        ]
      };
      var it = publish(G, E, o);
      if (it) addRelease(G, E, { kind: "mon", y: ay, m: m, title: o.title, d: { entOut: agg.entOut, entOutYoY: agg.entOutYoY, emp: agg.emp, profit: agg.profit, fiscal: agg.fiscal, npl: r2(bank.nplRatio), cpi: cpi, unemp: unemp, phase: phase } }, it);
    })();

    /* 2) 季度经济数据（1/4/7/10 月） */
    if (m === 1 || m === 4 || m === 7 || m === 10) {
      var q = m === 1 ? 4 : (m === 4 ? 1 : (m === 7 ? 2 : 3));
      var qy = m === 1 ? y - 1 : y;
      var qMonths = [q * 3 - 2, q * 3 - 1, q * 3];
      var qRecs = E.series.filter(function (s) { return s && s.y === qy && qMonths.indexOf(s.m) >= 0; });
      var qRev = 0, qProfit = 0, qEmp = 0;
      qRecs.forEach(function (s) { qRev += s.rev; qProfit += s.profit; qEmp += s.emp; });
      if (qRecs.length) { qRev = Math.round(qRev / qRecs.length); qProfit = Math.round(qProfit / qRecs.length); qEmp = Math.round(qEmp / qRecs.length); }
      else { qRev = agg.entOut; qProfit = agg.profit; qEmp = agg.emp; }
      var prevRecs = E.series.filter(function (s) { return s && s.y === qy - 1 && qMonths.indexOf(s.m) >= 0; });
      var pRev = 0; prevRecs.forEach(function (s) { pRev += s.rev; });
      if (prevRecs.length) pRev = pRev / prevRecs.length;
      var qYoY = pRev > 0 ? r3(qRev / pRev - 1) : agg.entOutYoY;
      var oq = {
        cat: "finance", col: "jingji", outlet: "cjgc",
        title: ayOf(qy) + "年第" + q + "季度经济数据：企业营收同比" + pct(qYoY) + "，地区生产总值同比" + pct(agg.gdpYoY),
        sub: "季度统计 · 企业营收与 GDP 同口径",
        importance: 2, noAlt: true, noVoice: true, noWatch: true,
        year: y, month: m, day: 10, time: "09:00",
        eventKey: "stat:q:" + qy + ":" + q,
        facts: [
          { k: "季度企业营收", v: fmtWan(qRev) },
          { k: "营收同比", v: pct(qYoY) },
          { k: "地区生产总值", v: fmtYi(agg.gdp) },
          { k: "GDP 同比", v: pct(agg.gdpYoY) }
        ],
        body: [
          "统计部门发布" + ayOf(qy) + "年第" + q + "季度经济数据：季度企业营收月均 " + fmtWan(qRev) + "，同比" + pct(qYoY) + "；利润月均 " + fmtWan(qProfit) + "，从业人员 " + qEmp + " 人。",
          "按年度账本口径，地区生产总值 " + fmtYi(agg.gdp) + "，同比" + pct(agg.gdpYoY) + "；财政收入 " + fmtWan(agg.fiscal) + "，不良率 " + r2(bank.nplRatio) + "%。季度与年度指标同源同口径。"
        ]
      };
      var itq = publish(G, E, oq);
      if (itq) addRelease(G, E, { kind: "q", y: ayOf(qy), q: q, title: oq.title, d: { qRev: qRev, qYoY: qYoY, qProfit: qProfit, qEmp: qEmp, gdp: agg.gdp, gdpYoY: agg.gdpYoY } }, itq);
    }

    /* 3) 年度统计公报（每年 1 月，发布上一年度） */
    if (m === 1) {
      var ay2 = y - 1;
      var oa = {
        cat: "nation", col: "jingji", outlet: "zsrb",
        title: ayOf(ay2) + "年国民经济和社会发展统计公报：地区生产总值" + fmtYi(agg.gdp) + "，同比增长" + pct(agg.gdpYoY),
        sub: "年度统计公报 · 同口径发布",
        importance: 3, noAlt: true, noVoice: true, noWatch: true,
        year: y, month: 1, day: 12, time: "09:00",
        eventKey: "stat:year:" + ay2,
        facts: [
          { k: "地区生产总值", v: fmtYi(agg.gdp) },
          { k: "GDP 同比", v: pct(agg.gdpYoY) },
          { k: "重点监测企业营收", v: fmtWan(agg.entOut) },
          { k: "营收同比", v: pct(agg.entOutYoY) },
          { k: "从业人员", v: agg.emp + " 人" },
          { k: "一般公共预算收入", v: fmtWan(agg.fiscal) },
          { k: "居民消费价格", v: r2(cpi) + "（同比" + pct(obs ? obs.infl / 100 : 0) + "）" },
          { k: "城镇调查失业率", v: unemp + "%" },
          { k: "银行业不良率", v: r2(bank.nplRatio) + "%" }
        ],
        body: [
          ayOf(ay2) + "年，东澜国地区生产总值 " + fmtYi(agg.gdp) + "，按可比口径比上年" + pct(agg.gdpYoY) + "；重点监测企业营业收入 " + fmtWan(agg.entOut) + "，同比" + pct(agg.entOutYoY) + "，利润总额 " + fmtWan(agg.profit) + "，利润率 " + r1(agg.margin * 100) + "%。",
          "年末重点监测企业从业人员 " + agg.emp + " 人，一般公共预算收入 " + fmtWan(agg.fiscal) + "；CPI " + r2(cpi) + "，城镇调查失业率 " + unemp + "%，周期处于「" + phase + "」区间；银行业不良率 " + r2(bank.nplRatio) + "%，信贷增速 " + r1(bank.creditGrowth) + "%。本公报与月度、季度、地方发布同取一套省账本与企业池数据，口径一致。"
        ]
      };
      var ita = publish(G, E, oa);
      if (ita) addRelease(G, E, { kind: "year", y: ayOf(ay2), title: oa.title, d: { gdp: agg.gdp, gdpYoY: agg.gdpYoY, entOut: agg.entOut, entOutYoY: agg.entOutYoY, profit: agg.profit, margin: agg.margin, emp: agg.emp, tax: agg.tax, fiscal: agg.fiscal, cpi: cpi, unemp: unemp, npl: r2(bank.nplRatio), creditGrowth: r1(bank.creditGrowth) } }, ita);
    }

    /* 4) 地方统计报告（双月轮值一个省） */
    if (m % 2 === 1) (function () {
      var prs = provRows(G); if (!prs.length) return;
      var idx = Math.abs(h32(seed + "|locidx|" + (y * 6 + Math.floor(m / 2)))) % prs.length;
      var row = prs[idx], led = row.ledger || {};
      var M = null; try { M = (HX.macro && HX.macro.ensure) ? HX.macro.ensure(G) : null; } catch (eM) { }
      var mp = (M && M.prov && M.prov[row.name]) || {};
      var gy = fin(E.provYoy[row.name], 0);
      var og = fin(led.outputGrowth, 0);
      var pu = r2(fin(mp.unemployment, 0));
      var ol = {
        cat: "local", col: "difang", outlet: provOutlet(G, row.name),
        title: row.name + "统计报告：地区生产总值同比" + pct(gy) + "，企业营收同比" + pct(og),
        sub: "地方统计报告 · 取自本省账本",
        importance: 1, noAlt: true, noVoice: true, noWatch: true,
        year: y, month: m, day: 14, time: "10:00",
        eventKey: "stat:loc:" + row.name + ":" + y + ":" + m,
        facts: [
          { k: "地区", v: row.name },
          { k: "地区生产总值", v: fmtYi(row.gdp) },
          { k: "GDP 同比", v: pct(gy) },
          { k: "企业营收", v: fmtWan(led.enterpriseOutput) },
          { k: "营收同比", v: pct(og) },
          { k: "一般公共预算收入", v: fmtWan(led.revenue) }
        ],
        body: [
          row.name + "统计部门发布报告：" + row.name + "地区生产总值 " + fmtYi(row.gdp) + "，同比" + pct(gy) + "；重点监测企业营业收入 " + fmtWan(led.enterpriseOutput) + "，同比" + pct(og) + "，利润总额 " + fmtWan(fin(led.enterpriseOutput, 0) * fin(led.margin, 0)) + "。",
          "全省一般公共预算收入 " + fmtWan(led.revenue) + "，企业从业人员 " + fin(led.sectorEmployment, 0) + " 人，失业率 " + pu + "%，CPI " + r2(fin(mp.cpi, 100)) + "。"
        ]
      };
      var itl = publish(G, E, ol);
      if (itl) addRelease(G, E, { kind: "local", y: ay, m: m, prov: row.name, title: ol.title, d: { prov: row.name, gdp: row.gdp, gdpYoY: gy, entOut: fin(led.enterpriseOutput, 0), entOutYoY: og, revenue: fin(led.revenue, 0), unemp: pu } }, itl);
    })();

    /* 5) 行业专题报告（双月轮值一个行业） */
    if (m % 2 === 0) (function () {
      var k = INDS[Math.abs(h32(seed + "|indidx|" + (y * 6 + Math.floor(m / 2)))) % INDS.length];
      var cur = currentAgg(G).byInd[k];
      var snap = (E.indSnap && E.indSnap.byInd && E.indSnap.byInd[k]) || null;
      var prev = (E.indPrev && E.indPrev.byInd && E.indPrev.byInd[k]) || null;
      var baseRev = snap ? snap.rev : cur.rev;
      var pRev = prev ? prev.rev : 0;
      var yoy = pRev > 0 ? r3(baseRev / pRev - 1) : 0;
      var mood = (E.mood && E.mood.byInd && E.mood.byInd[k]) || { grow: 0, risk: 0 };
      var price = 100;
      try {
        var M2 = (HX.macro && HX.macro.ensure) ? HX.macro.ensure(G) : null;
        var ps = M2 && M2.prov ? Object.keys(M2.prov) : [];
        var psum = 0, pn = 0;
        ps.forEach(function (pn2) {
          var g = M2.prov[pn2] && M2.prov[pn2].goods && M2.prov[pn2].goods[SENS[k].raw];
          if (g && g.p) { psum += g.p; pn++; }
        });
        if (pn) price = r1(psum / pn);
      } catch (eP3) { }
      var oi = {
        cat: "finance", col: "jingji", outlet: "cygc",
        title: IND_N[k] + "业专题报告：营收同比" + pct(yoy) + "，从业人员 " + Math.round(cur.emp) + " 人",
        sub: "行业专题 · " + SENS[k].note.slice(0, 18),
        importance: 1, noAlt: true, noVoice: true, noWatch: true,
        year: y, month: m, day: 16, time: "10:30",
        eventKey: "stat:ind:" + k + ":" + y + ":" + m,
        facts: [
          { k: "行业", v: IND_N[k] },
          { k: "企业数", v: cur.n + " 家" },
          { k: "营业收入", v: fmtWan(baseRev) },
          { k: "营收同比", v: pct(yoy) },
          { k: "利润总额", v: fmtWan(snap ? snap.profit : cur.profit) },
          { k: "主要原料价格指数", v: price }
        ],
        body: [
          IND_N[k] + "业专题报告：" + ay + "年" + m + "月全行业" + cur.n + "家重点企业营业收入 " + fmtWan(baseRev) + "，同比" + pct(yoy) + "；利润总额 " + fmtWan(snap ? snap.profit : cur.profit) + "，从业人员 " + Math.round(cur.emp) + " 人。",
          "行业敏感度：" + SENS[k].note + "。月度景气传导 " + r3(mood.grow) + "、风险传导 " + r3(mood.risk) + "，主要原料价格指数 " + price + "。"
        ]
      };
      var iti = publish(G, E, oi);
      if (iti) addRelease(G, E, { kind: "ind", y: ay, m: m, ind: k, title: oi.title, d: { ind: k, rev: baseRev, yoy: yoy, profit: snap ? snap.profit : cur.profit, emp: Math.round(cur.emp), n: cur.n, price: price, moodGrow: mood.grow, moodRisk: mood.risk } }, iti);
    })();
  }

  /* ============================================================
     十一、月度推进（HX.wtime 调度入口）
     ============================================================ */
  function monthTick(G, c) {
    G = G || G_(); if (!G || !c) return null;
    var E = ensure(G); if (!E) return null;
    var y = fin(c.year, fin(G.year, 1)), m = fin(c.month, fin(G.month, 1));
    var ym = ymOf(y, m);
    if (E.ym === ym) return E;
    var ay = c.ay || (fin(G.startYear, 2000) + y - 1);
    var ctx = { ay: ay, year: y, month: m, ym: ym };
    syncEnts(G, E);
    if (m === 1) {
      try { annualReview(G, E, ctx); } catch (e1) { }
    }
    try { monthlyEffects(G, E, ctx); } catch (e2) { }
    try { mgmtMonthly(G, E, ctx); } catch (e3) { }
    try { monthlyObserve(G, E, ctx); } catch (e4) { }
    try { bankTick(G, E, ctx); } catch (e5) { }
    try { chainTick(G, E, ctx); } catch (e6) { }
    try { statsTick(G, E, ctx); } catch (e7) { }
    E.ym = ym;
    E.stat.months++;
    return E;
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
          key: "econ:month:" + Y + ":" + mm, at: ms(Y, mm, 3, 9, 0),
          label: Y + "年" + mm + "月经济运行与统计发布",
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
     十三、查询辅助
     ============================================================ */
  function overviewOf(G) {
    var E = ensure(G); if (!E) return null;
    var agg = latestAgg(G, E);
    var cur = currentAgg(G);
    var bank = E.bank || {};
    return {
      agg: agg, cur: cur.agg, byInd: cur.byInd, bank: bank, mood: E.mood || null,
      series: E.series.slice(-12), yearAgg: E.yearAgg.slice(),
      relCnt: E.relCnt, stat: E.stat, phase: (E.series.length ? E.series[E.series.length - 1].phase : "平稳")
    };
  }
  function releasesOf(G) { var E = ensure(G); return E ? E.releases : []; }
  function chainsOf(G) { var E = ensure(G); return E ? E.chains : []; }
  function bankOf(G) { var E = ensure(G); return E ? { bank: E.bank, hist: E.bankHist } : null; }
  function transfersOf(G) { var E = ensure(G); return E ? E.transfers : []; }
  function moodOf(G, k) { var E = ensure(G); if (!E || !E.mood || !E.mood.byInd) return null; return E.mood.byInd[k] || null; }

  /* ============================================================
     十四、界面（G.screen === "econ"）
     ============================================================ */
  function injectCss() {
    if (!root.document || root.document.getElementById("ec-css")) return;
    var st = root.document.createElement("style"); st.id = "ec-css";
    st.textContent = [
      ".ec-wrap{max-width:1240px;margin:0 auto}",
      ".ec-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}",
      ".ec-tab{min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);color:var(--ink-2);font-size:13px;cursor:pointer}",
      ".ec-tab.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".ec-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:14px 16px;margin-bottom:14px}",
      ".ec-panel h3{margin:0 0 10px;font-size:15px;color:var(--ink)}",
      ".ec-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      ".ec-kpi{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:10px 12px}",
      ".ec-kpi span{display:block;font-size:11px;color:var(--ink-3)}",
      ".ec-kpi b{display:block;font-size:16px;margin-top:4px;color:var(--ink)}",
      ".ec-row{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:12px 14px;margin-bottom:10px}",
      ".ec-row.on{border-color:var(--seal);background:var(--paper)}",
      ".ec-row .t{font-size:14px;font-weight:600;color:var(--ink)}",
      ".ec-meta{font-size:12px;color:var(--ink-3);line-height:1.65}",
      ".ec-badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;border:1px solid var(--line-2);background:var(--paper-3);color:var(--ink-2);margin-right:5px}",
      ".ec-badge.seal{color:var(--seal);border-color:var(--seal-soft);background:var(--seal-soft)}",
      ".ec-badge.pine{color:var(--pine);border-color:var(--pine-soft);background:var(--pine-soft)}",
      ".ec-badge.gold{color:var(--gold);border-color:var(--gold-soft);background:var(--gold-soft)}",
      ".ec-picks{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}",
      ".ec-pick{min-height:44px;padding:0 12px;border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper);color:var(--ink-2);font-size:12.5px;cursor:pointer}",
      ".ec-pick.on{background:var(--navy);border-color:var(--navy);color:var(--paper)}",
      ".ec-tbl{width:100%;border-collapse:collapse;font-size:12.5px}",
      ".ec-tbl th{text-align:left;font-weight:600;color:var(--ink-3);padding:6px 8px;border-bottom:1px solid var(--line-2);white-space:nowrap}",
      ".ec-tbl td{padding:7px 8px;border-bottom:1px dashed var(--line);color:var(--ink-2);vertical-align:top}",
      ".ec-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}",
      ".ec-bar{height:6px;border-radius:4px;background:var(--paper-3);overflow:hidden;margin-top:4px}",
      ".ec-bar i{display:block;height:100%;background:var(--navy)}",
      ".ec-btn{min-height:44px;padding:0 14px;border-radius:var(--r);border:1px solid var(--navy);background:var(--navy);color:var(--paper);font-size:13px;cursor:pointer}",
      ".ec-btn.ghost{background:var(--paper-2);color:var(--ink-2);border-color:var(--line-2)}",
      ".ec-ok{color:var(--pine)}.ec-bad{color:var(--seal)}",
      ".ec-step{border-left:2px solid var(--line-2);padding:4px 0 8px 12px;margin-left:4px}",
      ".ec-step.done{border-left-color:var(--pine)}",
      "@media (max-width:980px){.ec-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      ".ec-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
      "@media (max-width:760px){.ec-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ec-panel{padding:12px}.ec-tab{flex:1 1 auto}.ec-grid2{grid-template-columns:1fr}}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(st);
    try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
  }
  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var E = ensure(G);
    if (opts && opts.tab) E.ui.tab = opts.tab;
    if (opts && opts.prov) E.ui.prov = opts.prov;
    if (typeof root.openScreen === "function") root.openScreen("econ");
    else { G.screen = "econ"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function setTab(tab) { var G = G_(); if (!G) return; var E = ensure(G); E.ui.tab = tab; if (typeof root.render === "function") root.render(); }
  function setProv(prov) { var G = G_(); if (!G) return; var E = ensure(G); E.ui.prov = prov; if (typeof root.render === "function") root.render(); }
  function setChain(id) { var G = G_(); if (!G) return; var E = ensure(G); E.ui.chainId = id; if (typeof root.render === "function") root.render(); }
  function canBack() { return false; }
  function back() { return false; }
  function onPop() { if (typeof root.closeScreen === "function") root.closeScreen(); }

  function tabBar(E) {
    var tabs = [["overview", "经济概览"], ["stats", "统计发布"], ["ent", "企业生命周期"], ["chain", "破产连锁"], ["bank", "银行与周期"]];
    return '<div class="ec-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="ec-tab' + (E.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (E.ui.tab === t[0]) + '" onclick="HX.econ.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
  }
  function provPicks(G, E) {
    var names = provRows(G).map(function (r) { return r.name; });
    return '<div class="ec-picks">' + names.map(function (n) {
      return '<button class="ec-pick' + (E.ui.prov === n ? " on" : "") + '" onclick="HX.econ.setProv(\'' + esc(n) + '\')">' + esc(shortProv(n)) + "</button>";
    }).join("") + "</div>";
  }
  function overviewTabHtml(G, E) {
    var ov = overviewOf(G);
    var agg = ov.agg, bank = ov.bank, mood = ov.mood || { byInd: {} };
    var cur = ov.byInd;
    var h = '<div class="ec-kpis">'
      + '<div class="ec-kpi"><span>地区生产总值（最新年度账本）</span><b>' + fmtYi(agg.gdp) + '</b></div>'
      + '<div class="ec-kpi"><span>GDP 同比 / 企业营收同比</span><b>' + pct(agg.gdpYoY) + " / " + pct(agg.entOutYoY) + '</b></div>'
      + '<div class="ec-kpi"><span>从业人员 / 企业利润</span><b>' + agg.emp + " 人 / " + fmtWan(agg.profit) + '</b></div>'
      + '<div class="ec-kpi"><span>周期区间 / 信贷</span><b>' + esc(ov.phase) + " · " + (bank.creditTight ? '<span class="ec-bad">偏紧</span>' : '<span class="ec-ok">平稳</span>') + '</b></div>'
      + "</div>";
    var V = HX.viz || null;
    if (V && E.series && E.series.length >= 2) {
      var revs = E.series.slice(-24).map(function (x) { return fin(x.rev, 0); });
      var profs = E.series.slice(-24).map(function (x) { return fin(x.profit, 0); });
      h += '<div class="ec-panel"><h3>近 ' + revs.length + ' 个月重点监测企业营收与利润（万元）</h3><div class="ec-grid2"><div>' + V.line(revs, { color: "#2f7a4f", label: "企业营收", w: 320, h: 76, l0: "最早", l1: "最新", unit: " 万元", d: 0 }) + '</div><div>' + V.line(profs, { color: "#b8912f", label: "企业利润", w: 320, h: 76, l0: "最早", l1: "最新", unit: " 万元", d: 0 }) + '</div></div></div>';
    }
    if (V) {
      h += '<div class="ec-panel"><h3>五大行业营收分布（万元 / 亿元）</h3>' + V.bars(INDS.map(function (k, i) { var x = cur[k] || { rev: 0 }; return { n: IND_N[k], v: fin(x.rev, 0), t: fmtWan(x.rev), c: V.pal[i % V.pal.length] }; }), { unit: " 万元" }) + '</div>';
    }
    h += '<div class="ec-panel"><h3>经济周期与金融</h3>'
      + '<div class="ec-meta">周期波幅 ' + r2(bank.cycle) + " · 居民消费价格 " + r2(ov.series.length ? ov.series[ov.series.length - 1].cpi : 100)
      + " · 城镇调查失业率 " + r2(ov.series.length ? ov.series[ov.series.length - 1].unemp : 0) + "%"
      + " · 银行不良率 " + r2(bank.nplRatio) + "% · 信贷增速 " + r1(bank.creditGrowth) + "%</div>"
      + '<div class="ec-meta" style="margin-top:6px">信贷传导：不良率上升 → 信贷增速回落 → 高负债企业利率上浮（+1.2 个百分点）且融资收紧 → 高负债企业景气与风险承压。</div></div>';
    h += '<div class="ec-panel"><h3>行业分化（营收 / 利润 / 就业 / 月度景气与风险传导）</h3><div class="ec-scroll"><table class="ec-tbl"><thead><tr><th>行业</th><th>企业</th><th>营收</th><th>利润</th><th>就业</th><th>景气传导</th><th>风险传导</th></tr></thead><tbody>';
    INDS.forEach(function (k) {
      var x = cur[k] || { n: 0, rev: 0, profit: 0, emp: 0 };
      var md = mood.byInd && mood.byInd[k] ? mood.byInd[k] : { grow: 0, risk: 0 };
      h += "<tr><td><b>" + IND_N[k] + "</b></td><td>" + x.n + " 家</td><td>" + fmtWan(x.rev) + "</td><td>" + fmtWan(x.profit) + "</td><td>" + Math.round(x.emp) + " 人</td><td>" + r3(md.grow) + "</td><td>" + r3(md.risk) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    INDS.forEach(function (k) { h += '<div class="ec-meta" style="margin-top:4px"><b>' + IND_N[k] + '：</b>' + esc(SENS[k].note) + "</div>"; });
    h += "</div>";
    var tr = transfersOf(G);
    h += '<div class="ec-panel"><h3>产业转移观察</h3>';
    if (!tr.length) h += '<div class="ec-meta">年度结算后按各省分行业营收增量识别产业转移方向。</div>';
    else {
      tr.slice().reverse().forEach(function (t) {
        h += '<div class="ec-row"><div class="t">' + esc(absY(G, t.y) + " 年 · " + t.indName + "业：" + shortProv(t.from) + " → " + shortProv(t.to)) + '</div><div class="ec-meta">' + esc(t.note) + "；转入地营收增加约 " + fmtWan(t.gain) + "，转出地回落约 " + fmtWan(-t.loss) + "</div></div>";
      });
    }
    h += "</div>";
    return h;
  }
  function statsTabHtml(G, E) {
    var rc = E.relCnt || {};
    var agg = latestAgg(G, E);
    var h = '<div class="ec-kpis">'
      + '<div class="ec-kpi"><span>月度经济运行</span><b>' + fin(rc.mon, 0) + ' 期</b></div>'
      + '<div class="ec-kpi"><span>季度经济数据</span><b>' + fin(rc.q, 0) + ' 期</b></div>'
      + '<div class="ec-kpi"><span>年度统计公报</span><b>' + fin(rc.year, 0) + ' 期</b></div>'
      + '<div class="ec-kpi"><span>地方 / 行业报告</span><b>' + fin(rc.local, 0) + " / " + fin(rc.ind, 0) + ' 期</b></div>'
      + "</div>";
    var V2 = HX.viz || null;
    if (V2 && E.series && E.series.length >= 2) {
      var cpis = E.series.slice(-24).map(function (x) { return fin(x.cpi, 100); });
      var uns = E.series.slice(-24).map(function (x) { return fin(x.unemp, 5); });
      h += '<div class="ec-panel"><h3>居民消费价格与城镇调查失业率（近 ' + cpis.length + ' 个月）</h3><div class="ec-grid2"><div>' + V2.line(cpis, { color: "#b4552d", label: "CPI", w: 320, h: 76, l0: "最早", l1: "最新", unit: "", d: 1, min: Math.min.apply(null, cpis) - 0.5, max: Math.max.apply(null, cpis) + 0.5 }) + '</div><div>' + V2.line(uns, { color: "#3f6ea8", label: "失业率", w: 320, h: 76, l0: "最早", l1: "最新", unit: "%", d: 1, min: Math.min.apply(null, uns) - 0.3, max: Math.max.apply(null, uns) + 0.3 }) + '</div></div></div>';
    }
    h += '<div class="ec-panel"><h3>最新年度账本口径</h3><div class="ec-meta">地区生产总值 ' + fmtYi(agg.gdp) + "（同比" + pct(agg.gdpYoY) + "） · 重点企业样本营收 " + fmtWan(agg.entOut) + "（同比" + pct(agg.entOutYoY) + "） · 利润 " + fmtWan(agg.profit) + " · 样本企业就业 " + agg.emp + " 人 · 财政 " + fmtWan(agg.fiscal) + "</div>"
      + '<div class="ec-meta" style="margin-top:6px">统计发布口径与内部账本同源：GDP 取省 GDP 账本全口径，企业营收、利润、就业取重点企业样本账本（非全部市场主体）；月度/季度/年度/地方/行业五类发布共用一套数据，不出现「公布增长而内部下降」。</div></div>';
    h += '<div class="ec-panel"><h3>已发布统计（最近 ' + E.releases.length + ' 期）</h3>';
    if (!E.releases.length) h += '<div class="ec-meta">尚未到月度统计发布时点。</div>';
    var KN = { mon: "月度经济运行", q: "季度经济数据", year: "年度统计公报", local: "地方统计报告", ind: "行业专题报告" };
    E.releases.slice().reverse().forEach(function (r) {
      var d = r.d || {};
      var line = "";
      if (r.kind === "mon") line = "企业营收 " + fmtWan(d.entOut) + "（同比" + pct(d.entOutYoY) + "） · 利润 " + fmtWan(d.profit) + " · 就业 " + d.emp + " 人 · 不良率 " + d.npl + "%";
      else if (r.kind === "q") line = "季度企业营收 " + fmtWan(d.qRev) + "（同比" + pct(d.qYoY) + "） · GDP " + fmtYi(d.gdp) + "（同比" + pct(d.gdpYoY) + "）";
      else if (r.kind === "year") line = "GDP " + fmtYi(d.gdp) + "（同比" + pct(d.gdpYoY) + "） · 企业营收 " + fmtWan(d.entOut) + "（同比" + pct(d.entOutYoY) + "） · CPI " + d.cpi + " · 失业率 " + d.unemp + "%";
      else if (r.kind === "local") line = esc(r.prov || "") + " · GDP " + fmtYi(d.gdp) + "（同比" + pct(d.gdpYoY) + "） · 企业营收同比" + pct(d.entOutYoY) + " · 财政收入 " + fmtWan(d.revenue);
      else line = IND_N[r.ind] + " · 营收 " + fmtWan(d.rev) + "（同比" + pct(d.yoy) + "） · 利润 " + fmtWan(d.profit) + " · 原料价格 " + d.price;
      h += '<div class="ec-row"><div class="t">' + esc(r.title) + ' <span class="ec-badge' + (r.kind === "year" ? " seal" : (r.kind === "q" ? " gold" : "")) + '">' + (KN[r.kind] || r.kind) + "</span></div>"
        + '<div class="ec-meta">' + esc((r.y || "") + " 年" + (r.m ? " " + r.m + " 月" : "")) + " · " + line + "</div>"
        + (r.newsId ? '<div style="margin-top:6px"><button class="ec-btn ghost" onclick="HX.news.openArticle(\'' + esc(r.newsId) + '\')">查看报道</button></div>' : "")
        + "</div>";
    });
    h += "</div>";
    return h;
  }
  function entTabHtml(G, E) {
    var prov = E.ui.prov || playerProv(G);
    var row = provRowByName(G, prov);
    var ents = (row && row.enterprises) || [];
    var alive = ents.filter(function (en) { return en && (!en.status || en.status === "active"); });
    var stageCnt = {};
    ents.forEach(function (en) { if (!en) return; var s = en.status === "bankrupt" ? "bankrupt" : (en.stage || "new"); stageCnt[s] = (stageCnt[s] || 0) + 1; });
    var h = '<div class="ec-panel"><h3>' + esc(prov) + '企业生命周期</h3>'
      + '<div class="ec-kpis">'
      + '<div class="ec-kpi"><span>企业总数 / 在营</span><b>' + ents.length + " / " + alive.length + '</b></div>'
      + '<div class="ec-kpi"><span>筹建 / 成长 / 成熟</span><b>' + fin(stageCnt.new, 0) + " / " + fin(stageCnt.growing, 0) + " / " + fin(stageCnt.mature, 0) + '</b></div>'
      + '<div class="ec-kpi"><span>收缩 / 破产 / 被收购</span><b>' + fin(stageCnt.declining, 0) + " / " + fin(stageCnt.bankrupt, 0) + " / " + fin(stageCnt.merged, 0) + '</b></div>'
      + '<div class="ec-kpi"><span>累计融资 / 重组 / 收购</span><b>' + fmtWan(E.stat.fin) + " / " + E.stat.restruct + " / " + E.stat.acquire + '</b></div>'
      + "</div>" + ((HX.viz) ? '<div class="ec-panel" style="margin-top:0"><h3>企业生命周期阶段分布（' + esc(prov) + '）</h3>' + HX.viz.bars([["new", "筹建"], ["growing", "成长"], ["mature", "成熟"], ["declining", "收缩"], ["bankrupt", "破产"], ["merged", "被收购"]].map(function (x, i) { return { n: x[1], v: fin(stageCnt[x[0]], 0), t: fin(stageCnt[x[0]], 0) + " 家", c: HX.viz.pal[i % HX.viz.pal.length] }; }), { unit: " 家" }) + "</div>" : "") + provPicks(G, E);
    var list = ents.slice().sort(function (a, b) { return fin(b.revenue, 0) - fin(a.revenue, 0); }).slice(0, 12);
    if (!list.length) h += '<div class="ec-meta">该省暂无重点企业样本。</div>';
    list.forEach(function (en) {
      var mg = mgmtOf(G, en);
      var g = en.goal || { k: "open", p: 0 };
      var st = en.status === "bankrupt" ? "bankrupt" : (en.stage || "new");
      var badgeCls = st === "bankrupt" ? "seal" : (st === "merged" ? "gold" : (st === "declining" ? "seal" : (st === "growing" ? "pine" : "")));
      h += '<div class="ec-row"><div class="t">' + esc(en.name) + ' <span class="ec-badge">' + esc(en.industryName || IND_N[en.industry] || "") + '</span><span class="ec-badge ' + badgeCls + '">' + esc(STAGE_N[st] || st) + '</span></div>'
        + '<div class="ec-meta">管理层：董事长 ' + esc(mg.chair) + "（" + mg.chairAge + "岁） · 总经理 " + esc(mg.gm) + "（" + mg.gmAge + "岁） · 财务负责人 " + esc(mg.cfo) + "（" + mg.cfoAge + "岁）</div>"
        + '<div class="ec-meta">经营目标：' + esc(goalName(g.k)) + " · 进度 " + fin(g.p, 0) + '%<div class="ec-bar"><i style="width:' + clamp(fin(g.p, 0), 0, 100) + '%"></i></div></div>'
        + '<div class="ec-meta">营收 ' + fmtWan(en.revenue) + " · 利润 " + fmtWan(en.profit) + " · 职工 " + fin(en.employees, 0) + " 人 · 债务 " + fmtWan(en.debt) + " · 风险 " + fin(en.risk, 0) + " · 累计融资 " + fmtWan(en.fin && en.fin.loan) + "</div>"
        + '<div class="ec-meta">月度景气传导 ' + r3(en.econGrow) + " · 风险传导 " + r3(en.econRisk) + (en.rateAdd > 0 ? ' · <span class="ec-bad">融资利率上浮</span>' : "") + "</div>"
        + ((en.lc && en.lc.length) ? '<div class="ec-meta"><b>生命周期：</b>' + en.lc.map(esc).join(" → ") + "</div>" : "")
        + "</div>";
    });
    h += "</div>";
    var ll = E.lifeLog.slice(-10).reverse();
    h += '<div class="ec-panel"><h3>近期企业动态（管理层自主决策）</h3>';
    if (!ll.length) h += '<div class="ec-meta">暂无。</div>';
    ll.forEach(function (x) { h += '<div class="ec-row"><div class="ec-meta"><b>' + esc(absY(G, x.y) + " 年 · " + x.p + " · " + x.k) + "</b>：" + esc(x.x) + "</div></div>"; });
    h += "</div>";
    return h;
  }
  function chainTabHtml(G, E) {
    var chs = E.chains.slice().reverse();
    var h = '<div class="ec-panel"><h3>大型企业破产连锁（八环，每一环都有后续）</h3>'
      + '<div class="ec-meta">触发条件：破产企业涉及职工 ≥420 人，或规模系数 ≥1.45 且职工 ≥200 人，或营收 ≥1.8 亿元。累计连锁 ' + E.stat.chain + " 起，当前保留 " + chs.length + " 起。</div></div>";
    if (!chs.length) h += '<div class="ec-panel"><div class="ec-meta">尚未发生符合条件的大型企业破产。企业与经济系统持续运转，破产连锁会在发生后逐月推进。</div></div>';
    chs.forEach(function (ch) {
      h += '<div class="ec-panel"><h3>' + esc(ch.entName) + ' <span class="ec-badge">' + esc(ch.prov + " · " + ch.indName) + '</span><span class="ec-badge ' + (ch.status === "done" ? "pine" : "seal") + '">' + (ch.status === "done" ? "已完结" : "进行中") + "</span></h3>"
        + '<div class="ec-meta">职工 ' + ch.jobs + " 人 · 债务 " + fmtWan(ch.debt) + " · 年税收约 " + fmtWan(ch.taxLost) + " · 破产时间 " + esc((ch.y ? absY(G, ch.y) : "") + " 年 " + (ch.m || "") + " 月") + (ch.watchId ? ' · <span class="ec-badge gold">已列督办</span>' : "") + (ch.pendingId ? ' · <span class="ec-badge pine">已提省政府议题</span>' : "") + "</div>";
      for (var i = 0; i < 8; i++) {
        var done = ch.steps && ch.steps[i];
        h += '<div class="ec-step' + (done ? " done" : "") + '"><div class="ec-meta"><b>' + (i + 1) + ". " + esc(STEP_N[i]) + "</b>" + (done ? "（" + esc((done.y ? absY(G, done.y) : "") + " 年 " + (done.m || "") + " 月）") : "（待推进）") + "</div>";
        if (done) {
          h += '<div class="ec-meta">' + esc(done.text || "") + (done.title ? " · " + esc(done.title) : "") + "</div>";
          if (done.newsId) h += '<div style="margin-top:4px"><button class="ec-btn ghost" onclick="HX.news.openArticle(\'' + esc(done.newsId) + '\')">查看报道</button></div>';
        }
        h += "</div>";
      }
      if (ch.acc) h += '<div class="ec-meta" style="margin-top:6px"><b>问责/处置：</b>' + esc(ch.acc.action + " · " + ch.acc.post + " " + ch.acc.who + "（" + absY(G, ch.acc.y) + " 年 " + ch.acc.m + " 月）") + "</div>";
      if (ch.reemploy) h += '<div class="ec-meta"><b>六个月后：</b>实现再就业 ' + ch.reemploy + " 人，再就业率约 " + Math.round(ch.reemploy / Math.max(1, ch.jobs) * 100) + "%</div>";
      h += "</div>";
    });
    return h;
  }
  function bankTabHtml(G, E) {
    var b = E.bank || {}, hist = E.bankHist.slice().reverse();
    var h = '<div class="ec-kpis">'
      + '<div class="ec-kpi"><span>银行业不良贷款率</span><b>' + r2(b.nplRatio) + '%</b></div>'
      + '<div class="ec-kpi"><span>不良债务 / 企业债务</span><b>' + fmtWan(b.badDebt) + " / " + fmtWan(b.totalDebt) + '</b></div>'
      + '<div class="ec-kpi"><span>信贷增速</span><b>' + r1(b.creditGrowth) + '%</b></div>'
      + '<div class="ec-kpi"><span>信贷环境</span><b>' + (b.creditTight ? '<span class="ec-bad">偏紧</span>' : '<span class="ec-ok">平稳</span>') + '</b></div>'
      + "</div>";
    h += '<div class="ec-panel"><h3>坏账与信贷传导</h3>'
      + '<div class="ec-meta">不良债务口径：破产两年内企业债务的 85% + 收缩期高风险企业债务的 25% + 连续两年亏损企业债务的 8%（破产两年以上按处置进度折算）。信贷增速 = 11.5 − max(0, 不良率−2.2)×1.35 + 周期波幅×2.5 − (失业率−5)×0.35。</div>'
      + '<div class="ec-meta" style="margin-top:6px">不良率 ≥5.5% 或信贷增速 &lt;2.5% 时信贷环境转为偏紧：高负债企业（债务/投资 &gt;0.35）融资利率上浮 1.2 个百分点、景气承压、管理层新增融资受阻，其余企业利率上浮 0.4 个百分点。</div></div>';
    if (HX.viz && E.bankHist.length >= 2) {
      var bh = E.bankHist.slice(-18);
      h += '<div class="ec-panel"><h3>近 ' + bh.length + ' 个月不良率与信贷增速</h3><div class="ec-grid2"><div>' + HX.viz.line(bh.map(function (x) { return fin(x.npl, 0); }), { color: "#9a2b2b", label: "不良率", w: 320, h: 76, l0: "最早", l1: "最新", unit: "%", d: 2 }) + '</div><div>' + HX.viz.line(bh.map(function (x) { return fin(x.cg, 0); }), { color: "#2f7a4f", label: "信贷增速", w: 320, h: 76, l0: "最早", l1: "最新", unit: "%", d: 1 }) + '</div></div></div>';
    }
    h += '<div class="ec-panel"><h3>近 18 个月银行与信贷</h3><div class="ec-scroll"><table class="ec-tbl"><thead><tr><th>时间</th><th>不良率</th><th>不良债务</th><th>信贷增速</th><th>信贷环境</th></tr></thead><tbody>';
    hist.forEach(function (x) {
      h += "<tr><td>" + esc(absY(G, x.y) + " 年 " + x.m + " 月") + "</td><td>" + r2(x.npl) + "%</td><td>" + fmtWan(x.bad) + "</td><td>" + r1(x.cg) + "%</td><td>" + (x.tight ? '<span class="ec-bad">偏紧</span>' : '<span class="ec-ok">平稳</span>') + "</td></tr>";
    });
    if (!hist.length) h += '<tr><td colspan="5">尚无数据</td></tr>';
    h += "</tbody></table></div></div>";
    return h;
  }

  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var E = ensure(G);
    syncEnts(G, E);
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("经济运行", "企业生命周期 · 经济周期 · 统计发布 · 破产连锁", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var body = tabBar(E);
    if (E.ui.tab === "stats") body += statsTabHtml(G, E);
    else if (E.ui.tab === "ent") body += entTabHtml(G, E);
    else if (E.ui.tab === "chain") body += chainTabHtml(G, E);
    else if (E.ui.tab === "bank") body += bankTabHtml(G, E);
    else body += overviewTabHtml(G, E);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="ec-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     十五、自检
     ============================================================ */
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var E = ensure(G);
      if (!E) return ["HX.econ 没挂上"];
      try { syncEnts(G, E); } catch (eS) { }
      if (E.series.length > 24) flags.push("月度序列超上限");
      if (E.releases.length > 20) flags.push("统计发布超上限");
      if (E.chains.length > 10) flags.push("破产连锁超上限");
      if (E.bankHist.length > 18) flags.push("银行史超上限");
      if (E.lifeLog.length > 60) flags.push("企业动态超上限");
      if (E.transfers.length > 8) flags.push("产业转移超上限");
      if (!(E.bank.nplRatio >= 0 && E.bank.nplRatio <= 40)) flags.push("不良率异常：" + E.bank.nplRatio);
      if (!(E.bank.creditGrowth >= -20 && E.bank.creditGrowth <= 30)) flags.push("信贷增速异常：" + E.bank.creditGrowth);
      E.chains.forEach(function (ch) {
        if (!ch || !ch.id) flags.push("连锁缺 ID");
        if (ch.steps && ch.steps.length > 8) flags.push("连锁步骤超上限：" + ch.id);
      });
      var checked = 0;
      provRows(G).forEach(function (row) {
        (row.enterprises || []).forEach(function (en) {
          if (!en || checked >= 12) return;
          if (!en.goal || !GOAL_NAME[en.goal.k]) flags.push("企业缺经营目标：" + en.name);
          var mg = mgmtOf(G, en);
          if (!mg || !mg.chair || !mg.gm || !mg.cfo) flags.push("企业缺管理层：" + en.name);
          checked++;
        });
      });
      ["mon", "q", "year", "local", "ind"].forEach(function (k) {
        if (typeof E.relCnt[k] !== "number") flags.push("统计计数缺失：" + k);
      });
      if (E.lastAnnual) {
        var d = E.lastAnnual.d || {};
        if (typeof d.gdpYoY !== "number" || typeof d.entOutYoY !== "number") flags.push("年度公报缺核心增速");
      }
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  HX.econ = {
    ensure: ensure, open: open, setTab: setTab, setProv: setProv, setChain: setChain, screenHtml: screenHtml,
    canBack: canBack, back: back, onPop: onPop,
    monthTick: monthTick, selfTest: selfTest,
    overviewOf: overviewOf, releasesOf: releasesOf, chainsOf: chainsOf, bankOf: bankOf, transfersOf: transfersOf,
    mgmtOf: mgmtOf, goalName: goalName, moodOf: moodOf,
    INDS: INDS, IND_N: IND_N, SENS: SENS, GOAL_NAME: GOAL_NAME, STAGE_N: STAGE_N, STEP_N: STEP_N,
    _injectCss: injectCss, _annualReview: annualReview, _bankTick: bankTick, _chainTick: chainTick, _statsTick: statsTick
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
