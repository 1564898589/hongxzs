// probe-ui-v100.mjs —— 1.0.0 第四章 UI 现状审计：9 种分辩率 × 两个职级，遍历全部入口页，
// 量横向溢出 / 触控目标 <44px / 字号 <11px / 脏文本 / 脚本错误；可选截图。只打印 FAIL + SUMMARY。
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-ui-v100.mjs   （HX_SHOTS=1 附带截图；HX_VP=1440x900,390x844 限定分辩率）
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const SHOTS = "_dev/shots/ui";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = (process.env.HX_VP || "1920x1080,1600x900,1440x900,1366x768,360x800,375x812,390x844,412x915,432x960").split(",").map((s) => s.split("x").map(Number));
const IDS = ["worldarc", "history", "bank", "stock", "estate", "policy", "intl", "dossier", "oldcase", "economy", "map", "handbook", "music", "console", "slots", "globe", "leadership", "factions", "family", "items", "timeline", "memoir", "gazette", "news", "annals", "forecast", "travel", "visit", "talk", "command", "rank", "budget", "hh", "live", "poker", "meet"];
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true }); if (process.env.HX_SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const result = {};
  async function boot(w, h, mobile) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await page.goto(BASE + "?dev=1");
    await page.eval("(function(){localStorage.clear();sessionStorage.clear();return 1;})()");
    await page.goto(BASE + "?dev=1");
    await page.waitFor("typeof startGame==='function' && typeof HX!=='undefined' && HX.console", 20000);
    if (process.env.HX_SHOTS) await page.shot(SHOTS + "/" + w + "x" + h + "-start.png");
    await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515101,'P06');G.queue.length=0;G.screen=null;render();return true;})()");
    await sleep(300);
  }
  async function sweep(rank) {
    return await page.eval(`(async function(){
      var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
      var badRe=/undefined|\\[object Object\\]|>NaN<|NaN 万|NaN%|NaN人|NaN元/;
      var errs=[];window.onerror=function(m){errs.push(String(m).slice(0,160));};
      function metrics(){
        var de=document.documentElement, app=document.getElementById('app')||document.body;
        var scr=document.querySelector('.screen')||document.querySelector('.main')||app;
        var txt=app.textContent||'';
        var m={overDoc:Math.max(0,(de.scrollWidth||0)-innerWidth),overScr:Math.max(0,(scr.scrollWidth||0)-(scr.clientWidth||0)),len:txt.length,
          bad:(txt.match(badRe)||[]).slice(0,3),small:0,smallEx:[],svgSmall:0,tiny:0,tinyEx:[],wide:[],floor:(document.getElementById('hx-ui-font-floor')||{}).textContent?.length||0,
          floorRules:(function(){var f=document.getElementById('hx-ui-font-floor');try{return f?f.sheet.cssRules.length:-1;}catch(e){return -2;}})(),
          floorHasMus:/mus-pill/.test((document.getElementById('hx-ui-font-floor')||{}).textContent||'')};
        var mobile=innerWidth<=980;
        var vis=function(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none';};
        if(mobile){
          var inter=app.querySelectorAll('button,a,[onclick],select,input:not([type=range]):not([type=hidden]),.nb,.tab,.itl-admin-nav a');
          for(var i=0;i<inter.length;i++){var el=inter[i];if(!vis(el))continue;if(el.closest('svg')){var rs0=el.getBoundingClientRect();if(rs0.height<44||rs0.width<44)m.svgSmall=(m.svgSmall||0)+1;continue;}if(el.tagName==='A'&&!el.className&&!el.closest('nav')&&el.closest('p,li,dd'))continue;
            var r=el.getBoundingClientRect();if(r.height<43.5||r.width<43.5){m.small++;if(m.smallEx.length<4)m.smallEx.push((el.tagName+'.'+String(el.className).split(' ')[0])+' '+Math.round(r.width)+'x'+Math.round(r.height)+' \"'+(el.textContent||'').replace(/\\s+/g,' ').slice(0,10)+'\"');}}
        }
        var all=app.querySelectorAll('*');
        for(var j=0;j<all.length;j++){var e2=all[j];if(!vis(e2)||e2.closest('svg'))continue;var r2=e2.getBoundingClientRect();   /* SVG 图表坐标文字另计，不算正文字号 */
          if(r2.right>innerWidth+2&&r2.width>40&&r2.left<innerWidth&&m.wide.length<4)m.wide.push((e2.tagName+'.'+String(e2.className).split(' ')[0])+' right='+Math.round(r2.right)+' w='+Math.round(r2.width));
          var own=[].filter.call(e2.childNodes,function(n){return n.nodeType===3;}).map(function(n){return n.textContent.trim();}).join('');
          if(own&&own.length>2){var fs=parseFloat(getComputedStyle(e2).fontSize);if(fs<11){m.tiny++;if(m.tinyEx.length<3)m.tinyEx.push((e2.tagName+'.'+String(e2.className).split(' ')[0])+' '+fs+'px \"'+own.slice(0,10)+'\"');}}
        }
        return m;
      }
      async function closeAll(){
        try{ if(G.screen){closeScreen();await sleep(90);} var ov=document.querySelector('.overlay,.hs-modal,.person-overlay,.annc-overlay,.annc-modal'); if(ov){var x=ov.querySelector('.close,.ov-close,.annc-close,[data-annc="close"],button');if(x)x.click();await sleep(80);if(ov.parentNode)ov.parentNode.removeChild(ov);} if(G.queue&&G.queue.length)G.queue.length=0; G.screen=null; render(); await sleep(80);}catch(e){}
      }
      var out=[], btns=[].slice.call(document.querySelectorAll('.navbar .nb'));
      for(var k=0;k<btns.length;k++){
        var b=btns[k], lab=(b.textContent||'').replace(/\\s+/g,' ').trim().slice(0,14), e0=errs.length;
        try{ b.click(); }catch(e){ out.push({lab:lab,err:String(e).slice(0,120)}); continue; }
        await sleep(520);
        var m=metrics(); m.lab='nav:'+lab; m.opened=G.screen||(document.querySelector('.overlay')?'overlay':null); m.errs=errs.slice(e0); out.push(m);
        await closeAll();
      }
      var ids=${JSON.stringify(IDS)};
      for(var i=0;i<ids.length;i++){
        var e1=errs.length; try{ openScreen(ids[i]); await sleep(520); var mm=metrics(); mm.lab='scr:'+ids[i]; mm.opened=G.screen; mm.errs=errs.slice(e1); out.push(mm); await closeAll(); }
        catch(e){ out.push({lab:'scr:'+ids[i],err:String(e).slice(0,120)}); try{G.screen=null;render();}catch(e2){} }
      }
      try{ var e2=errs.length; HX.announce.open('latest'); await sleep(260); var ma=metrics(); ma.lab='ovl:announce'; ma.errs=errs.slice(e2); out.push(ma); await closeAll(); }catch(e3){}
      try{ var e3=errs.length; var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&!x.biz;})[0]; openPerson(n.id); await sleep(300); var mp=metrics(); mp.lab='ovl:person'; mp.errs=errs.slice(e3); out.push(mp); await closeAll(); }catch(e4){}
      render(); await sleep(100);
      var mh=metrics(); mh.lab='home'; mh.opened='home'; out.push(mh);
      return out;
    })()`);
  }
  for (const [w, h] of VPS) {
    const mobile = w <= 980, key = w + "x" + h;
    await boot(w, h, mobile);
    for (const rank of (process.env.HX_RANKS || "0,10").split(",").map(Number)) {
      await page.eval(`(function(){G.queue.length=0;G.screen=null;G.rank=${rank};try{G.track=trackForRole(${rank});}catch(e){}render();return true;})()`);
      await sleep(200);
      if (process.env.HX_SHOTS && rank === 0 && ["1920x1080", "1440x900", "1366x768", "390x844", "360x800"].includes(key)) {
        await page.shot(SHOTS + "/" + key + "-home.png");
        for (const id of ["economy", "console"]) { await page.eval("(function(){openScreen('" + id + "');return 1;})()"); await sleep(300); await page.shot(SHOTS + "/" + key + "-" + id + ".png"); await page.eval("(function(){closeScreen();return 1;})()"); }
        await page.eval("(function(){HX.announce.open('latest');return 1;})()"); await sleep(400); await page.shot(SHOTS + "/" + key + "-announce.png");
        await page.eval("(function(){var ov=document.querySelector('.overlay,.annc-overlay,.annc-modal');if(ov&&ov.parentNode)ov.parentNode.removeChild(ov);G.screen=null;render();return 1;})()");
      }
      const items = await sweep(rank);
      result[key + "/r" + rank] = items;
    }
  }
  fs.writeFileSync(OUT + "/v100_ui_audit.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, result }, null, 0));
  let fails = 0, total = 0;
  for (const key of Object.keys(result)) {
    /* scr:talk 没选人时本来就只是一句提示，不算短页 */
    const items = result[key], bad = items.filter((x) => x.err || x.overDoc > 2 || x.overScr > 4 || x.small > 0 || x.tiny > 0 || (x.bad && x.bad.length) || (x.errs && x.errs.length) || (x.len < 80 && x.lab !== 'scr:talk'));
    total++;
    const agg = { pages: items.length, over: items.filter((x) => x.overDoc > 2).length, small: items.reduce((s, x) => s + (x.small || 0), 0), svgSmall: items.reduce((s, x) => s + (x.svgSmall || 0), 0), tiny: items.reduce((s, x) => s + (x.tiny || 0), 0), bad: items.filter((x) => x.bad && x.bad.length).length, errs: items.filter((x) => x.errs && x.errs.length || x.err).length, short: items.filter((x) => x.len < 80 && x.lab !== 'scr:talk').map((x) => x.lab) };
    if (bad.length) { fails++; console.log("FAIL " + key + "  :: " + JSON.stringify(agg) + "  worst=" + JSON.stringify(bad.sort((a, b) => (b.small + b.tiny + b.overDoc * 10) - (a.small + a.tiny + a.overDoc * 10)).slice(0, 4).map((x) => ({ lab: x.lab, over: x.overDoc, small: x.small, ex: x.smallEx && x.smallEx.slice(0, 2), tiny: x.tiny, bad: x.bad, errs: x.errs && x.errs.slice(0, 1), err: x.err })))); }
  }
  console.log("SUMMARY " + (total - fails) + "/" + total + " viewports clean");
}
