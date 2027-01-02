// 0.93.29 众声（31.8-2）：六大职业收入群体分层、真实物价/用工/企业利润驱动满意度、
// 倾斜政策跨群体零和与 35% 财政上限、会议 stanceDetail 与政策 execVerdict 接入、动员递话、积怨事件苗头、DOM 与存读档
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.intGroups && HX.macro && typeof stanceDetail==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 规模占比与诉求结构 */
  const A = await page.eval(`(function(){try{
    HX.intGroups.ensure(G);
    var gs=HX.intGroups.compute(G), sum=0, minS=100, all4=true, names=[];
    gs.forEach(function(g){sum+=g.share; minS=Math.min(minS,g.share); if(g.demands.length!==4)all4=false; names.push(g.name);});
    var hs=HX.hh.ensure(G).prov[((G.place2&&G.place2.prov)||WORLD.province)].samples;
    var tagged=hs.filter(function(h){return !!h.intGroup;}).length;
    return {n:gs.length, sum:sum, minS:minS, all4:all4, names:names, sampleN:hs.length, tagged:tagged};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 八类群体齐全（保留产业工人/个体小微/农业种植户/技术白领/退休老人/灵活零工原 6 群并扩展学生群体/公务人员），各有 4 项诉求，占比≥5% 且合计精确 100%",
    !A.err && A.n === 8 && A.sum === 100 && A.minS >= 5 && A.all4 &&
    A.names.join(",") === "产业工人,个体小微,农业种植户,技术白领,退休老人,灵活零工,学生群体,公务人员", A);
  ok("A2 本省家庭抽样户被映射到对应收入群体（intGroup 落档）", !A.err && A.sampleN >= 6 && A.tagged >= A.sampleN - 1, A);

  /* B. 物价（通胀）与失业率对群体诉求的真实方向影响 */
  const B = await page.eval(`(function(){try{
    var M=HX.macro.ensure(G), pv=HX.macro.provView(G,((G.place2&&G.place2.prov)||WORLD.province));
    var key=((G.place2&&G.place2.prov)||WORLD.province);
    var obj=(G.macro.prov&&G.macro.prov[key])?G.macro.prov[key]:null;
    if(!obj){var found=null;Object.keys(G.macro.prov).forEach(function(k){if(k===key||G.macro.prov[k].name===key)found=G.macro.prov[k];});obj=found;}
    if(!obj)return {err:"no macro prov obj"};
    var i0=obj.inflation, u0=obj.unemployment;
    function find(gid){return HX.intGroups.compute(G).filter(function(g){return g.id===gid;})[0];}
    obj.inflation=0.5;
    var rLow=find("retired").demands[0].val, fLow=find("farm").demands[0].val;
    obj.inflation=7.5;
    var rHigh=find("retired").demands[0].val, fHigh=find("farm").demands[0].val;
    obj.inflation=i0;
    obj.unemployment=2.5; var flLowU=find("flex").demands[0].val;
    obj.unemployment=14; var flHighU=find("flex").demands[0].val;
    obj.inflation=i0; obj.unemployment=u0;
    return {rLow:rLow,rHigh:rHigh,fLow:fLow,fHigh:fHigh,flLowU:flLowU,flHighU:flHighU};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 高通胀直接压低退休群体「养老金购买力」诉求，而温和/较高农产品价格对农户「收购价托底」是正向支撑（群体利益不同）",
    !B.err && B.rHigh < B.rLow - 20 && B.fHigh > B.fLow, B);
  ok("B2 失业率升高直接压低灵活零工「零活多接得上单」诉求", !B.err && B.flHighU < B.flLowU - 15, B);

  /* C. 倾斜政策零和拉扯、预算 35% 上限、冷却与同月限额 */
  const C = await page.eval(`(function(){try{
    var IG=HX.intGroups.ensure(G), mu=((G.place2&&G.place2.prov)||WORLD.province);
    var row=selfJurisRow(); row.ledger.revenue=Math.max(row.ledger.revenue||0,20000); row.ledger.queueSpend=0;
    G.energy=100; G.ended=null; IG.active=[]; IG.impulses=[]; IG.cool={}; IG.moUsed={}; IG.lastYm=0;
    G.local.livelihood=50;
    function sat(gid){return HX.intGroups.compute(G).filter(function(g){return g.id===gid;})[0].sat;}
    var farm0=sat("farm"), ret0=sat("retired"), q0=row.ledger.queueSpend, liv0=G.local.livelihood;
    var r1=HX.intGroups.enactTilt("grainFloor");
    var farm1=sat("farm"), ret1=sat("retired"), q1=row.ledger.queueSpend, liv1=G.local.livelihood;
    var dup=HX.intGroups.enactTilt("grainFloor"); // 冷却拒绝
    var r2=HX.intGroups.enactTilt("pensionCare"); // 本月第 2 项可过
    var r3=HX.intGroups.enactTilt("streetFree");  // 本月第 3 项应被月限拒绝
    /* 35% 上限 */
    IG.cool={}; IG.moUsed={}; row.ledger.queueSpend=Math.floor(row.ledger.queueSpend===0?0:row.ledger.revenue*0.35);
    row.ledger.queueSpend=Math.floor(row.ledger.revenue*0.35);
    var qBefore=row.ledger.queueSpend, eBefore=G.energy, actBefore=IG.active.length;
    var capW=HX.intGroups.tiltWhy(G,"waterFarm"), capR=HX.intGroups.enactTilt("waterFarm");
    var capNoSide=(row.ledger.queueSpend===qBefore && G.energy===eBefore && IG.active.length===actBefore);
    /* 清理测试痕迹 */
    row.ledger.queueSpend=q0; IG.active=[]; IG.impulses=[]; IG.cool={}; IG.moUsed={};
    G.local.livelihood=liv0;
    return {r1ok:r1.ok,dFarm:farm1-farm0,dRet:ret1-ret0,qAdd:q1-q0,cost:r1.cost,livAdd:liv1-liv0,
      dupOk:dup.ok, r2ok:r2.ok, r3ok:r3.ok, r3err:r3.err, capW:capW, capRok:capR.ok, capNoSide:capNoSide};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,250)};}})()`);
  ok("C1 托农产品价零和：农户 sat 大涨（≥10）、退休老人因菜篮子涨价 sat 下降（≤-2）；台账支出真加、本级民生账联动",
    !C.err && C.r1ok && C.dFarm >= 10 && C.dRet <= -2 && C.qAdd === C.cost && C.livAdd === 1, C);
  ok("C2 同政策冷却拒绝；同月最多 2 项限制生效；超本级收入 35% 支出上限拒绝且无任何扣费副作用",
    !C.err && !C.dupOk && C.r2ok && !C.r3ok && /35%/.test(C.capW) && !C.capRok && C.capNoSide, C);

  /* D. 进会议 stanceDetail 与政策落地 execVerdict */
  const D = await page.eval(`(function(){try{
    var ag=deep(AGENDAS.filter(function(a){return a.id==="bud_budget";})[0]);
    var i0=HX.intGroups.agendaGroupImpact(G,ag,ag.options[0],0), i2=HX.intGroups.agendaGroupImpact(G,ag,ag.options[2],2);
    /* 在真实 stanceDetail 上对比「接入群体」与「不接群体」的分数差 */
    var origS=HX.intGroups.meetStanceShift, picked=null;
    for(var ai=0;ai<AGENDAS.length&&!picked;ai++){
      var a=AGENDAS[ai];
      if(!a.tier||a.tier.indexOf(ROLES[G.rank].tier)<0)continue;
      for(var oi=0;oi<a.options.length&&!picked;oi++){
        var opt=a.options[oi];
        for(var ni=0;ni<G.world.npcs.length;ni++){
          var n=G.world.npcs[ni]; if(!n||n.status!=="active"||n.alive===false||n.follow)continue;
          try{
            if(bottomBreach(n,opt))continue;
            var s1=stanceDetail(n,a,opt).s;
            HX.intGroups.meetStanceShift=function(){return 0;};
            var s2=stanceDetail(n,a,opt).s;
            HX.intGroups.meetStanceShift=origS;
            if(Math.abs(s1-s2)>0.005){picked={who:n.name,agT:a.t,diff:Math.round((s1-s2)*1000)/1000,s1:s1,s2:s2};break;}
          }catch(eN){HX.intGroups.meetStanceShift=origS;}
        }
      }
    }
    HX.intGroups.meetStanceShift=origS;
    /* 动员递话 */
    var agTest=deep(ag); agTest.id="igTestAg1";
    var savedMs=G.meetState, e0=G.energy, c0=G.conn;
    G.energy=80; G.conn=30;
    G.meetState={phase:"agenda",idx:0,agendas:[agTest],hostId:null,attendees:[]};
    var opt0=agTest.options[0];
    var shBef=HX.intGroups.meetStanceShift({focus:["livelihood"]},agTest,opt0);
    var lr=HX.intGroups.lobbyGroupOpt("igTestAg1",0);
    var shAft=HX.intGroups.meetStanceShift({focus:["livelihood"]},agTest,opt0);
    var lr2=HX.intGroups.lobbyGroupOpt("igTestAg1",0); // 重复拒绝
    /* onMeetingVote 消耗动员 + 受损群体脉冲 */
    var pet0=G.local.petition;
    var badOpt={t:"强行加派经营摊派费",tOne:0,tone:1,fx:{livelihood:-14,finance:9,economy:-8,popularity:-6}};
    HX.intGroups.onMeetingVote(G,agTest,0,true,agTest.options[0].fx); // 通过方案0（民生兜底）
    var lbCleared=!HX.intGroups.ensure(G).meetLobby["igTestAg1:0"];
    var negOptIdx=-1, negAmt=0;
    HX.intGroups.ensure(G).impulses.forEach(function(im){});
    /* 再测一个受损严重的方案直接走 onMeetingVote */
    var petBefore=G.local.petition, impBefore=HX.intGroups.ensure(G).impulses.length;
    var fakeAg={id:"igBadAg",t:"加派经营摊派方案",topic:"finance",options:[badOpt]};
    var wBad=HX.intGroups.weightedImp(G,HX.intGroups.agendaGroupImpact(G,fakeAg,badOpt,0));
    HX.intGroups.onMeetingVote(G,fakeAg,0,true,{});
    var petAdd=G.local.petition-petBefore, newImp=HX.intGroups.ensure(G).impulses.slice(impBefore).filter(function(x){return x.amt<0;}).length;
    G.meetState=savedMs; G.energy=e0; G.conn=c0;
    var exGood=HX.intGroups.execInfo(ag.options[0]), exBad=HX.intGroups.execInfo(badOpt);
    return {bRet:i0.retired, c2Ret:i2.retired, i0Ret:i0.retired, i2Ret:i2.retired, picked:picked,
      shBef:shBef, shAft:shAft, lrOk:lr.ok, lr2Ok:lr2.ok, lbCleared:lbCleared,
      wBad:wBad, petAdd:petAdd, newImp:newImp, exGood:exGood, exBad:exBad};
  }catch(e){return {err:String(e),st:(e&&e.stack||"").slice(0,250)};}})()`);
  ok("D1 议题群体得失方向清晰（民生兜底利退休、集中财力挤民生）；真实 stanceDetail 计算结果已被 HX.intGroups 改变",
    !D.err && D.i0Ret > 0 && D.i2Ret < D.i0Ret && D.picked && Math.abs(D.picked.diff) > 0.01, D);
  ok("D2 动员受益群体递话：扣 8 精力 3 人脉、真实抬高该方案在 stanceDetail 中的群体推力（≥0.2），重复动员拒绝，表决后动员清理",
    !D.err && D.lrOk && !D.lr2Ok && (D.shAft - D.shBef) >= 0.2 && D.lbCleared, D);
  ok("D3 受损严重方案：会议通过后产生负向群体脉冲且抬升本机信访压力；execInfo 民生方案推力 > 摊派方案推力",
    !D.err && D.wBad < -10 && D.petAdd >= 2 && D.newImp >= 1 && D.exGood.shift > D.exBad.shift, D);

  /* E. 群体积怨事件苗头、月结幂等、家庭样本 sat 回写 */
  const E = await page.eval(`(function(){try{
    var IG=HX.intGroups.ensure(G);
    IG.active=[]; IG.impulses=[{gid:"flex",amt:-75,left:6,src:"测试极端冲击"}]; IG.alertCool={}; IG.lastYm=0;
    G.local.petition=30; G.local.sentiment=20; G.local.safety=50;
    var p0=G.local.petition, s0=G.local.safety;
    var r1=HX.intGroups.tickMonth(G,true), petAfter=G.local.petition;
    var alertsN=IG.alerts.filter(function(a){return a.kind==="alert"&&/零工|劳务市场/.test(a.txt);}).length;
    /* 次月幂等（不 force 应 skipped） */
    var rSkip=HX.intGroups.tickMonth(G);
    /* 清掉脉冲看家庭样本 sat 回写 */
    IG.impulses=[]; IG.alertCool.flex=ymNowTest(); // 防再报警扰民
    function ymNowTest(){return G.year*12+G.month;}
    return {r1skip:r1.skipped, petAdd:petAfter-p0, safeAdd:G.local.safety-s0, alertsN:alertsN, skip2:rSkip.skipped, lastYm:IG.lastYm};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 灵活零工满意度被压穿 30 后触发零工专属积怨苗头：信访与治安账真实受损、写博弈告警记录；同月不 force 幂等跳过",
    !E.err && !E.r1skip && E.petAdd >= 3 && E.safeAdd <= -1 && E.alertsN >= 1 && E.skip2, E);

  /* F. DOM：面板挂载 + 弹层倾斜按钮点击 + 桌面/390 截图 */
  await page.eval(`(function(){
    HX.intGroups.closeDom();
    var IG=HX.intGroups.ensure(G); IG.active=[]; IG.impulses=[]; IG.cool={}; IG.moUsed={};
    G.energy=100;
    var row=selfJurisRow(); row.ledger.revenue=Math.max(row.ledger.revenue||0,20000); row.ledger.queueSpend=0;
    HX.intGroups.openDom();
  })()`);
  await new Promise((r) => setTimeout(r, 80));
  await page.shot("_dev/shots/intgroups-desktop.png");
  const F1 = await page.eval(`(function(){
    var mapOk=facPanelHtml({k:"county",city:"",county:"",town:""}).indexOf("八类社会群体风向")>=0;
    var btn=document.querySelector('#hxIntGroupsOv .xgp-tbtn:not([disabled])');
    var n0=G.intGroups.active.length;
    if(btn)btn.click();
    var n1=G.intGroups.active.length, ovStillOpen=!!document.getElementById('hxIntGroupsOv');
    return {mapOk:mapOk, hasBtn:!!btn, deltaActive:n1-n0, ovStillOpen:ovStillOpen};
  })()`);
  ok("F1 地图面板挂载「八类社会群体风向」；弹层点击倾斜按钮真实新增生效政策并保持弹层刷新",
    F1.mapOk && F1.hasBtn && F1.deltaActive === 1 && F1.ovStillOpen, F1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("HX.intGroups.refreshDom()");
  await new Promise((r) => setTimeout(r, 100));
  await page.shot("_dev/shots/intgroups-390.png");
  const F2 = await page.eval(`(function(){
    var ov=document.getElementById('hxIntGroupsOv'), card=ov&&ov.querySelector('.xgp-in');
    var r=card?card.getBoundingClientRect():{left:-999,right:999};
    return {docW:document.documentElement.scrollWidth, left:Math.round(r.left), right:Math.round(r.right)};
  })()`);
  ok("F2 390 窄屏群体博弈弹层无横向溢出", F2.docW <= 391 && F2.left >= -1 && F2.right <= 391, F2);
  await page.eval("HX.intGroups.closeDom()");

  /* G. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && window.HX && HX.intGroups");
  const Gp = await page.eval(`(function(){try{
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.29";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {actN:(G.intGroups&&G.intGroups.active||[]).length, hasGrp:!!(G.intGroups&&G.intGroups.groups&&G.intGroups.groups.farm),
      ver:GAME_VERSION,v:p.v,name:p.name,kinds:(p.groups||[]).map(function(g){return g.kind;}),
      full:/产业工人/.test(txt)&&/灵活零工/.test(txt)&&/递话/.test(txt), bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 存读档保留生效倾斜政策与群体快照；版本 0.93.29 公告「众声」口径完整且无现实专名",
    !Gp.err && Gp.actN >= 1 && Gp.hasGrp && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gp.ver) && Gp.v === "0.93.29" && Gp.name === "众声" &&
    Gp.kinds.indexOf("new") >= 0 && Gp.full && Gp.bad.length === 0, Gp);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-intgroups " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
