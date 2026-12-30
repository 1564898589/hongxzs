// 0.93.19 城市人口动态（31.4-4）：动态占比重分、净迁移规则独立复算、省内总量守恒、
// liveCitiesOf 接入且幂等、本省榜单回写、年报一行、地图屏「城市人口流向」表、存档往返、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.juris && window.HX && HX.cityPop && HX.cityPop.yearTick");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 跑一年：各市占比按规则独立复算一致、占比合计 1、省人口总量守恒、有进有出 */
  const A = await page.eval(`(function(){try{
    function cl(v,a,b){return v<a?a:v>b?b:v;}
    function r4(v){return Math.round(v*10000)/10000;}
    var preSh={};
    MAP_REGIONS.forEach(function(p){
      var k=p.k, sh={}, t=0, arr;
      if(k===WORLD.home){
        arr=(G.juris.city.list||[]).map(function(r){return {n:r.name,pop:r.pop};});
        arr.forEach(function(e){t+=e.pop;}); arr.forEach(function(e){sh[e.n]=e.pop/t;});
      }else{
        var b=scaleTo(citiesOfProvince(k),regionGdp(k),regionPop(k));
        arr=b.map(function(e){return {n:e.n,pop:e.pop};});
        HX.cityPop.applyList(k,arr);
        arr.forEach(function(e){t+=e.pop;}); arr.forEach(function(e){sh[e.n]=e.pop/t;});
      }
      preSh[k]=sh;
    });
    G.year=(G.year||1)+1;
    var sum=HX.cityPop.yearTick(G), P=HX.cityPop.ensure(G);
    var bad=[], provN=0, posN=0, negN=0;
    MAP_REGIONS.forEach(function(p){
      var k=p.k, rg=P.prov[k]; if(!rg||!rg.sh){bad.push(k+" no sh");return;}
      provN++;
      var sSum=0; Object.keys(rg.sh).forEach(function(n){sSum+=rg.sh[n];});
      if(Math.abs(sSum-1)>1e-6) bad.push(k+" sh sum "+sSum);
      var T=regionPop(k), Tg=regionGdp(k), pcProv=Tg/Math.max(1,T), base=scaleTo(citiesOfProvince(k),Tg,T);
      var w={}, wsum=0, s0map=preSh[k];
      base.forEach(function(c){
        var s0=cl(s0map[c.n]||0,0,1), pc=c.gdp/Math.max(1,T*s0), rel=cl(pcProv>0?pc/pcProv-1:0,-0.6,1.6);
        var m=cl(0.018*rel-0.35*Math.max(0,s0-0.30),-0.018,0.028);
        var nat=cl(0.0035-0.006*Math.max(0,s0-0.15),0.001,0.004);
        w[c.n]=s0*(1+m+nat); wsum+=w[c.n];
      });
      var chgSum=0, popSum=0;
      base.forEach(function(c){
        var exp=w[c.n]/Math.max(1e-9,wsum), got=rg.sh[c.n]||0;
        if(Math.abs(exp-got)>0.002) bad.push(p.n+c.n+" sh "+got.toFixed(5)+"≠"+exp.toFixed(5));
        popSum+=rg.pop[c.n]; chgSum+=rg.chg[c.n];
        if(rg.flow[c.n]>0.01)posN++; if(rg.flow[c.n]<-0.01)negN++;
      });
      if(Math.abs(popSum-T)>0.6) bad.push(k+" pop sum "+popSum.toFixed(2)+"≠"+T.toFixed(2));
      if(Math.abs(chgSum)>1.0) bad.push(k+" chg sum "+chgSum.toFixed(2));
    });
    return {provN:provN, n:Object.keys(P.prov).length, bad:bad.slice(0,8), posN:posN, negN:negN,
      inflow:sum&&sum.inflow, outflow:sum&&sum.outflow, y:P.y, year:G.year};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 城市人口动态规则独立复算一致：人均产出拉力+规模挤出+自然增长折净迁移，各市占比按权重归一",
    !A.err && A.provN >= 32 && A.n >= 32 && A.bad.length === 0, A);
  ok("A2 省内存量守恒：各省各市人口加总等于省人口、较上年增减合计≈0；全国同时有净迁入与净迁出城市",
    !A.err && A.posN >= 5 && A.negN >= 5 && A.inflow && A.inflow.v > 0 && A.outflow && A.outflow.v < 0 && A.y === A.year, A);

  /* B. liveCitiesOf 接入动态占比且幂等；本省 G.juris.city.list 人口同步写回 */
  const B = await page.eval(`(function(){try{
    var P=HX.cityPop.ensure(G), nonHome=MAP_REGIONS.filter(function(p){return p.k!==WORLD.home;})[0], k=nonHome.k;
    var l1=liveCitiesOf(k).map(function(e){return {n:e.n,pop:e.pop};});
    var l2=liveCitiesOf(k).map(function(e){return {n:e.n,pop:e.pop};});
    var t1=0; l1.forEach(function(e){t1+=e.pop;});
    var diffMax=0; l1.forEach(function(e){ var sh=(P.prov[k].sh||{})[e.n]||0; diffMax=Math.max(diffMax,Math.abs(e.pop-regionPop(k)*sh)); });
    var same=l1.every(function(e,i){return e.pop===l2[i].pop;});
    var badH=0, tH=0; G.juris.city.list.forEach(function(r){ tH+=r.pop; var p0=(P.prov[WORLD.home]&&P.prov[WORLD.home].pop||{})[r.name]; if(p0!==undefined&&Math.abs(r.pop-p0)>0.011)badH++; });
    return {k:k, popSum:Math.round(t1*100)/100, provPop:regionPop(k), same:same, diffMax:diffMax, homeBad:badH, homeSum:Math.round(tH*10)/10, homePop:regionPop(WORLD.home)};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 liveCitiesOf 对非本省各市返回动态人口（接近 T×占比、总量贴合省人口），连续调用不漂移",
    !B.err && B.same && B.diffMax < 0.08 && Math.abs(B.popSum - B.provPop) < 0.6, B);
  ok("B2 本省 G.juris.city.list 常住人口按动态占比写回",
    !B.err && B.homeBad === 0, B);

  /* C. 年报一行与地图屏「城市人口流向」表实渲染 */
  const C = await page.eval(`(function(){try{
    G.year=(G.year||1)+1;
    var rep=[]; economyYearTick(rep);
    var hasRep=rep.some(function(s){return String(s).indexOf("城市人口：人随业走")>=0;});
    var k=MAP_REGIONS.filter(function(p){return (citiesOfProvince(p.k)||[]).length>5;})[3].k;
    G.screen='map'; render(); mapPick(k); render();
    var t=document.body.innerText, trs=document.querySelectorAll('.cp-tb tbody tr').length;
    return {hasRep:hasRep, repLen:rep.length, hasTitle:t.indexOf('城市人口流向')>=0,
      hasHead:t.indexOf('今年净迁移')>=0&&t.indexOf('常住人口（万人）')>=0, hasHelp:t.indexOf('全省常住人口总量不变')>=0,
      rows:trs, wantRows:liveCitiesOf(k).length, screen:G.screen, d:(typeof mapSelGet==="function"?mapSelGet().d:-1)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,200)};}})()`);
  ok("C1 经济年结产年报一行「城市人口：人随业走…」（报净迁入居首与净迁出最多城市）",
    !C.err && C.hasRep, C);
  ok("C2 地图屏地市层实渲染「城市人口流向」表：列出全省各市、行数与名录一致",
    !C.err && C.hasTitle && C.hasHead && C.hasHelp && C.rows === C.wantRows && C.d === 1, C);

  /* D. 存档往返 + SAVE_DEFAULTS/SHAPE 覆盖 */
  const D = await page.eval(`(function(){try{
    var before=JSON.stringify(HX.cityPop.ensure(G).prov);
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var P2=HX.cityPop.ensure(G);
    return {same:JSON.stringify(P2.prov)===before, n:Object.keys(P2.prov).length,
      defOk:!!(SAVE_DEFAULTS&&SAVE_DEFAULTS.cityPopDyn), miss:(typeof SHAPE_MISS!=='undefined'?SHAPE_MISS.indexOf('cityPopDyn'):0)};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 存档往返后各市占比与迁移账完整保留，且登记进 SAVE_DEFAULTS（不触发 SHAPE_MISS）",
    !D.err && D.same && D.n >= 32 && D.defOk && D.miss < 0, D);

  /* E. 版本与公告 */
  const E = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.19";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("E1 版本 0.93.19，公告「聚散」写明城市人口动态分配、年报与地图屏一栏",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.ver) && E.v === "0.93.19" && E.name === "聚散"
    && /人随业走/.test(E.txt) && /净迁移/.test(E.txt) && /城市人口流向/.test(E.txt), { ver: E.ver, v: E.v, name: E.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-citypop " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
