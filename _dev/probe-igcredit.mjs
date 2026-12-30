import { writeFileSync } from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info === undefined ? {} : info).slice(0, 1000)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.infoGate && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); document.querySelectorAll('.overlay').forEach(function(e){e.remove();}); HX.infoGate.ensure(G); HX.toneShow.ensure(G); return true;})()");

  // A1 版本与公告
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.99';})[0])||null;
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', api:typeof HX.infoGate.creditTerms==='function' && typeof HX.infoGate.currentCreditTier==='function'};
  })()`);
  ok("A1 版本与立信公告、导出接口", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.99" && A.name === "立信" && A.lead.endsWith("。") && A.api, A);

  // B1 creditTerms 档位表
  const B = await page.eval(`(function(){
    return [0,1,2,3].map(function(t){return HX.infoGate.creditTerms(t);});
  })()`);
  ok("B1 creditTerms 0/1 无加成，2 镇得住场(+1/+1 少扣1)，3 一言九鼎(+2/+2 少扣2)",
    B[0].extraAch === 0 && B[1].extraTrust === 0 && B[2].extraAch === 1 && B[2].extraTrust === 1 && B[2].connSave === 1 && B[2].name === "镇得住场" && B[3].extraAch === 2 && B[3].extraTrust === 2 && B[3].connSave === 2 && B[3].name === "一言九鼎", B);

  // C1 立誓锁档隔离：tier3 立誓后声望清零仍享加成；0 声望立誓后涨到 tier3 也不补加成
  const C = await page.eval(`(function(){
    var IG=HX.infoGate.ensure(G);
    function resetStand(n){ HX.toneShow.ensure(G).stand.meet=n; }
    IG.orders=[]; resetStand(10);
    G.stats.achievement=40; G.stats.trust=50; G.conn=30;
    var p3=HX.infoGate.pledge(G,'economy',1);
    // 立誓后把 meet 声望清零再结算兑现
    resetStand(0);
    var o1=IG.orders.filter(function(x){return x.id===p3.id;})[0];
    o1.neg=true; o1.target=999; o1.deadlineYm=0;
    var st1=HX.infoGate.settle(G)[0];
    var afterLockMet={ach:G.stats.achievement, trust:G.stats.trust};

    // 0 声望立誓，之后涨到 10（一言九鼎），再结算未兑现
    IG.orders=[]; resetStand(0);
    var p0=HX.infoGate.pledge(G,'safety',0);
    resetStand(10);
    G.stats.achievement=40; G.stats.trust=50; G.conn=30;
    var o0=IG.orders.filter(function(x){return x.id===p0.id;})[0];
    o0.neg=true; o0.target=-999; o0.deadlineYm=0; o0.revised=true; o0.clarAtPledge=90; o0.creditTier=0; // 模拟零档旧誓
    var st0=HX.infoGate.settle(G)[0];
    var afterLateRise={ach:G.stats.achievement, trust:G.stats.trust, conn:G.conn, st:st0};
    IG.orders=[]; resetStand(0);
    return {p3Credit:p3.creditTier, st1:st1, afterLockMet:afterLockMet, afterLateRise:afterLateRise};
  })()`);
  ok("C1 信用在立誓时锁档：立后声望清零仍兑现 +6/+5，未立锁档的誓不受后涨声望影响且落空人脉 -4", C.p3Credit === 3 && C.st1.st === "met" && C.st1.bonusAch === 2 && C.st1.bonusTrust === 2 && C.afterLockMet.ach === 46 && C.afterLockMet.trust === 55 && C.afterLateRise.ach === 36 && C.afterLateRise.trust === 46 && C.afterLateRise.conn === 26, C);

  // D1 真实 pledge 在 meet=6（镇得住场）立誓落空人脉 -3，政绩/信任惩罚不减；日志与零档日志核对
  const D = await page.eval(`(function(){
    var IG=HX.infoGate.ensure(G);
    HX.toneShow.ensure(G).stand.meet=6;
    IG.orders=[]; G.stats.achievement=40; G.stats.trust=50; G.conn=20; G.energy=60;
    var p=HX.infoGate.pledge(G,'debt',1);
    var o=IG.orders[0];
    var locked=o.creditTier;
    o.neg=true; o.target=-999; o.deadlineYm=0; o.revised=true; o.clarAtPledge=90;
    HX.infoGate.settle(G);
    var withCred={conn:G.conn, ach:G.stats.achievement, trust:G.stats.trust, log:(G.log&&G.log.length? (G.log[G.log.length-1].text||G.log[G.log.length-1].msg||String(G.log[G.log.length-1])) : '')};

    // 零档未核实被坑（clarAtPledge<75 且未 revised）核对原 -6/-6/-4
    HX.toneShow.ensure(G).stand.meet=0;
    IG.orders=[]; G.stats.achievement=40; G.stats.trust=50; G.conn=20; G.energy=60;
    HX.infoGate.pledge(G,'debt',1);
    var o2=IG.orders[0]; o2.neg=true; o2.target=-999; o2.deadlineYm=0;
    HX.infoGate.settle(G);
    var zeroHeavy={conn:G.conn, ach:G.stats.achievement, trust:G.stats.trust, creditTier:o2.creditTier};
    IG.orders=[]; return {locked:locked, withCred:withCred, zeroHeavy:zeroHeavy, curTier:HX.infoGate.currentCreditTier(G)};
  })()`);
  ok("D1 tier2 立誓落空人脉仅 -3（20→17）、政绩/信任照旧 -4；零档被坑原 -6/-6/-4 不变", D.locked === 2 && D.withCred.conn === 17 && D.withCred.ach === 36 && D.withCred.trust === 46 && D.zeroHeavy.conn === 16 && D.zeroHeavy.ach === 34 && D.zeroHeavy.trust === 44, D);

  // E1 弹层 UI：meet 达 tier2 显示 .ig-credit-tip，立誓后列表出 .ig-credit-tag；清零后不渲染 .ig-credit-tip
  await page.eval("(function(){HX.toneShow.ensure(G).stand.meet=6; HX.infoGate.openDom(); return true;})()");
  await sleep(120);
  const E = await page.eval(`(function(){
    var tip=document.querySelector('#hxInfoGateOv .ig-credit-tip');
    var p=HX.infoGate.pledge(G,'livelihood',0);
    HX.infoGate.refreshDom();
    var tag=document.querySelector('#hxInfoGateOv .ig-credit-tag');
    var info={hasTip:!!tip, tipTxt:tip?tip.textContent:'', tagTxt:tag?tag.textContent:'', hasPledgeTag:!!tag};
    // 截图保留锁档 UI
    return info;
  })()`);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_099_credit.png", Buffer.from(shot.data, "base64"));
  await page.eval("(function(){HX.toneShow.ensure(G).stand.meet=0; HX.infoGate.refreshDom(); return true;})()");
  const E2 = await page.eval(`(function(){return {tipNow:!!document.querySelector('#hxInfoGateOv .ig-credit-tip'), tagStill:!!document.querySelector('#hxInfoGateOv .ig-credit-tag'), lock:document.body.classList.contains('modal-lock')};})()`);
  ok("E1 弹层按当前档位显示立誓提示、按承诺锁档显示标签，清零后提示消失但已立誓标签保留", E.hasTip && E.tipTxt.indexOf("镇得住场") >= 0 && E.tagTxt.indexOf("镇得住场") >= 0 && !E2.tipNow && E2.tagStill, { E, E2 });

  await page.eval("(function(){HX.infoGate.closeDom(); return true;})()");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
