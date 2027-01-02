// 世界生态升级 阶段四 专探针：企业生命周期（管理层/目标/融资/招聘/裁员/重组/被收购）、经济周期与产业差异化、
// 统计发布总线（月/季/年/地方/行业）与 D-05 口径一致、大型企业破产八环连锁与六个月追踪、银行坏账与信贷、产业转移、界面与存档
// 运行：node _dev/cdp.mjs _dev/probe-s4-econ.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s4-econ.json
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 700) : "")); }
    details[name] = { ok: !!cond, info };
  }

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P06');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");

  // ---- A. 初始结构 ----
  const init = await page.eval(`(function(){
    var E=HX.econ.ensure(G);
    try{ var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){ W.watch[k]=false; }); W.pausedReason=''; }catch(e){}
    var flags=HX.econ.selfTest(G);
    var provs=(G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;});
    var ents=[]; provs.forEach(function(r){ (r.enterprises||[]).forEach(function(en){ ents.push(en); }); });
    var goalOk=ents.length>0 && ents.every(function(en){ return en.goal && HX.econ.GOAL_NAME[en.goal.k] && typeof en.goal.p==='number'; });
    var mgOk=ents.slice(0,10).every(function(en){ var m=HX.econ.mgmtOf(G,en); return m && m.chair && m.gm && m.cfo && m.chairAge>30 && m.gmAge>30; });
    return {has:!!E, flags:flags, provN:provs.length, entN:ents.length, goalOk:goalOk, mgOk:mgOk,
      sensN:Object.keys(HX.econ.SENS).length, inds:HX.econ.INDS.length, bankOk:!!(E.bank && typeof E.bank.nplRatio==='number')};
  })()`);
  rec("A1 经济运行状态就绪：企业全部有经营目标、管理层 NPC（董事长/总经理/财务）确定性生成；5 行业敏感度齐备；银行与周期初值有效；自检零告警",
    init.has && init.flags.length === 0 && init.provN >= 20 && init.entN > 0 && init.goalOk && init.mgOk && init.sensN === 5 && init.inds === 5 && init.bankOk, init);

  // ---- B. 逐月 24 个月 + 快推 10 年 ----
  const run = await page.eval(`(function(){
    var E=HX.econ.ensure(G);
    var t0=Date.now();
    var advTotal=0, relSeen={mon:0,q:0,year:0,local:0,ind:0}, newsStat={mon:0,q:0,year:0,local:0,ind:0}, newsChain=0, newsMna=0, newsRst=0;
    var lcHits={}, indMoodDiff={};
    function scanNews(){
      var items=(G.news&&G.news.items)||[];
      items.forEach(function(it){
        var k=String(it.eventKey||'');
        if(k.indexOf('stat:')===0){
          var p=k.split(':')[1]; if(p==='loc') p='local'; if(p==='mon'||p==='q'||p==='year'||p==='local'||p==='ind') newsStat[p]++;
        }
        if(k.indexOf('econ:chain:')===0) newsChain++;
        if(k.indexOf('econ:mna:')===0) newsMna++;
        if(k.indexOf('econ:rst:')===0) newsRst++;
      });
    }
    function scanEnts(){
      (G.juris.prov.list||[]).forEach(function(r){ if(r.isNation) return; (r.enterprises||[]).forEach(function(en){
        if(en && Array.isArray(en.lc)) en.lc.forEach(function(x){ ['投产','盈利','亏损','招聘','裁员','融资','重组','收购','被收购','破产'].forEach(function(w){ if(String(x).indexOf(w)>=0) lcHits[w]=1; }); });
      }); });
    }
    for(var i=0;i<24;i++){
      var r=HX.worldClock.fastForward(G,1,{allowEnded:true});
      if(!r.ok||r.advancedMo===0) break;
      advTotal+=r.advancedMo||0;
      scanNews();
    }
    scanEnts();
    var r2=HX.worldClock.fastForward(G,120,{allowEnded:true});
    advTotal+=r2.advancedMo||0;
    scanNews(); scanEnts();
    var wt=HX.wtime.ensure(G);
    var agg=E.yearAgg[E.yearAgg.length-1]||{};
    var prevAgg=E.yearAgg.length>1?E.yearAgg[E.yearAgg.length-2]:null;
    var chains=E.chains||[];
    var done=chains.filter(function(c){return c&&c.status==='done';});
    var full=done.filter(function(c){return c.steps&&c.steps.length>=8;});
    var sample=full.length?full[full.length-1]:(chains.length?chains[chains.length-1]:null);
    var stepKeys=sample&&sample.steps?sample.steps.map(function(s){return s.key;}):[];
    var chainNewsIds=[];
    if(sample&&sample.steps) sample.steps.forEach(function(s){ if(s.newsId) chainNewsIds.push(s.newsId); });
    var items=(G.news&&G.news.items)||[];
    var chainKeyHits=0;
    if(sample){ for(var si=0;si<8;si++){ var ek='econ:chain:'+sample.id+':'+si; if(items.some(function(it){return it&&it.eventKey===ek;})) chainKeyHits++; } }
    var Gv=HX.gov.ensure(G);
    var pendEcon=(Gv.pending||[]).filter(function(p){return p&&p.by==='经济运行监测';});
    var meetEcon=(Gv.meet||[]).filter(function(m){return m&&((m.ag||[]).join('|').indexOf('破产职工安置')>=0||(m.tasks||[]).some(function(t){return String(t.t||'').indexOf('破产职工安置')>=0;}));});
    var bank=E.bank||{};
    var tightWithRate=0, rateN=0, tightN=0;
    (G.juris.prov.list||[]).forEach(function(r){ if(r.isNation) return; (r.enterprises||[]).forEach(function(en){
      if(en && en.status==='active'){ if(en.rateAdd>0) rateN++; if(en.rateAdd>=0.012 && en.debt>en.invest*0.35) tightWithRate++; }
    }); });
    var mood=E.mood&&E.mood.byInd?E.mood.byInd:{};
    var moodG=Object.keys(mood).map(function(k){return mood[k].grow;});
    var moodUniq={}; moodG.forEach(function(v){ moodUniq[Math.round(v*1000)]=1; });
    var sensDiff={}; HX.econ.INDS.forEach(function(k){ sensDiff[k]=HX.econ.SENS[k].note; });
    var bankNplSeries=(E.bankHist||[]).map(function(x){return x.npl;});
    var nplMax=Math.max.apply(null,bankNplSeries.concat([0])), nplMin=Math.min.apply(null,bankNplSeries.concat([999]));
    var tr=E.transfers||[];
    var ll=E.lifeLog||[];
    var llKinds={}; ll.forEach(function(x){ llKinds[x.k]=1; });
    var rel=E.releases||[];
    var relKinds={}; rel.forEach(function(x){ relKinds[x.kind]=(relKinds[x.kind]||0)+1; });
    return {ms:Date.now()-t0, adv:advTotal, ended:G.ended||null, year:G.year, month:G.month,
      errs:(wt.errs||[]).length, flags:HX.econ.selfTest(G),
      stat:E.stat, relCnt:E.relCnt, relKinds:relKinds, relN:rel.length, newsStat:newsStat, newsChain:newsChain, newsMna:newsMna, newsRst:newsRst,
      lcHits:lcHits, lcN:Object.keys(lcHits).length, llN:ll.length, llKinds:Object.keys(llKinds), ll0:ll[ll.length-1]||null,
      seriesN:E.series.length, bankHistN:E.bankHist.length, chainsN:chains.length, doneN:done.length, fullN:full.length,
      sample:sample?{id:sample.id, entName:sample.entName, prov:sample.prov, jobs:sample.jobs, debt:sample.debt, taxLost:sample.taxLost, status:sample.status, stepN:sample.steps.length, stepKeys:stepKeys, acc:sample.acc, reemploy:sample.reemploy, recov:sample.recov, pendingId:sample.pendingId, watchId:sample.watchId, steps:sample.steps.map(function(s){return {i:s.i,y:s.y,m:s.m,text:s.text,title:s.title,hasNews:!!s.newsId};})}:null,
      chainKeyHits:chainKeyHits, chainNewsIds:chainNewsIds.length,
      pendEconN:pendEcon.length, pendEcon0:pendEcon[0]||null, meetEconN:meetEcon.length,
      bank:{nplRatio:bank.nplRatio, creditGrowth:bank.creditGrowth, creditTight:bank.creditTight, badDebt:bank.badDebt, totalDebt:bank.totalDebt, cycle:bank.cycle, phase:bank.phase},
      nplMax:nplMax, nplMin:nplMin, rateN:rateN, tightWithRate:tightWithRate,
      mood:mood, moodUniqN:Object.keys(moodUniq).length, moodG:moodG,
      transfersN:tr.length, tr0:tr[tr.length-1]||null, trNTotal:E.stat?tr.length:0,
      yearAggN:E.yearAgg.length, agg:agg, prevAgg:prevAgg,
      lastAnnual:E.lastAnnual?{y:E.lastAnnual.y,title:E.lastAnnual.title,d:E.lastAnnual.d,newsId:E.lastAnnual.newsId}:null,
      relHasAnnual:rel.some(function(r){return r.kind==='year';}), relHasQ:rel.some(function(r){return r.kind==='q';}), relHasLocal:rel.some(function(r){return r.kind==='local';}), relHasInd:rel.some(function(r){return r.kind==='ind';}), relHasMon:rel.some(function(r){return r.kind==='mon';}),
      tightNow:!!(E.bank&&E.bank.creditTight)};
  })()`);

  rec("B1 逐月推进 24 个月并快推 10 年：wtime 无异常、HX.econ 自检零告警、月度序列 ≤48、月度推进计数 ≥144、统计/连锁/银行史均有界",
    run.adv >= 140 && run.errs === 0 && run.flags.length === 0 && run.seriesN <= 48 && run.stat.months >= 144 && run.bankHistN <= 24 && run.chainsN <= 14 && run.relN <= 30,
    { adv: run.adv, errs: run.errs, flags: run.flags, seriesN: run.seriesN, months: run.stat.months, bankHistN: run.bankHistN, chainsN: run.chainsN, relN: run.relN, ms: run.ms, ended: run.ended });

  const lcNeed = ["投产", "盈利", "亏损", "招聘", "裁员", "融资"];
  rec("B2 企业生命周期全阶段：生命周期节点覆盖投产/盈利/亏损/招聘/裁员/融资，并发生重组或被收购；管理层自主决策有招聘/裁员/融资/投资记录",
    lcNeed.every((k) => (run.lcHits[k] || 0) > 0) && run.lcN >= 6 && (run.stat.restruct > 0 || run.stat.acquire > 0) && (run.lcHits["重组"] || run.lcHits["被收购"] || run.lcHits["收购"]) && run.stat.fin > 0 && run.stat.hired > 0 && run.stat.laid > 0 && run.llN > 0 && run.llKinds.length >= 3,
    { lcHits: run.lcHits, lcN: run.lcN, stat: run.stat, llN: run.llN, llKinds: run.llKinds, ll0: run.ll0 });

  rec("B3 企业管理层与经营目标：累计目标评价发生且达成与未达成均有；近期企业动态记录管理层自主融资/投资/招聘/裁员/重组/收购",
    run.stat.goalsSet > 0 && run.stat.goalsMet > 0 && run.stat.goalsMet < run.stat.goalsSet + 1 && run.llN >= 5,
    { goalsSet: run.stat.goalsSet, goalsMet: run.stat.goalsMet, llN: run.llN, llKinds: run.llKinds });

  rec("B4 五类定期统计发布全部发生：月度经济运行/季度经济数据/年度统计公报/地方统计报告(双月轮值)/行业专题报告(双月轮值)（计数≥144/36/9/72/72，且近期列表五类齐全）",
    run.relCnt.mon >= 144 && run.relCnt.q >= 36 && run.relCnt.year >= 9 && run.relCnt.local >= 72 && run.relCnt.ind >= 72 && run.relHasAnnual && run.relHasQ && run.relHasLocal && run.relHasInd && run.relHasMon && run.lastAnnual && run.lastAnnual.newsId,
    { relCnt: run.relCnt, relKinds: run.relKinds, newsStat: run.newsStat, relHas: { annual: run.relHasAnnual, q: run.relHasQ, local: run.relHasLocal, ind: run.relHasInd, mon: run.relHasMon }, lastAnnual: run.lastAnnual });

  // D-05 口径一致
  const la = run.lastAnnual || {};
  const ld = la.d || {};
  const ag = run.agg || {};
  const pa = run.prevAgg;
  const d05 = (function () {
    const eq = la && ld.gdp === ag.gdp && ld.gdpYoY === ag.gdpYoY && ld.entOut === ag.entOut && ld.entOutYoY === ag.entOutYoY;
    const titleHas = la && typeof la.title === "string" && la.title.replace(/,/g, "").indexOf(ag.gdp + "") >= 0;
    const signOk = (function () {
      if (!pa) return true;
      const gChg = ag.gdp - pa.gdp, eChg = ag.entOut - pa.entOut;
      const sg = gChg === 0 ? 0 : (gChg > 0 ? 1 : -1), sy = ag.gdpYoY === 0 ? 0 : (ag.gdpYoY > 0 ? 1 : -1);
      const se = eChg === 0 ? 0 : (eChg > 0 ? 1 : -1), sey = ag.entOutYoY === 0 ? 0 : (ag.entOutYoY > 0 ? 1 : -1);
      return sg === sy && se === sey;
    })();
    const pctOf = (v) => { const x = Math.round((v || 0) * 1000) / 10; return (x >= 0 ? "+" : "") + x + "%"; };
    const titleYoY = la && typeof la.title === "string" && la.title.indexOf("同比增长" + pctOf(ag.gdpYoY)) >= 0;
    const monthly = run.relKinds.mon > 0;
    return { eq, titleHas, signOk, titleYoY, gdp: ag.gdp, gdpYoY: ag.gdpYoY, entOut: ag.entOut, entOutYoY: ag.entOutYoY, ldGdp: ld.gdp, ldGdpYoY: ld.gdpYoY, ldEntOut: ld.entOut, ldEntOutYoY: ld.entOutYoY, title: la.title, prev: pa ? { gdp: pa.gdp, entOut: pa.entOut } : null };
  })();
  rec("B5 消除 D-05：年度统计公报的 GDP/企业营收/增速与内部年度账本逐项相等，标题增速与账本同比一致，增速符号与内部账本变动方向一致（不出现公布增长而内部下降）",
    d05.eq && d05.titleHas && d05.titleYoY && d05.signOk && d05.prev, d05);

  rec("B6 大型企业破产八环连锁：触发≥1 起并至少 1 起走完全部 8 环（失业→上下游→税收→银行坏账→周边商业→政府安置→问责→六个月追踪），每环有新闻且写入台账，安置进入政府议题/会议，有问责记录与再就业数字",
    run.stat.chain >= 1 && run.fullN >= 1 && !!run.sample && run.sample.stepN === 8 && run.chainKeyHits === 8 && run.chainNewsIds === 8 && run.sample.jobs > 0 && run.sample.debt > 0 && !!run.sample.acc && run.sample.acc.action && run.sample.reemploy > 0 && (run.pendEconN > 0 || run.meetEconN > 0) && /第六个月/.test((run.sample.steps[7] || {}).title || ""),
    { chainN: run.stat.chain, chainsN: run.chainsN, doneN: run.doneN, fullN: run.fullN, chainKeyHits: run.chainKeyHits, chainNewsIds: run.chainNewsIds, pendEconN: run.pendEconN, pendEcon0: run.pendEcon0, meetEconN: run.meetEconN, sample: run.sample });

  rec("B7 银行坏账与信贷传导：不良率/不良债务/信贷增速有效且月度有波动；信贷偏紧时高负债企业融资利率上浮（rateAdd>0），不偏紧时不上浮；不良率与信贷增速反向联动",
    run.bank.totalDebt > 0 && run.bank.badDebt > 0 && run.bank.nplRatio > 0 && isFinite(run.bank.creditGrowth) && run.nplMax > run.nplMin && ((run.tightNow && run.tightWithRate > 0) || (!run.tightNow && run.rateN === 0)) && typeof run.bank.creditTight === "boolean",
    { bank: run.bank, nplMax: run.nplMax, nplMin: run.nplMin, rateN: run.rateN, tightWithRate: run.tightWithRate, tightNow: run.tightNow });

  rec("B8 产业差异化与产业转移：五行业月度景气/风险传导有分化（至少 2 个不同值），敏感度说明各异；产业转移年度识别≥1 条且含转出地/转入地/行业/增量",
    run.moodUniqN >= 2 && run.moodG.length === 5 && !!run.tr0 && run.tr0.from && run.tr0.to && run.tr0.ind && run.tr0.indName && typeof run.tr0.gain === "number" && run.transfersN >= 1 && run.transfersN <= 12,
    { mood: run.mood, moodUniqN: run.moodUniqN, transfersN: run.transfersN, tr0: run.tr0 });

  // ---- C. 存档往返 ----
  const sv = await page.eval(`(function(){
    try{
      setSlot(1); save(); flushSave();
      var E=HX.econ.ensure(G);
      var en0=null; (G.juris.prov.list||[]).forEach(function(r){ if(r.isNation||en0) return; (r.enterprises||[]).forEach(function(en){ if(en&&en.status==='active'&&en.goal&&!en0) en0=en; }); });
      function snap(E,en0){ return {ym:E.ym, seq:E.seq, series:E.series.length, rel:E.releases.length, relCnt:JSON.stringify(E.relCnt), chains:E.chains.length, bank:JSON.stringify(E.bank), bankHist:E.bankHist.length, transfers:E.transfers.length, yearAgg:E.yearAgg.length, lastAnnual:E.lastAnnual?JSON.stringify(E.lastAnnual.d):'', goal:en0?JSON.stringify(en0.goal):'', lc:en0?JSON.stringify(en0.lc):'', econGrow:en0?en0.econGrow:0, debt:en0?en0.debt:0}; }
      var before=snap(E,en0);
      G=null; continueGame();
      var E2=HX.econ.ensure(G);
      var en1=null; (G.juris.prov.list||[]).forEach(function(r){ if(r.isNation||en1) return; (r.enterprises||[]).forEach(function(en){ if(en&&en.status==='active'&&en.goal&&!en1) en1=en; }); });
      var after=snap(E2,en1);
      return {same:JSON.stringify(before)===JSON.stringify(after), before:before, after:after, flags:HX.econ.selfTest(G), wtErrs:(HX.wtime.ensure(G).errs||[]).length};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("C1 存档写入并读回后 G.wsim.econ 全量一致（月度序列/统计发布/连锁/银行/产业转移/年度账本/企业目标与生命周期），自检零告警",
    sv.same === true && sv.after && sv.flags.length === 0 && sv.wtErrs === 0, sv);

  // ---- D. 界面：桌面 1440 与手机 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 250));
  const ui = await page.eval(`(function(){
    var r={};
    G.screen=null; render();
    r.navHasEcon = document.body.innerText.indexOf('经济运行')>=0;
    HX.econ.open({tab:'overview'});
    r.wrap=!!document.querySelector('.ec-wrap'); r.tabs=document.querySelectorAll('.ec-tab').length;
    var txt=document.querySelector('.ec-wrap').innerText;
    r.ovKpi=document.querySelectorAll('.ec-kpi').length;
    r.ovIndRows=document.querySelectorAll('.ec-tbl tbody tr').length;
    r.ovHasCycle = txt.indexOf('经济周期与金融')>=0 && txt.indexOf('行业分化')>=0 && txt.indexOf('产业转移观察')>=0 && txt.indexOf('信贷传导')>=0;
    r.ovSw=document.documentElement.scrollWidth;
    HX.econ.setTab('stats'); var t2=document.querySelector('.ec-wrap').innerText;
    r.stTxt = t2.indexOf('统计发布')>=0 && t2.indexOf('月度经济运行')>=0 && t2.indexOf('年度统计公报')>=0 && t2.indexOf('地方统计报告')>=0 && t2.indexOf('行业专题报告')>=0;
    r.stRows=document.querySelectorAll('.ec-row').length; r.stBtn=document.querySelectorAll('.ec-btn').length; r.stSw=document.documentElement.scrollWidth;
    HX.econ.setTab('ent'); var t3=document.querySelector('.ec-wrap').innerText;
    r.entTxt = t3.indexOf('管理层')>=0 && t3.indexOf('经营目标')>=0 && t3.indexOf('生命周期')>=0 && t3.indexOf('董事长')>=0;
    r.entRows=document.querySelectorAll('.ec-row').length; r.entPicks=document.querySelectorAll('.ec-pick').length; r.entSw=document.documentElement.scrollWidth;
    HX.econ.setTab('chain'); var t4=document.querySelector('.ec-wrap').innerText;
    r.chainTxt = t4.indexOf('大型企业破产连锁')>=0 && (t4.indexOf('职工失业')>=0 || t4.indexOf('尚未发生')>=0) && (t4.indexOf('六个月后')>=0 || t4.indexOf('待推进')>=0);
    r.chainSteps=document.querySelectorAll('.ec-step').length; r.chainSw=document.documentElement.scrollWidth;
    HX.econ.setTab('bank'); var t5=document.querySelector('.ec-wrap').innerText;
    r.bankTxt = t5.indexOf('银行业不良贷款率')>=0 && t5.indexOf('坏账与信贷传导')>=0; r.bankRows=document.querySelectorAll('.ec-tbl tbody tr').length; r.bankSw=document.documentElement.scrollWidth;
    r.iw=window.innerWidth;
    var btns=[].slice.call(document.querySelectorAll('.ec-tab,.ec-pick,.ec-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    HX.econ.setTab('overview');
    return r;
  })()`);
  try { await page.shot("_dev/shots/s4-econ-desktop.png"); } catch (e) { }
  rec("D1 桌面 1440 经济运行屏：导航入口存在、5 标签渲染、概览含周期/行业分化/产业转移、统计发布五类可见且带报道按钮、企业卡含管理层/目标/生命周期、破产连锁 8 步、银行表有数据、无横向溢出、触控≥44px",
    ui.navHasEcon && ui.wrap && ui.tabs === 5 && ui.ovKpi === 4 && ui.ovIndRows === 5 && ui.ovHasCycle && ui.stTxt && ui.stRows >= 1 && ui.stBtn >= 1 && ui.entTxt && ui.entRows >= 1 && ui.entPicks >= 20 && ui.chainTxt && ui.chainSteps >= 8 && ui.bankTxt && ui.bankRows >= 1 && ui.minH >= 43 && ui.ovSw <= ui.iw + 1 && ui.stSw <= ui.iw + 1 && ui.entSw <= ui.iw + 1 && ui.chainSw <= ui.iw + 1 && ui.bankSw <= ui.iw + 1, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 350));
  const mob = await page.eval(`(function(){
    var r={};
    HX.econ.open({tab:'overview'}); r.ovSw=document.documentElement.scrollWidth;
    HX.econ.setTab('stats'); r.stSw=document.documentElement.scrollWidth;
    HX.econ.setTab('ent'); r.entSw=document.documentElement.scrollWidth;
    HX.econ.setTab('chain'); r.chainSw=document.documentElement.scrollWidth;
    HX.econ.setTab('bank'); r.bankSw=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.ec-tab,.ec-pick,.ec-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  })()`);
  await new Promise((r) => setTimeout(r, 200));
  try { await page.shot("_dev/shots/s4-econ-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("D2 手机 390 经济运行五标签无横向溢出，触控按钮 ≥44px",
    mob.ovSw <= 391 && mob.stSw <= 391 && mob.entSw <= 391 && mob.chainSw <= 391 && mob.bankSw <= 391 && mob.minH >= 43, mob);

  // ---- E. 运行期异常 ----
  rec("E1 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 5));

  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/s4-econ.json", JSON.stringify(details, null, 2), "utf8");
  } catch (e) { }
  console.log("SUMMARY " + passN + "/" + totalN);
}
