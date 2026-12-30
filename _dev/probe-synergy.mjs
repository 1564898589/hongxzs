// 0.93.12 基建×科技共推（31.6-7）：协同系数、通车红利放大、线路喂科技、年报一行、交通屏一行、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.intl && HX.transport");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();HX.intl.ensure(G);HX.transport.ensure(G);return true;})()");

  /* A. 协同系数：科技 50→1.00 / 80→1.15 / 20→0.85 / 100→1.25 / 0→0.75；线路每条 +0.02、封顶 +0.25 */
  const A = await page.eval(`(function(){try{
    var I=HX.intl.ensure(G), T=HX.transport.ensure(G);
    var bak={tech:I.own.tech, lines:JSON.stringify(T.lines)};
    T.lines=[];
    function at(t){ I.own.tech=t; return HX.transport.synergy(G); }
    var s50=at(50), s80=at(80), s20=at(20), s100=at(100), s0=at(0);
    I.own.tech=50;
    T.lines=[{id:"p1",status:"built"},{id:"p2",status:"built"},{id:"p3",status:"built"},{id:"p4",status:"building"}];
    var s3=HX.transport.synergy(G);
    var many=[]; for(var i=0;i<20;i++)many.push({id:"m"+i,status:"built"});
    T.lines=many; var s20l=HX.transport.synergy(G);
    I.own.tech=bak.tech; T.lines=JSON.parse(bak.lines);
    return {s50:s50,s80:s80,s20:s20,s100:s100,s0:s0,s3:s3,s20l:s20l};
  }catch(e){return {err:String(e)};}})()`);
  const near = (a, b) => Math.abs(a - b) < 0.0011;
  ok("A1 协同系数=0.75+科技×0.005：50→1、80→1.15、20→0.85、100→1.25、0→0.75，通车红利 0.5%×系数（0.5/0.575/0.425）",
    !A.err && near(A.s50.coef, 1) && near(A.s50.upliftPct, 0.5) && near(A.s80.coef, 1.15) && near(A.s80.upliftPct, 0.575)
    && near(A.s20.coef, 0.85) && near(A.s20.upliftPct, 0.425) && near(A.s100.coef, 1.25) && near(A.s0.coef, 0.75), A);
  ok("A2 成网线路给科技指数的加成：3 条在运→+0.06（在建不算），20 条封顶 +0.25",
    !A.err && A.s3.lines === 3 && near(A.s3.techBonus, 0.06) && A.s20l.lines === 20 && near(A.s20l.techBonus, 0.25), { s3: A.s3, s20: A.s20l });

  /* B. 通车年结：科技 80 时两端省份各按 1.00575 涨 GDP（高于旧口径 1.005），uplift 记下系数与单省幅度 */
  const B = await page.eval(`(function(){try{
    var I=HX.intl.ensure(G), T=HX.transport.ensure(G);
    var provs=G.juris.prov.list.filter(function(e){return !e.isNation;});
    var ka=regionKeyByName(provs[0].name), kb=regionKeyByName(provs[1].name);
    var ra=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionByKey(ka).n;})[0];
    var rb=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionByKey(kb).n;})[0];
    var bak={tech:I.own.tech, trans:JSON.stringify(G.transport), year:G.year, ga:ra.gdp, gb:rb.gdp};
    I.own.tech=80;
    T.lines=[{id:"lnprobe",pid:"pjprobe",kind:"hsr",a:ka,b:kb,from:regionByKey(ka).cap,to:regionByKey(kb).cap,km:200,name:"探针线",stations:[],year:G.year,status:"built",effectN:0}];
    T.lastYear=0; T.uplift={}; G.year=bak.year+1;
    var ga0=ra.gdp, gb0=rb.gdp;
    var ret=HX.transport.yearTick(G);
    var expA=Math.round(ga0*1.00575*10)/10, expB=Math.round(gb0*1.00575*10)/10;
    var flatA=Math.round(ga0*1.005*10)/10;
    var out={ret:ret, ga:ra.gdp, expA:expA, gb:rb.gdp, expB:expB, flatA:flatA, up:T.uplift[G.year]||{}, effectN:T.lines[0].effectN};
    G.year=bak.year; I.own.tech=bak.tech; G.transport=JSON.parse(bak.trans); ra.gdp=bak.ga; rb.gdp=bak.gb;
    try{HX.transport.recomputeLogi(G);}catch(e2){}
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 科技 80：通车两端省份 GDP 按 1.00575 涨（=0.5%×1.15），uplift 记 per=0.575/coef=1.15，effectN 记 1",
    !B.err && B.ret && B.ret.applied === 2 && near(B.ret.coef, 1.15) && near(B.ret.per, 0.575)
    && near(B.ga, B.expA) && near(B.gb, B.expB) && B.ga > B.flatA
    && near(B.up.per, 0.575) && near(B.up.coef, 1.15) && B.effectN === 1, B);

  /* C. 列国年结里科技指数吃线路加成：0 条→+0.50，5 条→+0.60，20 条→+0.75（封顶 0.25） */
  const C = await page.eval(`(function(){try{
    var I=HX.intl.ensure(G), T=HX.transport.ensure(G);
    var bak={own:JSON.stringify(I.own), trans:JSON.stringify(G.transport), techs:{}};
    HX.intl.COUNTRIES.forEach(function(co){ var c=I.c[co.id]; if(c&&c.treaties){bak.techs[co.id]=c.treaties.tech; c.treaties.tech=false;} });
    function run(linesN, tech0){
      I.own.tech=tech0;
      var ls=[]; for(var i=0;i<linesN;i++)ls.push({id:"t"+i,status:"built"});
      T.lines=ls;
      HX.intlSim.updateStanding(G,I,G.year);
      return I.own.tech;
    }
    var t0=run(0,50), t5=run(5,50), t20=run(20,50);
    I.own=JSON.parse(bak.own); G.transport=JSON.parse(bak.trans);
    Object.keys(bak.techs).forEach(function(id){ var c=I.c[id]; if(c&&c.treaties)c.treaties.tech=bak.techs[id]; });
    try{HX.transport.recomputeLogi(G);}catch(e2){}
    return {t0:t0,t5:t5,t20:t20};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 科技指数年增：无线路 50→50.5，5 条线路→50.6（+0.10），20 条→50.75（封顶 +0.25）",
    !C.err && near(C.t0, 50.5) && near(C.t5, 50.6) && near(C.t20, 50.75), C);

  /* D. 年结集成：economyYearTick 走完，年报多一行「基建与科技」 */
  const D = await page.eval(`(function(){try{
    var I=HX.intl.ensure(G), T=HX.transport.ensure(G);
    var provs=G.juris.prov.list.filter(function(e){return !e.isNation;});
    var ka=regionKeyByName(provs[0].name), kb=regionKeyByName(provs[1].name);
    var ra=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionByKey(ka).n;})[0];
    var rb=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionByKey(kb).n;})[0];
    var bak={tech:I.own.tech, trans:JSON.stringify(G.transport), year:G.year, ga:ra.gdp, gb:rb.gdp};
    I.own.tech=80;
    T.lines=[{id:"lnprobe2",pid:"pjprobe2",kind:"hsr",a:ka,b:kb,from:regionByKey(ka).cap,to:regionByKey(kb).cap,km:200,name:"探针线",stations:[],year:G.year,status:"built",effectN:0}];
    T.lastYear=0; T.uplift={}; G.year=bak.year+1;
    var rep=[]; economyYearTick(rep);
    var line=rep.filter(function(l){return /基建与科技/.test(String(l));})[0]||"";
    var out={line:line, per:(T.uplift[G.year]||{}).per};
    G.year=bak.year; I.own.tech=bak.tech; G.transport=JSON.parse(bak.trans); ra.gdp=bak.ga; rb.gdp=bak.gb;
    try{HX.transport.recomputeLogi(G);}catch(e2){}
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 年报多一行「基建与科技」：写明线路数、科技指数、协同系数 1.15、单省红利 0.575% 与科技加成",
    !D.err && /基建与科技/.test(D.line) && /协同系数 1\.15/.test(D.line) && /0\.575%/.test(D.line) && /科技指数/.test(D.line) && near(D.per, 0.575), D);

  /* E. 交通网络屏：多一行「基建×科技协同」，数字与 synergy 同口径 */
  const E = await page.eval(`(function(){try{
    var I=HX.intl.ensure(G), T=HX.transport.ensure(G);
    var bak={tech:I.own.tech, lines:JSON.stringify(T.lines)};
    I.own.tech=80; T.lines=[{id:"e1",status:"built"},{id:"e2",status:"built"}];
    var k=(G.juris.prov.list.filter(function(e){return !e.isNation;})[0]||{});
    var kk=regionKeyByName(k.name);
    var html=HX.transport.screenHtml({k:kk});
    I.own.tech=bak.tech; T.lines=JSON.parse(bak.lines);
    return {has:html.indexOf("基建×科技协同")>=0, coef:html.indexOf("协同系数 <b>1.15</b>")>=0, up:html.indexOf("+0.575%")>=0, bonus:html.indexOf("+0.04</b>")>=0};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 交通网络屏有「基建×科技协同」行：协同系数 1.15、+0.575%、2 条线路 +0.04",
    !E.err && E.has && E.coef && E.up && E.bonus, E);

  /* F. 版本与公告 */
  const F = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.12";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("F1 版本 0.93.12，公告「共推」写明协同系数与线路喂科技",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.12" && F.name === "共推" && /协同/.test(F.txt) && /科技指数/.test(F.txt) && /0\.02/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-synergy " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
