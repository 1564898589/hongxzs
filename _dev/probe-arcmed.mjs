import { writeFileSync } from "node:fs";
// 0.93.66 斡旋（31.10-5 深化 + 画面打磨）：托有限合作/盟友出面说和，对方得好处计入收心，出面人担人情
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 公告 / 导出 */
  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], AL = HX.arcLight, p66 = PATCHNOTES.filter(function(x){return x && x.v==='0.93.66';})[0], k = {};
    if (p66) (p66.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, has66:!!p66 && p66.name==='斡旋', nw:k.new||0, tn:k.tune||0,
      cost:AL.MEDIATE && AL.MEDIATE.cost, evkMed:AL.EVK && AL.EVK.med, fns:['mediate','meditorsFor','mediateHtml','medDom'].every(function(f){return typeof AL[f]==='function';})};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.66「斡旋」、公告置顶与分组数量、MEDIATE.cost=1、EVK.med 与导出函数齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.ver) && A.pnV === A.ver && A.has66 && A.nw >= 3 && A.tn >= 1 && A.cost === 1 && A.evkMed === "托人说和" && A.fns, A);

  /* B1. 前置拒绝条件 */
  const B1 = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), ks = Object.keys(A.people);
    ks.forEach(function(k){ var p=A.people[k]; p.stage='wary'; p.score=10; p.moral=50; p.acts={forgive:0,concede:0,ally:0,betray:0}; p.history=[]; p.mediateYm=0; p.medOutYm=0; });
    var t1=ks[0], t2=ks[1], med1=ks[2], med2=ks[3];
    A.people[t1].stage='hostile'; A.people[t1].score=19; A.people[t1].moral=45;
    var rNoMed = AL.mediate(G, t1);
    A.people[t2].stage='coop';
    var rStage = AL.mediate(G, t2);
    A.people[t2].stage='wary'; A.people[t2].score=10;
    A.people[med1].stage='ally'; A.people[med1].score=70; A.people[med1].moral=60;
    A.people[med2].stage='coop'; A.people[med2].score=42; A.people[med2].moral=55;
    var rBadMed = AL.mediate(G, t1, 'no_such_med');
    var en0 = G.energy; G.energy = 0;
    var rLowEn = AL.mediate(G, t1, med2);
    G.energy = en0;
    window.__t = {t1:t1, t2:t2, med1:med1, med2:med2};
    return {noMed:rNoMed, stage:rStage, badMed:rBadMed, lowEn:rLowEn, med1Id:med1, med2Id:med2, cands:AL.meditorsFor(G, t1).map(function(q){return q.id;})};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 无可用出面人 / 目标本为合作 / 指定不在候选的人 / 精力不足 四类拒绝文案准确，候选按好感分降序",
    !B1.err && B1.noMed.ok === false && B1.noMed.err.indexOf("手上还没有能出面说和") >= 0 &&
    B1.stage.ok === false && B1.stage.err.indexOf("本来就站在你这边") >= 0 &&
    B1.badMed.ok === false && B1.badMed.err.indexOf("不便出面") >= 0 &&
    B1.lowEn.ok === false && B1.lowEn.err.indexOf("精力不足") >= 0 &&
    B1.cands.length === 2 && B1.cands[0] === B1.med1Id && B1.cands[1] === B1.med2Id, B1);

  /* B2. 指定 med2 出面：目标 hostile→wary、出面人 coop→wary 双双跨阶段 + 数值/人情/事件/日志 */
  const B2 = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), T = window.__t;
    var p = A.people[T.t1], m = A.people[T.med2];
    function relOf(id){ try{ if(typeof getRel==='function') return getRel(id); }catch(e){} return (G.rel&&G.rel[id])||{}; }
    var pl0 = relOf(p.id).like, pt0 = relOf(p.id).trust, mt0 = relOf(m.id).trust, en0 = G.energy;
    var r = AL.mediate(G, T.t1, T.med2);
    var again = AL.mediate(G, T.t1, T.med1);
    var t2AgainMed = AL.mediate(G, T.t2, T.med2);
    var busMed = AL.meditorsFor(G, 'any_other_target');
    return {r:r, again:again, t2AgainMed:t2AgainMed, candsLeft:busMed.map(function(q){return q.id;}),
      pl0:pl0, pt0:pt0, mt0:mt0, en0:en0, pl1:relOf(p.id).like, pt1:relOf(p.id).trust, mt1:relOf(m.id).trust,
      pLastH:p.history[p.history.length-1], mLastH:m.history[m.history.length-1],
      hasActMed:A.acts.some(function(a){return a.kind==='mediate' && a.who===p.id;}), hasActOut:A.acts.some(function(a){return a.kind==='mediate_out' && a.who===m.id;}),
      ev0:A.events[0], evHtml:AL.eventsHtml(G, A), pMedYm:p.mediateYm, mOutYm:m.medOutYm, mScore:m.score};
  }catch(e){return {err:String(e)};}})()`);
  ok("B2 托 med2 说和：目标分 19→25 跨到戒备、善意分 +2、好处累计 6、like/trust +2/+1；出面人 42→38 掉到戒备、信任 -1、medOutYm 记账、事件区与流水留痕",
    !B2.err && B2.r.ok === true && B2.r.from === "hostile" && B2.r.to === "wary" && B2.r.dScore === 6 && B2.r.dMoral === 2 &&
    B2.r.score === 25 && B2.r.moral === 47 && B2.r.giveAcc === 6 && B2.r.medFrom === "coop" && B2.r.medStage === "wary" &&
    B2.r.medScoreDelta === -4 && B2.mScore === 38 && B2.pl1 - B2.pl0 === 2 && B2.pt1 - B2.pt0 === 1 && B2.mt1 - B2.mt0 === -1 &&
    B2.en0 - 1 >= 0 && B2.pLastH.kind === "mediate" && B2.mLastH.kind === "mediate_out" &&
    B2.hasActMed && B2.hasActOut && B2.ev0.kind === "med" && B2.evHtml.indexOf("托人说和") >= 0 &&
    B2.evHtml.indexOf("说和") >= 0 && B2.pMedYm > 0 && B2.mOutYm > 0 &&
    B2.again.ok === false && B2.again.err.indexOf("本月已经托人替他说过话") >= 0 &&
    B2.t2AgainMed.ok === false && B2.t2AgainMed.err.indexOf("已经替你出面说过一次话") >= 0 &&
    B2.candsLeft.indexOf(B2.r.medId) < 0, B2);

  /* B3. 不指定出面人时自动挑剩余最高分者，且未跨阶段也如实记录好感分增量 */
  const B3 = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), T = window.__t, p2 = A.people[T.t2];
    p2.stage='wary'; p2.score=20; p2.moral=50;
    var r = AL.mediate(G, T.t2);
    return {ok:r.ok, expMed:T.med1, medId:r.medId, changed:r.changed, from:r.from, to:r.to, dScore:r.dScore, score:p2.score, giveAcc:r.giveAcc, mOut:A.people[T.med1].medOutYm, ym:G.year*12+G.month, candsAfter:AL.meditorsFor(G, 'other_person').length};
  }catch(e){return {err:String(e)};}})()`);
  ok("B3 不指定出面人自动选当前可用的盟友 med1，wary 目标分 20→26 未跨阶段但分数与好处到账、med1 记出面月且本月无剩余出面人",
    !B3.err && B3.ok === true && B3.medId === B3.expMed && B3.from === "wary" && B3.to === "wary" && B3.changed === false &&
    B3.dScore === 6 && B3.score === 26 && B3.giveAcc === 6 && B3.mOut === B3.ym && B3.candsAfter === 0, B3);

  /* C. DOM 下拉选择 + medDom 执行 + 视觉样式与 390 宽度不溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const C = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), ks = Object.keys(A.people), t3 = ks[4], m3 = ks[5];
    var p3 = A.people[t3], q3 = A.people[m3];
    p3.stage='hostile'; p3.score=12; p3.moral=40; p3.mediateYm=0;
    q3.stage='coop'; q3.score=45; q3.moral=50; q3.medOutYm=0;
    AL.openDom('all');
    var sel = document.getElementById('al-med-sel-' + t3);
    if (sel) sel.value = m3.id;
    var r = AL.medDom(t3);
    var card = document.querySelector('.al-p[data-id="' + t3 + '"]');
    var medBox = card ? card.querySelector('.al-med') : null;
    var toastMsg = ''; window.toast = function(m){ toastMsg = m; };
    var rAgain = AL.actDom('mediate', t3);
    var htmlStr = AL.personHtml(A.people[ks[6]]);
    return {hasSel:!!sel, r:r, done: medBox ? medBox.getAttribute('data-done') : null, toastOk: toastMsg.indexOf('本月已经托人替他说过话') >= 0 && rAgain.ok === false,
      noMedOnCoop: AL.mediateHtml(q3) === "", styleOk: htmlStr.indexOf('margin-left:5px') >= 0 && htmlStr.indexOf('white-space:nowrap') >= 0,
      evTitle: (document.querySelector('.al-evs')||{}).innerHTML || ''};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 弹层下拉选出面人 medDom 真实执行并刷新卡片（done=1）；失败操作触发 toast 原因；合作卡无说和栏；卡片样式与事件标题正确",
    !C.err && C.hasSel && C.r && C.r.ok === true && C.done === "1" && C.toastOk && C.noMedOnCoop && C.styleOk && C.evTitle.indexOf("说和") >= 0, C);

  /* C2. 桌面截图 + 手机 390px 布局无横向溢出 */
  const rectD = await page.eval(`(function(){
    var AL = HX.arcLight, A = AL.ensure(G), ks = Object.keys(A.people), t4 = ks[7];
    A.people[t4].stage='hostile'; A.people[t4].score=14; A.people[t4].mediateYm=0;
    AL.openDom('hostile');
    var card = document.querySelector('.al-p[data-id="' + t4 + '"]');
    if (card) card.scrollIntoView({block:'center'});
    return true; })()`);
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_med_desktop.png", Buffer.from(s.data, "base64"));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const C2 = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), ks = Object.keys(A.people), t5 = ks[8], m4 = ks[9], ov = document.getElementById('hxArcLightOv');
    A.people[t5].stage='hostile'; A.people[t5].score=11; A.people[t5].mediateYm=0;
    A.people[m4].stage='coop'; A.people[m4].score=50; A.people[m4].moral=50; A.people[m4].medOutYm=0;
    AL.openDom('all');
    var box = document.querySelector('.al-p[data-id="' + t5 + '"] .al-med');
    var sel = box ? box.querySelector('.al-med-sel') : null, card = box ? box.closest('.al-p') : null;
    var over = sel && card ? (sel.getBoundingClientRect().right > card.getBoundingClientRect().right + 1) : true;
    if (box) { var top = box.getBoundingClientRect().top - 200; var ovEl = document.getElementById('hxArcLightOv'); ovEl.scrollTop = ovEl.scrollTop + top; }
    return {ovScrollW: ov.scrollWidth, winW: window.innerWidth, selOver: over, hasSel:!!sel, selR: sel?sel.getBoundingClientRect().right:0, cardR: card?card.getBoundingClientRect().right:0};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 120));
  s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_med_mobile.png", Buffer.from(s.data, "base64"));
  ok("C2 手机 390px 下弹层与说和下拉框不横向溢出", !C2.err && C2.hasSel && C2.ovScrollW <= C2.winW + 1 && C2.selOver === false, C2);

  /* D. 旧档缺 mediateYm / 存读往返 */
  const D = await page.eval(`(function(){try{
    var AL = HX.arcLight, A = AL.ensure(G), ks = Object.keys(A.people);
    var pMedYm = A.people[ks[0]].mediateYm, mOutYm = A.people[window.__t.med1].medOutYm;
    var rt = JSON.parse(JSON.stringify(A));
    var oldHtml = AL.mediateHtml({id:'legacy_x', name:'旧人', stage:'wary', score:12, moral:50});
    return {rtOk: rt.people[ks[0]].mediateYm === pMedYm && typeof rt.people[window.__t.med1].medOutYm === 'number',
      oldOk: oldHtml.indexOf('al-med') >= 0 && oldHtml.indexOf('data-done="0"') >= 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 旧档人物无 mediateYm 正常渲染可托说和；mediateYm/medOutYm 随存档 JSON 往返保留", !D.err && D.rtOk && D.oldOk, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
