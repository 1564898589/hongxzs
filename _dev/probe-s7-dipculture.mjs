// 世界生态升级 阶段七 专探针：外交与国际动态 HX.diplomacy + 文化体育与社会活动 HX.culture
// A 模块结构 · D 国际动态十类/领导人更替/外汇/新闻政策/权限参与/界面 · C 十类活动/联赛/全运会/NPC/带动/界面 · H 存档 · K 异常
// 运行：node _dev/_run_with_srv.mjs _dev/probe-s7-dipculture.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s7-dipculture.json
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 900) : "")); }
    details[name] = { ok: !!cond, info };
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A. 模块结构 ----
  const a = await page.eval(`(function(){try{
    var hasD=!!(window.HX&&HX.diplomacy), hasC=!!(window.HX&&HX.culture);
    if(!hasD||!hasC) return {hasD:hasD, hasC:hasC};
    var D=HX.diplomacy.ensure(G), C=HX.culture.ensure(G);
    return {hasD:hasD, hasC:hasC, cats:HX.diplomacy.CAT_ORDER.length, catN:Object.keys(HX.diplomacy.CAT_N).length,
      dFlags:HX.diplomacy.selfTest(G), cFlags:HX.culture.selfTest(G),
      inWsim:!!(G.wsim&&G.wsim.dip&&G.wsim.culture), fx0:D.fx.v, kinds:Object.keys(HX.culture.KIND_N).length,
      regD:HX.wtime.ensure(G).provs!==undefined};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("A1 模块与结构：HX.diplomacy / HX.culture 就绪，国际动态九类与十项活动体系齐备，状态存 G.wsim 且自检零告警",
    a.hasD && a.hasC && a.cats === 9 && a.catN === 9 && a.dFlags && a.dFlags.length === 0 && a.cFlags && a.cFlags.length === 0 && a.inWsim && a.fx0 === 100 && a.kinds >= 10, a);

  // ---- D. 外交与国际动态：24 个月真实推进 ----
  const d1 = await page.eval(`(function(){try{
    G.energy=100;
    var t0=performance.now(); var err=null;
    try{ for(var i=0;i<24;i++){ if(G.queue&&G.queue.length)G.queue=[]; G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); } }catch(e){ err=String(e&&e.stack||e); }
    var ms=Math.round(performance.now()-t0);
    var D=HX.diplomacy.ensure(G);
    var kinds={}; D.feed.forEach(function(x){ kinds[x.k]=(kinds[x.k]||0)+1; });
    var news=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('dip:')===0;});
    var newsAct=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('dipact:')===0;});
    var withNews=D.feed.filter(function(x){return x.newsId;}).length;
    return {err:err, ms:ms, stat:D.stat, kinds:kinds, feedN:D.feed.length, fx:D.fx.v, histN:D.fx.hist.length,
      newsN:news.length, withNews:withNews, flags:HX.diplomacy.selfTest(G), errs:HX.wtime.ensure(G).errs.length, ym:D.ym, expYm:G.year*12+G.month};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("D1 国际动态月度推进（24 个月）：十类动态按真实国家状态生成（访问/会议/贸易/投资/经济/科技/冲突/文化均出现），新闻落库，动态与汇率历史有界，自检零告警、时钟零异常",
    !d1.err && d1.stat.tradeN >= 24 && d1.stat.visitN >= 2 && d1.stat.summitN >= 8 && d1.stat.investN >= 4 && d1.stat.econN >= 4 && d1.stat.techN >= 3 && d1.stat.cultN >= 3
    && d1.stat.conflictN >= 1 && d1.feedN <= 30 && d1.histN <= 24 && d1.fx >= 70 && d1.fx <= 130 && d1.newsN >= 10 && d1.withNews >= 10
    && d1.flags.length === 0 && d1.errs === 0 && d1.ms < 20000, d1);

  // ---- D2 外国领导人更替（真实变化检测） ----
  const d2 = await page.eval(`(function(){try{
    var I=HX.intlSim.ensure(G), C=HX.intlSim.C;
    var D=HX.diplomacy.ensure(G);
    var co=C[0], c=I.c[co.id];
    var old=c.lead;
    c.lead='新任测试领导人';
    if(G.queue&&G.queue.length)G.queue=[];
    G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi();
    var hit=D.feed.filter(function(x){return x.k==='leader'&&x.title.indexOf(co.name)>=0;}).slice(-1)[0];
    var seen=D.seenLead[co.id];
    return {co:co.name, old:old, seen:seen, title:hit?hit.title:'', sub:hit?hit.sub:'', facts:hit?hit.facts:null, leaderN:D.stat.leaderN};
  }catch(e){return {err:String(e)};}})()`);
  rec("D2 外国领导人更替：国家元首/政府首脑真实换人时生成更替动态（新旧领导人、政策取向、双边关系），并同步已见领导人记录",
    !d2.err && /领导人更替/.test(d2.title || "") && d2.seen === "新任测试领导人" && d2.facts && d2.facts.length >= 2 && d2.leaderN >= 1, d2);

  // ---- D3 外汇指数与国内经济传导 ----
  const d3 = await page.eval(`(function(){try{
    var D=HX.diplomacy.ensure(G);
    var hist0=D.fx.hist.length, v0=D.fx.v;
    if(G.queue&&G.queue.length)G.queue=[];
    G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi();
    var v1=D.fx.v, hist1=D.fx.hist.length;
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var coastal=rows.filter(function(x){return x.coastal||/port_trade|coastal_mfg/.test(String(x.trait||''));});
    var row=coastal[0]||rows[0];
    var g0=row.gdp, dim0=row.dims?row.dims.economy:0, stat0=D.stat.tourWan||0;
    var touched=HX.diplomacy._applyProvEcon(G,-0.05,'fx');
    var g1=row.gdp, dim1=row.dims?row.dims.economy:0;
    var tr=HX.diplomacy.fxTrend(D);
    var lastYm=D.fx.hist.length?D.fx.hist[D.fx.hist.length-1].ym:0;
    return {v0:v0, v1:v1, hist0:hist0, hist1:hist1, touched:touched, coastalN:coastal.length, g0:g0, g1:g1, dim0:dim0, dim1:dim1,
      trTxt:tr.txt, trD:tr.d, inRange:D.fx.v>=70&&D.fx.v<=130, lastYm:lastYm, curYm:G.year*12+G.month, dYm:D.ym};
  }catch(e){return {err:String(e)};}})()`);
  rec("D3 外汇变化：汇率指数逐月推导（历史有界增长、数值在 70–130），贬值传导至沿海贸易省份 GDP 与经济面下降，趋势判定正确",
    !d3.err && d3.hist1 >= 1 && d3.hist1 <= 24 && d3.lastYm === d3.dYm && d3.v1 !== d3.v0 && d3.inRange && d3.coastalN >= 1 && d3.touched >= 1 && d3.g1 < d3.g0 && d3.dim1 < d3.dim0 && !!d3.trTxt, d3);

  // ---- D4 外交事件影响政策（进入政府议题） ----
  const d4 = await page.eval(`(function(){try{
    var D=HX.diplomacy.ensure(G);
    var S=HX.gov.ensure(G);
    var before=(S.pending||[]).filter(function(x){return x&&x.by==='国际动态';}).length;
    D.lastPolicyYm=-99;
    var ok=HX.diplomacy._pushPolicy(G,D,G.year,G.month,G.year*12+G.month,'研究应对外部经济金融波动，稳外贸稳外资');
    var after=(S.pending||[]).filter(function(x){return x&&x.by==='国际动态';}).length;
    var pd=(S.pending||[]).filter(function(x){return x&&x.by==='国际动态';})[0]||null;
    return {before:before, ok:ok, after:after, text:pd&&pd.text, level:pd&&pd.level, status:pd&&pd.status, policyN:D.stat.policyN};
  }catch(e){return {err:String(e)};}})()`);
  rec("D4 外交影响政策：重大外部经济金融动态推入政务院会议议题（待上会、国家层、国际动态来源），与政府运转系统联动",
    !d4.err && d4.ok && d4.after > d4.before && d4.level === "nation" && d4.status === "待上会" && /外部经济|外贸/.test(d4.text || "") && d4.policyN >= 1, d4);

  // ---- D5 玩家按职务权限参与 ----
  const d5 = await page.eval(`(function(){try{
    var D=HX.diplomacy.ensure(G);
    var ev=null;
    for(var i=D.feed.length-1;i>=0;i--){ if(D.feed[i]&&D.feed[i].k==='summit'&&!D.feed[i].acted){ ev=D.feed[i]; break; } }
    if(!ev) ev=D.feed[D.feed.length-1];
    var bak={rank:G.rank, energy:G.energy, p2:JSON.parse(JSON.stringify(G.place2||{}))};
    G.rank=0; G.energy=100;
    var low=HX.diplomacy.actsFor(G,ev).filter(function(x){return x.k==='attend';})[0];
    var lowAct=HX.diplomacy.act(G,ev.id,'attend');
    G.rank=8; G.place2={prov:(G.place2&&G.place2.prov)||'', city:'', county:'', town:''};
    var I=HX.intlSim.ensure(G), pr0=I.own.prestige;
    var e0=G.energy;
    var acts=HX.diplomacy.actsFor(G,ev).map(function(x){return x.k+':'+(x.ok?'1':'0');});
    var r=HX.diplomacy.act(G,ev.id,'attend');
    var pr1=I.own.prestige, e1=G.energy;
    var r2=HX.diplomacy.act(G,ev.id,'attend');
    var newsAct=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey==='dipact:'+ev.id;}).length;
    G.rank=bak.rank; G.energy=bak.energy; G.place2=bak.p2;
    return {evId:ev.id, evK:ev.k, lowOk:low&&low.ok, lowWhy:low&&low.why, lowActOk:lowAct.ok, lowMsg:lowAct.msg, acts:acts,
      rOk:r.ok, rMsg:r.msg, eDelta:e0-e1, pr0:pr0, pr1:pr1, repeatOk:r2.ok, repeatMsg:r2.msg, acted:ev.acted, newsAct:newsAct, actsN:D.stat.actsN};
  }catch(e){return {err:String(e)};}})()`);
  rec("D5 玩家按职务权限参与：乡镇级不可出席国际会议（提示需省级以上），省级以上可出席并发言（耗 2 精力、威望与政绩上升、发新闻、不可重复）",
    !d5.err && d5.lowOk === false && /省级/.test(d5.lowWhy || "") && d5.lowActOk === false && d5.rOk && d5.eDelta === 2 && d5.pr1 > d5.pr0 && d5.acted === 'attend' && d5.repeatOk === false && d5.newsAct >= 1, d5);

  // ---- C. 文化体育与社会活动：14 个月真实推进（含联赛整季 + 全运会） ----
  const c1 = await page.eval(`(function(){try{
    G.energy=100;
    var Cb=HX.culture.ensure(G), base={};
    Object.keys(Cb.stat).forEach(function(k){ base[k]=Cb.stat[k]; });
    var t0=performance.now(); var err=null;
    try{ for(var i=0;i<14;i++){ if(G.queue&&G.queue.length)G.queue=[]; G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); } }catch(e){ err=String(e&&e.stack||e); }
    var ms=Math.round(performance.now()-t0);
    var C=HX.culture.ensure(G);
    var kinds={}; C.events.forEach(function(x){ kinds[x.kind]=(kinds[x.kind]||0)+1; });
    var news=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('cul:')===0;});
    var L=C.league;
    var ptsOk=L.clubs.every(function(c){return c.pts===c.w*3+c.d&&c.played===c.w+c.d+c.l;});
    var sorted=L.clubs.every(function(c,i){ if(i===0)return true; var p=L.clubs[i-1]; return p.pts>c.pts||(p.pts===c.pts&&(p.gf-p.ga)>=(c.gf-c.ga)); });
    var G1=C.games;
    var medOk=G1.medals&&G1.medals.length===32&&G1.medals.every(function(m,i){ if(i===0)return true; return G1.medals[i-1].g>=m.g; });
    var dstat={}; Object.keys(C.stat).forEach(function(k){ dstat[k]=Math.round((C.stat[k]-fin(base[k],0))*10)/10; });
    function fin(v,d){return (v===undefined||v===null||isNaN(v))?d:+v;}
    return {err:err, ms:ms, stat:dstat, statAll:C.stat, kinds:kinds, evN:C.events.length, newsN:news.length, flags:HX.culture.selfTest(G),
      errs:HX.wtime.ensure(G).errs.length, league:{y:L.y, round:L.round, clubs:L.clubs.length, champ:L.champ, lastChamp:L.lastChamp||"", scorers:L.scorers.length, ptsOk:ptsOk, sorted:sorted},
      games:{y:G1.y, host:G1.host, open:G1.open, closed:G1.closed, medN:(G1.medals||[]).length, medOk:medOk},
      works:{films:C.works.films.length, books:C.works.books.length, techs:C.works.techs.length, expos:C.works.expos.length, projects:C.works.projects.length}};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("C1 文体活动月度推进（14 个月）：十类活动全部出现（体育赛事/足球联赛/全运会/国际比赛/电影/图书/科技展览/文化节/科技成果/工程竣工），联赛整季积分与排名正确，全运会 32 省奖牌榜有序，新闻入地方/社会/文化频道，台账有界、0 异常",
    !c1.err && c1.stat.sportN >= 20 && c1.stat.leagueN >= 9 && c1.stat.matchN >= 60 && c1.stat.intlN >= 4 && c1.stat.filmN >= 14 && c1.stat.bookN >= 14
    && c1.stat.expoN >= 1 && c1.stat.festN >= 20 && c1.stat.techN >= 3 && c1.stat.projN >= 3
    && c1.league.clubs === 16 && c1.league.scorers >= 3 && c1.league.ptsOk && c1.league.sorted && (c1.league.champ || c1.league.lastChamp)
    && c1.games.open && c1.games.closed && c1.games.medN === 32 && c1.games.medOk && c1.evN <= 40 && c1.newsN >= 15
    && c1.works.films >= 6 && c1.works.books >= 6 && c1.works.projects >= 3 && c1.flags.length === 0 && c1.errs === 0 && c1.ms < 25000, c1);

  // ---- C2 NPC 普通人是参与主体 ----
  const c2 = await page.eval(`(function(){try{
    var C=HX.culture.ensure(G);
    var roles={}, npcEv=0, allNpc=0, polN=0;
    C.events.forEach(function(ev){
      var np=ev.npc||[];
      if(np.length>=2) npcEv++;
      np.forEach(function(p){ allNpc++; roles[p.role]=(roles[p.role]||0)+1; if(/主席|书记|省长|市长|县长|镇长|部长|总理/.test(p.role)) polN++; });
    });
    var kindsWithNpc={}; C.events.forEach(function(ev){ if((ev.npc||[]).length) kindsWithNpc[ev.kind]=1; });
    return {npcEv:npcEv, allNpc:allNpc, polN:polN, roles:roles, kinds:Object.keys(kindsWithNpc), roleN:Object.keys(roles).length};
  }catch(e){return {err:String(e)};}})()`);
  rec("C2 普通 NPC 是参与主体：活动记录选手/志愿者/导演/演员/作者/工程师/建设者/市民/球迷等普通角色，无政治人物挂名，覆盖体育/文化/影视/出版/科技/工程各类活动",
    !c2.err && c2.npcEv >= 15 && c2.allNpc >= 30 && c2.polN === 0 && c2.roleN >= 8 && c2.kinds.length >= 7, c2);

  // ---- C3 带动旅游/消费/城市建设与地方新闻 ----
  const c3 = await page.eval(`(function(){try{
    var C=HX.culture.ensure(G);
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var row=rows[0];
    var liv0=row.dims?row.dims.livelihood:0, eco0=row.dims?row.dims.economy:0, tour0=C.stat.tourWan, cons0=C.stat.consWan;
    HX.culture._applyBoost(G,C,row.name,30,12);
    var liv1=row.dims?row.dims.livelihood:0, eco1=row.dims?row.dims.economy:0;
    var locals=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('cul:')===0&&(x.cat==='local'||x.cat==='society');}).length;
    var big=C.events.filter(function(e){return e.scale>=2&&e.tour>0;}).length;
    return {liv0:liv0, liv1:liv1, eco0:eco0, eco1:eco1, tour0:tour0, tour1:C.stat.tourWan, cons0:cons0, cons1:C.stat.consWan, locals:locals, big:big};
  }catch(e){return {err:String(e)};}})()`);
  rec("C3 带动旅游消费与地方新闻：活动按规模给所在省民生与经济面带来正向增量并计入累计带动（游客/消费），地方与社会新闻覆盖文体活动",
    !c3.err && c3.liv1 > c3.liv0 && c3.eco1 > c3.eco0 && c3.tour1 > c3.tour0 && c3.cons1 > c3.cons0 && c3.locals >= 10 && c3.big >= 10, c3);

  // ---- C4 国际比赛 + 国际文化交流登记 ----
  const c4 = await page.eval(`(function(){try{
    var C=HX.culture.ensure(G);
    var intl=C.events.filter(function(e){return e.kind==='intl';});
    var logHas=(C.log||[]).some(function(x){return /国际比赛/.test(x.t)&&/东澜队.*\d+:\d+/.test(x.t);});
    var ev=HX.culture.intlExchange(G,{country:'测试国',form:'文化年',y:G.year,m:G.month});
    var has=!!ev&&ev.kind==='exchange';
    return {intlN:C.stat.intlN, evIntlN:intl.length, sample:intl.slice(-1)[0]||null, logHas:logHas, has:has, exchangeN:C.stat.exchangeN, selfTest:HX.culture.selfTest(G)};
  }catch(e){return {err:String(e)};}})()`);
  rec("C4 国际比赛与国际文化交流：国家队与外国队比赛按比分生成并带动主办城市消费；国际文化交流登记进活动体系（kind=exchange）",
    !c4.err && c4.intlN >= 4 && (c4.logHas || (c4.sample && /比分/.test(c4.sample.extra || ""))) && c4.has && c4.exchangeN >= 1 && c4.selfTest.length === 0, c4);

  // ---- H. 存档往返 ----
  const h = await page.eval(`(function(){try{
    var txt=grabSaveText(G)||''; var o=JSON.parse(txt);
    try{ if(typeof inflateSave==='function') inflateSave(o); }catch(e){}
    var d=o.wsim&&o.wsim.dip, c=o.wsim&&o.wsim.culture;
    var txt2=grabSaveText(G)||'';
    return {len:txt.length, hasD:!!d, hasC:!!c, feedN:d?d.feed.length:-1, fxN:d?d.fx.hist.length:-1, evN:c?c.events.length:-1, clubs:c?c.league.clubs.length:-1,
      same:txt===txt2, dFlags:HX.diplomacy.selfTest(G), cFlags:HX.culture.selfTest(G)};
  }catch(e){return {err:String(e)};}})()`);
  rec("H1 存档往返：G.wsim.dip / G.wsim.culture 随档保存（动态/汇率/活动/俱乐部齐全），同档两次写盘一致，自检零告警，体量可控",
    !h.err && h.hasD && h.hasC && h.feedN >= 5 && h.fxN >= 6 && h.evN >= 20 && h.clubs === 16 && h.same && h.dFlags.length === 0 && h.cFlags.length === 0 && h.len < 6500000, h);

  // ---- I. 界面 1440 / 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(250);
  const ui = await page.eval(`(function(){try{
    var r={};
    G.screen=null; render();
    r.navDip=document.body.innerText.indexOf('国际动态')>=0;
    r.navCul=document.body.innerText.indexOf('文化体育')>=0;
    HX.diplomacy.open();
    r.dWrap=!!document.querySelector('.dp-wrap'); r.dTabs=document.querySelectorAll('.dp-tab').length;
    r.dRows=document.querySelectorAll('.dp-row').length;
    r.dSw=document.documentElement.scrollWidth; r.iw=window.innerWidth;
    HX.diplomacy.setTab('summary'); r.dSw2=document.documentElement.scrollWidth;
    r.dTbl=document.querySelectorAll('.dp-tbl tbody tr').length;
    HX.diplomacy.setTab('fx'); r.dSw3=document.documentElement.scrollWidth;
    HX.diplomacy.setTab('feed');
    var dBtns=[].slice.call(document.querySelectorAll('.dp-tab,.dp-btn'));
    r.dMinH=dBtns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    HX.culture.open();
    r.cWrap=!!document.querySelector('.cu-wrap'); r.cTabs=document.querySelectorAll('.cu-tab').length;
    r.cRows=document.querySelectorAll('.cu-row').length;
    r.cSw=document.documentElement.scrollWidth;
    HX.culture.setTab('league'); r.cSw2=document.documentElement.scrollWidth;
    r.cTbl=document.querySelectorAll('.cu-tbl tbody tr').length;
    HX.culture.setTab('media'); r.cSw3=document.documentElement.scrollWidth;
    HX.culture.setTab('tech'); r.cSw4=document.documentElement.scrollWidth;
    r.cTech=document.querySelector('.cu-wrap')?document.querySelector('.cu-wrap').textContent.indexOf('重大科技成果')>=0:false;
    HX.culture.setTab('events');
    var cBtns=[].slice.call(document.querySelectorAll('.cu-tab'));
    r.cMinH=cBtns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.dCanBack=HX.diplomacy.canBack(); r.cCanBack=HX.culture.canBack();
    return r;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  try { await page.shot("_dev/shots/s7-dip-desktop.png"); } catch (e) { }
  rec("I1 桌面 1440 国际动态屏：导航入口存在、3 标签、动态列表/国家关系表/汇率走势均渲染、无横向溢出、触控≥44px；返回栈顶层不可回退",
    !ui.err && ui.navDip && ui.navCul && ui.dWrap && ui.dTabs === 3 && ui.dRows >= 1 && ui.dTbl >= 5 && ui.dSw <= ui.iw + 1 && ui.dSw2 <= ui.iw + 1 && ui.dSw3 <= ui.iw + 1 && ui.dMinH >= 43 && ui.dCanBack === false, ui);

  rec("I2 桌面 1440 文化体育屏：4 标签、活动列表/联赛积分榜（16 队）/影视出版/科技与工程均渲染、无横向溢出、触控≥44px",
    !ui.err && ui.cWrap && ui.cTabs === 4 && ui.cRows >= 1 && ui.cTbl >= 16 && ui.cSw <= ui.iw + 1 && ui.cSw2 <= ui.iw + 1 && ui.cSw3 <= ui.iw + 1 && ui.cSw4 <= ui.iw + 1 && ui.cTech && ui.cMinH >= 43 && ui.cCanBack === false, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const mob = await page.eval(`(function(){try{
    var r={};
    HX.diplomacy.open(); r.d1=document.documentElement.scrollWidth;
    HX.diplomacy.setTab('summary'); r.d2=document.documentElement.scrollWidth;
    HX.diplomacy.setTab('fx'); r.d3=document.documentElement.scrollWidth;
    HX.culture.open(); r.c1=document.documentElement.scrollWidth;
    HX.culture.setTab('league'); r.c2=document.documentElement.scrollWidth;
    HX.culture.setTab('media'); r.c3=document.documentElement.scrollWidth;
    HX.culture.setTab('tech'); r.c4=document.documentElement.scrollWidth;
    HX.culture.setTab('events'); HX.diplomacy.open({tab:'feed'});
    var btns=[].slice.call(document.querySelectorAll('.dp-tab,.cu-tab,.dp-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  }catch(e){return {err:String(e)};}})()`);
  await sleep(200);
  try { await page.shot("_dev/shots/s7-culture-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("I3 手机 390：国际动态三标签与文化体育四标签均无横向溢出、触控按钮 ≥44px",
    !mob.err && mob.d1 <= 391 && mob.d2 <= 391 && mob.d3 <= 391 && mob.c1 <= 391 && mob.c2 <= 391 && mob.c3 <= 391 && mob.c4 <= 391 && mob.minH >= 43, mob);

  // ---- J. 性能：快进 3 年（不漏月度任务、有界） ----
  const j = await page.eval(`(function(){try{
    G.energy=100;
    var D0=HX.diplomacy.ensure(G), C0=HX.culture.ensure(G);
    var n0=D0.stat.tradeN, e0=C0.stat.filmN, y0=G.year;
    try{ if(typeof simRunYears==='function') simRunYears(3,{}); }catch(e){ return {err:String(e&&e.stack||e)}; }
    var D=HX.diplomacy.ensure(G), C=HX.culture.ensure(G);
    return {y0:y0, y:G.year, n0:n0, e0:e0, tradeN:D.stat.tradeN, filmN:C.stat.filmN, feedN:D.feed.length, histN:D.fx.hist.length, evN:C.events.length,
      dFlags:HX.diplomacy.selfTest(G), cFlags:HX.culture.selfTest(G), errs:HX.wtime.ensure(G).errs.length};
  }catch(e){return {err:String(e)};}})()`);
  rec("J1 快进 3 年：国际动态与文体活动月度任务不漏（贸易简报/电影数按年增长），动态/汇率/活动台账有界，自检零告警、时钟零异常",
    !j.err && j.y === j.y0 + 3 && j.tradeN > j.n0 + 30 && j.filmN > j.e0 + 30 && j.feedN <= 30 && j.histN <= 24 && j.evN <= 40 && j.dFlags.length === 0 && j.cFlags.length === 0 && j.errs === 0, j);

  const errors = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  rec("K1 全程无脚本异常", errors.length === 0, errors.slice(0, 3));

  fs.writeFileSync("_dev/v1.0-audit/s7-dipculture.json", JSON.stringify({ pass: passN, total: totalN, fails, details }, null, 1));
  console.log("SUMMARY probe-s7-dipculture " + passN + "/" + totalN);
  if (fails.length) process.exitCode = 1;
}
