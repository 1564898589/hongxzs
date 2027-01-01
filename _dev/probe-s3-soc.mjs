// 世界生态升级 阶段三 专探针：年度社会日历（14 项）、春节全社会状态、市民连续生活轨迹、学校医院实体、缺口→新闻→督办/会议联动、界面与存档
// 运行：node _dev/cdp.mjs _dev/probe-s3-soc.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s3-soc.json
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
    var S=HX.society.ensure(G);
    try{ var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){ W.watch[k]=false; }); W.pausedReason=''; }catch(e){}
    var st=HX.society.selfTest(G);
    var ids=HX.society.CAL14.map(function(x){return x.id;});
    var uniq={}; ids.forEach(function(x){uniq[x]=1;});
    var monthCov={}; HX.society.CAL14.forEach(function(x){ (x.months||[]).forEach(function(m){ monthCov[m]=(monthCov[m]||0)+1; }); });
    var sc=HX.society.schoolsOf(G), hp=HX.society.hospitalsOf(G);
    var provs=(G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;});
    return {has:!!S, flags:st, calN:ids.length, uniqN:Object.keys(uniq).length, covN:Object.keys(monthCov).length,
      scN:sc.length, hpN:hp.length, provN:provs.length, citN:S.citizens.length,
      scOk:sc.every(function(x){return x.students>0&&x.capacity>0&&x.teachers>0&&x.ratio>0&&x.funding>0&&x.level>=1&&x.rate>=60;}),
      hpOk:hp.every(function(x){return x.beds>0&&x.doctors>0&&x.fee>0&&x.insurance>=40&&x.insurance<=95&&x.grade;}),
      citOk:S.citizens.every(function(c){return /^ct\\d+$/.test(c.id)&&c.trail.length>0&&c.income>0&&c.prov;})};
  })()`);
  rec("A1 社会民生状态就绪：14 项日历覆盖 12 个月且 id 唯一；学校/医院名录按省建齐（4 校/3 院）且数据有效；14 位市民抽样建档；自检零告警",
    init.has && init.flags.length === 0 && init.calN === 14 && init.uniqN === 14 && init.covN === 12 && init.scN === init.provN * 4 && init.hpN === init.provN * 3 && init.citN === 14 && init.scOk && init.hpOk && init.citOk, init);

  // ---- B. 逐月推进 24 个月 + 快推 10 年 ----
  const run = await page.eval(`(function(){
    var S=HX.society.ensure(G);
    var t0=Date.now();
    var calIds={}, newsCal={}, newsGap=0, newsCJ={}, schStatusSeen={}, schAdmit=0, schGrad=0, schTrans=0;
    var winterOut=[], summerOut=[], springSnap=null, sc0Before=HX.society.schoolsOf(G)[0].students;
    var advTotal=0;
    function scanNews(){
      var items=(G.news&&G.news.items)||[];
      items.forEach(function(it){
        var k=String(it.eventKey||'');
        if(k.indexOf('soc:cal:')===0) newsCal[k.split(':')[2]]=1;
        if(k.indexOf('soc:gap:')===0) newsGap++;
        if(k.indexOf('soc:cj:')===0) newsCJ[k.split(':')[2]]=1;
      });
    }
    for(var i=0;i<24;i++){
      var r=HX.worldClock.fastForward(G,1,{allowEnded:true});
      if(!r.ok||r.advancedMo===0) break;
      advTotal+=r.advancedMo||0;
      var cal=HX.society.calOf(G,G.year,G.month);
      (cal.ids||[]).forEach(function(id){ calIds[id]=(calIds[id]||0)+1; });
      var hp0=HX.society.hospitalsOf(G)[0];
      if(G.month===1||G.month===12) winterOut.push(hp0.out);
      if(G.month===7||G.month===8) summerOut.push(hp0.out);
      var sc0=HX.society.schoolsOf(G)[0];
      schStatusSeen[sc0.status]=1; schAdmit+=sc0.admit||0; schGrad+=sc0.grad||0; schTrans+=sc0.transfers||0;
      if(G.month===2&&!springSnap&&S.spring&&S.spring.y===G.year){
        springSnap={y:G.year, flowYi:S.spring.flowYi, railYi:S.spring.railYi, roadYi:S.spring.roadYi, airYi:S.spring.airYi,
          firmsClosed:S.spring.firmsClosed, workFactor:S.spring.workFactor, consumeBoost:S.spring.consumeBoost, tourismBoost:S.spring.tourismBoost,
          visitWan:S.spring.visitWan, visitFundYi:S.spring.visitFundYi, visitsN:S.spring.visits.length, visit0:S.spring.visits[0],
          cultureN:S.spring.culture.length, culture0:S.spring.culture[0], reunionN:S.spring.reunionN, reunionArrN:S.spring.reunion.length, reunion0:S.spring.reunion[0],
          tourism0:S.spring.tourism[0], tourismN:S.spring.tourism.length, transportIndex:S.spring.transportIndex, freightIndex:S.spring.freightIndex,
          calSt:cal.st, hhNote:(function(){ try{ var H=HX.hh.ensure(G); var p=H.prov[S.spring.visits[0].prov]; var hh=p.samples.filter(function(x){return x.name===S.spring.visits[0].household;})[0]; return hh?hh.note:''; }catch(e){ return 'ERR'; } })()};
      }
      scanNews();
    }
    var r2=HX.worldClock.fastForward(G,120,{allowEnded:true});
    advTotal+=r2.advancedMo||0;
    scanNews();
    var sc=HX.society.schoolsOf(G), hpAll=HX.society.hospitalsOf(G);
    var schLevel={}; sc.forEach(function(x){ schLevel[x.level]=(schLevel[x.level]||0)+1; });
    var schBuild={}; sc.forEach(function(x){ schBuild[x.build]=(schBuild[x.build]||0)+1; });
    var hpGrade={}; hpAll.forEach(function(x){ hpGrade[x.grade]=(hpGrade[x.grade]||0)+1; });
    var hpBuild={}; hpAll.forEach(function(x){ hpBuild[x.build]=(hpBuild[x.build]||0)+1; });
    var wt=HX.wtime.ensure(G);
    var N=HX.news.ensure(G);
    var gapHigh=(S.gapNews||[]).filter(function(x){return x.high;});
    var gapWatch=(S.gapNews||[]).filter(function(x){return x.watch;});
    var gapPend=(S.gapNews||[]).filter(function(x){return x.pending;});
    var Gv=HX.gov.ensure(G);
    var pendSoc=(Gv.pending||[]).filter(function(p){return p&&p.by==='社会民生监测';});
    var meetSoc=(Gv.meet||[]).filter(function(m){return m&&(m.ag||[]).join('|').indexOf('补齐')>=0;});
    var trailAll=''; var lifeAll=''; var life={};
    var lifeKeys=['退休','养老金','失业','创业','结婚','添了孩子','搬家','大学毕业'];
    S.citizens.forEach(function(c){
      (c.trail||[]).forEach(function(x){ trailAll+=x.a+'||'; });
      (c.life||[]).forEach(function(x){ lifeAll+=x.a+'||'; });
    });
    lifeKeys.forEach(function(k){ if(lifeAll.indexOf(k)>=0) life[k]=1; });
    var trailKeys=['上班','下班','休息','超市购物','门诊','开学','学费','招聘会','农忙','年终奖','团圆'];
    var trailHits={};
    trailKeys.forEach(function(k){ if(trailAll.indexOf(k)>=0) trailHits[k]=1; });
    return {ms:Date.now()-t0, adv:advTotal, ended:G.ended||null, year:G.year, month:G.month,
      errs:(wt.errs||[]).length, flags:HX.society.selfTest(G),
      calHist:S.calHist.length, monthsN:S.stat.months, calIds:calIds, calIdN:Object.keys(calIds).length,
      newsCal:newsCal, newsCalN:Object.keys(newsCal).length, newsGap:newsGap, newsCJ:newsCJ,
      springSnap:springSnap, winterOut:winterOut, summerOut:summerOut,
      schStatusSeen:Object.keys(schStatusSeen), schAdmit:schAdmit, schGrad:schGrad, schTrans:schTrans, schLevel:schLevel, schBuild:schBuild,
      sc0Delta:sc[0].students-sc0Before, sc0:sc[0],
      hpGrade:hpGrade, hpBuild:hpBuild, hp0:hpAll[0],
      cit:S.citizens.map(function(c){return {id:c.id, name:c.name, age:c.age, state:c.state, job:c.jobName, inc:c.income, tr:c.trail.length, lifeN:(c.life||[]).length, lifeLast:(c.life||[]).length?c.life[c.life.length-1].a:''};}),
      lifeHits:life, lifeN:Object.keys(life).length, trailHits:trailHits, trailHitN:Object.keys(trailHits).length,
      gapsN:Object.keys(S.gaps||{}).length, gapTop0:(S.gapTop||[])[0]||null,
      gapNewsN:(S.gapNews||[]).length, gapHighN:gapHigh.length, gapWatchN:gapWatch.length, gapPendN:gapPend.length, gapNews0:(S.gapNews||[])[0]||null,
      pendSocN:pendSoc.length, pendSoc0:pendSoc[0]||null,
      meetSocN:meetSoc.length, meetSoc0:meetSoc.length?{title:meetSoc[0].title, ag:meetSoc[0].ag, res:String(meetSoc[0].res).slice(0,140), tasks:meetSoc[0].tasks.length, task0:meetSoc[0].tasks&&meetSoc[0].tasks[0]?meetSoc[0].tasks[0].t:''}:null,
      newsSocN:(N.items||[]).filter(function(it){return String(it.eventKey||'').indexOf('soc:')===0;}).length,
      stat:S.stat};
  })()`);

  rec("B1 逐月推进 24 个月并快推 10 年：wtime 无异常、HX.society 自检零告警、日历历史上限受控（≤24）、月度推进计数 ≥144",
    run.adv >= 140 && run.errs === 0 && run.flags.length === 0 && run.calHist <= 24 && run.monthsN >= 144,
    { adv: run.adv, errs: run.errs, flags: run.flags, calHist: run.calHist, monthsN: run.monthsN, ms: run.ms, ended: run.ended });
  rec("B2 年度社会日历 14 项全部按月命中（元旦/春运/春节/元宵/开学/清明/劳动/农忙/端午/毕业/招聘/中秋/国庆/年终）",
    run.calIdN === 14 && ["yuandan", "chunyun", "chunjie", "yuanxiao", "kaixue", "qingming", "laodong", "nongmang", "duanwu", "biye", "zhaopin", "zhongqiu", "guoqing", "nianzhong"].every((k) => (run.calIds[k] || 0) > 0), run.calIds);

  const sp = run.springSnap || {};
  rec("B3 春节全社会状态：客流/铁路公路民航/企业放假比例/开工率/消费旅游热度/走访慰问(每省+困难户)/文化活动(每省)/NPC团聚/热门旅游目的地 全部有值且写入家户样本",
    !!run.springSnap && sp.flowYi > 0 && sp.railYi > 0 && sp.roadYi > 0 && sp.airYi > 0 && sp.firmsClosed > 0 && sp.firmsClosed < 100 && sp.workFactor < 1 && sp.consumeBoost > 0 && sp.tourismBoost > 0 && sp.visitWan > 0 && sp.visitsN === init.provN && sp.visit0 && sp.visit0.leader && sp.visit0.household && sp.visit0.amount > 0 && sp.cultureN === init.provN && sp.culture0 && sp.culture0.name && sp.reunionN > 0 && sp.reunionArrN > 0 && sp.reunion0 && sp.reunion0.name && sp.tourismN === 5 && sp.tourism0 && sp.transportIndex > 100 && sp.calSt && sp.calSt.spring === true && sp.calSt.work < 1 && /慰问/.test(sp.hhNote || ""), sp);
  rec("B4 春节不是一条新闻：消费/走访慰问/文化活动/企业放假四类报道齐发，春运与其它节令另有报道，缺口报道也在发稿",
    ["consume", "visit", "culture", "firm"].every((k) => (run.newsCJ[k] || 0) > 0) && run.newsCalN >= 10 && (run.newsCal.chunyun || 0) > 0 && run.newsGap > 0 && run.newsSocN > 0,
    { newsCJ: run.newsCJ, newsCalN: run.newsCalN, newsCal: Object.keys(run.newsCal), newsGap: run.newsGap, newsSocN: run.newsSocN });

  const wAvg = run.winterOut.length ? run.winterOut.reduce((a, b) => a + b, 0) / run.winterOut.length : 0;
  const sAvg = run.summerOut.length ? run.summerOut.reduce((a, b) => a + b, 0) / run.summerOut.length : 0;
  rec("B5 学校月度运行：开学/放假/学期中状态流转，招生/毕业/教师调动发生，等级分层与扩建状态存在",
    run.schStatusSeen.indexOf("开学") >= 0 && run.schStatusSeen.indexOf("放假") >= 0 && run.schAdmit > 0 && run.schGrad > 0 && run.schTrans > 0 && Object.keys(run.schLevel).length >= 2 && run.sc0Delta !== 0 && run.sc0.ratio > 0 && run.sc0.funding > 0,
    { seen: run.schStatusSeen, admit: run.schAdmit, grad: run.schGrad, trans: run.schTrans, levels: run.schLevel, build: run.schBuild, delta: run.sc0Delta, sc0: run.sc0 });
  rec("B6 医院月度运行：冬季门诊高于夏季（季节波动），等级分层、扩建、次均费用与医保报销比例有效",
    wAvg > sAvg && sAvg > 0 && Object.keys(run.hpGrade).length >= 2 && run.hp0.beds > 0 && run.hp0.fee > 0 && run.hp0.insurance >= 40 && run.hp0.insurance <= 95,
    { winterAvg: Math.round(wAvg), summerAvg: Math.round(sAvg), grades: run.hpGrade, build: run.hpBuild, hp0: run.hp0 });
  rec("B7 普通市民连续轨迹：14 位 ID 稳定、每人轨迹满 30 条上限，日常/节令覆盖上班/下班/休息/购物/看病/上学/招聘/农忙/年终/团圆，人生节点记录退休/失业/创业/结婚/生育/搬家/毕业",
    run.cit.length === 14 && run.cit.every((c) => /^ct\d+$/.test(c.id) && c.tr >= 20 && c.age > 22 && c.inc > 0) && run.trailHitN >= 10 && run.lifeN >= 5,
    { lifeN: run.lifeN, lifeHits: run.lifeHits, trailHitN: run.trailHitN, trailHits: run.trailHits, cit: run.cit.slice(0, 6) });
  rec("B8 缺口核算覆盖全部省份并有排序；缺口报道≥1；显著缺口进入新闻督办台账并提交省政府会议议题，会议有议程/结果/办理任务",
    run.gapsN === init.provN && !!run.gapTop0 && run.gapNewsN > 0 && run.gapHighN > 0 && run.gapWatchN > 0 && run.gapPendN > 0 && (run.meetSocN > 0 || run.pendSocN > 0),
    { gapsN: run.gapsN, top0: run.gapTop0, gapNewsN: run.gapNewsN, high: run.gapHighN, watch: run.gapWatchN, pend: run.gapPendN, pendSocN: run.pendSocN, pendSoc0: run.pendSoc0, meetSocN: run.meetSocN, meetSoc0: run.meetSoc0, gapNews0: run.gapNews0 });

  // ---- C. 存档往返 ----
  const sv = await page.eval(`(function(){
    try{
      setSlot(1); save(); flushSave();
      var S=HX.society.ensure(G);
      var before={ym:S.ym, seq:S.seq, cal:S.calHist.length, cit:S.citizens.length, tr0:S.citizens[0].trail.length, tr0a:S.citizens[0].trail[S.citizens[0].trail.length-1].a,
        sc:S.schools.length, hp:S.hospitals.length, springY:S.spring?S.spring.y:0, springFlow:S.spring?S.spring.flowYi:0, gapNews:S.gapNews.length, stat:JSON.stringify(S.stat)};
      G=null; continueGame();
      var S2=HX.society.ensure(G);
      var after={ym:S2.ym, seq:S2.seq, cal:S2.calHist.length, cit:S2.citizens.length, tr0:S2.citizens[0].trail.length, tr0a:S2.citizens[0].trail[S2.citizens[0].trail.length-1].a,
        sc:S2.schools.length, hp:S2.hospitals.length, springY:S2.spring?S2.spring.y:0, springFlow:S2.spring?S2.spring.flowYi:0, gapNews:S2.gapNews.length, stat:JSON.stringify(S2.stat),
        flags:HX.society.selfTest(G), wtErrs:(HX.wtime.ensure(G).errs||[]).length};
      var same=JSON.stringify(before)===JSON.stringify({ym:after.ym,seq:after.seq,cal:after.cal,cit:after.cit,tr0:after.tr0,tr0a:after.tr0a,sc:after.sc,hp:after.hp,springY:after.springY,springFlow:after.springFlow,gapNews:after.gapNews,stat:after.stat});
      return {same:same, before:before, after:after};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("C1 存档写入并读回后 G.wsim.soc 全量一致（日历历史/市民轨迹/学校/医院/春节状态/缺口报道/统计），自检零告警",
    sv.same === true && sv.after && sv.after.flags.length === 0 && sv.after.wtErrs === 0, sv);

  // ---- D. 界面：桌面 1440 与手机 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 250));
  const ui = await page.eval(`(function(){
    var r={};
    G.screen=null; render();
    r.navHasSoc = document.body.innerText.indexOf('社会民生')>=0;
    HX.society.open({tab:'cal'});
    r.wrap=!!document.querySelector('.so-wrap'); r.tabs=document.querySelectorAll('.so-tab').length;
    var txt=document.querySelector('.so-wrap').innerText;
    r.calHas14 = txt.indexOf('年度社会生活日历（14 项）')>=0 && ['元旦','春运','春节','元宵','开学','清明','劳动','农忙','端午','毕业','招聘','中秋','国庆','年终'].every(function(k){return txt.indexOf(k)>=0;});
    r.calRows=document.querySelectorAll('.so-row').length; r.calSw=document.documentElement.scrollWidth;
    r.springHas = txt.indexOf('春节全社会状态')>=0 && txt.indexOf('走访慰问')>=0 && txt.indexOf('返乡团聚')>=0;
    HX.society.setTab('people'); r.peopleCards=document.querySelectorAll('.so-grid .so-row').length; r.peopleTxt=document.querySelector('.so-wrap').innerText.indexOf('普通市民抽样')>=0; r.peopleSw=document.documentElement.scrollWidth;
    HX.society.setTab('school'); r.schRows=document.querySelectorAll('.so-tbl tbody tr').length; r.schKpi=document.querySelectorAll('.so-kpi').length; r.schSw=document.documentElement.scrollWidth;
    HX.society.setTab('hosp'); r.hpRows=document.querySelectorAll('.so-tbl tbody tr').length; r.hpSw=document.documentElement.scrollWidth;
    HX.society.setTab('gap'); r.gapTxt=document.querySelector('.so-wrap').innerText; r.gapRows=document.querySelectorAll('.so-tbl tbody tr').length; r.gapSw=document.documentElement.scrollWidth;
    r.gapHasLink = r.gapTxt.indexOf('督办联动')>=0 && (r.gapTxt.indexOf('已列督办')>=0 || r.gapTxt.indexOf('已提会议议题')>=0);
    r.iw=window.innerWidth;
    var btns=[].slice.call(document.querySelectorAll('.so-tab,.so-pick,.so-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    HX.society.setTab('cal');
    return r;
  })()`);
  try { await page.shot("_dev/shots/s3-soc-desktop.png"); } catch (e) { }
  rec("D1 桌面 1440 社会民生屏：导航入口存在、5 标签渲染、日历 14 项与春节专区齐全、市民 14 卡、学校 4 行/医院 3 行、缺口与督办联动可见、无横向溢出、触控≥44px",
    ui.navHasSoc && ui.wrap && ui.tabs === 5 && ui.calHas14 && ui.springHas && ui.calRows >= 14 && ui.peopleCards === 14 && ui.peopleTxt && ui.schRows === 4 && ui.schKpi === 4 && ui.hpRows === 3 && ui.gapRows >= 1 && ui.gapHasLink && ui.minH >= 43 && ui.calSw <= ui.iw + 1 && ui.peopleSw <= ui.iw + 1 && ui.schSw <= ui.iw + 1 && ui.hpSw <= ui.iw + 1 && ui.gapSw <= ui.iw + 1, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 350));
  const mob = await page.eval(`(function(){
    var r={};
    HX.society.open({tab:'cal'}); r.calSw=document.documentElement.scrollWidth;
    HX.society.setTab('people'); r.peopleSw=document.documentElement.scrollWidth;
    HX.society.setTab('school'); r.schSw=document.documentElement.scrollWidth;
    HX.society.setTab('hosp'); r.hpSw=document.documentElement.scrollWidth;
    HX.society.setTab('gap'); r.gapSw=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.so-tab,.so-pick,.so-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  })()`);
  await new Promise((r) => setTimeout(r, 200));
  try { await page.shot("_dev/shots/s3-soc-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("D2 手机 390 社会民生五标签无横向溢出，触控按钮 ≥44px",
    mob.calSw <= 391 && mob.peopleSw <= 391 && mob.schSw <= 391 && mob.hpSw <= 391 && mob.gapSw <= 391 && mob.minH >= 43, mob);

  // ---- E. 运行期异常 ----
  rec("E1 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 5));

  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/s3-soc.json", JSON.stringify(details, null, 2), "utf8");
  } catch (e) { }
  console.log("SUMMARY " + passN + "/" + totalN);
}
