// 1.2.0 C：默认手动不自动推进（新局 fine、SAVE_DEFAULTS/backfill 回落与保留、1 秒不动不弹预算、主屏与顶栏明示、暂停入档、非游戏页与 fine 不跑定时器）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1600)); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");

  // C1 新局默认 fine，首进 1 秒无任何自动动作、不自动弹预算
  const C1 = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    window.confirm=function(){window.__c1Native=(window.__c1Native||0)+1;return false;};
    window.confirm2=function(){window.__c1Native=(window.__c1Native||0)+1;return false;};
    startGame('township',993101,'P01');
    G.screen=null; G.paceHold=false;
    location.hash='#/game'; render();
    var defPace=G.pace, defHold=G.paceHold, sd=SAVE_DEFAULTS.pace;
    var q0=G.queue.length, cur0=G.sched?G.sched.cur:-1, auto0=G.autoAns, pl0=G.paceLog.length;
    var autoLines=0, origPush=window.pushLog;
    window.pushLog=function(t,c){if(c==='auto')autoLines++;return origPush.apply(this,arguments);};
    await sleep(1050);
    window.pushLog=origPush;
    var appTxt=document.getElementById('app').textContent||'';
    var topChip=document.querySelector('.topbar .hx-pace-top');
    var topDisp=topChip?getComputedStyle(topChip).display:'none';
    var banner=document.querySelector('.hx-pace-banner[data-pace-state="fine"]');
    var gears=document.querySelectorAll('.hx-pace-banner .hx-pace-gbtn[data-pace]');
    var dock=document.getElementById('hxPaceDock');
    return {defPace:defPace,defHold:defHold,sd:sd,qSame:G.queue.length===q0,curSame:(G.sched?G.sched.cur:-1)===cur0,
      autoSame:G.autoAns===auto0,logSame:G.paceLog.length===pl0,autoLines:autoLines,
      screen:G.screen,budgetApplied:!!(G.budget&&G.budget.applied),nativeN:window.__c1Native||0,timer:_paceTimer,
      mainHasManual:appTxt.indexOf('手动，不会自动推进')>=0,topHasPace:appTxt.indexOf('节奏·手动')>=0,
      topDisp:topDisp,bannerTxt:banner?banner.textContent:'',gearsN:gears.length,dockTxt:dock?dock.textContent:''};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C1 新局默认 fine、首进 1 秒内不自动排程/代答/弹预算，主屏横幅+顶栏+常驻条均写明手动不自动",
    !C1.err && C1.defPace === "fine" && C1.defHold === false && C1.sd === "fine" && C1.qSame && C1.curSame && C1.autoSame && C1.logSame &&
    C1.autoLines === 0 && C1.screen !== "budget" && !C1.budgetApplied && C1.nativeN === 0 && !C1.timer &&
    C1.mainHasManual && C1.topHasPace && C1.topDisp !== "none" && C1.bannerTxt.indexOf("手动，不会自动推进") >= 0 &&
    C1.gearsN === 4 && C1.dockTxt.indexOf("手动，不会自动推进") >= 0, C1);

  // C2 backfillSave 对缺失/未知值回落 fine，明确存的 month/year/full 保留
  const C2 = await page.eval(`(function(){try{
    startGame('county',993102,'jianglan');
    var res={missing:false,unknown:[],keep:[]};
    delete G.pace; backfillSave(); res.missing=(G.pace==='fine');
    [undefined,null,'','auto','fast',1,{}].forEach(function(v){
      G.pace=v; backfillSave(); if(G.pace!=='fine')res.unknown.push(String(v));
    });
    ['month','year','full'].forEach(function(m){
      G.pace=m; backfillSave(); res.keep.push(G.pace);
    });
    G.pace='fine'; backfillSave();
    return res;
  }catch(e){return {err:String(e)};}})()`);
  ok("C2 backfillSave 缺省/未知值一律回落 fine，旧档明确 month/year/full 原样保留",
    !C2.err && C2.missing && C2.unknown.length === 0 && JSON.stringify(C2.keep) === JSON.stringify(["month", "year", "full"]), C2);

  // C3 真实存读档往返：旧档明确 month/year/full 保留；暂停状态入档
  const C3 = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    startGame('county',993103,'jianglan');
    setSlot(3);
    var kept=[];
    for(var i=0;i<3;i++){
      var m=['month','year','full'][i];
      G.pace=m; G.paceHold=false; G.screen=null; G.queue=[];
      save(); flushSave(); await sleep(40);
      G=null; continueGame(); await sleep(30);
      kept.push(G.pace);
    }
    // 暂停入档：fine 以外的自动档暂停后存读档保留
    G.pace='full'; G.paceHold=true; save(); flushSave(); await sleep(40);
    G=null; continueGame(); await sleep(30);
    var heldAfter={pace:G.pace,hold:G.paceHold};
    G.pace='fine'; G.paceHold=false; save(); flushSave();
    return {kept:kept,heldAfter:heldAfter};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C3 真实存读档保留旧档 month/year/full 与暂停状态 paceHold",
    !C3.err && JSON.stringify(C3.kept) === JSON.stringify(["month", "year", "full"]) && C3.heldAfter.pace === "full" && C3.heldAfter.hold === true, C3);

  // C4 定时器：fine/暂停/非游戏页不跑；自动档在游戏页才排；切回 fine 立即清掉已有计时器
  const C4 = await page.eval(`(function(){try{
    startGame('county',993104,'jianglan');
    G.queue=[]; G.screen=null; G.pace='month'; G.paceHold=false;
    location.hash='#/game'; render();
    var armedAuto=_paceTimer>0;
    setPace('fine');
    var fineCleared=!_paceTimer && G.pace==='fine' && !G.paceHold;
    // 暂停时也不排定时器
    G.pace='month'; G.paceHold=true; paceArm();
    var holdNoTimer=!_paceTimer;
    G.paceHold=false;
    // 非游戏页不排定时器
    location.hash='#/start'; paceArm(); render();
    var nonGameNoTimer=!_paceTimer;
    var dockGone=!document.getElementById('hxPaceDock');
    // 回到游戏页恢复手动
    location.hash='#/game'; setPace('fine');
    var backFine=G.pace==='fine'&&!_paceTimer;
    return {armedAuto:armedAuto,fineCleared:fineCleared,holdNoTimer:holdNoTimer,nonGameNoTimer:nonGameNoTimer,dockGone:dockGone,backFine:backFine};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C4 定时器只在非手动、未暂停的游戏页排设，fine/暂停/非游戏页一律不跑且切手动立即清除",
    !C4.err && C4.armedAuto && C4.fineCleared && C4.holdNoTimer && C4.nonGameNoTimer && C4.dockGone && C4.backFine, C4);

  if (page.errors && page.errors.length) { fail++; console.log("FAIL 页面脚本异常 " + JSON.stringify(page.errors.slice(0, 3))); }
  console.log(`SUMMARY probe-pace-default ${pass}/${pass + fail}`);
}
