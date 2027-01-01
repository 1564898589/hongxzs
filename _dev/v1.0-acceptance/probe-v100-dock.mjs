// 左下节奏坞遮挡修复 + 内置修改器入口可见性验证（build .179）
import { writeFileSync, mkdirSync } from "node:fs";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  mkdirSync("_dev/v1.0-acceptance/shots-v100", { recursive: true });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'", 20000);
  const detail = [], res = [];
  function rec(name, ok, ev) { res.push(!!ok); detail.push({ name, ok: !!ok, ev }); console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : " " + JSON.stringify(ev))); }

  // 默认折叠导航（清 localStorage 模拟新玩家）+ 主屏日程视图（与用户截图一致，左侧导航栏所在视图）
  await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();
    startGame('county',4242,'P01');
    G.queue=[]; G.screen=null;
    if(typeof location!=='undefined'&&location.hash!=='#/game'){try{history.replaceState(null,'','#/game');}catch(e){location.hash='#/game';}}
    render(); if(typeof syncPaceDock==='function')syncPaceDock();
    window.scrollTo(0,0);
    return true;
  })()`);
  await sleep(400);

  const viewports = [
    { w: 1920, h: 1080, tag: "1920×1080" },
    { w: 1366, h: 768, tag: "1366×768" },
    { w: 2258, h: 1200, tag: "2258×1200(模拟85%缩放)" }
  ];

  for (const vp of viewports) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: false });
    await sleep(300);
    const r = await page.eval(`(function(){
      if(typeof syncPaceDock==='function')syncPaceDock();
      window.scrollTo(0,0);
      var dock=document.getElementById('hxPaceDock');
      var nb=document.getElementById('navbar');
      if(!dock||!nb)return {err:'dock or navbar missing', dock:!!dock, nb:!!nb};
      function inter(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));}
      function vis(el){return !!(el && el.getClientRects().length && el.offsetParent!==null);}
      var dr=dock.getBoundingClientRect(), nr=nb.getBoundingClientRect();
      var btns=[].slice.call(nb.querySelectorAll('.nb')).filter(vis);
      var overlapBtns=btns.filter(function(b){return inter(b.getBoundingClientRect(),dr)>0;}).length;
      var sbBtns=btns.map(function(b){return b.textContent||'';}).filter(function(t){return /高级沙盒/.test(t);}).length;
      var sbEl=btns.filter(function(b){return /高级沙盒/.test(b.textContent||'');})[0];
      var sbInfo=sbEl?{vis:vis(sbEl),hasMod:/内置修改器/.test(sbEl.textContent||''),inLow:!!sbEl.closest('.nav-low'),rect:sbEl.getBoundingClientRect().toJSON(),overlapWithDock:inter(sbEl.getBoundingClientRect(),dr)}:null;
      // 滚到底检查末行内容不被 dock 压住
      window.scrollTo(0,document.documentElement.scrollHeight);
      var sc=document.querySelector('.main')||nb.parentElement;
      var kids=[].slice.call(sc.children).filter(function(k){return !k.classList.contains('navbar')&&vis(k);});
      var last=kids[kids.length-1];
      var lastR=last?last.getBoundingClientRect():null;
      var dr2=dock.getBoundingClientRect();
      window.scrollTo(0,0);
      return {dr:dr.toJSON(),nr:nr.toJSON(),overlapNav:inter(dr,nr),overlapBtns:overlapBtns,btnTotal:btns.length,left:dr.left,top:dr.top,
        lastBottom:lastR?lastR.bottom:null,dockTop:dr2.top,scrollH:document.documentElement.scrollHeight,innerH:innerHeight,sbInfo:sbInfo,sbBtns:sbBtns};
    })()`);
    detail.push({ vp: vp.tag, raw: r });
    rec("DOCK-不压侧栏 " + vp.tag + "：节奏坞与左侧导航矩形零重叠、侧栏全部可见按钮 0 遮挡",
      !r.err && r.overlapNav === 0 && r.overlapBtns === 0 && r.left >= r.nr.right, r);
    rec("DOCK-页底留白 " + vp.tag + "：滚到底后主工作区末行完整露出在提示条上方",
      !r.err && r.lastBottom !== null && r.lastBottom <= r.dockTop + 1, { lastBottom: r.lastBottom, dockTop: r.dockTop });
    rec("ENTRY-高级沙盒直接可见 " + vp.tag + "：折叠状态下在常用组可见、标注内置修改器、不被遮挡",
      r.sbInfo && r.sbInfo.vis && r.sbInfo.hasMod && !r.sbInfo.inLow && r.sbInfo.overlapWithDock === 0, r.sbInfo);
    if (vp.w === 1920) await page.shot("_dev/v1.0-acceptance/shots-v100/dock-after-1920.png");
  }

  // 点击侧栏「高级沙盒」进入内置修改器
  const clickRes = await page.eval(`(async function(){
    function vis(el){return !!(el && el.getClientRects().length && el.offsetParent!==null);}
    var b=[].slice.call(document.querySelectorAll('#navbar .nb')).filter(vis).filter(function(x){return /高级沙盒/.test(x.textContent||'');})[0];
    if(!b)return {err:'btn not found'};
    b.click();
    await new Promise(function(r){setTimeout(r,350);});
    var scr=document.querySelector('[data-screen="console"]')||document.querySelector('.scr-sbx');
    var txt=(document.getElementById('app')||document.body).textContent||'';
    return {screen:G.screen, hasScreen:!!scr, hasTitle:/高级沙盒控制台/.test(txt), sample:txt.slice(0,120)};
  })()`);
  rec("ENTRY-点击「高级沙盒」打开内置修改器界面", clickRes.screen === "console" && clickRes.hasScreen && clickRes.hasTitle, clickRes);
  await page.shot("_dev/v1.0-acceptance/shots-v100/dock-console-1920.png");

  // 手机 390×844：导航抽屉未展开时底部提示条不压可见侧栏按钮；展开全功能抽屉能找到修改器
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const m = await page.eval(`(function(){
    closeScreen(); render(); if(typeof syncPaceDock==='function')syncPaceDock();
    var d=document.getElementById('hxPaceDock');
    var over=Math.max(0,(document.documentElement.scrollWidth||0)-innerWidth);
    return {dock:!!d, dockLeft:d?d.getBoundingClientRect().left:null, over:over};
  })()`);
  rec("MOBILE-390 节奏坞正常显示且无横向溢出", m.dock && m.over <= 2, m);

  const errs = await page.eval("window.__errs ? window.__errs.slice(0) : []");
  rec("ERR 全程无脚本错误", (errs || []).length === 0, errs);

  writeFileSync(OUT + "/v100_dock.json", JSON.stringify({ at: new Date().toISOString(), build: "2027-01-01.179", pass: res.filter(Boolean).length, total: res.length, detail }, null, 1));
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
