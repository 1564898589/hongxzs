export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 500)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(250);

  const measure = `(function(sel){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var body=document.querySelector(sel);
    if(!body)return {err:'no body'};
    var head=body.querySelector('.hxm-head'), title=body.querySelector('.hxm-title'), sub=body.querySelector('.hxm-sub'), close=body.querySelector('.hxm-close');
    var br=R(body), tr=R(title), sr=R(sub), cr=R(close);
    return {headDisp:head?getComputedStyle(head).display:'', title:tr, sub:sr, close:cr, body:br,
      sameRow:!!(tr&&cr&&Math.abs(cr.t-tr.t)<=8), noOverlap:!!(tr&&cr&&tr.r<=cr.l+1),
      closeIn:!!(br&&cr&&cr.r<=br.r-10&&cr.l>=br.l+10), subBelow:!!(sr&&tr&&sr.t>=tr.b-1),
      closeRight:!!(br&&cr&&Math.abs(cr.r-(br.r-18))<=2),
      padL:parseInt(getComputedStyle(body).paddingLeft,10), sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })`;

  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1), has74:(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.74';})[0]; return !!p&&p.name==='齐边';})()})");
  ok("D1 版本号与更新公告头部正确", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pv === D.v && D.lead === "。" && /^2026-12-25\.\d+$/.test(D.b) && D.has74, D);

  // 桌面端外贸订单保持原布局
  await page.eval("(function(){HX.extTrade.openDom(); return true;})()");
  await sleep(250);
  const BD = await page.eval(measure + "('.xt-in')");
  ok("B1 桌面外贸订单弹层：标题与关闭同排、关闭贴右内边距", BD.headDisp === "grid" && BD.sameRow && BD.noOverlap && BD.closeRight && BD.subBelow, BD);
  await page.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
  await sleep(80);

  // 手机 390 三个弹层
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);

  const checks = [];
  for (const [name, openFn, sel, id] of [
    ["外贸订单", "HX.extTrade.openDom();", ".xt-in", "hxExtTradeOv"],
    ["六类群体诉求", "HX.intGroups.openDom();", ".xgp-in", "hxIntGroupsOv"],
    ["外部冲击与国内政局", "HX.extPol.openDom();", "#hxExtPolBody", "hxExtPolOv"]
  ]) {
    await page.eval("(function(){" + openFn + " return true;})()");
    await sleep(220);
    const M = await page.eval(measure + "('" + sel + "')");
    checks.push({ name, M });
    ok("A " + name + "弹层手机端：标题/关闭同排、副标题下铺、内边距收窄、无溢出",
      M.headDisp === "grid" && M.sameRow && M.noOverlap && M.closeIn && M.subBelow && M.padL <= 14 && M.sw <= M.iw, M);
    const esc = await page.eval("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return !document.getElementById('" + id + "');})()");
    ok("A " + name + "弹层 Esc 可收起", esc, { name, esc });
    await sleep(60);
  }

  // hhDetail Esc 接线（模拟弹层在场验证 closeDom 被调）
  const H = await page.eval(`(function(){
    var d=document.createElement('div'); d.id='hxHhDetailOv'; document.body.appendChild(d);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var gone=!document.getElementById('hxHhDetailOv');
    if(!gone && d.parentNode) d.parentNode.removeChild(d);
    return {gone:gone, homeStill:!!document.querySelector('#app .layout'), screen:G.screen};
  })()`);
  ok("A4 户内成员个人档案弹层接入 Esc 关闭且不误伤主界面", H.gone && H.homeStill && !H.screen, H);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
