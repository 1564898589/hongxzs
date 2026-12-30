import { writeFileSync } from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info === undefined ? {} : info).slice(0, 800)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.extPol");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); document.querySelectorAll('.overlay').forEach(function(e){e.remove();}); HX.extPol.ensure(G); HX.extPol.openDom(); return true;})()");
  await sleep(150);

  // A1 公告与版本
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.96';})[0])||null;
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', st:!!document.getElementById('hx-extpol-09396')};
  })()`);
  ok("A1 版本与顺文公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.96" && A.name === "顺文" && A.lead.endsWith("。") && A.st, A);

  // B1 玩家可见文案不含内部代号，且不拆「高层信任」、标题不溢出
  const B = await page.eval(`(function(){
    var ov=document.getElementById('hxExtPolOv');
    var txt=ov?ov.innerText:'';
    var barHtml=HX.extPol.intlBarHtml(G);
    var tmp=document.createElement('div'); tmp.innerHTML=barHtml;
    var barTxt=tmp.textContent||'';
    var secs=Array.from(document.querySelectorAll('#hxExtPolOv .ep-sec-t'));
    var secInfo=secs.map(function(s){
      var cs=getComputedStyle(s), bef=getComputedStyle(s,'::before');
      var r=s.getBoundingClientRect();
      return {tag:s.textContent.slice(0,6), display:cs.display, align:cs.alignItems, beforeW:bef.width, overflow:r.right>window.innerWidth+1 || s.scrollWidth>s.clientWidth+2, hasOldSec:s.classList.contains('sec-t')};
    });
    var nowrapSpans=Array.from(document.querySelectorAll('#hxExtPolOv .ep-sec-t span span')).filter(function(e){return getComputedStyle(e).whiteSpace==='nowrap';});
    var nwHeights=nowrapSpans.map(function(e){var r=e.getBoundingClientRect(); return {t:e.textContent, h:Math.round(r.height), lines:e.getClientRects().length};});
    return {hasGintl:txt.indexOf('G.intl')>=0, hasDamp:/damp/.test(txt), hasCode:/31\.8-5/.test(txt), hasNewOne:txt.indexOf('一、外部三项来源（按真实外交态势折算）')>=0, barHasCode:barTxt.indexOf('31.8-5')>=0, barTitle:barTxt.indexOf('外部冲击 → 国内政局')>=0, secCount:secs.length, secInfo:secInfo, nwHeights:nwHeights};
  })()`);
  ok("B1 去 G.intl/damp/31.8-5，5 个独立标题竖条对齐且无拆词溢出", !B.hasGintl && !B.hasDamp && !B.hasCode && B.hasNewOne && !B.barHasCode && B.barTitle && B.secCount === 5 && B.secInfo.every(x => x.display === "flex" && (x.align === "flex-start" || x.align === "flow-start") && x.beforeW === "3px" && !x.overflow && !x.hasOldSec) && B.nwHeights.length >= 2 && B.nwHeights.every(x => x.h < 28 && x.lines <= 1), B);

  // C1 柱图底部对齐与图例（有数据与无数据两种）
  const C = await page.eval(`(function(){
    var P=HX.extPol.ensure(G);
    var saved=P.stabHist.slice();
    P.stabHist=[]; HX.extPol.refreshDom();
    var emptyTxt=document.getElementById('hxExtPolBody').innerText;
    var emptyBar=!!document.querySelector('.ep-hist-bar');
    for(var i=1;i<=12;i++)P.stabHist.push({y:0,m:i,s:30+i*4,p:20});
    HX.extPol.refreshDom();
    var bar=document.querySelector('.ep-hist-bar');
    var note=document.querySelector('.ep-hist-note');
    var cs=bar?getComputedStyle(bar):null;
    var kids=bar?bar.children.length:0;
    var disp=cs?String(cs.display):'', al=cs?String(cs.alignItems):'', nt=note?note.textContent:'';
    P.stabHist=saved; HX.extPol.refreshDom();
    return {emptyHasNoBar:!emptyBar && emptyTxt.indexOf('还没有月度记录')>=0, kids:kids, display:disp, align:al, note:nt};
  })()`);
  ok("C1 稳定度柱图 flex 底对齐与月份/颜色图例、无数据不留空框", C.emptyHasNoBar && C.kids === 12 && C.display === "flex" && (C.align === "flex-end" || C.align === "flow-end") && C.note.indexOf("左旧右新") >= 0 && C.note.indexOf("红柱") >= 0, C);

  // D1 截图目检
  await page.eval("(function(){var P=HX.extPol.ensure(G); if(!P.stabHist.length){for(var i=1;i<=12;i++)P.stabHist.push({y:0,m:i,s:28+i*4,p:20});} HX.extPol.refreshDom(); document.querySelector('.ep-hist-bar').scrollIntoView({block:'center'}); return true;})()");
  await sleep(80);
  const shot = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_096_bottom.png", Buffer.from(shot.data, "base64"));
  await page.eval("(function(){document.getElementById('hxExtPolOv').scrollTop=0; var ov=document.getElementById('hxExtPolOv'); ov.scrollTop=0; return true;})()");
  await sleep(60);
  const shot2 = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_096_top.png", Buffer.from(shot2.data, "base64"));

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
