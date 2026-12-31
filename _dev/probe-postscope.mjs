// 1.5.0 岗位视角六项：P1 岗位视角条 / P2 待办本职 / P3 总览排序抽屉 / P4 行动主责标 / P5 事件分级略过 / P6 晋升可见化+暗账 / P7 施压止损 / P8 每月 6 格
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
const log = [];
function ok(name, cond, info) {
  log.push((cond ? "PASS " : "FAIL ") + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200));
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CLEAN = `(function(){try{
  startGame('county',771001,'jianglan');
  G.screen=null;G.pace='fine';G.queue=[];G.shortMonth=false;G.hxNpcSchemes=[];
  location.hash='#/game';
  window._deskOpen={};window._descOvRest=false;window._decOvRest=false;window._decTodosMore=false;window._decFocus=null;window._decRecap=null;
  try{decReceiptClear();}catch(e){}
  render();
  return {err:null};
}catch(e){return {err:String(e&&e.stack||e)};}})()`;

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  const c0 = await page.eval(CLEAN);
  ok("CLEAN 新局可用", !c0.err, c0);

  // P1 岗位视角条
  const p1 = await page.eval(`(function(){try{
    var el=document.querySelector('#decScope');
    return {has:!!el,txt:el?el.textContent:""};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P1 待办决策台顶部有「岗位视角」条（职务·分管口·重点看）",
    !p1.err && p1.has && /岗位视角/.test(p1.txt) && /重点看/.test(p1.txt) && p1.txt.length > 10, p1);

  // P2 待办本职标 + 排序（本职优先同 prio）
  const p2 = await page.eval(`(function(){try{
    var L=decisionTodoList();
    var tags=document.querySelectorAll('#decTodo .dec-ti-rel').length;
    var first=L[0]||{};
    var hasRel=L.every(function(x){return x.rel===1||x.rel===2;});
    return {n:L.length,tags:tags,firstKind:first.kind,firstRel:first.rel,hasRel:hasRel};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P2 待办项带 rela 标记并露出「本职」标", !p2.err && p2.hasRel && p2.n > 0 && p2.tags >= 1, p2);

  // P3 总览排序 + 抽屉
  const p3 = await page.eval(`(function(){try{
    var more=document.querySelector('#decOverview .dec-ov-more');
    var drawer=document.querySelector('#decOverview .dec-ov-drawer');
    var mainN=document.querySelectorAll('#decOverview .dec-ov-item').length - (drawer?drawer.querySelectorAll('.dec-ov-item').length:0);
    var drawerOpen0=drawer?drawer.classList.contains('open'):null;
    var relTags=document.querySelectorAll('#decOverview .dec-ov-rel').length;
    var restRel=drawer?drawer.querySelectorAll('.dec-ov-rel').length:0;
    var firstRow=document.querySelector('#decOverview .dec-ov-row');
    var firstIsRel=firstRow?!!firstRow.querySelector('.dec-ov-rel'):false;
    window.scrollTo(0,400);var sy0=window.scrollY;
    if(more)more.click();
    var sy1=window.scrollY;
    var openAfter=document.querySelector('#decOverview .dec-ov-drawer') ? document.querySelector('#decOverview .dec-ov-drawer').classList.contains('open') : false;
    var keep=Math.abs(sy1-sy0)<=2;
    if(document.querySelector('#decOverview .dec-ov-more'))document.querySelector('#decOverview .dec-ov-more').click();
    var closedAgain=document.querySelector('#decOverview .dec-ov-drawer') ? !document.querySelector('#decOverview .dec-ov-drawer').classList.contains('open') : false;
    return {hasMore:!!more,moreTxt:more?more.textContent:"",mainN:mainN,restRel:restRel,drawerOpen0:drawerOpen0,relTags:relTags,firstIsRel:firstIsRel,openAfter:openAfter,keep:keep,closedAgain:closedAgain};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P3 总览前5行露出+其余进「其他线」抽屉+本职标在首排",
    !p3.err && p3.hasMore && /其他线/.test(p3.moreTxt) && p3.mainN === 5 && p3.drawerOpen0 === false &&
    p3.relTags >= 1 && p3.restRel === 0 && p3.firstIsRel === true && p3.openAfter === true && p3.keep === true && p3.closedAgain === true, p3);

  // P4 行动主责标（合成 + 真实数量）
  const p4 = await page.eval(`(function(){try{
    var fk=postFocusList()||[];var fx={};if(fk[0])fx[fk[0]]=1;
    var h=renderActBtn({key:'probe_a',fx:fx,cost:1},{name:'测',desc:'描述'},true,'','');
    var hit=h.indexOf('act-focus-tag')>=0;
    var miss=renderActBtn({key:'probe_b',fx:{ghost:1},cost:1},{name:'测',desc:'描述'},true,'','');
    var realN=document.querySelectorAll('.act-focus-tag').length;
    return {hit:hit,missHas:miss.indexOf('act-focus-tag')>=0,realN:realN};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P4 行动按钮命中分管口时带「主责」标、不命中不带", !p4.err && p4.hit === true && p4.missHas === false, p4);

  // P5 事件相关度 + 略过
  const p5 = await page.eval(`(function(){try{
    var fk=postFocusList()||[];var fx={};if(fk[0])fx[fk[0]]=1;
    var r2=evPostRel({title:'x',text:'y',choices:[{fx:fx}]});
    var np=(G.world.npcs||[]).filter(function(n){return n&&n.name&&n.name.length>=2;})[0];
    var r1=evPostRel({title:'关于'+np.name+'的事',text:'',choices:[{fx:{ghost:1}}]});
    var r0=evPostRel({title:'不相干的琐事',text:'一份与业务无关的接待通知。',choices:[{fx:{ghost:1}}]});
    var bar2=evPostBar({title:'x',text:'y',choices:[{fx:fx}]});
    var ev={id:'probe_far_1',title:'不相干的琐事',text:'一份与业务无关的接待通知。',choices:[{t:'照常规办',fx:{energy:-2}}]};
    var skipHtml=evSkipBtnHtml(ev);
    var e0=G.energy;
    G.queue=[{event:ev}];render();
    var btn=document.querySelector('.ev-skip-btn');
    var hasBtn=!!btn;
    if(btn)btn.click();
    var e1=G.energy;
    return {r2:r2.rel,r1:r1.rel,r0:r0.rel,bar2main:bar2.indexOf('ev-scope-main')>=0&&bar2.indexOf('本职')>=0,
      skipHas:skipHtml.indexOf('ev-skip-btn')>=0&&skipHtml.indexOf('略过')>=0,hasBtn:hasBtn,
      queueAfter:G.queue.length,e0:e0,e1:e1};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P5 事件分三级 label 输出正确（本职/身边人/旁及）",
    !p5.err && p5.r2 === 2 && p5.r1 === 1 && p5.r0 === 0 && p5.bar2main === true, p5);
  ok("P5 旁及卡有稳妥选项时出「略过」按钮，点击后按稳妥代办并清队",
    !p5.err && p5.skipHas === true && p5.hasBtn === true && p5.queueAfter === 0 && p5.e1 === p5.e0 - 2, p5);

  // P6 晋升可见化 + 暗账入比较线
  const p6 = await page.eval(`(function(){try{
    var html=promoWhyBlockHtml({action:'stay',why:'同批今年动了 2 个人'},{eff:61,rivalScore:66.5,waitW:2,voiceW:3,pd:2,styleW:1,trW:1,bgW:0,pushW:1,sabW:3,sabWho:'测试人',chance:35,cut:10});
    var node=document.createElement('div');node.innerHTML=html;var txt=node.textContent;
    var d0=null,d1=null;
    try{d0=planDecision(70);}catch(e){d0={err:String(e)};}
    var np=(G.world.npcs||[]).filter(function(n){return n&&n.name&&n.alive!==false;})[0];
    G.hxNpcSchemes=[{id:'probes1',by:np.id,months:0,progress:60,grudge:true,status:'active'}];
    try{d1=planDecision(70);}catch(e){d1={err:String(e)};}
    var au0=d0&&d0.audit||{},au1=d1&&d1.audit||{};
    var L=decisionTodoList();
    var todoScheme=L.filter(function(x){return x.kind==='暗处';})[0]||null;
    return {hasTitle:/这次卡在哪一关/.test(txt),hasGap:/差 5\\.5 分/.test(txt),hasChip:/在岗排队|有人说话/.test(txt),
      hasSab:/背后暗账/.test(txt)&&/测试人/.test(txt),hasGuide:/施压止损/.test(txt),hasChance:/35%/.test(txt),
      au0r:('rivalScore' in au0),au0sab:au0.sabW,au1sab:au1.sabW,au1who:au1.sabWho,
      todoScheme:todoScheme?todoScheme.title:"",todoRel:todoScheme?todoScheme.rel:0};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P6 晋升被否块写清卡在哪关（比较线/差距/来源/概率/怎么破）",
    !p6.err && p6.hasTitle && p6.hasGap && p6.hasChip && p6.hasSab && p6.hasGuide && p6.hasChance, p6);
  ok("P6 planDecision 留数 rivalScore/sabW，暗账过半抬高比较线并点名，待办出「暗处」项",
    !p6.err && p6.au0r === true && (p6.au0sab || 0) === 0 && p6.au1sab === 3 && p6.au1who && p6.todoScheme && /暗处有人动了手/.test(p6.todoScheme) && p6.todoRel === 2, p6);

  // P7 暗处的手：影响句 + 施压止损
  const p7 = await page.eval(`(function(){try{
    var np=(G.world.npcs||[]).filter(function(n){return n&&n.name&&n.alive!==false;})[0];
    G.hxNpcSchemes=[{id:'probes2',by:np.id,months:0,progress:80,grudge:true,status:'active'}];
    G.energy=80;
    var h=hxPlotWatchCardHtml();
    var hasOver=/进度过半，正在拖高你晋升的比较线/.test(h);
    var hasBtn=/施压止损 8/.test(h);
    var p0=G.hxNpcSchemes[0].progress,e0=G.energy;
    hxNpcSchemeCounter(np.id);
    var p1=G.hxNpcSchemes[0].progress,e1=G.energy;
    return {hasOver:hasOver,hasBtn:hasBtn,p0:p0,p1:p1,e0:e0,e1:e1};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P7 暗处的手暗账行写明影响并新增「施压止损 8」，点了进度-35 精力-8",
    !p7.err && p7.hasOver === true && p7.hasBtn === true && p7.p1 === p7.p0 - 35 && p7.e1 === p7.e0 - 8, p7);

  // P8 每月 6 格 / 12 格
  const p8 = await page.eval(`(function(){try{
    G.hxNpcSchemes=[];G.shortMonth=false;initSched();render();
    var d12=document.querySelectorAll('#decPace .dec-dot').length;
    var tag12=document.querySelector('#decPace .tagline').textContent;
    var btn=document.querySelector('#paceCellsBtn');
    var btnTxt0=btn?btn.textContent:"";
    if(btn)btn.click();
    var sm=!!G.shortMonth;
    initSched();render();
    var d6=document.querySelectorAll('#decPace .dec-dot').length;
    var tag6=document.querySelector('#decPace .tagline').textContent;
    var btnTxt1=document.querySelector('#paceCellsBtn')?document.querySelector('#paceCellsBtn').textContent:"";
    document.querySelector('#paceCellsBtn').click();
    initSched();render();
    var d12b=document.querySelectorAll('#decPace .dec-dot').length;
    var sm2=!!G.shortMonth;
    return {d12:d12,tag12:tag12,btnTxt0:btnTxt0,sm:sm,d6:d6,tag6:tag6,btnTxt1:btnTxt1,d12b:d12b,sm2:sm2};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P8 每 12 格在线，切 6 格后进度点/文案/按钮都变，切回恢复",
    !p8.err && p8.d12 === 12 && /\/12 格/.test(p8.tag12) && /12 格 → 改 6 格/.test(p8.btnTxt0) &&
    p8.sm === true && p8.d6 === 6 && /\/6 格/.test(p8.tag6) && /6 格 → 改 12 格/.test(p8.btnTxt1) &&
    p8.d12b === 12 && p8.sm2 === false, p8);

  // P9 短月下按月推进与月结（拿 6 格跑到底自动进下月）
  const p9 = await page.eval(`(function(){try{
    startGame('county',771002,'jianglan');
    G.screen=null;G.pace='fine';G.queue=[];G.shortMonth=true;location.hash='#/game';
    initSched();render();
    var cells=G.sched.cells.length;
    var y0=G.year,m0=G.month;
    G.energy=100;
    for(var i=0;i<8;i++){if(G.screen||G.queue.length)break;if(G.sched.cur<monthCellsN())advanceSlot();}
    var rolled=(G.year!==y0||G.month!==m0);
    var nextCells=(G.sched&&G.sched.cells)?G.sched.cells.length:0;
    return {cells:cells,rolled:rolled,nextCells:nextCells,cur:G.sched.cur};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("P9 6 格月跑到底自动进入下月，下月仍是 6 格", !p9.err && p9.cells === 6 && p9.rolled === true && p9.nextCells === 6, p9);

  // 截图（干净局 + 总览抽屉展开 + 手机）
  await page.eval(CLEAN);
  await page.eval(`(function(){try{var m=document.querySelector('#decOverview .dec-ov-more');if(m)m.click();window.scrollTo(0,0);return 1;}catch(e){return 0;}})()`);
  await sleep(200);
  await page.shot("_dev/shots/postscope-desktop.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval(`(function(){try{render();window.scrollTo(0,0);return 1;}catch(e){return 0;}})()`);
  await sleep(250);
  await page.shot("_dev/shots/postscope-mobile-390.png");

  log.push("ERRORS " + JSON.stringify(page.errors.slice(0, 10)));
  writeFileSync("_dev/probe-postscope.log", log.join("\n") + "\n");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
