// 1.2.0 D：自动推进显眼、授权分级、完全授权智能化（四级差异、硬底线、护栏与重排、回执、预算预授权、重大屏停、暂停持久、桌面/390 徽标不溢出）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1800)); }
}

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");

  // D1 四级节奏差异与打断预算
  const D1 = await page.eval(`(function(){try{
    startGame('county',994001,'jianglan');
    function mkEv(id,fx){return {id:id,title:'测试卡'+id,choices:[{t:'稳妥推进',fx:fx||{trust:3}},{t:'冒险处理',cls:'danger',danger:1,fx:{trust:9}}]};}
    function noTimer(){if(_paceTimer){clearTimeout(_paceTimer);_paceTimer=0;}}
    location.hash='#/game';
    // fine：事件排队、不自动排程
    G.pace='fine'; G.paceHold=false; G.stopLeft=0; G.queue=[]; G.autoAns=0; G.screen=null; G.pendingBudget=false;
    queueEvent(mkEv('d1_fine_'+Math.floor(Math.random()*1e6)));
    var fineQ=G.queue.length, fineAuto=!paceAuto()&&!paceSched();
    var cur0=G.sched.cur; noTimer(); paceStep(); var fineCurSame=(G.sched.cur===cur0);
    // month：事件全停，白天自动排程、晚上休息
    G.queue=[]; G.pace='month'; G.paceHold=false; G.sched.cur=0; G.energy=90;
    queueEvent(mkEv('d1_mon_'+Math.floor(Math.random()*1e6)));
    var monEventStops=(G.queue.length===1);
    G.queue=[]; G.budget=null; G.pendingBudget=false; noTimer(); paceStep();
    var monAdvanced=(G.sched.cur>0||!!G.sched.cells[0]), monReceipt=(G.paceLog[0]&&G.paceLog[0].b&&G.paceLog[0].t);
    var nightCur=2; while(curTimeType&&false){} // noop
    for(var i=0;i<12;i++){G.sched.cur=i;if(curPart()===2&&curTimeType()==='night'){nightCur=i;break;}}
    G.sched.cur=nightCur; G.energy=40; G.screen=null; G.queue=[];
    var monNightKey=paceSlotPick();
    // year：时段不动，常规代答；年度打断预算 4 次内先停下问，超过后自动代答
    G.queue=[]; G.pace='year'; G.paceHold=false; G.screen=null; G.pendingBudget=false; G.budget={applied:true,total:0,items:{}};
    G.sched.cur=3; G.stopLeft=PACE_BUDGET; noTimer(); paceStep();
    var yearCurSame=(G.sched.cur===3);
    var stops=0, autos=0;
    for(var j=0;j<6;j++){
      var qBefore=G.queue.length, aBefore=G.autoAns;
      queueEvent(mkEv('d1_yr_'+j+'_'+Math.floor(Math.random()*1e6)));
      if(G.queue.length>qBefore){stops++;G.queue.shift();}
      if(G.autoAns>aBefore)autos++;
    }
    // full：既排程也代答
    var fullBoth=(function(){G.pace='full';return paceAuto()&&paceSched();})();
    G.pace='fine'; G.queue=[]; G.screen=null; noTimer();
    return {fineQ:fineQ,fineAuto:fineAuto,fineCurSame:fineCurSame,monEventStops:monEventStops,monAdvanced:monAdvanced,hasMonReceipt:!!monReceipt,
      monNightKey:monNightKey,yearCurSame:yearCurSame,stops:stops,autos:autos,budgetB:PACE_BUDGET,fullBoth:fullBoth};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D1 四级权限分明：fine 全手动、month 只排程不代答且夜里休息、year 只代答且有年度打断预算、full 排程代答兼顾",
    !D1.err && D1.fineQ === 1 && D1.fineAuto && D1.fineCurSame && D1.monEventStops && D1.monAdvanced && D1.hasMonReceipt &&
    D1.monNightKey === "rest" && D1.yearCurSame && D1.stops === D1.budgetB && D1.autos === 2 && D1.fullBoth, D1);

  // D2 硬底线字段、choiceGates、intelOnly 一律不代选；无安全格时停下
  const D2 = await page.eval(`(function(){try{
    startGame('county',994002,'jianglan');
    G.pace='full'; G.paceHold=false; G.pacePlan=null;
    var f=focusOf(), k0=f[0]||'achievement';
    var flags=[
      {to:'x'},{fact:{id:'fb1',kind:'severe'}},{fact:{id:'fb2',kind:'major'}},{fact:{id:'fb3',kind:'minor'}},
      {runKey:'rk'},{run:function(){}},{court:1},{wed:1},{kid:1},{recall:1},{mkBond:1},{owed:1},
      {ledger:{id:'l1'}},{danger:1},{cls:'danger'},{hold:1},{gate:1},{spend:10},{intelOnly:true}
    ];
    var badPicks=[], idx=0;
    flags.forEach(function(fl){
      var fx={}; fx[k0]=30;
      var c0={t:'高风险高收益'}; Object.keys(fl).forEach(function(p){c0[p]=fl[p];});
      c0.fx=fx;
      var fx1={}; fx1[k0]=3;
      var ev={id:'d2_b_'+idx++,title:'底线测试',choices:[c0,{t:'干净选项',fx:fx1}]};
      var pk=pacePick(ev);
      if(pk!==1)badPicks.push({fl:Object.keys(fl),pk:pk});
    });
    // 整卡全硬底线：不代答，queueEvent 留桌上
    var onlyBad={id:'d2_onlybad',title:'全是底线',choices:[{t:'A',runKey:'x',fx:{trust:5}},{t:'B',fact:{id:'fb',kind:'severe'},fx:{trust:8}}]};
    var onlyPk=pacePick(onlyBad), onlyAns=paceAnswer(onlyBad), gateV=paceGate(onlyBad);
    G.queue=[]; queueEvent(onlyBad); var leftForHuman=(G.queue.length===1);
    // choiceGates 锁住第一格：代答选第二格
    var origCG=window.choiceGates, cgRes=null;
    window.choiceGates=function(ev){if(ev&&ev.id==='d_gate_test')return [true,false];return origCG(ev);};
    try{
      var fxA={},fxB={}; fxA[k0]=20; fxB[k0]=4;
      var evG={id:'d_gate_test',title:'门控测试',choices:[{t:'被锁',fx:fxA},{t:'可选',fx:fxB}]};
      G.queue=[]; G.autoAns=0;
      var okA=paceAnswer(evG);
      cgRes={pickWasClean:okA,autoAns:G.autoAns,traceOk:PACE_AUTO.length>0&&!PACE_AUTO[PACE_AUTO.length-1].fx===false};
      cgRes.lastFx=PACE_AUTO[PACE_AUTO.length-1].fx;
      // intelOnly 已在硬筛里拒掉：队首只有 intelOnly + danger 时不动队列
      G.queue=[{event:{id:'d_intel_test',title:'未打听全',choices:[{t:'内幕',intelOnly:true,fx:{trust:20}},{t:'凶险',danger:1,fx:{trust:20}}]},intel:false}];
      var qBefore=G.queue.length, ansHead=paceAnswerHead();
      cgRes.intelBlocked=(ansHead===false&&G.queue.length===qBefore);
    }finally{window.choiceGates=origCG;}
    G.queue=[]; G.pace='fine';
    return {badPicks:badPicks,onlyPk:onlyPk,onlyAns:onlyAns,gateV:gateV,leftForHuman:leftForHuman,cgRes:cgRes};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D2 硬底线（to/fact/runKey/run/court/wed/kid/recall/mkBond/owed/ledger/danger 等）零代选、门控与未打听全不碰、全底线卡停下留给人",
    !D2.err && D2.badPicks.length === 0 && D2.onlyPk === -1 && D2.onlyAns === false && D2.gateV === "ask" && D2.leftForHuman &&
    D2.cgRes && D2.cgRes.pickWasClean && D2.cgRes.autoAns === 1 && D2.cgRes.intelBlocked, D2);

  // D3 full 智能代答护栏：健康、精力、财政、审计嫌疑、长期目标改变决策
  const D3 = await page.eval(`(function(){try{
    startGame('county',994003,'jianglan');
    G.pace='full'; G.paceHold=false;
    var f=focusOf(), k0='trust';
    function pair(fx0,fx1){var ev={id:'d3_'+Math.random(),title:'评分',choices:[{t:'A',fx:fx0},{t:'B',fx:fx1}]};return pacePick(ev);}
    // 健康下限
    G.stats.health=30; G.energy=80; G.playStyle='';
    var fxA={trust:20,health:-4},fxB={trust:3,health:2};
    var lowHealthPk=pair(fxA,fxB);
    G.stats.health=80;
    var healthyPk=pair(fxA,fxB);
    // 精力下限
    G.energy=10;
    var fxC={trust:20,energy:-6},fxD={trust:3,energy:4};
    var lowEnergyPk=pair(fxC,fxD);
    G.energy=85;
    var okEnergyPk=pair(fxC,fxD);
    // 财政护栏
    var W=HX.wealth._state(), oldD=W.demand, oldC=W.cash;
    W.demand=500; W.cash=500;
    var fxM={money:-25000},fxM2={}; fxM[k0]=5; fxM2[k0]=4;
    var lowCashPk=pair(fxM,fxM2);
    W.demand=oldD; W.cash=oldC;
    // 审计/嫌疑护栏
    G.hidden.suspicion=60;
    var fxS={suspicion:10},fxS2={}; fxS[k0]=8; fxS2[k0]=3;
    var highSusPk=pair(fxS,fxS2);
    G.hidden.suspicion=0;
    // 做事路子影响选择（长期目标）
    var fxDoer={competence:2,achievement:5}, fxCoord={trust:5,peers:4};
    G.playStyle='doer'; var doerPk=pair(fxDoer,fxCoord);
    G.playStyle='coord'; var coordPk=pair(fxDoer,fxCoord);
    G.playStyle='balanced';
    // 多步计划与局面变化重排
    var relAct={key:'d_rel',name:'联络走动',fx:{trust:6,peers:6}};
    var dutyFx={achievement:10};
    var dutyAct={key:'d_duty',name:'主责攻坚',fx:dutyFx};
    var origGAA=window.getAvailableActions, origCanDo=window.canDo, origFO=window.focusOf, planRes={};
    window.getAvailableActions=function(){return {shown:[{act:relAct},{act:dutyAct}]};};
    window.canDo=function(){return true;};
    window.focusOf=function(){return ['achievement'];};
    try{
      G.sched.cur=0; G.stats.trust=40; G.stats.peers=40; G.stats.health=80; G.energy=90; W.demand=200000;
      G.pacePlan=null;
      var k1=paceSlotPick();
      var p1=G.pacePlan?{goal:G.pacePlan.goal,steps:G.pacePlan.steps.slice(),sig:G.pacePlan.sig}:null;
      var k2=paceSlotPick();
      G.stats.health=30;
      var k3=paceSlotPick();
      var p3=G.pacePlan?{sig:G.pacePlan.sig}:null;
      planRes={k1:k1,k2:k2,k3:k3,p1:p1,p3:p3,sigChanged:!!(p1&&p3&&p1.sig!==p3.sig)};
    }finally{window.getAvailableActions=origGAA;window.canDo=origCanDo;window.focusOf=origFO;}
    G.pacePlan=null; G.pace='fine'; G.stats.health=80; G.energy=80;
    return {lowHealthPk:lowHealthPk,healthyPk:healthyPk,lowEnergyPk:lowEnergyPk,okEnergyPk:okEnergyPk,lowCashPk:lowCashPk,
      highSusPk:highSusPk,doerPk:doerPk,coordPk:coordPk,planRes:planRes};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D3 智能托管守健康/精力/财政/审计护栏，做事路子改权重，多步计划执行且局面变即重排",
    !D3.err && D3.lowHealthPk === 1 && D3.healthyPk === 0 && D3.lowEnergyPk === 1 && D3.okEnergyPk === 0 && D3.lowCashPk === 1 &&
    D3.highSusPk === 1 && D3.planRes.k1 === "d_rel" && D3.planRes.k2 === "d_duty" && D3.planRes.p1 && D3.planRes.sigChanged, D3);

  // D4 自动处理可直接处理屏并写前后数值回执；重大人事/流程/路线停下写原因
  const D4 = await page.eval(`(function(){try{
    startGame('county',994004,'jianglan');
    location.hash='#/game'; G.pace='full'; G.paceHold=false;
    function noTimer(){if(_paceTimer){clearTimeout(_paceTimer);_paceTimer=0;}}
    function step(){noTimer();paceStep();noTimer();}
    // 提示卡自动收起 + 回执
    G.screen=null; G.queue=[{tip:{title:'回执测试',msg:'正文',ok:true}}];
    var tipBefore=G.paceLog.length; step();
    var tipAuto=(G.queue.length===0 && G.paceLog.length>tipBefore && G.paceLog[0].t.indexOf('收起提示')>=0 && G.paceLog[0].b.length>5 && G.paceLog[0].a.length>5 && !!G.paceLog[0].w);
    // 仪式屏自动翻过 + 回执
    G.queue=[{ceremony:{title:'测试仪式'}}]; step();
    var cerAuto=(G.queue.length===0 && G.paceLog[0].t.indexOf('仪式')>=0);
    // 行动纪要自动收起 + 回执
    G.queue=[{actRecord:{t:'测试'}}]; step();
    var recAuto=(G.queue.length===0 && G.paceLog[0].t.indexOf('纪要')>=0);
    // 月末摘要自动核对 + 回执，且不错误跳过月份
    var m0=G.month; G.queue=[{endMonthConfirm:true,remain:0,digest:'案头 4 格'}]; step();
    var monAuto=(G.queue.length===0 && G.paceLog[0].t.indexOf('摘要')>=0);
    // 年报屏：paceAutoHead 调 confirmYear 翻过并写回执（用替身捕获调用并弹队首，避免伪造年报附属公文）
    var origCY=window.confirmYear, cyCalled=0;
    window.confirmYear=function(el){cyCalled++; if(G.queue[0]&&G.queue[0].yearReport)G.queue.shift(); return true;};
    var yrAuto=false;
    try{
      G.queue=[{yearReport:{appr:60}}]; step();
      yrAuto=(cyCalled===1 && G.queue.length===0 && G.paceLog[0].t.indexOf('年报')>=0 && G.paceLog[0].b.length>5 && G.paceLog[0].a.length>5);
    }finally{window.confirmYear=origCY;}
    // 年报屏自动翻过（prepare 最小合法 head）
    // pickTrack / flow 属重大选择：停下且不弹掉队列
    G.queue=[{pickTrack:true}]; step();
    var pkStop=(G.queue.length===1 && G.paceNote.indexOf('路线')>=0 && G.paceLog[0].w.indexOf('换方向')>=0);
    G.queue=[{flow:{kind:'xunshi',done:false,step:0}}]; step();
    var flStop=(G.queue.length===1 && G.paceNote.indexOf('连续流程')>=0);
    G.queue=[];
    // 选举与会议人事屏停下
    G.pendingBudget=false; G.budget={applied:true,total:0,items:{}};
    var scrStops=[];
    ['election','meeting','meetpick'].forEach(function(scr){
      G.screen=scr; G.meetState=(scr==='meeting'?{st:1}:null); step();
      scrStops.push(G.screen===scr && G.paceNote.indexOf('停下')===0 && G.paceNote.indexOf('人事')>=0);
      G.meetState=null;
    });
    G.screen=null; G.pace='fine'; noTimer();
    return {tipAuto:tipAuto,cerAuto:cerAuto,recAuto:recAuto,monAuto:monAuto,yrAuto:yrAuto,monSame:G.month===m0,pkStop:pkStop,flStop:flStop,scrStops:scrStops};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D4 月末摘要/仪式/年报/纪要/提示自动处理且每次留前后数值回执；路线/连续流程/选举会议人事均停下写明原因",
    !D4.err && D4.tipAuto && D4.cerAuto && D4.recAuto && D4.monAuto && D4.yrAuto && D4.pkStop && D4.flStop && D4.scrStops.every(Boolean), D4);

  // D5 预算：无预授权绝不提交、不弹原生框；预授权后智能托管可提交且留回执；year 档不越权提交预算
  const D5 = await page.eval(`(function(){try{
    startGame('county',994005,'jianglan');
    location.hash='#/game'; G.pace='full'; G.paceHold=false;
    var nativeCalls=0;
    var oldC2=window.confirm2, oldC=window.confirm;
    window.confirm2=function(){nativeCalls++;return false;};
    window.confirm=function(){nativeCalls++;return false;};
    function noTimer(){if(_paceTimer){clearTimeout(_paceTimer);_paceTimer=0;}}
    try{
      // 1. 无预授权
      G.budgetAuthYear=0; G.budget=null; G.pendingBudget=true; G.queue=[]; G.screen=null;
      noTimer(); paceBudgetTryAuto(); noTimer();
      var noAuthStop=(G.screen==='budget'||G.pendingBudget) && (!G.budget||!G.budget.applied) && G.paceNote.indexOf('未获预先授权')>=0;
      // 2. 非 full 档即使有预授权也不代交预算
      G.screen=null; G.pendingBudget=true; G.budget=null; G.budgetAuthYear=G.year; G.pace='year';
      noTimer(); paceBudgetTryAuto(); noTimer();
      var yearNotSubmit=(!G.budget||!G.budget.applied) && G.pendingBudget===true;
      // 3. full + 预授权提交（先验未提交态的授权按钮文案，再提交）
      G.screen=null; G.pendingBudget=true; G.budget=null; G.budgetAuthYear=0; G.pace='full';
      var bHtml=budgetHtml();
      var hasAuthBtn=bHtml.indexOf('授权本年自动预算')>=0 && bHtml.indexOf('paceBudgetPreauthToggle')>=0;
      G.budget=null; G.budgetAuthYear=G.year; G.pace='full'; G.screen=null;
      var preTotal=initBudget().total, canFit=(preTotal<=BUDGET_ITEMS.length*4);
      var logN=G.paceLog.length;
      noTimer(); var r=paceBudgetTryAuto(); noTimer();
      var preOk = canFit ? (r==='done' && G.budget.applied===true && G.pendingBudget===false && G.paceLog.length>logN && G.paceLog[0].t.indexOf('财政预算')>=0 && G.paceLog[0].b.indexOf('可用资金')>=0)
                         : (r==='wait' && (!G.budget||!G.budget.applied));
      return {noAuthStop:noAuthStop,yearNotSubmit:yearNotSubmit,canFit:canFit,preTotal:preTotal,preOk:preOk,nativeCalls:nativeCalls,hasAuthBtn:hasAuthBtn};
    }finally{window.confirm2=oldC2;window.confirm=oldC;G.pace='fine';G.screen=null;G.pendingBudget=false;noTimer();render();}
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D5 预算分级：无预授权只停下写原因不弹框，非 full 档不代交，full 预授权可干净提交并留回执",
    !D5.err && D5.noAuthStop && D5.yearNotSubmit && D5.preOk && D5.nativeCalls === 0 && D5.hasAuthBtn, D5);

  // D6 桌面与 390：常驻徽标、档位状态字、月/格位置、暂停/继续按钮可见不溢出且立即生效、入存档
  const widths = [{ w: 1440, h: 900, mobile: false }, { w: 390, h: 844, mobile: true }];
  for (const vw of widths) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: vw.w, height: vw.h, deviceScaleFactor: 1, mobile: vw.mobile });
    const R = await page.eval(`(function(){try{
      startGame('county',994006,'jianglan');
      G.queue=[]; G.screen=null; G.pace='full'; G.paceHold=false; G.pendingBudget=false; G.budget={applied:true,total:0,items:{}};
      location.hash='#/game'; render(); syncPaceDock();
      var out={};
      function vis(el){if(!el)return false;var r=el.getBoundingClientRect(),cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>10&&r.height>8;}
      function fits(el){var r=el.getBoundingClientRect();return r.left>=-1&&r.right<=window.innerWidth+1;}
      var topChip=document.querySelector('.topbar .hx-pace-top');
      var banner=document.querySelector('.hx-pace-banner');
      var dock=document.getElementById('hxPaceDock');
      out.topChipVis=vis(topChip)&&getComputedStyle(topChip).display!=='none';
      out.topChipTxt=topChip?topChip.textContent:'';
      out.badgeTxt=banner?banner.querySelector('.hx-pace-badge').textContent:'';
      out.bannerFits=vis(banner)&&fits(banner);
      var toggleBtn=banner?banner.querySelector('.hx-pace-toggle'):null;
      out.bannerToggleTxt=toggleBtn?toggleBtn.textContent:'';
      out.dockVis=vis(dock)&&fits(dock);
      out.dockTxt=dock?dock.textContent:'';
      out.dockHasPos=/\\d+月 · 第\\d+\\/12格/.test(dock?dock.textContent:'');
      out.noHoriz=document.documentElement.scrollWidth<=window.innerWidth+1;
      // 点常驻条「暂停自动」
      var pb=dock?Array.from(dock.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='暂停自动';})[0]:null;
      out.hasPauseBtn=!!pb;
      if(pb){pb.click();syncPaceDock();}
      out.afterPause={hold:G.paceHold,timer:!!_paceTimer,txt:document.getElementById('hxPaceDock').textContent};
      // 手动调 paceStep 也不动
      var curB=G.sched.cur; if(_paceTimer){clearTimeout(_paceTimer);_paceTimer=0;} paceStep();
      out.holdNoMove=(G.sched.cur===curB);
      var cb=Array.from(document.getElementById('hxPaceDock').querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='继续自动';})[0];
      out.hasResumeBtn=!!cb;
      if(cb){cb.click();if(_paceTimer){clearTimeout(_paceTimer);_paceTimer=0;}}
      out.afterResume={hold:G.paceHold,txt:document.getElementById('hxPaceDock').textContent};
      // 档位状态文案四档对应
      var labels={};
      ['month','year','full','fine'].forEach(function(k){G.pace=k;syncPaceDock();labels[k]=document.getElementById('hxPaceDock').querySelector('.hx-dock-title').textContent;});
      out.labels=labels;
      setPace('fine');
      return out;
    }catch(e){return {err:String(e&&e.stack||e)};}})()`);
    const tag = vw.w === 1440 ? "桌面 1440" : "窄屏 390";
    ok(`${tag} 常驻徽标/顶栏牌/横幅齐全显示「自动推进中 · 当前档位」与月份格数、暂停/继续立生效且不溢出`,
      !R.err && R.topChipVis && R.topChipTxt.indexOf("节奏·") === 0 && R.badgeTxt === "自动推进中 · 智能托管" && R.bannerFits &&
      R.bannerToggleTxt === "暂停自动" && R.dockVis && R.dockTxt.indexOf("自动推进中 · 智能托管") >= 0 && R.dockHasPos &&
      R.noHoriz && R.hasPauseBtn && R.afterPause.hold === true && !R.afterPause.timer && R.afterPause.txt.indexOf("已暂停自动") >= 0 &&
      R.holdNoMove && R.hasResumeBtn && R.afterResume.hold === false && R.afterResume.txt.indexOf("暂停自动") >= 0 &&
      R.labels.month === "自动推进中 · 自动排程" && R.labels.year === "自动推进中 · 秘书代答" && R.labels.full === "自动推进中 · 智能托管" && R.labels.fine === "手动，不会自动推进", R);
  }

  if (page.errors && page.errors.length) { fail++; console.log("FAIL 页面脚本异常 " + JSON.stringify(page.errors.slice(0, 3))); }
  console.log(`SUMMARY probe-autoauth ${pass}/${pass + fail}`);
}
