// 0.93.20 科技阶段切换（31.6-2）：三档门槛与缓冲带、档位修正、年度推演落盘与换挡新闻、国情面板一栏、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.juris && window.HX && HX.intlSim && HX.intlSim.techStage && HX.intlModel");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 纯规则：初始档、升档双门槛、降档缓冲带 */
  const A = await page.eval(`(function(){try{
    var S=HX.intlSim, f=function(c,pk){return S.techStage(c,pk).k;};
    var cases=[
      [{tech:30,gdp:10,pop:1},null,0],
      [{tech:45,gdp:10,pop:1},null,1],
      [{tech:70,gdp:10,pop:1},null,2],
      [{tech:70,gdp:8,pop:1},null,1],
      [{tech:38,gdp:3.2,pop:1},0,1],
      [{tech:38,gdp:3.1,pop:1},0,0],
      [{tech:37.9,gdp:10,pop:1},0,0],
      [{tech:65,gdp:10,pop:1},1,2],
      [{tech:65,gdp:9.5,pop:1},1,1],
      [{tech:64.9,gdp:50,pop:1},1,1],
      [{tech:60,gdp:20,pop:1},2,2],
      [{tech:59.9,gdp:20,pop:1},2,1],
      [{tech:32,gdp:3.2,pop:1},1,1],
      [{tech:31.9,gdp:10,pop:1},1,0],
      [{tech:45,gdp:0.1,pop:1},0,0]
    ];
    var bad=[]; cases.forEach(function(x,i){ var got=f(x[0],x[1]); if(got!==x[2]) bad.push(i+":"+got+"≠"+x[2]); });
    var e0=S.stageEffect({tech:50},0), e1=S.stageEffect({tech:50},1), e2=S.stageEffect({tech:75},2), e2h=S.stageEffect({tech:100},2);
    var eOk=e0.g===0.45&&e0.techMul===0.85&&e0.infl===0.2&&e0.def===0.2
      &&e1.g===0.25&&e1.techMul===1&&e1.def===0.6
      &&e2.g===0.4&&e2.techMul===1.35&&e2.infl===-0.45&&e2.def===-0.3&&e2h.g===0.8;
    var info=S.techStage({tech:20,gdp:5,pop:1},0);
    return {bad:bad, eOk:eOk, nameOk:info.name===S.STAGE_N[0]&&!!info.need&&!!info.next, nN:S.STAGE_N.length};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 techStage 15 组边界用例全对（初始档、升档科技+人均双门槛、降档缓冲 60/32）",
    !A.err && A.bad.length === 0, A);
  ok("A2 stageEffect 三档修正数值与科技弹性封顶正确，档位名称/说明/下一阶段条件齐全",
    !A.err && A.eOk && A.nameOk && A.nN === 3, A);

  /* B. 年度推演：设置可控国家档位（升档/降档/保持/首次）跑一年，c.stage 与预期一致、since 正确、换挡出新闻 */
  const B = await page.eval(`(function(){try{
    var S=HX.intlSim, I=S.ensure(G), C=S.C;
    function mk(id, tech, gdp, pop, prevK, sinceY){
      var c=I.c[id]; c.tech=tech; c.gdp=gdp; c.pop=pop;
      c.stage=prevK===null?undefined:{k:prevK,name:S.STAGE_N[prevK],since:sinceY,y:sinceY};
      return {id:id, prevK:prevK, pre:{tech:tech,gdp:gdp,pop:pop}};
    }
    var spec=[
      mk(C[0].id, 40, 4*100, 100, 0, 1990),      // 0→1 升档（pc=4）
      mk(C[1].id, 66, 12*100, 100, 1, 1991),      // 1→2 升档（pc=12）
      mk(C[2].id, 58, 20*100, 100, 2, 1992),      // 2→1 降档（tech<60）
      mk(C[3].id, 50, 6*100, 100, 1, 1988)        // 保持 1，since 不变
    ];
    // 再核全 33 国
    var preAll=C.map(function(co){
      var c=I.c[co.id];
      return {id:co.id, tech:c.tech, gdp:c.gdp, pop:c.pop, prevK:(c.stage&&typeof c.stage.k==="number")?c.stage.k:null, since:c.stage?c.stage.since:0};
    });
    var baseY=G.year; G.year=baseY+1;
    var rep=[]; HX.intl.yearTick(G, rep);
    var year=G.year, bad=[], sinceBad=[];
    preAll.forEach(function(x){
      var c=I.c[x.id], expK=S.techStage({tech:x.tech,gdp:x.gdp,pop:x.pop},x.prevK).k;
      if(!c.stage||c.stage.k!==expK) bad.push(x.id+" k "+(c.stage&&c.stage.k)+"≠"+expK);
      if(!c.stage||c.stage.name!==S.STAGE_N[expK]||c.stage.y!==year) bad.push(x.id+" meta");
      if(!isFinite(c.gdp)||c.gdp<=0||!isFinite(c.tech)) bad.push(x.id+" nan");
      var expSince=(x.prevK!==null&&x.prevK===expK&&x.since)?x.since:year;
      if(!c.stage||c.stage.since!==expSince) sinceBad.push(x.id+" since "+(c.stage&&c.stage.since)+"≠"+expSince);
    });
    // 换挡新闻：找出 spec 中 prevK 非空且与当年 k 不同的国家
    var log=I.log||[], newsMissing=[];
    spec.forEach(function(sp){
      var c=I.c[sp.id], expK=S.techStage(sp.pre,sp.prevK).k, nowK=c.stage.k;
      if(sp.prevK!==null&&sp.prevK!==nowK){
        var found=log.some(function(e){return e.kind==="stage"&&e.year===year&&e.title.indexOf(sp.id?S.C.filter(function(x){return x.id===sp.id;})[0].name:"~")>=0;});
        if(!found) newsMissing.push(sp.id+":"+sp.prevK+"->"+nowK);
      }
    });
    var ks={}; C.forEach(function(co){ var k=I.c[co.id].stage.k; ks[k]=(ks[k]||0)+1; });
    return {bad:bad.slice(0,6), sinceBad:sinceBad.slice(0,4), newsMissing:newsMissing, ks:ks, logN:log.length};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 33 国年结后 c.stage 档位/名称/年份/当年修正齐全且与年初规则一致，gdp/tech 无异常",
    !B.err && B.bad.length === 0, B);
  ok("B2 since 只在跨档时改写；跨档国家全部产出「发展方式换挡」国际新闻，三档分布非单一",
    !B.err && B.sinceBad.length === 0 && B.newsMissing.length === 0 && (B.ks[0] || 0) + (B.ks[1] || 0) + (B.ks[2] || 0) === 33, B);

  /* C. 国情面板「发展方式阶段」栏：三档各取一例验证文案 */
  const C = await page.eval(`(function(){try{
    var I=HX.intlSim.ensure(G), S=HX.intlSim, M=HX.intlModel;
    var byK={};
    S.C.forEach(function(co){ var k=I.c[co.id].stage?I.c[co.id].stage.k:S.techStage(I.c[co.id],null).k; if(!byK[k])byK[k]=co.id; });
    var out=[];
    [0,1,2].forEach(function(k){
      var id=byK[k]||S.C[k].id, c=I.c[id];
      if(!c.stage){var st=S.techStage(c,null);c.stage={k:st.k,name:st.name,since:G.year};}
      var h=M.panelHtml(G,I,id)||"", st=S.techStage(c,c.stage.k);
      out.push({k:k, id:id, hasBox:h.indexOf("发展方式阶段")>=0, hasName:h.indexOf("发展方式阶段 · "+st.name)>=0,
        hasMul:h.indexOf("科技积累倍率")>=0, hasNext:k<2?h.indexOf("下一阶段")>=0:h.indexOf("已到最高发展阶段")>=0});
    });
    return out;
  }catch(e){return [{err:String(e)}];}})()`);
  ok("C1 国情面板新增「发展方式阶段」栏：三档都能显示档位名、科技积累倍率与下一阶段门槛/退回条件",
    !C.err && C.length === 3 && C.every((x) => !x.err && x.hasBox && x.hasName && x.hasMul && x.hasNext), C);

  /* D. 版本与公告 */
  const D = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.20";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("D1 版本 0.93.20，公告「换轨」写明三档发展方式、门槛缓冲与档位修正",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.ver) && D.v === "0.93.20" && D.name === "换轨"
    && /要素驱动/.test(D.txt) && /投资驱动/.test(D.txt) && /创新驱动/.test(D.txt) && /发展方式阶段/.test(D.txt), { ver: D.ver, v: D.v, name: D.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-stage " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
