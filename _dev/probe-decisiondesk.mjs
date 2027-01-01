// 1.5.0 决策案头：D1–D10（主屏三块/总览/待办/回执/推进/月结/双端/新档旧档/陈嘉豪）
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
const log = [];
function ok(name, cond, info) {
  log.push((cond ? "PASS " : "FAIL ") + name + " " + JSON.stringify(info === undefined ? "" : info));
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CLEAN = `(function(){try{
  startGame('county',771001,'jianglan');
  G.screen=null;G.pace='fine';G.queue=[];location.hash='#/game';
  window._deskOpen={};window._decTodosMore=false;window._decFocus=null;window._decRecap=null;
  try{decReceiptClear();localStorage.removeItem('hx-dec-recap-'+((G.seed)||1));}catch(e){}
  render();
  return {ov:document.querySelectorAll('.overlay').length,errs:(typeof page!=='undefined')?0:0};
}catch(e){return {err:String(e&&e.stack||e)};}})()`;

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");

  // ---------- D1 1440×900 首屏三块 ----------
  await page.eval(CLEAN);
  const d1 = await page.eval(`(function(){try{
    var q=function(s){return document.querySelector(s);};
    var rect=function(el){if(!el)return null;var r=el.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};};
    var ids={},dup=[];document.querySelectorAll('[id]').forEach(function(e){if(ids[e.id])dup.push(e.id);ids[e.id]=1;});
    return {ovN:document.querySelectorAll('.overlay').length,pace:rect(q('#decPace')),todo:rect(q('#decTodo')),ov:rect(q('#decOverview')),act:rect(q('.desk-primary')),
      sideDisp:q('#side')?getComputedStyle(q('#side')).display:null,body:document.body.className,vw:innerWidth,docW:document.documentElement.scrollWidth,dup:dup};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D1 1440×900 首屏三块可见（日常推进/待办/总览）且推进在行动格前",
    !d1.err && d1.ovN === 0 &&
    d1.pace && d1.todo && d1.ov && d1.act &&
    d1.pace.t < 900 && d1.todo.t < 900 && d1.ov.t < 900 &&
    d1.pace.h > 60 && d1.todo.h > 60 && d1.ov.h > 60 &&
    d1.pace.b <= d1.act.t && d1.docW <= d1.vw, d1);
  ok("D1 右栏桌面默认收起不挤主列、主列宽约1100–1180",
    !d1.err && d1.sideDisp === "none" && d1.body.indexOf("side-off") >= 0 && d1.act.w >= 1080 && d1.act.w <= 1200 && d1.dup.length === 0, { side: d1.sideDisp, w: d1.act && d1.act.w, dup: d1.dup });

  // ---------- D2 总览折叠/展开 ----------
  const d2 = await page.eval(`(function(){try{
    var rowsN=document.querySelectorAll('#decOverview .dec-ov-row').length;
    var badgeN=document.querySelectorAll('#decOverview .dec-badge').length;
    var pvMax=Math.max.apply(null,[].slice.call(document.querySelectorAll('#decOverview .pv')).map(function(e){return e.textContent.length;}));
    var defOpen=document.querySelectorAll('#decOverview .dec-ov-body.open').length;
    var defCells=document.querySelectorAll('#decOverview .desk-cell').length;
    window.scrollTo(0,400);var sy0=window.scrollY;
    var targetRow=[].slice.call(document.querySelectorAll('#decOverview .dec-ov-row')).filter(function(r){return /工程/.test(r.querySelector('.nm').textContent);})[0];
    targetRow.click();
    var sy1=window.scrollY;
    var openItem=document.querySelector('#decOverview .dec-ov-item.open');
    var cellEl=openItem?openItem.querySelector('.desk-cell'):null;
    var openBodyDisp=openItem?getComputedStyle(openItem.querySelector('.dec-ov-body')).display:null;
    var keep1=Math.abs(sy1-sy0)<=2;
    var postId=document.getElementById('desk-project')?1:0;
    var ids={},dup=[];document.querySelectorAll('[id]').forEach(function(e){if(ids[e.id])dup.push(e.id);ids[e.id]=1;});
    window._deskOpen={};if(typeof render==='function')render();
    toggleAllDesk();
    var allOpen=document.querySelectorAll('#decOverview .dec-ov-item.open').length;
    var openCells=document.querySelectorAll('#decOverview .desk-cell').length;
    var emptyOpen=document.querySelectorAll('#decOverview .dec-ov-item.open .dec-empty').length;
    var sy2=window.scrollY;
    toggleAllDesk();
    var afterClose=document.querySelectorAll('#decOverview .dec-ov-item.open').length;
    var sy3=window.scrollY;
    return {rowsN:rowsN,badgeN:badgeN,pvMax:pvMax,defOpen:defOpen,defCells:defCells,openAfterClick:openItem?1:0,
      cellId:cellEl?cellEl.id:null,openBodyDisp:openBodyDisp,keep1:keep1,postId:postId,dup:dup,
      allOpen:allOpen,openCells:openCells,emptyOpen:emptyOpen,afterClose:afterClose,allKeep:Math.abs(sy2-sy1)<=2&&Math.abs(sy3-sy2)<=2};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D2 总览11行带状态徽标与≤30字摘要、默认全收起无重复id",
    !d2.err && d2.rowsN === 11 && d2.badgeN === 11 && d2.pvMax <= 30 && d2.defOpen === 0 && d2.defCells === 0 && d2.dup.length === 0, d2);
  ok("D2 点行就地展开/滚动位置保留/全部展开收起正常",
    !d2.err && d2.openAfterClick === 1 && d2.cellId === "desk-project" && d2.openBodyDisp === "block" && d2.keep1 &&
    d2.postId === 1 && d2.allOpen === 11 && d2.openCells >= 1 && d2.openCells + d2.emptyOpen === 11 && d2.afterClose === 0 && d2.allKeep && d2.dup.length === 0, d2);

  // ---------- D3 待办来源/字段/去重/顶栏同源 ----------
  const d3 = await page.eval(`(function(){try{
    G.month=2;G.lastMeetMo=null;G.pendingBudget=true;
    if(!G.budget)G.budget={total:0,items:{},applied:false};
    var gateId=(typeof PROJ_GATES!=='undefined'&&PROJ_GATES[0])?PROJ_GATES[0].id:'pg_plan';
    G.projects=[{id:'__pv1',name:'东河堤防',stageIdx:0,done:0,dueMonths:12,elapsed:0,overrun:0,risk:10,spent:0,cost:100,gatePending:gateId,gateDone:{}}];
    var L=decisionTodoList();
    var kinds={};L.forEach(function(x){kinds[x.kind]=1;});
    var allFields=L.every(function(x){return x.title&&x.why&&x.cost&&x.cons&&x.goTxt;});
    var uniq={};var dup=0;L.forEach(function(x){if(uniq[x.id])dup++;uniq[x.id]=1;});
    render();
    var topbarCnt=(tbNotiHtml().match(/class="cnt">(\\d+)</)||[])[1];
    var shown=document.querySelectorAll('#decTodo .dec-todo-it').length;
    var moreBtn=document.querySelector('.dec-more-btn');
    var moreTxt=moreBtn?moreBtn.textContent:'';
    var moreN=Math.max(0,L.length-3);
    if(moreBtn)moreBtn.click();
    var shownAfter=document.querySelectorAll('#decTodo .dec-todo-it').length;
    if(moreBtn)document.querySelector('.dec-more-btn').click();
    var focus=decFocusEnsure().items;
    var todoStatusTmpl=L.every(function(x){return x.must===true||x.must===false;});
    return {ids:L.map(function(x){return x.id;}),kinds:Object.keys(kinds),allFields:allFields,dup:dup,total:L.length,
      topbarCnt:topbarCnt,notiN:hxNotiList().length,shown:shown,moreTxt:moreTxt,moreN:moreN,shownAfter:shownAfter,
      focusN:focus.length,focusMust:focus.map(function(x){return x.must;}),mustOk:todoStatusTmpl};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D3 待办接入会议/预算/政务在办/工程待决/行动建议，项含为什么现在+代价+后果，无重复",
    !d3.err && ["会议", "预算", "政务", "工程", "行动"].every(k => d3.kinds.indexOf(k) >= 0) &&
    d3.allFields === true && d3.dup === 0 && d3.mustOk === true && d3.total >= 5, d3);
  ok("D3 默认最多3件+更多N项、顶栏通知数量与待办同源",
    !d3.err && d3.topbarCnt === String(d3.total) && d3.notiN === d3.total && d3.shown === 3 &&
    d3.moreN >= 1 && /更多 \d+ 项/.test(d3.moreTxt) && d3.shownAfter === d3.total &&
    d3.focusN >= 2 && d3.focusN <= 3, d3);

  // ---------- D4 待办主按钮直达 + 持久回执 + 细看 ----------
  await page.eval(CLEAN);
  const d4 = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    G.month=2;G.lastMeetMo=null;G.pendingBudget=true;
    render();
    var budgetBtn=document.querySelector('#decTodo .dec-todo-main[data-id="budget"]');
    var direct={};
    // 预算
    if(budgetBtn)budgetBtn.click();await sleep(80);
    direct.budget=(G.screen==='budget');
    G.screen=null;render();await sleep(30);
    var rcp1=document.getElementById('decReceipt')?document.getElementById('decReceipt').textContent:'';
    G.screen='bank';render();await sleep(20);G.screen=null;render();await sleep(20);
    var rcp2=document.getElementById('decReceipt')?document.getElementById('decReceipt').textContent:'';
    var stored=localStorage.getItem(decRcpKey())||'';
    // 会议直达
    var mBtn=document.querySelector('#decTodo .dec-todo-main[data-id="meeting"]');
    if(!mBtn){var more=document.querySelector('.dec-more-btn');if(more)more.click();mBtn=document.querySelector('#decTodo .dec-todo-main[data-id="meeting"]');}
    if(mBtn)mBtn.click();await sleep(60);
    direct.meeting=(G.screen==='meetpick');
    G.screen=null;render();await sleep(20);
    // 工程直达
    var gateId=(typeof PROJ_GATES!=='undefined'&&PROJ_GATES[0])?PROJ_GATES[0].id:'pg_plan';
    G.projects=[{id:'__pv1',name:'东河堤防',stageIdx:0,done:0,dueMonths:12,elapsed:0,overrun:0,risk:10,spent:0,cost:100,gatePending:gateId,gateDone:{}}];
    render();await sleep(20);
    var gBtn=document.querySelector('#decTodo .dec-todo-main[data-id^="proj-gate"]');
    if(!gBtn){var more2=document.querySelector('.dec-more-btn');if(more2)more2.click();gBtn=document.querySelector('#decTodo .dec-todo-main[data-id^="proj-gate"]');}
    if(gBtn)gBtn.click();await sleep(60);
    direct.gate=!!(window._deskOpen&&window._deskOpen.project);
    // 行动格直达（带数值变化回执）
    G.projects=[];G.pendingBudget=false;G.budget={total:20,items:{},applied:true};
    G.screen=null;render();await sleep(20);
    var beforeStats=JSON.stringify({st:G.stats,en:G.energy});
    var aBtn=document.querySelector('#decTodo .dec-todo-main[data-id^="act-"]');
    if(!aBtn){var more3=document.querySelector('.dec-more-btn');if(more3)more3.click();aBtn=document.querySelector('#decTodo .dec-todo-main[data-id^="act-"]');}
    if(aBtn)aBtn.click();await sleep(120);
    G.queue=[];G.screen=null;render();await sleep(30);
    var rcpAct=document.getElementById('decReceipt')?document.getElementById('decReceipt').textContent:'';
    var afterStats=JSON.stringify({st:G.stats,en:G.energy});
    // 细看
    var moreBtn=document.querySelector('.dec-more-btn');if(moreBtn)moreBtn.click();
    var detailBtn=document.querySelector('#decTodo .dec-todo-more');
    if(detailBtn)detailBtn.click();
    var modal=document.getElementById('decTodoOv');
    var detailTxt=modal?modal.textContent:'';
    var closeBtn=modal?[].slice.call(modal.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='关闭';})[0]:null;
    if(closeBtn)closeBtn.click();
    var closed=!document.getElementById('decTodoOv');
    return {direct:direct,rcp1:rcp1,rcp2:rcp2,stored:stored,rcpAct:rcpAct,statsChanged:beforeStats!==afterStats,
      detailOk:/为什么现在/.test(detailTxt)&&/代价/.test(detailTxt)&&/不做的后果/.test(detailTxt),closed:closed};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D4 待办主按钮直达预算/会议/工程/行动既有操作",
    !d4.err && d4.direct && d4.direct.budget === true && d4.direct.meeting === true && d4.direct.gate === true &&
    d4.statsChanged === true, d4.direct || d4);
  ok("D4 执行后持久回执（切屏/重绘仍在，含状态变化或数值变化）+ 细看完整说明",
    !d4.err && /预算：待编制 → 已打开预算屏/.test(d4.rcp1) && /最近回执/.test(d4.rcp2) &&
    /预算：待编制/.test(d4.rcp2) && /预算待编/.test(d4.stored) &&
    (/→/.test(d4.rcpAct) || /精力|健康|能力|政绩/.test(d4.rcpAct)) &&
    d4.detailOk === true && d4.closed === true, d4);

  // ---------- D5 手动/自动/暂停/换档 + 推进到下一决策 ----------
  await page.eval(CLEAN);
  const d5 = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    var r={};
    G.budget={total:20,items:{},applied:true};G.pendingBudget=false;G.month=1;G.lastMeetMo=null;G.projects=[];
    G.queue=[];G.screen=null;G.sched.cur=0;render();
    // 队列阻挡（不绕过）
    G.queue=[{endMonthConfirm:true,remain:0}];var cur0=G.sched.cur;
    decNextDecision();
    r.queueStop=(G.sched.cur===cur0&&G.queue.length===1);
    G.queue=[];
    // 预算阻挡
    G.pendingBudget=true;decNextDecision();r.budgetStop=(G.sched.cur===cur0)&&/预算/.test(decDecStopReason());
    G.pendingBudget=false;
    // 会议阻挡
    G.month=2;G.lastMeetMo=null;r.meetStop=/会议/.test(decDecStopReason());
    G.month=1;G.lastMeetMo=null;
    // 工程阻挡
    var gid=PROJ_GATES[0].id;
    G.projects=[{id:'__g',name:'堤防',done:0,gatePending:gid,gateDone:{}}];
    r.gateStop=/工程/.test(decDecStopReason());
    G.projects=[];
    // 月底阻挡
    G.sched.cur=12;r.monthStop=/月底/.test(decDecStopReason());
    // 真正推进到下一决策
    G.sched.cur=0;G.queue=[];G.screen=null;G.energy=80;G.spend=0;render();
    var curA=G.sched.cur;
    decNextDecision();
    r.moved={from:curA,to:G.sched.cur,queue:G.queue.length,screen:G.screen,reason:decDecStopReason()};
    r.advanceOk=(G.sched.cur>curA)||G.queue.length>0||!!G.screen||(G.sched.cur>=12);
    // 推进一格
    G.queue=[];G.screen=null;if(G.sched.cur>=12)G.sched.cur=0;render();
    var c1=G.sched.cur;decStepOne();r.stepOne={from:c1,to:G.sched.cur,queue:G.queue.length};
    r.stepOneOk=(G.sched.cur!==c1)||G.queue.length>0||!!G.screen;
    // 档位/暂停/换档
    setPace('month');r.paceMonth=paceKey();
    G.queue=[];G.screen=null;if(typeof render==='function')render();
    syncPaceDock();
    var holdBtn=document.querySelector('.hx-pace-banner .hx-pace-toggle')||[].slice.call(document.querySelectorAll('#hxPaceDock button')).filter(function(b){return /暂停自动|继续自动/.test(b.textContent);})[0];
    if(holdBtn)holdBtn.click();await sleep(30);
    r.held=!!G.paceHold;
    syncPaceDock();
    var contBtn=[].slice.call(document.querySelectorAll('#hxPaceDock button')).filter(function(b){return b.textContent.trim()==='继续自动';})[0];
    if(contBtn)contBtn.click();await sleep(30);
    r.resumed=!G.paceHold;
    cyclePace();r.afterCycle=paceKey();
    setPace('fine');r.fine=paceKey();
    r.gears=document.querySelectorAll('.hx-pace-banner .hx-pace-gbtn[data-pace]').length;
    return r;
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D5 推进到下一决策遇队列/预算/会议/工程/月底必停且不绕过 G.queue",
    !d5.err && d5.queueStop && d5.budgetStop && d5.meetStop && d5.gateStop && d5.monthStop, d5);
  ok("D5 手动/自动/暂停/继续/换档有效，推进一格与下一决策可推进",
    !d5.err && d5.advanceOk && d5.stepOneOk && d5.paceMonth === "month" && d5.held === true && d5.resumed === true &&
    d5.afterCycle !== "month" && d5.fine === "fine" && d5.gears === 4, d5);

  // ---------- D6 月结复盘 ----------
  const d6 = await page.eval(`(function(){try{
    setPace('month');G.queue=[];G.screen=null;G.sched.cur=12;
    var gKeysBefore=Object.keys(G).length;
    advanceSlot();
    var rec=window._decRecap||null;
    var ov=document.querySelector('.overlay');
    var ovTxt=ov?ov.textContent:'';
    var mini=document.querySelector('.dec-recap-mini');
    G.queue=[];if(typeof render==='function')render();
    var card=document.getElementById('decRecap');
    var cardTxt=card?card.textContent:'';
    var open0=card?card.classList.contains('open'):false;
    var recPos=card?getComputedStyle(card).position:null;
    if(card)decRecapToggle();
    var card2=document.getElementById('decRecap');
    var collapsed=card2&&!card2.classList.contains('open');
    decRecapToggle();
    var rec2=window._decRecap;
    return {rec:rec,ovHas:/本月自动排完/.test(ovTxt),miniOk:mini&&/上月收束/.test(mini.textContent),
      cardTxt:cardTxt.slice(0,200),open0:open0,recPos:recPos,collapsed:collapsed,
      gKeysSame:Object.keys(G).length===gKeysBefore,newRecapField:Object.keys(G).some(function(k){return /recap|receipt|decTodo/i.test(k);})};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D6 结束本月出现月度收束复盘（完成/未做/数值前后/下月焦点），可收起不挡操作，不改存档形状",
    !d6.err && d6.rec && d6.rec.done && Array.isArray(d6.rec.delta) && Array.isArray(d6.rec.next) &&
    d6.rec.next.length >= 1 && d6.ovHas && d6.miniOk &&
    /完成了什么/.test(d6.cardTxt) && /没做完/.test(d6.cardTxt) && /关键数值/.test(d6.cardTxt) && /下月第一焦点/.test(d6.cardTxt) &&
    d6.open0 === true && d6.collapsed === true && d6.newRecapField === false && d6.recPos === "static", d6);

  // ---------- D8 桌面 1280/1440 无溢出无默认长文 ----------
  await page.eval(CLEAN);
  const d8a = await page.eval(`(function(){try{
    window.scrollTo(0,0);
    return {vw:innerWidth,sw:document.documentElement.scrollWidth,
      paceT:Math.round(document.getElementById('decPace').getBoundingClientRect().top),
      todoT:Math.round(document.getElementById('decTodo').getBoundingClientRect().top),
      ovT:Math.round(document.getElementById('decOverview').getBoundingClientRect().top),
      openBodies:document.querySelectorAll('#decOverview .dec-ov-body.open').length,
      cells:document.querySelectorAll('.desk-cell').length,
      longP:document.querySelectorAll('#decOverview .dec-ov-body p').length};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D8 1440×900 无横向溢出、首屏三块可见无默认长文折叠",
    !d8a.err && d8a.sw <= d8a.vw && d8a.paceT < 900 && d8a.todoT < 900 && d8a.ovT < 900 && d8a.openBodies === 0 && d8a.cells === 0, d8a);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.eval(`(function(){if(typeof render==='function')render();window.scrollTo(0,0);return 1;})()`);
  await sleep(120);
  const d8b = await page.eval(`(function(){try{
    window.scrollTo(0,0);
    var el=document.getElementById('decOverview');
    var row=el.querySelector('.dec-ov-item[data-id="project"] .dec-ov-row')||el.querySelector('.dec-ov-row');
    row.click();
    var one=document.querySelectorAll('.desk-cell').length;
    var openN=document.querySelectorAll('#decOverview .dec-ov-item.open').length;
    var dupIds=document.querySelectorAll('#desk-project').length;
    var syncOk=openN===1&&one===1&&dupIds===1;
    row=document.querySelector('#decOverview .dec-ov-item[data-id="project"] .dec-ov-row')||document.querySelector('#decOverview .dec-ov-row');
    row.click();
    var d2ok=document.querySelectorAll('#decOverview .dec-ov-item.open').length===0&&document.querySelectorAll('.desk-cell').length===0;
    return {vw:innerWidth,sw:document.documentElement.scrollWidth,
      paceT:Math.round(document.getElementById('decPace').getBoundingClientRect().top),
      ovT:Math.round(document.getElementById('decOverview').getBoundingClientRect().top),
      todoT:Math.round(document.getElementById('decTodo').getBoundingClientRect().top),
      syncOk:syncOk,d2ok:d2ok};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D8 1280×720 无横向溢出、首屏三块可见、折叠切换同步不重复渲染",
    !d8b.err && d8b.sw <= d8b.vw && d8b.paceT < 720 && d8b.todoT < 720 && d8b.ovT < 720 && d8b.syncOk && d8b.d2ok, d8b);

  // ---------- D7 手机 390×844 / 360×800 ----------
  for (const [w, h, tag] of [[390, 844, "390"], [360, 800, "360"]]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await page.eval(`(function(){try{window._deskOpen={};if(typeof render==='function')render();window.scrollTo(0,0);return 1;}catch(e){return 0;}})()`);
    await sleep(200);
    const m = await page.eval(`(function(){try{
      var q=function(s){return document.querySelector(s);};
      var btns=[].slice.call(document.querySelectorAll('#decPace .dec-btn, #decTodo .dec-todo-main, #decTodo .dec-todo-more'));
      var btnMin=Math.min.apply(null,btns.map(function(b){return Math.round(b.getBoundingClientRect().height);}));
      var dock=q('#hxPaceDock');
      /* 1.0.0 界面底线层：手机上节奏条收紧为一行（状态·位置·推进一格·下一决策），其余按钮按规范隐藏；
         触控下限只量「看得见的按钮」，隐藏项不算触控目标。 */
      var dockBtns=dock?[].slice.call(dock.querySelectorAll('button')):[];
      var dockVis=dockBtns.filter(function(b){return getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().height>0;});
      var dockMin=dockVis.length?Math.min.apply(null,dockVis.map(function(b){return Math.round(b.getBoundingClientRect().height);})):0;
      var adv=[].slice.call(document.querySelectorAll('#hxPaceDock .hx-dock-adv'));
      var advVis=adv.length>0&&adv.every(function(b){return getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().height>=44;});
      var advNames=adv.map(function(b){return b.textContent.trim();});
      var dockTxt=dock?dock.textContent:'';
      var fontOv=parseFloat(getComputedStyle(q('#decOverview .dec-ov-row')).fontSize);
      var fontTodo=parseFloat(getComputedStyle(q('#decTodo .dec-ti-line')).fontSize);
      // 默认无展开长文
      var defOpen=document.querySelectorAll('#decOverview .dec-ov-body.open').length;
      // 滚到底不被 dock 遮
      window.scrollTo(0,document.documentElement.scrollHeight);
      var cards=document.querySelectorAll('.main > *');var last=cards[cards.length-1];
      var lastB=last?last.getBoundingClientRect().bottom:0;
      var dr=dock?dock.getBoundingClientRect():{top:99999};
      var cover=lastB>dr.top;
      // 展开行保持滚动
      window.scrollTo(0,420);var sy0=window.scrollY;
      var row=document.querySelector('#decOverview .dec-ov-row');row.click();
      var sy1=window.scrollY;
      var keep=Math.abs(sy1-sy0)<=2;
      // 手机底部抽屉
      var near=document.querySelector('#decPace .dec-btn[onclick*="toggleSide"]');
      var drawer='n/a';
      if(near){near.click();var s=document.getElementById('side');drawer=!!(s&&s.classList.contains('open'));toggleSide(false);}
      var dockRect=dock?dock.getBoundingClientRect():null;
      return {vw:innerWidth,sw:document.documentElement.scrollWidth,btnMin:btnMin,dockMin:dockMin,advVis:advVis,advNames:advNames,
        dockTxt:dockTxt.slice(0,140),fontOv:fontOv,fontTodo:fontTodo,defOpen:defOpen,cover:cover,lastB:Math.round(lastB),dockTop:Math.round(dr.top),
        keep:keep,drawer:drawer,dockW:dockRect?Math.round(dockRect.width):0};
    }catch(e){return {err:String(e&&e.stack||e)};}})()`);
    ok("D7 " + w + "×" + h + " 无横向溢出、触控≥44px、底部推进条不遮、无默认长文、抽屉可用",
      !m.err && m.sw <= m.vw && m.btnMin >= 44 && m.dockMin >= 44 && m.advVis && m.advNames.indexOf("推进一格") >= 0 &&
      /手动|自动/.test(m.dockTxt) && m.fontOv >= 13 && m.fontTodo >= 13 && m.defOpen === 0 && m.cover === false &&
      m.keep === true && (m.drawer === true || m.drawer === "n/a") && m.dockW <= m.vw, m);
  }

  // ---------- D9 新开局/存读档/无 console error/无占位符 ----------
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const errBefore = page.errors.length;
  const d9 = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    startGame('township',779003,'P01');
    G.screen=null;G.pace='fine';location.hash='#/game';render();
    // 正常开局：有开场卡就点知道了，关完看主屏
    for(var k=0;k<4;k++){
      var ov=document.querySelector('.overlay');if(!ov)break;
      var b=[].slice.call(ov.querySelectorAll('.btn,button')).filter(function(x){return /知道了|关闭/.test(x.textContent||'');})[0];
      if(!b)break;b.click();
    }
    // 剩余事件队列不动，只测主屏存在与无占位符
    G.queue=[];G.screen=null;render();await sleep(40);
    var appTxt=document.getElementById('app').textContent||'';
    var badPlaceholder=/undefined|NaN|\\[object Object\\]/.test(appTxt);
    var todoOk=(function(){try{var L=decisionTodoList();return Array.isArray(L)&&L.every(function(x){return x.title&&x.id;});}catch(e){return false;}})();
    // 存档往返
    var before={seed:G.seed,rank:G.rank,month:G.month,year:G.year,name:G.pcName,tu:G.titleOf?null:null};
    if(typeof manualSave==='function')manualSave();else save();flushSave&&flushSave();
    G=null;location.hash='#/start';continueGame();await sleep(80);
    var loaded=!!G&&G.seed===before.seed&&G.rank===before.rank&&G.month===before.month&&G.year===before.year;
    // 再重绘 + 无残留
    G.screen=null;location.hash='#/game';render();await sleep(30);
    var mainOk=!!document.querySelector('#decPace')&&!!document.querySelector('#decTodo')&&!!document.querySelector('#decOverview');
    var hxKeys=Object.keys(G).filter(function(k){return /^_dec|^dec/i.test(k);});
    return {badPlaceholder:badPlaceholder,badSample:badPlaceholder?(appTxt.match(/.{0,20}(undefined|NaN|\\[object Object\\]).{0,20}/)||[''])[0]:'',
      todoOk:todoOk,loaded:loaded,mainOk:mainOk,hxKeys:hxKeys,seed:G&&G.seed};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D9 新开局与存读档正常、无 console error、无占位符/未定义函数露出",
    !d9.err && d9.badPlaceholder === false && d9.todoOk === true && d9.loaded === true && d9.mainOk === true &&
    d9.hxKeys.length === 0 && page.errors.length === errBefore, { d9, newErrors: page.errors.slice(errBefore).slice(0, 3) });

  // ---------- D10 陈嘉豪固定设定 ----------
  const d10 = await page.eval(`(function(){try{
    var fl=(typeof FIXED_LORE!=='undefined')?FIXED_LORE['陈嘉豪']:null;
    var loreTxt=fl?JSON.stringify(fl):'';
    var ps=(typeof PERSON_SAY!=='undefined')?PERSON_SAY['陈嘉豪']:null;
    var psTxt=ps?JSON.stringify(ps):'';
    var lines=[];
    if(ps){Object.keys(ps).forEach(function(k){if(Array.isArray(ps[k]))ps[k].forEach(function(o){if(o&&o.s)lines.push(o.s);});});}
    var traitLines=lines.filter(function(t){return /香蕉|盯|政治|时事|局势|时局|人事/.test(t);});
    var lineHits=lines.length?['lines:'+lines.length,'trait:'+traitLines.length].concat(traitLines.map(function(t){return t.slice(0,10);})):[];
    var src='';var scs=document.querySelectorAll('script');for(var i=0;i<scs.length;i++)src+=scs[i].textContent;
    var m21=/["']陈嘉豪["']\\s*:\\s*["']m21["']/.test(src);
    var loreRows=(fl&&fl.lore)?fl.lore.length:0;
    return {nick:fl&&fl.nick,loreRows:loreRows,loreTxt:loreTxt.slice(0,300),lineHits:lineHits,traitN:traitLines.length,m21:m21,
      hasBanana:/香蕉/.test(loreTxt),hasWatch:/盯人|盯着|打听|动静/.test(loreTxt),hasPol:/政治|时局/.test(loreTxt)};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D10 陈嘉豪画像（外号嘉豪+观察/香蕉/谈政治三条）、台词≥2句对应特点",
    !d10.err && d10.nick === "嘉豪" && d10.loreRows >= 3 && d10.hasBanana && d10.hasWatch && d10.hasPol &&
    d10.traitN >= 2, d10);
  ok("D10 台词池融入特点且肖像映射 m21 不变",
    !d10.err && d10.m21 === true && d10.traitN >= 2, d10);

  // ---------- 截图（干净新局主屏） ----------
  await page.eval(CLEAN);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval(`(function(){if(typeof render==='function')render();window.scrollTo(0,0);return 1;})()`);
  await sleep(200);
  await page.shot("_dev/shots/decisiondesk-desktop-1440.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.eval(`(function(){if(typeof render==='function')render();window.scrollTo(0,0);return 1;})()`);
  await sleep(200);
  await page.shot("_dev/shots/decisiondesk-desktop-1280.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){if(typeof render==='function')render();window.scrollTo(0,0);return 1;})()`);
  await sleep(250);
  await page.shot("_dev/shots/decisiondesk-mobile-390.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 360, height: 800, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){if(typeof render==='function')render();window.scrollTo(0,0);return 1;})()`);
  await sleep(250);
  await page.shot("_dev/shots/decisiondesk-mobile-360.png");

  log.push("ERRORS " + JSON.stringify(page.errors.slice(0, 10)));
  writeFileSync("_dev/probe-decisiondesk.log", log.join("\n") + "\n");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
