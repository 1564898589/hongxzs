// 第六章探针：高级沙盒控制台。只打印 FAIL + SUMMARY，证据落盘。
// 用法：node _dev/cdp.mjs _dev/probe-console.mjs   （需 8780 预览服务）
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof HX!=='undefined'&&HX.console&&typeof EVENTS!=='undefined'&&typeof startGame==='function'", 20000);
  await page.eval("(function(){window.confirm=function(){return true;};Object.keys(localStorage).filter(function(k){return /_sbx|_dev2$|_dev_s2$|_dev3$|_dev_s3$/.test(k);}).forEach(function(k){localStorage.removeItem(k);});startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  const VER = await page.eval("playerVersion()");
  mkdirSync("_dev/shots", { recursive: true });
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });

  // ---- 第一段：正式档里的界面与改动 ----
  const A = await page.eval(`(function(){
    var R={},C=HX.console,asks=0;
    /* 正式档里每项修改先问一次：go() 像真人一样点到不再弹确认 */
    function go(k,a,b,c){var r;for(var i=0;i<4;i++){r=C.act(k,a,b,c);if(!C._ui().confirm)break;asks++;}return r;}
    var nav=[].slice.call(document.querySelectorAll('.nb')).filter(function(b){return /高级沙盒/.test(b.textContent);})[0];
    R.navFound=!!nav; if(nav)nav.click();
    R.screen=(G.screen==='console')&&!!document.querySelector('.scr-sbx');
    R.cols=getComputedStyle(document.querySelector('.sbx-wrap')).gridTemplateColumns.split(' ').length;
    R.cats=document.querySelectorAll('.sbx-cat').length;
    R.normalKey=slotKey(1);
    R.banner0=/正式档：/.test((document.querySelector('.sbx-banner')||{}).textContent||'');
    function npc(){return G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&!x.biz&&x.tier==='town';})[3];}
    var n=npc(),id=n.id,name0=n.name;
    C.act('sel',id);
    var inp=document.querySelector('[data-sbx-in="pf"][data-f="name"]');
    R.pfFound=!!inp; if(inp){inp.value='沙盒测名';inp.dispatchEvent(new Event('input',{bubbles:true}));}
    var q=function(){return document.querySelector('[data-sbx="pedit"][data-a="'+id+'"][data-b="name"]');};
    q().click();
    R.confirmShown=!!document.querySelector('[data-sbx-confirm]');
    R.nameAfterFirst=findNpc(id).name===name0;
    q().click();   /* 重绘后旧节点已脱离文档，重新找按钮再点 */
    R.nameChanged=findNpc(id).name==='沙盒测名';
    R.hist1=C.hist().length;R.sbxUsed=!!G.sbxUsed;R.bakMeta=JSON.parse(localStorage.getItem(slotPtrKey('_sbxbak1_meta'))||'null');
    R.undoMsg=(C.act('undo')||{}).msg;
    R.nameRestored=findNpc(id).name===name0;R.undone=C.hist()[0].undone===true;
    C.act('redo');R.nameRedone=findNpc(id).name==='沙盒测名';
    C.act('undo');
    go('persona',id,'amb',0.9);R.amb=findNpc(id).persona.amb;
    go('pscale',id,'probity',0.2);R.pro=findNpc(id).probity;
    var boss0=(G.npc&&G.npc.boss&&G.npc.boss.wid)||null;
    go('status',boss0,'retire');var bp=findNpc(boss0);
    R.retireOk=bp.status==='retire'&&bp.alive!==false&&!!bp.retireYear;
    R.circleRefilled=(G.npc.boss.wid!==boss0)&&(function(){var b=findNpc(G.npc.boss.wid);return b&&b.alive!==false&&b.status==='active';})();
    C.act('undo');R.retireUndone=findNpc(boss0).status==='active';
    var chief=W_TITLES.town.chiefs[0];
    go('post',id,'town',chief);
    var same=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.tier==='town'&&x.title===chief;});
    R.postTitle=findNpc(id).title===chief;R.seatOne=same.length===1;R.termsPushed=(findNpc(id).terms||[]).some(function(t){return t.title===chief;});
    C.act('undo');
    go('rel',id,'like',-55);R.rel=getRel(id).like===-55;
    var other=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==id&&!bondBetween(id,x.id);})[0];
    var nb0=G.world.bonds.length;go('bondAdd',id,other.id,'rival',0.7);R.bondAdded=G.world.bonds.length===nb0+1&&!!bondBetween(id,other.id);
    var bi=bondsOf(id).indexOf(bondBetween(id,other.id));
    C.act('bondDel',id,bi);R.bondDelAsk=G.world.bonds.length===nb0+1&&!!C._ui().confirm;C.act('bondDel',id,bi);R.bondDeleted=G.world.bonds.length===nb0;
    C.act('undo');R.bondBack=G.world.bonds.length===nb0+1;
    go('memAdd',id,'探针：欠了一个人情。');R.mem=(findNpc(id).mem||[]).some(function(m){return /探针/.test(m.text||m.t||'');});
    var W=HX.wealth.ensure(G),cash0=W.cash,led0=W.ledger.length;
    go('cash',cash0+1234.5);R.cash=HX.wealth.ensure(G).cash===+(cash0+1234.5).toFixed(2);R.ledger=HX.wealth.ensure(G).ledger.length===led0+1;
    go('cash',cash0);
    var prov=G.juris.prov.list.filter(function(x){return !x.isNation;})[0].name;
    var rowFn=function(){return G.juris.prov.list.filter(function(x){return x.name===prov;})[0];};
    var before=rowFn().enterprises.length;
    go('entCreate',prov,'探针测试厂','制造业');
    var row=rowFn(),te=row.enterprises.filter(function(x){return x.sbxTest;})[0];
    R.entCreated=!!te&&row.enterprises.length===before+1;
    var tkey='prov|'+prov+'|'+te.id;
    C.act('entDel',tkey);R.testDelAsk=rowFn().enterprises.length===before+1&&!!C._ui().confirm;C.act('entDel',tkey);R.testDeleted=rowFn().enterprises.length===before;
    C.act('undo');R.entBack=rowFn().enterprises.length===before+1;
    row=rowFn();var fe=row.enterprises.filter(function(x){return !x.sbxTest&&x.status!=='bankrupt';})[0],fkey='prov|'+prov+'|'+fe.id;
    C.act('entDel',fkey);R.f1=rowFn().enterprises.length===before+1&&!!C._ui().confirm&&/正式企业/.test(C._ui().confirm.text);
    C.act('entDel',fkey);R.f2=rowFn().enterprises.length===before+1&&!!C._ui().confirm&&/第二次确认/.test(C._ui().confirm.text);
    C.act('entDel',fkey);R.formal3=rowFn().enterprises.length===before;
    C.act('undo');R.formalBack=rowFn().enterprises.length===before+1;
    var y0=absYear(),m0=G.month;
    C.act('setDate',y0+2,3);R.setDateAsk=absYear()===y0&&!!C._ui().confirm;
    C.act('setDate',y0+2,3);
    R.setDate=absYear()===y0+2&&G.month===3;
    R.schedReset=G.sched&&G.sched.cur===0;
    C.act('undo');R.dateBack=G.month===m0&&absYear()===y0;
    G.queue.push({event:{id:'q',title:'t',text:'t',choices:[]}});
    R.setDateBlocked=(go('setDate',y0+1,5)||{}).ok===false;
    R.ffBlocked=(go('ff',2)||{}).ok===false;
    G.queue=[];
    var mm0=G.year*12+G.month;
    var ffr=go('ff',3);
    R.ffOk=(ffr&&ffr.ok===true)&&(G.year*12+G.month>mm0);
    R.ffTxt=ffr&&ffr.msg;
    var q0=G.queue.length;var ev=EVENTS.filter(function(e){return e.choices&&e.choices.length>1&&!e.major;})[0];
    go('fire',ev.id);R.fired=G.queue.length===q0+1&&G.queue[G.queue.length-1].event._sbx===true;
    go('ecreate','探针事件','测试正文','competence|7');
    var last=G.queue[G.queue.length-1].event;
    R.ecreate=last.title==='探针事件'&&last.choices[0].fx.competence[0]===7;
    G.queue=G.queue.filter(function(q){return !q.event||!q.event._sbx;});
    var boss1=G.npc.boss.wid;go('preset','bossRetire');R.preset=findNpc(boss1).status==='retire';C.act('undo');
    var c0=G.stats.competence;go('wedit','stats.competence',c0+5);R.wedit=G.stats.competence===c0+5;C.act('undo');R.weditBack=G.stats.competence===c0;
    R.histN=C.hist().length;
    C.act('clearHist');C.act('clearHist');R.histCleared=C.hist().length===0;
    R.asks=asks;
    return R;
  })()`);
  await page.eval("(function(){G.queue=[];HX.console.act('sel', G.world.npcs[3].id);openScreen('console');return 1;})()");
  await page.shot("_dev/shots/v100-console-1440.png");

  // ---- 第二段：沙盒档隔离、进入/接续/带回、备份恢复 ----
  const S = await page.eval(`(function(){
    var R={},C=HX.console,K=SAVE_KEY;
    G.queue=[];
    function flush(){save();flushSave();}
    flush();
    var normalTxt=localStorage.getItem(K+'_dev1');
    C.act('enter');
    R.flag=HX.console.sbxFlag()===true;R.inSbx=HX.console.sbxOn()===true;R.gSbx=!!G.sbx;
    R.sbxKey=slotKey(1);R.ptrKey=slotPtrKey('_cur');
    openScreen('slots');R.slotScreen=/沙盒档/.test((document.querySelector('.screen-in')||{}).textContent||'');
    openScreen('console');
    R.banner=/沙盒档/.test((document.querySelector('.sbx-banner.blue')||{}).textContent||'');
    R.navDesc=(function(){return false;})();
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&!x.biz;})[5],id=n.id;
    C.act('pscale',id,'health',77);      /* 沙盒里：不再问直接改 */
    R.noAskInSbx=!C._ui().confirm;
    flush();
    R.sbxTxt=!!localStorage.getItem(K+'_dev_sbx1');
    R.normalUntouched=localStorage.getItem(K+'_dev1')===normalTxt;
    R.histSaved=Array.isArray(G.sbxHist)&&G.sbxHist.length>=1;
    C.act('backupNow');R.bakN=C.backups().filter(function(b){return b.meta;}).length;
    /* 离开沙盒：回到首页，正式档原样 */
    C.act('exit');C.act('exit');
    R.flagOff=HX.console.sbxFlag()===false;R.atStart=(location.hash==='#/start')||!G;
    R.normalStillSame=localStorage.getItem(K+'_dev1')===normalTxt;
    R.sbxKept=!!localStorage.getItem(K+'_dev_sbx1');
    continueGame();
    R.normalLoaded=!!G&&!G.sbx;
    R.normalNoEdit=(function(){var m=G.world.npcs.filter(function(x){return x.id===id;})[0];return m?m.health!==77:true;})();
    /* 接续沙盒 */
    openScreen('console');C.act('cat','save');
    R.enterLabel=/接着上次/.test(document.querySelector('[data-sbx="enter"]').textContent);
    R.freshBtn=!!document.querySelector('[data-sbx="enterFresh"]');
    C.act('enter');
    R.resumed=HX.console.sbxOn()===true&&!!G.sbx&&(function(){var m=G.world.npcs.filter(function(x){return x.id===id;})[0];return m&&m.health===77;})();
    R.histRestored=C.hist().length>=1;
    openScreen('console');C.act('cat','save');
    /* 带回正式档第 2 档：两次确认 */
    var t2=localStorage.getItem(K+'_dev2');
    C._setInputs({'copySlot||||':'2'});
    C.act('copyTo','2');R.copyAsk1=localStorage.getItem(K+'_dev2')===t2&&!!C._ui().confirm;
    C.act('copyTo','2');R.copyAsk2=localStorage.getItem(K+'_dev2')===t2&&!!C._ui().confirm&&/第二次确认/.test(C._ui().confirm.text);
    C.act('copyTo','2');
    /* 第 2 档可能因配额走「存根 + 大容量库」，按游戏自己的读法 slotRaw 取内容来验 */
    var o2=null;try{o2=slotRaw(2);if(o2&&typeof inflateSave==='function')inflateSave(o2);}catch(e){o2=null;}
    R.copyWritten=!!o2&&t2===null&&!o2.sbx&&o2.sbxUsed===true&&(function(){var x=(o2.world.npcs||[]).filter(function(n){return n.id===id;})[0];return x&&x.health===77;})();
    R.copyDiag={has:!!o2,sbx:o2?!!o2.sbx:null,used:o2?o2.sbxUsed:null,t2:t2===null,stub:!!slotStubObj(2),curFlag:HX.console.sbxFlag(),msgs:C._ui().msg};
    R.noBakInLS=Object.keys(localStorage).filter(function(k){return /_sbxbak\d$/.test(k);}).length===0;
    R.flagOff2=HX.console.sbxFlag()===false;R.slot2WrittenBy=slotWrittenBy(2);
    /* 正式档第 1 档：按内容比（读档迁移后重写的文本字节会变），不能带沙盒标记与沙盒里的改动 */
    R.normalStillSame2=(function(){try{var o=slotRaw(1);if(o&&typeof inflateSave==='function')inflateSave(o);var m=(o.world.npcs||[]).filter(function(x){return x.id===id;})[0];return !!o&&!o.sbx&&m&&m.health!==77;}catch(e){return false;}})();
    /* 备份恢复（回到正式档里做） */
    continueGame();openScreen('console');C.act('cat','save');
    var y=absYear();
    R.bakList=C.backups().map(function(b){return b.meta?b.meta.label:'';});
    C.act('restore',1);R.restoreAsk=!!C._ui().confirm;
    C.act('restore',1);
    R.restored=!!G&&!!document.querySelector('.scr-sbx')&&G.screen==='console'&&absYear()===y;
    R.flagOff3=HX.console.sbxFlag()===false;
    R.normalKeyEnd=slotKey(1);
    return R;
  })()`);

  // ---- 第三段：手机 390×844 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  const M = await page.eval(`(function(){
    var R={},C=HX.console;G.queue=[];openScreen('console');C.act('cat','person');C.act('page','list');render();
    R.cols=getComputedStyle(document.querySelector('.sbx-wrap')).gridTemplateColumns.split(' ').length;
    R.noOverflow=document.documentElement.scrollWidth<=window.innerWidth;
    R.catsRow=getComputedStyle(document.querySelector('.sbx-cats')).flexDirection==='row';
    R.sideHidden=getComputedStyle(document.querySelector('.sbx-side')).display==='none';
    function mins(sel){var els=[].slice.call(document.querySelectorAll(sel));return els.length?Math.min.apply(null,els.map(function(e){return e.getBoundingClientRect().height;})):0;}
    R.catH=mins('.sbx-cat');R.itemH=mins('.sbx-item');
    var id=G.world.npcs[3].id;C.act('sel',id);
    R.detailShown=getComputedStyle(document.querySelector('.sbx-side')).display!=='none'&&getComputedStyle(document.querySelector('.sbx-main')).display==='none';
    R.btnH=mins('.sbx-side .sbx-btn');
    R.noOverflow2=document.documentElement.scrollWidth<=window.innerWidth;
    R.backBtn=!!document.querySelector('[data-sbx="page"]');
    R.back=C.back()===true&&getComputedStyle(document.querySelector('.sbx-main')).display!=='none';
    [].slice.call(document.querySelectorAll('[data-sbx="cat"]')).filter(function(b){return /时间/.test(b.textContent);})[0].click();
    R.cat=C._ui().cat;R.timeRows=document.querySelectorAll('.sbx-main .sbx-row').length;
    R.noOverflow3=document.documentElement.scrollWidth<=window.innerWidth;
    [].slice.call(document.querySelectorAll('[data-sbx="cat"]')).filter(function(b){return /历史/.test(b.textContent);})[0].click();
    R.histRows=document.querySelectorAll('.sbx-hop').length;
    [].slice.call(document.querySelectorAll('[data-sbx="cat"]')).filter(function(b){return /存档保护/.test(b.textContent);})[0].click();
    R.saveH=mins('.sbx-main .sbx-btn');
    return R;
  })()`);
  await page.shot("_dev/shots/v100-console-390.png");

  const all = { desktop: A, sandbox: S, mobile: M, errors: page.errors.slice(0, 6) };
  writeFileSync("_dev/v1.0-acceptance/out/v100_console.json", JSON.stringify(all, null, 1));
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + JSON.stringify(extra).slice(0, 600)); } };
  ok("C1 首页有「高级沙盒」入口，打开后三栏九类，正式档有提示条", A.navFound && A.screen && A.cols === 3 && A.cats === 9 && A.banner0, { nav: A.navFound, screen: A.screen, cols: A.cols, cats: A.cats, b: A.banner0 });
  ok("C2 正式档里改人物：第一次点只提示、第二次生效；撤销/重做对称", A.pfFound && A.confirmShown && A.nameAfterFirst && A.nameChanged && A.hist1 === 1 && A.sbxUsed && A.nameRestored && A.undone && A.nameRedone, { changed: A.nameChanged, hist1: A.hist1, restored: A.nameRestored, redone: A.nameRedone });
  ok("C3 改前自动备份一份整档（带标签）", !!(A.bakMeta && /修改前/.test(A.bakMeta.label) && A.bakMeta.len > 1000), A.bakMeta);
  ok("C4 性格/清廉写入人物", A.amb === 0.9 && A.pro === 0.2, { amb: A.amb, pro: A.pro });
  ok("C5 设领导退休走 npcRetire，身边人当场补位，撤销可退回", A.retireOk && A.circleRefilled && A.retireUndone, A);
  ok("C6 任命到一把手位子：履历写入、同一把椅子只有一人", A.postTitle && A.seatOne && A.termsPushed, { title: A.postTitle, one: A.seatOne, terms: A.termsPushed });
  ok("C7 关系：好感写入、新建/解除（二次确认）/撤销、写入记忆", A.rel && A.bondAdded && A.bondDelAsk && A.bondDeleted && A.bondBack && A.mem, { rel: A.rel, add: A.bondAdded, ask: A.bondDelAsk, del: A.bondDeleted, back: A.bondBack, mem: A.mem });
  ok("C8 资金走账本记一笔", A.cash && A.ledger, { cash: A.cash, ledger: A.ledger });
  ok("C9 新建测试企业、删测试企业二次点击、撤销找回", A.entCreated && A.testDelAsk && A.testDeleted && A.entBack, { created: A.entCreated, ask: A.testDelAsk, del: A.testDeleted, back: A.entBack });
  ok("C10 删正式企业：两次确认（三击）才删，撤销找回", A.f1 && A.f2 && A.formal3 && A.formalBack, { f1: A.f1, f2: A.f2, del: A.formal3, back: A.formalBack });
  ok("C11 改日期两次点击生效、月格重置、可撤销；队列里有事件时拒绝改时间与推进", A.setDateAsk && A.setDate && A.schedReset && A.dateBack && A.setDateBlocked && A.ffBlocked, { ask: A.setDateAsk, set: A.setDate, sched: A.schedReset, back: A.dateBack, blockDate: A.setDateBlocked, blockFf: A.ffBlocked });
  ok("C12 按流程推进 3 个月真的走月", A.ffOk, { ff: A.ffTxt });
  ok("C13 剧情导演：原样触发事件、新建测试事件、一键剧情", A.fired && A.ecreate && A.preset, { fired: A.fired, ecreate: A.ecreate, preset: A.preset });
  ok("C14 世界数值改动与撤销；清空历史要确认", A.wedit && A.weditBack && A.histCleared, A);
  ok("C15 进入沙盒档：键名切到沙盒空间，存档页有标记", S.flag && S.inSbx && S.gSbx && /_sbx1$/.test(S.sbxKey) && /_sbx_cur$/.test(S.ptrKey) && S.slotScreen && S.banner, S);
  ok("C16 沙盒里改动不再逐项确认、写进沙盒键，正式档文本一字不变，历史随档保存", S.noAskInSbx && S.histSaved && S.sbxTxt && S.normalUntouched, S);
  ok("C17 离开沙盒回到正式档：沙盒档保留，正式档没有沙盒里的改动", S.flagOff && S.atStart && S.normalStillSame && S.sbxKept && S.normalLoaded && S.normalNoEdit, S);
  ok("C18 再进沙盒能接上次的进度（历史也接上）", S.enterLabel && S.freshBtn && S.resumed && S.histRestored, S);
  ok("C19 带回正式档：两次确认后写入、去掉沙盒标记、标「用过沙盒」、记写入版本；备份不占 localStorage", S.copyAsk1 && S.copyAsk2 && S.copyWritten && S.flagOff2 && S.normalStillSame2 && S.slot2WrittenBy === VER && S.noBakInLS, Object.assign({ a1: S.copyAsk1, a2: S.copyAsk2, w: S.copyWritten, by: S.slot2WrittenBy, same: S.normalStillSame2, noBak: S.noBakInLS }, S.copyDiag));
  ok("C20 整份备份可恢复（确认后走真实读档）", S.bakN >= 1 && S.restoreAsk && S.restored && S.flagOff3, S);
  ok("C21 手机 390：单列、无横向溢出、分类横排、详情独立页、返回键", M.cols === 1 && M.noOverflow && M.catsRow && M.sideHidden && M.detailShown && M.backBtn && M.back && M.cat === 'time' && M.timeRows >= 4 && M.noOverflow3, M);
  ok("C22 手机触控目标 ≥44px", M.catH >= 44 && M.itemH >= 44 && M.btnH >= 44 && M.saveH >= 44, { cat: M.catH, item: M.itemH, btn: M.btnH, save: M.saveH });
  ok("C23 运行期无脚本错误", page.errors.length === 0, page.errors.slice(0, 4));
  console.log("SUMMARY " + (n - bad) + "/" + n + "  asks=" + A.asks + " hist=" + A.histN + " bak=" + S.bakN + " ff=" + A.ffTxt);
}
