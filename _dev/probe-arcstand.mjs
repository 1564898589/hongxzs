import { writeFileSync } from "node:fs";
// 0.93.87 借势：场合声望接入托人说和——最高档位达到镇得住场/一言九鼎时，出面人少扣好感分 1/2
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515017,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 常量 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight, p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.87';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='借势', lead:pn.lead.slice(-1), nw:k.new||0, tn:k.tune||0,
      saves:AL.MEDIATE && AL.MEDIATE.standSaves, cost:AL.MEDIATE && AL.MEDIATE.medScoreCost};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.87「借势」公告置顶且版本无关、分组数量、MEDIATE.standSaves=[0,0,1,2] 且 medScoreCost=4",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 2 && A.tn >= 1 &&
    Array.isArray(A.saves) && A.saves.join(",") === "0,0,1,2" && A.cost === 4, A);

  /* B. 档位 0 / 1 不减免：扣分仍为 -4 */
  const B = await page.eval(`(function(){try{
    var AL = HX.arcLight, TS = HX.toneShow, A = AL.ensure(G), ks = Object.keys(A.people);
    function reset(){ ks.forEach(function(k){ var p=A.people[k]; p.stage='wary'; p.score=10; p.moral=50; p.acts={forgive:0,concede:0,ally:0,betray:0}; p.history=[]; p.mediateYm=0; p.medOutYm=0; p.sootheYm=0; }); }
    function setStand(n){ ["meet","inspect","banquet","approve"].forEach(function(oc){ TS.ensure(G).stand[oc]=n; }); }
    var out = {};
    setStand(0); reset();
    A.people[ks[0]].stage='hostile'; A.people[ks[0]].score=19; A.people[ks[0]].moral=45;
    A.people[ks[2]].stage='ally'; A.people[ks[2]].score=42; A.people[ks[2]].moral=55;
    var r0 = AL.mediate(G, ks[0], ks[2]);
    out.t0 = {tier:r0.standTier, saved:r0.standSaved, cost:r0.medCost, delta:r0.medScoreDelta, med:A.people[ks[2]].score, dScore:r0.dScore, to:r0.to, score:r0.score};
    setStand(3); reset();
    A.people[ks[1]].stage='hostile'; A.people[ks[1]].score=19; A.people[ks[1]].moral=45;
    A.people[ks[3]].stage='ally'; A.people[ks[3]].score=42; A.people[ks[3]].moral=55;
    var r1 = AL.mediate(G, ks[1], ks[3]);
    out.t1 = {tier:r1.standTier, saved:r1.standSaved, cost:r1.medCost, delta:r1.medScoreDelta, med:A.people[ks[3]].score, dScore:r1.dScore, to:r1.to, score:r1.score};
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 声望档位 0 与 1 时不减免：standSaved=0、medCost=4、出面人 42→38（-4）、目标 19→25 不变",
    !B.err && B.t0.tier === 0 && B.t0.saved === 0 && B.t0.cost === 4 && B.t0.delta === -4 && B.t0.med === 38 && B.t0.dScore === 6 && B.t0.to === "wary" && B.t0.score === 25 &&
    B.t1.tier === 1 && B.t1.saved === 0 && B.t1.cost === 4 && B.t1.delta === -4 && B.t1.med === 38 && B.t1.dScore === 6 && B.t1.to === "wary" && B.t1.score === 25, B);

  /* C. 档位 2（镇得住场）：出面人少扣 1，-4→-3 */
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, TS = HX.toneShow, A = AL.ensure(G), ks = Object.keys(A.people);
    ks.forEach(function(k){ var p=A.people[k]; p.stage='wary'; p.score=10; p.moral=50; p.acts={forgive:0,concede:0,ally:0,betray:0}; p.history=[]; p.mediateYm=0; p.medOutYm=0; });
    ["meet","inspect","banquet","approve"].forEach(function(oc){ TS.ensure(G).stand[oc]=0; });
    TS.ensure(G).stand.inspect = 6;
    A.people[ks[4]].stage='hostile'; A.people[ks[4]].score=19; A.people[ks[4]].moral=45;
    A.people[ks[5]].stage='ally'; A.people[ks[5]].score=42; A.people[ks[5]].moral=55;
    var en0 = G.energy;
    var r = AL.mediate(G, ks[4], ks[5]);
    return {tier:r.standTier, saved:r.standSaved, cost:r.medCost, delta:r.medScoreDelta, med:A.people[ks[5]].score, dScore:r.dScore, dMoral:r.dMoral, score:r.score, moral:r.moral, to:r.to, from:r.from,
      energy:en0 - G.energy, ev0: A.events[0] ? A.events[0].text : ""};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 任一摊到镇得住场（声望 6）：standTier=2、standSaved=1、medCost=3、出面人 42→39（-3）、目标 19→25 与事件文案「好感分 -3」",
    !C.err && C.tier === 2 && C.saved === 1 && C.cost === 3 && C.delta === -3 && C.med === 39 && C.dScore === 6 && C.dMoral === 2 &&
    C.score === 25 && C.moral === 47 && C.from === "hostile" && C.to === "wary" && C.energy === 1 &&
    C.ev0.indexOf("好感分 -3") >= 0, C);

  /* D. 档位 3（一言九鼎）：出面人少扣 2，-4→-2；跨档取最高 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, TS = HX.toneShow, A = AL.ensure(G), ks = Object.keys(A.people);
    ks.forEach(function(k){ var p=A.people[k]; p.stage='wary'; p.score=10; p.moral=50; p.acts={forgive:0,concede:0,ally:0,betray:0}; p.history=[]; p.mediateYm=0; p.medOutYm=0; });
    ["meet","inspect","banquet","approve"].forEach(function(oc){ TS.ensure(G).stand[oc]=0; });
    TS.ensure(G).stand.meet = 6; TS.ensure(G).stand.banquet = 10; TS.ensure(G).stand.approve = 3;
    A.people[ks[6]].stage='hostile'; A.people[ks[6]].score=19; A.people[ks[6]].moral=45;
    A.people[ks[7]].stage='coop'; A.people[ks[7]].score=42; A.people[ks[7]].moral=55;
    var r = AL.mediate(G, ks[6], ks[7]);
    var drop = 42 - A.people[ks[7]].score;
    var mh = A.people[ks[7]].history[A.people[ks[7]].history.length-1];
    return {tier:r.standTier, saved:r.standSaved, cost:r.medCost, delta:r.medScoreDelta, med:A.people[ks[7]].score, drop:drop, mhNote:mh?mh.note:"",
      dScore:r.dScore, score:r.score, to:r.to, medStage:r.medStage, ev0:A.events[0]?A.events[0].text:""};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 多摊取最高档（一言九鼎 10）：standTier=3、standSaved=2、medCost=2、出面人 42→40（-2）、历史备注与事件文案同步为 -2",
    !D.err && D.tier === 3 && D.saved === 2 && D.cost === 2 && D.delta === -2 && D.med === 40 && D.drop === 2 &&
    D.mhNote.indexOf("-2") >= 0 && D.dScore === 6 && D.score === 25 && D.to === "wary" &&
    D.ev0.indexOf("好感分 -2") >= 0, D);

  /* E. 弹层 UI：说和栏加成提示 / data-boost / 手机 390 不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const E = await page.eval(`(function(){try{
    var AL = HX.arcLight, TS = HX.toneShow, A = AL.ensure(G), ks = Object.keys(A.people);
    ks.forEach(function(k){ var p=A.people[k]; p.stage='wary'; p.score=10; p.moral=50; p.acts={forgive:0,concede:0,ally:0,betray:0}; p.history=[]; p.mediateYm=0; p.medOutYm=0; });
    ["meet","inspect","banquet","approve"].forEach(function(oc){ TS.ensure(G).stand[oc]=0; });
    var tHi = ks[8], tLo = ks[9], med = ks[10];
    A.people[tHi].stage='hostile'; A.people[tHi].score=12; A.people[tHi].moral=40;
    A.people[tLo].stage='hostile'; A.people[tLo].score=12; A.people[tLo].moral=40;
    A.people[med].stage='ally'; A.people[med].score=60; A.people[med].moral=60;
    var htmlLo = AL.mediateHtml(A.people[tLo]);
    TS.ensure(G).stand.banquet = 10;
    AL.openDom('hostile');
    var boxHi = document.querySelector('.al-p[data-id="' + tHi + '"] .al-med');
    var boostHi = boxHi ? boxHi.querySelector('.al-med-boost') : null;
    var htmlHi = AL.mediateHtml(A.people[tHi]);
    window.__e = {tHi:tHi, tLo:tLo, med:med};
    return {hasBox:!!boxHi, boost:boxHi?boxHi.getAttribute('data-boost'):null, boostTxt:boostHi?boostHi.textContent:"",
      loBoost: htmlLo.indexOf('al-med-boost') >= 0, loData: htmlLo.indexOf('data-boost="0"') >= 0, loHint: htmlLo.indexOf('好感分 -4') >= 0,
      hiData: htmlHi.indexOf('data-boost="2"') >= 0, hiTxt: htmlHi.indexOf('少扣好感分 2') >= 0, hiHint: htmlHi.indexOf('好感分 -2') >= 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 说和栏：一言九鼎档 data-boost=2 且显示「场合声望加成：出面人少扣好感分 2」、提示语同步为「好感分 -2」；未达档 data-boost=0 且无加成文字、提示仍为 -4",
    !E.err && E.hasBox && E.boost === "2" && E.boostTxt.indexOf("场合声望加成：出面人少扣好感分 2") >= 0 &&
    E.loBoost === false && E.loData === true && E.loHint === true && E.hiData === true && E.hiTxt === true && E.hiHint === true, E);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const E2 = await page.eval(`(function(){try{
    var AL = HX.arcLight, tHi = window.__e.tHi, ov = document.getElementById('hxArcLightOv');
    AL.openDom('hostile');
    var card = document.querySelector('.al-p[data-id="' + tHi + '"]');
    var box = card ? card.querySelector('.al-med') : null;
    if (card) { var top = card.getBoundingClientRect().top - 160; ov.scrollTop = ov.scrollTop + top; }
    return {ovScrollW: ov.scrollWidth, winW: window.innerWidth, hasBox:!!box,
      boxOver: box ? (box.scrollWidth > box.clientWidth + 1) : true,
      cardOver: card ? (card.getBoundingClientRect().right > window.innerWidth + 1) : true};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_arcstand_m.png", Buffer.from(s.data, "base64"));
  ok("E2 手机 390px 弹层与加成提示不横向溢出", !E2.err && E2.hasBox && E2.ovScrollW <= E2.winW + 1 && E2.boxOver === false && E2.cardOver === false, E2);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
