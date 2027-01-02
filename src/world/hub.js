/* ============================================================
   hub —— 世界生态升级 阶段八：国家历史档案馆 / 世界动态中心 / 年度日历
   ------------------------------------------------------------
   HX.natArc 国家历史档案馆（只读聚合，不新建平行数据库）：
     13 类：国家大事记 / 年度新闻 / 领导人讲话 / 政府工作报告 / 人事任免 /
            重大工程 / 企业兴衰 / 经济统计 / 社会事件 / 外交事件 /
            人物生平 / 重大事故及调查 / 历史政策
     来源：G.annals（含分年代归档）、G.news.items + HX.worldArc.newsAll 永久新闻档案、
           HX.speech 文献库、HX.gov 四级报告、HX.worldArc.people 永久人物档案、
           HX.econ 连锁与生命周期、HX.weather 灾害与责任调查、HX.opinion 舆情台账、
           HX.diplomacy 国际动态与 HX.intl.log、G.policy 政策记录、G.projects / HX.culture / HX.live。
     检索：按年份区间、地区、人物、关键词与类别交叉过滤。
     传承：npcBrief / npcLearn —— 新一代干部从档案馆了解本地区/本系统前辈（已退休、已故永久档案）。
   HX.wcenter 世界动态中心：国家 / 所在地区 / 重要人物 / 企业 / 社会 / 重要待处理事件。
   HX.ycal 年度日历：会议 / 节假日 / 重要讲话 / 政策发布 / 项目节点 / 社会活动。
   全部只读，不新增存档字段；界面状态存模块内变量。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  function fin(v, d) { v = +v; return isFinite(v) ? v : (d || 0); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  function G_() { return root.G; }
  function curAbs() {
    try { if (typeof root.absYear === "function") return root.absYear(); } catch (e) { }
    var G = G_(); return absYOf(G && G.year);
  }
  function absYOf(y) {
    y = fin(y, 1);
    try { if (typeof root.absYearOf === "function") return root.absYearOf(y); } catch (e) { }
    var G = G_();
    return fin(G && G.startYear, 2000) + y - 1;
  }
  function absOfAny(v, G) {
    v = fin(v, 0);
    if (v >= 1900) return v;
    if (v > 0) return absYOf(v);
    return curAbs();
  }
  /* 新闻条目年份：实时新闻 year 为相对年、abs 为绝对年；世界档案折卷 year 已是绝对年而 abs 可能二次换算，故 year>=1900 时优先取 year */
  function newsYear(it, G) {
    if (!it) return curAbs();
    if (fin(it.year, 0) >= 1900) return fin(it.year, 0);
    var v = fin(it.abs || it.ay || it.year, 0);
    if (v >= 1900) return v;
    return absOfAny(v, G);
  }
  function ymToAbs(ym, G) {
    ym = fin(ym, 0); if (!ym) return { y: curAbs(), m: 0 };
    var gy = Math.floor(ym / 12), gm = ym % 12; if (gm === 0) gm = 12;
    return { y: absYOf(gy), m: gm };
  }
  function provOf(G) {
    try { var pi = HX.speech && HX.speech.playerLevelInfo ? HX.speech.playerLevelInfo(G) : null; if (pi && pi.prov) return pi.prov; } catch (e) { }
    try { if (root.WORLD && root.WORLD.province) return root.WORLD.province; } catch (e2) { }
    return "";
  }
  function newsPool(G) {
    var out = [], seen = {};
    try {
      var N = (G.news && G.news.items) || [];
      for (var i = 0; i < N.length; i++) {
        var it = N[i]; if (!it || it.same || !it.id || !it.title) continue;
        if (seen[it.id]) continue; seen[it.id] = 1; out.push(it);
      }
    } catch (eN) { }
    try {
      if (HX.worldArc && HX.worldArc.newsAll) {
        var wa = HX.worldArc.newsAll(G) || [];
        for (var j = wa.length - 1; j >= 0; j--) {
          var x = wa[j]; if (!x || x.same || !x.id || !x.title) continue;
          if (seen[x.id]) continue; seen[x.id] = 1; out.push(x);
        }
      }
    } catch (eW) { }
    function ay(it) { return newsYear(it, G); }
    try {
      out.sort(function (a, b) { var d = ay(b) - ay(a); if (d) return d; return fin(b.month, 0) - fin(a.month, 0); });
      if (out.length > 4200) out.length = 4200;
    } catch (eS) { }
    return out;
  }
  function provInText(txt, prov) {
    if (!prov) return false;
    var s = String(txt || "");
    var p = String(prov);
    if (s.indexOf(p) >= 0) return true;
    var short = p.replace(/(省|市|自治区)$/, "");
    return short.length >= 2 && s.indexOf(short) >= 0;
  }
  function newsRegion(it) {
    try {
      if (it.place) return String(it.place);
      if (it.related && it.related.regions && it.related.regions.length) return String(it.related.regions[0]);
    } catch (e) { }
    return "";
  }
  function newsPerson(it) {
    try {
      if (it.pn) { var ks = Object.keys(it.pn); if (ks.length) return String(it.pn[ks[0]] || ""); }
      if (it.people && it.people.length) return String(it.people[0] || "");
    } catch (e) { }
    return "";
  }
  function kindOfPath(c) { return c; }

  /* ============================================================
     HX.natArc —— 国家历史档案馆
     ============================================================ */
  var CAT_ORDER = ["chronicle", "annualnews", "speech", "report", "personnel", "project", "enterprise", "econ", "society", "diplomacy", "person", "accident", "policy"];
  var CAT_N = {
    chronicle: "国家大事记", annualnews: "年度新闻", speech: "领导人讲话", report: "政府工作报告",
    personnel: "人事任免", project: "重大工程", enterprise: "企业兴衰", econ: "经济统计",
    society: "社会事件", diplomacy: "外交事件", person: "人物生平", accident: "重大事故及调查", policy: "历史政策"
  };
  var PERSON_STATUS = {
    active: "在职", transfer: "已调任", left: "已离任", retire: "已退休", retired: "已退休",
    investigate: "接受调查", removed: "已查处", convicted: "已被判决", jailed: "服刑中", released: "已出狱", dead: "已故"
  };
  var nacUi = { cat: "all", kw: "", fromY: "", toY: "", region: "", person: "", sel: "" };
  var nacCache = { key: "", list: null };

  function nacAdd(out, seen, cat, o) {
    if (!o || !o.title) return;
    var t = String(o.title).slice(0, 76);
    var s = String(o.sub || "").slice(0, 96);
    var txt = String(o.text || "").slice(0, 420);
    var reg = String(o.region || "").slice(0, 26);
    var per = String(o.person || "").slice(0, 26);
    var y = fin(o.y, 0), m = fin(o.m, 0);
    var key = cat + "|" + (o.id || (y + "-" + m + "-" + t));
    if (seen[key]) return;
    seen[key] = 1;
    var item = {
      cat: cat, catName: CAT_N[cat] || cat, id: key, y: y, m: m, title: t, sub: s,
      region: reg, person: per, text: txt, ref: o.ref || null
    };
    item.s = (t + " " + s + " " + txt + " " + reg + " " + per + " " + (o.extra || "")).toLowerCase();
    out.push(item);
  }

  function collect(G, force) {
    G = G || G_(); if (!G) return [];
    var key = fin(G.year, 0) + "|" + fin(G.month, 0) + "|" + (G.news && G.news.seq || 0) + "|" + (G.news && G.news.items ? G.news.items.length : 0)
      + "|" + (G.annals ? G.annals.length : 0) + "|" + (G.live && G.live.seq || 0) + "|" + (G.worldArc && G.worldArc.news ? G.worldArc.news.length : 0)
      + "|" + (G.wsim && G.wsim.weather && G.wsim.weather.ym || 0) + "|" + (G.wsim && G.wsim.opinion && G.wsim.opinion.seq || 0)
      + "|" + (G.wsim && G.wsim.dip && G.wsim.dip.seq || 0) + "|" + (G.wsim && G.wsim.culture && G.wsim.culture.seq || 0)
      + "|" + (G.wsim && G.wsim.econ && G.wsim.econ.seq || 0) + "|" + (G.world && G.world.npcs ? G.world.npcs.length : 0);
    if (!force && nacCache.list && nacCache.key === key) return nacCache.list;
    var out = [], seen = {};
    var pool = newsPool(G);

    /* 1. 国家大事记（G.annals 及分年代归档） */
    try {
      var ann = (typeof root.annalsAll === "function") ? (root.annalsAll(G) || []) : (G.annals || []);
      for (var i = 0; i < ann.length; i++) {
        var a = ann[i]; if (!a || !a.t) continue;
        nacAdd(out, seen, "chronicle", { id: "an:" + i + ":" + String(a.t).slice(0, 12), y: absOfAny(a.y, G), m: 0, title: String(a.t), sub: "国家编年 · " + String(a.k || "政事"), text: String(a.t), region: "" });
      }
    } catch (e1) { }

    /* 2. 年度新闻（实时新闻流 + 世界档案永久新闻折卷） */
    var personnelRe = /任免|履新|卸任|接任|调任|任命|免职|当选|辞职|退休|就任|辞去|补选/;
    var accRe = /洪涝|台风|地震|滑坡|山体|山火|森林火灾|干旱|暴雨|寒潮|暴雪|高温|灾害|事故|问责|追责|失职|应急响应|抢险|伤亡/;
    var diplRe = /外交|访问|峰会|条约|协定|制裁|冲突|战争|外长|总统|总理|大使|双边|会谈|会见|国际会议|经贸合作/;
    var econRe = /统计公报|经济运行|季度经济|行业专题|地区生产总值|财政收入|居民消费价格|工业增加值|社会消费品|统计报告|经济数据/;
    var entRe = /破产|重组|收购|兼并|上市|融资|裁员|扩产|投产|营收|企业|公司|集团|工厂/;
    var prjRe = /竣工|通车|开工|落成|枢纽|大桥|地铁|港口|机场|电站|水利工程|工程完工|重点项目/;
    var polRe = /政策|办法|方案|条例|规定|实施细则|规划/;
    for (var p = 0; p < pool.length; p++) {
      var it = pool[p];
      var y = newsYear(it, G), m = fin(it.month, 0);
      var ek = String(it.eventKey || "");
      var title = String(it.title || ""), sub = String(it.sub || "");
      var body = (it.body || []).join(" ");
      var reg = newsRegion(it), per = newsPerson(it);
      var base = { id: "nw:" + it.id, y: y, m: m, title: title, sub: sub, text: title + " " + sub + " " + body, region: reg, person: per, ref: { type: "news", id: it.id } };
      nacAdd(out, seen, "annualnews", base);
      var tt = title + " " + sub;
      if (it.col === "renshi" || personnelRe.test(title)) {
        nacAdd(out, seen, "personnel", { id: "pn:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (/^wx:/.test(ek) || /^live:/.test(ek) || accRe.test(tt)) {
        nacAdd(out, seen, "accident", { id: "ac:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (it.cat === "society" || /^op:/.test(ek) || /群众|信访|民生|就业|教育|医疗|学校|医院|养老|房价|工资|社区|物价|消费/.test(title)) {
        nacAdd(out, seen, "society", { id: "so:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (it.cat === "intl" || /^dip:/.test(ek) || /^intl:/.test(ek) || diplRe.test(title)) {
        nacAdd(out, seen, "diplomacy", { id: "dp:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (/^stat:/.test(ek) || /^econ:/.test(ek) || econRe.test(tt)) {
        nacAdd(out, seen, "econ", { id: "ec:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (entRe.test(tt) && (it.cat === "finance" || /破产|重组|收购|兼并|上市|裁员|扩产|投产/.test(title))) {
        nacAdd(out, seen, "enterprise", { id: "en:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (prjRe.test(tt)) {
        nacAdd(out, seen, "project", { id: "pj:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
      if (/^pol:/.test(ek) || (it.cat === "politics" && polRe.test(title))) {
        nacAdd(out, seen, "policy", { id: "po:" + it.id, y: y, m: m, title: title, sub: sub, text: base.text, region: reg, person: per, ref: { type: "news", id: it.id } });
      }
    }

    /* 3. 领导人讲话（HX.speech 文献库） */
    try {
      if (HX.speech && HX.speech.ensure) {
        var SP = HX.speech.ensure(G);
        (SP.docOrder || []).forEach(function (id) {
          var d = SP.docs && SP.docs[id]; if (!d || !d.title) return;
          var dt = d.date || {};
          var ay = fin(dt.ay, absOfAny(dt.y, G));
          var per = (d.speaker && d.speaker.name) || "";
          nacAdd(out, seen, "speech", {
            id: "sp:" + id, y: ay, m: fin(dt.m, 0), title: d.title,
            sub: (d.speechType === "newyear" ? "新年贺词/致辞" : "公开讲话/文章") + (d.place ? " · " + d.place : ""),
            text: d.title + " " + (d.paras || []).join(" "), region: d.place || "", person: per,
            ref: { type: "speech", id: id }
          });
        });
      }
    } catch (e3) { }

    /* 4. 政府工作报告（四级年度报告） */
    try {
      if (HX.gov && HX.gov.ensure) {
        var GV = HX.gov.ensure(G);
        var reps = (GV.natRep || []).concat(GV.reports || []);
        reps.forEach(function (r) {
          if (!r || !r.title) return;
          var gtxt = (r.g || []).slice(0, 3).map(function (g) { return g && g.text ? g.text : ""; }).join("；");
          nacAdd(out, seen, "report", {
            id: "rp:" + (r.id || r.title), y: absOfAny(r.ay, G), m: 0, title: r.title,
            sub: (r.level === "nation" ? "全国" : (r.region || "")) + " · 年度目标 " + ((r.g || []).length) + " 项",
            text: r.title + " " + (r.region || "") + " " + gtxt, region: r.prov || r.region || "", person: "",
            ref: { type: "report", id: r.id || "" }
          });
        });
      }
    } catch (e4) { }

    /* 5. 人物生平（世界档案永久人物 + 在册与退休/已故人物） */
    var peopleSeen = {};
    function addPerson(rec, isArc) {
      if (!rec || !rec.name) return;
      var pid = rec.id || ("p" + rec.name);
      if (peopleSeen[pid]) return; peopleSeen[pid] = 1;
      var st = rec.status || (rec.alive === false ? "dead" : "active");
      if (rec.alive === false && st !== "dead") st = "dead";
      var stTxt = PERSON_STATUS[st] || "在册人物";
      var posts = rec.posts || [];
      var lastPost = posts.length ? posts[posts.length - 1] : null;
      var y = 0, m = 0;
      if (rec.death && rec.death.y) { y = absOfAny(rec.death.y, G); m = fin(rec.death.m, 0); }
      else if (rec.retire && rec.retire.y) { y = absOfAny(rec.retire.y, G); m = fin(rec.retire.m, 0); }
      else if (lastPost && lastPost.y) { y = absOfAny(lastPost.y, G); }
      else if (rec.born) { y = fin(rec.born, 0); }
      var titleTxt = rec.title || (lastPost && lastPost.title) || "";
      var org = rec.org || (rec.place || "") || (lastPost && lastPost.org) || "";
      var aka = (rec.aka && rec.aka.length) ? ("曾用名 " + rec.aka.join("、") + "；") : "";
      var postTxt = posts.slice(-6).map(function (q) { return (q && q.title ? q.title : ""); }).filter(Boolean).join("、");
      var evTxt = (rec.events || []).slice(-8).map(function (e) { return (e && (e.title || e.detail) ? String(e.title || e.detail) : ""); }).filter(Boolean).join("；");
      var jdTxt = (rec.judicial || []).slice(-3).map(function (j) { return j && j.label ? String(j.label) : ""; }).filter(Boolean).join("；");
      var deathTxt = rec.death && rec.death.cause ? ("逝世：" + rec.death.cause + (rec.death.age ? "，享年 " + rec.death.age + " 岁" : "")) : "";
      var retireTxt = rec.retire && rec.retire.note ? ("退休：" + rec.retire.note) : "";
      var sub = [aka, org, rec.bio ? String(rec.bio).slice(0, 60) : "", deathTxt, retireTxt].filter(Boolean).join(" · ");
      var text = [rec.name, titleTxt, org, rec.bio || "", postTxt, evTxt, jdTxt, deathTxt, retireTxt].filter(Boolean).join(" ");
      nacAdd(out, seen, "person", {
        id: "pe:" + pid, y: y, m: m, title: rec.name + (titleTxt ? " · " + String(titleTxt).slice(0, 22) : "") + "（" + stTxt + "）",
        sub: sub || stTxt, text: text, region: rec.region || rec.place || rec.home || org, person: rec.name,
        extra: stTxt + " " + postTxt, ref: { type: "npc", id: pid }
      });
    }
    try {
      if (HX.worldArc && HX.worldArc.ensure) {
        var A = HX.worldArc.ensure(G);
        var ppl = (A && A.people) || {};
        Object.keys(ppl).forEach(function (k) { var r = ppl[k]; if (r) { if (!r.id) r.id = k; addPerson(r, true); } });
      }
    } catch (e5) { }
    try {
      ((G.world && G.world.npcs) || []).forEach(function (n) { addPerson(n, false); });
    } catch (e6) { }
    try {
      if (HX.worldArc && HX.worldArc.ensure) {
        var cold = (G.world && G.world.coldArchive) || null;
        if (cold) Object.keys(cold).forEach(function (k) { if (cold[k]) addPerson(cold[k], false); });
      }
    } catch (e7) { }

    /* 6. 经济：破产连锁八环、企业生命周期、统计发布 */
    try {
      if (HX.econ && HX.econ.ensure) {
        var E = HX.econ.ensure(G);
        (E.chains || []).forEach(function (ch) {
          if (!ch) return;
          nacAdd(out, seen, "enterprise", {
            id: "ch:" + (ch.id || ch.entName), y: absOfAny(ch.y, G), m: fin(ch.m, 0),
            title: (ch.entName || "企业") + "破产清算：" + fin(ch.jobs, 0) + " 名职工面临失业",
            sub: (ch.prov || "") + " · 债务 " + fin(ch.debt, 0) + " 万元 · 再就业 " + fin(ch.reemploy, 0) + " 人",
            text: (ch.entName || "") + " " + (ch.prov || "") + " " + (ch.steps || []).map(function (s) { return s && (s.title || s.text) ? String(s.title || s.text) : ""; }).join("；"),
            region: ch.prov || "", person: ch.acc && ch.acc.who ? ch.acc.who : "",
            extra: (ch.steps || []).map(function (s) { return s && s.text ? s.text : ""; }).join(" ")
          });
          (ch.steps || []).forEach(function (s, si) {
            if (!s) return;
            nacAdd(out, seen, "enterprise", {
              id: "chs:" + (ch.id || ch.entName) + ":" + si, y: absOfAny(s.y, G), m: fin(s.m, 0),
              title: String(s.title || s.text || ""), sub: (ch.prov || "") + " · " + (ch.entName || ""),
              text: (s.title || "") + " " + (s.text || ""), region: ch.prov || "", person: ch.entName || ""
            });
          });
        });
        (E.lifeLog || []).forEach(function (x, xi) {
          if (!x) return;
          nacAdd(out, seen, "enterprise", {
            id: "el:" + xi + ":" + (x.e || "") + ":" + (x.y || "") + ":" + (x.k || ""), y: absOfAny(x.y, G), m: fin(x.m, 0),
            title: String(x.e || "企业") + "：" + String(x.k || "动态"), sub: String(x.x || ""), text: String(x.x || ""), region: x.p || "", person: x.e || ""
          });
        });
        (E.releases || []).forEach(function (r) {
          if (!r) return;
          var kn = { mon: "月度经济运行", q: "季度经济数据", year: "年度统计公报", local: "地方统计报告", ind: "行业专题报告" }[r.kind] || "经济统计发布";
          nacAdd(out, seen, "econ", {
            id: "er:" + (r.id || (r.kind + ":" + (r.ym || r.ay || ""))), y: absOfAny(r.ay || r.y, G), m: fin(r.m, 0),
            title: kn + "：" + String(r.title || r.sub || "数据发布").slice(0, 40), sub: String(r.sub || ""),
            text: kn + " " + String(r.title || "") + " " + String(r.sub || "") + " " + String(r.body || ""), region: r.prov || "", person: ""
          });
        });
        (E.yearAgg || []).forEach(function (ag) {
          if (!ag) return;
          nacAdd(out, seen, "econ", {
            id: "ea:" + (ag.y || "") + ":" + (ag.gdp || ""), y: absOfAny(ag.y || ag.ay, G), m: 12,
            title: "年度经济账本：地区生产总值 " + fin(ag.gdp, 0) + " 亿元，同比增长 " + fin(ag.gdpYoY, 0) + "%",
            sub: "企业营收同比 " + fin(ag.entOutYoY, 0) + "% · 取自内部年度账本",
            text: "地区生产总值 " + fin(ag.gdp, 0) + " 亿元 企业营收 " + fin(ag.entOut, 0) + " 亿元", region: "", person: ""
          });
        });
      }
    } catch (e8) { }

    /* 7. 重大事故及调查（天气灾害与问责评估 + 直播灾害） */
    try {
      if (HX.weather && HX.weather.ensure) {
        var W = HX.weather.ensure(G);
        var wxList = (W.inc || []).concat(W.arc || []);
        wxList.forEach(function (inc) {
          if (!inc) return;
          var K = (HX.weather.KIND && HX.weather.KIND[inc.k]) || null;
          var kn = K ? K.n : "气象灾害";
          var lvn = (HX.weather.LV_N && HX.weather.LV_N[inc.lv]) || "";
          var acc = inc.acc || null, ev = inc.ev || null;
          var sub = (inc.p || "") + " · " + kn + " · " + (inc.resp ? ((HX.weather.RESP_N && HX.weather.RESP_N[inc.resp]) || "已响应") : "响应待定")
            + (ev ? " · 死亡 " + fin(ev.dead, 0) + " 人 · 转移 " + fin(ev.moved, 0) + " 万人" : "");
          var txt = [inc.p, kn, lvn, "死亡 " + fin(inc.dead, 0) + " 受伤 " + fin(inc.inj, 0) + " 转移 " + fin(inc.tr || inc.mv, 0) + " 万人",
            acc ? ("责任调查：" + (acc.who ? acc.who + "（" + (acc.post || "") + "）" : "") + acc.result + " " + (acc.text || "")) : "",
            ev && ev.lessons && ev.lessons.length ? ("主要短板：" + ev.lessons.join("、")) : "",
            ev && ev.rect && ev.rect.length ? ("整改要求：" + ev.rect.join("、")) : ""].filter(Boolean).join(" ");
          nacAdd(out, seen, "accident", {
            id: "wx:" + (inc.id || ((inc.p || "") + inc.y + inc.m)), y: absOfAny(inc.y, G), m: fin(inc.m, 0),
            title: (inc.p || "") + "发生" + kn + (lvn ? "（" + lvn + "）" : ""), sub: sub, text: txt, region: inc.p || "", person: acc && acc.who ? acc.who : "",
            extra: acc ? acc.result : ""
          });
        });
      }
    } catch (e9) { }
    try {
      ((G.live && G.live.ev) || []).forEach(function (lv) {
        if (!lv || lv.kind !== "disaster") return;
        var sy = Math.floor(fin(lv.startAbs, 0) / 12), sm = (fin(lv.startAbs, 0) % 12) + 1;
        nacAdd(out, seen, "accident", {
          id: "lv:" + lv.id, y: (sy >= 1900 ? sy : absYOf(sy || G.year)), m: sm, title: lv.title || "突发灾害",
          sub: (lv.place || "") + " · " + (lv.kindName || "突发灾害"),
          text: (lv.title || "") + " " + (lv.result && lv.result.text ? lv.result.text : ""), region: lv.place || "", person: "",
          ref: { type: "live", id: lv.id }
        });
      });
    } catch (e10) { }
    try {
      if (HX.opinion && HX.opinion.ensure) {
        var O = HX.opinion.ensure(G);
        (O.items || []).forEach(function (op) {
          if (!op) return;
          var d = ymToAbs(op.ym0, G);
          nacAdd(out, seen, "society", {
            id: "op:" + op.id, y: d.y, m: d.m, title: op.title || "群众关切事项",
            sub: (op.prov || "") + " · " + ((HX.opinion.SRC_N && HX.opinion.SRC_N[op.src] && HX.opinion.SRC_N[op.src].n) || "社会舆情") + " · " + (op.status === "closed" ? "已办结" : "办理中"),
            text: (op.title || "") + " " + (op.sub || ""), region: op.prov || "", person: "", extra: (op.stages || []).map(function (s) { return s && s.txt ? s.txt : ""; }).join(" ")
          });
          if (op.src === "accident") {
            nacAdd(out, seen, "accident", {
              id: "opa:" + op.id, y: d.y, m: d.m, title: op.title || "公共安全事故", sub: (op.prov || "") + " · 舆情督办",
              text: (op.title || "") + " " + (op.sub || ""), region: op.prov || "", person: ""
            });
          }
        });
      }
    } catch (e11) { }

    /* 8. 外交事件（国际动态流水 + 国际大事记） */
    try {
      if (HX.diplomacy && HX.diplomacy.ensure) {
        var D = HX.diplomacy.ensure(G);
        (D.feed || []).forEach(function (ev) {
          if (!ev) return;
          var cn = (HX.diplomacy.CAT_N && HX.diplomacy.CAT_N[ev.k]) || "国际动态";
          nacAdd(out, seen, "diplomacy", {
            id: "df:" + ev.id, y: absOfAny(ev.y, G), m: fin(ev.m, 0), title: ev.title || (cn + "动态"),
            sub: cn + " · " + String(ev.txt || ev.sub || "").slice(0, 70), text: (ev.title || "") + " " + (ev.txt || ev.sub || ""),
            region: ev.country || "", person: ev.lead || "", extra: cn
          });
        });
        (D.log || []).forEach(function (lg, li) {
          if (!lg || !lg.t) return;
          nacAdd(out, seen, "diplomacy", {
            id: "dl:" + li + ":" + String(lg.t).slice(0, 10), y: absOfAny(lg.y, G), m: fin(lg.m, 0), title: String(lg.t), sub: "国际动态记录", text: String(lg.t), region: "", person: ""
          });
        });
      }
    } catch (e12) { }
    try {
      (G.intl && G.intl.log || []).forEach(function (e, ei) {
        if (!e || !e.title) return;
        nacAdd(out, seen, "diplomacy", {
          id: "il:" + (e.id || ei) + ":" + String(e.title).slice(0, 10), y: absOfAny(e.year || e.y, G), m: fin(e.month || e.m, 0),
          title: String(e.title), sub: "国际大事记" + (e.cat ? " · " + String(e.cat) : ""), text: String(e.title) + " " + String(e.detail || e.text || ""), region: "", person: ""
        });
      });
    } catch (e13) { }

    /* 9. 重大工程（竣工工程、文化体育工程竣工、直播工程） */
    try {
      (G.projects || []).forEach(function (p, pi) {
        if (!p) return;
        nacAdd(out, seen, "project", {
          id: "gp:" + (p.id || pi) + ":" + (p.name || ""), y: absOfAny(p.doneYear || p.startYear || p.year, G), m: fin(p.doneMonth || p.m, 0),
          title: String(p.name || "重点工程") + (p.done ? "（竣工）" : ""), sub: (p.place || p.prov || "") + (p.invest ? " · 投资 " + p.invest : ""),
          text: String(p.name || "") + " " + String(p.desc || p.note || ""), region: p.prov || p.place || "", person: ""
        });
      });
    } catch (e14) { }
    try {
      if (HX.culture && HX.culture.ensure) {
        var C = HX.culture.ensure(G);
        (C.works && C.works.projects || []).forEach(function (pj) {
          if (!pj) return;
          nacAdd(out, seen, "project", {
            id: "cp:" + (pj.id || pj.n), y: absOfAny(pj.y, G), m: fin(pj.m, 0), title: String(pj.n || "重大工程") + "竣工",
            sub: (pj.prov || "") + " · 总投资约 " + fin(pj.inv, 0) + " 亿元", text: String(pj.n || "") + " 竣工 投资 " + fin(pj.inv, 0) + " 亿元", region: pj.prov || "", person: ""
          });
        });
      }
    } catch (e15) { }
    try {
      ((G.live && G.live.ev) || []).forEach(function (lv) {
        if (!lv || (lv.kind !== "project" && lv.kind !== "completion")) return;
        var sy = Math.floor(fin(lv.startAbs, 0) / 12), sm = (fin(lv.startAbs, 0) % 12) + 1;
        nacAdd(out, seen, "project", {
          id: "lp:" + lv.id, y: (sy >= 1900 ? sy : absYOf(sy || G.year)), m: sm, title: lv.title || "重大工程",
          sub: (lv.place || "") + " · " + (lv.kindName || "工程节点"), text: (lv.title || "") + " " + (lv.result && lv.result.text ? lv.result.text : ""),
          region: lv.place || "", person: "", ref: { type: "live", id: lv.id }
        });
      });
    } catch (e16) { }

    /* 10. 历史政策（G.policy 政策记录 + 大事记） */
    try {
      var P = G.policy;
      if (P && P.policies) {
        Object.keys(P.policies).forEach(function (pid) {
          var po = P.policies[pid]; if (!po || !po.name) return;
          var recs = po.records || [];
          if (!recs.length) {
            nacAdd(out, seen, "policy", {
              id: "pl:" + pid, y: absOfAny(po.startYear || po.year, G), m: 0, title: po.name,
              sub: "政策 · " + String(po.stage || ""), text: po.name + " " + String(po.reviewTxt || po.goal || ""), region: "", person: ""
            });
          }
          recs.forEach(function (r, ri) {
            if (!r || !r.text) return;
            nacAdd(out, seen, "policy", {
              id: "pl:" + pid + ":" + ri + ":" + (r.y || ""), y: absOfAny(r.y, G), m: 0,
              title: po.name + " · " + String(r.phase || "进展"), sub: String(r.text).slice(0, 90), text: po.name + " " + String(r.text), region: "", person: ""
            });
          });
        });
      }
    } catch (e17) { }

    /* 排序：按年份、月份倒序 */
    out.sort(function (a, b) {
      if (b.y !== a.y) return b.y - a.y;
      if (b.m !== a.m) return b.m - a.m;
      return 0;
    });
    nacCache = { key: key, list: out };
    return out;
  }

  function overview(G, force) {
    var list = collect(G, force);
    var counts = {}; CAT_ORDER.forEach(function (c) { counts[c] = 0; });
    var ymin = 0, ymax = 0;
    list.forEach(function (it) {
      if (counts[it.cat] !== undefined) counts[it.cat]++;
      if (it.y > 1900) { if (!ymin || it.y < ymin) ymin = it.y; if (it.y > ymax) ymax = it.y; }
    });
    return { total: list.length, counts: counts, ymin: ymin, ymax: ymax, cats: CAT_ORDER.slice() };
  }

  function search(G, q, force) {
    G = G || G_(); q = q || {};
    var list = collect(G, force);
    var cat = q.cat || "all";
    var kw = String(q.kw || "").trim().toLowerCase();
    var reg = String(q.region || "").trim();
    var per = String(q.person || "").trim();
    var fromY = parseInt(q.fromY, 10), toY = parseInt(q.toY, 10);
    if (!isFinite(fromY)) fromY = 0; if (!isFinite(toY)) toY = 0;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (cat !== "all" && it.cat !== cat) continue;
      if (fromY && it.y && it.y < fromY) continue;
      if (toY && it.y && it.y > toY) continue;
      if (fromY && !it.y) continue;
      if (toY && !it.y) continue;
      if (reg && String(it.region || "").indexOf(reg) < 0 && String(it.title || "").indexOf(reg) < 0 && String(it.text || "").indexOf(reg) < 0) continue;
      if (per && String(it.person || "").indexOf(per) < 0 && String(it.title || "").indexOf(per) < 0 && String(it.text || "").indexOf(per) < 0) continue;
      if (kw && it.s.indexOf(kw) < 0) continue;
      out.push(it);
    }
    return { total: out.length, items: out.slice(0, 200), cat: cat };
  }

  /* 新一代干部从档案馆了解前辈（已退休/已故永久档案） */
  function npcBrief(G, npc) {
    try {
      G = G || G_(); if (!G || !npc) return "";
      if (npc.arcBrief) return npc.arcBrief;
      if (!(HX.worldArc && HX.worldArc.ensure)) return "";
      var A = HX.worldArc.ensure(G); var ppl = (A && A.people) || {};
      var place = String(npc.place || npc.jur || npc.home || "");
      var short = place.replace(/(省|市|自治区)$/, "");
      var cands = [];
      Object.keys(ppl).forEach(function (id) {
        var r = ppl[id]; if (!r || !r.name || id === npc.id) return;
        var dead = r.alive === false || r.status === "dead" || !!r.death;
        var retired = r.status === "retire" || r.status === "retired" || !!r.retire;
        if (!dead && !retired) return;
        var reg = String(r.region || r.home || r.org || "");
        var same = (short && short.length >= 2 && reg.indexOf(short) >= 0) || (place && reg && reg.indexOf(place) >= 0);
        var title = r.title || (r.posts && r.posts.length ? r.posts[r.posts.length - 1].title : "");
        if (!title) return;
        cands.push({
          id: id, name: r.name, title: String(title), status: dead ? "已故" : "已退休", dead: dead, same: same,
          y: (r.death && r.death.y) || (r.retire && r.retire.y) || (r.posts && r.posts.length ? r.posts[r.posts.length - 1].y : 0) || 0,
          region: reg
        });
      });
      if (!cands.length) return "";
      cands.sort(function (a, b) {
        if (a.same !== b.same) return a.same ? -1 : 1;
        if (a.dead !== b.dead) return a.dead ? -1 : 1;
        if (b.y !== a.y) return b.y - a.y;
        return a.name < b.name ? -1 : 1;
      });
      var top = cands.slice(0, 2);
      var txt = top.map(function (c) { return c.name + "（曾任" + c.title.slice(0, 14) + "，" + c.status + "）"; }).join("、");
      return "据国家历史档案馆：" + (place ? place + "前辈" : "前辈") + txt;
    } catch (e) { return ""; }
  }
  function npcLearn(G, npcId) {
    G = G || G_(); if (!G || !npcId) return null;
    var npc = null;
    try { ((G.world && G.world.npcs) || []).forEach(function (n) { if (n && n.id === npcId) npc = n; }); } catch (e) { }
    if (!npc) { try { if (HX.worldArc && HX.worldArc.ensure) { var A = HX.worldArc.ensure(G); npc = (A.people || {})[npcId] || null; } } catch (e2) { } }
    if (!npc) return null;
    var brief = npcBrief(G, npc);
    return { id: npcId, name: npc.name || "", place: npc.place || npc.region || "", brief: brief };
  }

  /* ============================================================
     界面：国家历史档案馆
     ============================================================ */
  function openArc(cat) {
    var G = G_(); if (!G) return;
    if (cat) nacUi.cat = cat;
    G.screen = "natarc";
    try { if (root.closeScreen && G.flow) G.flow = null; } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e2) { }
    try { if (typeof root.render === "function") root.render(); } catch (e3) { }
  }
  function setArcCat(c) { nacUi.cat = c || "all"; nacUi.sel = ""; try { if (typeof root.render === "function") root.render(); } catch (e) { } }
  function applyArcSearch() {
    try {
      var g = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
      nacUi.kw = g("na-kw"); nacUi.fromY = g("na-from"); nacUi.toY = g("na-to"); nacUi.region = g("na-reg"); nacUi.person = g("na-per");
    } catch (e) { }
    nacUi.sel = "";
    try { if (typeof root.render === "function") root.render(); } catch (e2) { }
  }
  function clearArcSearch() {
    nacUi.kw = ""; nacUi.fromY = ""; nacUi.toY = ""; nacUi.region = ""; nacUi.person = ""; nacUi.sel = "";
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }
  function selArc(id) {
    nacUi.sel = (nacUi.sel === id) ? "" : id;
    try { if (typeof root.render === "function") root.render(); } catch (e) { }
  }
  function arcCanBack() { return false; }
  function arcBack() { try { if (root.openScreen) root.openScreen(null); } catch (e) { } }
  function arcOnPop() { }

  function arcDetailHtml(it) {
    if (!it) return "";
    var ref = it.ref || {};
    var link = "";
    if (ref.type === "news" && ref.id) link = '<button class="hb-btn" onclick="HX.news.openArticle(\'' + esc(ref.id) + '\')">阅读报道原文</button>';
    else if (ref.type === "npc" && ref.id) link = '<button class="hb-btn" onclick="HX.worldArc.openNpc(\'' + esc(ref.id) + '\')">查看人物永久档案</button>';
    else if (ref.type === "speech" && ref.id) link = '<button class="hb-btn" onclick="HX.speech.openDoc(\'' + esc(ref.id) + '\')">阅读讲话全文</button>';
    else if (ref.type === "live" && ref.id) link = '<button class="hb-btn" onclick="openScreen(\'live\')">前往现场直播</button>';
    else if (ref.type === "report") link = '<button class="hb-btn" onclick="HX.gov.open()">前往政府运转</button>';
    return '<div class="hb-detail"><div class="hb-dtitle">' + esc(it.title) + '</div>'
      + '<div class="hb-meta">' + esc(it.catName) + (it.y ? ' · ' + it.y + ' 年' : '') + (it.m ? ' ' + it.m + ' 月' : '') + (it.region ? ' · ' + esc(it.region) : '') + (it.person ? ' · ' + esc(it.person) : '') + '</div>'
      + (it.sub ? '<div class="hb-dsub">' + esc(it.sub) + '</div>' : '')
      + (it.text ? '<div class="hb-dtext">' + esc(it.text) + '</div>' : '')
      + (link ? '<div class="hb-acts">' + link + '</div>' : '') + '</div>';
  }

  function arcScreenHtml() {
    var G = G_(); if (!G) return "";
    hubCss();
    var ov = overview(G);
    var q = { cat: nacUi.cat, kw: nacUi.kw, fromY: nacUi.fromY, toY: nacUi.toY, region: nacUi.region, person: nacUi.person };
    var res = search(G, q);
    var h = '<div class="hb-wrap">';
    h += '<div class="hb-head"><div><div class="hb-title">国家历史档案馆</div><div class="hb-meta">收录 ' + ov.total + ' 条档案 · 覆盖 ' + (ov.ymin || curAbs()) + '—' + (ov.ymax || curAbs()) + ' 年 · 十三类国家记忆与永久人物档案</div></div>'
      + '<button class="hb-btn ghost" onclick="HX.natArc.back()">返回</button></div>';
    /* 类别 */
    h += '<div class="hb-tabs">';
    h += '<button class="hb-chip' + (nacUi.cat === "all" ? " on" : "") + '" onclick="HX.natArc.setCat(\'all\')">全部 <i>' + ov.total + '</i></button>';
    CAT_ORDER.forEach(function (c) {
      h += '<button class="hb-chip' + (nacUi.cat === c ? " on" : "") + '" onclick="HX.natArc.setCat(\'' + c + '\')">' + esc(CAT_N[c]) + ' <i>' + (ov.counts[c] || 0) + '</i></button>';
    });
    h += '</div>';
    /* 检索 */
    h += '<div class="hb-form">'
      + '<input id="na-kw" class="hb-input hb-kw" placeholder="关键词：人物、地点、事件或政策" value="' + esc(nacUi.kw) + '">'
      + '<input id="na-from" class="hb-input hb-num" placeholder="起始年" inputmode="numeric" value="' + esc(nacUi.fromY) + '">'
      + '<input id="na-to" class="hb-input hb-num" placeholder="截止年" inputmode="numeric" value="' + esc(nacUi.toY) + '">'
      + '<input id="na-reg" class="hb-input" placeholder="地区" value="' + esc(nacUi.region) + '">'
      + '<input id="na-per" class="hb-input" placeholder="人物" value="' + esc(nacUi.person) + '">'
      + '<button class="hb-btn" onclick="HX.natArc.applySearch()">检索</button>'
      + '<button class="hb-btn ghost" onclick="HX.natArc.clearSearch()">清空条件</button>'
      + '</div>';
    h += '<div class="hb-meta hb-resline">共找到 ' + res.total + ' 条' + (res.total > 200 ? '，显示最近 200 条' : '') + '；点条目展开详情，可跳转原文、人物档案与讲话全文</div>';
    if (!res.items.length) {
      h += '<div class="hb-empty">没有符合条件的档案。可放宽年份区间、更换类别或清空关键词后再试。</div>';
    } else {
      h += '<div class="hb-list">';
      res.items.forEach(function (it) {
        h += '<div class="hb-row' + (nacUi.sel === it.id ? " open" : "") + '" onclick="HX.natArc.sel(\'' + esc(it.id).replace(/'/g, "") + '\')">'
          + '<div class="hb-rtop"><span class="hb-tag">' + esc(it.catName) + '</span><span class="hb-date">' + (it.y ? it.y + ' 年' : '年代不详') + (it.m ? ' ' + it.m + ' 月' : '') + '</span></div>'
          + '<div class="hb-rt">' + esc(it.title) + '</div>'
          + '<div class="hb-rs">' + esc(it.sub || "") + '</div>'
          + (nacUi.sel === it.id ? arcDetailHtml(it) : '')
          + '</div>';
      });
      h += '</div>';
    }
    /* 新一代干部的历史认知 */
    var learnRows = [];
    try {
      var npcs = (G.world && G.world.npcs) || [];
      for (var i = 0; i < npcs.length && learnRows.length < 6; i++) {
        var n = npcs[i]; if (!n || !n.name || n.alive === false) continue;
        if ((i % 7) !== 0 && !n.arcBrief) continue;
        var b = npcBrief(G, n);
        if (b) learnRows.push({ name: n.name, place: n.place || n.jur || "", brief: b });
      }
    } catch (eL) { }
    if (learnRows.length) {
      h += '<div class="hb-sec"><div class="hb-stitle">新一代干部的历史认知</div><div class="hb-meta">新物化的干部会先查阅本地区前辈的永久档案，再走上岗位</div>';
      learnRows.forEach(function (r) {
        h += '<div class="hb-lrow"><b>' + esc(r.name) + '</b><span>' + esc(r.brief) + '</span></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  /* ============================================================
     HX.wcenter —— 世界动态中心
     ============================================================ */
  var wcUi = { sec: "all" };
  function openWc(sec) {
    var G = G_(); if (!G) return;
    if (sec) wcUi.sec = sec;
    G.screen = "wcenter";
    try { if (root.closeScreen && G.flow) G.flow = null; } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e2) { }
    try { if (typeof root.render === "function") root.render(); } catch (e3) { }
  }
  function setWcSec(s) { wcUi.sec = s || "all"; try { if (typeof root.render === "function") root.render(); } catch (e) { } }
  function wcCanBack() { return false; }
  function wcBack() { try { if (root.openScreen) root.openScreen(null); } catch (e) { } }
  function wcOnPop() { }

  function wcSections(G) {
    G = G || G_(); if (!G) return [];
    var secs = [];
    var pool = newsPool(G);
    var nowAbs = curAbs();
    var prov = provOf(G);
    /* 1 国家动态 */
    var s1 = [];
    try {
      var cnt = 0;
      for (var i = 0; i < pool.length && cnt < 5; i++) {
        var it = pool[i]; if (!it || fin(it.importance, 1) < 3) continue;
        if (it.cat !== "nation" && it.cat !== "politics" && it.cat !== "breaking") continue;
        s1.push({ t: it.title, meta: newsYear(it, G) + " 年 " + fin(it.month, 0) + " 月 · " + (it.cat === "breaking" ? "突发" : "国家要闻"), go: "HX.news.openArticle('" + String(it.id).replace(/'/g, "") + "')" });
        cnt++;
      }
    } catch (e1) { }
    try {
      if (HX.gov && HX.gov.ensure) {
        var GV = HX.gov.ensure(G), nr = (GV.natRep || [])[GV.natRep.length - 1];
        if (nr && nr.title) s1.push({ t: nr.title, meta: "年度政府工作报告 · 已发布", go: "HX.gov.open()" });
        var npend = (GV.pending || []).filter(function (p) { return p && p.status === "待上会" && p.level === "nation"; });
        if (npend.length) s1.push({ t: "政务院待上会议题：" + npend[npend.length - 1].text, meta: "待上会 " + npend.length + " 项", go: "HX.gov.open()" });
      }
    } catch (e2) { }
    secs.push({ k: "nation", name: "国家动态", items: s1 });

    /* 2 所在地区动态 */
    var s2 = [];
    if (prov) {
      try {
        var c2 = 0;
        for (var j = 0; j < pool.length && c2 < 5; j++) {
          var n2 = pool[j]; if (!n2 || fin(n2.importance, 1) < 2) continue;
          var reg2 = newsRegion(n2) + " " + String(n2.title || "") + " " + String(n2.sub || "");
          if (!provInText(reg2, prov)) continue;
          s2.push({ t: n2.title, meta: newsYear(n2, G) + " 年 " + fin(n2.month, 0) + " 月 · " + prov, go: "HX.news.openArticle('" + String(n2.id).replace(/'/g, "") + "')" });
          c2++;
        }
      } catch (e3) { }
      try {
        if (HX.weather && HX.weather.ensure) {
          var W = HX.weather.ensure(G);
          (W.inc || []).forEach(function (inc) {
            if (!inc || inc.p !== prov) return;
            var K = (HX.weather.KIND && HX.weather.KIND[inc.k]) || null;
            s2.push({ t: prov + "正在应对" + (K ? K.n : "气象灾害") + "（第 " + (fin(inc.ph, 0) + 1) + " 环节）", meta: "灾害应急 · 第 " + fin(inc.lv, 0) + " 级响应等级", go: "HX.weather.open()" });
          });
        }
      } catch (e4) { }
      try {
        if (HX.opinion && HX.opinion.ensure) {
          var O = HX.opinion.ensure(G);
          (O.items || []).forEach(function (op) {
            if (op && op.prov === prov && op.status === "active" && s2.length < 7) s2.push({ t: op.title, meta: "群众反映 · 办理中", go: "HX.opinion.open()" });
          });
        }
      } catch (e5) { }
      try {
        if (HX.society && HX.society.calOf) {
          var cal = HX.society.calOf(G, G.year, G.month) || {};
          var arr = cal.items || cal.list || (Array.isArray(cal) ? cal : []);
          if (arr && arr.length) s2.push({ t: prov + "本月社会节令：" + arr.map(function (x) { return x && (x.n || x.name) ? (x.n || x.name) : ""; }).filter(Boolean).join("、"), meta: "社会民生 · 本月", go: "HX.society.open()" });
        }
      } catch (e6) { }
    } else {
      s2.push({ t: "尚未确定当前任职地区", meta: "提示", go: "" });
    }
    secs.push({ k: "local", name: "所在地区动态", items: s2, sub: prov });

    /* 3 重要人物动态 */
    var s3 = [];
    try {
      if (HX.worldArc && HX.worldArc.ensure) {
        var A = HX.worldArc.ensure(G);
        var ppl = (A && A.people) || {};
        var evs = [];
        Object.keys(ppl).forEach(function (id) {
          var r = ppl[id]; if (!r || !r.name) return;
          (r.events || []).forEach(function (e) {
            if (!e || !e.title) return;
            var ey = absOfAny(e.y, G);
            if (ey >= nowAbs - 2) evs.push({ y: ey, m: fin(e.m, 0), name: r.name, t: e.title, id: id, cat: r.cat });
          });
        });
        evs.sort(function (a, b) { return b.y - a.y || b.m - a.m; });
        evs.slice(0, 6).forEach(function (x) {
          s3.push({ t: x.name + "：" + x.t, meta: x.y + " 年 " + x.m + " 月 · 人物动态", go: "HX.worldArc.openNpc('" + String(x.id).replace(/'/g, "") + "')" });
        });
      }
    } catch (e7) { }
    try {
      var c3 = 0;
      for (var k3 = 0; k3 < pool.length && c3 < 4; k3++) {
        var n3 = pool[k3]; if (!n3 || (n3.col !== "renshi" && !/任免|履新|卸任|接任|调任|任命|免职|当选/.test(String(n3.title || "")))) continue;
        s3.push({ t: n3.title, meta: newsYear(n3, G) + " 年 " + fin(n3.month, 0) + " 月 · 人事任免", go: "HX.news.openArticle('" + String(n3.id).replace(/'/g, "") + "')" });
        c3++;
      }
    } catch (e8) { }
    secs.push({ k: "people", name: "重要人物动态", items: s3 });

    /* 4 企业动态 */
    var s4 = [];
    try {
      if (HX.econ && HX.econ.ensure) {
        var E = HX.econ.ensure(G);
        (E.chains || []).slice(-3).reverse().forEach(function (ch) {
          if (!ch) return;
          var last = (ch.steps && ch.steps.length) ? ch.steps[ch.steps.length - 1] : null;
          s4.push({ t: (ch.entName || "企业") + (ch.status === "done" ? "破产连锁追踪完成" : "破产连锁处置中"), meta: (ch.prov || "") + " · " + (last && last.title ? String(last.title).slice(0, 30) : "涉及职工 " + fin(ch.jobs, 0) + " 人"), go: "HX.econ.open()" });
        });
        (E.lifeLog || []).slice(-4).reverse().forEach(function (x) {
          if (x) s4.push({ t: (x.e || "企业") + "：" + (x.k || "动态"), meta: (x.p || "") + " · " + String(x.x || "").slice(0, 40), go: "HX.econ.open()" });
        });
      }
    } catch (e9) { }
    try {
      var c4 = 0;
      for (var k4 = 0; k4 < pool.length && c4 < 3; k4++) {
        var n4 = pool[k4]; if (!n4 || n4.cat !== "finance") continue;
        s4.push({ t: n4.title, meta: newsYear(n4, G) + " 年 " + fin(n4.month, 0) + " 月 · 财经企业", go: "HX.news.openArticle('" + String(n4.id).replace(/'/g, "") + "')" });
        c4++;
      }
    } catch (e10) { }
    secs.push({ k: "ent", name: "企业动态", items: s4 });

    /* 5 社会动态 */
    var s5 = [];
    try {
      if (HX.opinion && HX.opinion.ensure) {
        var O5 = HX.opinion.ensure(G);
        (O5.items || []).filter(function (x) { return x && x.status === "active"; }).slice(0, 4).forEach(function (op) {
          s5.push({ t: op.title, meta: (op.prov || "") + " · 舆情办理中", go: "HX.opinion.open()" });
        });
      }
    } catch (e11) { }
    try {
      if (HX.weather && HX.weather.ensure) {
        var W5 = HX.weather.ensure(G);
        (W5.inc || []).slice(0, 3).forEach(function (inc) {
          var K = (HX.weather.KIND && HX.weather.KIND[inc.k]) || null;
          s5.push({ t: (inc.p || "") + "：" + (K ? K.n : "气象灾害") + "应急处置", meta: "第 " + (fin(inc.ph, 0) + 1) + " 环节 · " + (inc.known ? "已掌握" : "待核实"), go: "HX.weather.open()" });
        });
      }
    } catch (e12) { }
    try {
      if (HX.culture && HX.culture.ensure) {
        var C5 = HX.culture.ensure(G);
        (C5.events || []).slice(-4).reverse().forEach(function (ev) {
          if (ev) s5.push({ t: ev.n || ev.title || "文化活动", meta: (ev.prov || ev.place || "") + " · 文化体育活动", go: "HX.culture.open()" });
        });
      }
    } catch (e13) { }
    secs.push({ k: "soc", name: "社会动态", items: s5 });

    /* 6 重要待处理事件（按职位与权限过滤） */
    var s6 = [];
    var myLv = "town";
    try { var pi = HX.speech && HX.speech.playerLevelInfo ? HX.speech.playerLevelInfo(G) : null; if (pi && pi.level) myLv = pi.level; } catch (e14) { }
    var lvOrder = { nation: 4, prov: 3, city: 2, county: 1, town: 0 };
    var myOrd = lvOrder[myLv] !== undefined ? lvOrder[myLv] : 0;
    try {
      if (HX.gov && HX.gov.ensure) {
        var GV6 = HX.gov.ensure(G);
        (GV6.pending || []).filter(function (p) { return p && p.status === "待上会"; }).forEach(function (p) {
          var ord = lvOrder[p.level] !== undefined ? lvOrder[p.level] : 0;
          if (ord > myOrd && !(p.level === "nation" && myOrd >= 3)) return;
          if (p.prov && prov && p.prov !== prov && myOrd < 3) return;
          s6.push({ t: p.text, meta: "待上会议题 · " + (p.by || "有关方面") + " · " + (p.level === "nation" ? "国家级" : (p.level === "prov" ? "省级" : (p.level === "city" ? "市级" : "县级"))), go: "HX.gov.open()" });
        });
      }
    } catch (e15) { }
    try {
      if (HX.weather && HX.weather.ensure) {
        var W6 = HX.weather.ensure(G);
        (W6.inc || []).forEach(function (inc) {
          if (!inc || !inc.known || inc.resp) return;
          if (prov && inc.p !== prov && myOrd < 3) return;
          var K = (HX.weather.KIND && HX.weather.KIND[inc.k]) || null;
          s6.push({ t: (inc.p || "") + (K ? K.n : "气象灾害") + "尚未决定应急响应", meta: "需处置 · 第 " + (fin(inc.ph, 0) + 1) + " 环节", go: "HX.weather.open()" });
        });
      }
    } catch (e16) { }
    try {
      if (HX.live && G.live && G.live.ev) {
        (G.live.ev || []).forEach(function (lv) {
          if (lv && !lv.ended && s6.length < 9) s6.push({ t: lv.title || "直播事件", meta: "直播进行中 · " + (lv.place || ""), go: "openScreen('live')" });
        });
      }
    } catch (e17) { }
    secs.push({ k: "todo", name: "重要待处理事件", items: s6 });
    return secs;
  }

  function wcScreenHtml() {
    var G = G_(); if (!G) return "";
    hubCss();
    var secs = wcSections(G);
    var h = '<div class="hb-wrap">';
    h += '<div class="hb-head"><div><div class="hb-title">世界动态中心</div><div class="hb-meta">国家、所在地区、重要人物、企业与社会正在发生什么 · 按当前职位与辖区过滤</div></div>'
      + '<button class="hb-btn ghost" onclick="HX.wcenter.back()">返回</button></div>';
    h += '<div class="hb-tabs">';
    h += '<button class="hb-chip' + (wcUi.sec === "all" ? " on" : "") + '" onclick="HX.wcenter.setSec(\'all\')">全部</button>';
    secs.forEach(function (s) {
      h += '<button class="hb-chip' + (wcUi.sec === s.k ? " on" : "") + '" onclick="HX.wcenter.setSec(\'' + s.k + '\')">' + esc(s.name) + ' <i>' + s.items.length + '</i></button>';
    });
    h += '</div>';
    secs.forEach(function (s) {
      if (wcUi.sec !== "all" && wcUi.sec !== s.k) return;
      h += '<div class="hb-sec"><div class="hb-stitle">' + esc(s.name) + (s.sub ? ' <em>' + esc(s.sub) + '</em>' : '') + '</div>';
      if (!s.items.length) h += '<div class="hb-empty">当前暂无新动态</div>';
      s.items.forEach(function (it) {
        h += '<div class="hb-row hb-click' + (it.go ? '' : ' hb-off') + '"' + (it.go ? ' onclick="' + it.go + '"' : '') + '>'
          + '<div class="hb-rt">' + esc(it.t) + '</div><div class="hb-rs">' + esc(it.meta || "") + '</div></div>';
      });
      h += '</div>';
    });
    h += '</div>';
    return h;
  }

  /* ============================================================
     HX.ycal —— 年度日历
     ============================================================ */
  var ycUi = { year: 0 };
  function openYc(year) {
    var G = G_(); if (!G) return;
    ycUi.year = fin(year, curAbs());
    G.screen = "ycal";
    try { if (root.closeScreen && G.flow) G.flow = null; } catch (e) { }
    try { if (typeof root.save === "function") root.save(); } catch (e2) { }
    try { if (typeof root.render === "function") root.render(); } catch (e3) { }
  }
  function setYcYear(y) { ycUi.year = fin(y, curAbs()); try { if (typeof root.render === "function") root.render(); } catch (e) { } }
  function stepYc(d) { ycUi.year = fin(ycUi.year, curAbs()) + fin(d, 0); try { if (typeof root.render === "function") root.render(); } catch (e) { } }
  function ycCanBack() { return false; }
  function ycBack() { try { if (root.openScreen) root.openScreen(null); } catch (e) { } }
  function ycOnPop() { }

  var YC_KIND = { meet: "会议", holiday: "节假日", speech: "重要讲话", policy: "政策发布", project: "项目节点", soc: "社会活动" };

  function ycBuild(G, year) {
    G = G || G_(); if (!G) return { year: year, months: [] };
    year = fin(year, curAbs());
    var months = []; for (var m = 1; m <= 12; m++) months.push({ m: m, items: [] });
    function add(m, kind, text, status) {
      m = fin(m, 0); if (m < 1 || m > 12) return;
      months[m - 1].items.push({ kind: kind, kindName: YC_KIND[kind] || kind, text: String(text || "").slice(0, 90), status: status || "" });
    }
    /* 会议：政府运转月度例行与年度节点 */
    var baseType = { 1: "经济工作会议", 3: "人事工作会议", 4: "项目推进会议", 6: "专题会议", 7: "项目推进会议", 9: "人事工作会议", 10: "项目推进会议", 11: "专题会议", 12: "年度总结会议" };
    for (var mm = 1; mm <= 12; mm++) {
      var bt = baseType[mm] || "常务会议";
      add(mm, "meet", "政务院常务会议 · 省级常务会议（本月例行）", "例行");
      if (baseType[mm]) add(mm, "meet", bt + "（政务院与省级层面）", "例行");
    }
    add(1, "meet", "省级年度政府工作报告发布与审议", "年度");
    add(2, "meet", "市级与县级年度政府工作报告发布", "年度");
    add(3, "meet", "全国议会审议国家年度政府工作报告", "年度");
    add(12, "meet", "年度工作总结与下一年度目标分解", "年度");

    /* 节假日与社会活动（社会民生真实节令） */
    try {
      var cal = (HX.society && HX.society.CAL14) || [];
      cal.forEach(function (c) {
        if (!c) return;
        (c.months || []).forEach(function (cm) { add(cm, "holiday", c.n + "：" + String(c.act || "").slice(0, 46), "节令"); });
      });
    } catch (e1) { }
    /* 重要讲话 */
    add(12, "speech", "国家最高领导人新年贺词（12 月 31 日发布）", "年度");
    add(12, "speech", "各省级领导新年致辞（地方媒体同步刊播）", "年度");
    add(3, "speech", "全国议会与国家年度工作报告讲话", "年度");
    try {
      if (HX.speech && HX.speech.ensure) {
        var SP = HX.speech.ensure(G);
        var spCnt = {};
        (SP.docOrder || []).forEach(function (id) {
          var d = SP.docs && SP.docs[id]; if (!d || !d.date) return;
          if (fin(d.date.ay, 0) !== year) return;
          /* 各省新年致辞/贺词已由固定年度节点概括，避免一月被 32 省稿件刷屏；其余文献每月最多列 6 篇 */
          if (d.speechType === "newyear" || /新年(贺词|致辞)/.test(String(d.title || ""))) return;
          var dm = fin(d.date.m, 1); spCnt[dm] = (spCnt[dm] || 0) + 1; if (spCnt[dm] > 6) return;
          add(dm, "speech", d.title + ((d.speaker && d.speaker.name) ? " · " + d.speaker.name : ""), "已发布");
        });
      }
    } catch (e2) { }

    /* 政策发布与政策记录 */
    try {
      var P = G.policy;
      if (P && P.policies) {
        Object.keys(P.policies).forEach(function (pid) {
          var po = P.policies[pid]; if (!po || !po.name) return;
          (po.records || []).forEach(function (r) {
            if (r && absOfAny(r.y, G) === year) add(1, "policy", po.name + " · " + (r.phase || "进展") + "：" + String(r.text || "").slice(0, 46), "已发生");
          });
        });
      }
    } catch (e3) { }
    try {
      var pool = newsPool(G);
      var pc = 0;
      for (var i = 0; i < pool.length && pc < 8; i++) {
        var it = pool[i]; if (!it) continue;
        if (!/^pol:/.test(String(it.eventKey || "")) && !/政策发布|出台|印发|实施办法/.test(String(it.title || ""))) continue;
        if (newsYear(it, G) !== year) continue;
        add(fin(it.month, 1), "policy", it.title, "已发布"); pc++;
      }
    } catch (e4) { }

    /* 项目节点 */
    try {
      (G.projects || []).forEach(function (p) {
        if (!p) return;
        if (absOfAny(p.doneYear || p.startYear || p.year, G) === year) add(fin(p.doneMonth || p.m, 6), "project", String(p.name || "重点工程") + (p.done ? "竣工" : "建设推进"), "工程节点");
      });
    } catch (e5) { }
    try {
      if (HX.culture && HX.culture.ensure) {
        var C = HX.culture.ensure(G);
        (C.works && C.works.projects || []).forEach(function (pj) {
          if (pj && absOfAny(pj.y, G) === year) add(fin(pj.m, 6), "project", String(pj.n || "重大工程") + "竣工仪式（总投资约 " + fin(pj.inv, 0) + " 亿元）", "已发生");
        });
        /* 文化体育固定节律 */
        for (var lm = 4; lm <= 11; lm++) add(lm, "soc", "城市足球联赛第 " + (lm - 3) + " 轮", "赛季");
        var gy = absYOf(G.year);
        if (((year - gy) % 4 + 4) % 4 === 0) { add(9, "soc", "全国运动会开幕（32 省代表团）", "四年一届"); add(10, "soc", "全国运动会闭幕与奖牌榜", "四年一届"); }
        add(5, "soc", "全国科技博览会", "年度");
        add(10, "soc", "年度电影节", "年度");
      }
    } catch (e6) { }
    try {
      ((G.live && G.live.ev) || []).forEach(function (lv) {
        if (!lv || (lv.kind !== "project" && lv.kind !== "completion")) return;
        var ey = absOfAny(Math.floor(fin(lv.endAbs || lv.startAbs, 0) / 12) || G.year, G);
        if (ey === year) add(fin(Math.floor(fin(lv.endAbs || lv.startAbs, 0) % 12) + 1, 6), "project", lv.title || "重大工程节点", "直播节点");
      });
    } catch (e7) { }
    /* 经济统计发布节律 */
    add(1, "soc", "年度统计公报发布（上年度账本口径）", "统计发布");
    [4, 7, 10].forEach(function (qm) { add(qm, "soc", "季度经济数据发布", "统计发布"); });
    for (var sm = 1; sm <= 12; sm++) add(sm, "soc", "月度经济运行简报与地方统计报告（双月轮值）", "统计发布");

    months.forEach(function (mo) {
      mo.items.sort(function (a, b) { return 0; });
    });
    return { year: year, months: months };
  }

  function ycScreenHtml() {
    var G = G_(); if (!G) return "";
    hubCss();
    var curY = curAbs();
    var year = fin(ycUi.year, 0) || curY;
    var cal = ycBuild(G, year);
    var h = '<div class="hb-wrap">';
    h += '<div class="hb-head"><div><div class="hb-title">年度日历 · ' + year + ' 年</div><div class="hb-meta">会议 · 节假日 · 重要讲话 · 政策发布 · 项目节点 · 社会活动（当前为 ' + curY + ' 年 ' + fin(G.month, 1) + ' 月）</div></div>'
      + '<div class="hb-acts"><button class="hb-btn ghost" onclick="HX.ycal.step(-1)">上一年</button><button class="hb-btn" onclick="HX.ycal.setYear(' + curY + ')">回到今年</button><button class="hb-btn ghost" onclick="HX.ycal.step(1)">下一年</button><button class="hb-btn ghost" onclick="HX.ycal.back()">返回</button></div></div>';
    h += '<div class="hb-months">';
    cal.months.forEach(function (mo) {
      var isCur = (year === curY && mo.m === fin(G.month, 1));
      h += '<div class="hb-month' + (isCur ? " cur" : "") + '"><div class="hb-mh">' + mo.m + ' 月' + (isCur ? ' <em>当前</em>' : '') + '</div>';
      if (!mo.items.length) h += '<div class="hb-rs">本月暂无固定节点</div>';
      mo.items.forEach(function (it) {
        h += '<div class="hb-mi"><span class="hb-tag hb-t-' + it.kind + '">' + esc(it.kindName) + '</span><span class="hb-mt">' + esc(it.text) + '</span></div>';
      });
      h += '</div>';
    });
    h += '</div></div>';
    return h;
  }

  /* ============================================================
     公共样式
     ============================================================ */
  function hubCss() {
    try {
      if (typeof document === "undefined" || document.getElementById("hxhub-css")) return;
      var st = document.createElement("style");
      st.id = "hxhub-css";
      st.textContent = [
        ".hb-wrap{max-width:1080px;margin:0 auto;padding:4px 2px 30px;box-sizing:border-box}",
        ".hb-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px}",
        ".hb-title{font-size:20px;font-weight:700;color:var(--ink,#27384B);letter-spacing:.02em}",
        ".hb-meta{font-size:12px;color:var(--ink-3,#7A7466);line-height:1.6;margin-top:3px}",
        ".hb-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 10px}",
        ".hb-chip{all:unset;cursor:pointer;box-sizing:border-box;min-height:36px;display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:18px;border:1px solid var(--line,#D8CFBB);background:#fff;color:var(--ink-2,#4A5666);font-size:12.5px}",
        ".hb-chip i{font-style:normal;font-size:11px;color:var(--ink-3,#7A7466)}",
        ".hb-chip.on{background:var(--seal,#8C3A2B);border-color:var(--seal,#8C3A2B);color:#fff}.hb-chip.on i{color:#F3E3D6}",
        ".hb-form{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}",
        ".hb-input{box-sizing:border-box;height:38px;border:1px solid var(--line,#D8CFBB);border-radius:8px;background:#fff;color:var(--ink,#27384B);font-size:13px;padding:0 10px;min-width:0;flex:1 1 120px}",
        ".hb-input.hb-kw{flex:2 1 200px}.hb-input.hb-num{flex:0 1 92px}",
        ".hb-btn{all:unset;cursor:pointer;box-sizing:border-box;min-height:40px;display:inline-flex;align-items:center;justify-content:center;padding:6px 14px;border-radius:8px;background:var(--seal,#8C3A2B);color:#fff;font-size:13px}",
        ".hb-btn.ghost{background:#fff;color:var(--ink-2,#4A5666);border:1px solid var(--line,#D8CFBB)}",
        ".hb-acts{display:flex;gap:6px;flex-wrap:wrap}",
        ".hb-resline{margin:4px 0 8px}",
        ".hb-list{display:flex;flex-direction:column;gap:6px}",
        ".hb-row{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:10px;padding:9px 12px;cursor:pointer;min-width:0}",
        ".hb-row.hb-click:hover{border-color:var(--seal,#8C3A2B)}.hb-row.hb-off{cursor:default}",
        ".hb-row.open{border-color:var(--seal,#8C3A2B)}",
        ".hb-rtop{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:3px}",
        ".hb-tag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:4px;background:var(--seal-soft,#F6EEE4);color:var(--seal,#8C3A2B);white-space:nowrap}",
        ".hb-date{font-size:11.5px;color:var(--ink-3,#7A7466);white-space:nowrap}",
        ".hb-rt{font-size:13.5px;line-height:1.55;color:var(--ink,#27384B);font-weight:600;overflow-wrap:anywhere}",
        ".hb-rs{font-size:12px;line-height:1.6;color:var(--ink-3,#7A7466);overflow-wrap:anywhere}",
        ".hb-detail{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line,#D8CFBB)}",
        ".hb-dtitle{font-size:13px;font-weight:600;color:var(--ink,#27384B)}",
        ".hb-dsub{font-size:12.5px;line-height:1.7;color:var(--ink-2,#4A5666);margin-top:4px;overflow-wrap:anywhere}",
        ".hb-dtext{font-size:12.5px;line-height:1.75;color:var(--ink-2,#4A5666);margin-top:4px;overflow-wrap:anywhere}",
        ".hb-sec{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:10px 12px;margin-top:10px}",
        ".hb-stitle{font-size:14px;font-weight:700;color:var(--seal,#8C3A2B);margin-bottom:6px}.hb-stitle em{font-style:normal;font-weight:400;font-size:12px;color:var(--ink-3,#7A7466);margin-left:6px}",
        ".hb-lrow{display:flex;flex-direction:column;gap:2px;padding:6px 0;border-top:1px dashed var(--line,#D8CFBB);font-size:12.5px;line-height:1.6;color:var(--ink-2,#4A5666)}",
        ".hb-lrow:first-of-type{border-top:0}.hb-lrow b{color:var(--ink,#27384B)}",
        ".hb-empty{background:#fff;border:1px dashed var(--line,#D8CFBB);border-radius:10px;padding:14px;font-size:13px;color:var(--ink-3,#7A7466)}",
        ".hb-months{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
        ".hb-month{background:#fff;border:1px solid var(--line,#D8CFBB);border-radius:12px;padding:9px 11px;min-width:0}",
        ".hb-month.cur{border-color:var(--seal,#8C3A2B);box-shadow:0 0 0 1px var(--seal,#8C3A2B) inset}",
        ".hb-mh{font-size:14px;font-weight:700;color:var(--ink,#27384B);margin-bottom:5px}.hb-mh em{font-style:normal;font-size:11px;color:var(--seal,#8C3A2B);margin-left:4px}",
        ".hb-mi{display:flex;gap:6px;align-items:flex-start;padding:4px 0;font-size:12.5px;line-height:1.55;color:var(--ink-2,#4A5666)}",
        ".hb-mt{min-width:0;overflow-wrap:anywhere}",
        ".hb-t-meet{background:#E7EEF6;color:#2E4A6B}.hb-t-holiday{background:#F6E4E1;color:#B03A2E}.hb-t-speech{background:#F1EAF4;color:#5B3A6B}.hb-t-policy{background:#EAF3EE;color:#2F6B52}.hb-t-project{background:#F4EFE2;color:#7A5A1E}.hb-t-soc{background:#EEF0F6;color:#3A4A6B}",
        "@media(max-width:640px){.hb-title{font-size:18px}.hb-months{grid-template-columns:1fr}.hb-input.hb-num{flex:1 1 80px}.hb-btn{min-height:44px}.hb-chip{min-height:40px}.hb-row{padding:10px 11px}.hb-rt{font-size:13.5px}.hb-dtext{font-size:13px}}"
      ].join("\n");
      (document.head || document.documentElement).appendChild(st);
      try { if (HX.viz && HX.viz.css) HX.viz.css(); } catch (eV) { }
    } catch (e) { }
  }

  function selfTestArc(G) {
    var flags = [];
    try {
      G = G || G_(); if (!G) return ["状态为空"];
      var ov = overview(G, true);
      if (!ov.total) flags.push("档案为空");
      CAT_ORDER.forEach(function (c) { if (ov.counts[c] === undefined) flags.push("缺少类别：" + c); });
      var r = search(G, { cat: "all", kw: "", region: "", person: "" });
      if (r.total < 0) flags.push("检索异常");
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }
  function selfTestWc(G) {
    var flags = [];
    try {
      var secs = wcSections(G || G_());
      if (!secs || secs.length !== 6) flags.push("动态栏目数异常");
      secs.forEach(function (s) { if (!s || !s.name || !Array.isArray(s.items)) flags.push("栏目结构异常"); });
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }
  function selfTestYc(G) {
    var flags = [];
    try {
      G = G || G_();
      var cal = ycBuild(G, curAbs());
      if (!cal || cal.months.length !== 12) flags.push("月份数异常");
      var n = 0; cal.months.forEach(function (m) { n += m.items.length; });
      if (n < 20) flags.push("节点过少：" + n);
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  HX.natArc = {
    CAT_ORDER: CAT_ORDER, CAT_N: CAT_N, PERSON_STATUS: PERSON_STATUS,
    collect: collect, overview: overview, search: search, npcBrief: npcBrief, npcLearn: npcLearn,
    open: openArc, setCat: setArcCat, applySearch: applyArcSearch, clearSearch: clearArcSearch, sel: selArc,
    canBack: arcCanBack, back: arcBack, onPop: arcOnPop, screenHtml: arcScreenHtml,
    selfTest: selfTestArc, _ui: nacUi, _clearCache: function () { nacCache = { key: "", list: null }; }
  };
  HX.wcenter = {
    open: openWc, setSec: setWcSec, canBack: wcCanBack, back: wcBack, onPop: wcOnPop,
    sections: wcSections, screenHtml: wcScreenHtml, selfTest: selfTestWc, _ui: wcUi
  };
  HX.ycal = {
    open: openYc, setYear: setYcYear, step: stepYc, canBack: ycCanBack, back: ycBack, onPop: ycOnPop,
    build: ycBuild, screenHtml: ycScreenHtml, selfTest: selfTestYc, KIND: YC_KIND, _ui: ycUi
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
