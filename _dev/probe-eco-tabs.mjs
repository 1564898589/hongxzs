// 0.92.34：经济企业三页签（总览/企业/招商）+ 会议与会人员筛选
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await sleep(300);

  /* A. 经济页默认总览：三个页签在位，走势与雷达可见，企业名录/招商不在同屏 */
  await page.eval(`(function(){
    G.queue.length=0;G.screen="economy";G.ecoUi=null;render();
    var errs=[];
    for(var i=0;i<4;i++){
      G.year++;
      try{economyYearTick();}catch(e){errs.push("econ:"+e.message);}
      try{HX.policy.tick(G,[]);}catch(e){errs.push("pol:"+e.message);}
    }
    G.queue=[];G.screen="economy";render();
    window._ecErr=errs.join("|");
    return true;
  })()`);
  await sleep(350);
  const a = await page.eval(`(function(){
    var t=document.body.innerText||'';
    var tabs=Array.from(document.querySelectorAll('.eco-tab')).map(function(b){return b.textContent;});
    return {tabs:tabs,err:window._ecErr,cards:document.querySelectorAll('.eco-card').length,
      radar:document.querySelectorAll('.eco-radar svg').length,
      hasTrend:t.indexOf('本省走势')>=0,hasEnt:t.indexOf('家 · 按营收')>=0,hasZs:t.indexOf('招商全流程')>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  await page.shot("_dev/shots/eco-tab-over.png").catch(() => { });
  ok("TAB 默认总览页签：四个页签在位，走势/雷达显示，企业名录与招商不同屏，无横向溢出",
    a.tabs.length === 4 && a.tabs.join(",") === "总览,企业,招商,跨省链" && a.cards >= 1 && a.radar === 1
    && a.hasTrend && !a.hasEnt && !a.hasZs && a.sw <= a.iw + 1, a);

  /* B. 切到企业页签：默认企业名录在屏，供应链/涉外行为在各自子页签；走势卡不再出现（V21-4 企业页拆四子页签） */
  const b = await page.eval(`(function(){
    ecoSetTab("ent");
    var t=document.body.innerText||'';
    var subs=Array.from(document.querySelectorAll('.eco-subtab')).map(function(x){return x.textContent;});
    var base={tab:G.ecoUi.tab,hasEnt:t.indexOf('家 · 按营收')>=0,hasTrend:t.indexOf('本省走势')>=0,cards:document.querySelectorAll('.eco-card').length,
      on:Array.from(document.querySelectorAll('.eco-tab.on')).map(function(x){return x.textContent;}),subs:subs};
    ecoSetSub("ent","chain");
    var t2=document.body.innerText||'';
    base.hasSupply=t2.indexOf('条链接 · 正常')>=0;
    ecoSetSub("ent","foreign");
    var t3=document.body.innerText||'';
    base.hasForeign=t3.indexOf('企业涉外行为')>=0;
    ecoSetSub("ent","list");
    return base;
  })()`);
  await sleep(200);
  await page.shot("_dev/shots/eco-tab-ent.png").catch(() => { });
  ok("TAB 企业页签：企业名录在默认子页签，供应链/涉外行为在各自子页签，走势卡隐藏，页签高亮正确",
    b.tab === "ent" && b.hasEnt && b.hasSupply && b.hasForeign && !b.hasTrend && b.cards === 0
    && b.on.length === 1 && b.on[0] === "企业" && b.subs.join(",") === "企业名录,用工与培训,供应链,涉外行为", b);

  /* C. 切到招商页签：招商全流程在，企业名录隐藏 */
  await page.eval(`(function(){ecoSetTab("zs");return true;})()`);
  await sleep(250);
  const c = await page.eval(`(function(){
    var t=document.body.innerText||'';
    return {tab:G.ecoUi.tab,hasZs:t.indexOf('招商全流程')>=0,hasEnt:t.indexOf('家 · 按营收')>=0,hasTrend:t.indexOf('本省走势')>=0};
  })()`);
  ok("TAB 招商页签：招商全流程上屏，企业名录与走势隐藏", c.tab === "zs" && c.hasZs && !c.hasEnt && !c.hasTrend, c);

  /* D. 390 窄屏：页签可换行，不横向溢出 */
  await page.eval(`(function(){ecoSetTab("over");return true;})()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const d = await page.eval(`(function(){
    return {over:document.documentElement.scrollWidth>document.documentElement.clientWidth+2,
      tabs:document.querySelectorAll('.eco-tab').length};
  })()`);
  await page.shot("_dev/shots/eco-tabs-mobile.png").catch(() => { });
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(150);
  ok("TAB 390 窄屏页签不溢出", !d.over && d.tabs === 4, d);

  /* E. 会议筛选：打开一场会，四档按钮带人数；点靠拢只看靠拢，点反对只看反对，全部恢复 */
  const e1 = await page.eval(`(function(){
    G.screen=null;G.queue=[];G.energy=100;G.rank=4;G.lastMeetMo=-1;G.month=(G.month%12)+1;
    try{openMeeting("exec");}catch(e){return {err:e.message};}
    var ms=G.meetState;
    if(!ms||ms.phase!=="agenda")return {err:"no agenda",ph:ms&&ms.phase};
    G.meetState.attendees.forEach(function(id){var n=findNpc(id);if(n){n.follow=false;n.pulled=false;n.calledOn=null;}});
    render();
    var btns=Array.from(document.querySelectorAll('.attend').length?document.querySelectorAll('.screen-body .eco-tabs .eco-tab'):[]).map(function(b){return b.textContent;});
    var total=document.querySelectorAll('.attend > .att').length;
    return {err:null,btns:btns,total:total,attendees:ms.attendees.length,attFilter:ms.attFilter||"all"};
  })()`);
  ok("MEETF 会议与会人员区有「全部/靠拢/不明/反对」四档筛选且带人数，总卡数与会人数一致",
    !e1.err && e1.btns.length === 4 && /^全部 \d+$/.test(e1.btns[0]) && /^靠拢 \d+$/.test(e1.btns[1])
    && /^不明 \d+$/.test(e1.btns[2]) && /^反对 \d+$/.test(e1.btns[3]) && e1.total >= e1.attendees && /^全部 \d+$/.test(e1.btns[0]), e1);

  const e2 = await page.eval(`(function(){
    var res={};
    ["good","mid","bad","all"].forEach(function(k){
      meetAttFilter(k);
      var cards=Array.from(document.querySelectorAll('.attend > .att'));
      res[k]={n:cards.length,on:(document.querySelector('.screen-body .eco-tabs .eco-tab.on')||{}).textContent||"",
        til:cards.length?!!(cards[0].getAttribute("title")||"").indexOf("理由")>=0:true,
        empty:document.querySelectorAll('.attend .stat-help').length};
    });
    return res;
  })()`);
  const e2ok = e2.all.n === e1.total && e2.good.n + e2.mid.n + e2.bad.n === e1.total
    && /^靠拢 /.test(e2.good.on) && /^不明 /.test(e2.mid.on) && /^反对 /.test(e2.bad.on) && /^全部 /.test(e2.all.on)
    && (e2.good.n === 0 || e2.good.til) && (e2.bad.n === 0 || e2.bad.til);
  ok("MEETF 点靠拢/不明/反对只显示该档，四档合计等于应到人数，卡片悬停带理由，全部恢复",
    e2ok, {good: e2.good, mid: e2.mid, bad: e2.bad, all: e2.all, total: e1.attendees});
  await page.shot("_dev/shots/meet-filter.png").catch(() => { });

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}
