export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 650)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); window.scrollTo(0,0); return true;})()");
  await sleep(300);

  // A. 桌面：槽位 124px、内容居中、不压按钮
  const A = await page.eval(`(function(){
    function R(e){var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var dk=document.getElementById('mxDock'), btn=dk.querySelector('.mx-dock-btn'), dot=dk.querySelector('.mx-dock-dot'), nm=dk.querySelector('.mx-dock-name');
    var slot=document.getElementById('tbDockSlot'), acts=document.querySelector('#app .tb-acts');
    var dr=R(dk), br=R(btn), dotR=R(dot), nmR=R(nm), sr=R(slot), ar=R(acts);
    var contentMid=(dotR.l+nmR.r)/2, btnMid=(br.l+br.r)/2;
    return {inBar:dk.classList.contains('in-bar'), slotW:sr.w, dockW:dr.w, btnW:br.w,
      contentDelta:Math.round((contentMid-btnMid)*10)/10, nmDisp:getComputedStyle(nm).display, nmW:nmR.w,
      afterActs:dr.l>=ar.r-1, slotAligned:Math.abs(dr.l-sr.l)<=2&&Math.abs(dr.r-sr.r)<=2,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  ok("A1 桌面顶栏音乐胶囊槽位 124px、圆点+曲名居中（偏差≤2px）、不压操作按钮",
    A.inBar && A.slotW === 124 && A.dockW === 124 && A.nmDisp !== "none" && A.nmW > 20 && Math.abs(A.contentDelta) <= 2 && A.afterActs && A.slotAligned && A.sw <= A.iw, A);

  // B. 手机：30px 小钮内圆点居中
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){window.scrollTo(0,0); render(); window.scrollTo(0,0); return true;})()");
  await sleep(300);
  const B = await page.eval(`(function(){
    function R(e){var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var dk=document.getElementById('mxDock'), btn=dk.querySelector('.mx-dock-btn'), dot=dk.querySelector('.mx-dock-dot'), nm=dk.querySelector('.mx-dock-name');
    var br=R(btn), dr=R(dot), slot=document.getElementById('tbDockSlot');
    return {w:br.w,h:br.h, nm:getComputedStyle(nm).display, dx:Math.round(((dr.l+dr.r)/2-(br.l+br.r)/2)*10)/10,
      dy:Math.round(((dr.t+dr.b)/2-(br.t+br.b)/2)*10)/10, slotW:R(slot).w, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  ok("B1 手机 390 音乐小钮 30×30，圆点在钮内居中、曲名隐藏、槽位 30px 无溢出",
    B.w === 30 && B.h === 30 && B.nm === "none" && Math.abs(B.dx) <= 1.5 && Math.abs(B.dy) <= 1.5 && B.slotW === 30 && B.sw <= B.iw, B);

  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1), has86:(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.86';})[0]; return !!p&&p.name==='居中';})()})");
  ok("D1 版本号与更新公告头部正确", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pv === D.v && D.lead === "。" && /^2026-12-25\.\d+$/.test(D.b) && D.has86, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
