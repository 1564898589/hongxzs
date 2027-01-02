/* ============================================================
   HX.culture —— 文化、体育与社会活动（世界生态升级 阶段七 / 第十部分）
   ------------------------------------------------------------
   · 独立于政治的文体活动体系，普通 NPC 是参与主体（选手/教练/志愿者/观众/导演/演员/
     作家/读者/工程师/建设者/市民），活动不围绕政治人物转。
   · 十类活动：全国运动会（四年一届，32 省代表团奖牌榜）、地方体育赛事（按月按季节与地理）、
     足球联赛（16 城俱乐部双循环 8 轮，积分榜/射手榜/冠军）、国际比赛（国家队 vs 外国队）、
     电影与文艺活动（新片票房 + 年度电影节）、图书出版（新书/销量/书展）、科技展览（年度博览会）、
     城市文化节（按月按省）、重大科技成果发布、大型工程竣工仪式。
   · 带动旅游、消费、城市建设与地方新闻：活动按规模给所在省带来旅游/消费增量并折算到省情
     民生与经济面（小幅可逆），同时发地方/社会/文化新闻（HX.news，eventKey cul:<id>），
     年度与月度汇总进入统计。
   · 状态存 G.wsim.culture（严格有界），挂 HX.wtime 月度任务（key cul:month:Y:M）。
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
  function shortProv(n) { return String(n || "").replace(/(省|市|自治区)$/, ""); }

  var SUR = ["陈", "林", "周", "吴", "郑", "许", "何", "罗", "宋", "谢", "唐", "韩", "沈", "顾", "赵", "钱", "孙", "李", "王", "冯", "蒋", "杨", "朱", "秦", "尤", "孔", "曹", "严", "华", "金", "魏", "陶", "姜", "谢", "邹", "章", "苏", "潘", "葛", "范", "彭", "鲁", "韦", "马", "方", "俞", "任", "袁", "柳", "史", "费", "薛", "雷", "贺", "汤", "罗", "毕", "郝", "安", "常", "于", "傅", "齐", "康", "伍", "余", "黄", "穆", "萧", "尹"];
  var GN = ["伟", "芳", "娜", "敏", "静", "丽", "强", "磊", "军", "洋", "勇", "艳", "杰", "娟", "涛", "明", "超", "秀英", "霞", "平", "刚", "桂英", "文博", "晓东", "子涵", "雨欣", "浩然", "欣怡", "嘉豪", "思远", "梦洁", "俊杰", "晨曦", "一鸣", "可馨", "天宇", "雅琪", "志远", "海燕", "国栋", "建华", "玉兰", "立新", "小燕", "国庆", "春梅", "建平", "雪梅", "子健", "思琪"];
  function personName(seed) {
    var h = h32(seed);
    return SUR[h % SUR.length] + GN[(h >>> 8) % GN.length];
  }
  function personNames(seed, n) {
    var out = [], used = {};
    for (var i = 0; i < n * 4 && out.length < n; i++) {
      var nm = personName(seed + "#" + i);
      if (!used[nm]) { used[nm] = 1; out.push(nm); }
    }
    return out;
  }

  /* ============================================================
     一、状态账本 G.wsim.culture（严格有界）
     ============================================================ */
  function ensure(G) {
    G = G || G_(); if (!G) return null;
    if (!G.wsim || typeof G.wsim !== "object" || Array.isArray(G.wsim)) G.wsim = { v: 1 };
    var C = G.wsim.culture;
    if (!C || typeof C !== "object" || Array.isArray(C)) C = G.wsim.culture = {};
    if (typeof C.v !== "number") C.v = 1;
    if (typeof C.ym !== "number" || !isFinite(C.ym)) C.ym = 0;
    if (typeof C.seq !== "number" || !isFinite(C.seq)) C.seq = 0;
    if (!Array.isArray(C.events)) C.events = [];
    if (!Array.isArray(C.log)) C.log = [];
    if (!C.league || typeof C.league !== "object") C.league = { y: 0, round: 0, clubs: [], scorers: [], champ: "" };
    if (!Array.isArray(C.league.clubs)) C.league.clubs = [];
    if (!Array.isArray(C.league.scorers)) C.league.scorers = [];
    if (typeof C.league.round !== "number") C.league.round = 0;
    if (typeof C.league.y !== "number") C.league.y = 0;
    if (typeof C.league.champ !== "string") C.league.champ = "";
    if (typeof C.league.lastChamp !== "string") C.league.lastChamp = "";
    if (!C.games || typeof C.games !== "object") C.games = { y: 0, host: "", open: false, closed: false, medals: [] };
    if (!Array.isArray(C.games.medals)) C.games.medals = [];
    if (!C.works || typeof C.works !== "object") C.works = {};
    ["films", "books", "techs", "expos", "projects"].forEach(function (k) { if (!Array.isArray(C.works[k])) C.works[k] = []; });
    if (!C.stat || typeof C.stat !== "object") C.stat = {};
    ["gamesN", "leagueN", "matchN", "filmN", "bookN", "expoN", "festN", "techN", "projN", "intlN", "sportN", "exchangeN", "newsN"].forEach(function (k) {
      if (typeof C.stat[k] !== "number" || !isFinite(C.stat[k])) C.stat[k] = 0;
    });
    ["tourWan", "consWan"].forEach(function (k) { if (typeof C.stat[k] !== "number" || !isFinite(C.stat[k])) C.stat[k] = 0; });
    if (!C.ui || typeof C.ui !== "object") C.ui = { tab: "events" };
    if (!C.ui.tab) C.ui.tab = "events";
    return C;
  }
  function logC(C, y, m, txt) {
    if (!C) return;
    C.log.unshift({ y: y, m: m, t: String(txt || "").slice(0, 90) });
    if (C.log.length > 20) C.log.length = 20;
  }
  function provRows(G) {
    try { return ((G.juris && G.juris.prov && G.juris.prov.list) || []).filter(function (x) { return x && !x.isNation && x.name; }); } catch (e) { return []; }
  }
  function capOf(G, name) {
    try { if (HX.weather && HX.weather.geoOf) { var g = HX.weather.geoOf(G, name); if (g && g.capName) return g.capName; } } catch (e) { }
    try {
      var W = (HX.world && HX.world.get) ? HX.world.get("hx2027") : null;
      if (W && W.provinces) for (var i = 0; i < W.provinces.length; i++) if (W.provinces[i].name === name && W.provinces[i].capName) return W.provinces[i].capName;
    } catch (e2) { }
    return shortProv(name) + "市";
  }
  function provRow(G, name) {
    var rs = provRows(G);
    for (var i = 0; i < rs.length; i++) if (rs[i].name === name) return rs[i];
    return null;
  }
  function pickRow(G, r, pred) {
    var rs = provRows(G).filter(function (x) { return !pred || pred(x); });
    if (!rs.length) rs = provRows(G);
    if (!rs.length) return null;
    return rs[Math.floor(r() * rs.length) % rs.length];
  }
  function addEvent(G, C, y, m, o) {
    var ev = {
      id: "cu" + (++C.seq), y: y, m: m, ym: ymOf(y, m), kind: o.kind, kindN: o.kindN || KIND_N[o.kind] || o.kind,
      n: String(o.n || "").slice(0, 56), prov: o.prov || "", place: o.place || "", scale: clamp(Math.round(fin(o.scale, 1)), 1, 3),
      tour: r1(fin(o.tour, 0)), cons: r1(fin(o.cons, 0)), npc: (o.npc || []).slice(0, 4), newsId: "", extra: o.extra || ""
    };
    C.events.push(ev);
    if (C.events.length > 40) C.events = C.events.slice(C.events.length - 40);
    logC(C, y, m, ev.kindN + "：" + ev.n);
    return ev;
  }
  var KIND_N = { sport: "地方体育赛事", league: "足球联赛", games: "全国运动会", intl: "国际比赛", film: "电影文艺", book: "图书出版", expo: "科技展览", fest: "城市文化节", tech: "重大科技成果", project: "大型工程竣工", exchange: "国际文化交流" };

  function addNews(G, C, ev, o) {
    try {
      if (!(HX.news && HX.news.add)) return null;
      o = o || {};
      var n = HX.news.add(G, {
        cat: o.cat || "local", title: o.title, sub: o.sub || "", body: o.body || [o.title], outlet: o.outlet || (o.cat === "society" ? "mszk" : (o.cat === "breaking" ? "hqss" : "dfrb")),
        year: absOf(G, ev.y), month: ev.m, place: ev.place || "", related: o.related || {}, eventKey: "cul:" + ev.id,
        facts: o.facts || [], importance: fin(o.importance, 1), ticker: fin(o.importance, 1) >= 3
      });
      if (n) { ev.newsId = n.id; C.stat.newsN++; }
      return n;
    } catch (e) { return null; }
  }
  /* 旅游/消费/城市建设 → 省情（小幅）与统计 */
  function applyBoost(G, C, prov, tour, cons) {
    tour = fin(tour, 0); cons = fin(cons, 0);
    C.stat.tourWan = r1(C.stat.tourWan + tour);
    C.stat.consWan = r1(C.stat.consWan + cons);
    var row = provRow(G, prov);
    if (!row) return;
    if (row.dims) {
      if (typeof row.dims.livelihood === "number") row.dims.livelihood = Math.round(clamp(row.dims.livelihood + clamp(tour * 0.005 + cons * 0.04, 0, 0.35), 18, 90) * 10) / 10;
      if (typeof row.dims.economy === "number") row.dims.economy = Math.round(clamp(row.dims.economy + clamp(cons * 0.012, 0, 0.22), 18, 90) * 10) / 10;
    }
  }

  /* ============================================================
     二、足球联赛（16 城俱乐部，4—11 月 8 轮）
     ============================================================ */
  var CLUB_SFX = ["云岭", "江海", "雄鹰", "猛虎", "飞龙", "铁骑", "星火", "海燕", "昆仑", "长城", "东风", "长江", "黄河", "青松", "白杨", "金鹰", "银狐", "猎豹", "飞虎", "麒麟"];
  function buildLeague(G, C, y, r) {
    var rows = provRows(G).slice().sort(function (a, b) { return fin(b.gdp, 0) - fin(a.gdp, 0); });
    var take = rows.slice(0, 16);
    var clubs = [];
    take.forEach(function (row, i) {
      var city = capOf(G, row.name);
      var cityShort = String(city || "").replace(/(市|州|盟|地区)$/, "");
      var eco = row.dims ? fin(row.dims.economy, 50) : 50;
      clubs.push({
        id: "fc" + (i + 1), city: city, prov: row.name,
        name: cityShort + CLUB_SFX[(i + h32(String(G.seed) + "|fc|" + y)) % CLUB_SFX.length] + "队",
        strength: Math.round(clamp(42 + eco * 0.32 + (r() - 0.5) * 14, 30, 90)),
        played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0
      });
    });
    C.league = { y: y, round: 0, clubs: clubs, scorers: [], champ: "", lastChamp: (C.league && C.league.champ) ? C.league.champ : fin(C.league && C.league.lastChamp, "") || "" };
    return C.league;
  }
  function playRound(G, C, y, m, r) {
    var L = C.league;
    if (!L.clubs || L.clubs.length < 2) return null;
    var n = L.clubs.length, rd = L.round + 1;
    var order = [];
    for (var i = 0; i < n; i++) order.push((i + rd - 1) % n);
    var totalGoals = 0, attend = 0;
    for (var k = 0; k < n / 2; k++) {
      var a = L.clubs[order[k]], b = L.clubs[order[n - 1 - k]];
      if (!a || !b || a === b) continue;
      var ra = r(), rb = r();
      var ga = Math.max(0, Math.round((a.strength - b.strength) / 28 + 1.1 + (ra - 0.5) * 2.4));
      var gb = Math.max(0, Math.round((b.strength - a.strength) / 28 + 1.1 + (rb - 0.5) * 2.4));
      a.played++; b.played++; a.gf += ga; a.ga += gb; b.gf += gb; b.ga += ga;
      if (ga > gb) { a.w++; b.l++; a.pts += 3; }
      else if (ga < gb) { b.w++; a.l++; b.pts += 3; }
      else { a.d++; b.d++; a.pts++; b.pts++; }
      totalGoals += ga + gb;
      attend += Math.round((1.2 + r() * 2.2) * 10000);
      /* 射手榜：每球按确定性分配到球员 */
      addScorers(C, L, a, ga, y, rd, r); addScorers(C, L, b, gb, y, rd, r);
    }
    L.round = rd;
    L.clubs.sort(function (x, z) { return z.pts - x.pts || (z.gf - z.ga) - (x.gf - x.ga) || z.gf - x.gf; });
    L.scorers.sort(function (x, z) { return z.goals - x.goals; });
    if (L.scorers.length > 12) L.scorers = L.scorers.slice(0, 12);
    C.stat.leagueN++; C.stat.matchN += n / 2;
    var top = L.clubs[0], lead = L.scorers[0];
    return { round: rd, goals: totalGoals, attend: attend, top: top, lead: lead };
  }
  function addScorers(C, L, club, goals, y, rd, r) {
    for (var i = 0; i < goals; i++) {
      var nm = personName(String(C.league.y) + "|sc|" + club.id + "|" + rd + "|" + i);
      var hit = null;
      for (var j = 0; j < L.scorers.length; j++) if (L.scorers[j].name === nm) { hit = L.scorers[j]; break; }
      if (!hit) { hit = { name: nm, club: club.city + "·" + club.name.replace(club.city, ""), goals: 0 }; L.scorers.push(hit); }
      hit.goals++;
    }
  }

  /* ============================================================
     三、月度推进：各类活动生成
     ============================================================ */
  function monthTick(G, c) {
    G = G || G_(); if (!G) return null;
    var C = ensure(G); if (!C) return null;
    var y = fin(c && c.year, G.year), m = fin(c && c.month, G.month), ym = ymOf(y, m);
    if (C.ym === ym) return C;
    C.ym = ym;
    var r = rng(String(fin(G.seed, 1)) + "|cul|" + ym);
    var rows = provRows(G);
    if (!rows.length) return C;
    try { tickLeague(G, C, y, m, r); } catch (e1) { }
    try { tickGames(G, C, y, m, r); } catch (e2) { }
    try { tickSports(G, C, y, m, r); } catch (e3) { }
    try { tickIntl(G, C, y, m, r); } catch (e4) { }
    try { tickFilmBook(G, C, y, m, r); } catch (e5) { }
    try { tickFest(G, C, y, m, r); } catch (e6) { }
    try { tickTechExpo(G, C, y, m, r); } catch (e7) { }
    try { tickProject(G, C, y, m, r); } catch (e8) { }
    try { pruneC(C); } catch (e9) { }
    return C;
  }
  function pruneC(C) {
    if (C.events.length > 40) C.events = C.events.slice(C.events.length - 40);
    if (C.log.length > 20) C.log = C.log.slice(C.log.length - 20);
    ["films", "books", "techs", "expos", "projects"].forEach(function (k) { if (C.works[k].length > 12) C.works[k] = C.works[k].slice(C.works[k].length - 12); });
    if (C.league.scorers.length > 12) C.league.scorers = C.league.scorers.slice(0, 12);
  }

  function tickLeague(G, C, y, m, r) {
    var L = C.league;
    if (m === 3 && fin(L.y, 0) !== y) {
      buildLeague(G, C, y, r);
      var ev0 = addEvent(G, C, y, m, { kind: "league", kindN: "足球联赛", n: "新赛季城市足球联赛开幕，16 支城市俱乐部参赛", prov: "", place: "多城", scale: 2, tour: 6, cons: 2.5, npc: [{ name: personName(String(G.seed) + "|coach|" + y), role: "联赛裁判长" }, { name: personName(String(G.seed) + "|fan|" + y), role: "球迷代表" }] });
      addNews(G, C, ev0, { cat: "society", title: "新赛季城市足球联赛开幕：16 支城市俱乐部逐鹿", sub: "主客场制 8 轮，多地球市升温带动餐饮与文旅消费", body: ["新赛季城市足球联赛本月开幕，来自 16 个城市的俱乐部将进行 8 轮主客场比赛。", "联赛实行主客场制，多地体育场周边餐饮、住宿与文创消费明显升温。", "联赛组织方表示，将推动青少年梯队与社区球场建设。"], importance: 1, outlet: "mszk", facts: [{ k: "参赛队", v: "16 支" }] });
      C.stat.matchN++;
      return;
    }
    if (m >= 4 && m <= 11 && L.clubs.length >= 16 && fin(L.y, 0) === y) {
      var res = playRound(G, C, y, m, r);
      if (!res) return;
      var last = (m === 11 || L.round >= 8);
      var ev = addEvent(G, C, y, m, { kind: "league", n: "城市足球联赛第 " + res.round + " 轮：" + res.top.name + "领跑积分榜" + (last ? "，" + res.top.name + "夺得赛季冠军" : ""), prov: res.top.prov, place: res.top.city, scale: last ? 3 : 2, tour: last ? 18 : 5, cons: last ? 8 : 2, npc: res.lead ? [{ name: res.lead.name, role: "射手榜首位（" + res.lead.goals + " 球）" }] : [], extra: "观众约 " + Math.round(res.attend / 10000) + " 万人" });
      applyBoost(G, C, res.top.prov, last ? 18 : 5, last ? 8 : 2);
      if (last) {
        L.champ = res.top.name;
        addNews(G, C, ev, { cat: "society", title: res.top.name + "夺得城市足球联赛冠军", sub: "第 " + res.round + " 轮收官，主场城市文旅消费走高", body: [res.top.name + "在本赛季最后一轮锁定冠军，球迷在主场上演庆祝。", "联赛全程累计观众约 " + Math.round(res.attend / 10000) + " 万人次，带动主场城市餐饮、住宿与周边消费。", "射手榜首位为 " + (res.lead ? res.lead.name + "（" + res.lead.goals + " 球）" : "—") + "。"], importance: 3, outlet: "mszk", facts: [{ k: "冠军", v: res.top.name }, { k: "积分", v: res.top.pts }] });
      } else if (res.round === 4) {
        addNews(G, C, ev, { cat: "society", title: "城市足球联赛过半：" + res.top.name + "暂居榜首", sub: "本轮共打入 " + res.goals + " 球，球市持续升温", body: ["联赛赛程过半，" + res.top.name + "以 " + res.top.pts + " 分暂居积分榜首位。", "本轮比赛共打入 " + res.goals + " 球，多个主场接近满座。", "业内认为，城市联赛正在成为地方文体消费的新增长点。"], importance: 1, outlet: "mszk" });
      }
    }
  }

  function tickGames(G, C, y, m, r) {
    if (y % 4 !== 1) return;
    if (m === 9 && !(C.games && C.games.y === y && C.games.open)) {
      var rows = provRows(G);
      var host = rows[Math.floor(r() * rows.length) % rows.length];
      var medals = rows.map(function (row) {
        var eco = row.dims ? fin(row.dims.economy, 50) : 50;
        var liv = row.dims ? fin(row.dims.livelihood, 50) : 50;
        var g = Math.max(1, Math.round(eco * 0.18 + liv * 0.08 + r() * 9));
        return { prov: row.name, g: g, s: Math.max(1, Math.round(g * (0.8 + r() * 0.5))), b: Math.max(2, Math.round(g * (1.0 + r() * 0.6))) };
      }).sort(function (a, b) { return b.g - a.g || b.s - a.s; });
      var ath = [];
      for (var i = 0; i < 3 && i < medals.length; i++) ath.push({ name: personName(String(G.seed) + "|ath|" + y + "|" + i), role: medals[i].prov + "代表团运动员（金牌 " + medals[i].g + " 枚）" });
      C.games = { y: y, host: host.name, hostCity: capOf(G, host.name), open: true, closed: false, medals: medals };
      C.stat.gamesN++;
      var ev = addEvent(G, C, y, m, { kind: "games", n: "第 " + ((absOf(G, y) - 1950) % 4 + 1) + " 届全国运动会在" + capOf(G, host.name) + "开幕", prov: host.name, place: capOf(G, host.name), scale: 3, tour: 36, cons: 16, npc: ath, extra: "32 省代表团参赛" });
      applyBoost(G, C, host.name, 36, 16);
      addNews(G, C, ev, { cat: "breaking", title: "全国运动会在" + capOf(G, host.name) + "开幕：32 省代表团参赛", sub: "开幕式文艺展演突出全民健身与地方文化，主办城市文旅订单大增", body: ["第 " + ((absOf(G, y) - 1950) % 4 + 1) + " 届全国运动会在" + capOf(G, host.name) + "开幕，32 个省级代表团参加。", "开幕式以普通市民、青年志愿者与基层教练为主角，文艺展演融入地方非遗元素。", "主办城市酒店、餐饮与景区预订量明显上升，场馆建设与城市更新同步推进。"], importance: 3, facts: [{ k: "主办", v: host.name }, { k: "代表团", v: "32 个" }] });
    }
    if (m === 10 && C.games && C.games.y === y && C.games.open && !C.games.closed) {
      C.games.closed = true;
      var top3 = C.games.medals.slice(0, 3);
      var ev2 = addEvent(G, C, y, m, { kind: "games", n: "全国运动会闭幕：" + (top3[0] ? top3[0].prov + "代表团居奖牌榜首位" : "赛事圆满落幕"), prov: C.games.host, place: C.games.hostCity, scale: 3, tour: 14, cons: 7, npc: [{ name: personName(String(G.seed) + "|vol|" + y), role: "赛会志愿者" }, { name: personName(String(G.seed) + "|ref|" + y), role: "田径裁判" }] });
      applyBoost(G, C, C.games.host, 14, 7);
      addNews(G, C, ev2, { cat: "society", title: "全国运动会闭幕：" + (top3[0] ? top3[0].prov + "领跑奖牌榜" : "赛事落幕"), sub: "主办城市全民健身设施继续向市民开放", body: ["全国运动会完成全部赛程闭幕。奖牌榜前三名依次为：" + top3.map(function (x) { return x.prov + "（" + x.g + " 金）"; }).join("、") + "。", "赛会期间数万名志愿者参与服务，普通市民成为赛事观众与志愿服务主体。", "主办城市表示，将把场馆与全民健身设施持续向市民开放。"], importance: 2, outlet: "mszk", facts: top3.map(function (x) { return { k: x.prov, v: x.g + " 金 " + x.s + " 银 " + x.b + " 铜" }; }) });
    }
  }

  function tickSports(G, C, y, m, r) {
    var rows = provRows(G);
    var defs = [
      { m: [1, 2], n: "冰雪运动会", pred: function (x) { var t = String(x.trait || ""); return /agri|energy|eco/.test(t) || (x.dims && x.dims.economy > 45); }, place: "滑雪场" },
      { m: [3, 4, 5], n: "城市马拉松", pred: null, place: "城市主干道" },
      { m: [5, 6, 7, 8], n: "乡村篮球联赛", pred: function (x) { return String(x.trait || "").indexOf("agri") >= 0 || !x.coastal; }, place: "乡镇球场" },
      { m: [6, 7, 8], n: "龙舟公开赛", pred: function (x) { return !!x.coastal || String(x.trait || "").indexOf("logi") >= 0; }, place: "江面赛道" },
      { m: [9, 10, 11], n: "省级全民健身运动会", pred: null, place: "市体育中心" },
      { m: [10, 11, 12], n: "山地自行车赛", pred: function (x) { return String(x.trait || "").indexOf("eco") >= 0 || String(x.trait || "").indexOf("tourism") >= 0; }, place: "山地赛道" },
      { m: [12, 1, 2], n: "冬季全民健身跑", pred: null, place: "滨江步道" }
    ];
    var pool = defs.filter(function (d) { return d.m.indexOf(m) >= 0; });
    var cnt = 2;
    for (var i = 0; i < cnt; i++) {
      var d = pool[Math.floor(r() * pool.length) % pool.length];
      if (!d) continue;
      var row = pickRow(G, r, d.pred);
      if (!row) continue;
      var city = capOf(G, row.name);
      var scale = 1 + (r() < 0.4 ? 1 : 0) + (r() < 0.12 ? 1 : 0);
      var tour = r1(4 + scale * 5 + r() * 4), cons = r1(1 + scale * 1.6 + r() * 1.2);
      var npc = [
        { name: personName(String(G.seed) + "|sp|" + C.seq + "|a"), role: "参赛选手" },
        { name: personName(String(G.seed) + "|sp|" + C.seq + "|b"), role: "青年志愿者" }
      ];
      try {
        var cts = HX.society && HX.society.citizensOf ? HX.society.citizensOf(G) : [];
        if (cts && cts.length) { var ct = cts[h32(String(C.seq) + "|fan") % cts.length]; if (ct && ct.name) npc.push({ name: ct.name, role: "观赛市民（" + (ct.jobName || "市民") + "）" }); }
      } catch (e) { }
      var ev = addEvent(G, C, y, m, { kind: "sport", n: city + "举办" + d.n + "，" + scale * 2000 + "余名选手与市民参与", prov: row.name, place: city + "·" + d.place, scale: scale, tour: tour, cons: cons, npc: npc });
      applyBoost(G, C, row.name, tour, cons);
      C.stat.sportN++;
      addNews(G, C, ev, { cat: "local", title: city + "举办" + d.n + "：普通市民成主角", sub: "约 " + (scale * 2000) + " 名选手参赛，带动周边餐饮住宿与文旅消费", body: [city + "本月举办" + d.n + "，参赛选手来自机关、企业、学校与乡村社区。", "赛事沿线设置志愿服务点与文创市集，周边餐饮、住宿与景区客流明显增加。", "主办方表示，将持续完善群众性体育设施，让赛事真正办在市民身边。"], importance: scale >= 2 ? 2 : 1, facts: [{ k: "赛事", v: d.n }, { k: "参与", v: scale * 2000 + " 余人" }, { k: "带动消费", v: cons + " 亿元" }] });
    }
  }

  function tickIntl(G, C, y, m, r) {
    /* 国际比赛：每季度一次 */
    if (m % 3 !== 2) return;
    var I = null;
    try { if (HX.intlSim && HX.intlSim.ensure) I = HX.intlSim.ensure(G); } catch (e) { }
    var Cc = (HX.intlSim && HX.intlSim.C) || [];
    var co = Cc.length ? Cc[Math.floor(r() * Cc.length) % Cc.length] : null;
    var opp = co ? co.name : "外宾联队";
    var own = 55 + (r() - 0.5) * 40;
    var oth = 55 + (r() - 0.5) * 40;
    var gf = Math.max(0, Math.round((own - oth) / 25 + 1.2 + (r() - 0.5) * 2.2));
    var ga = Math.max(0, Math.round((oth - own) / 25 + 1.2 + (r() - 0.5) * 2.2));
    var resTxt = gf > ga ? "获胜" : (gf < ga ? "告负" : "战平");
    var row = pickRow(G, r, function (x) { return fin(x.gdp, 0) > 0; });
    if (!row) return;
    var city = capOf(G, row.name);
    var tour = r1(8 + r() * 8), cons = r1(3 + r() * 3);
    var npc = [
      { name: personName(String(G.seed) + "|intl|" + C.seq + "|p"), role: "国家队球员" },
      { name: personName(String(G.seed) + "|intl|" + C.seq + "|c"), role: "现场球迷" },
      { name: personName(String(G.seed) + "|intl|" + C.seq + "|v"), role: "赛事志愿者" }
    ];
    var ev = addEvent(G, C, y, m, { kind: "intl", n: "东澜队" + resTxt + opp + "队 " + gf + ":" + ga + "（" + city + "国际邀请赛）", prov: row.name, place: city, scale: 2, tour: tour, cons: cons, npc: npc, extra: "比分 " + gf + ":" + ga });
    applyBoost(G, C, row.name, tour, cons);
    C.stat.intlN++;
    addNews(G, C, ev, { cat: "society", title: "国际邀请赛：" + city + "主场东澜队" + resTxt + opp + " " + gf + ":" + ga, sub: "普通球迷与志愿者成赛场主角，比赛日带动城市消费", body: ["在" + city + "举行的国际足球邀请赛中，东澜队" + resTxt + opp + "，比分 " + gf + ":" + ga + "。", "比赛日球场周边餐饮、住宿与文创消费升温，不少市民带着孩子到现场观赛。", "双方球员赛后交换球衣，赛事期间还安排了青少年足球交流活动。"], importance: 2, outlet: "mszk", facts: [{ k: "比分", v: gf + ":" + ga }, { k: "对手", v: opp }] });
    try { if (I && co && I.c[co.id]) I.c[co.id].rel = clamp(I.c[co.id].rel + 1, 0, 100); } catch (e2) { }
  }

  var FILM_P = ["长河", "山海", "星火", "归途", "春潮", "无声", "边城", "风起", "孤岛", "黎明", "故人", "最后一班", "秋收", "桥下", "灯火", "远山", "旧城", "少年"];
  var FILM_S = ["", "往事", "之下", "之歌", "行动", "时刻", "来信", "回声", "之约", "长夜", "如故", "不息", "的回响", "与海"];
  var BOOK_P = ["乡土", "城市", "大河", "数字", "山海", "边地", "工厂", "街巷", "校园", "日常", "中国", "记忆", "普通", "变革", "手艺", "食物"];
  var BOOK_S = ["中国的新生", "边缘笔记", "向东流", "时代札记", "新说", "纪事", "与工人", "里的烟火", "的春天", "观察", "的人", "与遗忘", "人的尊严", "中的乡村", "与时间", "的秘密"];
  var PUB = ["中枢人民出版社", "东澜文艺出版社", "青禾书社", "知行出版公司", "山海文艺出版社", "城市读本出版社"];

  function tickFilmBook(G, C, y, m, r) {
    /* 电影：每月 1~2 部 */
    var fn = 1 + (r() < 0.45 ? 1 : 0);
    for (var i = 0; i < fn; i++) {
      var title = FILM_P[Math.floor(r() * FILM_P.length)] + FILM_S[Math.floor(r() * FILM_S.length)];
      var dir = personName(String(G.seed) + "|dir|" + y + "|" + m + "|" + i);
      var act = personNames(String(G.seed) + "|act|" + y + "|" + m + "|" + i, 2);
      var box = Math.round((0.6 + r() * 5.4) * 100) / 100;
      var film = { id: "fm" + (++C.seq), y: y, m: m, title: title, dir: dir, cast: act, boxWan: Math.round(box * 10000) / 100, score: r1(6 + r() * 3.6) };
      C.works.films.push(film); C.stat.filmN++;
      var ev = addEvent(G, C, y, m, { kind: "film", n: "电影《" + title + "》上映：" + dir + "执导，首月票房约 " + film.boxWan + " 万元", prov: "", place: "全国院线", scale: 1 + (box > 3 ? 1 : 0), tour: 2, cons: r1(box * 0.6), npc: [{ name: dir, role: "导演" }, { name: act[0], role: "主演" }, { name: act[1] || personName(dir + "b"), role: "主演" }], extra: "评分 " + film.score });
      applyBoost(G, C, "", 0, 0);
      C.stat.consWan = r1(C.stat.consWan + box * 0.5);
      if (i === 0) addNews(G, C, ev, { cat: "society", title: "电影《" + title + "》上映：" + dir + "执导，讲述普通人的选择", sub: "首月票房约 " + film.boxWan + " 万元，观众口碑两极", body: ["电影《" + title + "》本月起在全国院线上映，由" + dir + "执导，" + act.join("、") + "主演。", "影片聚焦普通人的日常生活与选择，点映场观众讨论热烈，社交平台评分约 " + film.score + " 分。", "院线方面表示，中小成本现实题材影片正获得更多排片空间。"], importance: 1, outlet: "mszk", facts: [{ k: "导演", v: dir }, { k: "票房", v: film.boxWan + " 万元" }] });
    }
    /* 年度电影节：10 月 */
    if (m === 10 && C.works.films.length) {
      var yearFilms = C.works.films.filter(function (x) { return x.y === y; });
      var best = yearFilms.slice().sort(function (a, b) { return (b.score + b.boxWan * 0.2) - (a.score + a.boxWan * 0.2); })[0] || C.works.films[C.works.films.length - 1];
      var evF = addEvent(G, C, y, m, { kind: "film", n: "年度电影节闭幕：《" + best.title + "》获最佳影片，普通观众评审团参与评选", prov: "", place: "中京市", scale: 2, tour: 6, cons: 3, npc: [{ name: best.dir, role: "最佳导演" }, { name: (best.cast && best.cast[0]) || personName("f" + y), role: "最佳演员" }], extra: "最佳影片" });
      addNews(G, C, evF, { cat: "society", title: "年度电影节闭幕：《" + best.title + "》获最佳影片", sub: "由普通观众与影评人共同投票，中小成本影片受关注", body: ["年度电影节本月闭幕，《" + best.title + "》获得最佳影片，导演" + best.dir + "获最佳导演。", "本届电影节增设普通观众评审团，数百名市民参与观影与投票。", "多部现实题材影片获奖，业内认为这有助于鼓励创作关注普通人的生活。"], importance: 2, outlet: "mszk" });
      applyBoost(G, C, "", 6, 3);
    }
    /* 图书：每月 1~2 本 */
    var bn = 1 + (r() < 0.35 ? 1 : 0);
    for (var j = 0; j < bn; j++) {
      var bt = BOOK_P[Math.floor(r() * BOOK_P.length)] + BOOK_S[Math.floor(r() * BOOK_S.length)];
      var au = personName(String(G.seed) + "|au|" + y + "|" + m + "|" + j);
      var pb = PUB[Math.floor(r() * PUB.length)];
      var sales = Math.round((0.8 + r() * 6.2) * 100) / 100;
      var book = { id: "bk" + (++C.seq), y: y, m: m, title: bt, author: au, pub: pb, salesWan: sales };
      C.works.books.push(book); C.stat.bookN++;
      var evB = addEvent(G, C, y, m, { kind: "book", n: "《" + bt + "》出版：" + au + "著，" + pb + "发行，首月销量约 " + sales + " 万册", prov: "", place: "全国书店", scale: 1, tour: 1, cons: r1(sales * 0.4), npc: [{ name: au, role: "作者" }, { name: personName(String(G.seed) + "|ed|" + C.seq), role: "责任编辑" }] });
      if (j === 0) addNews(G, C, evB, { cat: "society", title: "《" + bt + "》出版：" + au + "记录普通人的真实生活", sub: "首月销量约 " + sales + " 万册，多地书店举办读者见面会", body: ["《" + bt + "》本月由" + pb + "出版，作者" + au + "历时数年走访写成。", "书中记录了大量普通劳动者、教师、医生与市民的日常生活。", "多地实体书店举办读书分享会，首月销量约 " + sales + " 万册。"], importance: 1, outlet: "mszk", facts: [{ k: "作者", v: au }, { k: "销量", v: sales + " 万册" }] });
    }
  }

  var FEST_N = ["城市文化节", "非遗展演周", "音乐节", "灯会庙会", "美食文化节", "读书节", "戏剧展演季", "民俗文化节"];
  function tickFest(G, C, y, m, r) {
    for (var i = 0; i < 2; i++) {
      var row = pickRow(G, r, function (x) { return /tourism|eco|agri/.test(String(x.trait || "")) || !!x.coastal; });
      if (!row) continue;
      var city = capOf(G, row.name);
      var nm = FEST_N[Math.floor(r() * FEST_N.length)];
      var scale = 1 + (r() < 0.45 ? 1 : 0);
      var tour = r1(5 + scale * 6 + r() * 4), cons = r1(1.5 + scale * 1.8 + r() * 1.2);
      var npc = [{ name: personName(String(G.seed) + "|fest|" + C.seq + "|a"), role: "非遗传承人" }, { name: personName(String(G.seed) + "|fest|" + C.seq + "|b"), role: "市集摊主" }];
      var ev = addEvent(G, C, y, m, { kind: "fest", n: city + nm + "开幕：非遗展演与市民市集带动文旅消费", prov: row.name, place: city, scale: scale, tour: tour, cons: cons, npc: npc });
      applyBoost(G, C, row.name, tour, cons);
      C.stat.festN++;
      addNews(G, C, ev, { cat: "local", title: city + "举办" + nm + "：市民与非遗传承人唱主角", sub: "预计吸引游客约 " + tour + " 万人次，带动餐饮住宿与文创消费", body: [city + "本月举办" + nm + "，非遗传承人、民间艺人与普通市民共同参与展演。", "活动设置市民市集与手作体验区，周边餐饮、住宿与景区预订量上升。", "主办方表示，将持续把文化节办成市民自己的节日，避免过度商业化。"], importance: scale >= 2 ? 2 : 1, facts: [{ k: "活动", v: nm }, { k: "游客", v: tour + " 万人次" }] });
    }
  }

  function tickTechExpo(G, C, y, m, r) {
    if (m === 5) {
      var row = pickRow(G, r, function (x) { return fin(x.gdp, 0) > 0 && (x.dims && x.dims.economy > 45); });
      var city = row ? capOf(G, row.name) : "中京市";
      var prov = row ? row.name : "";
      var expo = { y: y, m: m, city: city, prov: prov, n: "国际科技博览会", visitors: Math.round((18 + r() * 20) * 10) / 10 };
      C.works.expos.push(expo); C.stat.expoN++;
      var ev = addEvent(G, C, y, m, { kind: "expo", n: city + "国际科技博览会：约 " + expo.visitors + " 万人次参观，企业与高校集中展示新品", prov: prov, place: city, scale: 2, tour: r1(expo.visitors * 0.6), cons: r1(expo.visitors * 0.25), npc: [{ name: personName(String(G.seed) + "|exh|" + y), role: "参展工程师" }, { name: personName(String(G.seed) + "|exv|" + y), role: "参观市民" }] });
      applyBoost(G, C, prov, r1(expo.visitors * 0.6), r1(expo.visitors * 0.25));
      addNews(G, C, ev, { cat: "local", title: city + "国际科技博览会开幕：市民排队体验前沿科技", sub: "约 " + expo.visitors + " 万人次参观，高校与企业发布多项新品", body: [city + "国际科技博览会本月开幕，来自企业与高校的展台集中展示人工智能、机器人、新能源与生物医药等新品。", "不少普通市民带着孩子到现场体验，科普讲座与互动展区人气最旺。", "主办方表示，博览会同期举办成果对接会，推动科研团队与企业开展合作。"], importance: 2, facts: [{ k: "参观", v: expo.visitors + " 万人次" }] });
    }
    /* 重大科技成果发布：每 4 个月或概率触发 */
    if (m % 4 === 1 || r() < 0.18) {
      var ach = ["新一代大飞机完成取证并交付首家客户", "深海探测器完成万米海试并带回样本", "新型储能电池量产，成本下降三成", "创新药获批上市，用于治疗罕见病", "量子计算原型机算力刷新世界纪录", "高速列车新车型投入商业运营", "国产卫星导航系统精度进一步提升", "工业软件核心模块实现自主可控"][Math.floor(r() * 8)];
      var team = personName(String(G.seed) + "|tech|" + C.seq + "|a") + "团队";
      var tech = { id: "tc" + (++C.seq), y: y, m: m, n: ach, team: team };
      C.works.techs.push(tech); C.stat.techN++;
      var evT = addEvent(G, C, y, m, { kind: "tech", n: "重大科技成果发布：" + ach, prov: "", place: "中京市", scale: 2, tour: 0, cons: 0, npc: [{ name: team, role: "研发团队" }, { name: personName(String(G.seed) + "|tech|" + C.seq + "|b"), role: "一线青年科研人员" }] });
      try { if (HX.intlSim && HX.intlSim.ensure) { var I = HX.intlSim.ensure(G); if (I && I.own) I.own.tech = clamp(fin(I.own.tech, 60) + 0.2, 0, 100); } } catch (eI) { }
      addNews(G, C, evT, { cat: "society", title: "重大科技成果发布：" + ach, sub: "由" + team + "攻关完成，多名青年科研人员担纲", body: ["科研团队本月发布重大科技成果：" + ach + "。", "项目由" + team + "牵头攻关，一线青年科研人员承担了主要实验与工程任务。", "有关部门表示，将加快成果转化，让更多普通人从技术进步中受益。"], importance: 2, outlet: "hqss", facts: [{ k: "成果", v: ach }, { k: "团队", v: team }] });
    }
  }

  var PROJ_N = ["高速铁路新线", "跨江大桥", "大型水利枢纽", "民用机场改扩建", "三甲医院新院区", "职业教育园区", "城市轨道交通新线", "大型灌区改造", "科技产业园", "综合文化体育中心"];
  function tickProject(G, C, y, m, r) {
    if (r() > 0.45) return;
    var row = pickRow(G, r, function (x) { return fin(x.gdp, 0) > 0; });
    if (!row) return;
    var city = capOf(G, row.name);
    var pn = PROJ_N[Math.floor(r() * PROJ_N.length)];
    var inv = r1(8 + r() * 40);
    var proj = { id: "pj" + (++C.seq), y: y, m: m, n: city + pn, prov: row.name, inv: inv };
    C.works.projects.push(proj); C.stat.projN++;
    var ev = addEvent(G, C, y, m, { kind: "project", n: city + pn + "竣工仪式举行：总投资约 " + inv + " 亿元，建设者与市民代表共同剪彩", prov: row.name, place: city, scale: 2, tour: 3, cons: 2, npc: [{ name: personName(String(G.seed) + "|pj|" + C.seq + "|a"), role: "项目总工程师" }, { name: personName(String(G.seed) + "|pj|" + C.seq + "|b"), role: "一线施工人员" }, { name: personName(String(G.seed) + "|pj|" + C.seq + "|c"), role: "市民代表" }], extra: "投资 " + inv + " 亿元" });
    applyBoost(G, C, row.name, 3, 2);
    if (row.dims && typeof row.dims.economy === "number") row.dims.economy = Math.round(clamp(row.dims.economy + 0.25, 18, 90) * 10) / 10;
    addNews(G, C, ev, { cat: "local", title: city + pn + "竣工：建设者与市民代表共同剪彩", sub: "总投资约 " + inv + " 亿元，将改善出行、就医与公共服务条件", body: [city + pn + "本月举行竣工仪式，项目总投资约 " + inv + " 亿元。", "仪式没有安排过多领导讲话，一线施工人员、总工程师与周边市民代表共同剪彩。", "当地群众表示，项目投用后将缩短通勤时间、缓解就医与公共服务压力。"], importance: 2, facts: [{ k: "项目", v: pn }, { k: "投资", v: inv + " 亿元" }] });
  }

  /* 国际文化交流登记（由 HX.diplomacy 调用） */
  function intlExchange(G, o) {
    G = G || G_(); if (!G || !o) return null;
    var C = ensure(G);
    var y = fin(o.y, G.year), m = fin(o.m, G.month);
    var ev = addEvent(G, C, y, m, { kind: "exchange", n: "东澜与" + (o.country || "多国") + "举办" + (o.form || "文化交流") + "，文艺团体与市民广泛参与", prov: "", place: "多城", scale: 1, tour: 3, cons: 1.5, npc: [{ name: personName(String(G.seed) + "|exg|" + C.seq + "|a"), role: "文艺志愿者" }, { name: personName(String(G.seed) + "|exg|" + C.seq + "|b"), role: "参与市民" }] });
    C.stat.exchangeN++;
    return ev;
  }

  /* ============================================================
     四、查询与视图
     ============================================================ */
  function eventsOf(G, opt) {
    var C = ensure(G); if (!C) return [];
    var list = C.events.slice().reverse();
    if (opt && opt.kind) list = list.filter(function (x) { return x && x.kind === opt.kind; });
    if (opt && opt.limit) list = list.slice(0, opt.limit);
    return list;
  }
  function overviewOf(G) {
    G = G || G_; var C = ensure(G); if (!C) return null;
    var curYm = ymOf(fin(G.year, 0), fin(G.month, 1));
    var cur = C.events.filter(function (x) { return x && x.ym === curYm; });
    return {
      ym: C.ym, curN: cur.length, cur: cur, stat: { gamesN: C.stat.gamesN, leagueN: C.stat.leagueN, matchN: C.stat.matchN, filmN: C.stat.filmN, bookN: C.stat.bookN, expoN: C.stat.expoN, festN: C.stat.festN, techN: C.stat.techN, projN: C.stat.projN, intlN: C.stat.intlN, sportN: C.stat.sportN, exchangeN: C.stat.exchangeN, newsN: C.stat.newsN, tourWan: r1(C.stat.tourWan), consWan: r1(C.stat.consWan) },
      league: { y: C.league.y, round: C.league.round, champ: C.league.champ, lastChamp: C.league.lastChamp || "", clubs: C.league.clubs.slice(0, 16), scorers: C.league.scorers.slice(0, 8) },
      games: C.games && C.games.y ? { y: C.games.y, host: C.games.host, hostCity: C.games.hostCity || "", open: !!C.games.open, closed: !!C.games.closed, medals: (C.games.medals || []).slice(0, 8) } : null,
      works: { films: C.works.films.slice(-6).reverse(), books: C.works.books.slice(-6).reverse(), techs: C.works.techs.slice(-6).reverse(), expos: C.works.expos.slice(-4).reverse(), projects: C.works.projects.slice(-6).reverse() }
    };
  }
  function selfTest(G) {
    var flags = [];
    try {
      if (!G) return ["G 为空"];
      var C = ensure(G); if (!C) return ["HX.culture 未就绪"];
      if (C.events.length > 40) flags.push("活动超上限：" + C.events.length);
      if (C.log.length > 20) flags.push("日志超上限：" + C.log.length);
      ["films", "books", "techs", "expos", "projects"].forEach(function (k) { if (C.works[k].length > 12) flags.push(k + " 超上限：" + C.works[k].length); });
      if (C.league.clubs.length > 16) flags.push("俱乐部超上限：" + C.league.clubs.length);
      if (C.league.scorers.length > 12) flags.push("射手榜超上限：" + C.league.scorers.length);
      var seen = {};
      C.events.forEach(function (x) {
        if (!x || !x.id) { flags.push("活动缺 ID"); return; }
        if (seen[x.id]) flags.push("活动重复：" + x.id); seen[x.id] = 1;
        if (!(x.scale >= 1 && x.scale <= 3)) flags.push("规模越界：" + x.id);
        if (!(x.tour >= 0 && x.cons >= 0)) flags.push("带动量为负：" + x.id);
      });
    } catch (e) { flags.push("自检异常：" + (e && e.message || e)); }
    return flags;
  }

  /* ============================================================
     五、界面（G.screen === "culture"）
     ============================================================ */
  function injectCss() {
    if (root.document && root.document.getElementById("cu-css")) return;
    if (!root.document || !root.document.head) return;
    var st = root.document.createElement("style"); st.id = "cu-css";
    st.textContent = ""
      + ".cu-wrap{max-width:1120px;margin:0 auto;padding:0 2px}"
      + ".cu-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}"
      + ".cu-tab{min-height:44px;padding:0 14px;border:1px solid var(--line-2,#d8d2c4);border-radius:8px;background:var(--paper-2,#f7f3ea);color:var(--ink-2,#4a4438);font-size:13px;cursor:pointer}"
      + ".cu-tab.on{background:var(--ink,#2f2a22);color:var(--paper,#fffdf6);border-color:var(--ink,#2f2a22)}"
      + ".cu-panel{border:1px solid var(--line-2,#d8d2c4);border-radius:10px;background:var(--paper,#fffdf6);padding:12px;margin-bottom:10px}"
      + ".cu-h{font-size:14px;font-weight:600;margin:0 0 6px}"
      + ".cu-row{border:1px solid var(--line-2,#e3dccb);border-radius:8px;background:var(--paper-2,#fbf8f0);padding:9px 11px;margin-bottom:8px}"
      + ".cu-t{font-size:13.5px;font-weight:600;color:var(--ink,#2f2a22);line-height:1.5}"
      + ".cu-meta{font-size:12px;color:var(--ink-3,#6b6455);line-height:1.65;margin-top:3px}"
      + ".cu-badge{display:inline-block;padding:1px 6px;border-radius:6px;font-size:11px;background:var(--paper-3,#efe9dc);color:var(--ink-2,#4a4438);margin-right:4px}"
      + ".cu-badge.ok{background:#dcefe0;color:#25603a}.cu-badge.warn{background:#fbe9d7;color:#9a4a1e}"
      + ".cu-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}"
      + ".cu-kpi{border:1px solid var(--line-2,#d8d2c4);border-radius:8px;background:var(--paper,#fffdf6);padding:8px 10px}"
      + ".cu-kpi span{display:block;font-size:11px;color:var(--ink-3,#6b6455)}.cu-kpi b{display:block;font-size:15px;margin-top:3px}"
      + ".cu-tbl{width:100%;border-collapse:collapse;font-size:12px}"
      + ".cu-tbl th{text-align:left;padding:5px 6px;border-bottom:1px solid var(--line-2,#d8d2c4);color:var(--ink-3,#6b6455);white-space:nowrap}"
      + ".cu-tbl td{padding:5px 6px;border-bottom:1px dashed var(--line-2,#e3dccb)}"
      + ".cu-scroll{overflow-x:auto}"
      + ".cu-empty{font-size:12.5px;color:var(--ink-3,#6b6455);padding:8px 0}"
      + "@media (max-width:760px){.cu-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.cu-panel{padding:10px}}";
    (root.document.head || root.document.documentElement).appendChild(st);
  }
  function open(opts) {
    var G = G_(); if (!G || G.ended) return false;
    var C = ensure(G);
    if (opts && opts.tab) C.ui.tab = opts.tab;
    if (typeof root.openScreen === "function") root.openScreen("culture");
    else { G.screen = "culture"; if (typeof root.render === "function") root.render(); }
    return true;
  }
  function setTab(tab) {
    var G = G_(); if (!G) return; var C = ensure(G);
    C.ui.tab = tab;
    if (typeof root.render === "function") root.render();
  }
  function canBack() { return false; }
  function back() { return false; }
  function onPop() { if (typeof root.closeScreen === "function") root.closeScreen(); }

  function evRow(G, ev) {
    return '<div class="cu-row"><div class="cu-t"><span class="cu-badge">' + esc(ev.kindN) + '</span>' + esc(ev.n) + '</div>'
      + '<div class="cu-meta">' + esc(dateTxt(G, ev.y, ev.m) + " · " + (ev.place || ev.prov || "全国")) + (ev.scale >= 3 ? ' <span class="cu-badge warn">大型活动</span>' : "") + '</div>'
      + ((ev.npc && ev.npc.length) ? '<div class="cu-meta">参与：' + ev.npc.map(function (p) { return esc(p.name + "（" + p.role + "）"); }).join("；") + '</div>' : "")
      + ((ev.tour > 0 || ev.cons > 0) ? '<div class="cu-meta">带动：游客约 ' + ev.tour + " 万人次 · 消费约 " + ev.cons + " 亿元" + (ev.extra ? " · " + esc(ev.extra) : "") + '</div>' : (ev.extra ? '<div class="cu-meta">' + esc(ev.extra) + '</div>' : ""))
      + '</div>';
  }
  function eventsTab(G, C) {
    var o = overviewOf(G), st = o.stat;
    var h = '<div class="cu-kpis">'
      + '<div class="cu-kpi"><span>本月活动</span><b>' + o.curN + ' 场</b></div>'
      + '<div class="cu-kpi"><span>累计带动游客</span><b>' + st.tourWan + ' 万人次</b></div>'
      + '<div class="cu-kpi"><span>累计带动消费</span><b>' + st.consWan + ' 亿元</b></div>'
      + '<div class="cu-kpi"><span>活动新闻</span><b>' + st.newsN + ' 篇</b></div></div>';
    h += '<div class="cu-panel"><h3 class="cu-h">本月文体活动（' + esc(dateTxt(G, fin(G.year, 1), fin(G.month, 1))) + '）</h3>';
    if (!o.cur.length) h += '<div class="cu-empty">本月暂无活动记录，推进月份后自动生成。</div>';
    o.cur.forEach(function (ev) { h += evRow(G, ev); });
    h += '</div>';
    var recent = C.events.slice(-14).reverse();
    if (recent.length) {
      h += '<div class="cu-panel"><h3 class="cu-h">近期活动回顾</h3>' + recent.map(function (ev) { return '<div class="cu-meta">' + esc(dateTxt(G, ev.y, ev.m) + " · " + ev.kindN + " · " + ev.n) + '</div>'; }).join("") + '</div>';
    }
    return h;
  }
  function leagueTab(G, C) {
    var o = overviewOf(G), L = o.league, h = "";
    h += '<div class="cu-kpis">'
      + '<div class="cu-kpi"><span>联赛赛季 / 轮次</span><b>' + (L.y ? absOf(G, L.y) : "—") + " / " + L.round + '</b></div>'
      + '<div class="cu-kpi"><span>卫冕冠军</span><b>' + esc(L.champ || "赛季进行中") + '</b></div>'
      + '<div class="cu-kpi"><span>联赛累计场次</span><b>' + o.stat.matchN + '</b></div>'
      + '<div class="cu-kpi"><span>国际比赛 / 全运会</span><b>' + o.stat.intlN + " / " + o.stat.gamesN + '</b></div></div>';
    h += '<div class="cu-panel"><h3 class="cu-h">城市足球联赛积分榜（16 城 · 主客场 8 轮）</h3><div class="cu-scroll"><table class="cu-tbl"><thead><tr><th>名次</th><th>俱乐部</th><th>赛</th><th>胜</th><th>平</th><th>负</th><th>进/失</th><th>积分</th></tr></thead><tbody>';
    L.clubs.forEach(function (c, i) {
      h += '<tr><td>' + (i + 1) + '</td><td>' + esc(c.name) + '</td><td>' + c.played + '</td><td>' + c.w + '</td><td>' + c.d + '</td><td>' + c.l + '</td><td>' + c.gf + "/" + c.ga + '</td><td><b>' + c.pts + '</b></td></tr>';
    });
    if (!L.clubs.length) h += '<tr><td colspan="8">赛季尚未开始（每年 3 月开幕）</td></tr>';
    h += '</tbody></table></div></div>';
    if (L.scorers.length) {
      h += '<div class="cu-panel"><h3 class="cu-h">射手榜</h3>' + L.scorers.map(function (s, i) { return '<div class="cu-meta">' + (i + 1) + ". " + esc(s.name) + "（" + esc(s.club) + "）· " + s.goals + " 球</div>"; }).join("") + '</div>';
    }
    var g = o.games;
    h += '<div class="cu-panel"><h3 class="cu-h">全国运动会（四年一届）</h3>';
    if (g) {
      h += '<div class="cu-meta">' + esc(absOf(G, g.y) + " 年 · 主办：" + g.host + "（" + g.hostCity + "）· " + (g.closed ? "已闭幕" : "进行中")) + '</div>'
        + '<div class="cu-scroll"><table class="cu-tbl"><thead><tr><th>名次</th><th>代表团</th><th>金</th><th>银</th><th>铜</th></tr></thead><tbody>'
        + g.medals.map(function (m, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(m.prov) + '</td><td>' + m.g + '</td><td>' + m.s + '</td><td>' + m.b + '</td></tr>'; }).join("")
        + '</tbody></table></div>';
    } else h += '<div class="cu-empty">全国运动会四年一届（开局年及之后每四年举办，9 月开幕、10 月闭幕）。</div>';
    h += '</div>';
    var intls = eventsOf(G, { kind: "intl", limit: 6 });
    if (intls.length) h += '<div class="cu-panel"><h3 class="cu-h">国际比赛</h3>' + intls.map(function (ev) { return '<div class="cu-meta">' + esc(dateTxt(G, ev.y, ev.m) + " · " + ev.n) + '</div>'; }).join("") + '</div>';
    return h;
  }
  function mediaTab(G, C) {
    var o = overviewOf(G), w = o.works, st = o.stat, h = "";
    h += '<div class="cu-kpis">'
      + '<div class="cu-kpi"><span>电影 / 出版</span><b>' + st.filmN + " 部 / " + st.bookN + ' 册</b></div>'
      + '<div class="cu-kpi"><span>文化节庆</span><b>' + st.festN + ' 场</b></div>'
      + '<div class="cu-kpi"><span>科技展览</span><b>' + st.expoN + ' 届</b></div>'
      + '<div class="cu-kpi"><span>国际文化交流</span><b>' + st.exchangeN + ' 场</b></div></div>';
    h += '<div class="cu-panel"><h3 class="cu-h">近期上映电影</h3>' + (w.films.length ? w.films.map(function (f) { return '<div class="cu-row"><div class="cu-t">《' + esc(f.title) + '》</div><div class="cu-meta">' + esc(f.dir + " 执导 · 主演 " + (f.cast || []).join("、") + " · 首月票房约 " + f.boxWan + " 万元 · 评分 " + f.score) + '</div></div>'; }).join("") : '<div class="cu-empty">暂无影片记录。</div>') + '</div>';
    h += '<div class="cu-panel"><h3 class="cu-h">新书出版</h3>' + (w.books.length ? w.books.map(function (b) { return '<div class="cu-row"><div class="cu-t">《' + esc(b.title) + '》</div><div class="cu-meta">' + esc(b.author + " 著 · " + b.pub + " · 首月销量约 " + b.salesWan + " 万册") + '</div></div>'; }).join("") : '<div class="cu-empty">暂无新书记录。</div>') + '</div>';
    h += '<div class="cu-panel"><h3 class="cu-h">城市文化节庆</h3>' + (eventsOf(G, { kind: "fest", limit: 6 }).map(function (ev) { return '<div class="cu-meta">' + esc(dateTxt(G, ev.y, ev.m) + " · " + ev.n) + '</div>'; }).join("") || '<div class="cu-empty">暂无节庆记录。</div>') + '</div>';
    return h;
  }
  function techTab(G, C) {
    var o = overviewOf(G), w = o.works, st = o.stat, h = "";
    h += '<div class="cu-kpis">'
      + '<div class="cu-kpi"><span>重大科技成果</span><b>' + st.techN + ' 项</b></div>'
      + '<div class="cu-kpi"><span>科技展览</span><b>' + st.expoN + ' 届</b></div>'
      + '<div class="cu-kpi"><span>大型工程竣工</span><b>' + st.projN + ' 个</b></div>'
      + '<div class="cu-kpi"><span>累计带动游客 / 消费</span><b>' + st.tourWan + " 万 / " + st.consWan + ' 亿</b></div></div>';
    h += '<div class="cu-panel"><h3 class="cu-h">重大科技成果发布</h3>' + (w.techs.length ? w.techs.map(function (t) { return '<div class="cu-row"><div class="cu-t">' + esc(t.n) + '</div><div class="cu-meta">' + esc(dateTxt(G, t.y, t.m) + " · " + t.team) + '</div></div>'; }).join("") : '<div class="cu-empty">暂无成果记录。</div>') + '</div>';
    h += '<div class="cu-panel"><h3 class="cu-h">科技展览</h3>' + (w.expos.length ? w.expos.map(function (e) { return '<div class="cu-row"><div class="cu-t">' + esc(e.city + e.n + "（" + absOf(G, e.y) + " 年）") + '</div><div class="cu-meta">参观约 ' + e.visitors + ' 万人次 · 普通市民与学生成为参观主体</div></div>'; }).join("") : '<div class="cu-empty">暂无展览记录。</div>') + '</div>';
    h += '<div class="cu-panel"><h3 class="cu-h">大型工程竣工仪式</h3>' + (w.projects.length ? w.projects.map(function (p) { return '<div class="cu-row"><div class="cu-t">' + esc(p.n) + '</div><div class="cu-meta">' + esc(dateTxt(G, p.y, p.m) + " · " + p.prov + " · 总投资约 " + p.inv + " 亿元 · 建设者与市民代表共同剪彩") + '</div></div>'; }).join("") : '<div class="cu-empty">暂无竣工工程记录。</div>') + '</div>';
    return h;
  }
  function screenHtml() {
    var G = G_(); if (!G) return "";
    injectCss();
    var C = ensure(G);
    var top = (typeof root.screenTop === "function")
      ? root.screenTop("文化体育与社会活动", "文体活动 · 赛事与联赛 · 影视出版 · 科技与工程", '<button class="icon-btn" onclick="closeScreen()">返回</button>')
      : "";
    var tabs = [["events", "文体活动"], ["league", "赛事与联赛"], ["media", "影视出版"], ["tech", "科技与工程"]];
    var body = '<div class="cu-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="cu-tab' + (C.ui.tab === t[0] ? " on" : "") + '" role="tab" aria-selected="' + (C.ui.tab === t[0]) + '" onclick="HX.culture.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + "</div>";
    if (C.ui.tab === "league") body += leagueTab(G, C);
    else if (C.ui.tab === "media") body += mediaTab(G, C);
    else if (C.ui.tab === "tech") body += techTab(G, C);
    else body += eventsTab(G, C);
    return '<div class="screen"><div class="screen-in">' + top + '<div class="screen-body"><div class="cu-wrap">' + body + "</div></div></div></div>";
  }

  /* ============================================================
     六、调度（HX.wtime provider）
     ============================================================ */
  function buildYearTasks(Y, out) {
    var wt = root.HX && root.HX.wtime; if (!wt || !wt.ms) return;
    var ms = wt.ms;
    for (var m = 1; m <= 12; m++) {
      (function (mm) {
        out.push({
          key: "cul:month:" + Y + ":" + mm, at: ms(Y, mm, 6, 6, 0),
          label: Y + "年" + mm + "月文化体育与社会活动",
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

  HX.culture = {
    ensure: ensure, monthTick: monthTick, eventsOf: eventsOf, overviewOf: overviewOf,
    intlExchange: intlExchange, personName: personName,
    open: open, setTab: setTab, canBack: canBack, back: back, onPop: onPop, screenHtml: screenHtml,
    selfTest: selfTest, KIND_N: KIND_N,
    _buildLeague: buildLeague, _playRound: playRound, _applyBoost: applyBoost
  };

  try { if (root.HX.wtime) registerProviders(); } catch (eR) { }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
