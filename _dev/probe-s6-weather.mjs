// 世界生态升级 阶段六 专探针：天气/灾害/应急管理
// A 模块与九灾种八环节 · B 季节/地理/防灾能力关联 · C 月度生成与确定性 · D 八环节完整流程与真实落账 ·
// E 信息不对称（迟报/漏报/误判/压情/远程）· F 分级职责与动作后果 · G 联动（直播/政府会议/舆情/家庭/年度报告底稿）·
// H 存档往返 · I 界面 1440/390 · J 性能与快进
// 运行：node _dev/_run_with_srv.mjs _dev/probe-s6-weather.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s6-weather.json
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
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P06');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A. 模块结构：九灾种 + 八环节 + 自检 ----
  const a = await page.eval(`(function(){try{
    var has=!!(window.HX&&HX.weather);
    if(!has) return {has:false};
    var W=HX.weather.ensure(G);
    var kinds=HX.weather.KIND_ORDER.map(function(k){return HX.weather.KIND[k].n;});
    var want=["强降雨","高温热浪","寒潮","洪涝","干旱","台风","暴雪","森林火灾","地质灾害"];
    var ph=HX.weather.PHASES.map(function(p){return p.n;});
    var wantPh=["灾害预警","信息报告","应急响应","人员转移","救援","灾后恢复","责任调查","后续评估"];
    return {has:has, kinds:kinds, kindsOk:JSON.stringify(kinds)===JSON.stringify(want), ph:ph, phOk:JSON.stringify(ph)===JSON.stringify(wantPh),
      flags:HX.weather.selfTest(G), silent:!!(HX.live&&HX.live.respondSilent), hasW:!!(G.wsim&&G.wsim.weather),
      nProv:HX.weather.wxAll(G,G.year,G.month).length, hasCss:!!document.getElementById('wx-css')};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("A1 模块与结构：HX.weather 就绪，九灾种与指令逐项对应（强降雨/高温热浪/寒潮/洪涝/干旱/台风/暴雪/森林火灾/地质灾害），八环节顺序正确，自检零告警，32 省逐月天气可算",
    a.has && a.kindsOk && a.phOk && a.flags && a.flags.length === 0 && a.silent && a.hasW && a.nProv === 32, a);

  // ---- B. 季节 / 地理 / 防灾能力 ----
  const b1 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var p=rows[0].name, y=G.year;
    var w={}; [1,4,7,10].forEach(function(m){ w[m]=HX.weather.monthWx(G,p,y,m); });
    return {p:p, s1:w[1].season, s4:w[4].season, s7:w[7].season, s10:w[10].season, sN:[w[1].seasonN,w[4].seasonN,w[7].seasonN,w[10].seasonN],
      t1:w[1].temp, t7:w[7].temp, r1:w[1].rain, r7:w[7].rain, d:w[1].d, terrain:w[7].geo.terrain,
      det:w[7].temp===HX.weather.monthWx(G,p,y,7).temp && w[7].rain===HX.weather.monthWx(G,p,y,7).rain};
  }catch(e){return {err:String(e)};}})()`);
  rec("B1 四季与气候：1/4/7/10 月分别为冬/春/夏/秋，夏季气温与降水高于冬季，同参数重复计算完全一致（确定性）",
    b1.s1 === 3 && b1.s4 === 0 && b1.s7 === 1 && b1.s10 === 2 && b1.t7 > b1.t1 && b1.r7 > b1.r1 && b1.det && b1.d > 0 && b1.d < 1, b1);

  const b2 = await page.eval(`(function(){try{
    var y=G.year, seen={}, bad=[], cnt=0, dryMax=0;
    for(var m=1;m<=12;m++){
      var all=HX.weather.wxAll(G,y,m);
      all.forEach(function(x){
        if(x.dry>dryMax) dryMax=x.dry;
        x.risks.forEach(function(r){
          cnt++; seen[r.k]=(seen[r.k]||0)+1;
          if(HX.weather.KIND[r.k].months.indexOf(m)<0) bad.push(r.k+':'+m);
        });
      });
    }
    return {seen:seen, n:Object.keys(seen).length, badN:bad.length, bad:bad.slice(0,5), cnt:cnt, dryMax:Math.round(dryMax*100)/100};
  }catch(e){return {err:String(e)};}})()`);
  rec("B2 九类灾害全部可出现且只在各自易发月份出现（强降雨/高温/寒潮/洪涝/干旱/台风/暴雪/森林火灾/地质灾害），旱情指数在年度内有起伏",
    b2.n === 9 && b2.badN === 0 && b2.cnt > 200 && b2.dryMax > 0.4 && b2.seen.typhoon > 0 && b2.seen.geo > 0 && b2.seen.fire > 0 && b2.seen.snow > 0, b2);

  const b3 = await page.eval(`(function(){try{
    var y=G.year;
    function score(x,k){ var r=x.risks.filter(function(q){return q.k===k;})[0]; return r?r.score:0; }
    function avg(a,f){ return a.length? a.reduce(function(s,x){return s+f(x);},0)/a.length : 0; }
    var a8=HX.weather.wxAll(G,y,8);
    var coastal=a8.filter(function(x){return x.geo.coastal;}), inland=a8.filter(function(x){return !x.geo.coastal;});
    var typC=coastal.filter(function(x){return score(x,'typhoon')>0;}).length;
    var typI=inland.filter(function(x){return score(x,'typhoon')>0;}).length;
    var a7=HX.weather.wxAll(G,y,7);
    var mtn=a7.filter(function(x){return x.geo.terrain==='mountain';}), plain=a7.filter(function(x){return x.geo.terrain==='plain'||x.geo.terrain==='coast';});
    var geoM=avg(mtn,function(x){return score(x,'geo');}), geoP=avg(plain,function(x){return score(x,'geo');});
    var a10=HX.weather.wxAll(G,y,10);
    var mtn10=a10.filter(function(x){return x.geo.terrain==='mountain';}), plain10=a10.filter(function(x){return x.geo.terrain==='plain'||x.geo.terrain==='coast';});
    var fireM=avg(mtn10,function(x){return score(x,'fire');}), fireP=avg(plain10,function(x){return score(x,'fire');});
    var a1=HX.weather.wxAll(G,y,1);
    var sorted=a1.slice().sort(function(p,q){return p.geo.temp-q.geo.temp;});
    var coldP=sorted[0], warmP=sorted[sorted.length-1];
    var snowC=score(coldP,'snow'), snowW=score(warmP,'snow');
    var coldC=score(coldP,'cold'), coldW=score(warmP,'cold');
    var a6=HX.weather.wxAll(G,y,6);
    var heatAvg=avg(a6,function(x){return score(x,'heat');});
    var rainAvg=avg(a6,function(x){return score(x,'rain');});
    return {coastalN:coastal.length, inlandN:inland.length, typC:typC, typI:typI, mtnN:mtn.length, plainN:plain.length,
      geoM:Math.round(geoM*100)/100, geoP:Math.round(geoP*100)/100, fireM:Math.round(fireM*100)/100, fireP:Math.round(fireP*100)/100,
      coldP:coldP.name, coldT:coldP.geo.temp, warmP:warmP.name, warmT:warmP.geo.temp, snowC:snowC, snowW:snowW, coldC:coldC, coldW:coldW,
      heatAvg:Math.round(heatAvg*100)/100, rainAvg:Math.round(rainAvg*100)/100};
  }catch(e){return {err:String(e)};}})()`);
  rec("B3 灾害与地理/季节相关：台风只在沿海省（8 月沿海全有、内陆全无）；7 月山地省地质灾害风险、10 月山地省森林火灾风险显著高于平原沿海；1 月最冷省暴雪/寒潮风险高于最暖省；6 月高温与强降雨并存",
    b3.coastalN > 0 && b3.inlandN > 0 && b3.typC === b3.coastalN && b3.typI === 0
    && b3.mtnN > 0 && b3.plainN > 0 && b3.geoM > b3.geoP && b3.fireM > b3.fireP
    && b3.snowC > b3.snowW && b3.coldC > b3.coldW && b3.heatAvg > 0 && b3.rainAvg > 0, b3);

  const b4 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var row=rows[0], prov=row.name, geo=HX.weather.geoOf(G,prov);
    var bakS=row.dims.safety, bakSt=row.ledger&&row.ledger.reliefStock;
    row.dims.safety=30; var d1=HX.weather.defenseOf(G,row,geo);
    row.dims.safety=85; var d2=HX.weather.defenseOf(G,row,geo);
    row.dims.safety=bakS;
    row.ledger=row.ledger||{};
    row.ledger.reliefStock=0; var d3=HX.weather.defenseOf(G,row,geo);
    row.ledger.reliefStock=HX.live.reliefCap(row); var d4=HX.weather.defenseOf(G,row,geo);
    if(bakSt===undefined) delete row.ledger.reliefStock; else row.ledger.reliefStock=bakSt;
    var g=HX.weather.geoOf(G,prov);
    var ksLow=HX.weather.kindScore('flood',g,7,26,900,0.4,0.25), ksHigh=HX.weather.kindScore('flood',g,7,26,900,0.4,0.85);
    return {prov:prov, d1:d1, d2:d2, d3:d3, d4:d4, ksLow:ksLow, ksHigh:ksHigh, terrain:g.terrain, coastal:g.coastal, temp:g.temp, rain:g.rain};
  }catch(e){return {err:String(e)};}})()`);
  rec("B4 防灾能力与基础设施：平安省情 30→85 防灾能力上升，救灾物资储备 0→满仓防灾能力上升，防灾能力高（0.85）时洪涝风险分明显低于低（0.25）",
    b4.d2 > b4.d1 && b4.d4 > b4.d3 && b4.ksHigh < b4.ksLow && b4.terrain && b4.temp > 0, b4);

  // ---- C. 月度推进与生成 ----
  const c = await page.eval(`(function(){try{
    G.energy=100;
    var W=HX.weather.ensure(G);
    var t0=performance.now(); var err=null;
    try{ for(var i=0;i<24;i++){ if(G.queue&&G.queue.length)G.queue=[]; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); } }catch(e){ err=String(e&&e.stack||e); }
    var ms=Math.round(performance.now()-t0);
    var W2=HX.weather.ensure(G);
    var kinds={}; W2.inc.concat(W2.arc).forEach(function(it){ kinds[it.k]=(kinds[it.k]||0)+1; });
    var lvs={}; W2.inc.concat(W2.arc).forEach(function(it){ lvs[it.lv]=(lvs[it.lv]||0)+1; });
    var badP=W2.inc.concat(W2.arc).filter(function(it){ return !rowsHas(it.p); }).length;
    function rowsHas(n){ var rs=G.juris.prov.list; for(var i=0;i<rs.length;i++) if(rs[i]&&rs[i].name===n) return true; return false; }
    var wt=HX.wtime.ensure(G);
    return {err:err, ms:ms, n:W2.stat.n, active:W2.inc.length, arc:W2.arc.length, kinds:kinds, lvs:lvs, badP:badP,
      flags:HX.weather.selfTest(G), errs:wt.errs.length, ym:W2.ym, y:G.year, m:G.month, lateN:W2.stat.lateN, misN:W2.stat.misN, respN:W2.stat.respN, evalN:W2.stat.evalN};
  }catch(e){return {err:String(e)};}})()`);
  rec("C1 24 个月真实月度推进：自动生成灾害并逐月推进，进行中≤6、归档≤10，全部省份真实、等级合法、自检零告警、世界时钟无异常、耗时可控",
    !c.err && c.n >= 3 && c.active <= 6 && c.arc <= 10 && c.badP === 0 && c.flags.length === 0 && c.errs === 0 && c.ms < 12000 && c.evalN >= 1, c);

  // ---- D. 八环节完整流程 + 真实落账 + 历史过程 ----
  const d = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var row=rows[0], pp=row.name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pp, city:(G.place2&&G.place2.city)||'', county:(G.place2&&G.place2.county)||'', town:''};
    G.energy=100;
    var W=HX.weather.ensure(G);
    var gdp0=row.gdp, q0=(row.ledger&&row.ledger.queueSpend)||0, d0=(row.ledger&&row.ledger.disasterDead)||0;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    var steps=[{ph:inc.ph, known:inc.known, iq:inc.iq, live:'', resp:'', head:HX.weather.phaseText(G,inc,0).head}];
    for(var i=0;i<7;i++){
      HX.weather._advance(G, inc, 1);
      var ev=HX.weather._liveOfWx(G,inc);
      steps.push({ph:inc.ph, known:inc.known, iq:inc.iq, live:ev?ev.id:'', resp:inc.resp, respBy:inc.respBy, dead:inc.dead, inj:inc.inj, tr:inc.tr,
        acc:inc.acc?inc.acc.result:'', ev:inc.ev?inc.ev.lessons.length:-1, head:HX.weather.phaseText(G,inc,inc.ph>=8?7:inc.ph).head});
    }
    HX.weather._advance(G, inc, 1);
    var ev=HX.weather._liveOfWx(G,inc);
    var tl=HX.weather.timelineOf(G,inc);
    var inArc=W.arc.some(function(x){return x.id===inc.id;}), inInc=W.inc.some(function(x){return x.id===inc.id;});
    var row2=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name===pp;})[0];
    var news=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('wx:'+inc.id)>=0;});
    var _sy=G.year, _sm=G.month, _tm=_sm+6, _ty=_sy; if(_tm>12){_tm-=12;_ty++;}
    G.year=_ty; G.month=_tm;
    try{ HX.live.sync(G); }catch(eS){}
    G.year=_sy; G.month=_sm;
    var evEnd=ev?{ended:!!ev.ended, facts:(ev.result&&ev.result.facts||[]).map(function(f){return f.k;}), text:(ev.result&&ev.result.text||'').slice(0,140), relief:ev.relief&&{key:ev.relief.key, cost:ev.relief.costWan, hh:!!ev.relief.household}}:null;
    var hist=HX.weather.historyOf(G).map(function(x){return x.id;});
    var texts=[]; for(var k=0;k<8;k++){ var t=HX.weather.phaseText(G,inc,k); texts.push((t.head||'')+'|'+(t.text||'').length); }
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {pp:pp, incId:inc.id, steps:steps, ph:inc.ph, tlN:tl.length, tlNames:tl.map(function(t){return t.n;}), tlDates:tl.map(function(t){return t.date;}),
      inArc:inArc, inInc:inInc, histHas:hist.indexOf(inc.id)>=0, gdpDrop:Math.round((gdp0-row2.gdp)*100)/100,
      qDelta:Math.round((((row2.ledger&&row2.ledger.queueSpend)||0)-q0)*100)/100, deadLedger:((row2.ledger&&row2.ledger.disasterDead)||0)-d0,
      newsN:news.length, evEnd:evEnd, texts:texts, flags:HX.weather.selfTest(G)};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,300)};}})()`);
  const dSteps = d.steps || [];
  const dPh = {};
  dSteps.forEach((s) => { dPh[s.ph] = s; });
  rec("D1 八环节完整走通：预警(ph0)→信息报告→应急响应(ph2 生成直播)→人员转移(ph3 转移>0)→救援(ph4 自动响应并记伤亡)→灾后恢复→责任调查→后续评估(ph7 有整改清单)，第 8 月归档",
    !d.err && dPh[0] && /预警/.test(dPh[0].head || "") && dPh[1] && dPh[2] && dPh[2].live && dPh[3] && dPh[3].tr > 0 && dPh[4] && dPh[4].resp && dPh[5] && dPh[6] && dPh[7] && dPh[7].ev >= 0
    && d.ph === 8 && d.tlN === 8 && d.inArc && !d.inInc, { err: d.err, steps: dSteps.map((s) => ({ ph: s.ph, live: s.live, resp: s.resp, tr: s.tr, acc: s.acc, ev: s.ev, head: (s.head || "").slice(0, 30) })), ph: d.ph, tlN: d.tlN });

  rec("D2 真实历史过程与落账：8 环节日期逐月递增且名称与指令一致，归档可在历史中回查；省财政列支增加、GDP 下降、伤亡入省账本；预警/响应新闻入新闻中心",
    !d.err && JSON.stringify(d.tlNames) === JSON.stringify(["灾害预警", "信息报告", "应急响应", "人员转移", "救援", "灾后恢复", "责任调查", "后续评估"])
    && d.tlDates.length === 8 && d.tlDates.every((x, i) => i === 0 || x > d.tlDates[i - 1])
    && d.histHas && d.qDelta > 0 && d.gdpDrop > 0 && d.deadLedger >= 0 && d.newsN >= 2 && d.texts.every((t) => /|/.test(t) && +t.split("|")[1] > 10),
    { tlNames: d.tlNames, tlDates: d.tlDates, histHas: d.histHas, qDelta: d.qDelta, gdpDrop: d.gdpDrop, deadLedger: d.deadLedger, newsN: d.newsN, texts: d.texts });

  rec("D3 直播收官：灾害直播事件已结束并写入后续结果（含应急处置/受灾户/责任调查或主要短板等事实），复用旧应急调度面板口径",
    !d.err && d.evEnd && d.evEnd.ended && d.evEnd.relief && d.evEnd.relief.key && d.evEnd.relief.cost > 0 && d.evEnd.relief.hh && d.evEnd.facts.length >= 3 && d.evEnd.text.length > 20,
    d.evEnd);

  // ---- E. 信息不对称 ----
  const e1 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[1].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:1,c:0.5,mis:1}; inc.rlv=3; inc.known=false; inc.iq='none';
    HX.weather._advance(G, inc, 1);
    var at1={known:inc.known, iq:inc.iq, ph:inc.ph};
    HX.weather._advance(G, inc, 1);
    var kv=HX.weather.knownView(G,inc);
    var acts=HX.weather.actsFor(G,inc).map(function(a){return a.k;});
    var v=HX.weather.act(G,'verify',inc.id);
    var kv2=HX.weather.knownView(G,inc);
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {pp:pp, at1:at1, at2:{known:inc.known, iq:inc.iq, misJudge:kv.misJudge, shownLv:kv.shownLv, lv:inc.lv, late:kv.late, delay:kv.delay},
      acts:acts, vOk:v.ok, vMsg:v.msg, after:{misJudge:kv2.misJudge, shownLv:kv2.shownLv, c:inc.rep.c}};
  }catch(e){return {err:String(e)};}})()`);
  rec("E1 迟报+误判（省级视角）：发生后第 1 月尚未接到报告（迟报 1 月），第 2 月才掌握且初判等级偏低（显示三级而实际二级），要求核实后纠正为二级、数据完整",
    !e1.err && e1.at1.known === false && e1.at1.iq === "none" && e1.at2.known === true && e1.at2.iq === "summary"
    && e1.at2.misJudge === true && e1.at2.shownLv === 3 && e1.at2.lv === 2 && e1.at2.late === true && e1.at2.delay === 1
    && e1.acts.indexOf("verify") >= 0 && e1.vOk && e1.after.misJudge === false && e1.after.shownLv === 2 && e1.after.c === 1, e1);

  const e2 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[2].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=2; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'rain', lv:3, year:G.year, month:G.month});
    inc.rep={d:1,c:0.5,mis:1}; inc.rlv=2; inc.known=false; inc.iq='none';
    HX.weather._advance(G, inc, 1);
    var kv=HX.weather.knownView(G,inc);
    var known0=inc.known, iq0=inc.iq;
    var acts=HX.weather.actsFor(G,inc).map(function(a){return a.k+(a.opt&&a.opt.honest===false?':hide':(a.opt&&a.opt.honest?':honest':''));});
    var v=HX.weather.act(G,'report',inc.id,{honest:true});
    var kv2=HX.weather.knownView(G,inc);
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {pp:pp, known:known0, iq:iq0, c:kv.completeness, shownMv:kv.shownMv, mv:inc.mv, acts:acts, vOk:v.ok,
      after:{c:inc.rep.c, misJudge:kv2.misJudge, shownLv:kv2.shownLv, rlv:inc.rlv}};
  }catch(e){return {err:String(e)};}})()`);
  rec("E2 基层初报（乡镇视角）：第 1 月即知但为初报口径（完整度 50%、显示受灾人口低于实际、初判二级低于实际三级），可选「如实续报/压情缓报」；如实续报后完整度 100%、误判纠正为三级",
    !e2.err && e2.known === true && e2.iq === "raw" && e2.c === 0.5 && e2.shownMv < e2.mv && e2.acts.indexOf("report:honest") >= 0 && e2.acts.indexOf("report:hide") >= 0
    && e2.vOk && e2.after.c === 1 && e2.after.misJudge === false && e2.after.shownLv === 3 && e2.after.rlv === 3, e2);

  const e3 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[3].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=2; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var pop0=G.stats.popularity, ach0=G.stats.achievement;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:0.6,mis:1}; inc.rlv=3; inc.known=false; inc.iq='none';
    HX.weather._advance(G, inc, 1);
    var r=HX.weather.act(G,'report',inc.id,{honest:false});
    HX.weather._advance(G, inc, 5);
    var acc=inc.acc;
    var logs=(G.log||[]).map(function(x){return x.text;}).filter(function(t){return t.indexOf('被问责')>=0;});
    var out={pp:pp, rOk:r.ok, hide:!!inc.acts.hide, ph:inc.ph, acc:acc&&{result:acc.result, who:acc.who, post:acc.post, player:acc.player, fail:acc.fail},
      popDrop:Math.round((G.stats.popularity-pop0)*10)/10, achDrop:Math.round((G.stats.achievement-ach0)*10)/10, logHas:logs.length>0, log:logs[0]||''};
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  rec("E3 压情缓报的后果：乡镇负责人选择隐瞒不报，责任调查阶段认定「隐瞒不报」免职并立案审查，玩家本人被追责（口碑/政绩下降、日志记被问责）",
    !e3.err && e3.rOk && e3.hide && e3.acc && e3.acc.result === "免职并立案审查" && e3.acc.player === true && e3.acc.fail.indexOf("hide") >= 0
    && e3.popDrop < 0 && e3.achDrop < 0 && e3.logHas && /被问责/.test(e3.log), e3);

  const e4 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[5].name, other='';
    rows.forEach(function(x){ if(x.name!==pp&&!other) other=x.name; });
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=6; G.place2={prov:other, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'drought', lv:3, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=3; inc.known=false; inc.iq='none';
    HX.weather._advance(G, inc, 1); var k1=inc.known;
    HX.weather._advance(G, inc, 1); var k2=inc.known;
    HX.weather._advance(G, inc, 1); var k3=inc.known, iq3=inc.iq;
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {pp:pp, other:other, k1:k1, k2:k2, k3:k3, iq3:iq3};
  }catch(e){return {err:String(e)};}})()`);
  rec("E4 异地较小灾害：外市干部在第 1、2 月均未掌握，直到第 3 月公开报道阶段才获悉（公开报道口径）",
    !e4.err && e4.k1 === false && e4.k2 === false && e4.k3 === true && e4.iq3 === "public", e4);

  // ---- F. 分级职责与动作后果 ----
  const f1 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[0].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=2; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=2; inc.known=1; inc.iq='summary'; inc.ph=2; inc.acts={};
    var acts=HX.weather.actsFor(G,inc).map(function(a){return {k:a.k, n:a.n, ok:a.ok, why:a.why};});
    var cf0=inc.cf, e0=G.energy;
    var r1=HX.weather.act(G,'transfer',inc.id);
    var cf1=inc.cf, e1=G.energy;
    var r2=HX.weather.act(G,'transfer',inc.id);
    var r3=HX.weather.act(G,'support',inc.id);
    var r4=HX.weather.act(G,'resp',inc.id,{key:'standard'});
    var r5=HX.weather.act(G,'rescue',inc.id);
    var cf2=inc.cf;
    var respItem=acts.filter(function(a){return a.k==='resp';})[0];
    var hasSupport=acts.some(function(a){return a.k==='support';});
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {acts:acts.map(function(a){return a.k+':'+(a.ok?'1':'0');}), respOk:respItem&&respItem.ok, respWhy:respItem&&respItem.why, hasSupport:hasSupport,
      tOk:r1.ok, eDelta:e0-e1, cfDrop:cf0-cf1, repeatOk:r2.ok, supOk:r3.ok, respActOk:r4.ok, rescueOk:r5.ok, cfDrop2:cf1-cf2};
  }catch(e){return {err:String(e)};}})()`);
  rec("F1 乡镇职责：有信息报告/核实/组织转移/现场救援权限，无调拨资源权限，启动响应受限（无响应启动权限）；转移耗 3 精力、伤亡系数下降、不可重复；现场救援再降伤亡系数",
    !f1.err && f1.respOk === false && f1.respWhy && /乡镇/.test(f1.respWhy) && f1.hasSupport === false
    && f1.tOk && f1.eDelta === 3 && f1.cfDrop > 0.1 && f1.repeatOk === false && f1.supOk === false && f1.respActOk === false && f1.rescueOk && f1.cfDrop2 > 0, f1);

  const f2 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[1].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=6; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=2; inc.known=1; inc.iq='summary'; inc.ph=2; inc.acts={};
    var acts=HX.weather.actsFor(G,inc).map(function(a){return {k:a.k, ok:a.ok, key:a.opt&&a.opt.key};});
    var rFull=HX.weather.act(G,'resp',inc.id,{key:'full'});
    var rStd=HX.weather.act(G,'resp',inc.id,{key:'standard'});
    var r2=HX.weather.act(G,'resp',inc.id,{key:'lite'});
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {acts:acts.map(function(a){return a.k+':'+(a.key||'')+':'+(a.ok?'1':'0');}), fullOk:rFull.ok, fullMsg:rFull.msg, stdOk:rStd.ok, resp:inc.resp, respBy:inc.respBy, secondOk:r2.ok, dead:inc.dead, inj:inc.inj};
  }catch(e){return {err:String(e)};}})()`);
  rec("F2 市级职责：可决定「按预案分级响应/保生产为主」，不能决定一级响应；启动后记入响应与伤亡、不可重复决定",
    !f2.err && f2.fullOk === false && /省级以上/.test(f2.fullMsg || "") && f2.stdOk && f2.resp === "standard" && f2.respBy === "player" && f2.secondOk === false && f2.inj >= 0, f2);

  const f3 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[2].name;
    var row=rows[2];
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=2; inc.known=1; inc.iq='summary'; inc.ph=5; inc.acts={};
    var acts=HX.weather.actsFor(G,inc).map(function(a){return {k:a.k, key:a.opt&&a.opt.key, ok:a.ok};});
    var stock0=HX.live.reliefStock(row), q0=(row.ledger&&row.ledger.queueSpend)||0, e0=G.energy;
    var r=HX.weather.act(G,'support',inc.id);
    var stock1=HX.live.reliefStock(row), q1=(row.ledger&&row.ledger.queueSpend)||0;
    var rp=HX.weather.act(G,'probe',inc.id);
    var eAfter=G.energy;
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return {acts:acts.map(function(a){return a.k+':'+(a.key||'')+':'+(a.ok?'1':'0');}), supOk:r.ok, stockUp:Math.round((stock1-stock0)*10)/10, qUp:q1-q0, eDelta:e0-eAfter,
      probeOk:rp.ok, support:!!inc.acts.support, probe:!!inc.acts.probe, accAfterProbe:inc.acc&&inc.acc.result};
  }catch(e){return {err:String(e)};}})()`);
  rec("F3 省级职责：可决定一级/分级响应、调拨物资与派工作组（储备与财政列支增加）、派出调查组；省以上动作真实落账",
    !f3.err && f3.acts.indexOf("resp:full:1") >= 0 && f3.acts.indexOf("resp:standard:1") >= 0 && f3.acts.indexOf("support::1") >= 0 && f3.acts.indexOf("probe::1") >= 0
    && f3.supOk && f3.stockUp > 0 && f3.qUp > 0 && f3.eDelta === 5 && f3.probeOk && f3.support && f3.probe, f3);

  const f4 = await page.eval(`(function(){try{
    var d=HX.weather.dutyText;
    return {town:d('town'), county:d('county'), city:d('city'), prov:d('prov'), nation:d('nation')};
  }catch(e){return {err:String(e)};}})()`);
  rec("F4 分级职责文案：乡镇/县/市/省/中央五级职责各不相同，分别写明信息报告与先期处置、本级响应、市级调度、全省协调、全国统筹",
    /信息报告/.test(f4.town || "") && /本级响应/.test(f4.county || "") && /市级响应/.test(f4.city || "") && /全省资源/.test(f4.prov || "") && /全国统筹/.test(f4.nation || ""), f4);

  // 对比后果：全力抢险+转移+救援 vs 误判后按保生产处置
  const f5 = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var rowA=rows[6], rowB=rows[7], pA=rowA.name, pB=rowB.name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pA, city:'', county:'', town:''}; G.energy=100;
    var W=HX.weather.ensure(G);
    var incA=HX.weather._spawn(G,{prov:pA, kind:'flood', lv:2, year:G.year, month:G.month});
    incA.rep={d:0,c:1,mis:0}; incA.rlv=2; incA.known=1; incA.iq='summary'; incA.mv=10;
    var incB=HX.weather._spawn(G,{prov:pB, kind:'flood', lv:2, year:G.year, month:G.month});
    incB.rep={d:0,c:1,mis:0}; incB.rlv=3; incB.known=1; incB.iq='summary'; incB.mv=10;
    // 统一系数便于对比
    incA.cf=0.9; incB.cf=0.9;
    var gA0=rowA.gdp, gB0=rowB.gdp;
    HX.weather._advance(G, incA, 2); // ph2
    HX.weather._advance(G, incB, 2);
    var tA=HX.weather.act(G,'transfer',incA.id);
    var rA=HX.weather.act(G,'resp',incA.id,{key:'full'});
    HX.weather._advance(G, incA, 1);
    var sA=HX.weather.act(G,'rescue',incA.id);
    HX.weather._advance(G, incA, 4);
    HX.weather._advance(G, incB, 5); // ph4 auto npc uses rlv 3 -> lite; continue to ph7
    var out={tA:tA.ok, rA:rA.ok, sA:sA.ok, respA:incA.resp, respB:incB.resp, deadA:incA.dead, deadB:incB.dead, injA:incA.inj, injB:incB.inj,
      gdpA:Math.round((gA0-rowA.gdp)*100)/100, gdpB:Math.round((gB0-rowB.gdp)*100)/100,
      accA:incA.acc&&incA.acc.result, accB:incB.acc&&incB.acc.result, accBfail:incB.acc&&incB.acc.fail};
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  rec("F5 不同处置后果分化：同等灾情下「转移+一级响应+现场救援」的死亡与 GDP 损失低于「误判后按保生产处置」；后者责任调查被记过，前者无问责",
    !f5.err && f5.tA && f5.rA && f5.sA && f5.respA === "full" && f5.respB === "lite" && f5.deadA < f5.deadB && f5.gdpA < f5.gdpB
    && (f5.accB === "记过处分" || f5.accB === "诫勉谈话") && !f5.accA, f5);

  // ---- G. 联动：真实月份推进中触发政府应急会议/舆情/家庭样本/年度报告底稿 ----
  const g = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[4].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var gov0=(HX.gov.ensure(G).meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.region===pp;}).length;
    var O=HX.opinion.ensure(G); var op0=O.items.filter(function(it){return it&&it.src==='accident';}).length;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=2; inc.known=1; inc.iq='summary';
    var acted=false;
    for(var i=0;i<9;i++){
      if(G.queue&&G.queue.length)G.queue=[];
      G.energy=100;
      advanceMonth(); if(typeof simDrainUi==='function')simDrainUi();
      if(inc.ph===2 && !inc.resp && !acted){ var r=HX.weather.act(G,'resp',inc.id,{key:'full'}); acted=!!(r&&r.ok); }
      if(G.queue&&G.queue.length)G.queue=[];
    }
    var S=HX.gov.ensure(G);
    var govMeet=(S.meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.region===pp;}).length;
    var natEm=(S.meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.level==='nation';}).length;
    var ev=HX.weather._liveOfWx(G,inc);
    var opItems=(HX.opinion.ensure(G).items||[]).filter(function(it){return it&&it.src==='accident';});
    var opLinked=opItems.some(function(it){return it.basis&&it.basis.liveId&&ev&&it.basis.liveId===ev.id;});
    var hhNote=''; try{ var pack=G.hh&&G.hh.prov&&G.hh.prov[pp]; if(pack&&pack.samples) pack.samples.forEach(function(h){ if(h.disasterNote&&h.disasterNote.indexOf('洪涝')>=0) hhNote=h.disasterNote; }); }catch(eH){}
    var ds=[]; try{ var sc=HX.speech.buildScope(G,'prov',pp); ds=(HX.speech.dossier(G,sc,false).disasters||[]); }catch(eD){}
    var newsWx=(HX.news.ensure(G).items||[]).filter(function(x){return x&&x.eventKey&&x.eventKey.indexOf('wx:'+inc.id)>=0;}).length;
    var out={pp:pp, incId:inc.id, incPh:inc.ph, incResp:inc.resp, incRespBy:inc.respBy, acted:acted, gov0:gov0, govMeet:govMeet, natEm:natEm,
      op0:op0, opN:opItems.length, opLinked:opLinked, evId:ev&&ev.id, evEnded:ev&&!!ev.ended,
      evFacts:ev&&ev.result?((ev.result.facts||[]).map(function(f){return f.k;})):[], evText:ev&&ev.result?(ev.result.text||'').slice(0,90):'',
      hhNote:hhNote.slice(0,70), ds:ds.map(function(x){return x.kind+'·'+x.place;}), newsWx:newsWx,
      flags:HX.weather.selfTest(G), errs:HX.wtime.ensure(G).errs.length};
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return out;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,300)};}})()`);
  rec("G1 联动一：真实月度推进中天气灾害直播进入政府应急工作会议（受灾省至少一场，国家层亦有应急会）",
    !g.err && g.incPh === 8 && g.govMeet > g.gov0 && g.natEm > 0, { err: g.err, ph: g.incPh, gov0: g.gov0, govMeet: g.govMeet, natEm: g.natEm, resp: g.incResp, respBy: g.incRespBy });
  rec("G2 联动二：公共安全事故舆情自动由直播灾害生成并关联同一 liveId，家庭样本落灾害记录，年度报告底稿（省级 dossier）收录该灾害",
    !g.err && g.acted && g.incResp === "full" && g.opLinked && /洪涝/.test(g.hhNote || "") && g.ds.length >= 1 && g.evEnded
    && g.evFacts.length >= 3 && g.newsWx >= 1 && g.flags.length === 0 && g.errs === 0,
    { acted: g.acted, resp: g.incResp, opLinked: g.opLinked, opN: g.opN, hhNote: g.hhNote, ds: g.ds, evEnded: g.evEnded, facts: g.evFacts, newsWx: g.newsWx, flags: g.flags, errs: g.errs });

  // ---- H. 存档往返 ----
  const h = await page.eval(`(function(){try{
    var txt=grabSaveText(G)||''; var o=JSON.parse(txt);
    try{ if(typeof inflateSave==='function') inflateSave(o); }catch(e){}
    var ws=o.wsim&&o.wsim.weather;
    var txt2=grabSaveText(G)||'';
    return {len:txt.length, hasWs:!!ws, incN:ws?ws.inc.length:-1, arcN:ws?ws.arc.length:-1, statN:ws?ws.stat.n:-1, seq:ws?ws.seq:-1, same:txt===txt2, flags:HX.weather.selfTest(G)};
  }catch(e){return {err:String(e)};}})()`);
  rec("H1 存档往返：G.wsim.weather 随档保存（事件/归档/统计/序号齐全），同档两次写盘一致，自检零告警，体量可控",
    !h.err && h.hasWs && h.incN >= 0 && h.arcN >= 1 && h.statN >= 3 && h.seq > 0 && h.same && h.flags.length === 0 && h.len < 6000000, h);

  // ---- I. 界面 1440 / 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(250);
  const ui = await page.eval(`(function(){try{
    var r={};
    var rows=G.juris.prov.list.filter(function(x){return x&&!x.isNation&&x.name;});
    var pp=rows[0].name;
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{})), energy:G.energy};
    G.rank=8; G.place2={prov:pp, city:'', county:'', town:''}; G.energy=100;
    var inc=HX.weather._spawn(G,{prov:pp, kind:'flood', lv:2, year:G.year, month:G.month});
    inc.rep={d:0,c:1,mis:0}; inc.rlv=2; inc.known=1; inc.iq='summary'; inc.ph=2; inc.acts={};
    G.screen=null; render();
    r.navHas=document.body.innerText.indexOf('天气与应急')>=0;
    HX.weather.open();
    r.wrap=!!document.querySelector('.wx-wrap'); r.tabs=document.querySelectorAll('.wx-tab').length;
    r.cards=document.querySelectorAll('.wx-grid .wx-card').length;
    r.swWx=document.documentElement.scrollWidth; r.iw=window.innerWidth;
    HX.weather.setTab('inc');
    r.incSecs=document.querySelectorAll('.wx-sec').length;
    r.tl=document.querySelectorAll('.wx-tl li').length;
    r.actBtns=document.querySelectorAll('.wx-btn').length;
    r.incHasTitle=document.querySelector('.wx-wrap')?document.querySelector('.wx-wrap').textContent.indexOf(pp)>=0:false;
    r.swInc=document.documentElement.scrollWidth;
    HX.weather.setTab('hist');
    r.histHas=document.querySelector('.wx-wrap')?document.querySelector('.wx-wrap').textContent.indexOf('长期运行统计')>=0:false;
    r.swHist=document.documentElement.scrollWidth;
    r.canBack=HX.weather.canBack(); r.backOk=HX.weather.back(); r.tabBack=HX.weather.ensure(G).ui.tab;
    HX.weather.setTab('wx');
    var btns=[].slice.call(document.querySelectorAll('.wx-tab,.wx-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    G.rank=bak.rank; G.place2=bak.p2; G.energy=bak.energy;
    return r;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  try { await page.shot("_dev/shots/s6-weather-desktop.png"); } catch (e) { }
  rec("I1 桌面 1440 天气与应急屏：导航入口存在、3 标签、32 省天气卡、灾害页含八环节时间线与分级动作按钮、历史页含长期统计、返回栈 inc→wx、无横向溢出、触控≥44px",
    !ui.err && ui.navHas && ui.wrap && ui.tabs === 3 && ui.cards === 32 && ui.incSecs >= 1 && ui.tl >= 8 && ui.actBtns >= 2 && ui.incHasTitle
    && ui.swWx <= ui.iw + 1 && ui.swInc <= ui.iw + 1 && ui.swHist <= ui.iw + 1 && ui.histHas && ui.canBack && ui.backOk && ui.tabBack === "wx" && ui.minH >= 43, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const mob = await page.eval(`(function(){try{
    var r={};
    HX.weather.open(); r.swW=document.documentElement.scrollWidth;
    HX.weather.setTab('inc'); r.swI=document.documentElement.scrollWidth;
    HX.weather.setTab('hist'); r.swH=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.wx-tab,.wx-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth; HX.weather.setTab('wx');
    return r;
  }catch(e){return {err:String(e)};}})()`);
  await sleep(200);
  try { await page.shot("_dev/shots/s6-weather-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("I2 手机 390 天气三标签无横向溢出、触控按钮 ≥44px",
    !mob.err && mob.swW <= 391 && mob.swI <= 391 && mob.swH <= 391 && mob.minH >= 43, mob);

  // ---- J. 性能与快进 ----
  const j = await page.eval(`(function(){try{
    G.energy=100;
    var W0=HX.weather.ensure(G), n0=W0.stat.n;
    var t0=performance.now();
    for(var i=0;i<12;i++){ if(G.queue&&G.queue.length)G.queue=[]; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); }
    var ms12=Math.round(performance.now()-t0);
    var y0=G.year;
    try{ if(typeof simRunYears==='function') simRunYears(3,{}); }catch(e){ return {err:String(e&&e.stack||e)}; }
    var W=HX.weather.ensure(G);
    return {ms12:ms12, n0:n0, n:W.stat.n, y0:y0, y:G.year, ym:W.ym, expYm:G.year*12+G.month, active:W.inc.length, arc:W.arc.length,
      flags:HX.weather.selfTest(G), errs:HX.wtime.ensure(G).errs.length};
  }catch(e){return {err:String(e)};}})()`);
  rec("J1 性能与快进：12 个月推进耗时可接受；快进 3 年不漏月度任务（weather.ym 对齐当前年月），灾害台账有界、自检零告警、世界时钟无异常",
    !j.err && j.ms12 < 9000 && j.y === j.y0 + 3 && (j.ym === j.expYm || j.ym === j.expYm - 1) && j.n > j.n0 && j.active <= 6 && j.arc <= 10 && j.flags.length === 0 && j.errs === 0, j);

  const errors = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  rec("K1 全程无脚本异常", errors.length === 0, errors.slice(0, 3));

  fs.writeFileSync("_dev/v1.0-audit/s6-weather.json", JSON.stringify({ pass: passN, total: totalN, fails, details }, null, 1));
  console.log("SUMMARY probe-s6-weather " + passN + "/" + totalN);
  if (fails.length) process.exitCode = 1;
}
