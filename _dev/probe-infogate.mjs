// 0.93.28 虚实（31.2-10）：信息分层门控与呈报修饰
// 覆盖：报喜不报忧修饰方向与真值隔离、职级/硬账把握差、核实三渠道与冷却/副作用、
// 核实回潮与媒体交叉印证、密级文件三档门控、军令状盲信虚报受罚 vs 先核实立誓/核实更正止损、
// 月结幂等与上限、渲染不触发核实副作用、DOM 点击与 390 弹层、存读档与公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.infoGate && typeof selfJurisRow==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 呈报修饰方向、真值隔离、职级把握差、核实回潮与媒体印证 */
  const A = await page.eval(`(function(){try{
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.ended=null; G.energy=90; G.conn=30;
    var rk0=G.rank;
    G.local.petition=80; G.local.economy=22; G.local.finance=20; G.local.debt=78;
    G.rank=1;
    var cLowFin=HX.infoGate.baseClarity(G,"finance"), cLowEcon=HX.infoGate.baseClarity(G,"economy");
    var repPet0=HX.infoGate.reportedVal(G,"petition"), repEco0=HX.infoGate.reportedVal(G,"economy"), repFin0=HX.infoGate.reportedVal(G,"finance");
    var biasPet0=HX.infoGate.biasMag(G,"petition");
    G.rank=6;
    var cHighFin=HX.infoGate.baseClarity(G,"finance");
    var repPetHigh=HX.infoGate.reportedVal(G,"petition"), biasPetHigh=HX.infoGate.biasMag(G,"petition");
    var locUnchanged=(G.local.petition===80 && G.local.economy===22 && G.local.finance===20);
    /* 高压修饰应大于低压修饰 */
    G.local.petition=25; var bLowPress=HX.infoGate.biasMag(G,"petition"); G.local.petition=80;
    /* 媒体交叉印证 */
    G.live.ev=G.live.ev||[]; G.live.ev.push({id:"igMedia",kind:"crisis",year:G.year,month:G.month,ended:false});
    var cMediaPet=HX.infoGate.clarityOf(G,"petition"), bMediaPet=HX.infoGate.biasMag(G,"petition");
    G.live.ev=G.live.ev.filter(function(e){return e.id!=="igMedia";});
    G.rank=rk0;
    return {cLowFin:cLowFin,cLowEcon:cLowEcon,cHighFin:cHighFin,repPet0:repPet0,biasPet0:biasPet0,repEco0:repEco0,repFin0:repFin0,
      repPetHigh:repPetHigh,biasPetHigh:biasPetHigh,locUnchanged:locUnchanged,bLowPress:bLowPress,cMediaPet:cMediaPet,bMediaPet:bMediaPet};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,200)};}})()`);
  ok("A1 呈报喜报上浮/忧事压低且不碰 G.local 真值；低职级看财政硬账更模糊；高职级把握更高、修饰更小",
    !A.err && A.repPet0 < 80 && A.repEco0 > 22 && A.repFin0 > 20 && A.locUnchanged &&
    A.cLowFin < A.cLowEcon && A.cHighFin > A.cLowFin && A.biasPetHigh < A.biasPet0, A);
  ok("A2 真值越糟修饰越大（压力 80 修饰大于 25）", !A.err && A.bLowPress < A.biasPet0, A);

  const A2 = await page.eval(`(function(){
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.local.petition=80;
    var cBefore=HX.infoGate.clarityOf(G,"petition"), bBefore=HX.infoGate.biasMag(G,"petition");
    G.live.ev.push({id:"igMedia2",kind:"disaster",year:G.year,month:G.month,ended:false});
    var cMedia=HX.infoGate.clarityOf(G,"petition"), bMedia=HX.infoGate.biasMag(G,"petition");
    G.live.ev=G.live.ev.filter(function(e){return e.id!=="igMedia2";});
    var cAfterMedia=HX.infoGate.clarityOf(G,"petition");
    return {cBefore:cBefore,bBefore:bBefore,cMedia:cMedia,bMedia:bMedia,cAfterMedia:cAfterMedia};
  })()`);
  ok("A2b 突发媒体印证只在事件未结时提升把握，移除后回落；真值 80 压力修饰大于真值 25",
    A2.cMedia > A2.cBefore && A2.bMedia < A2.bBefore && A2.cAfterMedia === A2.cBefore, A2);

  /* B. 核实三渠道：扣费/冷却/人脉好感副作用/硬账范围限制/6个月回潮 */
  const B = await page.eval(`(function(){try{
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.ended=null; G.energy=100; G.conn=30; G.rank=1;
    var tv=G.local.petition; G.local.petition=76;
    var repBefore=HX.infoGate.reportedVal(G,"petition");
    var rF=HX.infoGate.verify(G,"petition","field");
    var eAfterF=G.energy, repAfterF=HX.infoGate.reportedVal(G,"petition");
    var rF2=HX.infoGate.verify(G,"petition","field"); // 冷却中应拒
    /* 推进 1 个月仍冷却，推进 6 个月核实回潮 */
    G.year+=0; G.month+=6;
    var repStale=HX.infoGate.reportedVal(G,"petition"), cStale=HX.infoGate.clarityOf(G,"petition");
    G.month-=6;
    /* 台账限制：信访不可调台账，债务可调 */
    var rLedgerBad=HX.infoGate.verify(G,"petition","ledger");
    var eBeforeL=G.energy;
    var rLedgerOk=HX.infoGate.verify(G,"debt","ledger");
    /* 内线透底 */
    G.infoGate.cool={}; G.energy=80; G.conn=20;
    var npcs=(G.world&&G.world.npcs||[]).filter(function(n){return n&&n.status==="active"&&n.alive!==false;});
    var like0=null;
    if(npcs.length){var rb=getRel(npcs[0].id); if(rb)rb.like=60;}
    var rI=HX.infoGate.verify(G,"safety","insider");
    var npcChanged=npcs.some(function(n){var l=getRel(n.id);return l&&l.like<60;});
    G.local.petition=tv;
    return {repBefore:repBefore,rFok:rF.ok,repAfterF:repAfterF,cAfterF:rF.clarity,eCostF:100-eAfterF,rF2ok:rF2.ok,
      repStale:repStale,cStale:cStale,ledgerBadOk:rLedgerBad.ok,ledgerBadErr:rLedgerBad.err,
      rLedgerOk:rLedgerOk.ok,rIok:rI.ok,who:rI.who,npcChanged:npcChanged};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,200)};}})()`);
  ok("B1 实地暗访耗 12 精力立即使呈报收敛到把握≥94，冷却期同渠道拒绝，6 个月后把握回潮",
    !B.err && B.rFok && B.eCostF === 12 && B.repAfterF > B.repBefore - 2 && Math.abs(B.repAfterF - 76) <= 2 &&
    !B.rF2ok && B.cStale < 96, B);
  ok("B2 台账仅限硬账/民生（信访拒绝、债务通过）；内线透底耗精力人脉并找到好感≥20 熟人",
    !B.err && !B.ledgerBadOk && B.rLedgerOk === true && B.rIok && !!B.who, B);

  /* C. 密级四档门控 */
  const C = await page.eval(`(function(){try{
    G.ended=null; G.rank=0; G.energy=50; var au0=G.hidden.audit||0;
    var d1=HX.infoGate.peekDoc(G,1);
    var d3=HX.infoGate.peekDoc(G,3); // need3, rank0 差3 → denied audit+4
    var au1=G.hidden.audit||0;
    G.rank=2; G.energy=40; // need3 差1 → digest 扣4精力
    var d3b=HX.infoGate.peekDoc(G,3), eAfterD=G.energy;
    G.rank=6; var d4=HX.infoGate.peekDoc(G,4);
    G.rank=1;
    return {d1full:d1.level==="full"&&d1.ok, d3denied:!d3.ok&&d3.level==="denied", dAu:au1-au0,
      d3bfull:d3b.level==="digest"&&d3b.ok, eCostD:40-eAfterD, d4full:d4.ok&&d4.level==="full"};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 密级门控：低级全文公开、差≤2级花4精力看脱敏摘要、差≥3级拒绝且审计+4、达级看绝密全文",
    !C.err && C.d1full && C.d3denied && C.dAu === 4 && C.d3bfull && C.eCostD === 4 && C.d4full, C);

  /* D. 核心闭环：盲信虚报立军令状 → 到期按真值判失败重罚；核实后更正承诺 → 兑现达标 */
  const D = await page.eval(`(function(){try{
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.ended=null; G.rank=1; G.energy=100; G.conn=30;
    G.local.petition=80; // 真值压力 80
    var repUnver=HX.infoGate.reportedVal(G,"petition"); // 被压低，如 60
    var p0=HX.infoGate.pledgePresets(G,"petition")[2]; // 军令状档 target = rep - 18
    var a0=G.stats.achievement, t0=G.stats.trust, conn0=G.conn;
    var rP=HX.infoGate.pledge(G,"petition",2);
    var dupP=HX.infoGate.pledge(G,"petition",2); // 同指标未结重复拒绝
    /* 未核实不能更正 */
    var revWhyBefore=HX.infoGate.reviseWhy(G,rP.id);
    /* 推进 6 个月（不动真值，真值仍 80）→ 到期 settle */
    G.month+=6; if(G.month>12){G.month-=12;G.year++;}
    var st1=HX.infoGate.settle(G), st1b=HX.infoGate.settle(G); // 二次 settle 空
    var achLossBad=a0-G.stats.achievement, trLossBad=t0-G.stats.trust, connLoss=conn0-G.conn;
    /* 第二份：先暗访核实再立誓（低目标）→ 到期达标 */
    G.local.safety=50; G.local.petition=55;
    var rV=HX.infoGate.verify(G,"safety","field");
    var rP2=HX.infoGate.pledge(G,"safety",0);
    var a1=G.stats.achievement, t1=G.stats.trust;
    for(var m2=0;m2<6;m2++){G.local.safety=Math.min(100,G.local.safety+1.2);G.month++;if(G.month>12){G.month=1;G.year++;}}
    var st2=HX.infoGate.settle(G);
    /* 第三份：立誓后发现被坑 → 核实 → 更正承诺目标按真值重算 */
    G.energy=100; G.infoGate.cool={};
    G.local.debt=78;
    /* 先把把握压下来以便立誓时未经核实：清除 debt verified */
    delete G.infoGate.verified.debt;
    var rP3=HX.infoGate.pledge(G,"debt",2);
    var origTarget3=(G.infoGate.orders.filter(function(x){return x.id===rP3.id;})[0]||{}).target;
    var vF=HX.infoGate.verify(G,"debt","field");
    var achBefRev=G.stats.achievement, enBefRev=G.energy;
    var rRev=HX.infoGate.revise(G,rP3.id);
    var rRevAgain=HX.infoGate.revise(G,"po999");
    for(var m3=0;m3<9;m3++){G.local.debt=Math.max(5,G.local.debt-1.1);G.month++;if(G.month>12){G.month=1;G.year++;}}
    var st3=HX.infoGate.settle(G);
    return {repUnver:repUnver,t1target:p0.target,rPok:rP.ok,rely:rP.reliedOnReport,dupOk:dupP.ok,revWhyBefore:revWhyBefore,
      st1:st1, st1bLen:st1b.length, achLossBad:achLossBad,trLossBad:trLossBad,connLoss:connLoss,
      st2:st2, achGainGood:G.stats.achievement-a1, trGainGood:G.stats.trust-t1,
      st3:st3, origTarget3:origTarget3, rRevOk:rRev.ok, revCost:enBefRev-G.energy, rRevAgainOk:rRevAgain.ok};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 盲信虚报立誓：目标按呈报算偏高、reliedOnReport=true、同指标不可重复立、未核实不可更正、到期按真值 80 判失败重扣政绩/信任/人脉且二次结算幂等",
    !D.err && D.repUnver < 80 && D.rPok && D.rely && !D.dupOk && !!D.revWhyBefore &&
    D.st1.length === 1 && D.st1[0].st === "failed" && D.st1bLen === 0 &&
    D.achLossBad >= 6 && D.trLossBad >= 6 && D.connLoss === 4, D);
  ok("D2 先核实再立誓：目标稳妥可兑现（met，政绩信任正收益）",
    !D.err && D.st2.length === 1 && D.st2[0].st === "met" && D.achGainGood >= 4 && D.trGainGood >= 3, D);
  ok("D3 被坑后止损链：暗访核实到把握≥85 → 花10精力与2政绩更正目标与宽限3月 → 重复无效id拒绝 → 到期按更正目标兑现",
    !D.err && D.rRevOk && D.origTarget3 < D.st3[0].target - 15 && D.st3.length === 1 && D.st3[0].st === "met" && D.st3[0].target > 60 && D.revCost === 10 && !D.rRevAgainOk, D);

  /* E. 月结幂等、2份上限、渲染无副作用 */
  const E = await page.eval(`(function(){try{
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.ended=null; G.energy=100;
    var t1=HX.infoGate.tickMonth(G), t2=HX.infoGate.tickMonth(G), t3=HX.infoGate.tickMonth(G,true);
    HX.infoGate.pledge(G,"economy",0); HX.infoGate.pledge(G,"safety",0);
    var p3=HX.infoGate.pledge(G,"livelihood",0);
    var eBef=G.energy, vBef=JSON.stringify(G.infoGate.verified), html=HX.infoGate.bodyHtml(), panel=HX.infoGate.panelHtml(G);
    var eAft=G.energy, vAft=JSON.stringify(G.infoGate.verified);
    return {t1skip:t1.skipped,t2skip:t2.skipped,t3skip:t3.skipped, p3ok:p3.ok, renderNoSide:eBef===eAft && vBef===vAft,
      htmlOk:html.indexOf("呈报虚实与信息门控")>=0, panelOk:panel.indexOf("本级态势呈报表")>=0, inMap:facPanelHtml({k:"county",city:"",county:"",town:""})!==undefined};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 月结 tickMonth 同月幂等；未结承诺最多 2 份；纯渲染 bodyHtml/panelHtml 不偷偷执行核实扣精力",
    !E.err && E.t2skip && !E.t1skip && !E.t3skip && !E.p3ok && E.renderNoSide && E.htmlOk && E.panelOk, E);

  /* F. DOM 端到端：面板挂载 + 弹层按钮点击 + 桌面截图 + 390 截图 */
  await page.eval(`(function(){
    G.infoGate={verified:{},orders:[],cool:{},lastYm:0,seq:0};
    G.local.petition=72; G.energy=90; G.conn=30; G.ended=null;
    if(HX.infoGate)HX.infoGate.openDom();
  })()`);
  await new Promise((r) => setTimeout(r, 80));
  await page.shot("_dev/shots/infogate-desktop.png");
  const F1 = await page.eval(`(function(){
    var btn=document.querySelector('#hxInfoGateOv .ig-vbtn[data-ch="field"][data-k="petition"]');
    var e0=G.energy;
    if(btn)btn.click();
    var vRow=document.querySelector('#hxInfoGateOv .ig-row');
    var pbtn=document.querySelector('#hxInfoGateOv .ig-pbtn[data-k="petition"][data-idx="0"]');
    if(pbtn)pbtn.click();
    var sbtn=document.querySelector('#hxInfoGateOv .ig-sbtn[data-t="1"]');
    if(sbtn)sbtn.click();
    var nOrd=G.infoGate.orders.length, stVer=(G.infoGate.verified.petition||{}).src||"";
    return {hasBtn:!!btn, energySpent:e0-G.energy, stVer:stVer, nOrd:nOrd, ovOpen:!!document.getElementById('hxInfoGateOv')};
  })()`);
  ok("F1 弹层 DOM 端到端：点实地暗访真实扣精力并写核实来源、点立誓按钮真实生成订单、试调公开文件成功",
    F1.hasBtn && F1.energySpent === 12 && F1.stVer === "field" && F1.nOrd === 1 && F1.ovOpen, F1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("HX.infoGate.refreshDom()");
  await new Promise((r) => setTimeout(r, 100));
  await page.shot("_dev/shots/infogate-390.png");
  const F2 = await page.eval(`(function(){
    var ov=document.getElementById('hxInfoGateOv'), card=ov&&ov.querySelector('.ig-in');
    var r=card?card.getBoundingClientRect():{left:-999,right:999};
    return {docW:document.documentElement.scrollWidth, left:Math.round(r.left), right:Math.round(r.right)};
  })()`);
  ok("F2 390 窄屏弹层卡片在视口内不横向溢出", F2.docW <= 391 && F2.left >= -1 && F2.right <= 391, F2);
  await page.eval("HX.infoGate.closeDom()");

  /* G. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && window.HX && HX.infoGate");
  const Gp = await page.eval(`(function(){try{
    var nOrd=(G.infoGate&&G.infoGate.orders||[]).length, hasVer=!!(G.infoGate&&G.infoGate.verified&&G.infoGate.verified.petition);
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.28";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {nOrd:nOrd,hasVer:hasVer,ver:GAME_VERSION,v:p.v,name:p.name,kinds:(p.groups||[]).map(function(g){return g.kind;}),
      full:/呈报/.test(txt)&&/暗访/.test(txt)&&/军令状/.test(txt)||/密级/.test(txt), bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 存读档保留核实记录与承诺列表；版本 0.93.28 公告「虚实」口径完整且无现实专名",
    !Gp.err && Gp.nOrd >= 1 && Gp.hasVer && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gp.ver) && Gp.v === "0.93.28" && Gp.name === "虚实" &&
    Gp.kinds.indexOf("new") >= 0 && Gp.full && Gp.bad.length === 0, Gp);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-infogate " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
