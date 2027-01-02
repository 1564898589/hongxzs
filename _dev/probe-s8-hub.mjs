// 世界生态升级 阶段八 专探针：国家历史档案馆 HX.natArc + 世界动态中心 HX.wcenter + 年度日历 HX.ycal
// A 模块结构 · B 档案馆十三类/检索/永久人物/传承 · C 动态中心六栏/职级过滤 · D 年度日历 · H 存档 · I 界面 · J 性能 · K 异常
// 运行：node _dev/_run_with_srv.mjs _dev/probe-s8-hub.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s8-hub.json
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

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A. 模块结构 ----
  const a = await page.eval(`(function(){try{
    var hasA=!!(window.HX&&HX.natArc), hasW=!!(window.HX&&HX.wcenter), hasY=!!(window.HX&&HX.ycal);
    if(!hasA||!hasW||!hasY) return {hasA:hasA, hasW:hasW, hasY:hasY};
    var ov=HX.natArc.overview(G,true);
    return {hasA:hasA, hasW:hasW, hasY:hasY, cats:HX.natArc.CAT_ORDER.length, catN:Object.keys(HX.natArc.CAT_N).length,
      ycKind:Object.keys(HX.ycal.KIND).length, aFlags:HX.natArc.selfTest(G), wFlags:HX.wcenter.selfTest(G), yFlags:HX.ycal.selfTest(G),
      total0:ov.total, counts0:ov.counts};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("A1 模块与结构：HX.natArc / HX.wcenter / HX.ycal 就绪，档案馆十三类与日历六类节点齐备，自检零告警",
    a.hasA && a.hasW && a.hasY && a.cats === 13 && a.catN === 13 && a.ycKind === 6 && a.aFlags && a.aFlags.length === 0 && a.wFlags && a.wFlags.length === 0 && a.yFlags && a.yFlags.length === 0 && a.total0 > 0, a);

  // ---- B. 档案馆：推进 24 个月后聚合 ----
  const b1 = await page.eval(`(function(){try{
    G.energy=100;
    var t0=performance.now(); var err=null;
    try{ for(var i=0;i<24;i++){ if(G.queue&&G.queue.length)G.queue=[]; G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); } }catch(e){ err=String(e&&e.stack||e); }
    var ms=Math.round(performance.now()-t0);
    var t1=performance.now();
    var ov=HX.natArc.overview(G,true);
    var colMs=Math.round(performance.now()-t1);
    var list=HX.natArc.collect(G,true);
    var zero=[]; HX.natArc.CAT_ORDER.forEach(function(c){ if(!ov.counts[c]) zero.push(c); });
    var y0=absYearOf(G.year);
    var badY=list.filter(function(x){return x.y>y0+1||(x.y>0&&x.y<1900);});
    var badByCat={}; badY.forEach(function(x){ badByCat[x.cat]=(badByCat[x.cat]||0)+1; });
    return {err:err, ms:ms, colMs:colMs, total:ov.total, counts:ov.counts, zero:zero, ymin:ov.ymin, ymax:ov.ymax, curAbs:y0, badY:badY.length, badByCat:badByCat, badSample:badY.slice(0,3).map(function(x){return {cat:x.cat,y:x.y,title:x.title};}),
      flags:HX.natArc.selfTest(G), errs:HX.wtime.ensure(G).errs.length, n:list.length};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("B1 国家历史档案馆聚合（24 个月真实推进）：十三类全部有档（大事记/年度新闻/讲话/报告/人事/工程/企业/经济/社会/外交/人物/事故/政策），全部条目年份落在合理区间（无二次换算的越界年份），聚合耗时可控、自检零告警、时钟零异常",
    !b1.err && b1.total >= 150 && b1.zero.length === 0 && b1.ymax >= b1.curAbs && b1.ymax <= b1.curAbs + 1 && b1.ymin <= b1.curAbs && b1.badY === 0 && b1.colMs < 3000 && b1.flags.length === 0 && b1.errs === 0, b1);

  // ---- B2 多维检索 ----
  const b2 = await page.eval(`(function(){try{
    var all=HX.natArc.search(G,{cat:'all'});
    var items=all.items||[];
    var itKw=null; for(var i=0;i<items.length;i++){ if(items[i].title&&items[i].title.length>=5){ itKw=items[i]; break; } }
    var kw=itKw?itKw.title.slice(0,4):'会议';
    var rKw=HX.natArc.search(G,{cat:'all',kw:kw});
    var itY=null; for(var j=0;j<items.length;j++){ if(items[j].y>1900){ itY=items[j]; break; } }
    var rY=HX.natArc.search(G,{cat:'all',fromY:itY.y,toY:itY.y});
    var yBad=rY.items.filter(function(x){return x.y!==itY.y;}).length;
    var itR=null; for(var k=0;k<items.length;k++){ if(items[k].region&&items[k].region.length>=2){ itR=items[k]; break; } }
    var rR=HX.natArc.search(G,{cat:'all',region:itR.region});
    var pItems=HX.natArc.search(G,{cat:'person'}).items;
    var itP=null; for(var p=0;p<pItems.length;p++){ if(pItems[p].person&&pItems[p].person.length>=2){ itP=pItems[p]; break; } }
    var rP=HX.natArc.search(G,{cat:'all',person:itP.person});
    var rC=HX.natArc.search(G,{cat:'chronicle'});
    var cBad=rC.items.filter(function(x){return x.cat!=='chronicle';}).length;
    var ov=HX.natArc.overview(G);
    return {allTotal:all.total, kw:kw, kwTotal:rKw.total, y:itY.y, yTotal:rY.total, yBad:yBad, reg:itR.region, regTotal:rR.total,
      per:itP.person, perTotal:rP.total, cTotal:rC.total, cBad:cBad, cExpect:ov.counts.chronicle, cap:items.length};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("B2 多维检索：关键词命中、按年份区间过滤（结果年份全部等于区间年）、按地区命中、按人物命中、按类别过滤（全部为所选类别），结果上限 200 条",
    !b2.err && b2.allTotal >= 150 && b2.kwTotal >= 1 && b2.yTotal >= 1 && b2.yBad === 0 && b2.regTotal >= 1 && b2.perTotal >= 1 && b2.cTotal >= 1 && b2.cBad === 0 && b2.cap <= 200 && b2.cTotal === Math.min(b2.cExpect, 200), b2);

  // ---- B3 退休/已故人物永久档案 + 新一代干部历史认知 ----
  const b3 = await page.eval(`(function(){try{
    var A=HX.worldArc.ensure(G), ppl=A.people||{};
    var dead=0, retired=0;
    Object.keys(ppl).forEach(function(id){ var r=ppl[id]; if(!r) return; if(r.alive===false||r.status==='dead'||r.death) dead++; else if(r.status==='retire'||r.status==='retired'||r.retire) retired++; });
    var ov=HX.natArc.overview(G,true);
    var pList=HX.natArc.search(G,{cat:'person'}).items;
    var pWithRef=pList.filter(function(x){return x.ref&&x.ref.type==='npc'&&x.ref.id;}).length;
    var npcs=(G.world&&G.world.npcs)||[];
    var npc=null; for(var i=0;i<npcs.length;i++){ if(npcs[i]&&npcs[i].name&&npcs[i].alive!==false){ npc=npcs[i]; break; } }
    var prov=HX.speech.playerLevelInfo(G).prov||'';
    /* 临时注入一位本地区退休前辈，验证档案传承检索（只读聚合，不落盘字段） */
    var tid='zz_arc_test';
    A.people[tid]={id:tid, name:'测试前辈', status:'retire', alive:true, title:'原县长', region:prov, home:prov, retire:{y:absYearOf(G.year)-1, m:3, note:'到龄退休'}, posts:[{y:absYearOf(G.year)-1, title:'县长', org:prov, src:'测试'}]};
    HX.natArc._clearCache();
    var npc2={id:'zz_npc_test', name:'新干部', place:prov, home:prov};
    var brief=HX.natArc.npcBrief(G, npc2);
    var ov2=HX.natArc.overview(G,true);
    delete A.people[tid];
    HX.natArc._clearCache();
    var ov3=HX.natArc.overview(G,true);
    var learn=npc?HX.natArc.npcLearn(G, npc.id):null;
    var arcBriefN=npcs.filter(function(n){return n&&n.arcBrief;}).length;
    return {dead:dead, retired:retired, personCount:ov.counts.person, pListN:pList.length, pWithRef:pWithRef,
      brief:brief, briefHit:/测试前辈/.test(brief)&&/已退休/.test(brief), ov2Delta:ov2.counts.person-ov.counts.person, ov3Back:ov3.counts.person===ov.counts.person,
      learn:learn, arcBriefN:arcBriefN};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("B3 人物永久档案与历史传承：已故/退休人物在人物生平类可查（可跳转永久人物卡）；新一代干部经档案馆了解本地区退休前辈（含姓名/曾任职务/已退休），认知摘要可随 NPC 生成",
    !b3.err && b3.personCount >= 5 && b3.pListN >= 5 && b3.pWithRef >= 5 && b3.briefHit && b3.ov2Delta >= 1 && b3.ov3Back && b3.learn && b3.learn.brief && b3.learn.brief.indexOf('国家历史档案馆') >= 0, b3);

  // ---- C. 世界动态中心 ----
  const c1 = await page.eval(`(function(){try{
    var secs=HX.wcenter.sections(G);
    var ks=secs.map(function(s){return s.k;});
    var counts={}; secs.forEach(function(s){ counts[s.k]=s.items.length; });
    var nonEmpty=secs.filter(function(s){return s.items.length>0;}).length;
    var badGo=0, goN=0;
    secs.forEach(function(s){ s.items.forEach(function(it){ if(it.go){ goN++; if(!/^(HX\\.(news\\.openArticle|gov\\.open|weather\\.open|opinion\\.open|society\\.open|worldArc\\.openNpc|econ\\.open|culture\\.open)\\()|^openScreen\\('live'\\)$/.test(it.go)) badGo++; } }); });
    var flag=HX.wcenter.selfTest(G);
    var html=HX.wcenter.screenHtml();
    return {ks:ks, counts:counts, nonEmpty:nonEmpty, goN:goN, badGo:badGo, flag:flag, htmlLen:html.length, hasTitle:html.indexOf('世界动态中心')>=0};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("C1 世界动态中心六栏：国家/所在地区/重要人物/企业/社会/重要待处理事件结构齐全，多栏有真实内容，跳转指令全部合法，自检零告警",
    !c1.err && c1.ks.length === 6 && c1.ks[0] === 'nation' && c1.ks[1] === 'local' && c1.ks[2] === 'people' && c1.ks[3] === 'ent' && c1.ks[4] === 'soc' && c1.ks[5] === 'todo'
    && c1.nonEmpty >= 4 && c1.goN >= 8 && c1.badGo === 0 && c1.flag.length === 0 && c1.hasTitle && c1.htmlLen > 600, c1);

  // ---- C2 待处理事件按职级过滤 ----
  const c2 = await page.eval(`(function(){try{
    var bak={rank:G.rank, p2:JSON.parse(JSON.stringify(G.place2||{}))};
    G.rank=0;
    var sTown=HX.wcenter.sections(G).filter(function(s){return s.k==='todo';})[0];
    var townN=sTown?sTown.items.length:0;
    var townTexts=(sTown?sTown.items:[]).map(function(x){return x.t;});
    G.rank=9;
    var sNat=HX.wcenter.sections(G).filter(function(s){return s.k==='todo';})[0];
    var natN=sNat?sNat.items.length:0;
    G.rank=bak.rank; G.place2=bak.p2;
    return {townN:townN, natN:natN, townTexts:townTexts.slice(0,3), lv:HX.speech.playerLevelInfo(G).level};
  }catch(e){return {err:String(e)};}})()`);
  rec("C2 重要待处理事件按职级过滤：乡镇级只看到权限内的待办，省级/国家级可见待办不少于乡镇级（职级越高可见越多）",
    !c2.err && c2.natN >= c2.townN && c2.natN >= 1, c2);

  // ---- D. 年度日历 ----
  const d1 = await page.eval(`(function(){try{
    var cur=absYearOf(G.year);
    var cal=HX.ycal.build(G, cur);
    var n=0; cal.months.forEach(function(m){ n+=m.items.length; });
    var dec=cal.months[11].items.map(function(x){return x.text;}).join('|');
    var feb=cal.months[1].items.map(function(x){return x.text;}).join('|');
    var sep=cal.months[8].items.map(function(x){return x.text;}).join('|');
    var oct=cal.months[9].items.map(function(x){return x.text;}).join('|');
    var kinds={}; cal.months.forEach(function(m){ m.items.forEach(function(it){ kinds[it.kind]=(kinds[it.kind]||0)+1; }); });
    var calPrev=HX.ycal.build(G, cur-1);
    var nPrev=0; calPrev.months.forEach(function(m){ nPrev+=m.items.length; });
    var kindsAll={}; calPrev.months.forEach(function(m){ m.items.forEach(function(it){ kindsAll[it.kind]=(kindsAll[it.kind]||0)+1; }); });
    Object.keys(kinds).forEach(function(k){ kindsAll[k]=(kindsAll[k]||0)+kinds[k]; });
    return {cur:cur, months:cal.months.length, n:n, decHasNewYear:/新年贺词/.test(dec), febHasCJ:/春节/.test(feb), gamesInSepOct:/全国运动会/.test(sep+oct),
      kinds:kinds, kindsAll:kindsAll, nPrev:nPrev, flags:HX.ycal.selfTest(G)};
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  rec("D1 年度日历：12 个月、节点≥20；12 月含国家新年贺词与省级新年致辞；2 月含春节等节令；当年（全运会年份）9/10 月含全运会；六类节点（会议/节假日/重要讲话/政策/项目/社会）在当年与上一年均出现；上一年同样可查",
    !d1.err && d1.months === 12 && d1.n >= 20 && d1.decHasNewYear && d1.febHasCJ && d1.gamesInSepOct && d1.nPrev >= 20
    && Object.keys(d1.kindsAll).length >= 6 && d1.kindsAll.meet >= 20 && d1.kindsAll.holiday >= 10 && d1.kindsAll.speech >= 3 && d1.kindsAll.project >= 1 && d1.kindsAll.soc >= 10 && d1.flags.length === 0, d1);

  // ---- H. 存档往返（只读聚合，不新增存档字段） ----
  const h = await page.eval(`(function(){try{
    G.screen=null;
    var txt=grabSaveText(G)||''; var o=JSON.parse(txt);
    try{ if(typeof inflateSave==='function') inflateSave(o); }catch(e){}
    var txt2=grabSaveText(G)||'';
    var keys=['natArc','wcenter','ycal','hub'].filter(function(k){return Object.prototype.hasOwnProperty.call(G,k);});
    return {len:txt.length, same:txt===txt2, newKeys:keys, aFlags:HX.natArc.selfTest(G), wFlags:HX.wcenter.selfTest(G), yFlags:HX.ycal.selfTest(G)};
  }catch(e){return {err:String(e)};}})()`);
  rec("H1 存档往返：档案馆/动态中心/日历全部只读聚合，不在 G 上新增存档字段，同档两次写盘一致，自检零告警，体量可控",
    !h.err && h.same && h.newKeys.length === 0 && h.aFlags.length === 0 && h.wFlags.length === 0 && h.yFlags.length === 0 && h.len < 6500000, h);

  // ---- I. 界面 1440 / 390 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(250);
  const ui = await page.eval(`(function(){try{
    var r={};
    G.screen=null; render();
    var body=document.body.innerText;
    r.navA=body.indexOf('历史档案馆')>=0; r.navW=body.indexOf('世界动态')>=0; r.navY=body.indexOf('年度日历')>=0;
    HX.natArc.open();
    r.aWrap=!!document.querySelector('.hb-wrap');
    r.aChips=document.querySelectorAll('.hb-chip').length;
    r.aRows=document.querySelectorAll('.hb-row').length;
    r.aSw=document.documentElement.scrollWidth; r.iw=window.innerWidth;
    var it=HX.natArc.search(G,{cat:'all'}).items[0];
    HX.natArc.sel(it.id);
    r.aDetail=document.querySelectorAll('.hb-detail').length;
    r.aDetailTxt=document.querySelector('.hb-detail')?document.querySelector('.hb-detail').innerText.length:0;
    HX.natArc.setCat('chronicle');
    r.aChron=document.querySelectorAll('.hb-row').length;
    HX.natArc.setCat('all');
    var aBtns=[].slice.call(document.querySelectorAll('.hb-chip,.hb-btn'));
    r.aMinH=aBtns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.aCanBack=HX.natArc.canBack();
    HX.wcenter.open();
    r.wWrap=!!document.querySelector('.hb-wrap');
    r.wSec=document.querySelectorAll('.hb-sec').length;
    r.wChips=document.querySelectorAll('.hb-chip').length;
    r.wSw=document.documentElement.scrollWidth;
    HX.wcenter.setSec('todo'); r.wSec1=document.querySelectorAll('.hb-sec').length;
    HX.wcenter.setSec('all');
    HX.ycal.open();
    r.yWrap=!!document.querySelector('.hb-wrap');
    r.yMonths=document.querySelectorAll('.hb-month').length;
    r.yCur=document.querySelectorAll('.hb-month.cur').length;
    r.ySw=document.documentElement.scrollWidth;
    var y0=HX.ycal._ui.year;
    HX.ycal.step(-1); r.yStep=HX.ycal._ui.year===y0-1; r.ySw2=document.documentElement.scrollWidth;
    HX.ycal.setYear(y0);
    var yBtns=[].slice.call(document.querySelectorAll('.hb-btn'));
    r.yMinH=yBtns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.wCanBack=HX.wcenter.canBack(); r.yCanBack=HX.ycal.canBack();
    return r;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,240)};}})()`);
  try { await page.shot("_dev/shots/s8-natarc-desktop.png"); } catch (e) { }
  rec("I1 桌面 1440 国家历史档案馆：导航入口存在（历史档案馆/世界动态/年度日历）、14 类别标签、档案列表与详情展开、类别切换正常、无横向溢出、触控≥36px、返回栈顶层",
    !ui.err && ui.navA && ui.navW && ui.navY && ui.aWrap && ui.aChips === 14 && ui.aRows >= 1 && ui.aSw <= ui.iw + 1 && ui.aDetail === 1 && ui.aDetailTxt >= 20 && ui.aChron >= 1 && ui.aMinH >= 35 && ui.aCanBack === false, ui);
  rec("I2 桌面 1440 世界动态中心与年度日历：六栏卡片与栏目切换、12 月网格且当前月高亮、切换年份生效、无横向溢出、触控≥36px",
    !ui.err && ui.wWrap && ui.wSec === 6 && ui.wChips === 7 && ui.wSw <= ui.iw + 1 && ui.wSec1 === 1 && ui.yWrap && ui.yMonths === 12 && ui.yCur === 1 && ui.ySw <= ui.iw + 1 && ui.yStep && ui.ySw2 <= ui.iw + 1 && ui.yMinH >= 35 && ui.wCanBack === false && ui.yCanBack === false, ui);

  await page.eval("(function(){try{HX.ycal.open();}catch(e){}})()");
  await sleep(120);
  try { await page.shot("_dev/shots/s8-ycal-desktop.png"); } catch (e) { }

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(350);
  const mob = await page.eval(`(function(){try{
    var r={};
    HX.natArc.open(); r.a1=document.documentElement.scrollWidth;
    var it=HX.natArc.search(G,{cat:'all'}).items[0]; HX.natArc.sel(it.id); r.a2=document.documentElement.scrollWidth;
    HX.wcenter.open(); r.w1=document.documentElement.scrollWidth;
    HX.wcenter.setSec('todo'); r.w2=document.documentElement.scrollWidth;
    HX.ycal.open(); r.y1=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.hb-btn'));
    r.btnMinH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    return r;
  }catch(e){return {err:String(e)};}})()`);
  try { await page.shot("_dev/shots/s8-ycal-mobile390.png"); } catch (e) { }
  await page.eval("(function(){try{HX.wcenter.open();}catch(e){}})()");
  await sleep(120);
  try { await page.shot("_dev/shots/s8-wcenter-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("I3 手机 390：档案馆（含详情展开）/世界动态/年度日历三屏均无横向溢出，主要按钮 ≥44px",
    !mob.err && mob.a1 <= 391 && mob.a2 <= 391 && mob.w1 <= 391 && mob.w2 <= 391 && mob.y1 <= 391 && mob.btnMinH >= 43, mob);

  // ---- J. 性能：快进 3 年，档案聚合仍快、自检零告警 ----
  const j = await page.eval(`(function(){try{
    G.energy=100;
    var y0=G.year;
    try{ if(typeof simRunYears==='function') simRunYears(3,{}); }catch(e){ return {err:String(e&&e.stack||e)}; }
    var t0=performance.now();
    var ov=HX.natArc.overview(G,true);
    var colMs=Math.round(performance.now()-t0);
    var r=HX.natArc.search(G,{cat:'all',kw:'会议'});
    return {y0:y0, y:G.year, total:ov.total, colMs:colMs, kwN:r.total, aFlags:HX.natArc.selfTest(G), wFlags:HX.wcenter.selfTest(G), yFlags:HX.ycal.selfTest(G),
      errs:HX.wtime.ensure(G).errs.length};
  }catch(e){return {err:String(e)};}})()`);
  rec("J1 快进 3 年：档案馆聚合随年代增长（条目更多）、单次聚合仍 < 3 秒、三模块自检零告警、时钟零异常",
    !j.err && j.y === j.y0 + 3 && j.total >= b1.total && j.colMs < 3000 && j.aFlags.length === 0 && j.wFlags.length === 0 && j.yFlags.length === 0 && j.errs === 0, j);

  const errors = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  rec("K1 全程无脚本异常", errors.length === 0, errors.slice(0, 3));

  fs.writeFileSync("_dev/v1.0-audit/s8-hub.json", JSON.stringify({ pass: passN, total: totalN, fails, details }, null, 1));
  console.log("SUMMARY probe-s8-hub " + passN + "/" + totalN);
  if (fails.length) process.exitCode = 1;
}
