import { writeFileSync } from "node:fs";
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

  // B. 桌面端场面弹层版式保持：头部标题左/按钮右、四场合单行
  await page.eval("(function(){var c=HX.toneShow.makeCard(G,'meet',{}); HX.toneShow.openDom('meet'); return true;})()");
  await sleep(250);
  const B1 = await page.eval(`(function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var body=document.getElementById('hxToneShowBody');
    var head=document.querySelector('.ts-head'), title=document.querySelector('.ts-title'), sub=document.querySelector('.ts-sub'), close=document.querySelector('.ts-close');
    var tabs=document.querySelector('.ts-tabs'), tbs=Array.from(document.querySelectorAll('.ts-tab'));
    var hr=R(head), tr=R(title), sr=R(sub), cr=R(close), br=R(body), tbr=R(tabs), rs=tbs.map(R);
    var sameRow=rs.every(function(x){return Math.abs(x.t-rs[0].t)<=1;});
    return {headDisp:getComputedStyle(head).display, tabsDisp:getComputedStyle(tabs).display,
      sameRow:sameRow, n:tbs.length, title:tr, sub:sr, close:cr, body:br,
      closeRight:Math.abs(cr.r-(br.r-18))<=2, subBelow: sr.t>=tr.b-1, noOverlap: tr.r<=cr.l+1};
  })()`);
  ok("B1 桌面场面弹层：标题左/关闭右同一排，副标题在标题下，四场合单行排列",
    B1.headDisp === "grid" && B1.tabsDisp === "flex" && B1.n === 4 && B1.sameRow && B1.closeRight && B1.subBelow && B1.noOverlap, B1);

  // C. Esc 关闭四个常用弹层（先测桌面上的场面，再测其余三个）
  const C1 = await page.eval(`(function(){
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var open=!!document.getElementById('hxToneShowOv');
    var steps={};
    function test(name, openFn, id){
      try{openFn();}catch(e){return String(e);}
      var was=!!document.getElementById(id);
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      var now=!!document.getElementById(id);
      return {was:was, closed:!now};
    }
    steps.infoGate=test('ig',function(){HX.infoGate.openDom('debt');},'hxInfoGateOv');
    steps.arcLight=test('al',function(){HX.arcLight.openDom('all');},'hxArcLightOv');
    steps.multiVoice=test('mv',function(){HX.multiVoice.openDom();},'hxMultiVoiceOv');
    steps.toneShow=test('ts',function(){HX.toneShow.openDom('meet');},'hxToneShowOv');
    return {closedByEsc:!open, steps:steps, screen:G.screen, homeStill:!!document.querySelector('#app .layout')};
  })()`);
  const cSteps = C1.steps || {};
  ok("C1 Esc 依次关闭信息门控/弧光/各说/场面四个弹层且不误伤主界面",
    C1.closedByEsc && cSteps.infoGate && cSteps.infoGate.was && cSteps.infoGate.closed && cSteps.arcLight && cSteps.arcLight.was && cSteps.arcLight.closed && cSteps.multiVoice && cSteps.multiVoice.was && cSteps.multiVoice.closed && cSteps.toneShow && cSteps.toneShow.was && cSteps.toneShow.closed && !C1.screen && C1.homeStill, C1);

  // A. 手机 390 场面弹层版式
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  await page.eval("(function(){HX.toneShow.openDom('meet'); return true;})()");
  await sleep(300);
  const A1 = await page.eval(`(function(){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var body=document.getElementById('hxToneShowBody');
    var head=document.querySelector('.ts-head'), title=document.querySelector('.ts-title'), sub=document.querySelector('.ts-sub'), close=document.querySelector('.ts-close');
    var tabs=document.querySelector('.ts-tabs'), tbs=Array.from(document.querySelectorAll('.ts-tab'));
    var br=R(body), tr=R(title), sr=R(sub), cr=R(close), tbr=R(tabs), rs=tbs.map(R);
    var twoByTwo=rs.length===4 && Math.abs(rs[0].t-rs[1].t)<=1 && Math.abs(rs[2].t-rs[3].t)<=1 && rs[2].t>rs[0].t+10
      && rs[0].r<=rs[1].l+1 && Math.abs(rs[2].l-rs[0].l)<=1 && Math.abs(rs[3].l-rs[1].l)<=1
      && rs.every(function(x){return x.r<=tbr.r+1 && x.l>=tbr.l-1;});
    var cs=getComputedStyle(body);
    return {headDisp:getComputedStyle(head).display, tabsDisp:getComputedStyle(tabs).display,
      title:tr, sub:sr, close:cr, body:br, tabs:tbr, rs:rs, twoByTwo:twoByTwo,
      sameRow:Math.abs(cr.t-tr.t)<=8, noOverlap:tr.r<=cr.l+1, closeInBody:cr.r<=br.r-10 && cr.l>=br.l+10,
      subBelow:sr.t>=tr.b-1, padL:parseInt(cs.paddingLeft,10), sw:document.documentElement.scrollWidth, iw:window.innerWidth,
      closeVisible:cr.w>40 && cr.h>=26};
  })()`);
  ok("A1 手机场面弹层：标题与关闭按钮同排左右对齐、副标题在下、四场合两列两行、无横向溢出",
    A1.headDisp === "grid" && A1.tabsDisp === "grid" && A1.sameRow && A1.noOverlap && A1.closeInBody && A1.closeVisible && A1.subBelow && A1.twoByTwo && A1.padL <= 14 && A1.sw <= A1.iw, A1);

  let shot = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_hx72_m.png", Buffer.from(shot.data, "base64"));

  const A2 = await page.eval(`(function(){
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return {closed:!document.getElementById('hxToneShowOv')};
  })()`);
  ok("A2 手机场面弹层按 Esc 可直接收起", A2.closed, A2);

  // D. 版本与公告
  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1), has72:(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.72';})[0]; return !!p&&p.name==='顺手';})()})");
  ok("D1 版本号与更新公告头部正确", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pv === D.v && D.lead === "。" && /^2026-12-\d\d\.\d+$/.test(D.b) && D.has72, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
