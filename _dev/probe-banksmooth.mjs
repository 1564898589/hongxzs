export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515112,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.bank");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.116';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='顺账', lead:pn.lead.slice(-1), tn:k.tune||0, rl: typeof HX.bank.refreshLocal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.116、公告含「顺账」且版本无关、refreshLocal 导出", !A.err &&
    (function(){ var a = String(A.v || "").split(".").map(Number); return a.length >= 3 && isFinite(a[0]) && (a[0] > 0 || (a[1] > 93 || (a[1] === 93 && a[2] >= 116))); })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.tn >= 1 && A.rl === true, A);

  const B = await page.eval(`(function(){try{
    HX.bank.setTab('home');
    closeScreen(); openScreen('bank'); window.render();
    var sc = document.querySelector('.screen'), tabsEl0 = document.querySelector('.bk-tabs'), bodyEl0 = document.querySelector('.bk-body');
    if (!sc || !tabsEl0 || !bodyEl0) return { domMiss: true };
    var btn = document.querySelector(".bk-tab[data-t='flow']");
    btn.focus({ preventScroll: true });
    sc.scrollTop = 200;
    var stBefore = sc.scrollTop, rCalls = 0, sCalls = 0, oR = window.render, oS = window.save;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    window.save = function () { sCalls++; return oS.apply(this, arguments); };
    btn.click();
    var stAfterFlow = sc.scrollTop, retSame = HX.bank.setTab('flow');
    var firstAfterSame = bodyEl0.firstElementChild;
    var sameKeptNow = (bodyEl0.firstElementChild === firstAfterSame);
    // 连切全部 7 个页签
    var allKeys = ['home', 'acct', 'dep', 'plan', 'fund', 'loan', 'flow', 'home'], allOk = true;
    for (var i = 0; i < allKeys.length; i++) {
      HX.bank.setTab(allKeys[i]);
      var ons = document.querySelectorAll('.bk-tab.on'), aps = document.querySelectorAll('.bk-tab[aria-pressed="true"]');
      if (ons.length !== 1 || aps.length !== 1 || ons[0].getAttribute('data-t') !== allKeys[i] || !bodyEl0.innerHTML) allOk = false;
    }
    window.render = oR; window.save = oS;
    return { scr: G.screen, rCalls: rCalls, sCalls: sCalls, stBefore: stBefore, stAfterFlow: stAfterFlow,
      sameScreen: document.querySelector('.screen') === sc, sameTabs: document.querySelector('.bk-tabs') === tabsEl0,
      sameBodyWrap: document.querySelector('.bk-body') === bodyEl0,
      btnKept: Array.prototype.indexOf.call(document.querySelectorAll('.bk-tab'), btn) >= 0,
      retSame: retSame, bodyNotRebuiltOnSame: sameKeptNow,
      allOk: allOk, curTab: HX.bank._tab(), focusKept: document.activeElement !== null };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 切「流水」及连切七页签：0 render / 0 save、.screen/.bk-tabs/.bk-body 外壳节点不重建、胶囊节点不替换、切标签后 .screen 回顶、on 与 aria-pressed 唯一同步、同键返回 false 且不改 DOM", !B.err &&
    B.scr === 'bank' && B.rCalls === 0 && B.sCalls === 0 &&
    B.sameScreen && B.sameTabs && B.sameBodyWrap && B.btnKept &&
    B.stAfterFlow === 0 && B.retSame === false && B.bodyNotRebuiltOnSame && B.allOk && B.curTab === 'home', B);

  const C = await page.eval(`(function(){try{
    closeScreen(); window.render();
    var rCalls = 0, oR = window.render;
    window.render = function () { rCalls++; return oR.apply(this, arguments); };
    var ret = HX.bank.setTab('loan');
    window.render = oR;
    var afterFallback = { scr: G.screen, rCalls: rCalls, ret: ret, tab: HX.bank._tab() };
    openScreen('bank');
    var onTxt = document.querySelector('.bk-tab.on') ? document.querySelector('.bk-tab.on').textContent.trim() : '';
    return { afterFallback: afterFallback, onTxt: onTxt, bodyHasLoan: (document.querySelector('.bk-body').textContent || '').indexOf('房产抵押') >= 0 };
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 非 bank 屏 setTab('loan') 回退原 root.render() 并返回 true；随后 openScreen('bank') 落在贷款页且内容正确", !C.err &&
    C.afterFallback.scr !== 'bank' && C.afterFallback.rCalls >= 1 && C.afterFallback.ret === true && C.afterFallback.tab === 'loan' &&
    C.onTxt === '贷款' && C.bodyHasLoan, C);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
