// 0.93.11 辖区账回写省账本（31.8-7）：层级权重、七项指标折算、债务写回、幂等、年结集成与年报一行、卡片提示、版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 县区级直接折算：权重 0.08，七项指标按 50→50+(辖区-50)×0.08，债务按 (debt-30)×W×GDP×0.001 写回 */
  const A = await page.eval(`(function(){try{
    var W=LOCAL_BACK_W, tier=(ROLES[4]||{}).tier, rankBak=G.rank;
    G.rank=4;
    var prov=(G.place2&&G.place2.prov)||WORLD.province;
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===prov;})[0];
    if(!row) return {err:"no row"};
    var bak={local:JSON.stringify(G.local), dims:JSON.stringify(row.dims||{}), debt:row.ledger&&row.ledger.debt, gdp:row.gdp, back:row.ledger&&row.ledger.localBack, yHist:JSON.stringify(row.yHist||[])};
    G.local.economy=80; G.local.finance=20; G.local.livelihood=80; G.local.environment=80; G.local.safety=20; G.local.petition=10; G.local.sentiment=80; G.local.debt=60;
    row.dims={economy:50,finance:50,livelihood:50,environment:50,safety:50,petition:50,sentiment:50};
    row.gdp=1000; row.ledger=row.ledger||{}; row.ledger.debt=100000; delete row.ledger.localBack;
    var r=localBookWriteback(G);
    var out={tier:tier, W:W, ret:!!r, y:r&&r.y, rtier:r&&r.tier, rw:r&&r.w, rprov:r&&r.prov, prov:prov,
      dims:JSON.parse(JSON.stringify(row.dims)), debt:row.ledger.debt, debtAdj:r&&r.debtAdj, changes:(r&&r.changes||[]).length,
      backSame:row.ledger.localBack===r, curYear:G.year};
    G.local=JSON.parse(bak.local); row.dims=JSON.parse(bak.dims); row.ledger.debt=bak.debt; row.gdp=bak.gdp; row.yHist=JSON.parse(bak.yHist);
    if(bak.back===undefined) delete row.ledger.localBack; else row.ledger.localBack=bak.back;
    G.rank=rankBak;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  const near = (a, b) => Math.abs(a - b) < 0.02;
  ok("A1 权重表：乡镇 4% / 县区 8% / 地市 16% / 省 100%，县区开局按 0.08 回写，记到 ledger.localBack",
    !A.err && A.W && A.W.town === 0.04 && A.W.county === 0.08 && A.W.city === 0.16 && A.W.prov === 1
    && A.tier === "county" && A.ret && A.rtier === "county" && A.rw === 0.08 && A.rprov === A.prov && A.y === A.curYear && A.backSame, A);
  ok("A2 七项省榜指标按 8% 向辖区账靠拢：经济 52.4 / 财政 47.6 / 民生 52.4 / 生态 52.4 / 平安 47.6 / 信访 46.8 / 口碑 52.4",
    !A.err && A.changes === 7 && near(A.dims.economy, 52.4) && near(A.dims.finance, 47.6) && near(A.dims.livelihood, 52.4)
    && near(A.dims.environment, 52.4) && near(A.dims.safety, 47.6) && near(A.dims.petition, 46.8) && near(A.dims.sentiment, 52.4), A.dims);
  ok("A3 债务压力写回省账本：(60-30)×0.08×1000 亿×10000×0.001 = +24000 万，100000→124000",
    !A.err && A.debtAdj === 24000 && A.debt === 124000, { adj: A.debtAdj, debt: A.debt });

  /* B. 幂等：同一年再调一次，指标与债务都不再动 */
  const B = await page.eval(`(function(){try{
    var prov=(G.place2&&G.place2.prov)||WORLD.province;
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===prov;})[0];
    var rankBak=G.rank; G.rank=4;
    var bak={local:JSON.stringify(G.local), dims:JSON.stringify(row.dims||{}), debt:row.ledger&&row.ledger.debt, gdp:row.gdp, back:row.ledger&&row.ledger.localBack};
    G.local.economy=80; G.local.debt=60;
    row.dims={economy:50,finance:50,livelihood:50,environment:50,safety:50,petition:50,sentiment:50};
    row.gdp=1000; row.ledger.debt=100000; delete row.ledger.localBack;
    localBookWriteback(G);
    var d1=row.dims.economy, b1=row.ledger.debt;
    localBookWriteback(G);
    var out={d1:d1,d2:row.dims.economy,b1:b1,b2:row.ledger.debt};
    G.local=JSON.parse(bak.local); row.dims=JSON.parse(bak.dims); row.ledger.debt=bak.debt; row.gdp=bak.gdp;
    if(bak.back===undefined) delete row.ledger.localBack; else row.ledger.localBack=bak.back;
    G.rank=rankBak;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 同一年只折算一次：第二次调用后经济 52.4、债务 124000 都不再变",
    !B.err && near(B.d1, 52.4) && near(B.d2, 52.4) && B.b1 === 124000 && B.b2 === 124000, B);

  /* C. 层级权重：地市 16% / 乡镇 4% / 省 100%（等于辖区账）/ 中央岗不回写 */
  const C = await page.eval(`(function(){try{
    var prov=(G.place2&&G.place2.prov)||WORLD.province;
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===prov;})[0];
    var bak={local:JSON.stringify(G.local), dims:JSON.stringify(row.dims||{}), debt:row.ledger&&row.ledger.debt, gdp:row.gdp, back:row.ledger&&row.ledger.localBack, rank:G.rank};
    function run(rank){
      G.rank=rank;
      G.local.economy=80; G.local.debt=30;
      row.dims={economy:50,finance:50,livelihood:50,environment:50,safety:50,petition:50,sentiment:50};
      row.gdp=1000; row.ledger.debt=100000; delete row.ledger.localBack;
      var r=localBookWriteback(G);
      return {eco:row.dims.economy, debt:row.ledger.debt, ret:!!r};
    }
    var city=run(5), town=run(0), provR=run(7), nation=run(9);
    var out={city:city, town:town, prov:provR, nation:nation};
    G.rank=bak.rank; G.local=JSON.parse(bak.local); row.dims=JSON.parse(bak.dims); row.ledger.debt=bak.debt; row.gdp=bak.gdp;
    if(bak.back===undefined) delete row.ledger.localBack; else row.ledger.localBack=bak.back;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 地市 16%→54.8、乡镇 4%→51.2；省一级 100%→直接等于辖区账 80；中央岗返回 null 不改省行",
    !C.err && near(C.city.eco, 54.8) && near(C.town.eco, 51.2) && near(C.prov.eco, 80) && !C.nation.ret && near(C.nation.eco, 50), C);

  /* D. 年结集成：economyYearTick 里回写先于省账快照，年报多一行；生态 50→52.4 原样进快照，债务与账本一致 */
  const D = await page.eval(`(function(){try{
    var prov=(G.place2&&G.place2.prov)||WORLD.province;
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===prov;})[0];
    var baseY=G.year, rankBak=G.rank; G.rank=4;
    var bak={local:JSON.stringify(G.local), dims:JSON.stringify(row.dims||{}), debt:row.ledger&&row.ledger.debt, gdp:row.gdp, back:row.ledger&&row.ledger.localBack, yHist:JSON.stringify(row.yHist||[])};
    row.dims={economy:50,finance:50,livelihood:50,environment:50,safety:50,petition:50,sentiment:50};
    G.local.finance=80; G.local.environment=80; G.local.debt=60;
    row.gdp=1000; row.ledger.debt=100000; delete row.ledger.localBack;
    G.year=baseY+1;
    var rep=[]; economyYearTick(rep);
    var h=row.yHist[row.yHist.length-1]||{};
    var line=rep.filter(function(l){return /辖区账回写/.test(String(l));})[0]||"";
    var back=row.ledger.localBack||{};
    var out={line:line, backY:back.y, backTier:back.tier, backDebtAdj:back.debtAdj, snapY:h.y,
      envAfter:row.dims.environment, snapEnv:h.dims&&h.dims.environment,
      finAfter:row.dims.finance, snapFin:h.dims&&h.dims.finance,
      debt:row.ledger.debt, snapDebt:h.debt, prov:prov};
    G.year=baseY; G.local=JSON.parse(bak.local); row.dims=JSON.parse(bak.dims); row.ledger.debt=bak.debt; row.gdp=bak.gdp; row.yHist=JSON.parse(bak.yHist);
    if(bak.back===undefined) delete row.ledger.localBack; else row.ledger.localBack=bak.back;
    G.rank=rankBak;
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 年结走通：ledger.localBack 记到当年县区 0.08，省账快照（当年 yHist）里生态=52.4、财政与账本一致、债务=账本债务",
    !D.err && D.backY === D.snapY && D.backTier === "county" && D.snapY !== undefined
    && near(D.envAfter, 52.4) && near(D.snapEnv, 52.4) && near(D.snapFin, D.finAfter) && D.snapDebt === D.debt
    && D.finAfter > 50.5 && D.backDebtAdj !== 0, D);
  ok("D2 年报多一行「辖区账回写」：写全省名、折算 8%、动了哪些指标（含生态 50→52.4）与债务增减",
    !D.err && /辖区账回写/.test(D.line) && D.line.indexOf(D.prov) >= 0 && /8%/.test(D.line) && /生态/.test(D.line) && /债务/.test(D.line), D.line);

  /* E. 卡片提示：地方态势卡下写清折算比重；省一级换成「就是全省的账」 */
  const E = await page.eval(`(function(){try{
    var bak=G.rank;
    G.rank=4;
    var h4=localCardHtml();
    G.rank=7;
    var h7=localCardHtml();
    G.rank=bak;
    return {h4:h4,h7:h7};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 县区级「地方态势」卡写明每年按 8% 折进本省账本；省一级写明这本账就是全省的账",
    !E.err && /每年按 8% 折进本省账本/.test(E.h4) && /省一级，这本账就是全省的账/.test(E.h7), { h4: !E.err && /折进本省账本/.test(E.h4), h7: !E.err && /全省的账/.test(E.h7) });

  /* F. 版本与公告 */
  const F = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.11";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("F1 版本 0.93.11，公告「回账」写明层级折算与债务写回",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.11" && F.name === "回账" && /回写/.test(F.txt) && /省账本/.test(F.txt) && /4%/.test(F.txt) && /16%/.test(F.txt), { ver: F.ver, v: F.v, name: F.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-localback " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
