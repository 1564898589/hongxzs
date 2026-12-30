// 0.93.35 抢工（31.5-5）：劳动力要素进入企业生产函数
// 覆盖：供需比口径、用工荒产能/扩张封顶/工资三约束、tickEnterprise 消费 labGrow/wageMul/hireCap、
// 订单培训提升技能匹配与冷却、跨省劳务引进两省劳力池守恒与35%上限、加薪抢人零和重分配与成本上涨、
// 到期恢复、年度失业率反馈与年结幂等、DOM 端到端、桌面/390 截图、存读档与公告。
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1400)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.labFactor && HX.macro && HX.economy");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();G.energy=100;G.conn=40;G.macro.prov={};return true;})()");

  /* A. 基准口径 */
  const A = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province;
    var m0=HX.labFactor.recompute(G);
    var mk=HX.labFactor.marketOf(my), pr=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    var es=(pr.enterprises||[]).filter(function(e){return e&&e.status==="active";});
    var okFields=es.every(function(e){return typeof e.labGrow==="number"&&typeof e.wageMul==="number"&&typeof e.hireCap==="number"&&e.labInfo;});
    return {my:my, ratio:mk.ratio, supW:mk.supplyWan, demW:mk.demandWan, pop:pr.pop, okFields:okFields, firmN:es.length};
  }catch(e){return {err:String(e),st:String(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 劳动力市场供需口径合理（供给/需求为百万人以下万人级口径、字段全部写入在营企业）",
    !A.err && A.ratio > 0.2 && A.ratio < 5 && A.supW > 5 && A.supW < A.pop * 0.8 && A.okFields && A.firmN > 0, A);

  /* B. 构造用工荒（极低失业 + 新厂扩张扎堆）与对照测试生产函数 */
  const B = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province;
    var pr=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    var bak=pr.enterprises.map(function(e){return {id:e.id,stage:e.stage};});
    var uBak=(G.macro.prov[my]||{}).unemployment;
    /* 基准均值 */
    HX.labFactor.recompute(G);
    var avgGrow0=0, avgCap0=0, avgWM0=0, n=0;
    pr.enterprises.forEach(function(e){if(e.status==="active"){avgGrow0+=e.labGrow;avgCap0+=e.hireCap;avgWM0+=e.wageMul;n++;}});
    avgGrow0/=n; avgCap0/=n; avgWM0/=n;
    /* 真实驱动因素：失业率压到 0.8% + 所有企业集中处在新厂扩张期 */
    G.macro.prov[my]=G.macro.prov[my]||{laborForceRate:58}; G.macro.prov[my].unemployment=0.8;
    pr.enterprises.forEach(function(e){if(e.status==="active")e.stage="new";});
    HX.labFactor.recompute(G);
    var tightGrow=0, tightCap=0, tightWM=0, tightUtil=0, n2=0;
    pr.enterprises.forEach(function(e){if(e.status==="active"){tightGrow+=e.labGrow;tightCap+=e.hireCap;tightWM+=e.wageMul;tightUtil+=e.labInfo.util;n2++;}});
    tightGrow/=n2; tightCap/=n2; tightWM/=n2; tightUtil/=n2;
    var mkT=HX.labFactor.marketOf(my).ratio;
    /* 直接调 tickEnterprise 对比有参数 vs 无参数：扩张封顶、工资上涨、增速拖累 */
    var base={id:"eBase",name:"测试厂",industry:"manufacture",employees:1000,revenue:20000,profit:1500,tax:100,debt:500,stage:"growing",risk:20,status:"active",scale:1,age:4};
    var tightE=Object.assign({},base,{labGrow:-0.04,wageMul:1.15,hireCap:1.005});
    var freeE=Object.assign({},base,{labGrow:0.02,wageMul:1.0,hireCap:1.15});
    var tE=JSON.parse(JSON.stringify(tightE)), fE=JSON.parse(JSON.stringify(freeE));
    var r1=HX.economy.tickEnterprise(tE,{risk:0.05,tax:0.05},HX.macro._rngFrom("labSeedX"),1,{},G.year,G.seed,1);
    var r2=HX.economy.tickEnterprise(fE,{risk:0.05,tax:0.05},HX.macro._rngFrom("labSeedX"),1,{},G.year,G.seed,1);
    /* 恢复现场 */
    pr.enterprises.forEach(function(e){var b=bak.filter(function(x){return x.id===e.id;})[0];if(b)e.stage=b.stage;});
    if(uBak===undefined) delete G.macro.prov[my].unemployment; else G.macro.prov[my].unemployment=uBak;
    HX.labFactor.recompute(G);
    return {avgGrow0:avgGrow0,avgCap0:avgCap0,avgWM0:avgWM0,mkT:mkT,tightGrow:tightGrow,tightCap:tightCap,tightWM:tightWM,tightUtil:tightUtil,
      tRev:tE.revenue,fRev:fE.revenue,tEmpGain:tE.employees-1000,fEmpGain:fE.employees-1000,tPay:r1.payroll,fPay:r2.payroll};
  }catch(e){return {err:String(e),st:String(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 用工荒驱动下全省企业增速受损、招工扩张封顶、工资成本倍率上涨、产能利用率下滑",
    !B.err && B.mkT < 0.75 && B.tightGrow < -0.025 && B.tightGrow < B.avgGrow0 - 0.02 && B.tightCap < 1.04 && B.tightCap < B.avgCap0 - 0.03 &&
    B.tightWM > B.avgWM0 + 0.02 && B.tightUtil < 100, B);
  ok("B2 tickEnterprise 直接消费 labGrow/wageMul/hireCap：受限企业营收更低、增员被卡在上限内、工资支出更高",
    B.tRev < B.fRev && B.tEmpGain <= 10 && B.tEmpGain < B.fEmpGain && B.tPay > B.fPay * 1.1, B);

  /* C. 订单式技能培训改善技能匹配、扣钱扣精力与冷却 */
  const C = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province, row=selfJurisRow();
    G.energy=100; G.conn=30; row.ledger.queueSpend=0;
    HX.labFactor.recompute(G);
    var pr=G.juris.prov.list.filter(function(r){return r.name===my;})[0];
    function avgTechMatch(){
      var arr=pr.enterprises.filter(function(e){return e.status==="active"&&e.industry==="tech";});
      var list=arr.length?arr:pr.enterprises.filter(function(e){return e.status==="active";});
      var s=0; list.forEach(function(e){s+=e.labInfo.match;}); return s/Math.max(1,list.length);
    }
    var sk0=HX.labFactor.skillIndexOf(my), m0=avgTechMatch(), e0=G.energy, q0=row.ledger.queueSpend;
    var cost=HX.labFactor.trainCost(G);
    var tr=HX.labFactor.vocTrain("tech");
    var sk1=HX.labFactor.skillIndexOf(my), m1=avgTechMatch(), e1=G.energy, q1=row.ledger.queueSpend;
    var tr2=HX.labFactor.vocTrain("tech");
    /* 35% 额度：挤满额度后培训另一行业也被拒 */
    var revBak=row.ledger.revenue; row.ledger.revenue=100; row.ledger.queueSpend=35;
    var roomWhy=HX.labFactor.trainWhy(G,"agri");
    row.ledger.revenue=revBak; row.ledger.queueSpend=0;
    return {trOk:tr.ok, sk0:sk0, sk1:sk1, m0:m0, m1:m1, dE:e0-e1, dQ:q1-q0, cost:cost, tr2Ok:tr2.ok, roomWhy:roomWhy};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 订单培训抬高省技能底子与目标行业技能匹配，扣精力与 35% 额度内本级支出，冷却与额度上限拦截",
    !C.err && C.trOk && C.sk1 > C.sk0 + 1.5 && C.m1 > C.m0 && C.dE === 10 && C.dQ === C.cost && C.tr2Ok === false && /35%/.test(C.roomWhy), C);

  /* D. 跨省劳务引进：两省劳力池等额守恒 + 本省供需比改善 + 重复引进拦截 */
  const D = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province, row=selfJurisRow();
    G.energy=100; G.conn=30; row.ledger.queueSpend=0;
    /* 本省人为制造紧缺（压失业率），使其比全国多数省份更缺人 */
    var ub=(G.macro.prov[my]||{}).unemployment;
    G.macro.prov[my]=G.macro.prov[my]||{laborForceRate:58}; G.macro.prov[my].unemployment=1.2;
    HX.labFactor.recompute(G);
    var mMy0=HX.labFactor.marketOf(my);
    var all=G.juris.prov.list.filter(function(r){return !r.isNation&&r.name!==my;}).map(function(r){return {name:r.name, w:HX.labFactor.impWhy(G,r.name)};});
    var cand=all.filter(function(x){return x.w==="";})[0];
    if(!cand) return {err:"no import candidate", sample:all.slice(0,5), myRatio:mMy0.ratio};
    var from=cand.name, mOut0=HX.labFactor.marketOf(from);
    var e0=G.energy, q0=row.ledger.queueSpend;
    var im=HX.labFactor.importLabor(from);
    var mMy1=HX.labFactor.marketOf(my), mOut1=HX.labFactor.marketOf(from);
    var im2=HX.labFactor.importLabor(from);
    var dMySup=mMy1.supplyWan-mMy0.supplyWan, dOutSup=mOut1.supplyWan-mOut0.supplyWan;
    return {imOk:im.ok, amt:im.amt||0, dMySup:dMySup, dOutSup:dOutSup, dRatio:mMy1.ratio-mMy0.ratio, im2Ok:im2.ok, dE:e0-G.energy, dQ:row.ledger.queueSpend-q0};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 跨省劳务引进使本省劳力池等额增加 amt、输出省劳力池等额减少 amt，本省供需比上升，扣精力资金且防重复",
    !D.err && D.imOk && Math.abs(D.dMySup - D.amt) < 1e-6 && Math.abs(D.dOutSup + D.amt) < 1e-6 && D.dRatio > 0 &&
    D.im2Ok === false && D.dE === 9 && D.dQ > 0, D);

  /* E. 加薪抢人：零和重分配劳力池 + 本企业工资成本上升 + 同行未加薪企业被挤占 */
  const E = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province, pr=G.juris.prov.list.filter(function(r){return r.name===my;})[0], row=selfJurisRow();
    G.energy=100; G.conn=30; row.ledger.queueSpend=0;
    HX.labFactor.recompute(G);
    var es=pr.enterprises.filter(function(e){return e.status==="active";});
    /* 挑一家有普通同行对比的企业 */
    var target=es[es.length-1];
    if(!target) return {err:"no firm"};
    function sumR(){var s=0;es.forEach(function(e){if(e.status==="active")s+=e.labInfo.r;});return s;}
    function othersAvg(id){var s=0,n=0;es.forEach(function(e){if(e.status==="active"&&e.id!==id){s+=e.labInfo.r;n++;}});return n?s/n:0;}
    var sr0=sumR(), rSelf0=target.labInfo.r, wm0=target.wageMul, o0=othersAvg(target.id);
    var po=HX.labFactor.poachRaise(target.id);
    var sr1=sumR(), rSelf1=target.labInfo.r, wm1=target.wageMul, o1=othersAvg(target.id);
    var po2=HX.labFactor.poachRaise(target.id);
    var card=HX.labFactor.entCardHtml(target);
    return {poOk:po.ok, err:po.err||"", rSelf0:rSelf0, rSelf1:rSelf1, wm0:wm0, wm1:wm1, o0:o0, o1:o1, sumDiff:Math.abs(sr1-sr0), n:es.length, po2Ok:po2.ok, cardHas:card.indexOf("劳动力与产能利用")>=0};
  }catch(e){return {err:String(e),st:String(e&&e.stack||"").slice(0,300)};}})()`);
  ok("E1 加薪抢人提升本企业劳力争抢权重并推高工资倍率，对全省劳力池严格零和重分配（同行被挤占、总量不变）",
    !E.err && E.poOk && E.rSelf1 > E.rSelf0 + 0.05 && E.wm1 > E.wm0 && E.sumDiff < E.n * 0.0016 &&
    (E.n < 2 || E.o1 < E.o0) && E.po2Ok === false && E.cardHas, E);

  /* F. 到期消退与年结失业率反馈幂等 */
  const F = await page.eval(`(function(){try{
    var my=(G.place2&&G.place2.prov)||WORLD.province;
    /* 先年结一次记录失业率 */
    HX.labFactor.tickYear(G);
    var u1=(G.macro.prov[my]||{}).unemployment;
    HX.labFactor.tickYear(G);
    var u2=(G.macro.prov[my]||{}).unemployment;
    /* 推进 26 个月让所有 24 月干预到期，月结应清理 */
    G.month+=26; while(G.month>12){G.month-=12;G.year++;}
    HX.labFactor.tickMonth(G);
    var impActive=G.labFactor.imports.filter(function(i){return i.untilYm>G.year*12+G.month;}).length;
    var raiseActive=Object.keys(G.labFactor.raise).length;
    return {u1:u1,u2:u2,impActive:impActive,raiseActive:raiseActive, sameU:u1===u2};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 干预到期后月结自动清理；年度失业率回写同一年内幂等（不重复叠加）",
    !F.err && F.sameU && F.impActive === 0 && F.raiseActive === 0, F);

  /* G. DOM 端到端：企业页签顶部面板与真实按钮 */
  await page.eval(`(function(){G.energy=100;selfJurisRow().ledger.queueSpend=0;G.screen="economy";G.ecoUi={tab:"ent"};render();return true;})()`);
  await page.waitFor("document.body && document.body.innerHTML.indexOf('劳动力要素与用工约束')>=0");
  const G1 = await page.eval(`(function(){
    var btns=[].slice.call(document.querySelectorAll('#app button')).filter(function(b){return b.getAttribute('onclick')&&b.getAttribute('onclick').indexOf('HX.labFactor.uiAct')>=0;});
    var clicked="";
    for(var i=0;i<btns.length;i++){if(!btns[i].disabled){clicked=btns[i].getAttribute('onclick');btns[i].click();break;}}
    return {btnN:btns.length,clicked:clicked,msg:G.labFactor.uiMsg||"",hasPanel:document.body.innerHTML.indexOf('劳动力要素与用工约束')>=0};
  })()`);
  ok("G1 「企业」页签顶部渲染劳动力要素面板，真实点击干预按钮有结果反馈", G1.btnN > 0 && (G1.clicked === "" || G1.msg.length > 3), G1);
  await page.shot("_dev/shots/labor-desktop.png");

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){G.screen="economy";G.ecoUi={tab:"ent"};render();window.scrollTo(0,0);return true;})()`);
  await new Promise((r) => setTimeout(r, 200));
  const G2 = await page.eval(`(function(){return {docW:document.documentElement.scrollWidth};})()`);
  ok("G2 390 窄屏「企业」页签（含劳动力面板）不横向溢出", G2.docW <= 391, G2);
  await page.shot("_dev/shots/labor-390.png");

  /* H. 存读档与公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && window.HX && HX.labFactor");
  const H = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.35";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    var nInfo=0;(G.juris.prov.list||[]).forEach(function(pr){(pr.enterprises||[]).forEach(function(e){if(e.labInfo&&typeof e.wageMul==="number")nInfo++;});});
    return {acts:(G.labFactor.acts||[]).length, nInfo:nInfo, ver:GAME_VERSION, v:p.v, name:p.name, bad:bad};
  })()`);
  ok("H1 存读档保留劳动力台账与企业要素参数；版本 0.93.35 公告「抢工」合规无现实专名",
    H.acts >= 1 && H.nInfo > 0 && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(H.ver) && H.v === "0.93.35" && H.name === "抢工" && H.bad.length === 0, H);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-labor " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
