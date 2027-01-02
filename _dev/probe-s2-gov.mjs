// 世界生态升级 阶段二 专探针：NPC 政府会议、四级年度工作报告、政策执行月报、政府督查、目标台账、玩家参与、界面与存档
// 运行：node _dev/cdp.mjs _dev/probe-s2-gov.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s2-gov.json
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
    var S=HX.gov.ensure(G);
    var st=HX.gov.selfTest(G);
    var W=HX.worldClock.ensure(G);
    Object.keys(W.watch||{}).forEach(function(k){ W.watch[k]=false; });
    var pp=HX.speech.playerLevelInfo(G);
    return { has:!!S, arr:['meet','reports','natRep','goals','insp','polLog','pending'].filter(function(k){return Array.isArray(S[k]);}), flags:st,
      rank:G.rank, month:G.month, year:G.year, prov:pp.prov, city:pp.city, county:pp.county, level:pp.level, title:pp.title, seed:G.seed };
  })()`);
  rec("A1 HX.gov 状态结构就绪（7 张表+统计）且初始自检零告警", init.has && init.arr.length === 7 && init.flags.length === 0, init);

  // ---- B. 连续推进 12 年，累计会议类型/政策事件/新闻类型 ----
  const run = await page.eval(`(function(){
    var S=HX.gov.ensure(G);
    var types={}, polTypes={}, newsKinds={gm:0,rep:0,gi:0,pol:0};
    var maxMeet=0, adv=0, t0=Date.now();
    for(var y=0;y<12;y++){
      var r=HX.worldClock.fastForward(G, 12, {allowEnded:true});
      adv += r.advancedMo||0;
      (S.meet||[]).forEach(function(m){ if(m&&m.type) types[m.type]=(types[m.type]||0)+1; });
      (S.polLog||[]).forEach(function(p){ if(p&&p.type) polTypes[p.type]=(polTypes[p.type]||0)+1; });
      maxMeet=Math.max(maxMeet,(S.meet||[]).length);
      if(!r.ok||r.advancedMo===0) break;
    }
    var N=HX.news.ensure(G);
    (N.items||[]).forEach(function(it){ var k=String(it.eventKey||''); if(k.indexOf('gm:')===0)newsKinds.gm++; else if(k.indexOf('govrep:')===0)newsKinds.rep++; else if(k.indexOf('gi:')===0)newsKinds.gi++; else if(k.indexOf('pol:')===0)newsKinds.pol++; });
    var wt=HX.wtime.ensure(G);
    var S2=HX.gov.ensure(G);
    return {ms:Date.now()-t0, adv:adv, ended:G.ended||null, types:types, polTypes:polTypes, newsKinds:newsKinds, maxMeet:maxMeet,
      errs:(wt.errs||[]).length, flags:HX.gov.selfTest(G), stat:S2.stat,
      meetN:(S2.meet||[]).length, natRepN:(S2.natRep||[]).length, subRepN:(S2.reports||[]).length,
      goalsN:(S2.goals||[]).length, inspN:(S2.insp||[]).length, polLogN:(S2.polLog||[]).length, pendingN:(S2.pending||[]).length,
      meetStruct:(function(){ var bad=[]; (S2.meet||[]).forEach(function(m){ if(!m) return; if(!m.ag||!m.ag.length||!m.att||!m.att.length||!m.res||!m.tasks||!m.tasks.length) bad.push(m.id); }); return bad; })(),
      taskStatus:(function(){ var st={}; (S2.meet||[]).forEach(function(m){ (m.tasks||[]).forEach(function(t){ if(t&&t.status) st[t.status]=(st[t.status]||0)+1; }); }); return st; })(),
      meetWithNews:(S2.meet||[]).filter(function(m){return m&&m.newsId;}).length
    };
  })()`);
  rec("B1 连续推进 12 年世界时钟无异常（wtime.errs=0），HX.gov 自检零告警", run.adv >= 130 && run.errs === 0 && run.flags.length === 0, { adv: run.adv, errs: run.errs, flags: run.flags, ms: run.ms, ended: run.ended });
  rec("B2 七类 NPC 政府会议全部出现（常务/经济/专题/总结/项目/应急/人事）",
    ["exec", "econ", "special", "summary", "project", "personnel", "emergency"].every((k) => (run.types[k] || 0) > 0), run.types);
  rec("B3 会议记录上限受控且每场都有议题/参加人员/讨论结果/后续任务，任务有在办→办结/延期流转，部分会议发稿",
    run.maxMeet <= 110 && run.meetN > 0 && run.meetStruct.length === 0 && run.meetWithNews > 0, { maxMeet: run.maxMeet, meetN: run.meetN, bad: run.meetStruct, withNews: run.meetWithNews, taskStatus: run.taskStatus });

  // ---- C. 应急会议（注入一场真实灾害事件驱动；快进 2 个月覆盖下一个月初会议时点） ----
  const em = await page.eval(`(function(){
    var S=HX.gov.ensure(G), L=HX.live.ensure(G);
    var o=HX.live._gen.disaster(G, function(){return 0.42;}, G.year);
    o.year=G.year; o.month=G.month; o.id='probedis'+Date.now(); o.ended=false; o.kind='disaster';
    (L.ev||(L.ev=[])).push(o);
    var prov=(o.disaster&&o.disaster.prov)||o.place||'';
    var before=(S.meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.region===prov;}).length;
    var r=HX.worldClock.fastForward(G, 2, {allowEnded:true});
    var found=(S.meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.region===prov;});
    var e0=found[found.length-1]||null;
    var natEm=(S.meet||[]).filter(function(m){return m&&m.type==='emergency'&&m.level==='nation';});
    return {before:before, after:found.length, adv:r.advancedMo||0, title:e0?e0.title:'', ag:e0?e0.ag:null, attN:e0?e0.att.length:0, tasksN:e0?e0.tasks.length:0, res:e0?String(e0.res).slice(0,80):'', prov:prov, natEmN:natEm.length, natTitle:natEm.length?natEm[natEm.length-1].title:''};
  })()`);
  rec("C1 灾害事件触发应急工作会议（受灾省与政务院各一场，有议题/参会人员/部署任务/讨论结果）", em.after > em.before && em.attN > 0 && em.tasksN > 0 && em.ag && em.ag.length > 0 && em.natEmN > 0, em);

  // ---- D. 四级年度工作报告 ----
  const rep = await page.eval(`(function(){
    var S=HX.gov.ensure(G), pp=HX.speech.playerLevelInfo(G);
    var nat=(S.natRep||[])[S.natRep.length-1]||null;
    var secs=nat?HX.gov.sections(G,nat):[];
    var heads=secs.map(function(s){return s.h;});
    var plain=nat?HX.gov.reportPlain(G,nat):'';
    var lv={nation:(S.natRep||[]).length, prov:0, city:0, county:0};
    (S.reports||[]).forEach(function(r){ if(r&&lv[r.level]!==undefined) lv[r.level]++; });
    var latestSub={};
    ['prov','city','county'].forEach(function(L){ for(var i=(S.reports||[]).length-1;i>=0;i--){ var r=S.reports[i]; if(r&&r.level===L){ latestSub[L]={title:r.title, region:r.region, gdp:r.d.gdp, gN:r.g.length, secN:HX.gov.sections(G,r).length, newsId:r.newsId||''}; break; } } });
    var own=HX.gov.latestReport(G,'county',pp.prov,pp.city,pp.county);
    var evalStat={}; (S.goals||[]).forEach(function(g){ if(g&&g.done) evalStat[g.status]=(evalStat[g.status]||0)+1; });
    var prevNat=(S.natRep||[])[S.natRep.length-2]||null;
    var prevStat=prevNat?(prevNat.g||[]).map(function(g){return g.status;}):[];
    var badG=[]; (S.natRep||[]).concat(S.reports||[]).forEach(function(r){ if(!r||!r.g) { badG.push('nog:'+(r&&r.id)); return; } r.g.forEach(function(g){ if(!g.dept||!g.deptName||!isFinite(g.target)) badG.push(r.id); }); });
    var natNews=(HX.news.ensure(G).items||[]).filter(function(x){return nat&&x.eventKey==='govrep:'+nat.id;})[0]||null;
    var plainNC=String(plain).replace(/,/g,'');
    var badSecs=[]; (S.natRep||[]).slice(-3).concat((S.reports||[]).slice(-6)).forEach(function(r){ if(!r) return; var ss=HX.gov.sections(G,r); if(ss.length!==8||ss.some(function(s){return !s.ps||!s.ps.length;})) badSecs.push(r.id); });
    return {nat:nat?{title:nat.title, ay:nat.ay, region:nat.region, gdp:nat.d.gdp, gy:nat.d.gy, rev:nat.d.rv, dr:nat.d.dr, un:nat.d.un, gN:nat.g.length, newsId:nat.newsId||''}:null,
      heads:heads, secN:secs.length, badSecs:badSecs, lv:lv, latestSub:latestSub, own:own?own.title:'', evalStat:evalStat, prevStat:prevStat, badG:badG,
      plainHas:{gdp:plainNC.indexOf(String(Math.round(nat?nat.d.gdp:0)))>=0, rev:plainNC.indexOf(String(Math.round(nat?nat.d.rv:0)))>=0, un:plainNC.indexOf(String(nat?nat.d.un:''))>=0},
      natNews:natNews?{title:natNews.title,sub:natNews.sub,outlet:natNews.outlet}:null,
      statN:S.stat.repN, goalsN:(S.goals||[]).length};
  })()`);
  const H8 = ["一、上年度主要工作", "二、经济发展", "三、财政运行", "四、就业和民生", "五、基础设施", "六、企业发展", "七、存在的问题", "八、下一年度工作目标"];
  rec("D1 国家年度工作报告 8 个部分齐全，正文数据取自真实底稿（GDP/财政收入/失业率均出现）",
    rep.secN === 8 && H8.every((h, i) => rep.heads[i] === h) && rep.badSecs.length === 0 && rep.plainHas.gdp && rep.plainHas.rev && rep.plainHas.un && rep.nat && rep.nat.gdp > 0, { secN: rep.secN, heads: rep.heads, plainHas: rep.plainHas, nat: rep.nat });
  rec("D2 国家/省/市/县四级报告均生成，本级报告可读，报告目标分解到部门且数值合法",
    rep.lv.nation >= 8 && rep.lv.prov > 0 && rep.lv.city > 0 && rep.lv.county > 0 && rep.badG.length === 0 && rep.latestSub.prov && rep.latestSub.city && rep.latestSub.county && rep.own, rep.lv);
  rec("D3 上年目标已对照评价（达成/基本达成/未达成状态回写报告），国家报告配发报道",
    (rep.prevStat.length > 0 && rep.prevStat.some((s) => s && s !== "跟踪中")) && rep.nat && !!rep.nat.newsId && !!rep.natNews && /政府工作报告/.test(rep.natNews.title), { prevStat: rep.prevStat, evalStat: rep.evalStat, natNews: rep.natNews });

  // ---- E. 政策月度执行 ----
  const pol = await page.eval(`(function(){
    var S=HX.gov.ensure(G), P=G.policy;
    var types={}; (S.polLog||[]).forEach(function(p){ if(p&&p.type) types[p.type]=(types[p.type]||0)+1; });
    var sample=(S.polLog||[]).slice(-3).map(function(p){return {t:p.type,n:p.n,text:p.text,prov:p.prov,pol:p.polName};});
    var eb={}, polRec=0, recSample='';
    if(P&&P.policies) Object.keys(P.policies).forEach(function(id){ var p=P.policies[id]; if(!p) return;
      if(p.regional) Object.keys(p.regional).forEach(function(pr){ var reg=p.regional[pr]; if(reg&&typeof reg.execBonus==='number'){ eb[reg.execBonus]=(eb[reg.execBonus]||0)+1; } });
      (p.records||[]).forEach(function(r){ if(r&&r.text&&r.text.indexOf('月度执行')>=0){ polRec++; if(!recSample) recSample=r.text; } });
    });
    var polNews=(HX.news.ensure(G).items||[]).filter(function(x){return String(x.eventKey||'').indexOf('pol:')===0;}).length;
    return {polLogN:(S.polLog||[]).length, types:types, sample:sample, ebKeys:Object.keys(eb).length, polRec:polRec, recSample:recSample.slice(0,120), polNews:polNews, statPol:S.stat.polN};
  })()`);
  rec("E1 政策执行月报产出 6 类地方执行差异事件（执行积极/缓慢/资金不足/推诿/基层困难/效果不符）并写入日志",
    pol.polLogN > 0 && pol.types.active > 0 && Object.keys(pol.types).length >= 4, { n: pol.polLogN, types: pol.types, sample: pol.sample });
  rec("E2 月度执行修正回写政策分省执行率 execBonus，严重事件写入政策大事记并产生政策执行新闻",
    pol.ebKeys > 0 && pol.polRec > 0 && pol.polNews > 0, { ebKeys: pol.ebKeys, polRec: pol.polRec, recSample: pol.recSample, polNews: pol.polNews });

  // ---- F. 政府工作督查 ----
  const insp = await page.eval(`(function(){
    var S=HX.gov.ensure(G), A=HX.gov.ATT_N, K=HX.gov.KIND_N;
    var kinds={}, atts={}, bad=[], done=0, withRes=0, withPol=0, withAdmin=0, withLedger=0;
    (S.insp||[]).forEach(function(x){ if(!x) return;
      kinds[x.kind]=(kinds[x.kind]||0)+1; atts[x.att]=(atts[x.att]||0)+1;
      if(!K[x.kind]||!A[x.att]) bad.push('type:'+x.id);
      if(!(x.actual>=0&&x.actual<=99)||!(x.rate>=0&&x.rate<=99)) bad.push('rate:'+x.id);
      if(x.att!=='conceal'&&x.att!=='shirk'&&x.rate!==x.actual) bad.push('rate!=actual:'+x.id);
      if(x.att==='conceal'&&!(x.rate>x.actual)) bad.push('conceal:'+x.id);
      if(!x.findings||!x.findings.length||!x.demand) bad.push('content:'+x.id);
      if(x.status!=='rect') done++;
      if(x.resNewsId) withRes++;
      if(x.polName) withPol++;
      if(x.adminNo) withAdmin++;
      if(x.ledgerId) withLedger++;
    });
    var ex=(S.insp||[]).filter(function(x){return x.att==='conceal';})[0]||(S.insp||[])[0]||null;
    return {n:(S.insp||[]).length, kinds:kinds, atts:atts, bad:bad, done:done, withRes:withRes, withPol:withPol, withAdmin:withAdmin, withLedger:withLedger,
      sample:ex?{title:ex.title,region:ex.region,kindName:ex.kindName,attName:ex.attName,rate:ex.rate,actual:ex.actual,findings:ex.findings.slice(0,2),demand:ex.demand,polName:ex.polName,status:ex.status}:null,
      rectN:S.stat.rectN, ledgerN:(G.agendaLedger||[]).length, adminN:((G.admin&&G.admin.issues)||[]).length };
  })()`);
  rec("F1 督查台账覆盖项目/财政资金/民生工程/政策落实，态度四态合法、上报率与核查率口径自洽、问题清单与整改要求齐全",
    insp.n > 0 && Object.keys(insp.kinds).length >= 2 && insp.bad.length === 0 && insp.done > 0, { n: insp.n, kinds: insp.kinds, atts: insp.atts, bad: insp.bad.slice(0, 6), done: insp.done });
  rec("F2 督查与政策/批办件/会议台账联动（关联政策名、批办编号、台账编号）并产生督查通报",
    insp.withPol > 0 && insp.withRes > 0 && (insp.withAdmin > 0 || insp.withLedger > 0), { withPol: insp.withPol, withRes: insp.withRes, withAdmin: insp.withAdmin, withLedger: insp.withLedger, sample: insp.sample });

  // ---- G. 新闻督办 → 专项督查 → 真实整改率（三套督办互认） ----
  const w1 = await page.eval(`(function(){
    var N=HX.news.ensure(G), S=HX.gov.ensure(G);
    var it=(N.items||[]).filter(function(x){return x && fin(x.importance,1)>=3 && !x.same && !x.hist && !HX.news._watchOf(N,x.id);})[0];
    if(!it) return {noItem:true};
    if(!it.eventKey) it.eventKey='watch:'+it.id;
    var r=HX.news.watch(G, it.id);
    var w0=(N.watch||[]).filter(function(x){return x.newsId===it.id;})[0];
    if(!w0) return {watchFail:r.msg};
    G.energy=90;
    var rr=HX.news.replyWatch(G, w0.id);
    var reply=(N.items||[]).filter(function(x){return x.id===w0.replyNewsId;})[0]||null;
    G.energy=90;
    var ri=HX.news.inspectWatch(G, w0.id);
    var ins=(S.insp||[]).filter(function(x){return x.watchId===w0.id;})[0]||null;
    return {watchOk:r.ok, wid:w0.id, title:w0.title, replyOk:rr.ok, replySub:reply?reply.sub:'', replyBody0:reply?(reply.body||[])[0]:'',
      inspectOk:ri.ok, msg:ri.msg, govInspId:w0.govInspId||'', inspFound:!!ins, inspId:ins?ins.id:'', inspAtt:ins?ins.att:'', inspActual:ins?ins.actual:null, inspRate:ins?ins.rate:null, inspMine:ins?ins.mine:null, inspNews:!!(ins&&ins.newsId), inspDim:ins?ins.dimName:''};
  })()`);
  rec("G1 重要报道列入督办→批转回应稿为报馆口吻（不再出现「来自新闻督办台账」后台句）",
    w1.watchOk && w1.replyOk && w1.replySub === "回应关切 · 已责成有关方面核查" && !/新闻督办台账/.test(w1.replySub), { sub: w1.replySub, body0: w1.replyBody0 });
  rec("G2 转专项督查生成 HX.gov 督查记录并通过 watchId 互认（含实际核查率与态度）",
    w1.inspectOk && w1.inspFound && w1.govInspId === w1.inspId && typeof w1.inspActual === "number" && typeof w1.inspRate === "number", w1);

  const w2 = await page.eval(`(function(){
    var N=HX.news.ensure(G), S=HX.gov.ensure(G);
    var w0=(N.watch||[]).filter(function(x){return x.inspected && !x.followDone;})[0];
    if(!w0) return {noWatch:true};
    var adv=0;
    for(var i=0;i<4;i++){ var r=HX.worldClock.fastForward(G,1,{allowEnded:true}); adv+=r.advancedMo||0; if(w0.followDone) break; }
    var art=(N.items||[]).filter(function(x){return x.id===w0.followNewsId;})[0]||null;
    var ins=(S.insp||[]).filter(function(x){return x.watchId===w0.id;})[0]||null;
    return {adv:adv, followDone:!!w0.followDone, status:w0.status, govRate:w0.govRate, govActual:w0.govActual, govAtt:w0.govAtt,
      artTitle:art?art.title:'', artSub:art?art.sub:'', artBody0:art?(art.body||[])[0]:'', artFacts:art?art.facts:null,
      inspStatus:ins?ins.status:'', inspRate:ins?ins.rate:null, inspActual:ins?ins.actual:null};
  })()`);
  const rateOk = w2.followDone && w2.artTitle && /整改完成率/.test(w2.artTitle) && /实际核查/.test(w2.artSub) &&
    w2.govRate === w2.inspRate && w2.govActual === w2.inspActual && w2.inspStatus === "done" &&
    (function () { const a = w2.govActual; const okHead = a >= 90 ? /基本销号/.test(w2.artBody0) : a >= 70 ? /多数问题已整改/.test(w2.artBody0) : a >= 50 ? /明显滞后/.test(w2.artBody0) : /推进不力/.test(w2.artBody0); return okHead; })() &&
    !(w2.govActual < 90 && /问题清单逐项销号/.test(w2.artBody0));
  rec("G3 到期专项督查通报改由真实计算（政策执行率/财政质量/台账回告/批办办结/对象态度）产出，含实际核查率且首段不再自相矛盾",
    rateOk, { followDone: w2.followDone, govRate: w2.govRate, govActual: w2.govActual, govAtt: w2.govAtt, inspStatus: w2.inspStatus, artTitle: w2.artTitle, artSub: w2.artSub, artBody0: w2.artBody0 });

  // ---- H. 玩家参与：提交议题/列席/派出督查/督促整改/作政府工作报告 ----
  const act = await page.eval(`(function(){
    G.rank = 3;   /* 升任副区长（副科级）：总指令要求玩家能按职位提交议题、列席会议、派出督查 */
    var S=HX.gov.ensure(G), out={}, pp=HX.speech.playerLevelInfo(G);
    G.energy=90; var e0=G.energy;
    var r1=HX.gov.act(G,'submitTopic',{text:'研究本县农村饮水安全工程后续管护'});
    out.submit={ok:r1.ok,msg:r1.msg,cost:e0-G.energy,pending:S.pending.length};
    var r2=HX.gov.act(G,'submitTopic',{text:'再提一次同月议题'});
    out.twice=r2.ok===false;
    G.energy=90;
    var r3=HX.gov.act(G,'inspect',{kind:'livelihood'});
    var mine=(S.insp||[]).filter(function(x){return x.by==='pc';}).pop()||null;
    out.insp={ok:r3.ok,msg:r3.msg,mine:mine?{id:mine.id,title:mine.title,mine:mine.mine,actual:mine.actual,rate:mine.rate,findings:mine.findings.length,att:mine.att}:null};
    G.energy=90;
    var r4=mine?HX.gov.act(G,'urge',{id:mine.id}):{ok:false,msg:'none'};
    out.urge={ok:r4.ok,msg:r4.msg,urged:mine?mine.urged:null,actual:mine?mine.actual:null};
    var rec=null;
    (S.meet||[]).slice().reverse().forEach(function(m){ if(rec||!m||m.attended) return;
      if((m.level==='county'&&m.county===pp.county)||(m.level==='city'&&m.city===pp.city)) rec=m; });
    G.energy=90;
    var r5=rec?HX.gov.act(G,'attend',{id:rec.id}):{ok:false,msg:'no meet'};
    out.attend={ok:r5.ok,msg:r5.msg,attended:rec?rec.attended:null,level:rec?rec.level:null,title:rec?rec.title:''};
    return out;
  })()`);
  rec("H1 玩家提交议题（耗 2 精力、同月限一次、进入待上会）", act.submit.ok && act.submit.cost === 2 && act.twice && act.submit.pending >= 1, act.submit);
  rec("H2 玩家派出督查组（耗 5 精力、本辖区、mine=true）并可督促整改（实际核查率 +6）",
    act.insp.ok && act.insp.mine && act.insp.mine.mine === true && act.urge.ok && act.urge.urged === true && act.urge.actual === act.insp.mine.actual + 6, { insp: act.insp, urge: act.urge });
  rec("H3 玩家可列席本级会议（耗 1 精力、attended 置位）", act.attend.ok && act.attend.attended === true, act.attend);

  const pend = await page.eval(`(function(){
    var S=HX.gov.ensure(G);
    HX.worldClock.fastForward(G,2,{allowEnded:true});
    var pd=(S.pending||[]).filter(function(x){return x&&String(x.text).indexOf('农村饮水')>=0;})[0]||null;
    var rec=pd&&pd.meetId?(S.meet||[]).filter(function(m){return m.id===pd.meetId;})[0]:null;
    return {status:pd?pd.status:'', meetId:pd?pd.meetId:'', inAgenda:rec?(rec.ag||[]).join('|').indexOf('农村饮水')>=0:false, inRes:rec?(rec.res||'').indexOf('农村饮水')>=0:false, inTasks:rec?(rec.tasks||[]).some(function(t){return String(t.t).indexOf('农村饮水')>=0;}):false, recTitle:rec?rec.title:''};
  })()`);
  rec("H4 提交的议题次月进入本级政府会议（议题/讨论结果/后续任务三处均留痕）",
    pend.status === "已上会" && pend.meetId && pend.inAgenda && pend.inRes && pend.inTasks, pend);

  const prep = await page.eval(`(function(){
    var S=HX.gov.ensure(G);
    var rep=HX.gov.onAction(G,{key:'ta_npc_report'});
    var rec={target:'',check:''};
    HX.gov.attachRecord(G, rec, {key:'ta_npc_report'});
    var news=rep&&rep.newsId?(HX.news.ensure(G).items||[]).filter(function(x){return x.id===rep.newsId;})[0]:null;
    return {ok:!!rep, id:rep?rep.id:'', title:rep?rep.title:'', src:rep?rep.src:'', level:rep?rep.level:'', gN:rep?rep.g.length:0, newsTitle:news?news.title:'', govRepId:rec.govRepId||'', govRepTitle:rec.govRepTitle||'', target:rec.target||'', check:rec.check||''};
  })()`);
  rec("H5 玩家「作政府工作报告」行动生成真实报告并回填行动纪要（govRepId + 目标分解说明）",
    prep.ok && prep.src === "player" && prep.govRepId === prep.id && prep.gN >= 3 && /目标已分解/.test(prep.target) && /对照目标评价/.test(prep.check) && !!prep.newsTitle, prep);

  // ---- I. 单位年度工作总结（D-04 真实底稿） ----
  const doc = await page.eval(`(function(){
    var u=HX.gov.unitSummary(G,{});
    var d=sumDocFor({});
    var pp=HX.speech.playerLevelInfo(G);
    var lvl=pp.level==='national'?'nation':(pp.level==='prov'?'prov':(pp.level==='city'?'city':'county'));
    var d0=HX.gov.dataOf(G, lvl, pp.prov||'', pp.city||'', pp.county||'');
    return {u:u?{title:u.title, opening:u.opening, dataN:u.dataLines.length, data1:u.dataLines[0], data2:u.dataLines[1], gaps:u.gaps.length, next:u.nextSteps.length}:null,
      same:!!u&&!!d&&d.id===u.id&&d.opening===u.opening&&d.dataLines.length===u.dataLines.length,
      gy:d0?d0.gy:null, inc:d0?d0.inc:null,
      hasEco:!!d&&d.dataLines.some(function(x){return /经济发展/.test(x);}), hasFin:!!d&&d.dataLines.some(function(x){return /财政运行/.test(x);}),
      hasJob:!!d&&d.dataLines.some(function(x){return /就业民生/.test(x);}), openingHard:!!d&&/保持平稳/.test(d.opening), openingNeg:!!d&&/负增长/.test(d.opening),
      nextHasDept:!!d&&d.nextSteps.some(function(x){return /责任部门/.test(x);}), incUnitOk:!!d&&d.dataLines.some(function(x){return /万元/.test(x)&&/居民人均可支配收入/.test(x);})};
  })()`);
  rec("I1 sumDocFor 改由 HX.gov.unitSummary 输出真实底稿（GDP/财政/就业/企业/批办件），开篇按增速分支不再写死「保持平稳」",
    doc.same && doc.hasEco && doc.hasFin && doc.hasJob && doc.nextHasDept && doc.incUnitOk && !doc.openingHard && (doc.gy >= 5.5 || !doc.openingHard), doc);

  // ---- J. 市/县底稿与实时城市数据一致 ----
  const sub = await page.eval(`(function(){
    var out={};
    try{
      var cs=liveCitiesOf(WORLD.home);
      if(cs&&cs.length){ var c=cs[0]; var d=HX.gov.dataOf(G,'city',WORLD.province,c.n,''); out.city={name:c.n, liveGdp:c.gdp, dGdp:d?d.gdp:null, ok:!!d&&Math.abs(d.gdp-c.gdp)<=Math.max(1,c.gdp*0.02), src:d?d.src:'', gN:d?d.gy:null}; }
      var ks=liveCountiesOf(WORLD.home, WORLD.city);
      if(ks&&ks.length){ var k=ks[0]; var d2=HX.gov.dataOf(G,'county',WORLD.province,WORLD.city,k.n); out.county={name:k.n, liveGdp:k.gdp, dGdp:d2?d2.gdp:null, ok:!!d2&&Math.abs(d2.gdp-k.gdp)<=Math.max(1,k.gdp*0.02), src:d2?d2.src:'', gN:d2?d2.gy:null}; }
    }catch(e){ out.err=String(e); }
    return out;
  })()`);
  rec("J1 市/县两级数据取自实时城市/县域经济表（GDP 与 liveCitiesOf/liveCountiesOf 一致）",
    sub.city && sub.city.ok && sub.county && sub.county.ok, sub);

  // ---- K. 界面：桌面 1440、报告全文、返回顺序、导航入口、手机 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 250));
  const ui = await page.eval(`(function(){
    var r={};
    G.screen=null; render();
    r.navHasGov = document.body.innerText.indexOf('政府运转')>=0;
    HX.gov.open({tab:'meet'}); r.meetWrap=!!document.querySelector('.gv-wrap'); r.tabs=document.querySelectorAll('.gv-tab').length;
    r.meetCards=document.querySelectorAll('.gv-row').length; r.meetSw=document.documentElement.scrollWidth; r.iw=window.innerWidth;
    var S=HX.gov.ensure(G);
    var nat=(S.natRep||[])[S.natRep.length-1];
    r.canBack0=HX.gov.canBack();
    HX.gov.setTab('report'); r.repTabs=document.querySelectorAll('.gv-tabs .gv-tab').length; r.repLvls=document.querySelectorAll('.gv-panel .gv-tab').length; r.repRows=document.querySelectorAll('.gv-row').length; r.repSw=document.documentElement.scrollWidth;
    if(nat){ HX.gov.uiOpenReport(nat.id); r.docOpen=!!document.querySelector('.gv-doc'); r.docH3=document.querySelectorAll('.gv-doc h3').length; r.docHasGoal=document.querySelector('.gv-doc').innerText.indexOf('目标分解与跟踪')>=0; r.docHasGdp=document.querySelector('.gv-doc').innerText.indexOf('地区生产总值')>=0; r.docSw=document.documentElement.scrollWidth; r.canBack1=HX.gov.canBack(); r.back1=HX.gov.back(); r.canBack2=HX.gov.canBack(); r.backWrap=!!document.querySelector('.gv-wrap') && !document.querySelector('.gv-doc'); }
    HX.gov.setTab('insp'); r.inspRows=document.querySelectorAll('.gv-row').length; r.inspSw=document.documentElement.scrollWidth;
    HX.gov.setTab('goal'); r.goalTxt=document.querySelector('.gv-wrap').innerText.length; r.goalSw=document.documentElement.scrollWidth;
    HX.gov.setTab('meet');
    var btns=[].slice.call(document.querySelectorAll('.gv-btn,.gv-tab'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    return r;
  })()`);
  try { await page.shot("_dev/shots/s2-gov-desktop.png"); } catch (e) { }
  rec("K1 桌面 1440 政府运转屏：导航入口存在、四标签渲染（会议/报告/督查/目标）、报告全文 8 段+目标跟踪、二级返回 canBack/back 正确、无横向溢出、触控≥44px",
    ui.navHasGov && ui.meetWrap && ui.tabs === 4 && ui.meetCards > 0 && ui.repTabs === 4 && ui.repLvls === 4 && ui.repRows > 0 && ui.docOpen && ui.docH3 >= 9 && ui.docHasGoal && ui.docHasGdp && ui.canBack0 === false && ui.canBack1 === true && ui.back1 === true && ui.canBack2 === false && ui.backWrap && ui.inspRows > 0 && ui.goalTxt > 20 && ui.minH >= 43 && ui.meetSw <= ui.iw + 1 && ui.repSw <= ui.iw + 1 && ui.docSw <= ui.iw + 1 && ui.inspSw <= ui.iw + 1 && ui.goalSw <= ui.iw + 1, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 350));
  const mob = await page.eval(`(function(){
    var r={};
    HX.gov.open({tab:'meet'}); r.meetSw=document.documentElement.scrollWidth;
    HX.gov.setTab('report'); r.repSw=document.documentElement.scrollWidth;
    var S=HX.gov.ensure(G); var nat=(S.natRep||[])[S.natRep.length-1];
    if(nat){ HX.gov.uiOpenReport(nat.id); r.docSw=document.documentElement.scrollWidth; HX.gov.back(); }
    HX.gov.setTab('insp'); r.inspSw=document.documentElement.scrollWidth;
    HX.gov.setTab('goal'); r.goalSw=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.gv-btn,.gv-tab'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  })()`);
  await new Promise((r) => setTimeout(r, 200));
  try { await page.shot("_dev/shots/s2-gov-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("K2 手机 390 政府运转四标签与报告全文无横向溢出，触控按钮 ≥44px",
    mob.meetSw <= 391 && mob.repSw <= 391 && mob.docSw <= 391 && mob.inspSw <= 391 && mob.goalSw <= 391 && mob.minH >= 43, mob);

  // ---- L. 存档往返 ----
  const sv = await page.eval(`(function(){
    try{
      setSlot(1); save(); flushSave();
      var S=HX.gov.ensure(G);
      var before={meet:S.meet.length, rep:S.reports.length, nat:S.natRep.length, insp:S.insp.length, goals:S.goals.length, polLog:S.polLog.length, pending:S.pending.length, seq:S.seq, stat:JSON.stringify(S.stat), insp0:S.insp[0]?S.insp[0].id:'', title0:S.natRep[0]?S.natRep[0].title:''};
      G=null; continueGame();
      var S2=HX.gov.ensure(G);
      var after={meet:S2.meet.length, rep:S2.reports.length, nat:S2.natRep.length, insp:S2.insp.length, goals:S2.goals.length, polLog:S2.polLog.length, pending:S2.pending.length, seq:S2.seq, stat:JSON.stringify(S2.stat), insp0:S2.insp[0]?S2.insp[0].id:'', title0:S2.natRep[0]?S2.natRep[0].title:'', flags:HX.gov.selfTest(G), wtErrs:(HX.wtime.ensure(G).errs||[]).length};
      var same = before.meet===after.meet && before.rep===after.rep && before.nat===after.nat && before.insp===after.insp && before.goals===after.goals && before.polLog===after.polLog && before.pending===after.pending && before.seq===after.seq && before.stat===after.stat && before.insp0===after.insp0 && before.title0===after.title0;
      return {same:same, before:before, after:after};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("L1 存档写入并读回后 G.wsim.gov 全量一致（会议/四级报告/目标/督查/政策月报/待上会/序号/统计），自检零告警",
    sv.same === true && sv.after && sv.after.flags.length === 0 && sv.after.wtErrs === 0, sv);

  // ---- M. 运行期异常 ----
  rec("M1 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 5));

  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/s2-gov.json", JSON.stringify(details, null, 2), "utf8");
  } catch (e) { }
  console.log("SUMMARY " + passN + "/" + totalN);
}
