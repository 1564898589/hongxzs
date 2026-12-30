import { writeFileSync } from "node:fs";
// 0.93.94 不串：8 个独立弹层纳入背景锁定、焦点圈定、焦点归还与防滚动穿透
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515167,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(o){o.remove();});return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.94';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='不串', lead:pn.lead.slice(-1), nw:k.new||0, tn:k.tune||0, st:!!document.getElementById('hx-modals-09394')};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.94「不串」公告置顶且版本无关、new/tune 分组与样式块齐备",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 2 && A.tn >= 1 && A.st, A);

  /* B. 打开场面弹层：背景 modal-lock、body overflow hidden、dialog 语义与 overscroll contain */
  const B = await page.eval(`(async function(){try{
    HX.toneShow.openDom('meet');
    await new Promise(function(r){setTimeout(r,160);});
    var ov = document.getElementById('hxToneShowOv');
    return {locked: document.body.classList.contains('modal-lock'), ovCss: getComputedStyle(document.body).overflow,
      role: ov.getAttribute('role'), aria: ov.getAttribute('aria-modal'), label: ov.getAttribute('aria-label') || '',
      osbY: getComputedStyle(ov).overscrollBehaviorY, inModal: ov.contains(document.activeElement), activeTxt: document.activeElement ? document.activeElement.textContent.trim() : ''};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 打开场面弹层后 body modal-lock + overflow hidden，弹层 role=dialog、aria-modal=true、aria-label 含「场面」，overscroll-behavior contain，焦点进入弹层",
    !B.err && B.locked && B.ovCss === "hidden" && B.role === "dialog" && B.aria === "true" && B.label.indexOf("场面") >= 0 &&
    B.osbY === "contain" && B.inModal, B);

  /* C. Tab 焦点圈定：焦点放到弹层外后按 Tab 会拉回弹层内；从最后一个可聚焦元素 Tab 循环到第一个 */
  const C = await page.eval(`(function(){try{
    var ov = document.getElementById('hxToneShowOv');
    var outside = document.querySelector('#app button[onclick]') || document.body;
    outside.focus();
    var beforeOut = ov.contains(document.activeElement);
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab', bubbles:true, cancelable:true}));
    var pulledIn = ov.contains(document.activeElement);
    var fs = Array.prototype.slice.call(ov.querySelectorAll('button:not([disabled])')).filter(function(e){return e.getClientRects().length;});
    var lastB = fs[fs.length-1], firstB = fs[0];
    lastB.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab', bubbles:true, cancelable:true}));
    var wrappedToFirst = document.activeElement === firstB;
    firstB.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Tab', shiftKey:true, bubbles:true, cancelable:true}));
    var wrappedToLast = document.activeElement === lastB;
    return {beforeOut: beforeOut, pulledIn: pulledIn, wrappedToFirst: wrappedToFirst, wrappedToLast: wrappedToLast};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 Tab 焦点圈定：弹外焦点拉回弹层，末按钮 Tab 绕回首按钮、首按钮 Shift+Tab 绕回末按钮",
    !C.err && C.beforeOut === false && C.pulledIn && C.wrappedToFirst && C.wrappedToLast, C);

  /* D. Esc 关闭：弹层移除、body 解锁、焦点归还弹前按钮 */
  const D = await page.eval(`(async function(){try{
    HX.toneShow.closeDom();
    await new Promise(function(r){setTimeout(r,120);});
    var trig = document.querySelector('#app button[onclick]');
    if (trig) trig.focus();
    var preTxt = document.activeElement ? document.activeElement.textContent.trim().slice(0,20) : '';
    HX.toneShow.openDom('meet');
    await new Promise(function(r){setTimeout(r,120);});
    var lockedDuring = document.body.classList.contains('modal-lock');
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
    await new Promise(function(r){setTimeout(r,150);});
    return {lockedDuring: lockedDuring, afterLocked: document.body.classList.contains('modal-lock'),
      afterOverflow: getComputedStyle(document.body).overflow, gone: !document.getElementById('hxToneShowOv'),
      restored: !!trig && document.activeElement === trig, preTxt: preTxt};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 Esc 关闭场面弹层后节点移除、modal-lock 解除、overflow 恢复非 hidden、焦点还给打开前的按钮",
    !D.err && D.lockedDuring && !D.afterLocked && D.afterOverflow !== "hidden" && D.gone && D.restored, D);

  /* E. 叠开两个弹层：关一个仍锁，全关才解锁 */
  const E = await page.eval(`(async function(){try{
    HX.toneShow.openDom('meet');
    HX.multiVoice.openDom('all');
    await new Promise(function(r){setTimeout(r,140);});
    var bothLocked = document.body.classList.contains('modal-lock');
    HX.multiVoice.closeDom();
    await new Promise(function(r){setTimeout(r,140);});
    var stillLocked = document.body.classList.contains('modal-lock') && !!document.getElementById('hxToneShowOv');
    HX.toneShow.closeDom();
    await new Promise(function(r){setTimeout(r,140);});
    var finallyUnlocked = !document.body.classList.contains('modal-lock') && !document.getElementById('hxToneShowOv');
    return {bothLocked: bothLocked, stillLocked: stillLocked, finallyUnlocked: finallyUnlocked};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 叠开两个弹层：只关上层时背景仍锁，两个都关后才解锁",
    !E.err && E.bothLocked && E.stillLocked && E.finallyUnlocked, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
