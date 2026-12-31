// probe-v21-guide.mjs —— V21-2：情境引导入口 + G.devUse 记录（界面可见性/点击跳转/不入界面）
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-guide.mjs
// 输出：_dev/v1.0-acceptance/out/v21_guide.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 400) : "")); };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__errs=[];
    window.onerror=function(m,s,l,c,e){window.__errs.push(String(m));};
    window.confirm=function(){return true;};
    startGame('county',515101,'P06');
    G.queue.length=0; G.screen=null; render();
    return true;
  })()`);
  await sleep(300);

  // 1) 首次发现：导航渲染即记录（不打开界面）
  const disc = await page.eval(`(function(){
    var D=G.devUse&&G.devUse.items?G.devUse.items:{};
    var keys=Object.keys(D);
    return {n:keys.length, hasBank:!!D['scr:bank'], bankLabel:D['scr:bank']?D['scr:bank'].label:'',
            bankUsed:D['scr:bank']?D['scr:bank'].n:-1, hasBudget:!!D['scr:budget'], hasMeeting:!!D['scr:meetpick']};
  })()`);
  rec("discover.nav", disc.n >= 20 && disc.hasBank && disc.bankUsed === 0, disc);

  // 2) 五个情境入口渲染
  const ctxs = [
    ["econ", "economy"], ["cadre", "dossier"], ["news", "news"]
  ];
  for (const [ctx, scr] of ctxs) {
    const r = await page.eval(`(function(){
      try{ closeScreen(); }catch(e){}
      openScreen(${JSON.stringify(scr)});
      var g=document.querySelector('.dev-guide[data-guide-ctx=${ctx}]');
      var chips=g?g.querySelectorAll('button[data-guide]').length:0;
      var txt=(g?g.textContent:'').slice(0,80);
      return {found:!!g,chips:chips,txt:txt,screen:G.screen};
    })()`);
    rec("guide." + ctx, r.found && r.chips >= 3, r);
  }
  // 金融月结（月结复盘卡）
  const fin = await page.eval(`(function(){
    try{ closeScreen(); }catch(e){}
    window._decRecap={y:G.year,m:G.month,done:"测试收束",delta:["政绩 1→2"],next:[],_k:"hx-dec-recap-"+(G.seed||1)};
    var h=decRecapHtml();
    window._decRecap=null;
    var has=h.indexOf('data-guide-ctx="fin"')>=0;
    var m=h.match(/data-guide="scr:bank"/);
    return {has:has, bankChip:!!m};
  })()`);
  rec("guide.fin", fin.has && fin.bankChip, fin);
  // 关系变化（人物卡「关系怎么变的」）
  const rel = await page.eval(`(function(){
    try{ closeScreen(); }catch(e){}
    var n=(G.world&&G.world.npcs||[]).filter(function(x){return x&&x.id;})[0];
    if(!n)return {found:false,why:"no npc"};
    G.world.bondLog=G.world.bondLog||[];
    G.world.bondLog.push({a:n.id,b:"pc",y:G.year,type:"coop",w0:40,w1:52,why:"测试"});
    var h=npcBondHistHtml(n);
    G.world.bondLog.pop();
    return {found:h.indexOf('data-guide-ctx="rel"')>=0, chips:(h.match(/data-guide="/g)||[]).length};
  })()`);
  rec("guide.rel", rel.found && rel.chips >= 2, rel);

  // 3) 点击引导 chip：真实跳转 + jumps 记录 + 使用计数
  const jump = await page.eval(`(async function(){
    try{ closeScreen(); }catch(e){}
    openScreen('dossier');
    await new Promise(function(r){setTimeout(r,150);});
    var before={j:(G.devUse.jumps||[]).length, n:(G.devUse.items['scr:factions']||{}).n||0};
    var b=document.querySelector('.dev-guide[data-guide-ctx="cadre"] button[data-guide="scr:factions"]');
    if(!b)return {ok:false,why:"no chip"};
    b.click();
    await new Promise(function(r){setTimeout(r,200);});
    var after={j:(G.devUse.jumps||[]).length, n:(G.devUse.items['scr:factions']||{}).n||0};
    var last=(G.devUse.jumps||[])[(G.devUse.jumps||[]).length-1]||{};
    var ok=(G.screen==='factions') && after.j===before.j+1 && after.n===before.n+1 && last.c==='cadre';
    return {ok:ok, screen:G.screen, before:before, after:after, last:last};
  })()`);
  rec("guide.click", !!jump.ok, jump);

  // 4) 使用记录不入界面：主页与屏幕文本不出现 devUse/统计字段
  const leak = await page.eval(`(function(){
    try{ closeScreen(); }catch(e){}
    render();
    var t=document.body.innerText||'';
    return {leak:/devUse|使用次数|首次发现|首次使用/.test(t), errs:window.__errs.slice(0,3)};
  })()`);
  rec("usage.noUiLeak", !leak.leak && leak.errs.length === 0, leak);

  // 5) 存档兼容：devUse 随 G 序列化可回读
  const save = await page.eval(`(function(){
    try{
      var t=grabSaveText(G);
      var o=JSON.parse(t);
      var has=!!(o&&o.devUse&&o.devUse.items&&Object.keys(o.devUse.items).length);
      return {ok:has, len:t.length};
    }catch(e){return {ok:false,err:String(e)};}
  })()`);
  rec("usage.save", !!save.ok, save);

  const pass = res.filter(Boolean).length;
  fs.writeFileSync(OUT + "/v21_guide.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, pass, total: res.length }, null, 1));
  console.log("SUMMARY " + pass + "/" + res.length);
}
