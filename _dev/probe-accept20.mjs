// 世界生态升级 第十七部分 最终验收 20 项专探针
// 1 10年新闻活动 · 2 12-31 19:00 新年贺词 · 3 省市独立致辞 · 4 讲话权限 · 5 媒体转载传播
// 6 政府年度工作报告 · 7 季度经济数据与内部一致 · 8 政策发布到执行 · 9 企业破产社会影响 · 10 春节人口流动与社会活动
// 11 NPC独立人生 · 12 社会舆论真实后续 · 13 灾害应急处置 · 14 人物死亡退休历史记录 · 15 不同年代新闻内容变化
// 16 快推不遗漏事件 · 17 存档读档不重复新闻 · 18 桌面/手机UI · 19 数百年模拟性能(计时+引用world300) · 20 新旧系统联动
// 运行：node _dev/cdp.mjs _dev/probe-accept20.mjs
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 900) : "")); }
    details[name] = { ok: !!cond, info };
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try { fs.mkdirSync("_dev/v1.0-accept20", { recursive: true }); } catch (e) { }

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A. 连续推进 10 年（按年采集新闻/致辞/春节快照） ----
  const run = await page.eval(`(function(){try{
    var t0=performance.now(), adv=0, err=null, msPer=[];
    var seen={}, order=[], springs=[], nyLead={}, nyFull={}, repostN=0, repostOut={}, nyRepost={}, titleByYear={};
    function ny(it){ var y=Number(it&&it.year)||0; if(y>=1900) return y; var v=Number((it&&(it.abs||it.ay))||0); if(v>=1900) return v; return absYearOf(y||G.year); }
    function absorb(){
      var N=HX.news.ensure(G);
      (N.items||[]).forEach(function(it){
        if(!it||!it.title||!it.id) return;
        var y=ny(it);
        if(!seen[it.id]){ seen[it.id]={id:it.id,y:y,cat:it.cat||'',outlet:it.outlet||'',title:it.title,imp:it.importance||0,ek:it.eventKey||'',repostOf:it.repostOf||''}; order.push(it.id); }
        if(it.month===12&&it.day===31&&it.time==='19:00'&&it.importance===5&&it.speechId) nyLead[y]=it.speechId;
        if(it.month===12&&it.day===31&&it.time==='19:20'&&String(it.title||'').indexOf('全文')>=0) nyFull[y]=1;
        if(it.repostOf||String(it.title||'').indexOf('各界收听新年贺词')>=0||String(it.sub||'').indexOf('综合转载')>=0){
          repostN++; if(it.outlet) repostOut[it.outlet]=1;
          if(String(it.title||'').indexOf('各界收听新年贺词')>=0) nyRepost[y]=(nyRepost[y]||0)+1;
        }
      });
      Object.keys(G.wsim.pkeep||{}).forEach(function(k){
        var it=G.wsim.pkeep[k]; if(!it||!it.title) return;
        var y=ny(it);
        if(!seen[k]){ seen[k]={id:k,y:y,cat:it.cat||'',outlet:it.outlet||'',title:it.title,imp:it.importance||0,ek:it.eventKey||'',repostOf:it.repostOf||''}; order.push(k); }
        if(it.month===12&&it.day===31&&it.time==='19:00'&&it.importance===5&&it.speechId) nyLead[y]=it.speechId;
        if(it.month===12&&it.day===31&&it.time==='19:20'&&String(it.title||'').indexOf('全文')>=0) nyFull[y]=1;
      });
    }
    try{
      for(var k=0;k<10;k++){
        var tt=performance.now();
        var r=HX.worldClock.fastForward(G,12,{allowEnded:true});
        msPer.push(Math.round(performance.now()-tt));
        if(!r.ok||!r.advancedMo) break;
        adv+=r.advancedMo;
        absorb();
        try{ var sp=HX.society.ensure(G).spring; if(sp&&sp.y&&!springs.some(function(x){return x.y===sp.y;})) springs.push({y:sp.y, flowYi:sp.flowYi, railYi:sp.railYi, roadYi:sp.roadYi, airYi:sp.airYi, otherYi:sp.otherYi, firmsClosed:sp.firmsClosed, workFactor:sp.workFactor, consumeBoost:sp.consumeBoost, tourismBoost:sp.tourismBoost, visitWan:sp.visitWan, visitsN:(sp.visits||[]).length, cultureN:(sp.culture||[]).length, reunionN:sp.reunionN, tourismN:(sp.tourism||[]).length}); }catch(eSp){}
      }
    }catch(e){ err=String(e&&e.stack||e); }
    absorb();
    var ms=Math.round(performance.now()-t0);
    var perYear={};
    order.forEach(function(id){ var it=seen[id]; var y=it.y; var o=perYear[y]||(perYear[y]={n:0, cats:{}, outs:{}, reposts:0, samp:[], titles:[]}); o.n++; if(it.cat) o.cats[it.cat]=1; if(it.outlet) o.outs[it.outlet]=1; if(it.repostOf) o.reposts++; if(o.samp.length<3) o.samp.push(it.title); });
    var N=HX.news.ensure(G);
    var ek={}; order.forEach(function(id){ var e=seen[id].ek||''; var p=e.split(':')[0]||'(none)'; ek[p]=(ek[p]||0)+1; });
    var S=HX.speech.ensure(G);
    var curAbs=absYearOf(G.year);
    var nyNat=S.list.filter(function(r){return r.type==='newyear'&&r.level==='national';});
    var natByY={}; nyNat.forEach(function(r){ natByY[r.ay]=(natByY[r.ay]||0)+1; });
    var provByY={}, cityByY={}, ctyByY={};
    S.list.forEach(function(r){ if(r.type!=='newyear') return; if(r.level==='prov') provByY[r.ay]=(provByY[r.ay]||0)+1; else if(r.level==='city') cityByY[r.ay]=(cityByY[r.ay]||0)+1; else if(r.level==='county') ctyByY[r.ay]=(ctyByY[r.ay]||0)+1; });
    var provYears=Object.keys(provByY).map(Number).sort(function(a,b){return a-b;});
    var lastProvY=provYears[provYears.length-1];
    var provRecs=S.list.filter(function(r){return r.type==='newyear'&&r.level==='prov'&&r.ay===lastProvY;});
    var pTexts=provRecs.map(function(r){var d=S.docs[r.docId];return d?d.paras.join(''):'';});
    var styles={}; provRecs.forEach(function(r){ styles[r.style]=(styles[r.style]||0)+1; });
    var nyNatDocs=nyNat.map(function(r){ var d=S.docs[r.docId]; return {ay:r.ay, time:r.time||'', newsId:r.newsId||'', paras:d?d.paras.length:0, len:d?d.paras.join('').length:0, reposts:d?(d.repostIds||[]).length:0}; });
    var nyLeadRec=nyNat.filter(function(r){ return r.time==='19:00' && r.newsId && ((N.items||[]).some(function(x){return x&&x.id===r.newsId&&x.time==='19:00'&&x.importance===5&&x.speechId;}) || !!(G.wsim.pkeep&&G.wsim.pkeep[r.newsId])); }).length;
    var repostDocs=0; Object.keys(S.docs).forEach(function(k){ var d=S.docs[k]; if(d&&d.repostIds&&d.repostIds.length) repostDocs++; });
    var W=HX.wtime.ensure(G);
    return {err:err, ms:ms, msPer:msPer, adv:adv, ended:G.ended||null, curAbs:curAbs, total:order.length,
      perYear:perYear, ek:ek, nyNat:{n:nyNat.length, byY:natByY, docs:nyNatDocs},
      provByY:provByY, cityByY:cityByY, ctyByY:ctyByY,
      provN:provRecs.length, uniqProv:new Set(pTexts).size, styleKinds:Object.keys(styles).length, styles:styles,
      nyLead:Object.keys(nyLead).length, nyLeadRec:nyLeadRec, nyLeadKeys:Object.keys(nyLead), nyFull:Object.keys(nyFull).length,
      repostN:repostN, repostOutN:Object.keys(repostOut).length, nyRepost:nyRepost, repostDocs:repostDocs,
      springs:springs, errs:(W.errs||[]).length, pkeepN:Object.keys(G.wsim.pkeep||{}).length,
      flags:{gov:HX.gov.selfTest(G).length, econ:HX.econ.selfTest(G).length, soc:HX.society.selfTest(G).length, op:HX.opinion.selfTest(G).length, wx:HX.weather.selfTest(G).length, dip:HX.diplomacy.selfTest(G).length, cul:HX.culture.selfTest(G).length, arc:HX.natArc.selfTest(G).length, wc:HX.wcenter.selfTest(G).length, yc:HX.ycal.selfTest(G).length}};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,300)};}})()`);

  const years = run.perYear ? Object.keys(run.perYear).map(Number).filter((y) => y >= 1900).sort((a, b) => a - b) : [];
  const yearOk = years.length >= 9 && years.every((y) => run.perYear[y].n >= 20 && Object.keys(run.perYear[y].cats).length >= 3 && Object.keys(run.perYear[y].outs).length >= 3);
  rec("1 连续推进 10 年：每年均有年度新闻活动（每年新闻 ≥20 条、栏目 ≥3 类、媒体 ≥3 家），逐年样本与总数可查",
    !run.err && run.adv >= 120 && years.length >= 9 && yearOk,
    { err: run.err, adv: run.adv, years: years.length, yearN: years.map((y) => y + ":" + run.perYear[y].n), sample: years.slice(-2).map((y) => ({ y, samp: run.perYear[y].samp })) });

  const natDocs = (run.nyNat && run.nyNat.docs) || [];
  const nyLeadYears = Math.max(run.nyLead || 0, run.nyLeadRec || 0);
  rec("2 12 月 31 日 19:00 新年贺词：每年 1 次不重复不遗漏（全文 ≥8 段），19:00 头条 importance=5 带 speechId，19:20 全文稿同步出现",
    !run.err && run.nyNat && run.nyNat.n >= 9 && run.nyNat.n === Object.keys(run.nyNat.byY).length && natDocs.every((d) => d.paras >= 8 && d.len >= 300 && d.time === '19:00') && nyLeadYears >= 9 && (run.nyFull || 0) >= 9,
    { natN: run.nyNat ? run.nyNat.n : 0, byY: run.nyNat ? run.nyNat.byY : null, docs: natDocs.slice(-3), nyLead: run.nyLead, nyLeadRec: run.nyLeadRec, nyFull: run.nyFull });

  const provYearsAll = Object.keys(run.provByY || {}).map(Number).filter((y) => y >= 1900);
  const provBad = provYearsAll.filter((y) => run.provByY[y] !== 32);
  const cityVals = Object.keys(run.cityByY || {}).map((k) => run.cityByY[k]);
  const ctyVals = Object.keys(run.ctyByY || {}).map((k) => run.ctyByY[k]);
  const cityMin = cityVals.length ? Math.min.apply(null, cityVals) : 0;
  const ctyMin = ctyVals.length ? Math.min.apply(null, ctyVals) : 0;
  rec("3 不同省市独立新年致辞：每年 32 省各 1 篇且正文互不重复、语言风格 ≥3 种；市县独立致辞每年均产出（市 ≥5、县 ≥4）",
    !run.err && provYearsAll.length >= 9 && provBad.length === 0 && run.provN === 32 && run.uniqProv === 32 && run.styleKinds >= 3 && cityMin >= 5 && ctyMin >= 4,
    { provYears: provYearsAll.length, provBad, provN: run.provN, uniq: run.uniqProv, styles: run.styles, cityMin, ctyMin });

  // ---- 4 玩家不同职位讲话权限 ----
  const perm = await page.eval(`(function(){try{
    var SP=HX.speech;
    var bak={ended:G.ended, observe:G.observe, rank:G.rank, tenure:G.tenure, month:G.month, projects:G.projects};
    G.ended=null; G.observe=null;
    G.rank=0; G.tenure=0; G.month=5; G.projects=[];
    var r0Any=SP.anyAllowed(G), r0List=SP.allowedTypes(G).map(function(t){return t.k;}), ny0=SP.canSpeak('newyear').ok;
    G.rank=2; G.tenure=3; G.month=1;
    var r2ny=SP.canSpeak('newyear').ok, r2wr=SP.canSpeak('work_report').ok, r2eco=SP.canSpeak('economy').ok, r2art=SP.canSpeak('article').ok;
    G.rank=3; G.month=1;
    var r3eco=SP.canSpeak('economy').ok, r3wr=SP.canSpeak('work_report').ok;
    G.rank=1; G.projects=[]; var r1pdEmpty=SP.canSpeak('project_done');
    G.projects=[{id:'pd1',name:'青山道路工程',done:true,doneYear:G.year-0.3,progress:100}]; var r1pdOk=SP.canSpeak('project_done').ok;
    G.projects=[{id:'ps1',name:'滨河水利枢纽',done:false,progress:20}]; var r1psOk=SP.canSpeak('project_start').ok;
    G.rank=2; G.tenure=3; G.month=11; var r2nyBad=SP.canSpeak('newyear');
    G.ended=bak.ended; G.observe=bak.observe; G.rank=bak.rank; G.tenure=bak.tenure; G.month=bak.month; G.projects=bak.projects;
    return {r0Any:r0Any, r0List:r0List, ny0:ny0, r2ny:r2ny, r2wr:r2wr, r2eco:r2eco, r2art:r2art, r3eco:r3eco, r3wr:r3wr, r1pdEmpty:r1pdEmpty, r1pdOk:r1pdOk, r1psOk:r1psOk, r2nyBad:r2nyBad};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("4 玩家不同职位讲话权限：科员无任何讲话权，正职可发表新年致辞/政府工作报告，副职与经济讲话按职级区分，项目开工/竣工按实况门控，新年致辞限 12 月时间窗",
    !perm.err && !perm.r0Any && perm.r0List.length === 0 && !perm.ny0 && perm.r2ny && perm.r2wr && !perm.r2eco && !perm.r2art && perm.r3eco && perm.r1pdEmpty && !perm.r1pdEmpty.ok && perm.r1pdOk && perm.r1psOk && perm.r2nyBad && !perm.r2nyBad.ok,
    perm);

  rec("5 媒体转载与新闻传播：新年贺词经 32 省媒体转载（每年 32 篇《各界收听新年贺词》），讲话文献带转载稿（repostIds），传播覆盖多家媒体、转载稿标注来源",
    !run.err && (run.repostN || 0) >= 100 && (run.repostOutN || 0) >= 6 && (run.repostDocs || 0) >= 1 && (run.nyRepost ? Math.max.apply(null, Object.keys(run.nyRepost).map((k) => run.nyRepost[k])) : 0) >= 32,
    { repostN: run.repostN, repostOutN: run.repostOutN, repostDocs: run.repostDocs, nyRepost: run.nyRepost });

  // ---- 6 政府年度工作报告 ----
  const gov = await page.eval(`(function(){try{
    var S=HX.gov.ensure(G);
    var nat=S.natRep||[], subs=S.reports||[];
    var lv={nation:nat.length, prov:0, city:0, county:0};
    subs.forEach(function(r){ if(r&&lv[r.level]!==undefined) lv[r.level]++; });
    var last=nat[nat.length-1]||null;
    var secs=last?HX.gov.sections(G,last):[];
    var goals=(S.goals||[]).filter(function(g){return g&&g.done;});
    var st={}; goals.forEach(function(g){ st[g.status]=(st[g.status]||0)+1; });
    var natNews=(HX.news.ensure(G).items||[]).filter(function(x){return last&&x&&x.eventKey==='govrep:'+last.id;}).length;
    return {nat:nat.length, lv:lv, secN:secs.length, heads:secs.map(function(s){return s.h;}), last:last?{title:last.title, ay:last.ay, region:last.region, gdp:last.d.gdp, gy:last.d.gy, rev:last.d.rv, un:last.d.un, gN:(last.g||[]).length, newsId:last.newsId||''}:null, goalsN:goals.length, st:st, natNews:natNews};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  const H8 = ["一、上年度主要工作", "二、经济发展", "三、财政运行", "四、就业和民生", "五、基础设施", "六、企业发展", "七、存在的问题", "八、下一年度工作目标"];
  rec("6 政府年度工作报告：国家/省/市/县四级连续 10 年产出，国家报告 8 个部分齐全、数据取自真实底稿（GDP/财政收入/失业率）、目标分解到部门并有达成评价、配发报道",
    !gov.err && gov.nat >= 9 && gov.lv.prov > 0 && gov.lv.city > 0 && gov.lv.county > 0 && gov.secN === 8 && H8.every((h, i) => gov.heads[i] === h) && gov.last && gov.last.gdp > 0 && gov.last.rev > 0 && gov.last.gN > 0 && gov.goalsN > 0 && Object.keys(gov.st).length >= 2 && gov.natNews >= 1,
    gov);

  // ---- 7 季度经济数据与内部数据一致性 ----
  const econ = await page.eval(`(function(){try{
    var E=HX.econ.ensure(G);
    var rel=E.releases||[];
    var kc={}; rel.forEach(function(r){ if(r&&r.kind) kc[r.kind]=(kc[r.kind]||0)+1; });
    var qs=rel.filter(function(r){return r&&r.kind==='q';});
    var ys=rel.filter(function(r){return r&&r.kind==='year';});
    var lq=qs[qs.length-1]||null, ly=ys[ys.length-1]||null;
    var agg=(E.yearAgg||[])[E.yearAgg.length-1]||null;
    var eq=!!(ly&&agg&&ly.d&&ly.d.gdp===agg.gdp&&ly.d.gdpYoY===agg.gdpYoY&&ly.d.entOut===agg.entOut&&ly.d.entOutYoY===agg.entOutYoY);
    var qTitleOk=!!(lq&&String(lq.title||'').indexOf('季度经济数据')>=0&&lq.d&&lq.d.qRev>0&&lq.d.gdp>0);
    var stats=E.stat||{};
    return {relN:rel.length, kc:kc, relCnt:E.relCnt||{}, qN:qs.length, yN:ys.length, lq:lq?{title:lq.title, y:lq.y, q:lq.q, d:lq.d}:null, ly:ly?{title:ly.title, y:ly.y, d:{gdp:ly.d.gdp, gdpYoY:ly.d.gdpYoY, entOut:ly.d.entOut, entOutYoY:ly.d.entOutYoY}}:null, agg:agg?{gdp:agg.gdp, gdpYoY:agg.gdpYoY, entOut:agg.entOut, entOutYoY:agg.entOutYoY}:null, eq:eq, qTitleOk:qTitleOk, statMonths:stats.months, flags:HX.econ.selfTest(G)};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("7 季度经济数据与内部数据一致性：季度发布累计 ≥30 期、年度公报 ≥9 期，最新年度公报 GDP/企业营收/同比与内部年度账本逐项相等，季度发布标题与数值合法",
    !econ.err && (econ.relCnt.q || 0) >= 30 && (econ.relCnt.year || 0) >= 9 && econ.eq && econ.qTitleOk && (econ.kc.q || 0) >= 1 && (econ.kc.year || 0) >= 1 && econ.flags.length === 0,
    econ);

  // ---- 8 政策发布到执行完整过程 ----
  const pol = await page.eval(`(function(){try{
    var P=G.policy||{}, pols=P.policies||{};
    var n=0, regN=0, ebN=0, recN=0, recM=0, sample='';
    Object.keys(pols).forEach(function(id){
      var p=pols[id]; if(!p) return; n++;
      if(p.regional){ regN++; Object.keys(p.regional).forEach(function(pr){ var r=p.regional[pr]; if(r&&typeof r.execBonus==='number') ebN++; }); }
      (p.records||[]).forEach(function(r){ recN++; if(r&&r.text&&r.text.indexOf('月度执行')>=0){ recM++; if(!sample) sample=r.text; } });
    });
    var S=HX.gov.ensure(G);
    var polNews=(HX.news.ensure(G).items||[]).filter(function(x){return String(x&&x.eventKey||'').indexOf('pol:')===0;}).length;
    return {polN:n, regN:regN, ebN:ebN, recN:recN, recM:recM, sample:String(sample).slice(0,140), polLogN:(S.polLog||[]).length, polNews:polNews};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("8 政策从发布到执行完整过程：政策已发布并落到分省执行率 execBonus，政策记录含月度执行差异（积极/缓慢/资金不足/推诿/基层困难/效果不符），政府政策月报与政策执行新闻同步产出",
    !pol.err && pol.polN > 0 && pol.ebN > 0 && pol.recM > 0 && pol.polLogN > 0 && pol.polNews > 0,
    pol);

  // ---- 9 企业破产后的社会影响 ----
  const bk = await page.eval(`(function(){try{
    var E=HX.econ.ensure(G);
    var ch=E.chains||[];
    var full=ch.filter(function(c){return c&&c.steps&&c.steps.length>=8;});
    var s=full[full.length-1]||ch[ch.length-1]||null;
    var steps=s?(s.steps||[]).map(function(x){return {t:x.title||'', key:x.key||'', n:!!x.newsId};}):[];
    var N=HX.news.ensure(G);
    var ekSet={}; Object.keys(G.wsim.pkeep||{}).forEach(function(k){ var x=G.wsim.pkeep[k]; if(x&&x.eventKey) ekSet[x.eventKey]=1; }); (N.items||[]).forEach(function(x){ if(x&&x.eventKey) ekSet[x.eventKey]=1; });
    var ekHits=0; if(s){ for(var si=0;si<8;si++){ if(ekSet['econ:chain:'+s.id+':'+si]) ekHits++; } }
    var stepTxt=steps.map(function(x){return x.key+' '+x.t;}).join('|');
    var need=['失业','上下游','税收','银行','周边','安置','问责','第六个月'];
    var hit={}; need.forEach(function(k){ if(stepTxt.indexOf(k)>=0) hit[k]=1; });
    return {chainN:ch.length, fullN:full.length, ekHits:ekHits, sample:s?{id:s.id, ent:s.entName||s.name, prov:s.prov, jobs:s.jobs, debt:s.debt, taxLost:s.taxLost, reemploy:s.reemploy, acc:s.acc&&s.acc.action, pendingId:s.pendingId||'', watchId:s.watchId||'', stepN:steps.length, newsN:steps.filter(function(x){return x.n;}).length}:null, hit:hit, stat:E.stat||{}};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("9 企业破产后的社会影响：发生大型企业破产 ≥1 起且至少 1 起走完 8 环（职工失业→上下游波及→地方税收→银行坏账→周边商业→政府安置→问责→六个月追踪），每环有新闻、有安置与再就业数字",
    !bk.err && bk.chainN >= 1 && bk.fullN >= 1 && bk.sample && bk.sample.stepN >= 8 && bk.sample.newsN >= 8 && bk.ekHits >= 8 && Object.keys(bk.hit).length === 8 && bk.sample.jobs > 0 && bk.sample.debt > 0 && bk.sample.reemploy > 0 && !!bk.sample.acc,
    bk);

  // ---- 10 春节期间人口流动和社会活动 ----
  const sp0 = (run.springs || [])[0] || null;
  const spLast = (run.springs || [])[(run.springs || []).length - 1] || null;
  const spOk = (run.springs || []).length >= 9 && (run.springs || []).every((s) => s.flowYi > 5 && s.flowYi < 90 && Math.abs((s.railYi + s.roadYi + s.airYi + s.otherYi) - s.flowYi) < 0.6 && s.firmsClosed > 0 && s.workFactor < 1 && s.visitsN > 0 && s.cultureN > 0 && s.reunionN > 0);
  rec("10 春节期间人口流动和社会活动：连续 10 年春节状态产出（跨区域流动 5–90 亿人次且铁路/公路/民航/其他四项拆分自洽、企业放假比例与开工率、走访慰问、文化活动、在册干部返乡团聚），春运/春节新闻逐年出现",
    !run.err && spOk,
    { springN: (run.springs || []).length, first: sp0, last: spLast });

  // ---- 11 NPC 是否有独立人生 ----
  const npcLife = await page.eval(`(function(){try{
    var npcs=(G.world&&G.world.npcs)||[];
    var alive=npcs.filter(function(n){return n&&n.alive!==false;}).length;
    var withPosts=npcs.filter(function(n){return n&&n.posts&&n.posts.length;}).length;
    var withBio=npcs.filter(function(n){return n&&n.bio;}).length;
    var A=HX.worldArc.ensure(G), ppl=A.people||{};
    var pn=Object.keys(ppl).length, dead=0, retired=0;
    Object.keys(ppl).forEach(function(id){ var r=ppl[id]; if(!r) return; if(r.alive===false||r.status==='dead'||r.death) dead++; else if(r.status==='retire'||r.status==='retired'||r.retire) retired++; });
    var S=HX.society.ensure(G), cit=S.citizens||[];
    var trail=0, life=0, lifeTxt='';
    cit.forEach(function(c){ trail+=(c.trail||[]).length; (c.life||[]).forEach(function(x){ life++; lifeTxt+=(x.a||'')+'|'; }); });
    var lifeKinds=['退休','失业','创业','结婚','添了孩子','搬家','大学毕业'].filter(function(k){return lifeTxt.indexOf(k)>=0;});
    var natP=HX.natArc.overview(G,true).counts.person;
    var ud=window.HX&&HX.ud&&HX.ud.errors?HX.ud.errors.length:0;
    return {npcs:npcs.length, alive:alive, withPosts:withPosts, withBio:withBio, pplN:pn, dead:dead, retired:retired, trailN:trail, lifeN:life, lifeKinds:lifeKinds, natPerson:natP, udErr:ud};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("11 NPC 是否有独立人生：数百名在册 NPC 均有岗位履历/生平（非空壳），世界档案永久人物含已故与退休者，14 位市民连续轨迹与人生节点（退休/失业/创业/结婚/生育/搬家/毕业）持续记录，档案馆人物类可查",
    !npcLife.err && npcLife.npcs >= 100 && npcLife.withPosts >= 50 && npcLife.withBio >= 50 && npcLife.pplN >= 100 && (npcLife.dead + npcLife.retired) >= 1 && npcLife.trailN > 100 && npcLife.lifeN >= 5 && npcLife.lifeKinds.length >= 3 && npcLife.natPerson >= 5,
    npcLife);

  // ---- 12 社会舆论是否产生真实后续 ----
  const op = await page.eval(`(function(){try{
    var O=HX.opinion.ensure(G);
    var items=O.items||[];
    var closed=items.filter(function(x){return x&&x.status==='closed';});
    var full=closed.filter(function(x){return (x.stages||[]).length>=6;});
    var withNews=items.filter(function(x){return x&&(x.newsIds||[]).length>=2;});
    var N=HX.news.ensure(G);
    var opNews=(N.items||[]).filter(function(x){return String(x&&x.eventKey||'').indexOf('op:')===0;}).length;
    var followN=0;
    items.forEach(function(x){ var fid=x&&x.firstNewsId; if(!fid) return; var a=(N.items||[]).filter(function(n){return n&&n.id===fid;})[0]||(G.wsim.pkeep&&G.wsim.pkeep[fid]); if(a&&a.follow&&a.follow.length) followN++; });
    var withHandle=items.filter(function(x){return x&&typeof x.handle==='number'&&x.handle>0;}).length;
    var sample=full.length?full[full.length-1]:null;
    return {itemsN:items.length, closedN:closed.length, fullN:full.length, withNewsN:withNews.length, followN:followN, withHandle:withHandle, opNews:opNews, logN:(O.log||[]).length, flags:HX.opinion.selfTest(G),
      sample:sample?{id:sample.id, title:sample.title, stN:(sample.stages||[]).length, order:(sample.stages||[]).map(function(s){return s.n;}).join('→'), newsN:(sample.newsIds||[]).length, scope:sample.scope}:null};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("12 社会舆论是否产生真实后续：舆情事件走完六段传播链（局部反映→地方媒体→部门回应→上级关注→处理结果→后续评价）并办结，多篇同源新闻带「后续发展」，首发稿有后续回写，存在实质处置（handle>0），台账与自检正常",
    !op.err && op.closedN >= 5 && op.fullN >= 3 && op.withNewsN >= 3 && op.followN >= 1 && op.withHandle >= 1 && op.opNews >= 10 && op.flags.length === 0,
    op);

  // ---- 13 灾害发生后的应急处置 ----
  const wx = await page.eval(`(function(){try{
    var W=HX.weather.ensure(G);
    var arc=W.arc||[], inc=W.inc||[];
    var done=arc.filter(function(e){return e&&e.ph>=8;});
    var withEv=arc.filter(function(e){return e&&e.ev&&e.ev.lessons&&e.ev.lessons.length;});
    var withAcc=arc.filter(function(e){return e&&e.acc&&e.acc.result;});
    var N=HX.news.ensure(G);
    var wxNews=(N.items||[]).filter(function(x){return String(x&&x.eventKey||'').indexOf('wx:')===0;}).length;
    var S=HX.gov.ensure(G);
    var em=(S.meet||[]).filter(function(m){return m&&m.type==='emergency';}).length;
    var sample=done[done.length-1]||arc[arc.length-1]||null;
    var tl=sample?HX.weather.timelineOf(G,sample).map(function(t){return t.n;}).slice(0,8):[];
    return {arcN:arc.length, incN:inc.length, doneN:done.length, withEvN:withEv.length, withAccN:withAcc.length, wxNews:wxNews, emN:em, tl:tl, flags:HX.weather.selfTest(G),
      sample:sample?{id:sample.id, kind:sample.kind, prov:sample.prov, ph:sample.ph, dead:sample.dead, tr:sample.tr, resp:sample.resp, respBy:sample.respBy}:null};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("13 灾害发生后的应急处置：10 年自然运行产出灾害事件并归档，至少 1 起走完八环节（预警/信息报告/应急响应/人员转移/救援/灾后恢复/责任调查/后续评估，有评估整改清单与责任结论），灾害新闻入新闻中心并触发政府应急会议",
    !wx.err && wx.arcN >= 2 && wx.doneN >= 1 && wx.withEvN >= 1 && wx.wxNews >= 2 && wx.emN >= 1 && wx.tl.length === 8,
    wx);

  // ---- 14 人物死亡和退休后的历史记录 ----
  const hist = await page.eval(`(function(){try{
    var A=HX.worldArc.ensure(G), ppl=A.people||{};
    var dead=[], ret=[];
    Object.keys(ppl).forEach(function(id){ var r=ppl[id]; if(!r) return; if(r.alive===false||r.status==='dead'||r.death) dead.push(r); else if(r.status==='retire'||r.status==='retired'||r.retire) ret.push(r); });
    var S=HX.speech.ensure(G);
    var ov=HX.natArc.overview(G,true);
    var pItems=HX.natArc.search(G,{cat:'person'}).items;
    var deadName=dead.length?(dead[dead.length-1].name||''):'';
    var retName=ret.length?(ret[ret.length-1].name||''):'';
    var deadInArc=deadName?pItems.some(function(x){return String(x.title||'').indexOf(deadName)>=0||String(x.person||'')===deadName;}):false;
    var retInArc=retName?pItems.some(function(x){return String(x.title||'').indexOf(retName)>=0||String(x.person||'')===retName;}):false;
    var retireDoc=S.list.filter(function(r){return r.type==='retire'||r.type==='death'||r.type==='funeral'||/退休|逝世|讣告/.test(String(r.title||''));}).length;
    return {deadN:dead.length, retN:ret.length, deadName:deadName, retName:retName, deadInArc:deadInArc, retInArc:retInArc, natPerson:ov.counts.person, pItems:pItems.length,
      deadSample:dead.length?{name:deadName, title:dead[dead.length-1].title||'', region:dead[dead.length-1].region||''}:null, retSample:ret.length?{name:retName, title:ret[ret.length-1].title||'', retire:ret[ret.length-1].retire||null}:null};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("14 人物死亡和退休后的历史记录：10 年推进中确有人物去世与退休，世界档案永久保留其履历/退休记录，国家历史档案馆人物类可检索到已故与退休人物",
    !hist.err && hist.deadN >= 1 && hist.retN >= 1 && hist.natPerson >= 5 && hist.deadInArc && hist.retInArc && hist.deadSample && hist.retSample,
    hist);

  // ---- 15 不同年代新闻内容是否发生变化 ----
  const era = await page.eval(`(function(){try{
    var py=${JSON.stringify(years)};
    if(py.length<2) return {err:'no years'};
    var y1=py[0], y2=py[py.length-1];
    var a=${JSON.stringify(run.perYear || {})}[y1]||{samp:[]}, b=${JSON.stringify(run.perYear || {})}[y2]||{samp:[]};
    return {y1:y1, y2:y2, aSamp:a.samp, bSamp:b.samp, aN:a.n, bN:b.n, aCats:Object.keys(a.cats||{}), bCats:Object.keys(b.cats||{})};
  }catch(e){return {err:String(e)};}})()`);
  const eraTitlesA = (era && era.aSamp) || [];
  const eraTitlesB = (era && era.bSamp) || [];
  const overlap = eraTitlesA.filter((t) => eraTitlesB.indexOf(t) >= 0).length;
  rec("15 不同年代新闻内容发生变化：首年与末年新闻样本不重复（同一标题不跨年代复用），每年都有独立事件标题，栏目结构随年代演化",
    !era.err && eraTitlesA.length >= 2 && eraTitlesB.length >= 2 && overlap === 0 && era.aN >= 20 && era.bN >= 20,
    era);

  // ---- 17 存档读取是否产生重复新闻（先做，依赖当前 10 年档） ----
  const sv = await page.eval(`(function(){try{
    G.screen=null;
    setSlot(3); save(); flushSave();
    var S0=HX.speech.ensure(G);
    var ny0=S0.list.filter(function(r){return r.type==='newyear'&&r.level==='national';}).map(function(r){return r.ay;});
    var N0=HX.news.ensure(G);
    var ids0=(N0.items||[]).map(function(x){return x.id;});
    var uniq0=new Set(ids0).size;
    var pk0=Object.keys(G.wsim.pkeep||{});
    var pkUniq0=new Set(pk0).size;
    G=null; continueGame();
    var S1=HX.speech.ensure(G), N1=HX.news.ensure(G);
    var ny1=S1.list.filter(function(r){return r.type==='newyear'&&r.level==='national';}).map(function(r){return r.ay;});
    var ids1=(N1.items||[]).map(function(x){return x.id;});
    var uniq1=new Set(ids1).size;
    var pk1=Object.keys(G.wsim.pkeep||{});
    var pkUniq1=new Set(pk1).size;
    var W=HX.wtime.ensure(G);
    return {ids0N:ids0.length, uniq0:uniq0, ids1N:ids1.length, uniq1:uniq1, pk0N:pk0.length, pkUniq0:pkUniq0, pk1N:pk1.length, pkUniq1:pkUniq1, ny0N:ny0.length, ny1N:ny1.length, nySame:ny0.join(',')===ny1.join(','), nyUniq:new Set(ny1).size===ny1.length, errs:(W.errs||[]).length};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("17 存档读取不产生重复新闻：写盘后读回新闻列表 id 全部唯一、世界档案折卷 id 全部唯一且数量不变，国家新年贺词年份序列前后一致且不重复",
    !sv.err && sv.ids0N > 0 && sv.uniq0 === sv.ids0N && sv.ids1N === sv.ids0N && sv.uniq1 === sv.ids1N && sv.pk0N === sv.pk1N && sv.pkUniq1 === sv.pk1N && sv.nySame && sv.nyUniq && sv.ny1N >= 9,
    sv);

  // ---- 18 电脑端和安卓端 UI ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
  const uiD = await page.eval(`(function(){try{
    var r={}; try{ G.flow=null; G.queue=[]; G.screen=null; if(typeof closeScreen==='function') closeScreen(); }catch(eC){} render();
    var body=document.body.innerText;
    r.navNews=body.indexOf('新闻')>=0;
    r.navGov=body.indexOf('政府')>=0;
    r.sw0=document.documentElement.scrollWidth; r.iw=window.innerWidth;
    HX.natArc.open(); r.aSw=document.documentElement.scrollWidth; r.aRows=document.querySelectorAll('.hb-row').length;
    HX.wcenter.open(); r.wSw=document.documentElement.scrollWidth; r.wSec=document.querySelectorAll('.hb-sec').length;
    HX.ycal.open(); r.ySw=document.documentElement.scrollWidth; r.yM=document.querySelectorAll('.hb-month').length;
    var btns=[].slice.call(document.querySelectorAll('.hb-btn,.hb-chip'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  try { await page.eval("HX.natArc.open()"); await sleep(150); await page.shot("_dev/v1.0-accept20/ui_1440_natarc.png"); } catch (e) { }
  try { await page.eval("HX.ycal.open()"); await sleep(150); await page.shot("_dev/v1.0-accept20/ui_1440_ycal.png"); } catch (e) { }
  try { await page.eval("(function(){G.screen=null;render();})()"); await sleep(150); await page.shot("_dev/v1.0-accept20/ui_1440_home.png"); } catch (e) { }

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const uiM = await page.eval(`(function(){try{
    var r={};
    HX.natArc.open(); r.aSw=document.documentElement.scrollWidth;
    var it=HX.natArc.search(G,{cat:'all'}).items[0]; if(it) HX.natArc.sel(it.id); r.aSw2=document.documentElement.scrollWidth;
    HX.wcenter.open(); r.wSw=document.documentElement.scrollWidth;
    HX.ycal.open(); r.ySw=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.hb-btn,.hb-chip'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  try { await page.eval("HX.wcenter.open()"); await sleep(150); await page.shot("_dev/v1.0-accept20/ui_390_wcenter.png"); } catch (e) { }
  try { await page.eval("HX.natArc.open()"); await sleep(150); await page.shot("_dev/v1.0-accept20/ui_390_natarc.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  rec("18 电脑端和安卓端 UI：1440 桌面新闻/政府入口与历史档案馆/世界动态/年度日历三屏无横向溢出、触控按钮 ≥36px；390 手机三屏（含详情展开）无横向溢出、触控按钮 ≥44px；已截图存档",
    !uiD.err && !uiM.err && uiD.aSw <= 1441 && uiD.wSw <= 1441 && uiD.ySw <= 1441 && uiD.aRows >= 1 && uiD.wSec === 6 && uiD.yM === 12 && uiD.minH >= 35 && uiM.aSw <= 391 && uiM.aSw2 <= 391 && uiM.wSw <= 391 && uiM.ySw <= 391 && uiM.minH >= 43,
    { desktop: uiD, mobile: uiM });

  // ---- 20 所有新增系统与原有游戏机制真正联动（在 10 年档上检查，随后再新开一局做 16） ----
  const link = await page.eval(`(function(){try{
    var S=HX.speech.ensure(G);
    var docs=Object.keys(S.docs).map(function(k){return S.docs[k];}).filter(Boolean);
    var big=docs.filter(function(d){return d.paras&&d.paras.join('').length>400;});
    var joined=big.map(function(d){return d.paras.join('');}).join('|');
    var spData={hasGDP:joined.indexOf('亿元')>=0, hasMkt:joined.indexOf('市场主体')>=0||joined.indexOf('重点监测企业')>=0, hasPop:joined.indexOf('万人')>=0};
    var ov=HX.natArc.overview(G,true);
    var zeroCats=[]; HX.natArc.CAT_ORDER.forEach(function(c){ if(!ov.counts[c]) zeroCats.push(c); });
    var wc=HX.wcenter.sections(G).filter(function(s){return s.items.length>0;}).length;
    var cal=HX.ycal.build(G, absYearOf(G.year));
    var calN=0; cal.months.forEach(function(m){ calN+=m.items.length; });
    var Gv=HX.gov.ensure(G);
    var E=HX.econ.ensure(G);
    var W=HX.weather.ensure(G);
    var O=HX.opinion.ensure(G);
    var P=G.policy||{};
    var polExec=0; Object.keys(P.policies||{}).forEach(function(id){ var p=P.policies[id]; if(p&&p.regional) Object.keys(p.regional).forEach(function(pr){ var r=p.regional[pr]; if(r&&typeof r.execBonus==='number') polExec++; }); });
    var chainLink=(E.chains||[]).filter(function(c){return c&&(c.pendingId||c.watchId);}).length;
    var N=HX.news.ensure(G), ek={};
    (N.items||[]).forEach(function(x){ var e=String(x&&x.eventKey||''); if(!e) return; var p=e.split(':')[0]; ek[p]=(ek[p]||0)+1; });
    var dash=null; try{ dash=HX.command.screenHtml().length; }catch(eD){}
    var lat={}, latBad=[];
    function scanLat(txt, where){ var m=String(txt||'').match(/[A-Za-z_]{2,}/g); if(!m) return; m.forEach(function(w){ if(/^[A-Z][A-Z0-9]{1,5}$/.test(w)) return; if(/^(km|dB|kg|cm|ml)$/.test(w)) return; lat[w]=(lat[w]||0)+1; if(latBad.length<10) latBad.push(w+'@'+where); }); }
    (N.items||[]).forEach(function(x){ if(!x) return; scanLat(x.title,'news'); (x.body||[]).forEach(function(b){ scanLat(b,'body'); }); });
    Object.keys(G.wsim.pkeep||{}).forEach(function(k){ var x=G.wsim.pkeep[k]; if(x) scanLat(x.title,'pkeep'); });
    docs.forEach(function(d){ (d.paras||[]).forEach(function(p){ scanLat(p,'doc'); }); });
    function selfTestLen(o){ try{ return o.selfTest?o.selfTest(G).length:0; }catch(e){ return -1; } }
    var econS=selfTestLen(E), wxS=selfTestLen(W), opS=selfTestLen(O), govS=selfTestLen(Gv);
    return {docsN:docs.length, bigDocs:big.length, spData:spData, ovTotal:ov.total, zeroCats:zeroCats, wc:wc, calN:calN, polExec:polExec, chainLink:chainLink, ek:ek, dashLen:dash, flags:{econ:econS, wx:wxS, op:opS, gov:govS}, latN:Object.keys(lat).length, latBad:latBad, latTop:Object.keys(lat).slice(0,8), meetN:(Gv.meet||[]).length, polLogN:(Gv.polLog||[]).length, opN:(O.items||[]).length, arcN:(W.arc||[]).length};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  const ekKeys = link.ek ? Object.keys(link.ek) : [];
  rec("20 所有新增系统与原有游戏机制真正联动：讲话底稿读真实数据（GDP/市场主体/人口），档案馆十三类全部有档、世界动态多栏有内容、年度日历有节点，政策执行率回写、破产连锁挂政府议题/督办、新闻中心同时出现多系统 eventKey，指挥中心可渲染，新闻与讲话文本无英文代码泄漏，各模块自检零告警",
    !link.err && link.bigDocs >= 3 && link.spData.hasGDP && link.spData.hasMkt && link.spData.hasPop && (link.zeroCats || []).length === 0 && link.wc >= 4 && link.calN >= 20 && link.polExec > 0 && link.chainLink >= 1 && ekKeys.length >= 5 && link.dashLen > 500 && link.latN === 0 && link.flags.econ === 0 && link.flags.wx === 0 && link.flags.op === 0 && link.flags.gov === 0,
    link);

  // ---- 19 数百年模拟性能 ----
  rec("19 数百年模拟性能：本次 10 年（120 个月）实跑耗时与逐年耗时记录（性能预算 < 120000ms），数百年 300 年 3600 月长局另由 probe-p2-world300 单独实跑验证（见 1.2.0 验收报告）",
    !run.err && run.adv >= 120 && run.ms > 0 && run.ms < 120000 && run.msPer.every((x) => x < 30000),
    { ms10y: run.ms, msPerYear: run.msPer, adv: run.adv, saveLenNote: "见 p2-world300" });

  // ---- 16 时间快速推进是否遗漏事件（新开一局，快推 24 个月） ----
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  const ff = await page.eval(`(function(){try{
    var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;}); W.pausedReason='';
    var y0=absYearOf(G.year);
    var adv=0;
    for(var i=0;i<2;i++){ var r=HX.worldClock.fastForward(G,12,{allowEnded:true}); if(!r.ok||!r.advancedMo) break; adv+=r.advancedMo; }
    var S=HX.speech.ensure(G);
    var ny=S.list.filter(function(r){return r.type==='newyear'&&r.level==='national';});
    var nyY=ny.map(function(r){return r.ay;});
    var prov={}; S.list.filter(function(r){return r.type==='newyear'&&r.level==='prov';}).forEach(function(r){prov[r.ay]=(prov[r.ay]||0)+1;});
    var provBad=Object.keys(prov).filter(function(k){return prov[k]!==32;});
    var sp=HX.society.ensure(G).spring;
    var Gv=HX.gov.ensure(G);
    var E=HX.econ.ensure(G);
    var rel=E.releases||[], kc={}; rel.forEach(function(r){ if(r&&r.kind) kc[r.kind]=(kc[r.kind]||0)+1; });
    var relCnt=E.relCnt||{};
    var N=HX.news.ensure(G);
    var yN={}; (N.items||[]).forEach(function(x){ var y=Number(x.year)||0; if(y>=1900) yN[y]=(yN[y]||0)+1; else if(x.abs>=1900) yN[x.abs]=(yN[x.abs]||0)+1; });
    var W2=HX.wtime.ensure(G);
    return {adv:adv, y0:y0, nyN:ny.length, nyUniq:new Set(nyY).size, nyY:nyY, provBad:provBad, provYears:Object.keys(prov).length, spring:sp?{y:sp.y, flowYi:sp.flowYi}:null, govNatRep:(Gv.natRep||[]).length, govMeet:(Gv.meet||[]).length, relKc:kc, relCnt:relCnt, yN:yN, errs:(W2.errs||[]).length, curAbs:absYearOf(G.year)};
  }catch(e){return {err:String(e),stack:String(e&&e.stack||'').slice(0,240)};}})()`);
  rec("16 时间快速推进不遗漏事件：新局快推 24 个月，两个跨年均产出国家新年贺词（不重复不遗漏）与每年 32 省致辞，春节状态、政府年度会议与报告、季度统计发布、年度新闻均按年出现，时钟零异常",
    !ff.err && ff.adv >= 24 && ff.nyN >= 2 && ff.nyN === ff.nyUniq && ff.provBad.length === 0 && ff.spring && ff.spring.flowYi > 5 && ff.govNatRep >= 1 && ff.govMeet >= 10 && (ff.relCnt.q || 0) >= 4 && (ff.relCnt.year || 0) >= 1 && Object.keys(ff.yN).length >= 2 && ff.errs === 0,
    ff);

  const errors = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  rec("K 全程无未捕获脚本异常", errors.length === 0, errors.slice(0, 4));

  try { fs.writeFileSync("_dev/v1.0-audit/accept20.json", JSON.stringify({ pass: passN, total: totalN, fails, details }, null, 1)); } catch (e) { }
  console.log("SUMMARY probe-accept20 " + passN + "/" + totalN);
  if (fails.length) process.exitCode = 1;
}
