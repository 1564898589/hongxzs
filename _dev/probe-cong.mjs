// 0.93.18 道路拥堵与物流成本（31.4-5）：省级拥堵指数与分档、拥堵进物流成本、需求/通车单调性、
// 年结重算与宏观传导、交通屏（地图屏）实渲染、存档往返、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.juris && window.HX && HX.transport && HX.transport.congestionOf");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 重算后省级账：32 省都有拥堵指数（0.80~1.75）、档位标签一致、成本 = 基础成本 ×(0.72+0.28×指数)，自检无异常 */
  const A = await page.eval(`(function(){try{
    var T=HX.transport.ensure(G), lg=HX.transport.recomputeLogi(G), cg=HX.transport.congestionOf;
    function cl(v,a,b){return v<a?a:v>b?b:v;}
    var keys=Object.keys(lg.prov), bad=[], minI=99, maxI=0, labels={}, tight=0;
    keys.forEach(function(k){
      var r=lg.prov[k], c=cg(G,k);
      if(!c){bad.push(k+" no cg");return;}
      if(!(r.cong>=0.8&&r.cong<=1.75)) bad.push(k+" cong range "+r.cong);
      if(r.cong!==c.index) bad.push(k+" cong mismatch "+r.cong+"/"+c.index);
      if(HX.transport.congLabel(r.cong)!==c.label||c.label!==c.label) bad.push(k+" label");
      var expCost=Math.round(r.raw*(0.72+0.28*r.cong)*10)/10;
      if(r.cost!==expCost) bad.push(k+" cost "+r.cost+"≠"+expCost);
      if(r.delta!==Math.round((r.cost-r.base)*10)/10) bad.push(k+" delta");
      var idx=Math.round(cl(0.62+0.30*(c.load/c.cap),0.8,1.75)*100)/100;
      if(Math.abs(idx-r.cong)>0.02) bad.push(k+" idx formula "+r.cong+"~"+idx);
      minI=Math.min(minI,r.cong); maxI=Math.max(maxI,r.cong);
      labels[r.label]=(labels[r.label]||0)+1;
      if(r.cong>=1.15)tight++;
    });
    return {n:keys.length, bad:bad.slice(0,8), minI:minI, maxI:maxI, labels:labels, tight:tight, self:HX.transport.selfTest(G)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 32 省均有拥堵指数（0.80~1.75）与档位标签，物流成本严格按 0.72+0.28×指数 折算，交通自检通过",
    !A.err && A.n >= 32 && A.bad.length === 0 && A.self && A.self.length === 0, A);
  ok("A2 省际拥堵有差异且分布落在合理区间（最高指数 > 最低指数，至少一省偏挤）",
    !A.err && A.maxI > A.minI && A.tight >= 1, { minI: A.minI, maxI: A.maxI, labels: A.labels });

  /* B. 单调性：同一省需求翻倍 → 指数与物流成本都升；加一条高铁干线 → 指数下降 */
  const B = await page.eval(`(function(){try{
    var T=HX.transport.ensure(G), cg=HX.transport.congestionOf;
    var lg0=HX.transport.recomputeLogi(G);
    var k=Object.keys(lg0.prov).filter(function(kk){ return cg(G,kk).index < 1.6 && lg0.prov[kk].cost > 5; })[0];
    var row=G.juris.prov.list.filter(function(r){return !r.isNation;}).filter(function(r){ return (MAP_REGIONS||[]).some(function(p){return p.k===k&&p.n===r.name;}); })[0];
    var g0=row.gdp, before=cg(G,k).index, costB=lg0.prov[k].cost;
    row.gdp=g0*2; HX.transport.recomputeLogi(G);
    var up=cg(G,k).index, costUp=HX.transport.ensure(G).logi.prov[k].cost;
    row.gdp=g0;
    var lgBack=HX.transport.recomputeLogi(G).prov[k].cost;
    var other=Object.keys(lg0.prov).filter(function(x){return x!==k;})[0];
    var n0=T.lines.length;
    T.lines.push({id:"lngTest1",kind:"hsr",a:k,b:other,from:"测试",to:"测试",km:300,name:"测试高铁",year:G.year,status:"built"});
    HX.transport.recomputeLogi(G);
    var withLine=cg(G,k), lineCount=withLine.lines;
    T.lines=T.lines.filter(function(l){return l.id!=="lngTest1";});
    HX.transport.recomputeLogi(G);
    var after=cg(G,k).index, costAfter=HX.transport.ensure(G).logi.prov[k].cost;
    return {k:k, before:before, up:up, costB:costB, costUp:costUp, lgBack:lgBack,
      withLine:withLine.index, lineCount:lineCount, after:after, costAfter:costAfter};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 通行需求翻倍 → 拥堵指数上升、物流成本随之上升；恢复后回到原值",
    !B.err && B.up > B.before && B.costUp > B.costB && B.lgBack !== B.costUp, B);

  ok("B2b 干线带来的疏堵明确：通车时指数低于未通车状态",
    !B.err && B.withLine < B.after, { before: B.after, withLine: B.withLine });

  /* C. 交通年结每年重算拥堵与物流成本，并传导进宏观账本 logiCost */
  const C = await page.eval(`(function(){try{
    var T=HX.transport.ensure(G);
    var k0=T.logi.prov, pickK=Object.keys(k0)[0];
    var row=G.juris.prov.list.filter(function(r){return !r.isNation;}).filter(function(r){ return (MAP_REGIONS||[]).some(function(p){return p.k===pickK&&p.n===r.name;}); })[0];
    row.gdp=row.gdp*1.6;
    G.year=(G.year||1)+1;
    var tr=HX.transport.yearTick(G);
    var cg=HX.transport.congestionOf(G,pickK);
    var congNow=T.logi.prov[pickK].cong;
    HX.macro.yearTick(G);
    var pv=HX.macro.provView(G,row.name);
    return {applied:tr.applied, congNow:congNow, cgIdx:cg.index, logiCost:pv.logiCost, lgCost:T.logi.prov[pickK].cost, self:HX.transport.selfTest(G)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 交通年结每年重算：T.logi 里记的拥堵指数与当前需求下 congestionOf 一致，且宏观账本 logiCost 用上这份成本",
    !C.err && C.congNow === C.cgIdx && Math.abs(C.logiCost - C.lgCost) < 1e-9 && C.self.length === 0, C);

  /* D. 地图屏（交通网络块）实渲染拥堵指数与档位 */
  const D = await page.eval(`(function(){try{
    G.screen='map'; render();
    var t=document.body.innerText;
    return {inDom:t.indexOf('道路拥堵指数')>=0, explain:t.indexOf('拥堵按本省通行需求与路网承载算')>=0,
      transportBlock:t.indexOf('交通网络')>=0, costRow:t.indexOf('全省物流成本均值')>=0, kpRows:document.querySelectorAll('.kp-row').length};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 地图屏「交通网络」块实渲染：全省物流成本均值、道路拥堵指数与口径说明都在页面里",
    !D.err && D.inDom && D.explain && D.transportBlock && D.costRow && D.kpRows > 0, D);

  /* E. 存档往返：G.transport.logi 与拥堵指数保留 */
  const E = await page.eval(`(function(){try{
    var T=HX.transport.ensure(G), k=Object.keys(T.logi.prov)[0];
    var snap=JSON.stringify(T.logi.prov);
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var T2=HX.transport.ensure(G), row=T2.logi.prov[k], cg=HX.transport.congestionOf(G,k);
    return {same:JSON.stringify(T2.logi.prov)===snap, rowOk:!!(row&&typeof row.cong==="number"), cgOk:!!(cg&&cg.index>=0.8&&cg.index<=1.75)};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 存档往返后省级物流与拥堵数据完整保留，重算函数仍可用",
    !E.err && E.same && E.rowOk && E.cgOk, E);

  /* F. 版本与公告 */
  const F = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.18";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("F1 版本 0.93.18，公告「堵车」写明拥堵指数、物流成本传导与交通屏一栏",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.18" && F.name === "堵车"
    && /拥堵指数/.test(F.txt) && /物流成本/.test(F.txt) && /0\.72/.test(F.txt) && /道路拥堵指数/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-cong " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
