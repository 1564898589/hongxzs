// 0.93.21 道路规划（31.4-1）：自选城市走廊概算/工期/通行与货运预估、职级与财政权限、
// 本级账本列支、月度施工至竣工入全国路网、通行/拥堵/物流/企业/宏观联动、同省红利去重、
// 地图真实节点绘制与 UI 交互、存档往返、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1100)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.juris && window.HX && HX.roadPlan && HX.transport.congestionOf");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();window.confirm2=function(){return true;};G.rank=4;return true;})()");

  /* A. 概算与预估：两制式公式、最短路/货运单调不恶化、纯函数不改档；非法输入拒绝 */
  const A = await page.eval(`(function(){try{
    var RP=HX.roadPlan, T=HX.transport, b=T.base();
    var hk=WORLD.home, nodes=b.nodes.filter(function(n){return n.k===hk;});
    var bestH=null, bestE=null;
    for(var i=0;i<nodes.length;i++)for(var j=i+1;j<nodes.length;j++){
      var qh=RP.quote(G,{from:nodes[i].id,to:nodes[j].id,kind:"hsr"});
      if(qh.ok){ var gh=(qh.minBefore||9999)-qh.minAfterEst; if(!bestH||gh>bestH.gain) bestH={gain:gh,na:nodes[i].id,nb:nodes[j].id,qh:qh}; }
      var qe=RP.quote(G,{from:nodes[i].id,to:nodes[j].id,kind:"expr"});
      if(qe.ok){ var ge=(qe.minBefore||9999)-qe.minAfterEst; if(!bestE||ge>bestE.gain) bestE={gain:ge,na:nodes[i].id,nb:nodes[j].id,qe:qe}; }
    }
    window.__rpHome=hk;
    window.__rpExprPair=[bestE.na,bestE.nb,bestE.qe.minAfterEst];
    var qh=bestH.qh, qe=bestE.qe;
    var na=b.byId[bestE.na], nb=b.byId[bestE.nb];
    var expKm=Math.max(40,Math.round(Math.sqrt(Math.pow(na.x-nb.x,2)+Math.pow(na.y-nb.y,2))*1.1));
    var qSpend=(G.juris.county.list.filter(function(e){return e.self;})[0].ledger.queueSpend)||0;
    var nLines=T.ensure(G).lines.length;
    var bad1=RP.quote(G,{from:bestE.na,to:bestE.na,kind:"hsr"});
    var bad2=RP.quote(G,{from:bestE.na,to:"XX|不存在",kind:"hsr"});
    var bad3=RP.quote(G,{from:bestE.na,to:bestE.nb,kind:"plane"});
    var afterQ=(G.juris.county.list.filter(function(e){return e.self;})[0].ledger.queueSpend)||0;
    return {qh:qh,qe:qe,expKm:expKm,bestHGain:bestH.gain,bestEGain:bestE.gain,pure:nLines===T.ensure(G).lines.length&&qSpend===afterQ,
      badOk:[bad1.ok,bad2.ok,bad3.ok]};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 概算按里程×单价、工期按制式上下限、建成后最短路不大于原最短路且不高于直达、货运到枢纽不涨价，预览不碰档",
    !A.err && A.qh.ok && A.qe.ok && A.qh.km === A.expKm && A.qe.km === A.expKm
    && A.qh.cost === A.qh.km * 110 && A.qe.cost === A.qe.km * 48
    && A.qh.mo >= 10 && A.qh.mo <= 32 && A.qe.mo >= 8 && A.qe.mo <= 24
    && A.qh.minAfterEst <= Math.min(A.qh.minBefore, A.qh.minDirect)
    && A.qh.fa1 <= A.qh.fa0 + 0.05 && A.qh.fb1 <= A.qh.fb0 + 0.05
    && A.pure && A.bestHGain > 0 && A.bestEGain > 0, A);
  ok("A2 同城、不存在节点、未知等级全部拒绝且不立项", !A.err && A.badOk && A.badOk.every(function (x) { return x === false; }), A.badOk || A);

  /* B. 权限与约束：县级高铁/纯外省通道拒绝、乡镇拒绝；合法立项走 queueSpend、同月/并发/重复走廊拦截、35% 财政上限 */
  const B = await page.eval(`(function(){try{
    var RP=HX.roadPlan, pair=[window.__rpExprPair[0],window.__rpExprPair[1]], hk=window.__rpHome, P=RP.ensure(G);
    var hsrHome=RP.startWith(G,{from:pair[0],to:pair[1],kind:"hsr"});
    var b=HX.transport.base(), outs=b.nodes.filter(function(n){return n.k!==hk;});
    var crossCounty=RP.startWith(G,{from:outs[0].id,to:outs[outs.length-1].id,kind:"expr"});
    var bakRank=G.rank; G.rank=0;
    var townTry=RP.startWith(G,{from:pair[0],to:pair[1],kind:"expr"});
    G.rank=bakRank;
    P.lastYm=0;
    var row=G.juris.county.list.filter(function(e){return e.self;})[0];
    var q0=row.ledger.queueSpend||0;
    var r1=RP.startWith(G,{from:pair[0],to:pair[1],kind:"expr"});
    var q1=row.ledger.queueSpend||0;
    var dupRev=RP.startWith(G,{from:pair[1],to:pair[0],kind:"expr"});
    var sameMonthThird=RP.startWith(G,{from:pair[1],to:(b.nodes.filter(function(n){return n.k===hk&&n.id!==pair[0]&&n.id!==pair[1];})[0]||{}).id,kind:"expr"});
    // 推进一月再立第二条（与第一条共享端点但走廊不同）
    G.month=(G.month%12)+1; if(G.month===1)G.year++;
    var ns=citiesOfProvince(hk).map(function(c){return hk+"|"+c.n;});
    var third=ns.filter(function(id){return id!==pair[0]&&id!==pair[1];})[0];
    var r2=third?RP.startWith(G,{from:pair[0],to:third,kind:"expr"}):{ok:false,err:"no third"};
    // 再推一月测并发上限：换一个不在建的新走廊
    G.month=(G.month%12)+1; if(G.month===1)G.year++;
    var fourth=ns.filter(function(id){return id!==pair[0]&&id!==pair[1]&&id!==third;})[0]||pair[1];
    var r3=RP.startWith(G,{from:pair[1],to:fourth,kind:"expr"});
    // 移除 r2 留出并空余量，测财政 35% 上限与省级权限
    if(r2&&r2.id)P.list=P.list.filter(function(x){return x.id!==r2.id;});
    row.ledger.queueSpend=q1;
    var testQ=RP.quote(G,{from:pair[1],to:third||fourth,kind:"expr"});
    var savedQS=row.ledger.queueSpend;
    P.lastYm=0;
    row.ledger.queueSpend=Math.max(0,Math.ceil((row.ledger.revenue||0)*0.35)-Math.floor(testQ.cost/2));
    var fiscalBlock=RP.startWhy(G,testQ);
    row.ledger.queueSpend=savedQS;
    var bakRank2=G.rank; G.rank=8;
    P.lastYm=0;
    var capP=MAP_REGIONS.filter(function(p){return p.k!==hk&&citiesOfProvince(p.k).length>1;});
    var pA=capP[0], pB=capP[1];
    var provWhy=RP.startWhy(G,RP.quote(G,{from:pA.k+"|"+pA.cap,to:pB.k+"|"+pB.cap,kind:"hsr"}));
    G.rank=bakRank2; P.lastYm=G.year*12+G.month;
    window.__r1MinAfter=r1.ok?r1.quote.minAfterEst:null;
    return {hsrErr:hsrHome.err||"", crossErr:crossCounty.err||"", townErr:townTry.err||"",
      r1ok:r1.ok, r1err:r1.err||"", cost:r1.ok?r1.item.cost:0, dq:q1-q0, dupErr:dupRev.err||"", smErr:sameMonthThird.err||"",
      r2ok:r2.ok, r3Err:r3.err||"", fiscalBlock:fiscalBlock, provWhy:provWhy, r1id:r1.ok?r1.id:null, r1MinAfter:r1.ok?r1.quote.minAfterEst:null};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 职级权限：县级修高铁拒、县级修纯外省通道拒、乡镇科员立项拒",
    !B.err && /高铁/.test(B.hsrErr) && /本省/.test(B.crossErr) && /乡镇/.test(B.townErr), B);
  ok("B2 合法立项从本级 county 账 queueSpend 列支精确金额；反向同走廊、同月新立、同时在建超 2 条均被拦截，35% 财政上限生效，省级权限可建跨省高铁",
    !B.err && B.r1ok && B.dq === B.cost && B.cost > 0 && /施工中/.test(B.dupErr)
    && /本月已新立/.test(B.smErr) && B.r2ok && /同时在建 2 条/.test(B.r3Err) && /35%/.test(B.fiscalBlock) && B.provWhy === "", B);

  /* C. 月度施工到竣工入全国路网：只入一次、实测最短路下降、企业物流成本同步、本级实绩与日志、自检通过 */
  const Cres = await page.eval(`(function(){try{
    var T=HX.transport, P=HX.roadPlan.ensure(G);
    var f=null; P.list.forEach(function(x){ if(x.st==="ing"&&!f) f=x; });
    var mo=f.mo, minB=f.minBefore, ach0=G.stats.achievement;
    for(var i=0;i<mo-1;i++){ tickMonthStep(); }
    function tickMonthStep(){ G.month=(G.month%12)+1; if(G.month===1)G.year++; return HX.roadPlan.tickMonth(G); }
    var beforeOpen={st:f.st, inLines:T.ensure(G).lines.filter(function(l){return l.id===f.id;}).length};
    var last=tickMonthStep();
    var cntLines=T.ensure(G).lines.filter(function(l){return l.id===f.id;}).length;
    var extraTick=tickMonthStep();
    var cntLines2=T.ensure(G).lines.filter(function(l){return l.id===f.id;}).length;
    T.ensure(G).lastYear=0;
    var tNow=T.timeBetween(G,f.nodeA,f.nodeB);
    var lg=T.ensure(G).logi.prov, kA=f.a;
    var prow=G.juris.prov.list.filter(function(r){return !r.isNation&&r.name===MAP_REGIONS.filter(function(p){return p.k===kA;})[0].n;})[0];
    var ent=((prow&&prow.enterprises)||[]).filter(function(e){return e.status!=="bankrupt";})[0];
    var ov=T.mapOverlaySvg(1,kA,null,[],null,null,1);
    return {mo:mo, fleft:f.left, fst:f.st, minB:minB, minAfter:f.minAfter, timeNow:tNow?tNow.min:null,
      beforeOpen:beforeOpen, lastDone:last.done, cntLines:cntLines, cntLines2:cntLines2, extraTicked:extraTick.ticked,
      rawCost:lg[kA].raw, cong:lg[kA].cong, cost:lg[kA].cost, entLogi:ent?ent.logiCost:null,
      homeGain:f.homeGain, dAch:G.stats.achievement-ach0, logTop:(G.log[0]||{}).text||"",
      ovHasBuilt:ov.indexOf("gd-tline built")>=0, ovHasFrom:ov.indexOf('data-n="'+f.from+'"')>=0,
      self:T.selfTest(G), minAfterExp:window.__r1MinAfter};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 月度施工按工期推进：竣工前不进线路表，第 mo 个月竣工进 G.transport.lines 恰 1 条，后续月结不重复入表",
    !Cres.err && Cres.beforeOpen.st === "ing" && Cres.beforeOpen.inLines === 0 && Cres.fst === "done" && Cres.fleft === 0
    && Cres.cntLines === 1 && Cres.cntLines2 === 1 && Cres.extraTicked === 0, Cres);
  ok("C2 通车闭环：实测 Dijkstra 最短路等于竣工测算且严格低于修前；物流成本含拥堵系数、企业 logiCost 同步、地图画出真实两端站点、交通自检通过",
    !Cres.err && Cres.timeNow === Cres.minAfter && Cres.minAfter < Cres.minB && Cres.minAfter === Cres.minAfterExp
    && Math.abs(Cres.cost - Math.round(Cres.rawCost * (0.72 + 0.28 * Cres.cong) * 10) / 10) < 1e-6
    && (Cres.entLogi === null || Cres.entLogi === Cres.cost)
    && Cres.ovHasBuilt && Cres.ovHasFrom && Cres.self && Cres.self.length === 0, Cres);
  ok("C3 本省事权闭环：通道在任职省竣工记 homeGain、政绩上涨、日志写入通车",
    !Cres.err && Cres.homeGain === true && Cres.dAch > 0 && /通车/.test(Cres.logTop), Cres);

  /* D. 年结：同省两端线只给该省一次红利；宏观 provView 读取最新物流成本 */
  const D = await page.eval(`(function(){try{
    var bak=JSON.stringify(G);
    var Pk=window.__rpHome, rg=MAP_REGIONS.filter(function(p){return p.k===Pk;})[0];
    var T=HX.transport.ensure(G), row=G.juris.prov.list.filter(function(r){return !r.isNation&&r.name===rg.n;})[0];
    // 把现有线路清掉，只放一条同省两端合成线测红利去重
    T.lines=[{id:"sameP",kind:"expr",a:Pk,b:Pk,from:row.name,to:row.name,km:100,name:"省内测试线",year:G.year,status:"built",effectN:0}];
    T.lastYear=0; G.year=(G.year||1)+1;
    var g0=row.gdp, upPct=HX.transport.synergy(G).upliftPct;
    var tr=HX.transport.yearTick(G);
    var expG=Math.round(g0*(1+upPct/100)*10)/10;
    G=JSON.parse(bak);
    HX.transport.recomputeLogi(G);
    var k=Object.keys(HX.transport.ensure(G).logi.prov).filter(function(kk){return HX.transport.ensure(G).logi.prov[kk].cost>5;})[0];
    var rrow=G.juris.prov.list.filter(function(r){return !r.isNation&&r.name===MAP_REGIONS.filter(function(p){return p.k===k;})[0].n;})[0];
    HX.macro.yearTick(G);
    var pv=HX.macro.provView(G,rrow.name);
    return {applied:tr.applied, gAfter:row.gdp, expG:expG, macroLogi:pv.logiCost, tLogi:HX.transport.ensure(G).logi.prov[k].cost};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 同省两端线路年结只给该省计一次沿线 GDP 红利（applied=1、GDP 只乘一次）",
    !D.err && D.applied === 1 && D.gAfter === D.expG, D);
  ok("D2 宏观账本 provView.logiCost 读取重算后的路网物流成本（联动不断链）",
    !D.err && D.macroLogi > 0 && Math.abs(D.macroLogi - D.tLogi) < 1e-9, D);

  /* E. UI：地图屏控件齐全、切换等级实时刷新概算、点击按钮立项成功并重渲染 */
  const E = await page.eval(`(function(){try{
    G.screen='map'; render();
    var ef=document.getElementById("rp-from"), et=document.getElementById("rp-to"), ek=document.getElementById("rp-kind");
    if(!ef||!et||!ek) return {missing:true, hasTransport:document.body.innerText.indexOf("道路规划 · 自选走廊建设")>=0};
    // 换一对不相邻且可建的非本走廊城市保证预览变化
    var b=HX.transport.base(), hk=window.__rpHome;
    var ns=b.nodes.filter(function(n){return n.k===hk;});
    ef.value=ns[0].id; et.value=ns[ns.length-1].id; ek.value="hsr";
    var q1=HX.roadPlan.preview(), txt1=document.getElementById("rp-quote").innerHTML;
    ek.value="expr"; var q2=HX.roadPlan.preview(), txt2=document.getElementById("rp-quote").innerHTML;
    // 若县级因权限/月额不可建则先给一个月额并选一条可行 expr
    G.roadPlan.lastYm=0;
    ek.value="expr";
    var found=null;
    for(var i=0;i<ns.length&&!found;i++)for(var j=i+1;j<ns.length&&!found;j++){
      ef.value=ns[i].id; et.value=ns[j].id; HX.roadPlan.preview();
      var r=HX.roadPlan.startDom();
      if(r&&r.ok)found=r;
    }
    var btnAfter=document.getElementById("rp-go");
    return {q1ok:!!(q1&&q1.ok), changed:txt1!==txt2 && /概算/.test(txt2), startOk:!!found, btnBack:!!btnAfter, count:G.roadPlan.list.length};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("E1 地图屏「道路规划」面板实渲染：起终点/等级下拉与概算行齐全，preview 刷新报价，startDom 立项后重渲染面板",
    !E.err && !E.missing && E.q1ok && E.changed && E.startOk && E.btnBack && E.count >= 1, E);

  /* F. 存档往返与版本公告 */
  const F = await page.eval(`(function(){try{
    var n0=G.roadPlan.list.length;
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var P=HX.roadPlan.ensure(G);
    var f=P.list.filter(function(x){return x.st==="done";})[0]||P.list[0];
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.21";})[0]||{};
    var defs=!!(SAVE_DEFAULTS&&SAVE_DEFAULTS.roadPlan);
    return {same:P.list.length===n0, lineIn:!!(f&&f.st!=="done")||T_inLines(f), n0:n0, n1:P.list.length, defs:defs,
      ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), txt:JSON.stringify(p)};
    function T_inLines(f){return HX.transport.ensure(G).lines.some(function(l){return l.id===f.id;});}
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("F1 存档往返后道路规划档案完整保留、已竣工线仍在交通网、SAVE_DEFAULTS 登记",
    !F.err && F.same && F.lineIn && F.defs, F);
  ok("F2 版本 0.93.21，公告「修路」含 new/tune 与里程单价、财政上限、通行与物流联动说明",
    !F.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.21" && F.name === "修路"
    && F.kinds.indexOf("new") >= 0 && F.kinds.indexOf("tune") >= 0
    && /35%/.test(F.txt) && /物流成本/.test(F.txt) && /Dijkstra|最短路|路网/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-roadplan " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
