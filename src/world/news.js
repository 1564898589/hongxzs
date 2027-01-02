/* ============================================================
   HX.news —— 动态新闻中心（V13 第十七部分）
   ------------------------------------------------------------
   新闻不预写：每年由游戏真实状态生成（经济/财政/企业/政策/任免/涉外），
   每条带分类、媒体、时间、地点、关联对象 ID、关键数据与后续追踪。
   多家虚构媒体对同一件大事给出不同角度（主稿 + 次稿）。
   状态落在 G.news：{v, seq, items[], lastYear, lastSnap, seen{}, tab, view}
   挂载：window.HX.news
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { return (v === undefined || v === null || isNaN(v)) ? d : v; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) {
    return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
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

  var CAT_NAME = {
    nation: "国内", local: "地方", intl: "国际", politics: "政治",
    finance: "财经", society: "社会", breaking: "突发", people: "人物"
  };
  var TABS = [
    ["home", "首页"], ["nation", "国内"], ["local", "地方"], ["intl", "国际"], ["politics", "政治"],
    ["finance", "财经"], ["society", "社会"], ["breaking", "突发"], ["people", "人物"], ["archive", "历史档案"]
  ];

  function outlets() {
    var prov = (root.WORLD && root.WORLD.province) ? String(root.WORLD.province).replace(/省$/, "") : "东澜";
    return {
      zsrb: { id: "zsrb", name: "《中枢日报》", kind: "国家综合媒体", stance: "权威通稿：突出决策意图与全局成绩" },
      dfrb: { id: "dfrb", name: "《" + prov + "日报》", kind: "地方媒体", stance: "从基层执行与居民感受切入" },
      cjgc: { id: "cjgc", name: "《财经观察》", kind: "财经媒体", stance: "盯财政可持续、投资回报与数据细节" },
      hqss: { id: "hqss", name: "环球通讯社", kind: "国际通讯社", stance: "关注对外关系与国际市场反应" },
      cygc: { id: "cygc", name: "《产业前沿》", kind: "专业产业媒体", stance: "看产业链、企业与项目本身" },
      mszk: { id: "mszk", name: "《民生周刊》", kind: "社会观察媒体", stance: "写普通人的冷暖与具体处境" },
      ggpl: { id: "ggpl", name: "《公共评论》", kind: "独立评论媒体", stance: "追问代价与责任，语气克制但尖锐" }
    };
  }
  var OUTLET_BY_CAT = {
    nation: "zsrb", local: "dfrb", intl: "hqss", politics: "zsrb",
    finance: "cjgc", society: "mszk", breaking: "hqss", people: "mszk"
  };
  function altOutletOf(outletId) {
    var map = { zsrb: "ggpl", dfrb: "mszk", cjgc: "ggpl", hqss: "zsrb", cygc: "cjgc", mszk: "dfrb", ggpl: "zsrb" };
    return map[outletId] || "ggpl";
  }
  function outletLine(id) {
    return {
      zsrb: "（《中枢日报》在文末强调，这一进展与年度整体部署保持一致。）",
      dfrb: "（地方媒体更关心的是：这些变化到了基层，具体落在谁头上。）",
      cjgc: "（《财经观察》提醒，单看一年的数字不够，还要看后续财源与支出结构能否支撑。）",
      hqss: "（环球通讯社将把这条消息编入面向海外的每日快讯。）",
      cygc: "（《产业前沿》认为，真正值得跟踪的是订单、用工与上下游的连带反应。）",
      mszk: "（《民生周刊》将继续走访受影响最直接的普通人。）",
      ggpl: "（《公共评论》认为，成绩之外，代价同样值得追问。）"
    }[id] || "";
  }

  function ensure(G) {
    if (!G) return null;
    if (!G.news || typeof G.news !== "object") {
      G.news = { v: 1, seq: 0, items: [], lastYear: 0, lastSnap: null, seen: { polRec: {}, gaz: [], ops: 0, intl: 0 }, tab: "home", view: null };
    }
    var N = G.news;
    if (!N.items) N.items = [];
    if (!N.seen) N.seen = {};
    if (!N.seen.polRec) N.seen.polRec = {};
    if (!N.seen.gaz) N.seen.gaz = [];
    if (!Array.isArray(N.seen.fac)) N.seen.fac = [];
    if (N.seen.ops === undefined) N.seen.ops = 0;
    if (N.seen.intl === undefined) N.seen.intl = 0;
    if (!N.tab) N.tab = "home";
    if (N.view === undefined) N.view = null;
    if (N.lastMonth === undefined) N.lastMonth = "";
    if (!Array.isArray(N.watch)) N.watch = [];
    if (N.watchSeq === undefined) N.watchSeq = 0;
    if (N.watchAll === undefined) N.watchAll = false;
    return N;
  }

  function provRows(G) {
    try {
      return (G.juris && G.juris.prov && G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; });
    } catch (e) { return []; }
  }

  /* 追加一条新闻；重大新闻（importance>=3）自动配一篇不同媒体视角的次稿 */
  function add(G, o) {
    var N = ensure(G);
    if (!N || !o || !o.title) return null;
    var year = fin(o.year, fin(G.year, 0)), month = fin(o.month, fin(G.month, 1));
    var outletId = o.outlet || OUTLET_BY_CAT[o.cat] || "zsrb";
    var it = {
      id: "nw" + (++N.seq),
      cat: o.cat || "nation",
      title: String(o.title),
      sub: o.sub || "",
      body: (o.body || []).slice(),
      outlet: outletId,
      year: year, month: month, abs: absY(year),
      place: o.place || "",
      people: o.people || [],
      related: o.related || {},
      eventKey: o.eventKey || "",
      facts: o.facts || [],
      importance: fin(o.importance, 1),
      img: o.img || "",
      ticker: !!o.ticker,
      same: o.same || "",
      follow: []
    };
    if (!it.body.length) it.body = [it.title];
    N.items.unshift(it);
    /* 关联到同事件旧稿的「后续发展」 */
    if (it.eventKey) {
      N.items.forEach(function (x) {
        if (x !== it && x.eventKey === it.eventKey) {
          if (!x.follow) x.follow = [];
          x.follow.push({ id: it.id, year: year, month: month, title: it.title });
        }
      });
    }
    if (it.importance >= 3 && !o.same) {
      var altId = altOutletOf(outletId);
      var alt = {
        id: "nw" + (++N.seq),
        cat: it.cat,
        title: o.altTitle || it.title,
        sub: o.altSub || ("另一种视角：" + it.sub),
        body: [o.altLead || ("同一件事，" + outlets()[altId].name + "把目光放在了别处。")].concat(it.body.slice(0, 1), [outletLine(altId)]),
        outlet: altId, year: year, month: month, abs: it.abs,
        place: it.place, people: it.people, related: it.related, eventKey: it.eventKey,
        facts: it.facts, importance: it.importance, img: it.img, ticker: false, same: it.id, follow: []
      };
      N.items.push(alt);
    }
    /* 重大报道（重要度≥4、非次稿）自动列入督办台账，最多 3 项自动条目 */
    if (!o.same && it.importance >= 4) { try { autoWatch(G, N, it); } catch (eAw) { } }
    if (N.items.length > 1600) N.items.length = 1600;
    return it;
  }

  /* ---------- 年度生成 ---------- */
  function snapOf(G) {
    var rows = provRows(G), s = { gdp: 0, rev: 0, exp: 0, debt: 0, founded: 0, closed: 0, tax: 0, jobs: 0, pop: 0, rows: {} };
    rows.forEach(function (r) {
      var L = r.ledger || {};
      s.gdp += fin(r.gdp, 0); s.pop += fin(r.pop, 0);
      s.rev += fin(L.revenue, 0); s.exp += fin(L.expenditure, 0); s.debt += fin(L.debt, 0);
      s.founded += fin(L.founded, 0); s.closed += fin(L.closed, 0);
      s.tax += fin(L.taxIncome, 0); s.jobs += fin(L.jobsYoY, 0);
      s.rows[r.name] = { gdp: fin(r.gdp, 0), pop: fin(r.pop, 0), rev: fin(L.revenue, 0) };
    });
    return s;
  }

  function genEconomy(G, N, prev, cur, year) {
    var rows = provRows(G);
    if (!rows.length) return;
    if (!prev) {
      add(G, {
        cat: "finance", title: "开局之年：全国经济总量 " + wan(cur.gdp) + "，财政运行总体平稳", ticker: true, importance: 1,
        sub: "各地区核算数据汇总发布", outlet: "cjgc",
        body: [
          "本年度全国各地区生产总值合计 " + wan(cur.gdp) + "，年末常住人口合计 " + Math.round(cur.pop) + " 万人。",
          "分地区看，" + rows.slice(0, 3).map(function (r) { return r.name + "（" + wan(fin(r.gdp, 0)) + "）"; }).join("、") + "总量居前。",
          "统计口径为各地区上报的当年数据汇总；此后每年将按同一口径发布同比变化。"
        ],
        facts: [{ k: "全国GDP", v: wan(cur.gdp) }, { k: "财政收入", v: wan(cur.rev) }]
      });
      return;
    }
    var g = prev.gdp > 0 ? (cur.gdp / prev.gdp - 1) * 100 : 0;
    var dir = g >= 0 ? "增长" : "下降";
    var gv = Math.abs(n1(g)) + "%", gs = (g >= 0 ? "+" : "") + n1(g) + "%";
    var cyc = null; try { cyc = root.HX && HX.macro && HX.macro.cycle ? HX.macro.cycle(G) : null; } catch (eC) { }
    var cycNote = cyc ? ("当前宏观景气处于「" + cyc.phase + "」区间，") : "";
    var idxE = Math.abs(Math.round(fin(year, 1) * 7 + fin(G.seed, 0))) % 6;
    var ecoTitles = [
      "全国经济总量达 " + wan(cur.gdp) + "，同比" + dir + " " + gv,
      "年度经济核算出炉：" + wan(cur.gdp) + "大盘" + (g >= 2.5 ? "稳步抬升" : (g <= 0 ? "承压回落" : "温和放缓")) + "（" + gs + "）",
      "总量 " + wan(cur.gdp) + "、同比 " + gs + "：东澜经济交出年度账单",
      (g >= 3 ? "景气带动放量" : (g <= 0 ? "周期下行承压" : "平稳换挡运行")) + "：全国生产总值录得 " + wan(cur.gdp) + "（" + gs + "）",
      "东澜年度总账：" + wan(cur.gdp) + "背后，财政与就业同步校准",
      "宏观年报观察：" + wan(cur.gdp) + "体量下同比" + dir + " " + gv + "，结构分化显现"
    ];
    var ecoSubs = [
      "年度地区生产总值汇总发布：总量与增速一升一稳",
      cycNote + "财政收支与企业进出同步折射经济温度",
      "三十二省核算数据汇齐，" + (cur.rev >= cur.exp ? "财政账面留有结余" : "收支紧平衡仍需留意"),
      "总量口径保持连贯，" + (cur.jobs >= 0 ? "城镇就业继续净增" : "就业市场压力抬升"),
      "经济观察： headline 增速之外更看财政腾挪与企业活力",
      "本年度各地区核算数据公布，债务与税源结构成焦点"
    ];
    var ecoLeads = [
      "据各地区汇总数据，本年度全国生产总值 " + wan(cur.gdp) + "，较上年" + dir + " " + gv + "；上年同期为 " + wan(prev.gdp) + "。",
      cycNote + "全国核算总量录得 " + wan(cur.gdp) + "，较上年基数 " + wan(prev.gdp) + " " + dir + " " + gv + "。",
      "年度经济总账于岁末收口：全国合计 " + wan(cur.gdp) + "，实际名义变动" + dir + " " + gv + "，各省梯次分化依然清晰。",
      "统计汇算显示，本年度经济总量站上 " + wan(cur.gdp) + "（同比 " + gs + "），相较上年 " + wan(prev.gdp) + " 呈现" + (g >= 2.5 ? "扩张" : (g <= 0 ? "收缩" : "平缓")) + "态势。"
    ];
    var altLeads = [
      "《公共评论》注意到，总量数字之外，收支差与就业净变动才是决定下一年腾挪空间的关键。",
      "《公共评论》指出，" + (cur.rev >= cur.exp ? "账面结余并不等于基层宽裕" : "收支缺口叠加债务付息正在压缩地方投资余地") + "。",
      "《公共评论》提醒，单看 " + gs + " 的总量容易忽略企业新设与注销背后的就业再分配。",
      "《公共评论》分析，结合当前" + (cyc ? cyc.phase : "周期") + "态势，下一年的财政与信贷节奏比总量数字更关键。"
    ];
    var ecoOutlets = ["zsrb", "cjgc", "zsrb", "cjgc", "ggpl", "zsrb"];
    add(G, {
      cat: "finance", ticker: true, importance: 2, outlet: ecoOutlets[idxE],
      title: ecoTitles[idxE],
      sub: ecoSubs[idxE].replace("headline ", ""),
      body: [
        ecoLeads[idxE % ecoLeads.length],
        "财政收入 " + wan(cur.rev) + "，财政支出 " + wan(cur.exp) + "，" + (cur.rev >= cur.exp ? "收支结余 " : "收支缺口 ") + wan(Math.abs(cur.rev - cur.exp)) + "；年末债务余额 " + wan(cur.debt) + "。",
        "企业方面，全年新设 " + Math.round(cur.founded) + " 家、注销 " + Math.round(cur.closed) + " 家，城镇就业岗位净" + (cur.jobs >= 0 ? "增 " : "减 ") + Math.abs(Math.round(cur.jobs)) + " 个。"
      ],
      facts: [{ k: "全国GDP", v: wan(cur.gdp) }, { k: "同比", v: gs }, { k: "财政收入", v: wan(cur.rev) }, { k: "债务余额", v: wan(cur.debt) }],
      eventKey: "eco:" + year,
      altTitle: "增速 " + gs + " 背后：财政缺口与就业账本更值得细看",
      altLead: altLeads[idxE % altLeads.length]
    });
    /* 地区增速榜 */
    var list = rows.map(function (r) {
      var p = prev.rows[r.name], c = fin(r.gdp, 0);
      return { name: r.name, gdp: c, g: (p && p.gdp > 0) ? (c / p.gdp - 1) * 100 : 0, has: !!p };
    }).filter(function (x) { return x.has; });
    if (list.length >= 3) {
      list.sort(function (a, b) { return b.g - a.g; });
      var top = list.slice(0, 3), low = list.slice(-2).reverse();
      var idxR = Math.abs(Math.round(fin(year, 1) * 5 + fin(G.seed, 0))) % 4;
      var rkTitles = [
        "地区增速榜：" + top[0].name + "领跑（+" + n1(top[0].g) + "%），" + low[0].name + "增速垫底",
        "省域赛马：" + top[0].name + "居首、" + low[0].name + "承压，首尾相差 " + n1(top[0].g - low[0].g) + " 个点",
        "三十二省年度排位：前三落定" + top[0].name + "、" + top[1].name + "、" + top[2].name,
        "区域分化扫描：" + top[0].name + "提速至 " + n1(top[0].g) + "%，" + low[0].name + "仍待破局"
      ];
      add(G, {
        cat: "local", importance: 2, outlet: idxR % 2 === 0 ? "dfrb" : "cjgc", ticker: true,
        title: rkTitles[idxR],
        sub: "各地区经济增速分化，" + top[0].name + "、" + top[1].name + "、" + top[2].name + "居前",
        body: [
          "按各地区上报数据计算，增速前三为 " + top.map(function (x) { return x.name + "（" + (x.g >= 0 ? "+" : "") + n1(x.g) + "%）"; }).join("、") + "。",
          "增速靠后的为 " + low.map(function (x) { return x.name + "（" + (x.g >= 0 ? "+" : "") + n1(x.g) + "%）"; }).join("、") + "，与头部地区差距 " + n1(top[0].g - low[0].g) + " 个百分点。",
          "地区差距持续存在，产业基础、口岸条件与财政能力是主要解释变量。"
        ],
        facts: [{ k: "增速第一", v: top[0].name + " " + (top[0].g >= 0 ? "+" : "") + n1(top[0].g) + "%" }, { k: "增速末位", v: low[0].name + " " + (low[0].g >= 0 ? "+" : "") + n1(low[0].g) + "%" }],
        related: { regions: [top[0].name, low[0].name] },
        eventKey: "ecorank:" + year
      });
    }
    /* 企业动态 */
    if (cur.founded + cur.closed > 0) {
      var idxF = Math.abs(Math.round(fin(year, 1) * 3 + fin(G.seed, 0))) % 3;
      var fndTitles = [
        "全年新设企业 " + Math.round(cur.founded) + " 家、注销 " + Math.round(cur.closed) + " 家，就业净" + (cur.jobs >= 0 ? "增 " : "减 ") + Math.abs(Math.round(cur.jobs)) + " 人",
        "工商年报：新设 " + Math.round(cur.founded) + " 家对冲注销 " + Math.round(cur.closed) + " 家，岗位净变 " + (cur.jobs >= 0 ? "+" : "") + Math.round(cur.jobs),
        "市场主体进出账：" + Math.round(cur.founded) + " 家入场、" + Math.round(cur.closed) + " 家离场，税源合计 " + wan(cur.tax)
      ];
      add(G, {
        cat: "finance", importance: 1, outlet: "cygc",
        title: fndTitles[idxF],
        sub: "企业池年度进出账：新设与注销相抵后净增 " + Math.max(0, Math.round(cur.founded - cur.closed)) + " 家",
        body: [
          "本年度各地区企业池新设 " + Math.round(cur.founded) + " 家、注销 " + Math.round(cur.closed) + " 家；企业税收合计 " + wan(cur.tax) + "。",
          "就业岗位净" + (cur.jobs >= 0 ? "增 " : "减 ") + Math.abs(Math.round(cur.jobs)) + " 个。企业兴衰与景气、风险、招商落地情况直接相关。"
        ],
        facts: [{ k: "新设", v: Math.round(cur.founded) + " 家" }, { k: "注销", v: Math.round(cur.closed) + " 家" }, { k: "就业净变动", v: (cur.jobs >= 0 ? "+" : "") + Math.round(cur.jobs) }],
        eventKey: "ent:" + year
      });
    }
    /* 财政压力地区 */
    var worst = rows.map(function (r) {
      var L = r.ledger || {}, gdp = fin(r.gdp, 1);
      return { name: r.name, ratio: gdp > 0 ? fin(L.debt, 0) / gdp : 0, debt: fin(L.debt, 0), gap: fin(L.expenditure, 0) - fin(L.revenue, 0) };
    }).sort(function (a, b) { return b.ratio - a.ratio; })[0];
    if (worst && worst.ratio > 0.35) {
      add(G, {
        cat: "finance", importance: 2, outlet: "cjgc",
        title: worst.name + "债务余额 " + wan(worst.debt) + "，债务率约 " + Math.round(worst.ratio * 100) + "%",
        sub: "地区财政可持续性观察：" + worst.name + "居各地区债务率首位",
        body: [
          "按各地区财政账本，截至本年末，" + worst.name + "债务余额 " + wan(worst.debt) + "，相当于本地区生产总值的 " + Math.round(worst.ratio * 100) + "%。",
          "该地区当年财政收支差为 " + wan(Math.abs(worst.gap)) + "（" + (worst.gap > 0 ? "缺口" : "结余") + "）。债务付息与刚性支出挤压建设空间的压力值得关注。"
        ],
        facts: [{ k: "地区", v: worst.name }, { k: "债务余额", v: wan(worst.debt) }, { k: "债务率", v: Math.round(worst.ratio * 100) + "%" }],
        related: { regions: [worst.name] },
        eventKey: "debt:" + year
      });
    }
  }

  function genPolicy(G, N, year) {
    var P = null;
    try { if (root.HX && root.HX.policy && root.HX.policy.ensure) P = root.HX.policy.ensure(G); } catch (e) { P = null; }
    if (!P || !P.terms) return;
    var cur = P.terms[P.terms.length - 1];
    if (!cur) return;
    /* 玩家本年操作（P.ops 末尾新增且成功的） */
    var ops = P.ops || [];
    if (ops.length > N.seen.ops) {
      var fresh = ops.slice(N.seen.ops).filter(function (o) { return o && o.ok; }).slice(-2);
      fresh.forEach(function (o) {
        var msg = String(o.msg || "");
        var head = msg.split("：")[0].split("。")[0];
        if (!head) return;
        add(G, {
          cat: "politics", importance: 2, outlet: "zsrb", ticker: true,
          title: head,
          sub: "【" + (o.who || "干部") + "】" + (msg.length > 60 ? msg.slice(0, 60) + "…" : msg),
          body: [msg, "本条来自年度政策操作台账（" + absY(o.y || year) + " 年）。政策执行与调整情况将进入下一年度评估。"],
          related: { policy: o.arg || "" },
          facts: [{ k: "年度", v: absY(o.y || year) + " 年" }, { k: "操作", v: o.op || "" }],
          eventKey: "polop:" + (o.y || year) + ":" + (o.op || "")
        });
      });
      N.seen.ops = ops.length;
    }
    /* 政策记录新增（年度执行/评估/调整/终止） */
    var ids = cur.policies || [];
    ids.slice(0, 6).forEach(function (id) {
      var p = P.policies[id]; if (!p) return;
      var recs = p.records || [];
      var seenN = fin(N.seen.polRec[id], 0);
      if (recs.length > seenN) {
        var rec = recs[recs.length - 1];
        var phase = rec.phase || "进展";
        add(G, {
          cat: "politics", importance: phase.indexOf("评估") >= 0 || phase.indexOf("终止") >= 0 ? 2 : 1, outlet: "zsrb",
          title: "《" + p.name + "》" + phase + "：" + String(rec.text || "").slice(0, 34) + (String(rec.text || "").length > 34 ? "…" : ""),
          sub: "牵头部门：" + (p.dept || "—") + " · 年度预算 " + wan(p.budgetAlloc || 0) + " · 累计支出 " + wan(p.spent || 0),
          body: [
            String(rec.text || ""),
            "该政策由" + (p.dept || "有关部门") + "牵头，实施范围：" + (p.scope || "全国") + "；年度预算 " + wan(p.budgetAlloc || 0) + "，累计支出 " + wan(p.spent || 0) + "。",
            "本年度记录：" + recs.slice(-3).map(function (x) { return x.phase + "—" + x.text; }).join("；")
          ],
          related: { policy: p.id },
          facts: [{ k: "政策", v: p.name }, { k: "阶段", v: phase }, { k: "预算", v: wan(p.budgetAlloc || 0) }],
          eventKey: "pol:" + p.id
        });
        N.seen.polRec[id] = recs.length;
      }
    });
  }

  function genGazette(G, N, year) {
    var gz = G.gazette || [];
    if (!gz.length) return;
    var seen = N.seen.gaz || (N.seen.gaz = []);
    var seenSet = {};
    seen.forEach(function (k) { seenSet[k] = 1; });
    var added = 0;
    /* gazette 是最新在前 */
    for (var i = 0; i < gz.length && added < 3; i++) {
      var g = gz[i]; if (!g || !g.title) continue;
      var key = String(g.abs || "") + "|" + g.title;
      if (seenSet[key]) continue;
      seenSet[key] = 1; seen.push(key); added++;
      var cat = (g.type === "personnel" || g.type === "term" || g.type === "congress" || g.type === "plenum" || g.type === "notice") ? "politics"
        : (g.type === "local" ? "local" : "nation");
      var imp = (g.type === "term" || g.type === "congress" || g.type === "plenum") ? 3 : 2;
      add(G, {
        cat: cat, importance: imp, outlet: g.type === "local" ? "dfrb" : "zsrb",
        title: g.title, sub: String(g.text || "").slice(0, 48),
        body: [String(g.text || g.title), "本条据年度公报整理（" + absY(g.year || year) + " 年" + (g.month ? g.month + " 月" : "") + "）。"],
        facts: [{ k: "公报类型", v: g.type || "general" }],
        year: fin(g.year, year), month: fin(g.month, 1),
        eventKey: "gz:" + g.type + ":" + (g.year || year)
      });
    }
    if (seen.length > 160) seen.splice(0, seen.length - 160);
  }

  function genIntl(G, N, year) {
    var I = G.intl; if (!I || !I.log || !I.log.length) return;
    var last = fin(N.seen.intl, 0);
    I.log.forEach(function (e) {
      if (!e || fin(e.id, 0) <= last) return;
      if (fin(e.importance, 2) < 2) { last = Math.max(last, fin(e.id, 0)); return; }
      add(G, {
        cat: e.cat || "intl", importance: fin(e.importance, 2), outlet: e.outlet || (e.cat === "breaking" ? "hqss" : "hqss"),
        title: e.title, sub: e.sub || "",
        body: (e.body && e.body.length ? e.body : [e.title]),
        place: e.place || "", year: fin(e.year, year), month: fin(e.month, 1),
        related: e.related || {},
        facts: e.facts || [],
        eventKey: e.eventKey || ("intl:" + e.id)
      });
      last = Math.max(last, fin(e.id, 0));
    });
    N.seen.intl = last;
  }

  /* ---------- 派系动态入新闻（读 factionLedger，不新增存档字段） ----------
     合流 / 跨派联动 / 剧情线收尾三类条目各编一篇稿；以 N.seen.fac 去重，
     月度过钩与年度钩都调，条目一落台账当月就能见报。 */
  function genFactions(G, N, year) {
    var ledger = (G && G.factionLedger) || [];
    if (!ledger.length) return;
    var seen = N.seen.fac || (N.seen.fac = []);
    var seenSet = {};
    seen.forEach(function (k) { seenSet[k] = 1; });
    var F = root.FACTIONS || {};
    function fn(k) { return (F[k] && F[k].n) || k || "某派"; }
    function seriesOf(k) {
      var arr = (root.HX && root.HX.factions && root.HX.factions.STORY) || [];
      for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === "fac_st_" + k + "_3" && arr[i].series && arr[i].series.name) return arr[i].series.name;
      return "剧情线";
    }
    var added = 0;
    for (var i = ledger.length - 1; i >= 0 && added < 3; i--) {
      var L = ledger[i];
      if (!L) continue;
      /* 只编发近一年内的台账条目：与地图「派系动向」同一时间窗，避免旧存档补稿时把陈年条目当新闻 */
      if (fin(L.y, 0) < fin(year, 0) - 1) continue;
      var act = String(L.act || ""), res = String(L.res || "");
      var kind = "";
      if (act === "合流") kind = "merge";
      else if (act === "跨派") kind = "cross";
      else if (act === "剧情" && res === "st3") kind = "story";
      else if (act === "回响") kind = "echo";
      if (!kind) continue;
      var key = fin(L.y, 0) + "|" + fin(L.m, 0) + "|" + act + "|" + String(L.a || "") + "|" + String(L.b || "") + "|" + res + "|" + String(L.text || "").slice(0, 24);
      if (seenSet[key]) continue;
      seenSet[key] = 1; seen.push(key); added++;
      var a = String(L.a || ""), b = String(L.b || ""), txt = String(L.text || "").replace(/[。；;]+$/, "");
      var an = fn(a), bn = fn(b), ly = fin(L.y, year), lm = fin(L.m, 1);
      if (kind === "merge") {
        add(G, {
          cat: "politics", importance: 2, outlet: "zsrb", year: ly, month: lm,
          title: an + "与" + bn + "走向合流",
          sub: "两派在预算与项目上的口径明显靠近",
          body: [
            txt + "。",
            "接近两派的人士说，所谓合流，先是从互相替对方说话开始的：预算会上递个话，项目清单上互相照应，表态的顺序也慢慢一致了。",
            outletLine("ggpl")
          ],
          facts: [{ k: "派系", v: an }, { k: "另一派", v: bn }, { k: "动态", v: "合流" }],
          related: { faction: a, facAct: "合流", facNames: an + " · " + bn },
          eventKey: "fac:merge:" + a + ":" + b + ":" + ly
        });
      } else if (kind === "cross") {
        var ln = seriesOf(a);
        var tend = res === "split" ? "划清了界限" : (res === "ally" ? "走到了一起" : "各自留了余地");
        add(G, {
          cat: "politics", importance: 1, outlet: "ggpl", year: ly, month: lm,
          title: an + "与" + bn + "在「" + ln + "」之后" + tend,
          sub: txt,
          body: [
            "「" + ln + "」一事收尾之后，" + bn + "的人找上了" + an + "：" + txt + "。",
            res === "split"
              ? "两边把话挑明了，界限划在哪里，往后就按这个来。有评论认为，把丑话说在前面，未必是坏事。"
              : (res === "ally"
                ? "两边顺势站到了一起。有人提醒，走近容易，往后遇到分歧时怎么收场才是真考验。"
                : "事情办完就收了手，没有往外扩，也没有把话接死。两边都留了余地，观望的人不少。"),
            outletLine("ggpl")
          ],
          facts: [{ k: "派系", v: an }, { k: "另一派", v: bn }, { k: "剧情线", v: ln }, { k: "走向", v: res === "split" ? "划清界限" : (res === "ally" ? "靠拢" : "留有余地") }],
          related: { faction: a, facAct: "跨派", facNames: an + " · " + bn },
          eventKey: "fac:cross:" + a + ":" + b + ":" + ly
        });
      } else if (kind === "story") {
        var sn = seriesOf(a);
        add(G, {
          cat: "politics", importance: 1, outlet: "dfrb", year: ly, month: lm,
          title: an + "的「" + sn + "」一事收尾",
          sub: "处理结果是：" + txt,
          body: [
            "围绕「" + sn + "」的这桩事，前后拖了不短的时间，最终的处理是：" + txt + "。",
            "对当事人来说，事情办完了，但留下的印象还在：同一条线上的人会记住这个结果，看风向的人也会。",
            outletLine("dfrb")
          ],
          facts: [{ k: "派系", v: an }, { k: "剧情线", v: sn }, { k: "进展", v: "收尾" }],
          related: { faction: a, facAct: "剧情收尾", facNames: an },
          eventKey: "fac:story:" + a + ":" + ly
        });
      } else {
        /* 跨派回响：跨派联动次年的后续表态，发《公共评论》评论稿 */
        var ln3 = seriesOf(a);
        var tend3 = res === "split" ? "把界限写进了流程" : (res === "ally" ? "越走越近，联名成了惯例" : "各留余地，观望的人还在等");
        add(G, {
          cat: "politics", importance: 1, outlet: "ggpl", year: ly, month: lm,
          title: an + "与" + bn + "「" + ln3 + "」后续：" + tend3,
          sub: txt,
          body: [
            "「" + ln3 + "」一事收尾之后，围绕" + an + "与" + bn + "的来往又有了下文：" + txt + "。",
            res === "split"
              ? "两派把界限又往前推了一步。有人说，把话写进流程，省得下头的人天天猜；也有人担心，界限划得太清，往后要一起办的事就不好办了。"
              : (res === "ally"
                ? "两派越走越近，联名已经从一次性的配合变成了惯例。旁观的人开始把两家放在一起算，也有人提醒，走得近，账也要算清楚。"
                : "两边都留了余地，没有把话说死。观望的人还在等，看下一次遇到分歧时，两边到底往哪边走。"),
            outletLine("ggpl")
          ],
          facts: [{ k: "派系", v: an }, { k: "另一派", v: bn }, { k: "剧情线", v: ln3 }, { k: "走向", v: res === "split" ? "写进流程" : (res === "ally" ? "越走越近" : "各留余地") }],
          related: { faction: a, facAct: "回响", facNames: an + " · " + bn },
          eventKey: "fac:echo:" + a + ":" + b + ":" + ly
        });
      }
    }
    if (seen.length > 200) seen.splice(0, seen.length - 200);
  }

  function genSociety(G, N, prev, cur, year) {
    var rows = provRows(G);
    if (rows.length < 2) return;
    /* 民生短板地区 */
    var low = rows.map(function (r) { return { name: r.name, v: fin(r.dims && r.dims.livelihood, 50), env: fin(r.dims && r.dims.environment, 50), safe: fin(r.dims && r.dims.safety, 50) }; })
      .sort(function (a, b) { return a.v - b.v; })[0];
    if (low && low.v < 55) {
      add(G, {
        cat: "society", importance: 1, outlet: "mszk",
        title: low.name + "民生指数 " + Math.round(low.v) + "，为各地区最低",
        sub: "年度民生观察：就业、医疗、住房等指标综合得分靠后",
        body: [
          "按年度辖区态势评估，" + low.name + "民生维度得分 " + Math.round(low.v) + "，在各地区中排名末位。",
          "《民生周刊》记者走访发现，居民对就业、公共服务和生活成本的意见最集中；短期投入能缓一阵，往后还得盯着。"
        ],
        facts: [{ k: "地区", v: low.name }, { k: "民生指数", v: Math.round(low.v) }],
        related: { regions: [low.name] }, eventKey: "soc:" + year
      });
    }
    var env = rows.map(function (r) { return { name: r.name, v: fin(r.dims && r.dims.environment, 50) }; }).sort(function (a, b) { return a.v - b.v; })[0];
    if (env && env.v < 52) {
      add(G, {
        cat: "society", importance: 1, outlet: "ggpl",
        title: "生态环境年度评估：" + env.name + "得分 " + Math.round(env.v) + "，位列末位",
        sub: "发展与保护之间的取舍再度被摆上台面",
        body: [
          "年度评估显示，" + env.name + "生态环境维度得分 " + Math.round(env.v) + "，为各地区最低。",
          "《公共评论》指出，生态欠账往往与产业选择、项目审批和监管力度直接相关；修复需要时间，也需要在增长与保护之间做出取舍。"
        ],
        facts: [{ k: "地区", v: env.name }, { k: "生态指数", v: Math.round(env.v) }],
        related: { regions: [env.name] }, eventKey: "env:" + year
      });
    }
  }

  /* ---------- 月度简讯（V13 第十七部分：新闻随游戏月份持续更新） ----------
     每月按真实状态编发 1 条短讯：工程进度 / 企业动态 / 居民账本 / 地区财政 / 国际产业。
     确定性随机（seed+年+月），同一月读档或刷新不重复发稿；只在没有重大事件可报时补位，
     不影响年度大稿。 */
  function mRng(seed) {
    var s = 0; seed = String(seed);
    for (var i = 0; i < seed.length; i++) s = (Math.imul(s, 31) + seed.charCodeAt(i)) | 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
  }
  function allEnts(G) {
    var out = [];
    provRows(G).forEach(function (pr) { (pr.enterprises || []).forEach(function (en) { if (en && en.name) { en._prov = pr.name; out.push(en); } }); });
    return out;
  }
  function monthTick(G) {
    var N = ensure(G); if (!N) return null;
    var key = fin(G.year, 0) + "-" + fin(G.month, 1);
    if (N.lastMonth === key) return null;
    N.lastMonth = key;
    var year = fin(G.year, 0), month = fin(G.month, 1);
    var r = mRng(fin(G.seed, 0) + "|nwsM|" + key);
    /* 到期的专项督查事项：发通报并自动办结（不依赖本月简讯是否发稿） */
    try { tickInspect(G, N, year, month); } catch (eIns) { }
    /* 派系台账新落下的动态（合流 / 跨派 / 剧情收尾）当月见报 */
    try { genFactions(G, N, year); } catch (eFacN) { }
    /* 惰性补齐国际与家庭样本，月度简讯才有更多真实来源可选 */
    try { if (root.HX && root.HX.intl && root.HX.intl.ensure) root.HX.intl.ensure(G); } catch (e1) { }
    try { if (root.HX && root.HX.hh && root.HX.hh.ensure) root.HX.hh.ensure(G); } catch (e2) { }
    var rows = provRows(G);
    var made = null;
    var kinds = [];
    var ps = (G.projects || []).filter(function (p) { return p && !p.done; });
    var ens = allEnts(G);
    var hhProv = (G.hh && G.hh.prov) ? Object.keys(G.hh.prov) : [];
    if (ps.length) kinds.push("project");
    if (ens.length) kinds.push("ent");
    if (hhProv.length) kinds.push("hh");
    if (rows.length) kinds.push("fiscal");
    if (root.HX && root.HX.intl && root.HX.intl.COUNTRIES && G.intl && G.intl.c) kinds.push("intl");
    if (!kinds.length) return null;
    var kind = kinds[Math.floor(r() * kinds.length) % kinds.length];
    if (kind === "project") {
      var p = ps[Math.floor(r() * ps.length) % ps.length];
      var prog = Math.round(clamp(fin(p.progress, 0), 0, 100));
      var lateM = fin(p.overrun, 0);
      var late = lateM > 0;
      made = {
        cat: "local", importance: 1, outlet: "dfrb", ticker: true, year: year, month: month,
        title: p.name + "建设推进至 " + prog + "%" + (late ? "，工期出现超期" : "，施工按节点推进"),
        sub: "月度工程简报：" + (p.desc || "重点工程") + (late ? "；当前已超期 " + Math.round(lateM) + " 个月" : ""),
        body: [
          "记者从项目现场了解到，" + p.name + "当前形象进度约 " + prog + "%。" + (late ? "受征迁、资金或施工条件影响，项目已超出原定工期。" : "施工方表示，下阶段将按节点推进主体与配套工程。"),
          "项目由属地与主管部门共同推进；建设进度、资金拨付与质量安全情况将按月更新。"
        ],
        facts: [{ k: "项目", v: p.name }, { k: "进度", v: prog + "%" }, { k: "状态", v: late ? "超期" : "在建" }],
        eventKey: "mproj:" + p.name + ":" + year
      };
    } else if (kind === "ent") {
      var en = ens[Math.floor(r() * ens.length) % ens.length];
      var bad = en.stage === "declining" || en.stage === "bankrupt" || fin(en.risk, 0) >= 70;
      var rev = Math.round(fin(en.revenue, 0));
      made = bad ? {
        cat: "finance", importance: 1, outlet: "cygc", ticker: true, year: year, month: month,
        title: en.name + "经营承压：风险指数 " + Math.round(fin(en.risk, 0)) + "，" + (en.stage === "bankrupt" ? "已停产" : "订单与利润走弱"),
        sub: "企业月度观察：" + (en._prov || "") + " · " + (en.industryName || en.industry || "制造业"),
        body: [
          "据企业池月度跟踪，" + en.name + "当前经营风险指数 " + Math.round(fin(en.risk, 0)) + "，员工约 " + Math.round(fin(en.employees, 0)) + " 人，年营收约 " + rev + " 万元。",
          (en.stage === "bankrupt" ? "企业已停产，职工安置与债权处置由属地牵头。" : "企业订单与利润走弱，若后续融资与市场不能改善，可能影响用工与本地税源。")
        ],
        facts: [{ k: "企业", v: en.name }, { k: "风险指数", v: Math.round(fin(en.risk, 0)) }, { k: "员工", v: Math.round(fin(en.employees, 0)) + " 人" }],
        eventKey: "ment:" + en.name + ":" + year
      } : {
        cat: "finance", importance: 1, outlet: "cygc", ticker: true, year: year, month: month,
        title: en.name + "产销平稳：员工 " + Math.round(fin(en.employees, 0)) + " 人，年营收约 " + rev + " 万元",
        sub: "企业月度观察：" + (en._prov || "") + " · " + (en.industryName || en.industry || "制造业"),
        body: [
          "据企业池月度跟踪，" + en.name + "当前处于" + (en.stage === "new" ? "筹建/起步" : (en.stage === "mature" ? "成熟稳定" : "成长")) + "阶段，年营收约 " + rev + " 万元，纳税约 " + Math.round(fin(en.tax, 0)) + " 万元。",
          ["企业用工与订单情况总体平稳；产业链上下游与出口变化仍是后续需要关注的因素。", "眼下车间开工正常，订单排到下一季度，但原料价格和外需走势还得盯着。", "企业负责人说，今年产销大体平稳，最担心的是回款慢和熟练工流失。", "从用电、用工和纳税数据看，经营暂稳；出口订单的波动还没有完全传导过来。", "厂里今年没裁人，还添了几台设备；至于明年，得看上下游需求能不能接上。", "产销数字看着平稳，利润薄了不少，企业正打算把一部分产能转到内销。"][(year * 11 + month * 5 + en.name.length + Math.round(fin(en.employees, 0))) % 6]
        ],
        facts: [{ k: "企业", v: en.name }, { k: "营收", v: rev + " 万元" }, { k: "员工", v: Math.round(fin(en.employees, 0)) + " 人" }],
        eventKey: "ment:" + en.name + ":" + year
      };
    } else if (kind === "hh") {
      var pv = hhProv[Math.floor(r() * hhProv.length) % hhProv.length];
      var pack = G.hh.prov[pv]; var hs = (pack && pack.samples) || [];
      if (hs.length) {
        var h = hs[Math.floor(r() * hs.length) % hs.length];
        var inc = Math.round(fin(h.income, 0)), edu = Math.round(fin(h.eduBurden, 0)), med = Math.round(fin(h.medBurden, 0));
        var share = inc > 0 ? Math.round((edu + med) / inc * 100) : 0;
        made = {
          cat: "society", importance: 1, outlet: "mszk", ticker: true, year: year, month: month,
          title: pv + "居民账本：" + h.name + "月收入 " + inc + " 元，教育医疗支出占 " + share + "%",
          sub: ["《民生周刊》月度走访：一户普通家庭的收支与盼头", "《民生周刊》记者入户：这个月的钱花在哪儿了", "《民生周刊》样本户手记：收入、开销与一点念想", "《民生周刊》月度账本：普通人家的进项与难处", "《民生周刊》记者蹲点：一户人家的一个月", "《民生周刊》走访手记：账本背后的日子", "《民生周刊》月度回访：这一家今年过得怎样", "《民生周刊》入户调查：吃穿用度与孩子学费"][(year * 13 + month * 7 + pv.length * 3 + h.name.length + inc) % 8],
          body: [
            h.name + "住在" + pv + "，家庭住房为「" + (h.housing || "住房") + "」，面积约 " + Math.round(fin(h.area, 0)) + " 平方米；家庭月收入约 " + inc + " 元，月消费约 " + Math.round(fin(h.consumption, 0)) + " 元，教育月支出 " + edu + " 元、医疗月支出 " + med + " 元。",
            "按此计算，教育医疗两项约占家庭月收入的 " + share + "%。" + [["受访者表示日子还算过得去，最大的盼头是孩子。", "这家人说，吃穿不愁，就是房价和学费还得慢慢攒。", "男主人说，今年收入比去年强一点，想给家里添台冰箱。", "女主人笑着说，日子过得去，盼着孩子能考上好学校。"], ["受访者说，紧巴巴地过，最怕家里有人生病。", "家里老人说，每月药费占去一大块，别的都能省，这个省不了。", "女主人算了算账，说最怕厂里效益不好，工资一拖就是几个月。", "这家人说，平常还能维持，一遇上学费或住院就得东拼西凑。"], ["受访者说，账算到月底总是差一截。", "男主人叹了口气，说这个月工钱还没结清，只能先紧着孩子用。", "家里人说，能省的都省了，再往下不知道还能从哪里抠。", "女主人说，眼下靠打零工撑着，心里没底，怕忽然没活干。"]][fin(h.sat, 0) >= 70 ? 0 : (fin(h.sat, 0) >= 50 ? 1 : 2)][(year + month + h.name.length + inc) % 4],
            "家庭生活满意度 " + Math.round(fin(h.sat, 0)) + "（百分制）。" + ["样本随本省经济与民生状况逐年变化。", "以上数据来自本月入户抽样，不同家庭差别不小。", "记者的记录本上还有几户不愿具名，情况与此相近。", "这组数字只代表这一户，放到全省只能作个参照。"][(year * 7 + month + h.name.length) % 4]
          ],
          facts: [{ k: "地区", v: pv }, { k: "月收入", v: inc + " 元" }, { k: "教育医疗占比", v: share + "%" }, { k: "满意度", v: Math.round(fin(h.sat, 0)) }],
          eventKey: "mhh:" + pv + ":" + year
        };
      }
    } else if (kind === "fiscal") {
      var row = rows[Math.floor(r() * rows.length) % rows.length];
      var L = row.ledger || {};
      var rev2 = fin(L.revenue, 0), exp2 = fin(L.expenditure, 0), debt2 = fin(L.debt, 0);
      made = {
        cat: "finance", importance: 1, outlet: "cjgc", ticker: true, year: year, month: month,
        title: row.name + "财政账本：收入 " + wan(rev2) + "，支出 " + wan(exp2) + "，" + (rev2 >= exp2 ? "结余 " : "缺口 ") + wan(Math.abs(rev2 - exp2)),
        sub: "地区财政月度观察：债务余额 " + wan(debt2),
        body: [
          "据地区财政账本，" + row.name + "当前财政收入 " + wan(rev2) + "、支出 " + wan(exp2) + "，收支" + (rev2 >= exp2 ? "结余 " : "缺口 ") + wan(Math.abs(rev2 - exp2)) + "；债务余额 " + wan(debt2) + "。",
          ["财政支出优先保障基本民生、工资与运转；债务付息与刚性支出对建设空间的挤压，仍是各地面临的共同约束。", "从账面上看，保工资、保运转、保基本民生排在前面，能留给新项目的钱不多。", "当地财政人士说，今年收支持平已属不易，明年的付息压力还得提前打算。", "支出的大头是教育和社保，项目建设的钱主要靠上级转移支付和专项债。", "收入端受企业效益影响明显，支出端刚性又强，腾挪空间比数字上看起来更窄。", "财政部门表示，将继续压减一般性支出，把有限的钱先用在民生兜底上。"][(year + month + row.name.length + Math.round(debt2)) % 6]
        ],
        facts: [{ k: "地区", v: row.name }, { k: "财政收入", v: wan(rev2) }, { k: "债务余额", v: wan(debt2) }],
        related: { regions: [row.name] }, eventKey: "mfis:" + row.name + ":" + year
      };
    } else if (kind === "intl") {
      var cs = root.HX.intl.COUNTRIES;
      var co = cs[Math.floor(r() * cs.length) % cs.length];
      var st = G.intl.c[co.id];
      if (st) {
        made = {
          cat: "intl", importance: 1, outlet: "hqss", ticker: true, year: year, month: month,
          title: co.name + "产业动态：" + co.industry.split(" · ")[0] + (fin(st.g, 3) >= 4 ? "扩张" : (fin(st.g, 3) >= 1 ? "平稳" : "走弱")) + "，与我国双边关系 " + Math.round(fin(st.rel, 0)) + " / 100",
          sub: "环球通讯社月度观察：" + co.capital + " · " + co.system,
          body: [
            "据" + co.name + "方面公布的信息，其" + co.industry + "等领域本年增速 " + (fin(st.g, 0) >= 0 ? "+" : "") + Math.round(fin(st.g, 0) * 10) / 10 + "%，通胀 " + Math.round(fin(st.infl, 0) * 10) / 10 + "%，科技水平指数 " + Math.round(fin(st.tech, 0)) + "。", 
            "该国核心关切为「" + co.interest + "」。当前与我国双边关系 " + Math.round(fin(st.rel, 0)) + " / 100" + (st.treaties && (st.treaties.trade || st.treaties.invest || st.treaties.tech) ? "，已签有贸易/投资/科技协定。" : "，尚未签署专项协定。")
          ],
          facts: [{ k: "国家", v: co.name }, { k: "双边关系", v: Math.round(fin(st.rel, 0)) + " / 100" }, { k: "经济总量", v: (fin(st.gdp, 0) >= 10000 ? Math.round(fin(st.gdp, 0) / 1000) / 10 + " 万亿" : Math.round(fin(st.gdp, 0)) + " 亿") + "（" + Math.round(fin(st.pop, 0) / 100) / 100 + " 亿人）" }],
          related: { country: co.id }, eventKey: "mintl:" + co.id + ":" + year
        };
      }
    }
    if (!made) return null;
    return add(G, made);
  }

  /* ---------- 新闻督办台账（新闻 → 玩法联动） ----------
     重要报道（重要度≥3、非次稿）可在正文页列入督办台账；
     台账内可「批转核查」（耗 4 精力，生成一篇同事件回应稿并挂进原稿后续发展）或「标记办结」；
     也可「转专项督查」（耗 6 精力，进驻报道涉及省域、按主题修正省域评估维度，两个月后自动发督查通报并办结）。
     状态存于 G.news.watch（随新闻存档，不新增顶层字段）。 */
  var WATCH_ST = { open: "待批转", replied: "已回应", inspected: "督查中", closed: "已办结" };
  function watchStatusTxt(s) { return WATCH_ST[s] || "待批转"; }
  function watchOf(N, newsId) {
    if (!N || !N.watch) return null;
    for (var i = 0; i < N.watch.length; i++) if (N.watch[i].newsId === newsId) return N.watch[i];
    return null;
  }
  /* 重大报道自动列入督办（重要度≥4、非次稿；自动条目上限 3、台账上限 12） */
  function autoWatch(G, N, it) {
    if (!N || !it) return null;
    if (!N.watch) N.watch = [];
    if (N.watchSeq === undefined) N.watchSeq = 0;
    if (watchOf(N, it.id)) return null;
    var autoN = N.watch.filter(function (x) { return x && x.auto; }).length;
    if (autoN >= 3) return null;
    if (N.watch.length >= 12) return null;
    var w = {
      id: "w" + (++N.watchSeq), newsId: it.id, eventKey: it.eventKey || "",
      title: it.title, cat: it.cat, year: fin(it.year, 0), month: fin(it.month, 1),
      status: "open", reply: "", replyNewsId: "", auto: true
    };
    N.watch.unshift(w);
    return w;
  }
  function watch(G, id) {
    var N = ensure(G); if (!N) return { ok: false, msg: "未就绪" };
    var it = N.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return { ok: false, msg: "稿件不存在" };
    if (it.same) return { ok: false, msg: "次稿不单列督办" };
    if (fin(it.importance, 1) < 3) return { ok: false, msg: "仅重要度 3 以上的报道可列入督办" };
    if (watchOf(N, id)) return { ok: false, msg: "该报道已在督办台账中" };
    if (!it.eventKey) it.eventKey = "watch:" + it.id;
    N.watch.unshift({
      id: "w" + (++N.watchSeq), newsId: id, eventKey: it.eventKey || "",
      title: it.title, cat: it.cat, year: fin(it.year, 0), month: fin(it.month, 1),
      status: "open", reply: "", replyNewsId: "", byYear: fin(G.year, 0)
    });
    if (N.watch.length > 12) N.watch.length = 12;
    return { ok: true, msg: "已列入督办台账" };
  }
  /* 把后续稿挂进原稿「后续发展」（老存档里 w.eventKey 为空、原稿也没 eventKey 时兜底） */
  function linkFollow(G, w, art) {
    if (!w || !art) return;
    var N = ensure(G); if (!N) return;
    var src = (N.items || []).filter(function (x) { return x.id === w.newsId; })[0];
    if (!src) return;
    if (!src.follow) src.follow = [];
    if (!src.follow.some(function (f) { return f && f.id === art.id; })) {
      src.follow.push({ id: art.id, year: fin(art.year, 0), month: fin(art.month, 1), title: art.title });
    }
  }
  function replyWatch(G, wid) {
    var N = ensure(G); if (!N) return { ok: false, msg: "未就绪" };
    var w = N.watch.filter(function (x) { return x.id === wid; })[0];
    if (!w) return { ok: false, msg: "督办事项不存在" };
    if (w.status !== "open") return { ok: false, msg: "该事项已回应或已办结" };
    if (fin(G.energy, 0) < 4) return { ok: false, msg: "精力不足：批转核查需 4 精力" };
    G.energy = clamp(fin(G.energy, 0) - 4, 0, 100);
    w.status = "replied";
    var short = w.title.length > 20 ? w.title.slice(0, 20) + "…" : w.title;
    var rep = add(G, {
      cat: w.cat || "nation", importance: 2, outlet: "zsrb", ticker: true,
      title: "就「" + short + "」作出回应：已责成有关方面核查",
      sub: "督办回应 · 来自新闻督办台账",
      body: [
        "针对此前报道「" + w.title + "」，有关方面今日作出回应，表示已责成相关地区和部门开展核查。",
        "回应称，核查结果将及时向社会公布；对反映属实的问题将依规处理，对不实信息也将予以澄清。",
        "本条为督办回应稿，后续进展将纳入同事件追踪。"
      ],
      eventKey: w.eventKey || ("watch:" + w.id),
      facts: [{ k: "来源报道", v: short }, { k: "办理方式", v: "批转核查" }],
      year: fin(G.year, 0), month: fin(G.month, 1)
    });
    w.replyNewsId = rep ? rep.id : "";
    linkFollow(G, w, rep);
    return { ok: true, msg: "已批转核查，回应稿已编发（耗 4 精力）" };
  }
  function closeWatch(G, wid) {
    var N = ensure(G); if (!N) return { ok: false, msg: "未就绪" };
    var w = N.watch.filter(function (x) { return x.id === wid; })[0];
    if (!w) return { ok: false, msg: "督办事项不存在" };
    if (w.status === "closed") return { ok: false, msg: "该事项已办结" };
    var was = w.status;
    w.status = "closed";
    if (!w.closedYear) w.closedYear = fin(G.year, 0);
    /* 已回应或已督查再办结：督办闭环落地，给一点口碑与信任（每项只记一次） */
    if ((was === "replied" || was === "inspected") && !w.rewarded) rewardWatch(G, w);
    return { ok: true, msg: "已标记办结" };
  }
  /* ---------- 督办 → 专项督查（新闻 → 政策 / 省域治理联动） ----------
     对督办事项「转专项督查」：耗 6 精力，派督查组进驻报道涉及地区，
     按报道主题落到省域评估维度（生态/安全/民生/财政/经济/治理压力）做一次真实修正，
     并挂一条回应稿；两个月后月度钩子自动发「专项督查通报」并办结（每项只奖一次）。
     督查重点还会对照在施的相关政策写入通报，形成新闻—督办—政策—省域的闭环。
     状态存于 G.news.watch（随新闻存档，不新增顶层字段）。 */
  function ymOf(G) { return fin(G && G.year, 0) * 12 + fin(G && G.month, 1); }
  var WATCH_DIM = [
    { k: "environment", d: "生态环境", add: 3, re: /生态|环保|污染|环境|排污|督察|排放/, tpl: ["p_green", "p_energy"] },
    { k: "safety", d: "平安建设", add: 3, re: /安全|事故|隐患|消防|汛|洪|灾|抢险|坍塌/, tpl: ["p_safety"] },
    { k: "petition", d: "治理压力", add: -3, re: /信访|投诉|举报|舆情|上访/, tpl: ["p_admin"] },
    { k: "finance", d: "财政质量", add: 2, re: /财政|债务|预算|税收|转移支付|三保/, tpl: ["p_finance_risk", "p_tax_cut"] },
    { k: "economy", d: "经济活力", add: 2, re: /经济|企业|招商|项目|产业|GDP|投资|园区|开工|竣工/, tpl: ["p_industry", "p_infra", "p_rail", "p_tech"] },
    { k: "livelihood", d: "民生保障", add: 3, re: /民生|医院|医疗|学校|教育|养老|菜|物价|住房|就业|低保/, tpl: ["p_edu", "p_health", "p_housing", "p_pension", "p_childcare"] }
  ];
  function watchDimOf(text) {
    for (var i = 0; i < WATCH_DIM.length; i++) if (WATCH_DIM[i].re.test(String(text || ""))) return WATCH_DIM[i];
    return WATCH_DIM[5];
  }
  function watchRegionsOf(G, it, w) {
    var rows = provRows(G), out = [];
    var cand = (it && it.related && it.related.regions) || [];
    rows.forEach(function (r) { if (r && cand.indexOf(r.name) >= 0 && out.indexOf(r.name) < 0) out.push(r.name); });
    if (!out.length) {
      var txt = [w && w.title, it && it.title, it && it.sub, it && (it.body || []).join(" ")].join(" ");
      rows.forEach(function (r) { if (r && r.name && txt.indexOf(r.name) >= 0 && out.indexOf(r.name) < 0) out.push(r.name); });
    }
    return out;
  }
  function activePolicyFor(G, tpls) {
    var P = G && G.policy && G.policy.policies, hit = null;
    if (!P) return null;
    Object.keys(P).forEach(function (id) {
      if (hit) return;
      var p = P[id];
      if (!p) return;
      if (p.stage !== "implementing" && p.stage !== "adjusting") return;
      if ((tpls || []).indexOf(p.tplId) >= 0) hit = p;
    });
    return hit;
  }
  function rewardWatch(G, w) {
    if (!w || w.rewarded) return;
    w.rewarded = true;
    try {
      var fx = { popularity: [1, 2], trust: [0, 1] };
      if (w.inspected) { fx.achievement = [1, 2]; fx.competence = [0, 1]; }
      if (root.applyFx && root.RNG) {
        root.applyFx(fx, new root.RNG(fin(G.seed, 0) + fin(G.year, 0) * 17 + fin(G.month, 1) * 7 + String(w.id || "").length));
      }
      if (typeof root.pushLog === "function") root.pushLog("督办办结 · " + (String(w.title || "").length > 16 ? w.title.slice(0, 16) + "…" : w.title), "good");
    } catch (e) { }
  }
  function inspectWatch(G, wid) {
    var N = ensure(G); if (!N) return { ok: false, msg: "未就绪" };
    var w = N.watch.filter(function (x) { return x.id === wid; })[0];
    if (!w) return { ok: false, msg: "督办事项不存在" };
    if (w.status === "closed") return { ok: false, msg: "该事项已办结" };
    if (w.inspected) return { ok: false, msg: "该事项已转专项督查" };
    if (fin(G.energy, 0) < 6) return { ok: false, msg: "精力不足：转专项督查需 6 精力" };
    var it = (N.items || []).filter(function (x) { return x.id === w.newsId; })[0] || null;
    var txt = [w.title, it && it.sub, it && (it.body || []).join(" ")].join(" ");
    var dim = watchDimOf(txt);
    var regs = watchRegionsOf(G, it, w);
    var rows = provRows(G), hitNames = [];
    rows.forEach(function (r) {
      if (!r || !r.dims) return;
      if (regs.indexOf(r.name) < 0) return;
      r.dims[dim.k] = clamp(fin(r.dims[dim.k], 50) + dim.add, 0, 100);
      if (hitNames.indexOf(r.name) < 0) hitNames.push(r.name);
    });
    G.energy = clamp(fin(G.energy, 0) - 6, 0, 100);
    w.inspected = true; w.status = "inspected";
    w.inspectDim = dim.k; w.inspectDimName = dim.d;
    w.inspectRegion = hitNames.join("、");
    w.inspectDue = ymOf(G) + 2;
    w.inspectYear = fin(G.year, 0);
    var pol = activePolicyFor(G, dim.tpl);
    var short = String(w.title || "").length > 20 ? w.title.slice(0, 20) + "…" : w.title;
    var regTxt = hitNames.length ? hitNames.join("、") : "相关地区";
    var rep = add(G, {
      cat: w.cat || "nation", importance: 2, outlet: "zsrb", ticker: true,
      title: "专项督查组进驻" + (hitNames.length ? "：" + regTxt + "启动" + dim.d + "专项核查" : "：就「" + short + "」开展实地核查"),
      sub: "督办跟进 · 专项督查 · 预计两个月内通报整改结果",
      body: [
        "针对此前报道「" + w.title + "」，已派出专项督查组进驻" + regTxt + "，围绕" + dim.d + "开展实地核查。",
        (pol ? "督查组要求结合正在实施的「" + (pol.name || "相关") + "」政策，逐项对照政策目标查找执行偏差，形成问题清单并限期整改。" : "督查组将调阅台账、走访现场，形成问题清单并督促限期整改。"),
        "整改结果将在两个月内以督查通报形式向社会公布。"
      ],
      eventKey: w.eventKey || ("watch:" + w.id),
      facts: [{ k: "来源报道", v: short }, { k: "督查方式", v: "专项督查" }, { k: "督查重点", v: dim.d }, { k: "涉及地区", v: regTxt }],
      year: fin(G.year, 0), month: fin(G.month, 1)
    });
    w.inspectNewsId = rep ? rep.id : "";
    linkFollow(G, w, rep);
    try { if (typeof root.pushLog === "function") root.pushLog("转专项督查 · " + short, "warn"); } catch (e) { }
    return { ok: true, msg: "已转专项督查（耗 6 精力）：" + regTxt + " · " + dim.d };
  }
  /* 督办 → 政策衔接：督查事项若命中在施的相关政策，在报道页给出「提出政策调整建议」入口
     （复用 policy.js 的 canOp/uiAct，权限、执行率门槛与政策屏完全同源） */
  function policyLinkHtml(G, w) {
    try {
      if (!G || !w || !w.inspected || !w.inspectDim) return "";
      var dim = null;
      for (var i = 0; i < WATCH_DIM.length; i++) if (WATCH_DIM[i].k === w.inspectDim) dim = WATCH_DIM[i];
      if (!dim) return "";
      var pol = activePolicyFor(G, dim.tpl);
      if (!pol) return "";
      var api = root.HX && root.HX.policy;
      var stName = (api && api.STAGE_N && api.STAGE_N[pol.stage]) || pol.stage || "";
      var html = '<span class="nws-src">政策衔接：' + esc(pol.name || "相关政策") + '（' + esc(stName) + '）</span>';
      if (api && typeof api.canOp === "function" && typeof api.uiAct === "function") {
        var c = api.canOp(G, pol, "proposeAdjust", pol.id);
        if (c && c.ok) {
          html += '<button class="nws-wbtn" onclick="HX.policy.uiAct(\'proposeAdjust\',\'' + esc(pol.id) + '\')">' + esc((api.OP_LABEL && api.OP_LABEL.proposeAdjust) || "提出政策调整建议") + '</button>';
        } else {
          html += '<span class="nws-src">' + esc((c && c.why) || "暂不具备调整条件") + '</span>';
        }
      }
      return html;
    } catch (e) { return ""; }
  }
  function watchByRel(N, newsId) {
    var ws = (N && N.watch) || [];
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i];
      if (!w) continue;
      if (w.inspectNewsId === newsId || w.followNewsId === newsId || w.replyNewsId === newsId) return w;
    }
    return null;
  }
  /* 月度钩子：到期的督查事项自动发「专项督查通报」并办结（每项只发一次） */
  function tickInspect(G, N, year, month) {
    var ws = (N && N.watch) || [], now = ymOf(G), done = 0;
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i];
      if (!w || !w.inspected || w.followDone || w.status === "closed") continue;
      if (fin(w.inspectDue, 0) > now) continue;
      var dim = null;
      for (var j = 0; j < WATCH_DIM.length; j++) if (WATCH_DIM[j].k === w.inspectDim) dim = WATCH_DIM[j];
      if (!dim) dim = WATCH_DIM[5];
      var rnd = mRng(fin(G.seed, 0) + "|insp|" + w.id);
      var rate = 70 + Math.floor(rnd() * 25);
      var pol = activePolicyFor(G, dim.tpl);
      var short = String(w.title || "").length > 20 ? w.title.slice(0, 20) + "…" : w.title;
      var regTxt = w.inspectRegion || "相关地区";
      var art = add(G, {
        cat: w.cat || "nation", importance: 2, outlet: "zsrb", ticker: true,
        title: "专项督查通报：" + regTxt + dim.d + "问题整改完成率 " + rate + "%",
        sub: "督办情况 · " + (rate >= 85 ? "整改总体到位，个别问题挂牌督办" : "多数问题已整改，仍有事项限期补课"),
        body: [
          "专项督查组通报：针对「" + w.title + "」的" + dim.d + "专项督查已完成，问题清单逐项销号，整改完成率 " + rate + "%。",
          (rate >= 85 ? "通报指出，多数问题已整改到位，对个别反复出现的问题实行挂牌督办。" : "通报指出，仍有部分事项未按期整改，已责成有关方面限期补课并报送说明。"),
          (pol ? "督查组同时要求把整改成果与「" + (pol.name || "相关") + "」政策落实衔接起来，避免一阵风式整改。" : "督查组要求举一反三，把整改成果固化为日常制度。")
        ],
        eventKey: w.eventKey || ("watch:" + w.id),
        facts: [{ k: "来源报道", v: short }, { k: "整改完成率", v: rate + "%" }, { k: "督查重点", v: dim.d }, { k: "涉及地区", v: regTxt }],
        year: year, month: month
      });
      w.followDone = true;
      w.followNewsId = art ? art.id : "";
      w.status = "closed";
      w.closedYear = fin(year, fin(G.year, 0));
      linkFollow(G, w, art);
      rewardWatch(G, w);
      done++;
    }
    return done;
  }
  function uiWatch(id) {
    var G = root.G; if (!G) return;
    var r = watch(G, id);
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function uiReplyWatch(wid) {
    var G = root.G; if (!G) return;
    var r = replyWatch(G, wid);
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function uiCloseWatch(wid) {
    var G = root.G; if (!G) return;
    var r = closeWatch(G, wid);
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function uiInspectWatch(wid) {
    var G = root.G; if (!G) return;
    var r = inspectWatch(G, wid);
    try { if (typeof root.toast === "function") root.toast(r.msg); } catch (e) { }
    if (r.ok) { try { if (typeof root.save === "function") root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }

  /* 年度年报用：督办台账这一年办了多少事（写入 reports，供年度报告与考核材料引用） */
  function watchYearNote(G, year, doneOnly) {
    try {
      var N = G && G.news;
      if (!N || !N.watch || !N.watch.length) return "";
      var listed = 0, closed = 0, insp = 0, open = 0, cur = fin(G.year, 0);
      N.watch.forEach(function (w) {
        if (!w) return;
        if (fin(w.byYear, fin(w.year, -1)) === year) listed++;
        if (fin(w.inspectYear, -1) === year) insp++;
        if (w.status === "closed" && fin(w.closedYear, w.rewarded ? fin(w.year, -1) : -1) === year) closed++;
        if (w.status !== "closed") open++;
      });
      var curOpen = year === cur ? open : 0;
      if (doneOnly && !listed && !closed && !insp) return "";
      if (!listed && !closed && !insp && !curOpen) return "";
      var txt = "督办台账：本年列入 " + listed + " 项";
      if (insp) txt += "、转专项督查 " + insp + " 项";
      txt += "、办结 " + closed + " 项";
      if (curOpen) txt += "，在办 " + curOpen + " 项";
      return txt + "。";
    } catch (e) { return ""; }
  }

  function tick(G, reports) {
    var N = ensure(G); if (!N) return;
    var year = fin(G.year, 0);
    if (N.lastYear === year) return;
    if (N._ticking) return;
    N._ticking = true;
    try {
      var prev = N.lastSnap, cur = snapOf(G);
      genEconomy(G, N, prev, cur, year);
      genPolicy(G, N, year);
      genGazette(G, N, year);
      genIntl(G, N, year);
      genFactions(G, N, year);
      genSociety(G, N, prev, cur, year);
      N.lastSnap = cur;
      N.lastYear = year;
      if (!Array.isArray(N.hist)) N.hist = [];
      if (!N.hist.some(function (x) { return x.y === year; })) {
        N.hist.push({ y: year, gdp: Math.round(cur.gdp), pop: Math.round(cur.pop), rev: Math.round(cur.rev), exp: Math.round(cur.exp), debt: Math.round(cur.debt), founded: Math.round(cur.founded), closed: Math.round(cur.closed), jobs: Math.round(cur.jobs) });
        if (N.hist.length > 30) N.hist.splice(0, N.hist.length - 30);
      }
    } catch (e) {
      N.lastYear = year;
    } finally { N._ticking = false; }
    if (reports && reports.push) reports.push("新闻中心本年编发 " + N.items.filter(function (x) { return x.year === year; }).length + " 条稿件。");
    var yn = watchYearNote(G, year), ynGz = watchYearNote(G, year, true);
    if (yn) {
      if (reports && reports.push) reports.push(yn);
      /* 年度公报（邸报）也记一笔（仅当年有列入/督查/办结时）；次年由 genGazette 编成新闻稿 */
      try {
        if (ynGz && typeof root.pushGazette === "function") {
          var gzTitle = "年度督办台账办理情况通报";
          if (!(typeof root.gzSeen === "function" && root.gzSeen(gzTitle))) {
            root.pushGazette("notice", gzTitle, ynGz, { year: year, month: 12 });
          }
        }
      } catch (eGz) { }
    }
  }

  /* ---------- 界面 ---------- */
  function injectCss() {
    if (typeof document === "undefined" || document.getElementById("hx-news-css")) return;
    var st = document.createElement("style");
    st.id = "hx-news-css";
    st.textContent = [
      ".nws-wrap{max-width:1080px;margin:0 auto}",
      ".nws-ticker{display:flex;align-items:center;gap:8px;overflow-x:auto;padding:8px 10px;background:var(--seal-soft,#F6EEE4);border:1px solid var(--line,#D8CFBB);border-radius:10px;margin-bottom:10px;font-size:12.5px}",
      ".nws-ticker b{flex:none;color:var(--seal,#8C3A2B);letter-spacing:.06em}",
      ".nws-ticker span{flex:none;cursor:pointer;border-bottom:1px dotted var(--line,#B9AD92);padding:6px 0;line-height:1.5}",
      ".nws-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}",
      ".nws-tab{all:unset;cursor:pointer;padding:5px 12px;border-radius:20px;font-size:13px;border:1px solid var(--line,#D8CFBB);color:var(--ink-2,#4A5666);background:#fff}",
      ".nws-tab.on{background:var(--seal,#8C3A2B);color:#fff;border-color:var(--seal,#8C3A2B)}",
      ".nws-hero{display:grid;grid-template-columns:1.35fr 1fr;gap:12px;margin-bottom:14px}",
      ".nws-card{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column}",
      ".nws-card:hover{border-color:var(--seal,#8C3A2B)}",
      ".nws-hero .nws-card:first-child{grid-row:span 2}",
      ".nws-pic{width:100%;height:150px;object-fit:cover;display:block;background:#E7E2D6}",
      ".nws-hero .nws-card:first-child .nws-pic{height:230px}",
      ".nws-body{padding:11px 13px}",
      ".nws-cat{display:inline-block;font-size:11px;letter-spacing:.05em;padding:1px 7px;border-radius:4px;background:var(--seal-soft,#F6EEE4);color:var(--seal,#8C3A2B);margin-right:6px}",
      ".nws-src{font-size:11.5px;color:var(--ink-3,#7A7466)}",
      ".nws-h{font-size:17px;font-weight:700;line-height:1.45;margin:6px 0 4px;color:var(--ink,#27384B)}",
      ".nws-hero .nws-card:first-child .nws-h{font-size:21px}",
      ".nws-sub{font-size:12.5px;color:var(--ink-2,#4A5666);line-height:1.6}",
      ".nws-row{display:flex;gap:12px;align-items:flex-start;padding:11px 12px;border-bottom:1px solid var(--line-2,#EDE7D8);cursor:pointer}",
      ".nws-row:hover{background:#FBF8F0}",
      ".nws-row .nws-h{font-size:15px;margin:2px 0}",
      ".nws-list{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden}",
      ".nws-art{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:14px;padding:20px 24px;max-width:860px;margin:0 auto}",
      ".nws-art h1{font-size:26px;line-height:1.4;margin:8px 0 6px;color:var(--ink,#27384B)}",
      ".nws-art .nws-sub{font-size:15px;margin-bottom:10px}",
      ".nws-meta{font-size:12px;color:var(--ink-3,#7A7466);border-bottom:1px solid var(--line-2,#EDE7D8);padding-bottom:10px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:10px}",
      ".nws-art-img{width:100%;max-height:360px;object-fit:cover;border-radius:10px;margin:6px 0 12px;background:#E7E2D6}",
      ".nws-p{font-size:15px;line-height:1.95;color:#2B3542;margin:0 0 12px;text-indent:2em}",
      ".nws-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:14px 0}",
      ".nws-fact{border:1px solid var(--line-2,#EDE7D8);border-radius:8px;padding:8px 10px;background:#FBF9F3}",
      ".nws-fact span{display:block;font-size:11px;color:var(--ink-3,#7A7466)}",
      ".nws-fact b{display:block;font-size:14px;margin-top:2px;color:var(--ink,#27384B)}",
      ".nws-rel{margin-top:16px;padding-top:12px;border-top:1px solid var(--line-2,#EDE7D8)}",
      ".nws-rel h3{font-size:14px;margin:0 0 6px;color:var(--ink,#27384B)}",
      ".nws-rel a{display:block;cursor:pointer;font-size:13px;line-height:1.9;color:var(--seal,#8C3A2B)}",
      ".nws-year{font-size:15px;font-weight:700;margin:16px 0 8px;color:var(--seal,#8C3A2B);letter-spacing:.08em}",
      ".nws-watch{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 4px;padding:10px 12px;border:1px solid var(--line,#D8CFBB);border-radius:10px;background:var(--seal-soft,#F8F3EA);font-size:13px;color:var(--ink,#27384B)}",
      ".nws-wbtn{all:unset;cursor:pointer;font-size:12.5px;padding:5px 11px;border-radius:8px;background:var(--seal,#8C3A2B);color:#fff;border:1px solid var(--seal,#8C3A2B)}",
      ".nws-wbtn.ghost{background:#fff;color:var(--ink-2,#4A5666);border-color:var(--line,#D8CFBB)}",
      ".nws-wst{display:inline-block;font-size:11px;padding:1px 7px;border-radius:10px;margin-right:6px;background:#EDE7D8;color:#5A5445}",
      ".nws-wst.open{background:#F6E4E1;color:#B03A2E}.nws-wst.replied{background:#E7EEF6;color:#2E4A6B}.nws-wst.closed{background:#E5F0EA;color:#2F6B52}.nws-wst.inspected{background:#F4EFE2;color:#8A6A2F}",
      ".nws-search{display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap}",
      ".nws-q{flex:1;max-width:320px;padding:6px 10px;border:1px solid var(--line,#D8CFBB);border-radius:8px;font-size:13px;background:#fff;color:var(--ink,#27384B)}",
      ".nws-q:focus{outline:none;border-color:var(--seal,#8C3A2B)}",
      ".nws-wbox{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;overflow:hidden;margin-bottom:12px}",
      ".nws-whead{display:flex;align-items:baseline;gap:8px;padding:9px 12px;border-bottom:1px solid var(--line-2,#EDE7D8);font-size:13px;color:var(--ink,#27384B)}",
      ".nws-wrow{display:flex;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid var(--line-2,#EDE7D8);flex-wrap:wrap}",
      ".nws-wrow:last-child{border-bottom:none}",
      ".nws-wh{font-size:13.5px;font-weight:600;line-height:1.5;color:var(--ink,#27384B);cursor:pointer;margin-top:2px}",
      ".nws-wh:hover{color:var(--seal,#8C3A2B)}",
      ".nws-wbtns{display:flex;gap:6px;flex-wrap:wrap}",
      ".nws-locs{display:inline-flex;flex-wrap:wrap;gap:4px 6px}",
      ".nws-loc{display:inline-block;cursor:pointer;font-size:12px;padding:2px 9px;border-radius:10px;background:#fff;border:1px solid var(--line,#D8CFBB);color:var(--ink-2,#4A5666)}",
      ".nws-loc:hover{border-color:var(--seal,#8C3A2B);color:var(--seal,#8C3A2B)}",
      ".nws-wmore{padding:8px 12px;border-top:1px solid var(--line-2,#EDE7D8);display:flex;justify-content:center}",
      "@media(max-width:720px){.nws-hero{grid-template-columns:1fr}.nws-art{padding:14px 14px}.nws-art h1{font-size:21px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function imgHtml(item, cls) {
    var A = root.HX && root.HX.assets;
    if (!A) return "";
    var id = item.img;
    if (!id && A.forEvent) id = A.forEvent({ title: item.title, text: (item.sub || "") + " " + (item.body || []).join(" "), kicker: item.cat });
    if (!id || !A.img) return "";
    var h = A.img(id);
    if (!h) return "";
    return h.replace('class="hxa-img', 'class="' + (cls || "nws-pic") + ' hxa-img');
  }
  function outletName(id) { var o = outlets()[id]; return o ? o.name : id; }
  function dateTxt(it) { return absY(it.year) + " 年 " + fin(it.month, 1) + " 月"; }

  function cardHtml(it, hero) {
    var h = '<div class="nws-card" onclick="HX.news.openArticle(\'' + esc(it.id) + '\')">'
      + imgHtml(it, "nws-pic")
      + '<div class="nws-body">'
      + '<span class="nws-cat">' + esc(CAT_NAME[it.cat] || "要闻") + '</span><span class="nws-src">' + esc(outletName(it.outlet)) + ' · ' + esc(dateTxt(it)) + '</span>'
      + '<div class="nws-h">' + esc(it.title) + '</div>'
      + (it.sub ? '<div class="nws-sub">' + esc(it.sub) + '</div>' : '')
      + '</div></div>';
    return h;
  }
  function rowHtml(it) {
    return '<div class="nws-row" onclick="HX.news.openArticle(\'' + esc(it.id) + '\')">'
      + '<div style="flex:1;min-width:0"><span class="nws-cat">' + esc(CAT_NAME[it.cat] || "要闻") + '</span>'
      + '<span class="nws-src">' + esc(outletName(it.outlet)) + ' · ' + esc(dateTxt(it)) + '</span>'
      + '<div class="nws-h">' + esc(it.title) + '</div>'
      + (it.sub ? '<div class="nws-sub">' + esc(it.sub) + '</div>' : '')
      + '</div></div>';
  }

  /* ---------- 报道里的地名 → 地图该省（新闻 → 地图联动） ----------
     只认 MAP_REGIONS 里真实存在的省名 / 省键 / 省会名，认不出来就按纯文字显示，不猜。 */
  function regionHit(name) {
    var regs = root.MAP_REGIONS || [];
    var s = String(name || "").trim();
    if (!s) return null;
    for (var i = 0; i < regs.length; i++) {
      var m = regs[i];
      if (!m) continue;
      if (m.n === s || m.k === s || m.cap === s) return m;
    }
    return null;
  }
  function openRegion(name) {
    var gg = root.G; if (!gg) return;
    var m = regionHit(name); if (!m) return;
    gg.screen = "map";
    if (typeof root.mapPick === "function") { root.mapPick(m.k); return; }
    gg.mapSel = { k: m.k, d: 1, city: null, county: null, town: null, village: null };
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function articleImage(it) {
    var A = root.HX && root.HX.assets;
    if (!A || !A.img) return "";
    var obituary = /^(?:death|obitmem):/.test(it.eventKey || "") || it.type === "obituary" || /讣告/.test(it.title || "");
    var id = obituary ? "v9-ev-obituary" : (it.img || (A.forEvent ? A.forEvent({ title: it.title, text: (it.sub || "") + " " + (it.body || []).join(" "), kicker: it.cat }) : ""));
    return id ? A.img(id).replace('class="hxa-img', 'class="nws-art-img hxa-img') : "";
  }
  function articleHtml(G, N, it) {
    var img = articleImage(it);
    var facts = (it.facts || []).map(function (f) {
      return '<div class="nws-fact"><span>' + esc(f.k) + '</span><b>' + esc(f.v) + '</b></div>';
    }).join("");
    var rel = N.items.filter(function (x) {
      if (x.id === it.id) return false;
      if (it.eventKey && x.eventKey === it.eventKey) return true;
      if (it.same && x.id === it.same) return true;
      if (x.same === it.id) return true;
      return false;
    }).slice(0, 6);
    var relHtml = rel.length ? '<div class="nws-rel"><h3>相关新闻与后续</h3>'
      + rel.map(function (x) { return '<a onclick="HX.news.openArticle(\'' + esc(x.id) + '\')">' + esc(dateTxt(x)) + ' · ' + esc(outletName(x.outlet)) + ' · ' + esc(x.title) + '</a>'; }).join("")
      + '</div>' : "";
    var follow = (it.follow && it.follow.length) ? '<div class="nws-rel"><h3>后续发展</h3>'
      + it.follow.map(function (f) { return '<a onclick="HX.news.openArticle(\'' + esc(f.id) + '\')">' + absY(f.year) + ' 年 ' + fin(f.month, 1) + ' 月 · ' + esc(f.title) + '</a>'; }).join("")
      + '</div>' : "";
    var o = outlets()[it.outlet];
    /* 督办台账入口：仅重要报道（重要度≥3、非次稿）可列入；已列入则显示状态与办理按钮 */
    var watchBox = "";
    if (!it.same && fin(it.importance, 1) >= 3) {
      var w = watchOf(N, it.id);
      if (w) {
        var wBtns = "";
        if (w.status === "open") {
          wBtns = '<button class="nws-wbtn" onclick="HX.news.uiReplyWatch(\'' + esc(w.id) + '\')">批转核查（4 精力）</button>'
            + '<button class="nws-wbtn" onclick="HX.news.uiInspectWatch(\'' + esc(w.id) + '\')">转专项督查（6 精力）</button>'
            + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
        } else if (w.status === "replied") {
          wBtns = (w.replyNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.replyNewsId) + '\')">查看回应稿</button>' : "")
            + '<button class="nws-wbtn" onclick="HX.news.uiInspectWatch(\'' + esc(w.id) + '\')">转专项督查（6 精力）</button>'
            + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
        } else if (w.status === "inspected") {
          wBtns = (w.inspectNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.inspectNewsId) + '\')">查看督查稿</button>' : "")
            + (w.replyNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.replyNewsId) + '\')">查看回应稿</button>' : "")
            + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
        } else {
          wBtns = (w.followNewsId ? '<button class="nws-wbtn" onclick="HX.news.openArticle(\'' + esc(w.followNewsId) + '\')">查看督查通报</button>' : "")
            + (w.replyNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.replyNewsId) + '\')">查看回应稿</button>' : "")
            + (w.inspectNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.inspectNewsId) + '\')">查看督查稿</button>' : "");
        }
        watchBox = '<div class="nws-watch"><b>督办台账</b><span class="nws-wst ' + esc(w.status) + '">' + esc(watchStatusTxt(w.status)) + '</span>'
          + (w.inspected ? '<span class="nws-src">督查重点：' + esc(w.inspectDimName || "") + (w.inspectRegion ? " · 涉及 " + esc(w.inspectRegion) : "") + '</span>' : "")
          + wBtns
          + (w.inspected ? policyLinkHtml(G, w) : "")
          + '</div>';
      } else {
        watchBox = '<div class="nws-watch"><button class="nws-wbtn" onclick="HX.news.uiWatch(\'' + esc(it.id) + '\')">列入督办台账</button>'
          + '<span class="nws-src">重要报道可列入督办：批转核查会编发回应稿；转专项督查会进驻涉及地区、修正省域评估，两个月后通报办结。</span></div>';
      }
    }
    /* 回应稿 / 督查稿 / 督查通报：显示所属督办事项与政策衔接入口 */
    var relBox = "";
    if (!it.same && !watchOf(N, it.id)) {
      var wr = watchByRel(N, it.id);
      if (wr) {
        relBox = '<div class="nws-watch"><b>督办关联</b><span class="nws-wst ' + esc(wr.status) + '">' + esc(watchStatusTxt(wr.status)) + '</span>'
          + '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(wr.newsId) + '\')">查看原稿</button>'
          + (wr.inspected ? '<span class="nws-src">督查重点：' + esc(wr.inspectDimName || "") + (wr.inspectRegion ? " · 涉及 " + esc(wr.inspectRegion) : "") + '</span>' : "")
          + policyLinkHtml(G, wr)
          + '</div>';
      }
    }
    /* 派系动态稿：给一个直达派系格局的入口 */
    var facBox = "";
    if (it.related && it.related.faction) {
      facBox = '<div class="nws-watch"><b>派系动态</b><span class="nws-wst">' + esc(it.related.facAct || "动态") + '</span>'
        + '<span class="nws-src">相关派系：' + esc(it.related.facNames || "") + '</span>'
        + '<button class="nws-wbtn ghost" onclick="HX.factions.open()">查看派系格局</button></div>';
    }
    /* 相关地区：报道里点到真实存在的省名／省会名时，给一个直达地图该省的入口 */
    var regNames = [], regSeen = {};
    function pushReg(n) {
      var m = regionHit(n); if (!m) return;
      if (regSeen[m.n]) return; regSeen[m.n] = 1; regNames.push(m.n);
    }
    ((it.related && it.related.regions) || []).forEach(pushReg);
    if (it.place) pushReg(it.place);
    var regionBox = regNames.length ? '<div class="nws-watch"><b>相关地区</b>'
      + '<span class="nws-locs">' + regNames.map(function (n) { return '<a class="nws-loc" title="在地图上查看' + esc(n) + '" onclick="HX.news.openRegion(\'' + esc(n) + '\')">' + esc(n) + ' ↗</a>'; }).join("") + '</span>'
      + '<span class="nws-src">点地名进地图看这一省的图层与家底</span></div>' : "";
    var ph = it.place ? regionHit(it.place) : null;
    var placeHtml = it.place
      ? (ph
        ? '<a class="nws-loc" title="在地图上查看' + esc(ph.n) + '" onclick="HX.news.openRegion(\'' + esc(ph.n) + '\')">' + esc(it.place) + ' ↗</a>'
        : esc(it.place))
      : "";
    return '<div class="nws-wrap">'
      + '<div class="nws-tabs" style="margin-bottom:10px"><button class="nws-tab" onclick="HX.news.back()">← 返回新闻中心</button></div>'
      + '<article class="nws-art">'
      + '<span class="nws-cat">' + esc(CAT_NAME[it.cat] || "要闻") + '</span>'
      + '<h1>' + esc(it.title) + '</h1>'
      + (it.sub ? '<div class="nws-sub">' + esc(it.sub) + '</div>' : '')
      + '<div class="nws-meta"><span>' + esc(o ? o.name : outletName(it.outlet)) + (o ? '（' + esc(o.kind) + '）' : '') + '</span>'
      + '<span>' + esc(dateTxt(it)) + '</span>'
      + (it.place ? '<span>地点：' + placeHtml + '</span>' : '')
      + '<span>本台报道</span></div>'
      + img
      + (it.body || []).map(function (p) { return '<p class="nws-p">' + esc(p) + '</p>'; }).join("")
      + (facts ? '<div class="nws-facts">' + facts + '</div>' : '')
      + (o ? '<p class="nws-p" style="font-size:12.5px;color:var(--ink-3,#7A7466);text-indent:0">媒体立场：' + esc(o.stance) + '。</p>' : '')
      + watchBox + relBox + facBox + regionBox
      + follow + relHtml
      + '</article></div>';
  }

  function listByTab(G, N, tab) {
    var items = N.items || [];
    if (tab === "archive") {
      var by = {};
      items.forEach(function (x) { (by[x.abs] = by[x.abs] || []).push(x); });
      var years = Object.keys(by).sort(function (a, b) { return b - a; });
      if (!years.length) return '<div class="nws-list"><div style="padding:16px;color:var(--ink-3,#7A7466);font-size:13px">还没有归档新闻。</div></div>';
      return years.map(function (y) {
        return '<div class="nws-year">' + y + ' 年 <span style="font-weight:400;font-size:12px;color:var(--ink-3,#7A7466)">· ' + by[y].length + ' 条</span></div>'
          + '<div class="nws-list">' + by[y].map(rowHtml).join("") + '</div>';
      }).join("");
    }
    if (tab === "home") {
      var hero = items.filter(function (x) { return !x.same; }).slice(0, 3);
      var rest = items.filter(function (x) { return hero.indexOf(x) < 0; }).slice(0, 24);
      if (!hero.length) return '<div class="nws-list"><div style="padding:16px;color:var(--ink-3,#7A7466);font-size:13px">新闻中心还没有稿件：推进一年，或先办理一项政务、政策与涉外事务，这里就会有报道。</div></div>';
      return '<div class="nws-hero">' + hero.map(function (x) { return cardHtml(x, true); }).join("") + '</div>'
        + '<div class="nws-list">' + rest.map(rowHtml).join("") + '</div>';
    }
    var list = items.filter(function (x) { return x.cat === tab; }).slice(0, 60);
    if (!list.length) return '<div class="nws-list"><div style="padding:16px;color:var(--ink-3,#7A7466);font-size:13px">「' + esc(CAT_NAME[tab] || tab) + '」频道暂无稿件。</div></div>';
    return '<div class="nws-list">' + list.map(rowHtml).join("") + '</div>';
  }

  function watchListHtml(G, N) {
    var ws = N.watch || [];
    if (!ws.length) return "";
    var showAll = !!N.watchAll;
    var shown = showAll ? ws.slice(0, 12) : ws.slice(0, 6);
    var rows = shown.map(function (w) {
      var btns = "";
      if (w.status === "open") {
        btns = '<button class="nws-wbtn" onclick="HX.news.uiReplyWatch(\'' + esc(w.id) + '\')">批转核查（4 精力）</button>'
          + '<button class="nws-wbtn" onclick="HX.news.uiInspectWatch(\'' + esc(w.id) + '\')">转专项督查（6 精力）</button>'
          + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
      } else if (w.status === "replied") {
        btns = (w.replyNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.replyNewsId) + '\')">查看回应稿</button>' : "")
          + '<button class="nws-wbtn" onclick="HX.news.uiInspectWatch(\'' + esc(w.id) + '\')">转专项督查（6 精力）</button>'
          + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
      } else if (w.status === "inspected") {
        btns = (w.inspectNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.inspectNewsId) + '\')">查看督查稿</button>' : "")
          + '<button class="nws-wbtn ghost" onclick="HX.news.uiCloseWatch(\'' + esc(w.id) + '\')">标记办结</button>';
      } else {
        btns = (w.followNewsId ? '<button class="nws-wbtn" onclick="HX.news.openArticle(\'' + esc(w.followNewsId) + '\')">查看督查通报</button>' : "")
          + (w.inspectNewsId ? '<button class="nws-wbtn ghost" onclick="HX.news.openArticle(\'' + esc(w.inspectNewsId) + '\')">查看督查稿</button>' : "");
      }
      return '<div class="nws-wrow">'
        + '<div style="flex:1;min-width:0"><span class="nws-wst ' + esc(w.status) + '">' + esc(watchStatusTxt(w.status)) + '</span>'
        + (w.auto ? '<span class="nws-src">重大报道自动列入</span>' : "")
        + (w.inspected ? '<span class="nws-src">督查重点：' + esc(w.inspectDimName || "") + (w.inspectRegion ? " · 涉及 " + esc(w.inspectRegion) : "") + (w.status === "inspected" ? " · " + dueTxt(w) : "") + '</span>' : "")
        + '<span class="nws-src">' + esc(fin(w.year, 0) ? " · " + absY(w.year) + " 年 " + fin(w.month, 1) + " 月" : "") + '</span>'
        + '<div class="nws-wh" onclick="HX.news.openArticle(\'' + esc(w.newsId) + '\')">' + esc(w.title) + '</div></div>'
        + '<div class="nws-wbtns">' + btns + '</div></div>';
    }).join("");
    var openN = ws.filter(function (w) { return w.status === "open"; }).length;
    var inspN = ws.filter(function (w) { return w.status === "inspected"; }).length;
    var more = "";
    if (ws.length > 6) {
      more = '<div class="nws-wmore"><button class="nws-wbtn ghost" onclick="HX.news.toggleWatchAll()">'
        + (showAll ? "收起" : "展开其余 " + Math.min(12, ws.length - 6) + " 项") + '</button></div>';
    }
    return '<div class="nws-wbox"><div class="nws-whead"><b>督办台账</b><span class="nws-src">共 ' + ws.length + ' 项 · 待批转 ' + openN + ' 项' + (inspN ? ' · 督查中 ' + inspN + ' 项' : '') + '</span></div>'
      + '<div class="nws-wlist">' + rows + '</div>' + more + '</div>';
  }
  /* 督查中事项的预计通报时间：inspectDue 存的是 年*12+月 的整数序号 */
  function dueTxt(w) {
    var d = fin(w && w.inspectDue, 0);
    if (!d) return "待通报";
    var y = Math.floor((d - 1) / 12), m = ((d - 1) % 12) + 1;
    return "预计 " + absY(y) + " 年 " + m + " 月通报";
  }
  function toggleWatchAll() {
    var G = root.G; if (!G) return;
    var N = ensure(G);
    N.watchAll = !N.watchAll;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }

  /* 新闻中心搜索：标题 / 副题 / 正文 / 地点，忽略大小写，最多列 60 条 */
  function searchHtml(G, N, q) {
    var k = String(q || "").toLowerCase();
    var list = (N.items || []).filter(function (x) {
      if (!x) return false;
      var txt = [x.title, x.sub, (x.body || []).join(" "), x.place].join(" ").toLowerCase();
      return txt.indexOf(k) >= 0;
    }).slice(0, 60);
    if (!list.length) return '<div class="nws-list"><div style="padding:16px;color:var(--ink-3,#7A7466);font-size:13px">没有找到包含「' + esc(q) + '」的稿件。</div></div>';
    return '<div class="nws-year">搜索「' + esc(q) + '」<span style="font-weight:400;font-size:12px;color:var(--ink-3,#7A7466)"> · 共 ' + list.length + ' 条</span></div>'
      + '<div class="nws-list">' + list.map(rowHtml).join("") + '</div>';
  }

  function screenHtml() {
    var G = root.G;
    if (!G) return "";
    injectCss();
    var N = ensure(G);
    /* 年份已翻而年度钩子没跑到（读旧档/调试跳年）：这里补一次 */
    if (N.lastYear !== fin(G.year, 0)) tick(G);
    if (N.view) {
      var it = N.items.filter(function (x) { return x.id === N.view; })[0];
      if (it) {
        return '<div class="screen"><div class="screen-in">'
          + (typeof root.screenTop === "function" ? root.screenTop("新闻中心", "中枢通讯 · 深度阅读", '<button class="icon-btn" onclick="HX.news.back()">返回</button>') : "")
          + '<div class="screen-body">' + articleHtml(G, N, it) + '</div></div></div>';
      }
      N.view = null;
    }
    var tab = N.tab || "home";
    var q = String(N.q || "").trim();
    var ticker = (N.items || []).filter(function (x) { return x.ticker || x.importance >= 2; }).slice(0, 6);
    if (!ticker.length) ticker = (N.items || []).slice(0, 5);
    var tickHtml = ticker.length ? '<div class="nws-ticker"><b>滚动快讯</b>' + ticker.map(function (x) {
      return '<span onclick="HX.news.openArticle(\'' + esc(x.id) + '\')">' + esc(dateTxt(x)) + ' · ' + esc(x.title) + '</span>';
    }).join("") + '</div>' : "";
    var tabs = TABS.map(function (t) {
      return '<button class="nws-tab' + (!q && tab === t[0] ? " on" : "") + '" aria-pressed="' + (!q && tab === t[0] ? "true" : "false") + '" onclick="HX.news.setTab(\'' + t[0] + '\')">' + esc(t[1]) + '</button>';
    }).join("");
    var searchBar = '<div class="nws-search"><input id="nws-q" class="nws-q" placeholder="搜标题 / 正文 / 地点" value="' + esc(q) + '" onkeydown="if(event.key===\'Enter\'){HX.news.setQuery(this.value);}">'
      + '<button class="nws-wbtn" onclick="HX.news.setQuery(document.getElementById(\'nws-q\').value)">搜索</button>'
      + (q ? '<button class="nws-wbtn ghost" onclick="HX.news.setQuery(\'\')">清除</button>' : "")
      + '</div>';
    var body = q ? searchHtml(G, N, q) : listByTab(G, N, tab);
    var total = (N.items || []).length;
    return '<div class="screen"><div class="screen-in">'
      + (typeof root.screenTop === "function" ? root.screenTop("新闻中心", "中枢通讯 · 今日 " + absY(G.year) + " 年 " + fin(G.month, 1) + " 月 · 累计 " + total + " 条", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "")
      + '<div class="screen-body"><div class="nws-wrap">' + tickHtml + watchListHtml(G, N) + searchBar + '<div class="nws-tabs">' + tabs + '</div>' + body
      + '<div class="stat-help" style="margin-top:12px">所有稿件均由游戏内真实状态生成：经济、财政、企业、政策台账、年度公报与涉外事件；同一事件的不同媒体视角共用同一组事实。</div>'
      + '</div></div></div></div>';
  }

  function setQuery(q) {
    var G = root.G; if (!G) return;
    var N = ensure(G);
    N.q = String(q === undefined || q === null ? "" : q).trim();
    N.view = null;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }

  function openArticle(id) {
    var G = root.G; if (!G) return;
    var N = ensure(G);
    var it = (N.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) {
      N.view = null;
      if (typeof root.toast === "function") { try { root.toast("这篇报道已不在当前卷宗"); } catch (e) { } }
      if (typeof root.render === "function") root.render();
      return;
    }
    N.view = id;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function back() {
    var G = root.G; if (!G) return;
    var N = ensure(G); N.view = null;
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
  }
  function setTab(t) {
    var G = root.G; if (!G) return;
    var N = ensure(G); N.tab = t; N.view = null; N.q = "";
    if (typeof root.save === "function") { try { root.save(); } catch (e) { } }
    if (typeof root.render === "function") root.render();
    try { var sc = root.document ? root.document.querySelector(".screen") : null; if (sc) sc.scrollTop = 0; } catch (e) { }
  }

  HX.news = {
    articleImage: articleImage,
    ensure: ensure, tick: tick, monthTick: monthTick, add: add, publish: add,
    watch: watch, replyWatch: replyWatch, closeWatch: closeWatch, inspectWatch: inspectWatch,
    uiWatch: uiWatch, uiReplyWatch: uiReplyWatch, uiCloseWatch: uiCloseWatch, uiInspectWatch: uiInspectWatch,
    _tickInspect: tickInspect, _watchDimOf: watchDimOf, _policyLink: policyLinkHtml, openRegion: openRegion, _regionHit: regionHit,
    yearNote: watchYearNote,
    _watchOf: watchOf, _watchStatus: watchStatusTxt,
    _genFactions: genFactions,
    screenHtml: screenHtml, openArticle: openArticle, back: back, setTab: setTab, setQuery: setQuery, toggleWatchAll: toggleWatchAll, _search: searchHtml, _dueTxt: dueTxt,
    _outlets: outlets, _CAT_NAME: CAT_NAME
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
