// 0.93.23 建设链三断边（32.1）：竣工→编年史 / 竣工→企业气候招工红利 / 竣工→招商线索自动入池 /
// 竣工→人物记忆与好感；升格→编年史与减半红利；非本辖区竣工不触发；在办 8 个上限护栏；
// 存读档往返；版本公告与架空红线
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1100)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.dyn && HX.dyn.addClimate && HX.macro && HX.macro.addLead && typeof hxFacTick==='function' && typeof manualSave==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 基线与竣工触发：卫生院 2 个月工期、剩 1 个月，走一次 hxFacTick 完工 */
  const A = await page.eval(`(function(){try{
    var mu=hxFacMyUnit(), t=(HX_FAC_TYPES||[]).filter(function(x){return x.k==="clinic";})[0];
    var cands=(G.world&&G.world.npcs||[]).filter(function(n){return n&&n.id&&knownOf(n.id)>0;});
    var c0=cands.length?cands[0]:null, like0=c0?getRel(c0.id).like:null, mem0=c0?(c0.mem||[]).length:null;
    var base={an:(G.annals||[]).length, ec:(G.entClimate||[]).length,
      open:(HX.macro.ensure(G).promote.items.filter(function(x){return x&&x.status==="open";}).length),
      cands:cands.length, like0:like0, mem0:mem0, c0:c0?c0.id:null, hire0:(G.entClimate||[]).reduce(function(s,e){return s+(e.hire||0);},0)};
    var f={id:"facT1",t:"clinic",u:JSON.parse(JSON.stringify(mu)),cost:t.cost,mo:2,left:1,st:"ing",lv:1};
    G.hxFac.list.push(f);
    hxFacTick();
    var nm=hxFacTypeName(t,hxFacLvl(mu));
    var anNew=(G.annals||[]).filter(function(x){return x.t.indexOf(nm)>=0;}).map(function(x){return x.t;});
    var ecLast=G.entClimate[G.entClimate.length-1]||null;
    var provOk=!!(ecLast&&WORLD&&ecLast.prov===WORLD.province);
    var M=HX.macro.ensure(G), opens=M.promote.items.filter(function(x){return x&&x.status==="open";});
    var lead=opens.length>base.open?opens[opens.length-1]:null;
    var memHit=null;
    cands.forEach(function(n){ (n.mem||[]).forEach(function(m){ if(String(m.text||"").indexOf(nm)>=0) memHit={id:n.id,txt:String(m.text).slice(0,40),like:getRel(n.id).like}; }); });
    var logHit=G.log.filter(function(x){return /竣工/.test(x.text);})[0];
    return {base:base, nm:nm, year:G.year, anN:(G.annals||[]).length, anNew:anNew, ecN:G.entClimate.length, ecLast:ecLast?{hire:ecLast.hire,grow:ecLast.grow,prov:ecLast.prov}:null, provOk:provOk,
      openN:opens.length, lead:lead?{name:lead.name,created:lead.createdYear,note:lead.note,h0:lead.history&&lead.history[0]?lead.history[0].note:null,hAll:JSON.stringify(lead.history||[])}:null,
      memHit:memHit, logHit:logHit?(logHit.cls||"")+":"+logHit.text.slice(0,30):null, st:f.st, ach:G.stats.achievement, lv:f.lv};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 竣工→编年史：政事栏多一条带设施名与概算的交付条目；日志出「竣工」good 条",
    !A.err && A.anNew && A.anNew.length >= 1 && /概算/.test(A.anNew[0]) && /good:竣工/.test(A.logHit), A);
  ok("A2 竣工→招工：企业气候册新增一条 hire≈0.008、grow≈0.002、prov=本省（三年线性衰减，economy.js 读 cl.hire）",
    !A.err && A.ecLast && Math.abs(A.ecLast.hire - 0.008) < 1e-9 && Math.abs(A.ecLast.grow - 0.002) < 1e-9 && A.provOk && A.ecN === A.base.ec + 1, A);
  ok("A3 竣工→招商：线索池自动多一条 open 线索，注记点名新设施与「配套完善」，历史首条同口径",
    !A.err && A.lead && A.lead.created === A.year && /建成交付/.test(A.lead.note) && A.lead.h0 === "列入招商线索" && /配套更实/.test(A.lead.hAll) && A.openN === A.base.open + 1, A);
  ok("A4 竣工→人物反应：打过交道的人留下带设施名的记忆并 +2 好感（记忆去重按文本）",
    !A.err && A.base.cands >= 1 && A.memHit && A.memHit.like === A.base.like0 + 2 && (A.memHit.txt.indexOf(A.nm) >= 0), A);

  /* B. 升格完工：编年史一条、招工红利减半 */
  const B = await page.eval(`(function(){try{
    var f=G.hxFac.list.filter(function(x){return x.id==="facT1";})[0];
    f.up={lv:2,left:1,mo:2};
    var an0=(G.annals||[]).length, ec0=G.entClimate.length;
    hxFacTick();
    var nm=hxFacTypeName(hxFacType(f.t),hxFacLvl(f.u));
    var anNew=(G.annals||[]).slice(an0).map(function(x){return x.t;});
    var ecLast=G.entClimate[G.entClimate.length-1]||null;
    var memN=0; (G.world.npcs||[]).forEach(function(n){ ((n&&n.mem)||[]).forEach(function(m){ if(String(m.text||"").indexOf("升格")>=0||String(m.text||"").indexOf("完成")>=0&&String(m.text||"").indexOf(nm)>=0) memN++; }); });
    return {lv:f.lv, anN:(G.annals||[]).length-an0, anNew:anNew, ecN:G.entClimate.length-ec0, hire:ecLast?ecLast.hire:null, memN:memN, up:!!f.up, upY:f.upY};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 升格完工→编年史与气候：政事栏记升格条目，招工红利减半（hire≈0.004），不重复记人",
    !B.err && B.lv === 2 && !B.up && B.anN >= 1 && /升格/.test(B.anNew[0]) && B.ecN === 1 && Math.abs(B.hire - 0.004) < 1e-9 && B.memN === 0, B);

  /* C. 非本辖区竣工不触发任何反馈 */
  const C = await page.eval(`(function(){try{
    var ok0=MAP_REGIONS.filter(function(p){return p.k!==WORLD.home;})[0];
    var t=(HX_FAC_TYPES||[]).filter(function(x){return x.k==="market";})[0];
    var an0=(G.annals||[]).length, ec0=G.entClimate.length;
    var M=HX.macro.ensure(G), open0=M.promote.items.filter(function(x){return x&&x.status==="open";}).length;
    var f={id:"facT2",t:"market",u:{k:ok0.k,city:null,county:null,town:null},cost:t.cost,mo:2,left:1,st:"ing",lv:1};
    G.hxFac.list.push(f);
    hxFacTick();
    var logHit=G.log.filter(function(x){return /竣工/.test(x.text);})[0];
    return {ok:!(0), st:f.st, dAn:(G.annals||[]).length-an0, dEc:G.entClimate.length-ec0, dOpen:M.promote.items.filter(function(x){return x&&x.status==="open";}).length-open0,
      log:logHit?(logHit.cls||"")+":"+logHit.text.slice(0,40):null};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 别人辖区的竣工：只记日志「交付当地」，编年史、企业气候、招商线索都不动",
    !C.err && C.st === "done" && C.dAn === 0 && C.dEc === 0 && C.dOpen === 0 && /交付当地/.test(C.log), C);

  /* D. 在办 8 个上限护栏：把线索池塞满 8 个 open，再竣工一次不再自动新增 */
  const D = await page.eval(`(function(){try{
    var M=HX.macro.ensure(G);
    for(var i=M.promote.items.filter(function(x){return x&&x.status==="open";}).length;i<8;i++)
      M.promote.items.push({id:"pmfake"+i,name:"假线索"+i,industry:"service",stage:"lead",status:"open",createdYear:G.year,history:[],note:"x"});
    var t=(HX_FAC_TYPES||[]).filter(function(x){return x.k==="school";})[0];
    var f={id:"facT3",t:"school",u:JSON.parse(JSON.stringify(hxFacMyUnit())),cost:t.cost,mo:2,left:1,st:"ing",lv:1};
    G.hxFac.list.push(f);
    var open0=M.promote.items.filter(function(x){return x&&x.status==="open";}).length;
    hxFacTick();
    var open1=M.promote.items.filter(function(x){return x&&x.status==="open";}).length;
    M.promote.items=M.promote.items.filter(function(x){return !/^pmfake/.test(String(x.id));});
    return {open0:open0, open1:open1, st:f.st};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 在办线索到 8 个上限时竣工：不再自动新增线索，设施照常竣工",
    !D.err && D.open0 === 8 && D.open1 === 8 && D.st === "done", D);

  /* G. 闭环另两环：设施竣工 → 本级民生上走 → 年末辖区账回写把省账本民生拉向本级 → 本省家庭样本满意度跟着变 */
  const Gc = await page.eval(`(function(){try{
    var mu=hxFacMyUnit(), prow=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===regionName(mu.k);})[0];
    var H=HX.hh.ensure(G), pack=H.prov[prow.name]||null, W=LOCAL_BACK_W[ROLES[G.rank].tier];
    var avg=function(){ if(!pack)return null; var s=0,n=0; pack.samples.forEach(function(h){ if(typeof h.baseSat==="number"){s+=h.baseSat;n++;} }); return n?Math.round(s/n*100)/100:null; };
    var l0=G.local.livelihood;
    var t=(HX_FAC_TYPES||[]).filter(function(x){return x.k==="water";})[0];
    var f={id:"facT4",t:"water",u:JSON.parse(JSON.stringify(mu)),cost:t.cost,mo:2,left:1,st:"ing",lv:1};
    G.hxFac.list.push(f); hxFacTick();
    var l1=G.local.livelihood;
    if(!prow.ledger)prow.ledger={};
    if(!prow.dims)prow.dims={};
    var dOrig=prow.dims.livelihood, lReal=G.local.livelihood;
    /* 夹具取值避开回写的 18~90 上下限：省账民生 25、本级民生 90 */
    prow.dims.livelihood=25; G.local.livelihood=90; prow.ledger.localBack=null;
    H.lastYear=0; HX.hh.yearTick(G,[]); var b0=avg(), dA=prow.dims.livelihood;
    /* 对照：不回写、只再做一次年度结算，量出结算本身的漂移（收入逐年微涨） */
    H.lastYear=0; HX.hh.yearTick(G,[]); var bC=avg();
    prow.ledger.localBack=null; var lb=localBookWriteback(G), dB=prow.dims.livelihood;
    H.lastYear=0; HX.hh.yearTick(G,[]); var b1=avg();
    /* 逐户核对：结算存下的基础满意度 = 把「当前省账民生」代入满意度公式（不受逐户取整影响） */
    var fitN=0,nN=0;
    pack.samples.forEach(function(h){ nN++; var disp=h.income-h.eduBurden-h.medBurden-Math.round(h.consumption*0.35);
      var s=42+(disp/Math.max(1,h.income))*30+(prow.dims.livelihood-50)*0.4; s=Math.max(5,Math.min(98,Math.round(s)));
      if(s===h.baseSat)fitN++; });
    var chg=(lb&&lb.changes||[]).filter(function(c){return c.k==="livelihood";})[0]||null;
    prow.dims.livelihood=dOrig; G.local.livelihood=lReal; prow.ledger.localBack=null;
    return {l0:l0,l1:l1,W:W,dA:dA,dB:dB,b0:b0,bC:bC,b1:b1,fit:fitN+"/"+nN,chg:chg?chg.from+"→"+chg.to:null,tier:ROLES[G.rank].tier};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("G1 设施竣工把本级民生顶上去（本级 livelihood 上升）",
    !Gc.err && Gc.l1 > Gc.l0 && Gc.l1 - Gc.l0 <= 6, Gc);
  ok("G2 年末辖区账回写：省账本民生按本级权重朝本级靠拢（增量 = (本级 90 − 省账 25) × 权重），回写记录里有民生一笔",
    !Gc.err && Gc.dB > Gc.dA && Math.abs((Gc.dB - Gc.dA) - (90 - Gc.dA) * Gc.W) < 0.02 && !!Gc.chg, Gc);
  ok("G3 家庭跟着省账走：年度结算给每户存下的基础满意度 = 按当前省账民生代入公式（逐户吻合），省账民生抬升后基础满意度上升",
    !Gc.err && Gc.fit === "6/6" && Gc.b0 !== null && Gc.b1 > Gc.bC, Gc);

  /* E. 存读档往返：annals/entClimate/promote 都在档里 */
  const E = await page.eval(`(function(){try{
    var s0={an:(G.annals||[]).length, ec:JSON.stringify(G.entClimate||[]), pm:HX.macro.ensure(G).promote.items.length};
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var s1={an:(G.annals||[]).length, ec:JSON.stringify(G.entClimate||[]), pm:HX.macro.ensure(G).promote.items.length};
    return {same:s0.an===s1.an&&s0.ec===s1.ec&&s0.pm===s1.pm, s0:s0.an+"/"+(s0.ec.length>50)+"/"+s0.pm, s1:s1.an+"/"+(s1.ec.length>50)+"/"+s1.pm, ecN:JSON.parse(s1.ec).length};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("E1 存读档往返：编年史条数、企业气候册逐字节、招商线索条数全部保留",
    !E.err && E.same && E.ecN >= 2, E);

  /* F. 版本公告与架空红线 */
  const F = await page.eval(`(function(){try{
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.23";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    var full=/编年史/.test(txt)&&/招工/.test(txt)&&/招商/.test(txt)&&/记忆/.test(txt)&&/8 个上限/.test(txt);
    return {ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), bad:bad, full:full};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 版本 0.93.23，公告「交付」含 new/fix，写明编年史、招工、招商、记忆与 8 上限；无现实专名",
    !F.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.ver) && F.v === "0.93.23" && F.name === "交付" && F.kinds.indexOf("new") >= 0 && F.kinds.indexOf("fix") >= 0 && F.full && F.bad.length === 0, F);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-buildlink " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
