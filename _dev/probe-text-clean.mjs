// probe-text-clean.mjs —— 玩家可见文本「去代码化」回归探针
// 逐屏打开主界面与各页签，收集可见文本里的拉丁词，白名单之外一律判为代码味英文（FAIL）。
// 用法：node _dev/cdp.mjs _dev/probe-text-clean.mjs
let bad = 0, pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
}
const SUMMARY = () => console.log("SUMMARY " + pass + "/" + (pass + bad));

const ALLOW = /^(PE|PB|GDP|CPI|PPI|M0|M1|M2|IPO|km|R[1-4]|v\d+\.\d+\.\d+|GeneralUser|GS|Natural|Earth|AWS)$/;
const FORBID = ["eventKey", "queueSpend", "HX.histsim", "HX.worldArc", "HX-PC-", "HX-", "glb:", "collective", "单号 init", "档案 №"];

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof HX!=='undefined'&&HX.console", 25000);
  await page.eval("(function(){localStorage.clear();sessionStorage.clear();return 1;})()");
  await page.goto(BASE + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof HX!=='undefined'&&HX.console", 25000);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515101,'P06');G.queue.length=0;G.screen=null;render();return true;})()");
  await sleep(400);
  const res = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var map={}, hit={};
    function grab(lab){
      var app=document.getElementById('app')||document.body;
      var txt=(app.innerText||'');
      var toks=txt.match(/[A-Za-z][A-Za-z0-9_.\\-]{1,}/g)||[];
      for(var i=0;i<toks.length;i++){
        var t=toks[i]; if(!map[t]) map[t]={n:0,screens:{},ctx:''};
        map[t].n++;
        if(!map[t].screens[lab]) { map[t].screens[lab]=1; if(!map[t].ctx){ var p=txt.indexOf(t); map[t].ctx=txt.slice(Math.max(0,p-24),p+t.length+24).replace(/\\s+/g,' '); } }
      }
      var fb=${JSON.stringify(FORBID)};
      for(var k=0;k<fb.length;k++){ if(txt.indexOf(fb[k])>=0 && !hit[fb[k]]){ var p2=txt.indexOf(fb[k]); hit[fb[k]]=lab+' «'+txt.slice(Math.max(0,p2-20),p2+fb[k].length+20).replace(/\\s+/g,' ')+'»'; } }
    }
    function vis(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none';}
    async function closeAll(){
      try{ if(G.screen){closeScreen();await sleep(80);} var ov=document.querySelector('.overlay,.hs-modal,.person-overlay,.annc-overlay,.annc-modal'); if(ov){var x=ov.querySelector('.close,.ov-close,.annc-close,[data-annc="close"],button');if(x)x.click();await sleep(80);if(ov.parentNode)ov.parentNode.removeChild(ov);} if(G.queue&&G.queue.length)G.queue.length=0; G.screen=null; render(); await sleep(80);}catch(e){}
    }
    grab('scr:home');
    var ids=["worldarc","history","bank","stock","estate","policy","intl","dossier","oldcase","economy","map","handbook","music","console","slots","globe","leadership","factions","family","items","timeline","memoir","gazette","news","annals","forecast","travel","visit","talk","command","rank","budget","hh","live","poker","meet"];
    for(var i=0;i<ids.length;i++){
      var id=ids[i];
      try{
        openScreen(id); await sleep(420);
        grab('scr:'+id);
        var app=document.getElementById('app')||document.body;
        var tabs=[].slice.call(app.querySelectorAll('[class*="tabs"] > *, [class*="-tab"], [class*="-subtab"], [data-tab], [data-subtab]')).filter(function(el){return vis(el)&&!el.closest('svg')&&el.tagName!=='INPUT'&&el.tagName!=='SELECT';}).slice(0,14);
        for(var j=0;j<tabs.length;j++){
          try{ tabs[j].click(); await sleep(260); grab('scr:'+id+'#'+(tabs[j].textContent||'').replace(/\\s+/g,' ').trim().slice(0,10)); }catch(e){}
        }
      }catch(e){}
      await closeAll();
    }
    try{ HX.announce.open('latest'); await sleep(300); grab('ovl:announce'); await closeAll(); }catch(e){}
    try{ var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&!x.biz;})[0]; openPerson(n.id); await sleep(350); grab('ovl:person'); await closeAll(); }catch(e){}
    render(); await sleep(120);
    return {map:map, hit:hit};
  })()`);
  const off = [];
  for (const [t, v] of Object.entries(res.map || {})) {
    if (!ALLOW.test(t)) off.push({ t, n: v.n, screens: Object.keys(v.screens).slice(0, 4), ctx: v.ctx });
  }
  off.sort((a, b) => b.n - a.n);
  ok("TC-1 可见文本不含白名单外的英文/代码字样", off.length === 0, off.slice(0, 25));
  const hits = Object.entries(res.hit || {});
  ok("TC-2 可见文本不含已知代码标识（eventKey/queueSpend/HX-/glb:/collective 等）", hits.length === 0, hits.slice(0, 10));
  ok("TC-3 全程无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  SUMMARY();
}
