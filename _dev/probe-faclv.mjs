// 0.93.13 设施等级与升格（31.4-8 建筑等级变化）：等级倍率、升格造价工期、追加效果、封顶、并发与归属校验、面板与公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.hh");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();window.confirm=function(){return true;};return true;})()");

  /* A. 等级表与造价/工期：建成一级，二级 ×0.6 造价、×0.5 工期，三级 ×0.8、×0.6；倍率 1 / 1.6 / 2.4 */
  const A = await page.eval(`(function(){try{
    var t=hxFacType("road");
    return {max:HX_FAC_LV_MAX, mul:HX_FAC_LV_MUL.slice(), n:HX_FAC_LV_N.slice(),
      def:hxFacLvOf({}), hi:hxFacLvOf({lv:9}), lo:hxFacLvOf({lv:0}),
      c1:hxFacUpCost(t,{lv:1}), c2:hxFacUpCost(t,{lv:2}), c3:hxFacUpCost(t,{lv:3}),
      m1:hxFacUpMo(t,{lv:1}), m2:hxFacUpMo(t,{lv:2}), m3:hxFacUpMo(t,{lv:3}),
      mMin:hxFacUpMo(hxFacType("culture"),{lv:1}),
      mul1:hxFacLvMul(1), mul2:hxFacLvMul(2), mul3:hxFacLvMul(3),
      src:facBuild.toString().indexOf("lv:1")>=0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 等级表：封顶 3 级、倍率 1/1.6/2.4、旧设施缺省一级；道路升二级 3120 万·4 月、升三级 4160 万·5 月，三级不可再升",
    !A.err && A.max === 3 && A.mul[1] === 1 && A.mul[2] === 1.6 && A.mul[3] === 2.4
    && A.def === 1 && A.hi === 3 && A.lo === 1
    && A.c1 === 3120 && A.c2 === 4160 && A.c3 === 0
    && A.m1 === 4 && A.m2 === 5 && A.m3 === 0 && A.mMin === 3
    && A.mul1 === 1 && A.mul2 === 1.6 && A.mul3 === 2.4 && A.src, A);

  /* B. 建成落一级 + 记下首年见效；facBuild 新建记录带 lv:1 */
  const B = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    if(!mu)return {err:"no unit"};
    G.hxFac={list:[],seq:0};
    var b0={e:G.local.economy,l:G.local.livelihood};
    var t=hxFacType("road");
    G.hxFac.list.push({id:"faclvA",t:"road",u:deep(mu),cost:t.cost,mo:t.mo,left:1,st:"ing",y0:absYear(),m0:G.month});
    hxFacTick();
    var f=G.hxFac.list[0];
    return {st:f.st, lv:f.lv, d1e:G.local.economy-b0.e, d1l:G.local.livelihood-b0.l, mu:mu};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 建成设施记一级（lv=1），一级见效照旧：经济 +2、民生 +0.7 附近（含省情对口系数）",
    !B.err && B.st === "done" && B.lv === 1 && B.d1e > 0.5 && B.d1l > 0.1, B);

  /* C. 升格开工：从一级升二级，扣本级财政 3120 万，工期 4 个月 */
  const C = await page.eval(`(function(){try{
    var f=G.hxFac.list.filter(function(x){return x.id==="faclvA";})[0];
    var paid=0, oldSpend=window.economyFacSpend;
    window.economyFacSpend=function(a){paid+=a;};
    var msgs=[],oldToast=window.toast; window.toast=function(m){msgs.push(String(m));};
    facUpgrade("faclvA");
    window.economyFacSpend=oldSpend; window.toast=oldToast;
    return {paid:paid, up:f.up?JSON.parse(JSON.stringify(f.up)):null, lv:f.lv, msgs:msgs};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 升格开工：facUpgrade 记 f.up={lv:2,cost:3120,mo:4,left:4}，从本级财政列支 3120 万，提示「4 个月后到二级」",
    !C.err && C.paid === 3120 && C.up && C.up.lv === 2 && C.up.cost === 3120 && C.up.mo === 4 && C.up.left === 4
    && C.lv === 1 && C.msgs.some(function(m){return m.indexOf("4 个月后到二级") >= 0;}), C);

  /* D. 升格中面板：进度条 + 「一级→二级」，倒计时按月走 */
  const D = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var s={k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:2};
    var h1=facPanelHtml(s);
    hxFacTick();
    var f=G.hxFac.list.filter(function(x){return x.id==="faclvA";})[0];
    var h2=facPanelHtml(s);
    return {h1:h1,h2:h2,left:f.up?f.up.left:null,lv:f.lv};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 升格中：面板显示「道路 一级→二级」进度条与「还剩 4 个月 · 概算 3,120 万元」，走一个月后还剩 3 个月、等级仍是一级",
    !D.err && D.h1.indexOf("一级→二级") >= 0 && D.h1.indexOf("还剩 4 个月 · 概算 3,120 万元") >= 0 && D.h1.indexOf("fac-bar") >= 0
    && D.h2.indexOf("还剩 3 个月") >= 0 && D.left === 3 && D.lv === 1, { lv: D.lv, left: D.left, has1: D.h1 && D.h1.indexOf("一级→二级") >= 0 });

  /* E. 升格完工：二级见效按 0.6 倍追加（相对一级），等级签上卡面 */
  const E = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var b0={e:G.local.economy,l:G.local.livelihood};
    for(var i=0;i<3;i++)hxFacTick();
    var f=G.hxFac.list.filter(function(x){return x.id==="faclvA";})[0];
    var s={k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:2};
    var h=facPanelHtml(s);
    var logs=(G.log||[]).map(function(x){return String(x&&x.text||"");});
    return {lv:f.lv, up:!!f.up, d2e:G.local.economy-b0.e, d2l:G.local.livelihood-b0.l, h:h,
      log:logs.filter(function(x){return x.indexOf("升格竣工")>=0;}).slice(-1)[0]||""};
  }catch(e){return {err:String(e)};}})()`);
  const rE = !E.err && B.d1e > 0 ? Math.round(E.d2e / B.d1e * 100) / 100 : -1;
  ok("E1 三个月后升格竣工：lv=2、f.up 清掉，经济/民生追加量约为一级的 0.6 倍，日志有「升格竣工…一级升二级，见效按 1.6 倍计」",
    !E.err && E.lv === 2 && E.up === false && Math.abs(rE - 0.6) < 0.06 && Math.abs(E.d2l / B.d1l - 0.6) < 0.08
    && E.log.indexOf("升格竣工") >= 0 && E.log.indexOf("一级升二级") >= 0 && E.log.indexOf("1.6 倍") >= 0,
    { lv: E.lv, ratioE: rE, ratioL: B.d1l ? E.d2l / B.d1l : 0, log: E.log });
  ok("E2 面板家当卡挂上「二级」等级签，升格行写「升三级：4,160 万 · 5 个月 · 见效 ×0.8」并带升格按钮",
    !E.err && E.h.indexOf('fac-lv">二级<') >= 0 && E.h.indexOf("升三级：4,160 万 · 5 个月 · 见效 ×0.8") >= 0 && E.h.indexOf('onclick="facUpgrade(') >= 0,
    { lvTag: E.h && E.h.indexOf('fac-lv">二级<') >= 0, row: E.h && E.h.indexOf("升三级") >= 0 });

  /* F. 升到三级封顶：再升被拦，面板改标「已到顶」 */
  const F = await page.eval(`(function(){try{
    var f=G.hxFac.list.filter(function(x){return x.id==="faclvA";})[0];
    var paid=0, oldSpend=window.economyFacSpend;
    window.economyFacSpend=function(a){paid+=a;};
    facUpgrade("faclvA");
    window.economyFacSpend=oldSpend;
    var up3=f.up?JSON.parse(JSON.stringify(f.up)):null;
    var b0={e:G.local.economy,l:G.local.livelihood};
    for(var i=0;i<6;i++)hxFacTick();
    var d3e=G.local.economy-b0.e, d3l=G.local.livelihood-b0.l;
    var msgs=[],oldToast=window.toast; window.toast=function(m){msgs.push(String(m));};
    facUpgrade("faclvA");
    window.toast=oldToast;
    var mu=hxFacMyUnit();
    var h=facPanelHtml({k:mu.k,city:mu.city,county:mu.county,town:mu.town,d:2});
    return {paid:paid, up3:up3, lv:f.lv, up:!!f.up, d3e:d3e, d3l:d3l, msgs:msgs, h:h};
  }catch(e){return {err:String(e)};}})()`);
  const rF = !F.err && B.d1e > 0 ? Math.round(F.d3e / B.d1e * 100) / 100 : -1;
  ok("F1 二级升三级：扣 4160 万、工期 5 个月，完工 lv=3，追加量约为一级的 0.8 倍",
    !F.err && F.paid === 4160 && F.up3 && F.up3.lv === 3 && F.up3.mo === 5 && F.up3.left === 5
    && F.lv === 3 && F.up === false && Math.abs(rF - 0.8) < 0.06 && Math.abs(F.d3l / B.d1l - 0.8) < 0.1,
    { paid: F.paid, up3: F.up3, lv: F.lv, ratioE: rF, ratioL: B.d1l ? F.d3l / B.d1l : 0 });
  ok("F2 三级封顶：再点升格被拦（提示「已经是最高等级」），面板挂「三级」签并标「三级 · 已到顶」，不再出升格按钮",
    !F.err && F.msgs.some(function(m){return m.indexOf("已经是最高等级") >= 0;})
    && F.h.indexOf('fac-lv">三级<') >= 0 && F.h.indexOf("三级 · 已到顶") >= 0
    && F.h.indexOf('onclick="facUpgrade(') < 0, { msgs: F.msgs, top: F.h && F.h.indexOf("已到顶") >= 0 });

  /* G. 守卫：同格同时只升一处、非本级不能升、未建成不能升、正在升的不能再升 */
  const G = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    var t=hxFacType("school");
    G.hxFac.list.push({id:"faclvB",t:"school",u:deep(mu),cost:t.cost,mo:t.mo,st:"done",doneY:absYear(),lv:1,
      up:{lv:2,cost:2400,mo:4,left:4,y0:absYear(),m0:G.month}});
    G.hxFac.list.push({id:"faclvC",t:"culture",u:deep(mu),cost:2200,mo:5,st:"done",doneY:absYear(),lv:1});
    G.hxFac.list.push({id:"faclvD",t:"water",u:{k:mu.k,city:"邻市",county:null,town:null},cost:8000,mo:14,st:"done",doneY:absYear(),lv:1});
    G.hxFac.list.push({id:"faclvE",t:"market",u:deep(mu),cost:2600,mo:6,st:"ing",left:3,y0:absYear(),m0:G.month,lv:1});
    var msgs=[],oldToast=window.toast; window.toast=function(m){msgs.push(String(m));};
    facUpgrade("faclvC");
    facUpgrade("faclvD");
    facUpgrade("faclvE");
    facUpgrade("faclvB");
    facUpgrade("nope");
    window.toast=oldToast;
    var byId=function(id){return G.hxFac.list.filter(function(x){return x.id===id;})[0];};
    return {msgs:msgs, cUp:!!byId("faclvC").up, dUp:!!byId("faclvD").up, eUp:!!byId("faclvE").up,
      bUp:byId("faclvB").up?byId("faclvB").up.left:null, bLv:byId("faclvB").lv};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 守卫：同格已有升格在途→拦；非本级→拦；在建→拦；正在升格的→拦；不存在的 id→拦，四处都不开工",
    !G.err && G.cUp === false && G.dUp === false && G.eUp === false && G.bUp === 4 && G.bLv === 1
    && G.msgs.indexOf("手上已有另外一处在升格，先把它干完") >= 0
    && G.msgs.indexOf("升格只能落在你任职的那一级") >= 0
    && G.msgs.indexOf("这一处还没建成，谈不上升格") >= 0
    && G.msgs.indexOf("这一处正在升格，等它完工") >= 0, G);

  /* H. 旧档兼容：没有 lv 字段的设施按一级读，家当列表带 lv/up/fid */
  const H = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    G.hxFac.list.push({id:"faclvOld",t:"care",u:deep(mu),cost:4200,mo:9,st:"done",doneY:absYear()});
    var done=hxFacDoneAt(mu).filter(function(x){return x.own;});
    var old=done.filter(function(x){return x.fid==="faclvOld";})[0]||{};
    var a=done.filter(function(x){return x.fid==="faclvA";})[0]||{};
    return {oldLv:old.lv, oldUp:old.up, aLv:a.lv, aUp:a.up, lvOf:hxFacLvOf({id:"x",st:"done"})};
  }catch(e){return {err:String(e)};}})()`);
  ok("H1 旧档兼容：无 lv 字段的已建成设施按一级读（lv=1、up=null），三级那处在家当列表里带 lv=3",
    !H.err && H.oldLv === 1 && H.oldUp === null && H.aLv === 3 && H.aUp === null && H.lvOf === 1, H);

  /* I. 版本与公告 */
  const I = await page.eval(`(function(){
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.13";})[0]||{};
    return {ver:GAME_VERSION, build:GAME_BUILD, v:p.v, name:p.name, txt:JSON.stringify(p)};
  })()`);
  ok("I1 版本 0.93.13，公告「升格」写明等级倍率、升格造价工期与封顶",
    /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(I.ver) && I.v === "0.93.13" && I.name === "升格"
    && /1\.6 倍/.test(I.txt) && /2\.4 倍/.test(I.txt) && /60%/.test(I.txt) && /已到顶/.test(I.txt), { ver: I.ver, v: I.v, name: I.name });

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-faclv " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
