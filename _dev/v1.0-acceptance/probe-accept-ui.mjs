// probe-accept-ui.mjs —— 1.0 最终验收：全板块/二级页面 UI 遍历（桌面 1280 + 手机 390，两级职级）
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-accept-ui.mjs
// 输出隔离：_dev/v1.0-acceptance/out/ui.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 800) : "")); };
  const badRe = /undefined|\[object Object\]|>NaN<|NaN 万|NaN%|NaN人|NaN元/;

  async function boot(w, h, mobile) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await page.goto(BASE);
    await page.eval("localStorage.clear()");
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
    await page.eval(`(function(){
      window.__errs=[];
      window.onerror=function(m,s,l,c,e){window.__errs.push(String(m));};
      window.addEventListener('unhandledrejection',function(ev){window.__errs.push('rej:'+String(ev&&ev.reason));});
      window.confirm=function(){return true;};
      startGame('county',515101,'P06');
      G.queue.length=0; G.screen=null; render();
      return true;
    })()`);
    await sleep(250);
  }

  async function sweep(rank, label) {
    await page.eval(`(function(){
      G.queue.length=0; G.screen=null;
      if(${rank}>=0){ G.rank=${rank}; try{G.track=trackForRole(${rank});}catch(e){} }
      render(); return true;
    })()`);
    await sleep(200);
    const r = await page.eval(`(async function(){
      var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
      var btns=[].slice.call(document.querySelectorAll('.navbar .nb'));
      var out=[];
      for(var i=0;i<btns.length;i++){
        var b=btns[i], lab=(b.textContent||'').replace(/\\s+/g,' ').trim().slice(0,24);
        var e0=window.__errs.length;
        try{ b.click(); }catch(e){ out.push({lab:lab,err:String(e)}); continue; }
        await sleep(240);
        var app=document.getElementById('app')||document.body;
        var txt=app.textContent||'';
        var scr=document.querySelector('.screen')||document.querySelector('.main')||app;
        var over=Math.max(0,(scr.scrollWidth||0)-(scr.clientWidth||0));
        var overDoc=Math.max(0,(document.documentElement.scrollWidth||0)-innerWidth);
        var opened=G.screen|| (document.querySelector('.overlay')?'overlay':(document.querySelector('.modal')?'modal':null));
        var item={lab:lab,opened:opened,len:txt.length,over:over,overDoc:overDoc,
          bad:(txt.match(${badRe.toString()})||[]).slice(0,3),errs:window.__errs.slice(e0)};
        out.push(item);
        try{
          if(G.screen){ closeScreen(); await sleep(120); }
          if(document.querySelector('.overlay')){ var ov=document.querySelector('.overlay .close,.overlay .ov-close,.overlay button'); if(ov)ov.click(); }
          if(G.queue&&G.queue.length){ G.queue.length=0; }
          G.screen=null; render(); await sleep(80);
        }catch(eC){}
      }
      return {n:btns.length,items:out,errs:window.__errs.slice(0)};
    })()`);
    const items = r.items || [];
    const bad = items.filter((x) => x.err || x.len < 120 || x.over > 4 || x.overDoc > 6 || (x.bad && x.bad.length) || (x.errs && x.errs.length));
    rec(`UI-${label} 左栏全部入口逐个打开渲染正常（无 undefined/NaN、无横向溢出、无脚本错误）`, r.n >= 4 && bad.length === 0, { n: r.n, bad: bad.slice(0, 4), labels: items.map((x) => x.lab + "→" + x.opened) });
    return items;
  }

  // 桌面：基层职级 + 高层职级
  await boot(1280, 900, false);
  const D1 = await sweep(0, "桌面基层");
  const D2 = await sweep(10, "桌面高层");
  // 手机 390：基层
  await boot(390, 844, true);
  const M1 = await sweep(0, "手机基层");
  const M2 = await sweep(10, "手机高层");

  // 二级页面抽查：人物卡（干部档案）、世界档案、会议、银行、股市、政策、国际
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await boot(1280, 900, false);
  const sec = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var out=[];
    var ids=['worldarc','history','bank','stock','estate','policy','intl','meet','poker'];
    for(var i=0;i<ids.length;i++){
      var id=ids[i], e0=window.__errs.length, item={id:id};
      try{
        G.queue.length=0; G.screen=null; render();
        if(typeof openScreen==='function')openScreen(id);
        await sleep(280);
        var app=document.getElementById('app')||document.body, txt=app.textContent||'';
        var scr=document.querySelector('.screen')||document.querySelector('.main')||app;
        item.opened=G.screen; item.len=txt.length;
        item.over=Math.max(0,(scr.scrollWidth||0)-(scr.clientWidth||0));
        item.bad=(txt.match(${badRe.toString()})||[]).slice(0,3);
        item.errs=window.__errs.slice(e0);
        item.tabs=document.querySelectorAll('.screen .tab,.screen .scr-tab,.screen .tabs button,.screen [data-tab]').length;
        if(G.screen)closeScreen(); await sleep(120);
      }catch(e){ item.err=String(e); }
      out.push(item);
    }
    return out;
  })()`);
  const sBad = (sec || []).filter((x) => x.err || !x.opened || x.len < 120 || x.over > 4 || (x.bad && x.bad.length) || (x.errs && x.errs.length));
  rec("UI-二级页面 9 个关键子系统页打开正常（worldarc/history/bank/stock/estate/policy/intl/meet/poker）", (sec || []).length === 9 && sBad.length === 0, { bad: sBad, map: (sec || []).map((x) => x.id + ":" + (x.opened || "-") + ":" + x.len + ":" + (x.tabs || 0)) });

  // 手机 390 主屏无横向溢出
  await boot(390, 844, true);
  const M3 = await page.eval(`(function(){
    var app=document.getElementById('app')||document.body;
    var de=document.documentElement;
    return {over:Math.max(0,(de.scrollWidth||0)-innerWidth),appLen:(app.textContent||'').length,hasMain:!!document.querySelector('.main')};
  })()`);
  rec("UI-手机390 主屏渲染正常且无横向溢出", M3.over <= 2 && M3.appLen > 400 && M3.hasMain, M3);

  fs.writeFileSync(OUT + "/ui.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, D1, D2, M1, M2, sec, M3 }, null, 1));
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
