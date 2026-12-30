// 0.93.15 救灾物资与伤亡账（31.7-4）：储备上限/调拨/外购/到位率、伤亡按灾种与响应分档、受灾户打折、年度补库、界面与公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && window.HX && HX.live && HX.live.reliefCap && HX.hh");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 储备上限与默认半仓：GDP 5000 亿→上限 20 万件、默认 10；小省最少 4 万件 */
  const A = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[0], bak={gdp:r.gdp,stock:r.ledger&&r.ledger.reliefStock};
    r.gdp=5000; if(r.ledger)delete r.ledger.reliefStock;
    var cap=HX.live.reliefCap(r), st=HX.live.reliefStock(r), st2=HX.live.reliefStock(r);
    r.gdp=300; if(r.ledger)delete r.ledger.reliefStock;
    var cap2=HX.live.reliefCap(r), st3=HX.live.reliefStock(r);
    r.gdp=bak.gdp; if(r.ledger){ if(bak.stock===undefined)delete r.ledger.reliefStock; else r.ledger.reliefStock=bak.stock; }
    return {cap:cap, st:st, st2:st2, cap2:cap2, st3:st3, prov:rows.map(function(x){return x.name;})};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 储备上限：GDP 5000 亿→20 万件、默认半仓 10 万件且只算一次；GDP 300 亿按最少 4 万件、半仓 2 万件",
    !A.err && A.cap === 20 && A.st === 10 && A.st2 === 10 && A.cap2 === 4 && A.st3 === 2, A);

  /* B. 一级响应、储备充足：调拨 5 万件，库存 10→5，无外购，列支 40 亿；伤亡按洪涝×0.55：死亡 2 伤 10 */
  const B = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[0], prov=r.name;
    var bak={gdp:r.gdp, led:JSON.stringify(r.ledger||{}), dims:JSON.stringify(r.dims||{})};
    r.gdp=5000; r.ledger={}; r.ledger.reliefStock=10;
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0;
    function mkEv(id,moved,isFlood){ return {id:id,kind:"disaster",place:prov,ended:false,relief:null,disaster:{prov:prov,kind:isFlood?"流域性洪水":"区域性干旱",isFlood:isFlood,moved:moved},result:{head:"后续结果",text:"",facts:[{k:"地区",v:prov}]}}; }
    var ev=mkEv("dA",10,true); L.ev.push(ev);
    var q0=r.ledger.queueSpend||0, d0=r.ledger.disasterSpend||0;
    var res=HX.live.respond("dA","full");
    var out={key:res&&res.key, costWan:res&&res.costWan, costTxt:res&&res.costTxt, relief:res&&res.relief, cas:res&&res.casualties,
      stock:r.ledger.reliefStock, qDelta:(r.ledger.queueSpend||0)-q0, dDelta:(r.ledger.disasterSpend||0)-d0,
      dead:r.ledger.disasterDead, inj:r.ledger.disasterInjured, miss:r.ledger.disasterMissing,
      facts:(ev.result.facts||[]).map(function(f){return f.k+"="+f.v;})};
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 储备充足的一级响应：调拨 5 万件（到位 100%、无外购），储备 10→5，列支 40 亿全额记 queueSpend/disasterSpend",
    !B.err && B.key === "full" && B.costWan === 400000 && B.costTxt === "40 亿元"
    && B.relief && B.relief.need === 5 && B.relief.used === 5 && B.relief.short === 0 && B.relief.fill === 1
    && B.relief.stockBefore === 10 && B.relief.stockAfter === 5 && B.relief.buyCostWan === 0
    && B.stock === 5 && B.qDelta === 400000 && B.dDelta === 400000, B);
  ok("B2 伤亡账（洪涝×一级 0.55）：死亡 2 人、受伤 10 人、失联 0，累记进省账本；后续结果 facts 多出「伤亡」「救灾物资」",
    !B.err && B.cas && B.cas.dead === 2 && B.cas.injured === 10 && B.cas.missing === 0
    && B.dead === 2 && B.inj === 10 && B.miss === 0
    && B.facts.some(function(x){return x.indexOf("伤亡=死亡 2 人 · 受伤 10 人")===0;})
    && B.facts.some(function(x){return x.indexOf("救灾物资=动用 5 万件")===0;}), { cas: B.cas, facts: B.facts });

  /* C. 储备不足：库存 2、需 10 万件 → 外购 8 万件 960 万计入列支，到位 20%；受灾户损失多担 1.6%、满意度少 3 分 */
  const C = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[1], prov=r.name;
    r.gdp=5000; r.ledger={}; r.ledger.reliefStock=2;
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0;
    var ev={id:"dB",kind:"disaster",place:prov,ended:false,relief:null,disaster:{prov:prov,kind:"流域性洪水",isFlood:true,moved:20},result:{head:"后续结果",text:"",facts:[{k:"地区",v:prov}]}};
    L.ev.push(ev);
    var q0=r.ledger.queueSpend||0;
    var res=HX.live.respond("dB","full");
    var hh=res&&res.household;
    return {costWan:res&&res.costWan, relief:res&&res.relief, cas:res&&res.casualties, stock:r.ledger.reliefStock,
      qDelta:(r.ledger.queueSpend||0)-q0, buyWan:r.ledger.reliefBuyWan, used:r.ledger.reliefUsed,
      hh:hh, dead:r.ledger.disasterDead};
  }catch(e){return {err:String(e)};}})()`);
  const incRatio = C.hh ? (C.hh.incomeAfter / C.hh.incomeBefore) : 0;
  ok("C1 储备不足的一级响应：库存 2 全调出、外购 8 万件 960 万，列支 400000+960=400960 万，到位 20%、储备归零",
    !C.err && C.costWan === 400960 && C.qDelta === 400960 && C.relief && C.relief.need === 10 && C.relief.used === 2
    && C.relief.short === 8 && C.relief.fill === 0.2 && C.relief.buyCostWan === 960 && C.relief.stockAfter === 0
    && C.stock === 0 && C.buyWan === 960 && C.used === 2, C);
  ok("C2 物资没到位：受灾户收入多担 1.6%（合计 3.6%，月收入比 ≈ 0.964）、满意度只升 7（10−3）；洪涝×20 万人死亡 5 伤 20 失联 1",
    !C.err && C.hh && Math.abs(incRatio - 0.964) < 0.001 && (C.hh.satAfter - C.hh.satBefore) === 7
    && C.cas && C.cas.dead === 5 && C.cas.injured === 20 && C.cas.missing === 1, { ratio: incRatio, hh: C.hh, cas: C.cas });

  /* D. 未作专项调度（自动结算）：不调物资、不外购、不列支，伤亡按 1.6 倍；干旱伤亡远低于洪涝 */
  const D = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[2], prov=r.name;
    r.gdp=3000; r.ledger={}; r.ledger.reliefStock=6;
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0;
    var ev={id:"dC",kind:"disaster",place:prov,ended:false,relief:null,startAbs:-100,total:1,stages:[{at:0,tag:"预警",head:"预警",text:"预警"}],disaster:{prov:prov,kind:"流域性洪水",isFlood:true,moved:10},result:{head:"后续结果",text:"",facts:[]}};
    L.ev.push(ev);
    HX.live.sync(G);
    var res=ev.relief;
    var r2=rows[3]; var prov2=r2.name;
    r2.gdp=3000; r2.ledger={}; r2.ledger.reliefStock=6;
    var ev2={id:"dD",kind:"disaster",place:prov2,ended:false,relief:null,disaster:{prov:prov2,kind:"区域性干旱",isFlood:false,moved:10},result:{head:"后续结果",text:"",facts:[]}};
    L.ev.push(ev2);
    var res2=HX.live.respond("dD","standard");
    return {none:res?{key:res.key,cost:res.costWan,relief:res.relief,cas:res.casualties}:null, stock:r.ledger.reliefStock,
      drought:res2?{cas:res2.casualties, relief:res2.relief}:null};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 自动结算的「未作专项调度」：调拨 0、不外购、列支 0、储备仍 6；洪涝×10 万人×1.6 → 死亡 7 伤 29 失联 1",
    !D.err && D.none && D.none.key === "none" && D.none.cost === 0 && D.none.relief && D.none.relief.need === 0
    && D.none.relief.used === 0 && D.none.relief.buyCostWan === 0 && D.none.relief.fill === 1 && D.stock === 6
    && D.none.cas.dead === 7 && D.none.cas.injured === 29 && D.none.cas.missing === 1, D);
  ok("D2 干旱按分级响应：需调拨 3 万件（10×0.5×0.6），伤亡按干旱系数×0.8：死亡 0、受伤 2",
    !D.err && D.drought && D.drought.relief.need === 3 && D.drought.relief.used === 3
    && D.drought.cas.dead === 0 && D.drought.cas.injured === 2 && D.drought.cas.missing === 0, D.drought);

  /* E. 年度补库：受过灾的省年末按上限一半补齐并扣钱；没受过灾的省不动 */
  const E = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[1], other=rows[4];
    r.gdp=5000; r.ledger.reliefStock=0; r.ledger.reliefRefill=0; r.ledger.reliefSpend=0; r.ledger.queueSpend=0;
    delete other.ledger.reliefStock;
    var L=HX.live.ensure(G);
    var y0=G.year; L.lastYear=y0-1; G.year=y0+1;
    HX.live.tick(G,[]);
    var out={stock:r.ledger.reliefStock, refill:r.ledger.reliefRefill, spend:r.ledger.reliefSpend, q:r.ledger.queueSpend,
      refillYear:r.ledger.reliefRefillYear, otherStock:other.ledger&&other.ledger.reliefStock};
    G.year=y0; return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 年度补库：储备 0 的受灾省补到 10 万件（上限 20 的一半），扣 10×40=400 万记入 reliefRefill/reliefSpend/queueSpend；没受灾的省不建储备账",
    !E.err && E.stock === 10 && E.refill === 400 && E.spend === 400 && E.q === 400 && E.otherStock === undefined, E);

  /* F. 界面：处置卡片多出「伤亡」「救灾物资」两格；选项按钮写明调拨量、现有储备与缺口外购 */
  const F = await page.eval(`(function(){try{
    var rows=G.juris.prov.list.filter(function(x){return !x.isNation;});
    var r=rows[0], prov=r.name;
    var L=HX.live.ensure(G); L.ev.length=0; L.seq=0;
    var doneEv={id:"dDone",kind:"disaster",title:"灾",sub:"",place:prov,year:G.year,month:G.month,startAbs:-20,total:1,endAbs:-19,ended:true,
      stages:[{at:0,tag:"预警",head:"预警",text:"预警"}],disaster:{prov:prov,kind:"流域性洪水",isFlood:true,moved:10},
      result:{head:"后续结果",text:"",facts:[]},
      relief:{key:"full",label:"启动一级响应，全力抢险",auto:false,date:"",costTxt:"40 亿元",gdpBefore:5000,gdpAfter:4990,costWan:400000,
        casualties:{dead:2,injured:10,missing:0},
        relief:{need:5,used:5,short:0,fill:1,stockBefore:10,stockAfter:5,buyCostWan:0},
        household:{name:"测试户",incomeBefore:5000,incomeAfter:4900,satBefore:50,satAfter:60,note:"已安置"},fx:[]}};
    L.ev.push(doneEv); L.sel="dDone";
    var hDone=HX.live.screenHtml()||"";
    r.gdp=5000; r.ledger={}; r.ledger.reliefStock=5;
    var ca=HX.live._curAbs(G);
    var ev={id:"dE",kind:"disaster",title:"灾",sub:"",place:prov,ended:false,relief:null,startAbs:ca,total:2,disaster:{prov:prov,kind:"流域性洪水",isFlood:true,moved:10},stages:[{at:0,tag:"预警",head:"预警",text:"预警"}],result:{head:"后续结果",text:"",facts:[]}};
    L.ev.push(ev); L.sel="dE";
    var hOpt=HX.live.screenHtml()||"";
    return {doneCas:hDone.indexOf("死亡 2 人 · 受伤 10 人")>=0, doneMat:hDone.indexOf("动用 5 万件（到位 100%）")>=0, doneStock:hDone.indexOf("储备余 5 万件")>=0,
      optNeed:hOpt.indexOf("调拨物资 5 万件（储备 5 万件）")>=0, optCost:hOpt.indexOf("预计列支 40 亿元")>=0,
      optStd:hOpt.indexOf("调拨物资 3 万件（储备 5 万件）")>=0, hasReliefBtn:hOpt.indexOf("lv-ropt")>=0};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 处置完成卡片：写出伤亡（死亡 2 人 · 受伤 10 人）与救灾物资（动用 5 万件·到位 100%·储备余 5 万件）",
    !F.err && F.doneCas && F.doneMat && F.doneStock, F);
  ok("F2 调度选项：一级响应写「调拨物资 5 万件（储备 5 万件）」「预计列支 40 亿元」，分级响应写「调拨物资 3 万件」",
    !F.err && F.optNeed && F.optCost && F.optStd && F.hasReliefBtn, F);

  /* G. 版本与公告 */
  const Gx = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.15";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("G1 版本 0.93.15，公告「救灾」写明物资储备/外购/伤亡账与年度补库",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(Gx.ver) && Gx.v === "0.93.15" && Gx.name === "救灾"
    && /万件/.test(Gx.txt) && /外购/.test(Gx.txt) && /伤亡/.test(Gx.txt) && /补齐/.test(Gx.txt), { ver: Gx.ver, v: Gx.v, name: Gx.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-relief " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
