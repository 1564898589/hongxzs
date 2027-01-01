// 0.93.142「开卷」（P2-3）探针：标准/家族长篇/自由沙盒三模式、家族基金祖产、主动退场与入局向导接线
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1000)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // 0) 入局页模式块与选择函数
  const r0 = await page.eval(`(function(){
    var html = modeBlockHtml();
    pickMode('dynasty');
    var d = _modePick;
    pickMode('sandbox');
    var sb = _modePick;
    pickMode('standard');
    var st = _modePick;
    return { html: html, d: d, sb: sb, st: st, saveSt: modePickForSave() };
  })()`);
  ok("P2-3.1 入局模式块含三种模式，pickMode 可切换并落回标准",
    r0.html.indexOf("玩法模式") >= 0 && r0.html.indexOf("标准生涯") >= 0 && r0.html.indexOf("家族长篇") >= 0 && r0.html.indexOf("自由沙盒") >= 0
    && r0.d === "dynasty" && r0.sb === "sandbox" && r0.st === "standard" && r0.saveSt === "standard", r0);

  // 1) 标准模式：不传 modeKey 与旧入口逐位一致，无祖产基金，不能主动退场
  const r1 = await page.eval(`(function(){
    startGame('county', 950101, 'P06'); G.queue = [];
    G.age = 30;
    var q = HX.succession.exitEarlyQuote(G);
    return { mode: G.playMode, fb: G.familyBiz, val: HX.familyBiz.value(G), q: q, bizMode: G.bizMode };
  })()`);
  ok("P2-3.2 标准模式默认值正确：playMode=standard、无家族基金、无主动退场资格",
    r1.mode === "standard" && r1.fb === null && r1.val === 0 && r1.q.ok === false && /只有自由沙盒/.test(r1.q.err || "") && r1.bizMode === null, r1);

  // 2) 家族长篇：开局自带 20 万元平衡型家族基金 + 一间祖传小铺（4 万元本金），记流水，净资产并表
  const r2 = await page.eval(`(function(){
    startGame('county', 950102, 'P06', null, null, null, null, null, 'dynasty'); G.queue = [];
    var B = HX.familyBiz.ensure(G), W = HX.wealth.ensure(G);
    return { mode: G.playMode, bal: B.fund.balance, style: B.fund.style, val: HX.familyBiz.value(G),
      led: B.ledger[0] || null, led2: B.ledger[1] || null,
      firmN: (B.firms || []).length, firm: (B.firms || [])[0] || null,
      nw: HX.wealth.netWorth(G), cash: W.cash, q: HX.succession.exitEarlyQuote(G) };
  })()`);
  ok("P2-3.3 家族长篇开局自带 20 万元平衡型家族基金与祖传小铺（4 万本金）、流水可查、净资产并表且不可主动退场",
    r2.mode === "dynasty" && r2.bal === 200000 && r2.style === "balanced" && r2.val === 240000
    && r2.led && r2.led.txt === "祖上留下的家族基金" && r2.led.amt === 200000
    && r2.led2 && r2.led2.amt === 40000
    && r2.firmN === 1 && r2.firm.sector === "trade" && r2.firm.capital === 40000 && r2.firm.status === "active"
    && Math.abs(r2.nw - r2.cash - 240000) <= 2 && r2.q.ok === false, r2);

  // 3) 自由沙盒：28 岁前不可退场，28 岁后主动退场 -> 平稳退休 -> 观世/世界时钟可继续推进且年龄不变
  const r3 = await page.eval(`(function(){
    startGame('county', 950103, 'P06', null, null, null, null, null, 'sandbox'); G.queue = [];
    G.age = 27;
    var q0 = HX.succession.exitEarlyQuote(G);
    G.age = 30;
    var q1 = HX.succession.exitEarlyQuote(G);
    var ex = HX.succession.exitEarly(G);
    var ec = HX.succession.endingCardHtml();
    var ob = HX.succession.enterObserve(G);
    var s1 = HX.worldClock.step(G, 'month');
    return { mode: G.playMode, q0: q0, q1: q1, ex: ex, ended: G.ended, reason: G.endReason,
      ecObserve: ec.indexOf("退场观世") >= 0, ecBiz: ec.indexOf("家族产业与基金") >= 0, ecClock: ec.indexOf("独立世界时钟") >= 0,
      ob: ob, s1: s1, age: G.age, endedAfter: G.ended };
  })()`);
  ok("P2-3.4 自由沙盒 28 岁后主动退场并按平稳退休落幕，结局卡提供观世/家业/世界时钟入口",
    r3.mode === "sandbox" && r3.q0.ok === false && r3.q1.ok === true && r3.ex.ok === true && !!r3.ended
    && r3.ecObserve && r3.ecBiz && r3.ecClock && r3.ob.ok === true, r3);
  ok("P2-3.5 退场观世后世界时钟可推进 1 个月且年龄与终局态保持",
    r3.s1.ok === true && r3.s1.advancedMo === 1 && r3.age === 30 && !!r3.endedAfter, r3);

  // 4) 家族页主动退场按钮按模式与年龄显隐
  const r4 = await page.eval(`(function(){
    startGame('county', 950104, 'P06', null, null, null, null, null, 'sandbox'); G.queue = [];
    G.age = 27; var a = HX.succession.familyEntryHtml();
    G.age = 30; var b = HX.succession.familyEntryHtml();
    startGame('county', 950105, 'P06'); G.queue = []; G.age = 30; var c = HX.succession.familyEntryHtml();
    return { young: a.indexOf("主动退场") >= 0, adult: b.indexOf("主动退场") >= 0, std: c.indexOf("主动退场") >= 0 };
  })()`);
  ok("P2-3.6 家族页主动退场按钮仅在自由沙盒且年满 28 岁出现",
    r4.young === false && r4.adult === true && r4.std === false, r4);

  // 5) 存档默认表与形状检查
  const r5 = await page.eval(`(function(){
    checkSaveShape();
    return { playModeDef: SAVE_DEFAULTS.playMode, bizModeDef: Object.prototype.hasOwnProperty.call(SAVE_DEFAULTS, 'bizMode'),
      miss: SHAPE_MISS.filter(function(x){ return x === 'playMode' || x === 'bizMode' || x === 'familyBiz'; }) };
  })()`);
  ok("P2-3.7 SAVE_DEFAULTS 登记 playMode/bizMode/familyBiz 且存档形状无漏项",
    r5.playModeDef === "standard" && r5.bizModeDef === true && r5.miss.length === 0, r5);

  // 6) 入局向导端到端：第一屏含玩法模式，选家族长篇后按印入局生效
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r6a = await page.eval(`(function(){
    _startStep = 0;
    var html = startStepBodyHtml('P06');
    return { hasMode: html.indexOf("玩法模式") >= 0, hasDyn: html.indexOf("家族长篇") >= 0 };
  })()`);
  const r6b = await page.eval(`(function(){
    pickMode('dynasty');
    enterGameWithPlace('P06', 'county');
    var _fb = (window.HX && HX.familyBiz && G) ? HX.familyBiz.ensure(G) : null;
    return { mode: G && G.playMode, bal: _fb ? _fb.fund.balance : -1, firmN: _fb && _fb.firms ? _fb.firms.length : -1 };
  })()`);
  ok("P2-3.8 入局第一屏展示玩法模式，选择家族长篇后按印入局带出 20 万元家族基金与祖传小铺",
    r6a.hasMode && r6a.hasDyn && r6b.mode === "dynasty" && r6b.bal === 200000 && r6b.firmN === 1, { a: r6a, b: r6b });

  // 7) 四种模式开局可见差异：顶部起点格、专属导航入口、沙盒 3 万自由本金
  const r7 = await page.eval(`(function(){
    _modePick="dynasty"; var barD=startWorldBarHtml("P06");
    _modePick="sandbox"; var barS=startWorldBarHtml("P06");
    _modePick="term"; var barT=startWorldBarHtml("P06");
    _modePick="standard"; var barN=startWorldBarHtml("P06");
    startGame("county", 950106, "P06", null, null, null, null, null, "sandbox"); G.queue=[]; G.age=30;
    var W=HX.wealth.ensure(G), navS=navbarHtml();
    var ledS=(W.ledger||[]).filter(function(x){return x.note&&x.note.indexOf("自由本金")>=0;})[0]||null;
    startGame("county", 950107, "P06", null, null, null, null, null, "dynasty"); G.queue=[];
    var navD=navbarHtml();
    startGame("county", 950108, "P06", null, null, null, null, null, "term"); G.queue=[];
    var navT=navbarHtml();
    return {barD:barD,barS:barS,barT:barT,barN:barN,navS:navS,navD:navD,navT:navT,sbCash:W.cash,ledS:ledS};
  })()`);
  ok("P2-3.9 四种模式开局可见差异：顶部起点格、家族传承/自由退场/任期考绩入口、沙盒 3 万自由本金",
    r7.barD.indexOf("家族基金 20 万")>=0 && r7.barS.indexOf("自由本金 3 万")>=0 && r7.barT.indexOf("受命")>=0 && r7.barN.indexOf("基层科员起步")>=0
    && r7.navD.indexOf("家族传承")>=0 && r7.navS.indexOf("自由退场")>=0 && r7.navT.indexOf("任期考绩")>=0
    && r7.ledS && r7.ledS.amt===30000 && r7.sbCash>=30000, r7);

  console.log("SUMMARY probe-p2-modes " + pass + "/" + (pass + fail));
}
