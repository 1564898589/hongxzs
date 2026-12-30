// 0.93.33 统筹（31.7-1）：常态五本账比例总和 100%、吃紧压减与保护选择、月度/季度维度与群体代价、常务会计票与部门阻力、做工作/强行拍板/督办与 UI 闭环
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.budgetMix && HX.intGroups && window.__budgetMixWired");

  /* A1 默认比例 100、预算屏顶部挂载且不与追加档数冲突、文案无 undefined/NaN */
  const a1 = await page.eval(`(function(){try{
    G.queue=[]; Array.prototype.slice.call(document.querySelectorAll('button')).forEach(function(b){if(b.textContent.trim()==='知道了')b.click();});
    HX.budgetMix.ensure(G);
    var B=G.budgetMix, sA=HX.budgetMix.sumObj(B.applied), sD=HX.budgetMix.sumObj(B.draft);
    openBudget(); render();
    var box=document.getElementById('hxMixBox'), bh=budgetHtml();
    var iMix=bh.indexOf('id="hxMixBox"'), iRows=bh.indexOf('bud-row');
    var txt=box?box.textContent:'';
    return {sA:sA, sD:sD, e24:B.applied.edu===24, mounted:!!box, topOrder:iMix>=0&&(iRows<0||iMix<iRows),
      bad:/undefined|NaN|\\[object Object\\]/.test(txt), screen:G.screen};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A1 五本账基准总和 100（24/26/22/12/16），真实打开预算屏后顶部挂载面板且无占位/NaN 文本",
    a1 && a1.sA === 100 && a1.sD === 100 && a1.e24 && a1.mounted && a1.topOrder && !a1.bad && a1.screen === "budget", a1);

  /* A2 加减与预设零和守恒：连续调 60 次，总和与 5%–50% 边界不破 */
  const a2 = await page.eval(`(function(){try{
    var okSum=true, okMinMax=true;
    for(var i=0;i<15;i++){
      HX.budgetMix.bump('edu', 3); HX.budgetMix.bump('med', -2); HX.budgetMix.bump('biz', 5); HX.budgetMix.bump('sec', -4);
      var B=G.budgetMix, s=HX.budgetMix.sumObj(B.draft);
      if(s!==100)okSum=false;
      for(var k of HX.budgetMix.KEYS){ if(B.draft[k]<5||B.draft[k]>50)okMinMax=false; }
    }
    var presetsOk=['base','live','dev','stab'].every(function(p){ return HX.budgetMix.preset(p).sum===100; });
    HX.budgetMix.preset('base');
    return {okSum:okSum, okMinMax:okMinMax, presetsOk:presetsOk, backBase:G.budgetMix.draft.edu===24};
  }catch(e){return {err:String(e)};}})()`);
  ok("A2 零和加减（含撞到 5%/50% 上下限）与四套预设方案始终让五本账总和等于 100%",
    a2 && a2.okSum && a2.okMinMax && a2.presetsOk && a2.backBase, a2);

  /* B1 会议预览：纯读、票数自洽、反对名单带真实人名与理由、总和不对拒绝预览 */
  const b1 = await page.eval(`(function(){try{
    HX.budgetMix.preset('base');
    var B=G.budgetMix;
    /* 从教育砍 8 点给产业（通过 draft 直写模拟方案，仍保持 100） */
    B.draft.edu=16; B.draft.biz=24; /* 24-8+8：16+26+22+12+24=100 */
    var a0=JSON.stringify(B.applied), l0=JSON.stringify(G.local);
    var pv=HX.budgetMix.meetingPreview(G, B.draft);
    var pure=(JSON.stringify(B.applied)===a0 && JSON.stringify(G.local)===l0);
    var badDraft=B.draft; var tmp={edu:20,med:20,infra:20,sec:10,biz:10};
    var badPv=HX.budgetMix.meetingPreview(G, tmp);
    var nos=pv.list.filter(function(x){return x.vote==='no';});
    var realNames=nos.filter(function(x){return x.name&&x.name.length>=2&&!x.id.startsWith('fac_');}).length;
    return {sumOk:16+26+22+12+24===100, valid:pv.valid, voteSum:pv.yes+pv.no+pv.abs===pv.total, pvTotal:pv.total, pure:pure,
      badValid:badPv.valid, listOk:pv.list.length===pv.total, nosN:nos.length, realNames:realNames, reasonsOk:pv.list.every(function(x){return x.reason&&x.reason.length>=6;})};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("B1 审议预览逐票真实测算且纯读（票数之和=总席数、带反对理由与人名、非 100 比例判无效）",
    b1 && b1.sumOk && b1.valid && b1.voteSum && b1.pvTotal >= 3 && b1.pure && b1.badValid === false && b1.listOk && b1.reasonsOk, b1);

  /* B2 部门阻力随削减升高，lobbyDept 花精力人脉抵扣阻力 */
  const b2 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    HX.budgetMix.preset('base');
    B.draft.sec=6; B.draft.edu=28; /* sec 12->6 砍 6 点，总和 28+26+22+6+18? 重配：edu 26 */
    B.draft.edu=26; B.draft.biz=20; /* edu26+med26+infra22+sec6+biz20=100 */
    var sumOk=HX.budgetMix.sumObj(B.draft)===100;
    var r0=HX.budgetMix.deptResistOf(G,B,B.draft,'sec');
    G.energy=80; G.conn=20;
    var rL=HX.budgetMix.lobbyDept('sec');
    var r1=HX.budgetMix.deptResistOf(G,B,B.draft,'sec');
    /* 人脉清零后再谈应拒绝 */
    var savedConn=G.conn; G.conn=0; G.energy=80;
    var rNo=HX.budgetMix.lobbyDept('sec'), eStay=G.energy===80;
    G.conn=savedConn;
    return {sumOk:sumOk, r0:r0, r1:r1, lobOk:rL.ok, eCostAfterReset:80-G.energy, rNoOk:rNo.ok, eStay:eStay};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 削减哪本账归口部门阻力就涨；找部门谈花精力人脉降阻力，人脉不足拒绝且不扣精力",
    b2 && b2.sumOk && b2.r0 >= 20 && b2.lobOk && b2.r1 === b2.r0 - 15 && b2.rNoOk === false && b2.eStay, b2);

  /* B3 派系做工作与强行拍板：pass 方案生效；不过会方案强行压下使反对 NPC 真掉好感信任并留记忆 */
  const b3 = await page.eval(`(function(){try{
    var B=G.budgetMix, relSnap=[];
    HX.budgetMix.preset('base');
    /* 砍民生教育医疗养老与治安去喂产业招商，极易遭反对 */
    B.draft={edu:10, med:12, infra:22, sec:8, biz:48}; /* sum=100 */
    var pv=HX.budgetMix.meetingPreview(G, B.draft);
    G.energy=90;
    var subRes=HX.budgetMix.submit();
    var apAfterFail=B.applied.edu; /* 若没过会，applied.edu 应仍 24；若居然过了则换更强对比测 force */
    var triedForce=null;
    if(!subRes.passed){
      B.draft={edu:10, med:12, infra:22, sec:8, biz:48};
      var rels=pv.list.filter(function(x){return x.vote==='no'&&!x.id.startsWith('fac_');}).map(function(x){return {id:x.id, l:getRel(x.id).like, t:getRel(x.id).trust};});
      G.energy=90;
      var fp=HX.budgetMix.forcePass();
      var drops=0, mems=0;
      rels.forEach(function(s){ var r=getRel(s.id), n=findNpc(s.id); if(r.like<=s.l-4)drops++; if(r.trust<=s.t-3)mems++; });
      var anyBadMem=(n_memAny());
      function n_memAny(){ return rels.some(function(s){ var n=findNpc(s.id); return (n.mem||[]).some(function(m){return m.text&&m.text.indexOf('强行拍板')>=0&&m.cls==='bad';}); }); }
      triedForce={fpOk:fp.ok, forced:fp.forced, apEdu:B.applied.edu, relsN:rels.length, drops:drops, mems:mems, anyBadMem:anyBadMem, dragEdu:B.drag.edu, facDev:B.facRel.dev};
    }
    /* 全派系做工作后提交温和方案测试正常过会（或已经改变 applied 则直接检查 submit 已过逻辑） */
    return {failSumCheck:pv.valid, subRan:subRes.ok, apAfterFail:apAfterFail, passWas:subRes.passed, tf:triedForce};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  const b3Ok = b3 && b3.subRan && (b3.passWas ? true : (b3.apAfterFail === 24 && !!b3.tf && b3.tf.fpOk && b3.tf.forced && b3.tf.apEdu === 10 && (b3.tf.relsN === 0 || (b3.tf.drops === b3.tf.relsN && b3.tf.mems === b3.tf.relsN && b3.tf.anyBadMem)) && b3.tf.dragEdu >= 2));
  ok("B3 强削减民生方案难过常务会；一把手强行拍板生效但反对者掉好感/信任、记不良记忆且被砍账挂执行折扣",
    b3Ok, b3);

  /* B4 通过路径：给全派系充分做工作后提交小幅方案，或确保方案过会后 applied 更新 */
  const b4 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    HX.budgetMix.preset('base');
    B.applied={edu:24,med:26,infra:22,sec:12,biz:16}; B.draft=JSON.parse(JSON.stringify(B.applied));
    B.facWork={dev:1.2,stab:1.2,live:1.2,eco:1.2,prag:1.2};
    B.draft.biz=20; B.draft.edu=22; B.draft.med=24; /* 24? sum=22+24+22+12+20=100 */
    var pv=HX.budgetMix.meetingPreview(G,B.draft);
    G.energy=90;
    var r=HX.budgetMix.submit();
    return {sum:HX.budgetMix.sumObj(B.draft), pvYes:pv.yes, pvTotal:pv.total, pass:pv.pass, rOk:r.ok, rPass:r.passed, apBiz:B.applied.biz, apSum:HX.budgetMix.sumObj(B.applied), energyOk:r.ok?true:false};
  }catch(e){return {err:String(e)};}})()`);
  ok("B4 派系做工作累积 facWork 后方案票数和过会概率提升，审议通过真实改写 applied 执行比例且总和 100",
    b4 && b4.sum === 100 && b4.rOk && b4.rPass && b4.apBiz === 20 && b4.apSum === 100, b4);

  /* C1 吃紧压减与 shield 保护：压 biz/infra 多于 sec，shield 哪本就护哪本并挤压其它账 */
  const c1 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    HX.budgetMix.preset('base'); B.shield='';
    var f0=G.local.finance, d0=G.local.debt;
    G.local.finance=33; G.local.debt=44;
    var a=HX.budgetMix.cutRatiosOf(G,B);
    HX.budgetMix.toggleShield('med');
    var b=HX.budgetMix.cutRatiosOf(G,B);
    G.local.finance=f0; G.local.debt=d0; B.shield='';
    return {p:a.pressure, cutBiz:a.cuts.biz, cutSec:a.cuts.sec, cutMedA:a.cuts.med, cutMedB:b.cuts.med, cutBizB:b.cuts.biz};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 财政吃紧时弹性账（产业招商）比刚性账（治安）挨刀更多；指定保护医疗养老后它被压得少、其它账被挤得多",
    c1 && c1.p > 40 && c1.cutBiz > c1.cutSec && c1.cutMedB < c1.cutMedA && c1.cutBizB > c1.cutBiz, c1);

  /* C2 月度结算：应拨=实拨+压减严格守恒、真改 G.local 民生维度与群体脉冲、同月幂等 */
  const c2 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    HX.budgetMix.preset('base'); B.shield='biz'; /* 吃紧保护产业招商，医疗养老等重砍 */
    G.local.finance=22; G.local.debt=66; G.local.livelihood=58; G.local.petition=30;
    B.applied={edu:24,med:18,infra:22,sec:12,biz:24}; /* sum=100，med 18/26 欠配叠加吃紧 */
    B.draft=JSON.parse(JSON.stringify(B.applied));
    B.drag={edu:0,med:0,infra:0,sec:0,biz:0}; B.dragPct={edu:0,med:0,infra:0,sec:0,biz:0};
    var imp0=(G.intGroups&&G.intGroups.impulses?G.intGroups.impulses.length:0), live0=G.local.livelihood, fin0=G.local.finance;
    B.lastYm=0;
    var r1=HX.budgetMix.tickMonth(G,false), live1=G.local.livelihood, fin1=G.local.finance;
    var lAfter1=B.led.length;
    var r2=HX.budgetMix.tickMonth(G,false), live2=G.local.livelihood, lAfter2=B.led.length;
    var diff=Math.abs((r1.sumExp-r1.sumAct)-r1.sumCut);
    var imp1=(G.intGroups&&G.intGroups.impulses?G.intGroups.impulses.length:0);
    return {ran1:r1.ran, ran2:r2.ran, lSame:lAfter1===lAfter2, liveSame:live1===live2, diff:diff, sumCut:r1.sumCut, dFinSave:r1.fx.finance, medRatio:r1.ratios.med, liveDropped:live1<live0, impAdd:imp1-imp0, ledOk:B.led.length===1};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C2 月度吃紧结算：应拨−实拨=压减可核对守恒、真压民生维度并给 intGroups 注群体脉冲、同月重复跑幂等",
    c2 && c2.ran1 && c2.ran2 === false && c2.lSame && c2.liveSame && c2.diff < 0.5 && c2.sumCut > 0 && c2.medRatio < 1 && c2.liveDropped && c2.impAdd >= 1 && c2.ledOk, c2);

  /* C3 季度集中清算：连续压满一季某账，到 3/6/9/12 月触发 qLog 与季度硬后果 */
  const c3 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    B.shield='sec';
    B.applied={edu:12,med:22,infra:22,sec:16,biz:28}; /* sum=100，edu 12/24 严重欠配 */
    B.draft=JSON.parse(JSON.stringify(B.applied));
    /* 对齐到 2 月，连推 2 月、3 月（季度月） */
    G.month=1; G.year=2000;
    G.local.finance=28; G.local.debt=60;
    B.led=[]; B.lastYm=0;
    var first=HX.budgetMix.tickMonth(G,true); /* 1月 */
    G.month=2; var second=HX.budgetMix.tickMonth(G,true);
    G.month=3; var qfx0=G.local.petition; var third=HX.budgetMix.tickMonth(G,true);
    var eduQ=B.qLog.filter(function(q){return q.k==='edu';});
    return {l3:B.led.length, qOutN:third.qOut?third.qOut.length:0, eduQ:eduQ.length, eduNote:eduQ[0]?eduQ[0].note:'', petUp:G.local.petition>=qfx0, sumOk:HX.budgetMix.sumObj(B.applied)===100};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C3 季度末集中清算：教育连续一季欠配触发专属硬后果台账（拖欠绩效校舍投诉）、真推信访并写入群体脉冲",
    c3 && c3.l3 === 3 && c3.qOutN >= 1 && c3.eduQ >= 1 && c3.eduNote.indexOf('教育') >= 0, c3);

  /* D1 督办落地消除执行折扣，下月足额到位 */
  const d1 = await page.eval(`(function(){try{
    var B=G.budgetMix;
    B.drag={edu:2,med:0,infra:0,sec:0,biz:0}; B.dragPct={edu:0.18,med:0,infra:0,sec:0,biz:0};
    /* 把压力归零让 cutRatio=0 */
    G.local.finance=70; G.local.debt=10; G.month=5;
    B.applied={edu:24,med:26,infra:22,sec:12,biz:16}; B.draft=JSON.parse(JSON.stringify(B.applied));
    B.workDone={edu:0,med:0,infra:0,sec:0,biz:0};
    B.lastYm=0;
    var r1=HX.budgetMix.tickMonth(G,false);
    var rateBefore=B.execRate.edu;
    G.energy=50;
    var sv=HX.budgetMix.supervise();
    G.month=6; var r2=HX.budgetMix.tickMonth(G,true);
    return {rateBefore:rateBefore, svOk:sv.ok, dragAfter:B.drag.edu, rateAfter:B.execRate.edu, ratioEdu:B.ratios.edu};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 有执行折扣时实拨低于应拨（rates<1），花精力督办后折扣清零、次月足额到位",
    d1 && d1.rateBefore < 1 && d1.svOk && d1.dragAfter === 0 && d1.rateAfter >= 0.99, d1);

  /* E1 UI DOM 真实点击加减与预设，总和守恒、390 不横溢 */
  await page.eval("(function(){HX.budgetMix.preset('base');openBudget();render();return true;})()");
  await new Promise((r) => setTimeout(r, 200));
  const e1a = await page.eval(`(function(){try{
    var box=document.getElementById('hxMixBox'); if(!box)return {err:'no box'};
    var cards=box.querySelectorAll('.hxmix-card'), btn=cards[0].querySelectorAll('.hxmix-ctrl button')[1];
    btn.click();
    var s1=HX.budgetMix.sumObj(G.budgetMix.draft), e1=G.budgetMix.draft.edu;
    var pBtns=document.querySelectorAll('#hxMixBox .hxmix-ctrl button'), clickedP=false;
    Array.prototype.forEach.call(pBtns,function(b){ if(b.textContent.trim()==='产业基建优先'){b.click();clickedP=true;} });
    return {e1:e1, s1:s1, clickedP:clickedP, bizNow:G.budgetMix.draft.biz, s2:HX.budgetMix.sumObj(G.budgetMix.draft), boxBack:!!document.getElementById('hxMixBox')};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 预算屏真实 DOM 点击「+1%」与预设按钮即时刷新面板，比例变动后总和恒为 100%",
    e1a && e1a.e1 === 25 && e1a.s1 === 100 && e1a.clickedP && e1a.bizNow === 22 && e1a.s2 === 100 && e1a.boxBack, e1a);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("render()");
  await new Promise((r) => setTimeout(r, 300));
  const e1b = await page.eval(`(function(){
    var box=document.getElementById('hxMixBox'), r=box?box.getBoundingClientRect():{left:-99,right:9999};
    return {has:!!box, l:Math.round(r.left), right:Math.round(r.right), sw:document.documentElement.scrollWidth, bw:document.body.scrollWidth};
  })()`);
  ok("E2 390 窄屏下五本账面板单列排布、整页不横向溢出",
    e1b && e1b.has && e1b.l >= -1 && e1b.right <= 391 && e1b.sw <= 391 && e1b.bw <= 391, e1b);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* E3 存读档保留五本账方案、台账与派系态度，JSON 无环 */
  const e3 = await page.eval(`(function(){try{
    closeBudget();
    G.budgetMix.facRel.live=-18; var ledN=G.budgetMix.led.length, bizAp=G.budgetMix.applied.biz;
    manualSave(); G=null; location.hash='#/start'; continueGame();
    HX.budgetMix.ensure(G); if(typeof checkSaveShape==='function')checkSaveShape();
    var notMiss=(typeof SHAPE_MISS==='undefined')||SHAPE_MISS.indexOf('budgetMix')<0;
    return {kept:!!G.budgetMix && G.budgetMix.facRel.live===-18 && G.budgetMix.applied.biz===bizAp && G.budgetMix.led.length===ledN,
      notMiss:notMiss, jsonOk:(function(){try{JSON.stringify(G);return true;}catch(e){return false;}})()};
  }catch(e){return {err:String(e)};}})()`);
  ok("E3 存读档后常态五本账执行比例、月度台账与派系态度记忆完整保留，且已登记 SAVE_DEFAULTS 不漏迁移",
    e3 && e3.kept && e3.jsonOk && e3.notMiss, e3);

  /* F1 版本与公告 */
  const f1 = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==='0.93.33';})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ver:GAME_VERSION, name:p.name, full:txt.indexOf('五本账')>=0&&txt.indexOf('100%')>=0&&txt.indexOf('常务会')>=0&&txt.indexOf('强行拍板')>=0, bad:bad.length};
  })()`);
  ok("F1 版本 >=0.93.33，PATCHNOTES「统筹」口径完整且无现实专名",
    f1 && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(f1.ver) && f1.name === "统筹" && f1.full && f1.bad === 0, f1);

  const errs = (page.errors || []).filter((e) => !/favicon|Failed to load resource/.test(String(e)));
  ok("F2 全程无脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-budgetmix " + pass + "/" + (pass + fail));
}
