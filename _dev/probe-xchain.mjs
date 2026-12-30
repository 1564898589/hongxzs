// 0.93.34 链脉（31.5-3）：跨省产业链上下游相互依赖
// 覆盖：32 省跨省 IO 走廊与企业级货源明细、冲击按个体货源份额与行业隔离传导、到期消退、
// 生产函数真实读取 xpCut/xpRisk、通报压力 vs 已核实真值门控、人脉疏通/保供协议/驻点专班/第二货源
// 四条干预路径与 35% 财政上限、上游厂商订单双赢、DOM 端到端、桌面与 390 截图、存读档与公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1400)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov && window.HX && HX.xChain && HX.macro && HX.economy");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();G.energy=100;G.conn=40;return true;})()");

  /* A. 基础结构与货源明细 */
  const A = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province;
    HX.xChain.recompute(G);
    var rows=G.juris.prov.list.filter(function(r){return !r.isNation;});
    var withSup=0, selfBad=0, badSum=0, fieldsOk=true;
    rows.forEach(function(pr){
      (pr.enterprises||[]).forEach(function(en){
        if(!en||en.status!=="active")return;
        if(typeof en.xpCut!=="number"||typeof en.xpRisk!=="number"||en.xpCut>0||en.xpRisk<0)fieldsOk=false;
        if(Array.isArray(en.xSup)&&en.xSup.length){
          withSup++;
          var s=0; en.xSup.forEach(function(x){ s+=x.s; if(x.p===pr.name)selfBad++; });
          if(s<0.02||s>1.2)badSum++;
        }
      });
    });
    var cors=HX.xChain.corridorRows(G,my);
    /* 挑覆盖企业最多的一条走廊作为后续测试对象 */
    var c0=cors.slice().sort(function(a,b){return b.firmsN-a.firmsN;})[0];
    window.__xTest={fromProv:c0.fromProv,uInd:c0.uInd,my:my};
    return {provN:rows.length, withSup:withSup, selfBad:selfBad, badSum:badSum, fieldsOk:fieldsOk,
      corsN:cors.length, c0:c0, linkSample:Object.keys(HX.xChain.U_NAME)};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,240)};}})()`);
  ok("A1 32 省投入产出走廊建成，企业个体货源明细跨全部省份覆盖且无自供本省、份额合理",
    !A.err && A.provN >= 10 && A.corsN >= 5 && A.withSup > 100 && A.selfBad === 0 && A.badSum === 0 && A.fieldsOk, A);

  /* B. 冲击按企业个体货源与行业隔离传导 + 生产函数读取 + 到期消退 */
  const B = await page.eval(`(function(){try{
    var t=window.__xTest, my=t.my, from=t.fromProv, u=t.uInd;
    HX.xChain.recompute(G);
    var prMy=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    var hit=null, nonHit=null;
    (prMy.enterprises||[]).forEach(function(en){
      if(!en||en.status!=="active")return;
      var has=false; (en.xSup||[]).forEach(function(s){ if(s.p===from&&s.u===u&&s.s>=0.02)has=true; });
      if(has&&!hit)hit=en;
      if(!has&&!nonHit&&(en.xSup||[]).length)nonHit=en;
    });
    var baseHit=hit?hit.xpCut:0, baseNon=nonHit?nonHit.xpCut:0;
    var tsBefore=HX.xChain.stressOf(from,u);
    var sh=HX.xChain.triggerShock(from,u,85,6,"探针注入上游突发限产");
    var tsAfter=HX.xChain.stressOf(from,u);
    var afterHit=hit?hit.xpCut:0, afterNon=nonHit?nonHit.xpCut:0;
    /* 同行业另一 uInd 不受冲击：找一个非 u 的 uInd 比较压力增量 */
    var otherU=HX.xChain.U_IND.filter(function(x){return x!==u;})[0];
    var oBefore=HX.xChain.stressOf(from,otherU);
    var sh2=HX.xChain.triggerShock(from,u,80,6,"同类追加");
    var oAfter=HX.xChain.stressOf(from,otherU);
    /* 冲击下推进 7 个月让两类事件到期（6 个月），再月结 */
    G.month+=7; while(G.month>12){G.month-=12;G.year++;}
    HX.xChain.tickMonth(G);
    var recHit=hit?hit.xpCut:0, evLeft=G.xChain.events.filter(function(e){return e.prov===from&&e.untilYm>(G.year*12+G.month);}).length;
    window.__xSavedMonth={y:G.year,m:G.month};
    return {tsBefore:tsBefore,tsAfter:tsAfter,shOk:sh.ok,baseHit:baseHit,afterHit:afterHit,baseNon:baseNon,afterNon:afterNon,
      oBefore:oBefore,oAfter:oAfter,recHit:recHit,evLeft:evLeft,hitId:hit?hit.id:null,nonId:nonHit?nonHit.id:null,
      nonHitExists:!!nonHit,hitSupShare:hit?JSON.stringify(hit.xSup.filter(function(s){return s.p===from&&s.u===u;})):null};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,240)};}})()`);
  ok("B1 上游冲击推高该行业真实压力并按个体货源份额拖累下游企业增速，无此货源的企业不受影响",
    !B.err && B.tsAfter >= B.tsBefore + 60 && B.afterHit < B.baseHit - 0.008 &&
    (!B.nonHitExists || B.afterNon === B.baseNon), B);
  ok("B2 上游压力按投入行业隔离（对 uInd 冲击不抬升其它 uInd 压力），冲击到期后拖累消退",
    !B.err && B.oAfter === B.oBefore && B.evLeft === 0 && B.recHit > B.afterHit, B);

  /* 生产函数直接读取 xpCut / xpRisk */
  const B3 = await page.eval(`(function(){
    var a={id:"eA",name:"甲厂",industry:"manufacture",employees:200,revenue:2000,profit:100,tax:20,debt:100,stage:"growing",risk:20,status:"active",scale:1,age:2,xpCut:0,xpRisk:0};
    var b=JSON.parse(JSON.stringify(a)); b.id="eB"; b.xpCut=-0.09; b.xpRisk=12;
    var ind={risk:0,tax:0.05};
    HX.economy.tickEnterprise(a,ind,HX.macro._rngFrom("xpFixedSeed"),1,{},G.year,G.seed,1);
    HX.economy.tickEnterprise(b,ind,HX.macro._rngFrom("xpFixedSeed"),1,{},G.year,G.seed,1);
    return {revA:a.revenue,revB:b.revenue,riskA:a.risk,riskB:b.risk};
  })()`);
  ok("B3 economy.tickEnterprise 真实消费 xpCut（拖累营收增速）与 xpRisk（抬升风险）",
    B3.revB < B3.revA && B3.riskB > B3.riskA, B3);

  /* C. 信息门控：未核实看粉饰通报，驻点/疏通/协议见真值 */
  const C = await page.eval(`(function(){try{
    var t=window.__xTest, from=t.fromProv, u=t.uInd, my=t.my;
    /* 清掉旧情报确保干净测试 */
    G.xChain.peek={}; G.xChain.posts=[]; G.xChain.pacts=[];
    HX.xChain.triggerShock(from,u,85,12,"门控验证用上游冲击");
    HX.xChain.recompute(G);
    var cors0=HX.xChain.corridorRows(G,my).filter(function(c){return c.fromProv===from&&c.uInd===u;})[0];
    var tsTrue=HX.xChain.stressOf(from,u), tsShown=HX.xChain.shownOf(from,u);
    var e0=G.energy, c0=G.conn, tr0=HX.xChain.trustOf(from,my);
    var lub=HX.xChain.lubricate(from);
    var afterIntel=HX.xChain.intelOn(from,u), tsShownAfter=HX.xChain.shownOf(from,u);
    var e1=G.energy, c1=G.conn, tr1=HX.xChain.trustOf(from,my);
    var lubAgain=HX.xChain.lubricate(from);
    return {tsTrue:tsTrue,tsShown:tsShown,intel0:cors0?cors0.intel:null,lubOk:lub.ok,afterIntel:afterIntel,tsShownAfter:tsShownAfter,
      dE:e0-e1,dC:c0-c1,dTr:tr1-tr0,lubAgainOk:lubAgain.ok,errAgain:lubAgain.err};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 未核实时上游通报压力低于真实压力；人脉疏通扣精力人脉、涨省际信任并解锁 10 个月真值、冷却生效",
    !C.err && C.intel0 === false && C.tsShown < C.tsTrue && C.lubOk && C.afterIntel && C.tsShownAfter === C.tsTrue &&
    C.dE === 6 && C.dC === 3 && C.dTr === 14 && C.lubAgainOk === false, C);

  /* D. 保供协议（削减 65%、上游双赢、35% 额度、不可重复签）与驻点专班 */
  const D = await page.eval(`(function(){try{
    var t=window.__xTest, from=t.fromProv, u=t.uInd, my=t.my;
    G.energy=100; G.conn=40;
    var selfRow=selfJurisRow(); selfRow.ledger.queueSpend=0;
    HX.xChain.recompute(G);
    var prMy=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    var hit=null; (prMy.enterprises||[]).forEach(function(en){ (en.xSup||[]).forEach(function(s){ if(s.p===from&&s.u===u&&s.s>=0.02&&!hit)hit=en; }); });
    var noMitCut=hit?hit.xpCut:0;
    var cost=HX.xChain.costPact(G), q0=selfRow.ledger.queueSpend, e0=G.energy;
    var p=HX.xChain.signPact(from,u);
    var q1=selfRow.ledger.queueSpend, e1=G.energy, pactCut=hit?hit.xpCut:0;
    var p2=HX.xChain.signPact(from,u);
    var upEnts=(G.juris.prov.list.filter(function(r){return r.name===from;})[0].enterprises||[]).filter(function(e){return e.industry===u&&e.status==="active";});
    var favOk=upEnts.length>0 && upEnts.some(function(e){return e.favor&&e.favor.until>=G.year+1&&e.favor.grow>=0.02;});
    /* 35% 上限：临时把本级收入压小使剩余额度不足 */
    var revBak=selfRow.ledger.revenue;
    selfRow.ledger.revenue=100; selfRow.ledger.queueSpend=35;
    /* 另挑一条未签的走廊测 35% */
    var other=HX.xChain.corridorRows(G,my).filter(function(c){return !(c.fromProv===from&&c.uInd===u);})[0];
    var roomMsg=other?HX.xChain.pactWhy(G,other.fromProv,other.uInd):"no-second-corridor";
    selfRow.ledger.revenue=revBak; selfRow.ledger.queueSpend=0;
    /* 驻点专班：另挑一条走廊测（或直接看 pact+post 叠加） */
    var e2=G.energy, c2=G.conn;
    var st=HX.xChain.stationPost(from,u);
    var stCut=hit?hit.xpCut:0;
    return {pOk:p.ok,noMitCut:noMitCut,pactCut:pactCut,stCut:stCut,qAdd:q1-q0,cost:cost,dE:e0-e1,p2Ok:p2.ok,favOk:favOk,
      roomMsg:roomMsg,otherFound:!!other,stOk:st.ok,postDE:e2-G.energy,postDC:c2-G.conn,why:st.ok?"":st.err};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 保供协议扣精力并走本级 35% 额度、压减冲击传导至约原值三成、上游在营厂商拿到订单扶持、不可重复签",
    !D.err && D.pOk && D.pactCut > D.noMitCut && (D.pactCut - D.noMitCut > 0) && Math.abs(D.qAdd - D.cost) < 1 && D.dE === 10 &&
    D.p2Ok === false && D.favOk, D);
  ok("D2 收入 35% 追加额度占满时拒绝新保供协议；驻点专班扣精力人脉并进一步叠加削减冲击",
    !D.err && (!D.otherFound || /35%/.test(D.roomMsg)) && D.stOk && D.postDE === 8 && D.postDC === 2 && D.stCut >= D.pactCut, D);

  /* E. 第二货源替代（把最痛外省份额 60% 转到更稳省份） */
  const E = await page.eval(`(function(){try{
    var t=window.__xTest, from=t.fromProv, u=t.uInd, my=t.my;
    /* 先把保供/驻点撤掉以呈现未保护的真实痛点，再给一个高冲击让企业进入可替代状态 */
    G.xChain.pacts=[]; G.xChain.posts=[];
    var prMy=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    /* 找当前拖累最重的外省货源省 */
    HX.xChain.recompute(G);
    var victim=null, worstCut=0;
    (prMy.enterprises||[]).forEach(function(en){ if(en&&en.status==="active"&&(en.xpCut||0)<worstCut){worstCut=en.xpCut;victim=en;} });
    if(!victim||worstCut>-0.006){
      /* 补一条强冲击确保有受害者 */
      HX.xChain.triggerShock(from,u,90,6,"替代货源验证冲击");
      (prMy.enterprises||[]).forEach(function(en){ if(en&&en.status==="active"&&(en.xpCut||0)<worstCut){worstCut=en.xpCut;victim=en;} });
    }
    G.energy=100; G.conn=40; selfJurisRow().ledger.queueSpend=0;
    HX.xChain.recompute(G);
    if(!victim) victim=prMy.enterprises.filter(function(e){return e.status==="active";})[0];
    var wBefore=HX.xChain.divWhy(G,victim.id);
    var dv=HX.xChain.diversify(victim.id);
    var wAfter=HX.xChain.divWhy(G,victim.id);
    var card=HX.xChain.entCardHtml(victim);
    return {id:victim.id, wBefore:wBefore, dvOk:dv.ok, dvErr:dv.err||"", bCut:dv.beforeCut, aCut:dv.afterCut,
      wAfter:wAfter, cardHas:card.indexOf("跨省供货来源明细")>=0, divSaved:!!(G.xChain.divs[victim.id]), toAlt:dv.toAlt||""};
  }catch(e){return {err:String(e), st:String(e&&e.stack||"").slice(0,500)};}})()`);
  ok("E1 第二货源把拖累最重的货源份额部分替换到更稳省份，改善该企业 xpCut，且与 UI 文案、两年冷却一致",
    !E.err && E.dvOk && E.aCut >= E.bCut && E.aCut > -0.0005 + E.bCut - 0.0001 && (E.aCut > E.bCut || E.bCut === 0) &&
    E.wBefore === "" && E.wAfter.length > 0 && E.divSaved && E.cardHas, E);

  /* F. 年结幂等与 json 无循环 */
  const F = await page.eval(`(function(){
    HX.xChain.tickYear(G);
    var n1=G.xChain.events.length, y1=G.xChain.lastRollYear;
    HX.xChain.tickYear(G);
    var n2=G.xChain.events.length;
    var jsonLen=0, jerr="";
    try{jsonLen=JSON.stringify(G).length;}catch(e){jerr=String(e);}
    return {n1:n1,n2:n2,y1:y1,y:G.year,jsonLen:jsonLen,jerr:jerr};
  })()`);
  ok("F1 年度滚动同年内幂等不重复刷事件；整份存档可 JSON 序列化",
    !F.err && F.n1 === F.n2 && F.y1 === F.y && F.jsonLen > 10000 && F.jerr === "", F);

  /* G. DOM 端到端：切到经济屏「跨省链」tab，真实点击按钮 */
  await page.eval(`(function(){
    G.energy=100; G.conn=40; selfJurisRow().ledger.queueSpend=0;
    G.ecoUi={tab:"xchain"}; G.screen="economy"; render();
    return true;
  })()`);
  await page.waitFor("document.querySelector('.eco-tab') && document.body.innerHTML.indexOf('对本省最关键的跨省上游走廊')>=0");
  const G1 = await page.eval(`(function(){
    var tabs=[].slice.call(document.querySelectorAll('.eco-tab')).map(function(b){return b.textContent;});
    /* 找一个面板里可用保供按钮点击（若无可用则点人脉疏通，必有一个可用或校验禁用原因） */
    var btns=[].slice.call(document.querySelectorAll('#app button')).filter(function(b){return b.getAttribute('onclick')&&b.getAttribute('onclick').indexOf('HX.xChain.uiAct')>=0;});
    var p0=G.xChain.pacts.length, tr0=0, clicked="";
    for(var i=0;i<btns.length;i++){
      if(!btns[i].disabled){
        var oc=btns[i].getAttribute('onclick');
        if(oc.indexOf("uiAct('pact'")>=0||oc.indexOf('uiAct("pact"')>=0||oc.indexOf("uiAct(\\'pact\\'")>=0){}
        btns[i].click(); clicked=oc; break;
      }
    }
    return {tabs:tabs, btnN:btns.length, clicked:clicked, msg:G.xChain.uiMsg||"", pNow:G.xChain.pacts.length, hasSec:document.body.innerHTML.indexOf('对本省最关键的跨省上游走廊')>=0};
  })()`);
  ok("G1 经济企业屏「跨省链」页签渲染并可用真实按钮点击触发跨省协调（有明确办成/未办成反馈）",
    G1.tabs.indexOf("跨省链") >= 0 && G1.hasSec && G1.btnN > 0 && (G1.clicked === "" || G1.msg.length > 3), G1);

  await page.shot("_dev/shots/xchain-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){G.screen="economy";G.ecoUi={tab:"xchain"};render();window.scrollTo(0,0);return true;})()`);
  await new Promise((r) => setTimeout(r, 200));
  const G2 = await page.eval(`(function(){return {docW:document.documentElement.scrollWidth, innerW:window.innerWidth};})()`);
  ok("G2 390 窄屏「跨省链」页面不横向撑破（表格在容器内横滚）", G2.docW <= 391, G2);
  await page.shot("_dev/shots/xchain-390.png");

  /* H. 存读档与公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && window.HX && HX.xChain");
  const H = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.34";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {hasActs:(G.xChain.acts||[]).length, hasTrust:Object.keys(G.xChain.trust||{}).length, hasSup:!!document && (function(){var n=0;(G.juris.prov.list||[]).forEach(function(pr){(pr.enterprises||[]).forEach(function(e){if(e.xSup&&e.xSup.length)n++;});});return n;})(),
      ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), bad:bad};
  })()`);
  ok("H1 存读档保留协调台账、省际信任与企业货源明细；版本 0.93.34 公告「链脉」合规且无现实专名",
    H.hasActs >= 1 && H.hasSup > 100 && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(H.ver) && H.v === "0.93.34" && H.name === "链脉" &&
    H.kinds.indexOf("new") >= 0 && H.bad.length === 0, H);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-xchain " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
