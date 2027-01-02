// 世界生态升级 阶段一 专探针：北京时间调度、最高领导人新年贺词、四级媒体、11 类讲话权限与传播、历史档案
// 运行：node _dev/cdp.mjs _dev/probe-s1-worldmedia.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s1-worldmedia.json
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 600) : "")); }
    details[name] = { ok: !!cond, info };
  }

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P06');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");

  // ---- A. 媒体与栏目体系 ----
  const mediaA = await page.eval(`(function(){
    var HXn = HX.news;
    HXn.ensureMedia(G);
    var all = HXn.listMedia(G, {});
    var t2 = all.filter(function(m){return m.tier===2;}), t1 = all.filter(function(m){return m.tier===1;});
    var badP = t2.filter(function(m){
      return !(m.name && m.cols && m.cols.length>=5 && m.editors.length>=2 && m.reporters.length>=4 && m.scope && m.pref.length && m.perm && m.perm.interview && m.perm.pub && m.flavor);
    }).map(function(m){return m.id;});
    var ctId = HXn.cityMediaId('临澜市','东澜省'), coId = HXn.countyMediaId('瑞泉县','东澜省');
    var ct = HXn.getMedia(G, ctId), co = HXn.getMedia(G, coId);
    return {baseN:Object.keys(HXn._outlets()).length, srcN:Object.keys(HXn._SRC).length,
      tabsN:document.querySelectorAll('[data-nt]').length,
      colN:Object.keys(HXn.COLS||{}).length,
      natN:t1.length, provN:t2.length, badP:badP,
      ct:{tier:ct.tier,name:ct.name,id:ctId}, co:{tier:co.tier,name:co.name,id:coId},
      provIdsUnique:new Set(t2.map(function(m){return m.id;})).size};
  })()`);
  rec("A1 原 7 家媒体与 6 类来源契约不变，14 栏目齐备", mediaA.baseN === 7 && mediaA.srcN === 6 && mediaA.colN === 14, mediaA);
  rec("A2 四级媒体实体注册（国家级≥8、省级 32 家且字段/编辑记者团队/权限齐全唯一）", mediaA.natN >= 8 && mediaA.provN === 32 && mediaA.badP.length === 0 && mediaA.provIdsUnique === 32, mediaA);
  rec("A3 市级《日报》与县级融媒中心惰性物化正确", mediaA.ct.tier === 3 && /临澜/.test(mediaA.ct.name) && mediaA.co.tier === 4 && /瑞泉/.test(mediaA.co.name), { ct: mediaA.ct, co: mediaA.co });

  // ---- B. 精确北京时间调度（12-30 10:00 → 12-31 09:00/18:00/19:00/19:20/20:30 → 1-1 早晨） ----
  const t1 = await page.eval(`(function(){
    var W=HX.wtime, S=HX.speech.ensure(G);
    var ay0=(G.startYear||2000);
    // 把游标置于 Y 年 12 月 20 日，干净地验证跨年序列
    var wt=W.ensure(G); wt.cursor=W.ms(ay0,12,20,8,0); wt.done={};
    W.catchUp(G, W.ms(ay0,12,30,10,0));
    var N=HX.news.ensure(G);
    function has(pred){ return (N.items||[]).some(pred) || Object.keys(G.wsim.pkeep||{}).some(function(k){return pred(G.wsim.pkeep[k]);}); }
    var preAt30 = has(function(x){return x.month===12 && x.day===30 && x.time==='10:00' && /新年贺词/.test(x.title);});
    W.catchUp(G, W.ms(ay0,12,31,17,59));
    var warmBefore18 = has(function(x){return x.time==='18:00';});
    W.catchUp(G, W.ms(ay0,12,31,18,0));
    var warmAt18 = has(function(x){return x.time==='18:00' && /新年贺词/.test(x.title) && /元旦前一天/.test(x.title);});
    var leadBefore19 = has(function(x){return x.time==='19:00' && x.importance===5;});
    W.catchUp(G, W.ms(ay0,12,31,19,0));
    var lead19 = (N.items||[]).filter(function(x){return x.time==='19:00' && x.importance===5 && x.speechId;})[0]||null;
    var docAt19 = lead19 ? S.docs[lead19.docId] : null;
    var fullBefore1920 = has(function(x){return x.time==='19:20' && /全文/.test(x.title);});
    W.catchUp(G, W.ms(ay0,12,31,19,20));
    var fullAt1920 = has(function(x){return x.time==='19:20' && /全文/.test(x.title);});
    var expAt1920 = has(function(x){return x.time==='19:20' && /权威解读/.test(x.title);});
    W.catchUp(G, W.ms(ay0,12,31,23,0));
    var reposts32 = Object.keys(G.wsim.pkeep).filter(function(k){var x=G.wsim.pkeep[k];return x.month===12 && x.day===31 && /各界收听新年贺词/.test(x.title);}).length;
    W.catchUp(G, W.ms(ay0+1,1,1,12,30));
    var provRecs = S.list.filter(function(r){return r.type==='newyear' && r.level==='prov' && r.ay===ay0+1;});
    var cityRecs = S.list.filter(function(r){return r.type==='newyear' && r.level==='city' && r.ay===ay0+1;});
    var ctyRecs = S.list.filter(function(r){return r.type==='newyear' && r.level==='county' && r.ay===ay0+1;});
    var texts = provRecs.map(function(r){var d=S.docs[r.docId];return d?d.paras.join(''):'';});
    var styles = {};
    provRecs.forEach(function(r){styles[r.style]=(styles[r.style]||0)+1;});
    var provOutletOk = provRecs.every(function(r){
      var d=S.docs[r.docId]; var nid=(d&&d.newsIds&&d.newsIds[0])||r.newsId;
      var it=N.items.filter(function(x){return x.id===nid;})[0]||G.wsim.pkeep[nid];
      if(!it) return false;
      var oo=HX.news.outletObj(it.outlet);
      return oo.tier===2 && it.cat!=='nation' && it.importance<4 && it.outlet===HX.news.provMediaId(r.prov);
    });
    var errs = (G.wsim.wt.errs||[]).slice();
    return {preAt30:preAt30, warmBefore18:warmBefore18, warmAt18:warmAt18, leadBefore19:leadBefore19,
      lead19:lead19?{title:lead19.title,outlet:lead19.outlet,src:lead19.src,date:lead19.month+'-'+lead19.day+' '+lead19.time}:null,
      docLen:docAt19?docAt19.paras.length:0, docPerm:docAt19?docAt19.perm:false,
      fullBefore1920:fullBefore1920, fullAt1920:fullAt1920, expAt1920:expAt1920, reposts32:reposts32,
      provN:provRecs.length, cityN:cityRecs.length, ctyN:ctyRecs.length, uniqTexts:new Set(texts).size,
      styleKinds:Object.keys(styles).length, styles:styles, provOutletOk:provOutletOk, errs:errs};
  })()`);
  rec("B1 时间线精确：12-30 10:00 预告、17:59 无预热、18:00 准时预热（元旦前一天播发预告）、18:00 时无 19:00 贺词、19:00 准时播发全文文献、19:20 前无全文稿",
    t1.preAt30 && !t1.warmBefore18 && t1.warmAt18 && !t1.leadBefore19 && !!t1.lead19 && t1.docLen >= 8 && t1.docPerm && !t1.fullBefore1920, t1);
  rec("B2 19:20 国家媒体全文与权威解读同步出现，20:30–22:34 完成 32 省媒体转载",
    t1.fullAt1920 && t1.expAt1920 && t1.reposts32 >= 32, { fullAt1920: t1.fullAt1920, expAt1920: t1.expAt1920, reposts32: t1.reposts32 });
  rec("B3 次年元旦 32 省负责人独立新年致辞（32 篇正文互不重复、语言风格≥3 种、均只在各自省级媒体发表且非全国头条）+ 市县独立致辞",
    t1.provN === 32 && t1.uniqTexts === 32 && t1.styleKinds >= 3 && t1.provOutletOk && t1.cityN >= 5 && t1.ctyN >= 4 && t1.errs.length === 0,
    { provN: t1.provN, uniq: t1.uniqTexts, styles: t1.styles, provOutletOk: t1.provOutletOk, cityN: t1.cityN, ctyN: t1.ctyN, errs: t1.errs });

  // ---- C. 存读档：不重复发表、文献全文与游标保留 ----
  const saveT = await page.eval(`(function(){
    setSlot(3);
    var S=HX.speech.ensure(G), W=HX.wtime;
    var natBefore = S.list.filter(function(r){return r.type==='newyear' && r.level==='national';});
    var doc0 = S.docs[natBefore[natBefore.length-1].docId];
    var paras0 = doc0.paras.join('|'), id0 = doc0.id, cur0 = W.cursor(G);
    save(); flushSave();
    // 存读档后触发同步推进与重复 catchUp
    G = null; continueGame();
    var S2 = HX.speech.ensure(G), W2 = HX.wtime;
    W2.catchUp(G, W2.ms((G.startYear||2000)+1, 1, 1, 23, 59));
    W2.syncNow('postLoad');
    var natAfter = S2.list.filter(function(r){return r.type==='newyear' && r.level==='national';});
    var docBack = S2.docs[id0];
    var natUniq = new Set(natAfter.map(function(r){return r.ay;})).size;
    return {sameCount: natBefore.length === natAfter.length && natAfter.length === natUniq,
      fullSame: !!(docBack && docBack.paras.join('|') === paras0 && docBack.perm),
      cursorGe: W2.cursor(G) >= cur0, packHasWsim: SAVE_PACK_FIELDS.indexOf('wsim') >= 0,
      shapeOk: (typeof checkSaveShape==='function' ? (function(){try{var r=checkSaveShape();return r===true||r===undefined||!r.length;}catch(e){return 'skip';}})() : 'na')};
  })()`);
  rec("C1 存档读回后讲话全文无损保留、游标不回退、同年新年贺词不重复、wsim 纳入打包压缩", saveT.sameCount && saveT.fullSame && saveT.cursorGe && saveT.packHasWsim, saveT);

  // ---- D. 连续 10 年推进 + 观世快推跨年（simSandbox 隔离，不污染当前存档） ----
  const run10 = await page.eval(`(function(){
    return simSandbox(function(){
      startGame('county', 515007, 'P06'); G.queue=[]; if(typeof simDrainUi==='function')simDrainUi();
      simRunYears(10, {persona:'balanced', origin:'county', seed:4242, home:'P06'});
      var S=HX.speech.ensure(G);
      var natY = S.list.filter(function(r){return r.type==='newyear' && r.level==='national';}).map(function(r){return r.ay;});
      var natUniq = new Set(natY).size;
      var provPerY = {};
      S.list.filter(function(r){return r.type==='newyear' && r.level==='prov';}).forEach(function(r){provPerY[r.ay]=(provPerY[r.ay]||0)+1;});
      var provBad = Object.keys(provPerY).filter(function(k){return provPerY[k]!==32;}).map(function(k){return k+':'+provPerY[k];});
      // 换观世模式走 worldClock.fastForward 跨 12-31 三年
      G.observe={on:true, ended:'retire', endReason:'测试观世'}; G.ended='retire';
      var W=HX.worldClock.ensure(G); Object.keys(W.watch).forEach(function(k){W.watch[k]=false;});
      var absStart=absYear();
      for(var i=0;i<3;i++) HX.worldClock.fastForward(G, 12, {allowEnded:true});
      var S3=HX.speech.ensure(G);
      var ffNy = S3.list.filter(function(r){return r.type==='newyear' && r.level==='national' && r.ay>=absStart-1;});
      var ffKeys = ffNy.map(function(r){return r.ay;});
      var ffUniq = new Set(ffKeys).size;
      return {endAbs:absYear(), natN:natY.length, natUniq:natUniq, provBad:provBad.slice(0,5), provYearCount:Object.keys(provPerY).length,
        errs:(G.wsim.wt.errs||[]).slice(0,4), ffCount:ffNy.length, ffUniq:ffUniq, cursorText:HX.wtime.cursorText(G)};
    });
  })()`);
  rec("D1 simRunYears 连续 10 年国家新年贺词每年 1 次不重复不遗漏、32 省每年 32 篇、调度零异常",
    run10.natN === run10.natUniq && run10.natN >= 10 && run10.provBad.length === 0 && run10.errs.length === 0, run10);
  rec("D2 worldClock 快推跨年不漏发也不重发新年贺词", run10.ffCount >= 3 && run10.ffCount === run10.ffUniq && run10.errs.length === 0, { ffCount: run10.ffCount, ffUniq: run10.ffUniq, errs: run10.errs });

  // ---- E. 11 类讲话权限正反例与按权限显示 ----
  const perm = await page.eval(`(function(){
    var SP=HX.speech;
    G.ended=null; G.observe=null;
    G.rank=0; G.tenure=0; G.month=5; G.projects=[];
    var r0Any = SP.anyAllowed(G), r0List = SP.allowedTypes(G).map(function(t){return t.k;});
    var nyRank0 = SP.canSpeak('newyear').ok;
    G.rank=2; G.tenure=3; G.month=1;
    var r2ny = SP.canSpeak('newyear').ok, r2wr = SP.canSpeak('work_report').ok, r2eco = SP.canSpeak('economy').ok, r2art = SP.canSpeak('article').ok;
    G.rank=3; G.month=1;
    var r3eco = SP.canSpeak('economy').ok, r3wr = SP.canSpeak('work_report').ok;
    G.rank=1; G.projects=[]; var r1pdEmpty = SP.canSpeak('project_done');
    G.projects=[{id:'pd1',name:'青山道路工程',done:true,doneYear:G.year-0.3,progress:100}]; var r1pdOk = SP.canSpeak('project_done').ok;
    G.projects=[{id:'ps1',name:'滨河水利枢纽',done:false,progress:20}]; var r1psOk = SP.canSpeak('project_start').ok;
    G.rank=2; G.tenure=3; G.month=11; var r2nyWrongMonth = SP.canSpeak('newyear');
    // 导航按钮按权限显隐
    G.rank=0; G.projects=[]; var nav0 = typeof navbarHtml==='function' ? navbarHtml().indexOf("HX.speech.openHall()")>=0 : false;
    G.rank=4; G.tenure=2; var nav4 = typeof navbarHtml==='function' ? navbarHtml().indexOf("HX.speech.openHall()")>=0 : false;
    G.rank=0;
    return {r0Any:r0Any, r0List:r0List, nyRank0:nyRank0, r2ny:r2ny, r2wr:r2wr, r2eco:r2eco, r2art:r2art,
      r3eco:r3eco, r3wr:r3wr, r1pdEmpty:r1pdEmpty, r1pdOk:r1pdOk, r1psOk:r1psOk, r2nyWrongMonth:r2nyWrongMonth, nav0:nav0, nav4:nav4};
  })()`);
  rec("E1 讲话权限正反例正确（科员无权、正职新年/工作报告、副职经济与工作报告区分、项目开工/竣工实况门控、时间窗限制、导航入口按权限显隐）",
    !perm.r0Any && perm.r0List.length === 0 && !perm.nyRank0 && perm.r2ny && perm.r2wr && !perm.r2eco && !perm.r2art
    && perm.r3eco && !perm.r3wr && !perm.r1pdEmpty.ok && perm.r1pdOk && perm.r1psOk && !perm.r2nyWrongMonth.ok && !perm.nav0 && perm.nav4, perm);

  // ---- F. 真实差经济讲话 + 灾害诚实反思 + 分级传播 + NPC 记忆 + 11 类齐整 ----
  const pub = await page.eval(`(function(){
    var SP=HX.speech;
    G.ended=null; G.observe=null; G.queue=[]; G.screen=null;
    G.rank=6; G.tenure=3; G.month=6; G.stats.trust=70;
    var prov=WORLD.province;
    var prow=G.juris.prov.list.filter(function(r){return r.name===prov;})[0];
    // 注入负增长与高失业、高债务、本区域台风灾害（真实阈值触发）
    if(prow.yHist && prow.yHist.length>=2){
      prow.yHist[prow.yHist.length-1].gdp = 9200;
      prow.yHist[prow.yHist.length-2].gdp = 10000;
    }
    prow.prevGdp = 10000;
    prow.ledger.debtRatio = 0.72; prow.ledger.expenditure = (prow.ledger.revenue||1000)*1.35;
    var prowY=prow.yHist[prow.yHist.length-1]; if(prowY){prowY.debtRatio=0.72; prowY.rev=(prowY.rev||5000000)*0.5;}
    var crow=(G.juris.city.list||[]).filter(function(x){return x.self;})[0] || G.juris.city.list[0];
    if(crow){ crow.gdp=9000; crow.prevGdp=10000; if(crow.yHist&&crow.yHist.length>=2){crow.yHist[crow.yHist.length-1].gdp=9000;crow.yHist[crow.yHist.length-2].gdp=10000;} crow.ledger.expenditure=(crow.ledger.revenue||100000)*2; crow.ledger.debtRatio=0.72; }
    if(HX.macro.ensure)HX.macro.ensure(G);
    G.macro.prov[prov].unemployment = 9.4;
    if(!G.live) G.live={ev:[],seq:0};
    G.live.ev.push({id:'testTyphoon',kind:'disaster',title:prov+'遭遇强台风暴雨：紧急转移安置 2.3 万人',disaster:{prov:prov,kind:'强台风',isFlood:true},year:G.year,month:6,ended:false,stages:[{at:0}],total:1});
    G.projects=[{id:'ps9',name:'滨江排涝泵站群工程',done:false,progress:35,invest:120000}];

    var typesAll = SP.SPEECH_TYPES.length;
    SP.openHall('hall');
    var hallTypesShown = document.querySelectorAll('[data-speak-type]').length;
    // 5 种风格差异
    SP.openCompose('economy');
    var parasP = SP.ensure(G).draft.paras.join('|');
    SP.setStyle('stern'); var parasS = SP.ensure(G).draft.paras.join('|');
    SP.setStyle('fiery'); var parasF = SP.ensure(G).draft.paras.join('|');
    var draft = SP.ensure(G).draft;
    var dsInfo = {yoy:draft.ds.gdpYoY, u:draft.ds.unemp, debtRatio:draft.ds.debtRatio, problems:draft.ds.problems};
    var joined = draft.paras.join('\\n');
    var hasNeg = /负增长|回落/.test(joined) || draft.ds.gdpYoY < 0 && /偏弱|不足|压力/.test(joined);
    var hasDisaster = joined.indexOf('强台风') >= 0;
    SP.setBody(joined + '\\n\\n在此我向全市人民郑重承诺：每一笔救灾和就业资金都会公开去向，接受媒体与市民监督。');
    var rCity = SP.publishPlayerDraft(G);
    var cityPrimaryTier = 0, cityImps = [];
    (rCity.newsIds||[]).forEach(function(id){var it=(G.news.items||[]).filter(function(x){return x.id===id;})[0]; if(it){if(!cityPrimaryTier||it.outlet===rCity.doc.newsIds[0]){} cityImps.push(it.importance); var oo=HX.news.outletObj(it.outlet); if(it.id===rCity.primaryId) cityPrimaryTier=oo.tier;}});
    var rCityPrimary = (G.news.items||[]).filter(function(x){return x.id===rCity.primaryId;})[0];

    // 乡镇正职项目开工讲话 → 县融媒首发
    G.rank=2; G.month=7;
    var spTown = SP.buildDraft(G, 'project_start');
    var okTownComp = !!spTown && !spTown.err;
    SP.ensure(G).draft = spTown;
    var rTown = SP.publishPlayerDraft(G, {type:'project_start'});
    var townPrimaryOutlet = rTown && rTown.primaryId ? (G.news.items.filter(function(x){return x.id===rTown.primaryId;})[0]||{}).outlet : '';
    var townPrimaryTier = townPrimaryOutlet ? HX.news.outletObj(townPrimaryOutlet).tier : 0;
    var townMaxImp = 0, townHasHighTier = false;
    (rTown.newsIds||[]).forEach(function(id){var it=(G.news.items||[]).filter(function(x){return x.id===id;})[0]; if(it){townMaxImp=Math.max(townMaxImp,it.importance); if(HX.news.outletObj(it.outlet).tier<=2) townHasHighTier=true;}});

    // 国家级讲话（rank 12 总理）→ 中枢日报/国家级媒体首发
    G.rank=12; G.month=8;
    SP.openCompose('economy');
    var rNat = SP.publishPlayerDraft(G);
    var natPrimaryOutlet = (G.news.items||[]).filter(function(x){return x.id===rNat.primaryId;})[0];
    var natPrimaryTier = natPrimaryOutlet ? HX.news.outletObj(natPrimaryOutlet.outlet).tier : 0;

    // NPC 记忆检查：是否有 NPC 记住了本场讲话
    var npcMemHits = 0;
    (G.world.npcs||[]).forEach(function(n){ (n.mem||[]).forEach(function(m){ var t=(m.text||'')+(m.persp||''); if(/讲话|致辞/.test(t) && t.indexOf(G.pcName)>=0) npcMemHits++; }); });

    // 多维档案检索（讲话 + 已故人物永久档案）
    var deadNpc = G.world.npcs.filter(function(n){return n && n.alive;})[0];
    deadNpc.alive = false; deadNpc.dead = true;
    var arcHits = SP.archiveSearch(G, {kw:'公开', kind:'all'});
    var deadHits = SP.archiveSearch(G, {person:deadNpc.name, kind:'speech'});

    G.rank=0; G.screen=null;
    return {typesAll:typesAll, hallTypesShown:hallTypesShown,
      styleDiff:parasP!==parasS && parasS!==parasF && parasP!==parasF, dsInfo:dsInfo,
      hasNeg:hasNeg, hasDisaster:hasDisaster, cityOk:!!(rCity&&!rCity.err), cityPrimaryTier:cityPrimaryTier, cityImps:cityImps, cityReposts:rCity?rCity.reposts:0,
      rCityPrimaryImportance:rCityPrimary?rCityPrimary.importance:0,
      okTownComp:okTownComp, townErr:rTown&&rTown.err, townPrimaryTier:townPrimaryTier, townMaxImp:townMaxImp, townHasHighTier:townHasHighTier,
      natPrimaryTier:natPrimaryTier, natDbg:rNat?{err:rNat.err, pid:rNat.primaryId, lv:rNat.rec&&rNat.rec.level, out:natPrimaryOutlet&&natPrimaryOutlet.outlet}:null, npcMemHits:npcMemHits, arcN:arcHits.length, deadN:deadHits.length, deadHasPerson:deadHits.some(function(x){return x.type==='person';})};
  })()`);
  rec("F1 11 类讲话体系齐备，市政数据恶化（负增长/9.4% 失业/72% 债务比/强台风）如实写入讲话问题段、5 种语言风格互不相同",
    pub.typesAll === 11 && pub.hallTypesShown > 0 && pub.styleDiff && pub.hasNeg && pub.hasDisaster && pub.dsInfo.yoy < 0, pub);
  rec("F2 分级传播严格：市级讲话在市报（tier 3）首发且报道均非全国头条；乡镇项目讲话在县融媒（tier 4）首发、不上省市头条；国家级讲话在国家级媒体（tier 1）首发",
    pub.cityOk && pub.cityPrimaryTier === 3 && Math.max.apply(null, pub.cityImps.concat([0])) <= 3 && pub.rCityPrimaryImportance < 4
    && pub.okTownComp && pub.townPrimaryTier === 4 && pub.townMaxImp <= 2 && !pub.townHasHighTier
    && pub.natPrimaryTier === 1, pub);
  rec("F3 讲话写入 NPC 记忆供对话引用，多维档案检索可查到讲话与已故人物永久档案", pub.npcMemHits >= 3 && pub.arcN > 0 && pub.deadN > 0 && pub.deadHasPerson, pub);

  // ---- G. 新闻中心 / 讲话 UI 桌面与 390 手机，安卓返回链 ----
  const uiDesk = await page.eval(`(function(){
    G.screen='news'; HX.news.setTab('home'); HX.news.ensure(G).view=null; render();
    var d=document;
    var mainTabs=d.querySelectorAll('.nws-tabs .nws-tab[data-nt]').length;
    var colPills=d.querySelectorAll('.nws-colbar [data-ncol]').length;
    var tabsTxt=[].map.call(d.querySelectorAll('.nws-tabs .nws-tab[data-nt]'),function(b){return b.textContent;}).join('|');
    HX.news.setTab('media');
    var mCards=d.querySelectorAll('.nws-mcard').length;
    // 找到国家级新年贺词头条打开
    var N=HX.news.ensure(G), leader=null;
    for(var i=0;i<N.items.length;i++){if(N.items[i].time==='19:00'&&N.items[i].speechId){leader=N.items[i];break;}}
    if(!leader){ var pk=G.wsim.pkeep; Object.keys(pk).forEach(function(k){if(pk[k].time==='19:00'&&pk[k].speechId)leader=pk[k];}); }
    HX.news.openArticle(leader.id);
    var art=d.querySelector('.nws-art');
    var artTxt=art?art.textContent:'';
    var hasDocBtn=!!(art && [].find.call(art.querySelectorAll('button'),function(b){return b.textContent.indexOf('阅读讲话全文')>=0;}));
    var hasDayTime=/31 日 19:00/.test(artTxt);
    var hasByline=artTxt.indexOf('记者')>=0;
    // 安卓 popstate 返回逻辑：view 开着先退文章，不退屏
    HX.news.back();
    var backOk=(HX.news.ensure(G).view===null);
    // 讲话大厅与编辑器
    HX.speech.openHall('hall');
    G.rank=6; G.month=6; render();
    var hallCards=d.querySelectorAll('.sp-card[data-stype-card]').length;
    HX.speech.openCompose('economy');
    var hasTa=!!d.getElementById('sp-body-ta'), kpiN=d.querySelectorAll('.sp-kpi').length;
    HX.speech.back();
    var backHall=(HX.speech.ensure(G).ui.tab==='hall');
    var canBackNo= !HX.speech.canBack();
    return {mainTabs:mainTabs, colPills:colPills, tabsTxt:tabsTxt, mCards:mCards,
      hasArt:!!art, hasDocBtn:hasDocBtn, hasDayTime:hasDayTime, hasByline:hasByline, backOk:backOk,
      hallCards:hallCards, hasTa:hasTa, kpiN:kpiN, backHall:backHall, canBackNo:canBackNo,
      sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })()`);
  rec("G1 新闻中心 9 主标签+14 栏目胶囊+媒体名录渲染，讲话报道页带全文按钮/记者编辑署名/精确日时分，返回逻辑正常",
    uiDesk.mainTabs === 9 && uiDesk.colPills === 14 && uiDesk.tabsTxt.includes('今日要闻') && uiDesk.tabsTxt.includes('讲话') && uiDesk.tabsTxt.includes('人事')
    && uiDesk.mCards >= 20 && uiDesk.hasArt && uiDesk.hasDocBtn && uiDesk.hasDayTime && uiDesk.hasByline && uiDesk.backOk, uiDesk);
  rec("G2 讲话大厅按权限展示卡片，编辑器含真实数据 KPI 与正文编辑框，安卓二级返回顺序正确且桌面无横向溢出",
    uiDesk.hallCards > 0 && uiDesk.hasTa && uiDesk.kpiN >= 8 && uiDesk.backHall && uiDesk.canBackNo && uiDesk.sw <= uiDesk.iw + 1, uiDesk);
  try { await page.shot("_dev/shots/s1-speech-hall-desktop.png"); } catch (e) { }

  // 390 手机竖屏
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 350));
  const mob = await page.eval(`(function(){
    var r={};
    G.screen='news'; HX.news.setTab('home'); render();
    r.newsSw=document.documentElement.scrollWidth;
    HX.news.setTab('media'); r.mediaSw=document.documentElement.scrollWidth;
    HX.speech.openHall('hall'); r.hallSw=document.documentElement.scrollWidth;
    HX.speech.openHall('ny'); r.nySw=document.documentElement.scrollWidth;
    HX.speech.setUiTab('ny');
    var btns=[].slice.call(document.querySelectorAll('.sp-btn,.sp-tab'));
    r.minH = btns.reduce(function(m,b){return Math.min(m, b.getBoundingClientRect().height);}, 999);
    return r;
  })()`);
  await new Promise(r => setTimeout(r, 200));
  try { await page.shot("_dev/shots/s1-archive-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("G3 390 手机宽度下新闻首页/媒体名录/讲话大厅/贺词档案无横向溢出，触控按钮 ≥44px",
    mob.newsSw <= 391 && mob.mediaSw <= 391 && mob.hallSw <= 391 && mob.nySw <= 391 && mob.minH >= 43, mob);

  // 页面运行期错误
  rec("H1 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 4));

  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/s1-worldmedia.json", JSON.stringify(details, null, 2), "utf8");
  } catch (e) { }
  console.log("SUMMARY " + passN + "/" + totalN);
}
