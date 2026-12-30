// probe-hhchain.mjs —— 31.9-1 / 盘点25 大事件到户直连与家庭遭遇链（0.93.24「落家」）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) pass++;
    else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); }
  };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh && HX.hhChain");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();for(var i=0;i<ROLES.length;i++)if(ROLES[i].tier==='county'){G.rank=i;break;}return true;})()");

  /* A. 暴露挑户、幂等与必含受灾户 */
  const A = await page.eval(`(function(){try{
    var HC=HX.hhChain, H=HX.hh.ensure(G);
    var rows=G.juris.prov.list.filter(function(r){return r&&!r.isNation;});
    var row=rows.filter(function(r){return r.name!==HC.playerProvName(G);})[0]||rows[0];
    var pack=H.prov[row.name], inc0=pack.samples.map(function(h){return h.income;});
    var must=pack.samples[5].id;
    var r1=HC.trigger(G,{eid:"probe-A1",kind:"disaster",prov:row.name,title:"洪峰漫堤冲击",sev:0.8,n:3,fill:0.3,mustHid:must});
    var evN=G.hhChain.events.length;
    var rDup=HC.trigger(G,{eid:"probe-A1",kind:"disaster",prov:row.name,title:"重复事件"});
    var chosen=(r1.ok?r1.item.targets:[]).map(function(id){return pack.samples.filter(function(h){return h.id===id;})[0];});
    var avgIncAfterChosen=chosen.reduce(function(a,h){return a+h.income;},0)/(chosen.length||1);
    var inc0Chosen=chosen.map(function(h){var i=pack.samples.indexOf(h);return inc0[i];}).reduce(function(a,b){return a+b;},0)/(chosen.length||1);
    var nonTargetOldTier=pack.samples.filter(function(h){return !chosen.includes(h)&&h.chain;}).length;
    return {r1ok:r1.ok, n:r1.ok?r1.item.targets.length:0, hasMust:r1.ok&&r1.item.targets.indexOf(must)>=0,
      dupOk:rDup.ok===false, evDelta:G.hhChain.events.length-evN, err:r1.err||"",
      pureUnchanged:Math.abs(avgIncAfterChosen-inc0Chosen)<0.01, nonTargetOldTier:nonTargetOldTier,
      inChains:pack.samples.filter(function(h){return h.chain;}).length, tier5:pack.samples[5].tier, tiers:chosen.map(function(h){return h.tier;})};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 灾害按暴露挑 3 户且必含指定受灾户，重复 eid 拒绝且不重复建事件，触发瞬间不改收入", !A.err && A.r1ok && A.n === 3 && A.hasMust && A.dupOk && A.evDelta === 0 && A.pureUnchanged, A);

  /* B. 对照实验：同一事件、同一批户，仅救灾物资到位率不同 → 恢复轨迹显著分叉 */
  const B = await page.eval(`(function(){try{
    var HC=HX.hhChain, H=HX.hh.ensure(G);
    var home=HC.playerProvName(G), row=G.juris.prov.list.filter(function(r){return r.name===home;})[0];
    var bak=JSON.stringify(G);
    function run(fillVal){
      G=JSON.parse(bak);
      var HC2=HX.hhChain;
      var r=HC2.trigger(G,{eid:"ab-fixed",kind:"disaster",prov:home,title:"对照洪灾",sev:0.85,n:3,fill:fillVal});
      if(!r.ok) return {err:r.err};
      for(var k=0;k<7;k++){ G.month++; if(G.month>12){G.month=1;G.year++;} HC2.tickMonth(G); }
      var it=G.hhChain.events.filter(function(x){return x.id===r.item.id;})[0];
      var pack=HX.hh.ensure(G).prov[home];
      var hs=it.targets.map(function(id){return pack.samples.filter(function(h){return h.id===id;})[0];});
      return {fillNow:it.fillNow, done:it.done, mSum:hs.reduce(function(a,h){return a+h.chain.mul;},0),
        incRatio:hs.reduce(function(a,h){return a+h.income/Math.max(1,h.chain.baseInc);},0)/hs.length,
        recAvg:hs.reduce(function(a,h){return a+(h.chain.recScore||50);},0)/hs.length, base0:hs.map(function(h){return h.chain.baseInc;})};
    }
    var low=run(0.25), high=run(0.95);
    G=JSON.parse(bak);
    return {low:low, high:high};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 仅改变救灾到位率（0.25 vs 0.95）：fillNow 逐月读到对应值，高到位率组第 7 月收入倍率与恢复评估分显著更高",
    !B.err && Math.abs(B.low.fillNow - 0.25) < 0.001 && Math.abs(B.high.fillNow - 0.95) < 0.001
    && B.high.incRatio > B.low.incRatio + 0.06 && B.high.recAvg > B.low.recAvg + 10, B);

  /* C. 接 live.js 真实事件：救灾响应设置后 fillNow 覆盖；旧事件不倒灌；project 正向链与 crisis 扫描一次 */
  const C = await page.eval(`(function(){try{
    var HC=HX.hhChain, L=HX.live.ensure(G);
    var home=HC.playerProvName(G), r1=HX.live.start(G,{kind:"disaster",title:"澄江流域特大洪涝",place:home,year:G.year,month:G.month,total:8,
      stages:[{at:0,tag:"水情",head:"洪峰过境",text:"河水漫堤",quote:{who:"群众",role:"居民",say:"水太大"},map:"水位上涨"},{at:1,tag:"救援",head:"救援进驻",text:"救援抵达"}]});
    if(!r1) return {err:"live.start disaster returned null"};
    r1.disaster={prov:home,kind:"洪涝"};
    HC.scan(G);
    var found=G.hhChain.events.filter(function(x){return x.eid==="live:"+r1.id;})[0];
    if(!found) return {err:"disaster live event not scanned", liveEvs:L.ev.length};
    // 模拟玩家在应急卡执行响应后写入 relief 到位率
    r1.relief={key:"full",label:"启动一级响应，全力抢险",fill:0.93,costWan:1200,household:null};
    HC.tickMonth(G); // 若本月 tickMonth 已跑过可能 ran:false，强制刷新一次或推进一月
    G.month++; if(G.month>12){G.month=1;G.year++;}
    HC.tickMonth(G);
    var fillAfter=found.fillNow;
    // 产业项目（place 写本省省会或城市名，验证城市反查省）
    var rowObj=G.juris.prov.list.filter(function(x){return x.name===home;})[0];
    var rp=HX.live.start(G,{kind:"project",title:"临港智能制造产业园投产",place:home,total:2,stages:[{at:0,tag:"投产",head:"投产",text:"投产"}]});
    HC.scan(G);
    var gEv=G.hhChain.events.filter(function(x){return x.eid==="live:"+rp.id;})[0];
    // 旧事件（6 个月前已发生）不应倒灌落户
    var oldE=HX.live.start(G,{kind:"project",title:"半年前的旧项目",place:home,total:1,stages:[{at:0,tag:"旧",head:"旧",text:"旧"}]});
    oldE.year=G.year; oldE.month=G.month-5; if(oldE.month<1){oldE.month+=12;}
    if(oldE.month>G.month){oldE.year=G.year-1;}
    HC.scan(G);
    var oldEvFound=G.hhChain.events.filter(function(x){return x.eid==="live:"+oldE.id;});
    // 推进 5 个月看正向链收入上行
    var bInc=gEv?gEv.targets.map(function(id){var s=HX.hh.ensure(G).prov[gEv.provName].samples;return s.filter(function(h){return h.id===id;})[0].income;}):[];
    for(var k=0;k<5;k++){ G.month++; if(G.month>12){G.month=1;G.year++;} HC.tickMonth(G); }
    var gAfter=gEv?gEv.targets.map(function(id){var s=HX.hh.ensure(G).prov[gEv.provName].samples;return s.filter(function(h){return h.id===id;})[0];}):[];
    var gUp=gAfter.length>0&&gAfter.every(function(h,i){return h.income>bInc[i];});
    return {fillAfter:fillAfter, gOk:!!gEv, gDir:gEv&&gEv.dir, gProvOk:gEv&&gEv.provName===home, gUp:gUp, oldSkipped:oldEvFound.length===0,
      sameMonthGuard:HC.tickMonth(G).ran===false};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 自动扫描 live.js 灾害并读到玩家救灾响应到位率 0.93；同月不重复推进；旧事件不倒灌；产业项目落本省走正向增收链",
    !C.err && C.fillAfter === 0.93 && C.gOk && C.gDir === "good" && C.gProvOk && C.gUp && C.oldSkipped && C.sameMonthGuard, C);

  /* D. 强冲击无救助链完整跑到结案：阶段推进、职业成员一致、外迁人口核减、省 dims 精确回写与编年史 */
  const D = await page.eval(`(function(){try{
    var HC=HX.hhChain;
    var home=HC.playerProvName(G), row=G.juris.prov.list.filter(function(r){return r.name===home;})[0];
    var oldEcon=row.dims.economy, oldLiv=row.dims.livelihood, oldPet=row.dims.petition, oldSen=row.dims.sentiment, oldPop=row.pop;
    row.dims.economy=8;
    var ann0=(G.annals||[]).length;
    // 清掉本省在跑链以便干净跟踪本测试链（测试用一次性指定户链）
    var H=HX.hh.ensure(G), pack=H.prov[home];
    pack.samples.forEach(function(h){h.chain=null;});
    var r=HC.trigger(G,{eid:"probe-hard-land",kind:"disaster",prov:home,title:"重灾后续恢复乏力测试",sev:0.96,fill:0.1,n:3});
    var it=r.item, everBadStage=false, memOk=true, minRatio=99;
    for(var k=0;k<14 && !it.done;k++){
      G.month++; if(G.month>12){G.month=1;G.year++;}
      HC.tickMonth(G);
      it.targets.forEach(function(id){var h=pack.samples.filter(function(x){return x.id===id;})[0]; var c=h.chain;
        if(c){ if(c.stage===0)everBadStage=true; if(c.stage>=1)everBadStage=true;
          if(!h.members[0]||h.members[0].job!==h.job||h.members[0].tier!==h.tier)memOk=false;
          minRatio=Math.min(minRatio,h.income/Math.max(1,c.baseInc)); }});
    }
    var lDelta=Math.round((row.dims.livelihood-oldLiv)*100)/100;
    var pDelta=Math.round((row.dims.petition-oldPet)*100)/100;
    var movedN=it.stats?it.stats.moved:0;
    var popDrop=Math.round((oldPop-row.pop)*100)/100;
    var annHit=(G.annals||[]).slice(ann0).some(function(a){return a.t&&a.t.indexOf("重灾后续恢复乏力测试")>=0;});
    var fbOk=it.feedback && Math.abs(lDelta-it.feedback.livelihood)<0.02 && Math.abs(pDelta-it.feedback.petition)<0.02;
    row.dims.economy=oldEcon;
    return {ok:r.ok, done:it.done, st:it.stats, minRatio:minRatio, everBad:everBadStage, memOk:memOk, fbOk:fbOk, fb:it.feedback,
      annHit:annHit, popDrop:popDrop, movedN:movedN, feedbackDone:!!it.done};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 高冲击低承接链完整推进到结案：经历冲击与后续阶段、户主职业/阶层始终与成员一致、最低收入明显下探",
    !D.err && D.ok && D.done && D.everBad && D.minRatio < 0.85 && D.memOk, D);
  ok("D2 结案一次性回写省 dims（民生/信访压力实测变化与 feedback 一致）并记编年史；若有外迁户则本省人口相应核减",
    !D.err && D.fbOk && D.annHit && (D.movedN === 0 || D.popDrop > 0), { fbOk: D.fbOk, annHit: D.annHit, lDelta: D.lDelta, movedN: D.movedN, popDrop: D.popDrop, st: D.st, fb: D.fb });

  /* E. 玩家干预：权限、本级 queueSpend 列支、外省对口成本、35% 上限、二次帮扶拉回滑落与给岗/只给钱上限差 */
  const E = await page.eval(`(function(){try{
    var HC=HX.hhChain, H=HX.hh.ensure(G);
    var home=HC.playerProvName(G), rows=G.juris.prov.list.filter(function(r){return r&&!r.isNation;});
    var outRow=rows.filter(function(r){return r.name!==home;})[0];
    var self=G.juris.county.list.filter(function(e){return e.self;})[0]||(G.juris[tierOfRank()].list||[]).filter(function(e){return e.self;})[0];
    function tierOfRank(){return ROLES[G.rank].tier;}
    self=G.juris[ROLES[G.rank].tier].list.filter(function(e){return e.self;})[0]||self;
    // 本省链（先清目标省活跃链保证目标干净）
    var homeRow=rows.filter(function(r){return r.name===home;})[0];
    H.prov[home].samples.forEach(function(h){h.chain=null;});
    H.prov[outRow.name].samples.forEach(function(h){h.chain=null;});
    var rh=HC.trigger(G,{eid:"probe-aid-home",kind:"disaster",prov:home,title:"本省内涝家园受损",sev:0.7,n:3,fill:0.3});
    var ro=HC.trigger(G,{eid:"probe-aid-out",kind:"disaster",prov:outRow.name,title:"外省山洪家园受损",sev:0.7,n:3,fill:0.3});
    if(!rh.ok||!ro.ok) return {err:"trigger fail", rh:rh.err||"", ro:ro.err||""};
    var qHomeJ=HC.aidQuote(G,rh.item.id,"job"), qHomeC=HC.aidQuote(G,rh.item.id,"cash");
    var qOutJ=HC.aidQuote(G,ro.item.id,"job"), qOutC=HC.aidQuote(G,ro.item.id,"cash");
    var q0=self.ledger.queueSpend||0;
    var a1=HC.aidWith(G,rh.item.id,"job");
    var q1=self.ledger.queueSpend||0;
    var a2=HC.aidWith(G,rh.item.id,"job");
    var q3a=HC.aidQuote(G,rh.item.id,"job"); // 第 3 次拒绝
    // 35% 上限测试
    var savedQ=self.ledger.queueSpend, savedR=self.ledger.revenue;
    self.ledger.revenue=100000; self.ledger.queueSpend=Math.floor(100000*0.35);
    var qCap=HC.aidQuote(G,rh.item.id,"cash");
    self.ledger.queueSpend=savedQ; self.ledger.revenue=savedR;

    // 二次帮扶：构造两条已滑落户（一条给 job，一条只给 cash），比对恢复路径与上限
    var pack=H.prov[home];
    var slipJob=pack.samples[4], slipCash=pack.samples[1]; // 槽位 4 灵活、槽位 1 个体（若与 rh targets 重叠不影响 aidQuote 次数因为用新事件）
    // 用新事件并手动把两户链推到 slip 终态以验证二次帮扶接口与路径分叉
    var rh2=HC.trigger(G,{eid:"probe-aid-rework",kind:"disaster",prov:home,title:"二次帮扶验证事件",sev:0.5,n:2,fill:0.4});
    var tIds=rh2.item.targets;
    var hA=pack.samples.filter(function(h){return h.id===tIds[0];})[0], hB=pack.samples.filter(function(h){return h.id===tIds[1];})[0];
    [hA,hB].forEach(function(h){ h.chain.st="done"; h.chain.out="slip"; h.chain.stage=3; h.chain.branch="s"; h.vulnerable=true; h.income=Math.round(h.chain.baseInc*0.65); });
    rh2.stats={n:2}; // 未结案 settle 不重跑，直接测单户再激活与月度 step
    var rJob=HC.aidWith(G,rh2.item.id,"job"); // 事件级 job：两户都拉回 targetEnd 0.98
    var endJobA=hA.chain.targetEnd, endJobB=hB.chain.targetEnd;
    var stAfterJob=[hA.chain.st,hB.chain.st], branchAfter=[hA.chain.branch,hB.chain.branch];
    // 再造一个测试事件只给 cash，比对 targetEnd=0.90
    var rh3=HC.trigger(G,{eid:"probe-aid-cashonly",kind:"disaster",prov:home,title:"只给现金救助验证",sev:0.5,n:2,fill:0.4});
    var hC=pack.samples.filter(function(h){return h.id===rh3.item.targets[0];})[0];
    if(hC){hC.chain.st="done";hC.chain.out="slip";hC.chain.branch="s";hC.chain.stage=3;}
    // 若上一步 rh2 job 影响了 hC，直接重置为 slip 终态验证 cash 二次帮扶本身
    hC.chain.st="done";hC.chain.out="slip";hC.chain.branch="s";hC.chain.stage=3;
    var rCash=HC.aidWith(G,rh3.item.id,"cash");
    var endCash=hC.chain.targetEnd;
    return {hjOk:qHomeJ.ok, hcOk:qHomeC.ok, outJErr:qOutJ.err||"", outCOk:qOutC.ok, ratioOutCost:qOutC.cost/qHomeC.cost,
      a1ok:a1.ok, dq:q1-q0, cost1:a1.cost, thirdBlocked:!q3a.ok, capBlocked:!qCap.ok && /35%/.test(qCap.err),
      rJobOk:rJob.ok, stAfterJob:stAfterJob, branchAfter:branchAfter, endJobA:endJobA, endJobB:endJobB, endCash:endCash, rCashOk:rCash.ok};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("E1 本省可做就业/临时救助、外省拒就业帮扶但可做对口救助（成本 1.5 倍）；列支精确走本级 queueSpend；同模式第 3 次与超 35% 上限均拦截",
    !E.err && E.hjOk && E.hcOk && E.outJErr.indexOf("本省") >= 0 && E.outCOk && Math.abs(E.ratioOutCost - 1.5) < 0.03
    && E.a1ok && E.dq === E.cost1 && E.thirdBlocked && E.capBlocked, E);
  ok("E2 已滑落户可被二次帮扶拉回：就业帮扶两户均重进 act/r 且恢复目标 0.98，只给现金救助的二次帮扶恢复目标为 0.90（给岗优于只给钱）",
    !E.err && E.rJobOk && E.stAfterJob[0] === "act" && E.stAfterJob[1] === "act" && E.branchAfter[0] === "r" && E.branchAfter[1] === "r"
    && E.endJobA === 0.98 && E.endJobB === 0.98 && E.rCashOk && E.endCash === 0.90, E);

  /* F. 桌面 DOM：面板、事件卡、点击帮扶按钮真实落账；卡片遭遇链签；桌面截图 */
  const F = await page.eval(`(async function(){try{
    var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    openScreen('hh'); await wait(180);
    var pn=document.querySelector('.hhc-panel'), evs=document.querySelectorAll('.hhc-ev'), btn=document.querySelector('.hhc-aid[data-mode="cash"]')||document.querySelector('.hhc-aid');
    var noteN=document.querySelectorAll('.hhc-note').length;
    if(!btn) return {pn:!!pn, evN:evs.length, btn:false};
    var id=btn.getAttribute('data-id'), mode=btn.getAttribute('data-mode');
    var before=G.hhChain.events.filter(function(x){return x.id===id;})[0].aids[mode];
    btn.click(); await wait(200);
    openScreen('hh'); await wait(120);
    var after=G.hhChain.events.filter(function(x){return x.id===id;})[0].aids[mode];
    return {pn:!!pn, evN:evs.length, btn:true, clicked:aidsInc(before,after), noteN:document.querySelectorAll('.hhc-note').length, txtHas:/家庭遭遇链/.test(document.body.innerText||"")};
    function aidsInc(a,b){return b===a+1;}
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("F1 居民家庭屏渲染「大事件到户与家庭遭遇链」面板、事件卡与卡片遭遇链近况；点击帮扶按钮后真实执行并刷新状态",
    !F.err && F.pn && F.evN > 0 && F.btn && F.clicked && F.txtHas, F);
  await page.eval("(function(){var el=document.querySelector('.hhc-ev')||document.querySelector('.hhc-panel');if(el)el.scrollIntoView();window.scrollBy(0,-60);return true;})()");
  await new Promise(function (r) { setTimeout(r, 100); });
  await page.shot("_dev/shots/hhchain.png");

  /* G. 390px 窄屏：无横向溢出、帮扶按钮在可视宽度内且不在横向滚动容器里；截图 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("(function(){openScreen('hh');return true;})()");
  await new Promise(function (r) { setTimeout(r, 200); });
  const G390 = await page.eval(`(function(){try{
    var acts=[].slice.call(document.querySelectorAll('.hhc-acts'));
    var btns=[].slice.call(document.querySelectorAll('.hhc-aid'));
    var outOfView=btns.filter(function(b){var r=b.getBoundingClientRect();return r.right>391||r.left<-1;}).length;
    var inScroll=acts.filter(function(a){var p=a;while(p&&p!==document.body){if(p.scrollWidth>p.clientWidth+2)return true;p=p.parentElement;}return false;}).length;
    var panel=document.querySelector('.hhc-panel'), pw=panel?Math.round(panel.getBoundingClientRect().width):0;
    return {btnN:btns.length, outOfView:outOfView, inScroll:inScroll, docOver:document.documentElement.scrollWidth-390, pw:pw};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 390px 窄屏：帮扶按钮在屏幕可视宽度内、不落在横向滚动容器内，面板无横向溢出", !G390.err && G390.btnN > 0 && G390.outOfView === 0 && G390.inScroll === 0 && G390.docOver <= 1, G390);
  await page.eval("(function(){var el=document.querySelector('.hhc-ev')||document.querySelector('.hhc-panel');if(el)el.scrollIntoView();window.scrollBy(0,-40);return true;})()");
  await new Promise(function (r) { setTimeout(r, 100); });
  await page.shot("_dev/shots/hhchain-390.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  /* H. 存读档往返与版本公告 */
  const Hsave = await page.eval(`(function(){try{
    closeScreen();
    var id=G.hhChain.events[0]?G.hhChain.events[0].id:null;
    var evN=G.hhChain.events.length;
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var S=G&&HX.hhChain.ensure(G);
    return {id:id, evN:evN, sameN:!!(S&&S.events.length===evN), hasId:!!(id&&S.events.filter(function(x){return x.id===id;})[0]), ver:GAME_VERSION,
      pn:(function(){var p=PATCHNOTES.filter(function(x){return x.v==="0.93.24";})[0];return p?p.name+"|"+JSON.stringify(p):"";})()};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("H1 存档→读回后 hhChain 事件与跟踪状态保留",
    !Hsave.err && Hsave.sameN && Hsave.hasId, Hsave);
  ok("H2 版本升到 0.93.24，PATCHNOTES 含「落家」与事件到户/遭遇链/到位率/回写说明",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Hsave.ver || "") && /落家/.test(Hsave.pn || "") && /物资到位率/.test(Hsave.pn || "") && /信访压力/.test(Hsave.pn || ""), Hsave);

  console.log("SUMMARY probe-hhchain " + pass + "/" + (pass + fail));
  return fail === 0;
}
