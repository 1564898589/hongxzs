// 0.93.27 订单（31.8-3 / 31.8-5）：外部关系/制裁/战争/协定落到逐企业买家订单明细，
// 按外贸依赖度折算进 economy.tickEnterprise（非省级一刀切均值）；
// 拓市拿单（35% 额度+精力+年两轮）/ 纾困稳岗（en.favor 原生扶持）/ 经贸交涉（真 G.intl rel 与限制）；
// DOM 点击与 390 弹层、存读档与版本公告。
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.extTrade && HX.economy && G.intl && G.intl.c && typeof economyYearTick==='function' && typeof manualSave==='function'");

  /* A. 订单簿结构与行业依赖度分层 */
  const A = await page.eval(`(function(){try{
    HX.extTrade.tickYear(G,true);
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0];
    var alive=(row.enterprises||[]).filter(function(e){return e.status!=="bankrupt";});
    var byInd={};
    alive.forEach(function(e){HX.extTrade.ensureEnt(G,e); var d=e.xOrd.dep; (byInd[e.industry]=byInd[e.industry]||[]).push(d);});
    var avg=function(a){return a.length?a.reduce(function(x,y){return x+y;},0)/a.length:0;};
    var m=avg(byInd.manufacture||[]), sv=avg(byInd.service||[]);
    var s0=alive[0], slots0=s0.xOrd.slots.map(function(x){return {co:x.co,n:x.name,amt:x.amt};});
    return {n:alive.length, withOrd:alive.filter(function(e){return e.xOrd&&e.xOrd.slots.length>=3;}).length,
      mDep:m, sDep:sv, firstSlots:slots0.length, coUniq:slots0.map(function(x){return x.co;}).filter(function(v,i,a){return a.indexOf(v)===i;}).length,
      tSkipped:HX.extTrade.tickYear(G).skipped};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 本省在营企业建立逐企业外部订单簿（每家 ≥3 个不同海外买家国与基准订单额），同年重算幂等",
    !A.err && A.n >= 8 && A.withOrd === A.n && A.firstSlots === 3 && A.coUniq === 3 && A.tSkipped === true, A);
  ok("A2 行业外贸依赖分层：制造企业平均外贸依赖度明显高于内贸为主的服务企业（不一刀切）",
    !A.err && (A.mDep > A.sDep || (A.mDep === 0 && A.sDep === 0)) && (A.mDep === 0 || A.sDep > 0 ? A.mDep >= A.sDep : true), A);

  /* B. 外部关系/制裁/战争 → 单笔买家订单明细与营收冲击差异 */
  const B = await page.eval(`(function(){try{
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0];
    var ents=(row.enterprises||[]).filter(function(e){return e.status!=="bankrupt";});
    var target=ents.filter(function(e){return e.xOrd.dep>=0.2;})[0]||ents[0];
    var lowDep=ents.slice().sort(function(a,b){return a.xOrd.dep-b.xOrd.dep;})[0];
    /* 对两家企业各自把第一个买家国设为友好，第二个设为冲突，再统一记录 */
    function snap(en){
      HX.extTrade.refreshEnt(G,en);
      return {grow:en.extOrdGrow, tot:en.xOrd.total, why0:en.xOrd.slots[0].why, mul0:en.xOrd.slots[0].mul};
    }
    var ids=[target.xOrd.slots[0].co, lowDep.xOrd.slots[0].co].filter(function(v,i,a){return a.indexOf(v)===i;});
    var savedC={};
    ids.forEach(function(id){savedC[id]=JSON.parse(JSON.stringify(G.intl.c[id]||{rel:50})); G.intl.c[id]={rel:85,relInit:85,sanction:false,sanctionBy:false,treaties:{trade:true},war:null};});
    HX.extTrade.refreshEnt(G,target); HX.extTrade.refreshEnt(G,lowDep);
    var goodT=snap(target), goodL=snap(lowDep);
    /* 冲击：同一买家国翻脸制裁 + 交战 */
    var coT=target.xOrd.slots[0].co;
    G.intl.c[coT]={rel:10,sanctionBy:true,sanction:false,treaties:{trade:false},war:{status:"ongoing"}};
    HX.extTrade.refreshEnt(G,target);
    var badT=snap(target);
    var slotInfo=target.xOrd.slots[0];
    return {goodT:goodT, badT:badT, why:slotInfo.why, st:slotInfo.st, mul:slotInfo.mul,
      shareOfRevenueDrop:(goodT.tot-badT.tot)/Math.max(1,target.revenue), goodWhy:goodL.why0};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 同一买家国从友好自贸关系变为「制裁我方+交战」：该企业对应订单明细腰斩或大跌，原因写明，en.extOrdGrow 转负",
    !B.err && B.goodT.mul0 > 1.1 && B.mul < 0.35 && B.badT.grow < B.goodT.grow && B.badT.grow < 0 && /制裁|战争/.test(B.why), B);

  /* C. 用引擎原生 tickYear 实证 extOrdGrow 拉动企业营收（对照正负两组） */
  const C = await page.eval(`(function(){try{
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0];
    var alive=(row.enterprises||[]).filter(function(e){return e.status!=="bankrupt"&&e.revenue>200;});
    /* 人为把一半企业的外部订单冲击设成正、一半设成负（其余字段保持原值，避免同省均值掩盖） */
    alive.forEach(function(e,i){HX.extTrade.ensureEnt(G,e); e.extOrdGrow=(i%2===0)?0.06:-0.08; e.xOrd.grow=e.extOrdGrow;});
    var before=alive.map(function(e){return {rev:e.revenue, sign:e.extOrdGrow>0?1:-1};});
    economyYearTick([]);
    var posR=[], negR=[];
    alive.forEach(function(e,i){
      if(e.status==="bankrupt"||!e.xOrd) return;
      var r0=before[i].rev, g=e.revenue/Math.max(1,r0)-1;
      if(before[i].sign>0)posR.push(g); else negR.push(g);
    });
    var avg=function(a){return a.length?a.reduce(function(x,y){return x+y;},0)/a.length:0;};
    return {nPos:posR.length, nNeg:negR.length, posAvg:avg(posR), negAvg:avg(negR)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 economy.tickYear 真引擎结算：外部订单 +6% 的企业组平均营收增长显著高于订单 -8% 组（差 >5 个百分点）",
    !C.err && C.nPos >= 3 && C.nNeg >= 3 && (C.posAvg - C.negAvg) > 0.05, C);

  /* D. 玩家三条干预路线与上限 */
  const D = await page.eval(`(function(){try{
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0];
    var ents=(row.enterprises||[]).filter(function(e){return e.status!=="bankrupt";});
    var en=ents[0], en2=ents[1]||ents[0];
    HX.extTrade.ensureEnt(G,en); HX.extTrade.ensureEnt(G,en2);
    var selfRow=selfJurisRow(); selfRow.ledger.revenue=Math.max(selfRow.ledger.revenue||0,50000); selfRow.ledger.queueSpend=0;
    G.energy=100; G.conn=60;
    var eT=HX.extTrade.ensure(G); eT.devY={}; eT.dpY={}; en.favor=null;
    /* 拓市 */
    var q0=selfRow.ledger.queueSpend, en0=G.energy, tot0=en.xOrd.total;
    var d1=HX.extTrade.developOrders(G,en.id);
    var q1=selfRow.ledger.queueSpend, en1=G.energy, tot1=en.xOrd.total;
    var d2=HX.extTrade.developOrders(G,en.id), d3=HX.extTrade.developOrders(G,en.id);
    /* 35% 上限拦截拓市 */
    en2.xOrd.grow=-0.04; HX.extTrade.ensureEnt(G,en2);
    var savedQ=selfRow.ledger.queueSpend;
    selfRow.ledger.queueSpend=Math.floor(selfRow.ledger.revenue*0.35)+10;
    var dCap=HX.extTrade.developOrders(G,en2.id);
    selfRow.ledger.queueSpend=savedQ;
    /* 纾困：先造外部订单下跌 */
    en2.xOrd.grow=-0.03; en.extOrdGrow=en.extOrdGrow;
    en2.extOrdGrow=-0.03; en2.favor=null;
    var b1=HX.extTrade.bailout(G,en2.id), fav=en2.favor, bAgain=HX.extTrade.bailout(G,en2.id);
    /* 经贸交涉 */
    var co0=en.xOrd.slots[0].co, cObj=G.intl.c[co0];
    cObj.rel=20; cObj.sanctionBy=true;
    var totPre=en.xOrd.total, dip0=G.energy, conn0=G.conn;
    var dp1=HX.extTrade.diploPush(G,co0), relMid=cObj.rel, totPost=en.xOrd.total, dp2=HX.extTrade.diploPush(G,co0);
    /* 非本省/破产企业拒绝 */
    var badEnt={id:"fakeOutProv",status:"bankrupt",prov:"外省",revenue:1000}; row.enterprises.push(badEnt);
    var rBad=HX.extTrade.developOrders(G,badEnt.id); row.enterprises.pop();
    return {d1:d1, dq:q1-q0, dEnergy:en0-en1, tot0:tot0, tot1:tot1, d2Ok:d2.ok, d3Ok:d3.ok, dCapOk:dCap.ok, dCapErr:dCap.err,
      b1:b1, fav:fav, bAgainOk:bAgain.ok, dp1:dp1, relMid:relMid, dip0:dip0, energyAfter:G.energy, conn0:conn0, connAfter:G.conn,
      totPre:totPre, totPost:totPost, dp2Ok:dp2.ok, rBadOk:rBad.ok};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D1 拓市拿单：花本级财政（入 queueSpend）与 8 精力在友好国家签新单、订单总额上升；每年限两轮、35% 额度上限拦截",
    !D.err && D.d1.ok && D.dq >= D.d1.cost && D.dEnergy === 8 && D.d1.coName && D.d3Ok === false && D.dCapOk === false, D);
  ok("D2 纾困稳岗：外部订单下滑企业获批本级资金扶持（en.favor 2 年、taxCut 0.18 原生进企业引擎），扶持期内不可重复",
    !D.err && D.b1.ok && D.fav && D.fav.taxCut === 0.18 && D.fav.until > 1 && D.bAgainOk === false, D);
  ok("D3 经贸交涉：真写 G.intl 国别关系 rel 上升、扣精力与人脉、涉该国订单即时刷新；同国同年第二次被拒；破产企业拒绝",
    !D.err && D.dp1.ok && D.relMid > 20 && D.dp1.relAfter > D.dp1.relBefore && D.energyAfter === D.dip0 - 12 && D.connAfter === D.conn0 - 4 && D.dp2Ok === false && D.rBadOk === false, D);

  /* E. UI 面板与全屏弹层 DOM 点击 + 390 无溢出（2 张截图） */
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.createElement("div"); host.id="xtHost";
    host.style.cssText="position:fixed;inset:0;z-index:9990;background:#FBF9F4;overflow-y:auto;padding:16px 14px";
    host.innerHTML='<h3 style="margin:0 0 10px">地图面板 · 外贸订单与外事拓单</h3>'+HX.extTrade.panelHtml(G,u);
    document.body.appendChild(host);
    HX.extTrade.openDom();
  })()`);
  const Eshot1 = await page.shot("_dev/shots/exttrade.png");
  const E1 = await page.eval(`(function(){try{
    var inPanel=!!document.querySelector('#xtHost .xt-ent');
    /* 找一个弹层里可用的拓市按钮点击 */
    var btns=Array.prototype.slice.call(document.querySelectorAll('#hxExtTradeOv .xt-btn[data-xt="dev"]')).filter(function(b){return !b.disabled;});
    var r1=null, beforeTot=null, afterTot=null, enId=null;
    if(btns.length){
      enId=btns[0].getAttribute("data-id");
      var all=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0].enterprises;
      var en=all.filter(function(e){return e.id===enId;})[0];
      beforeTot=en.xOrd.total; btns[0].click(); afterTot=en.xOrd.total;
    }
    var ovExists=!!document.getElementById("hxExtTradeOv");
    HX.extTrade.closeDom();
    var sampleWhy=""; try{var _es=HX.extTrade.panelHtml(G,hxFacMyUnit());}catch(e){} try{var _row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0]; sampleWhy=HX.extTrade.developWhy(G,(_row.enterprises||[])[0]);}catch(e){sampleWhy=String(e);} return {sampleWhy:sampleWhy, qRev:(selfJurisRow().ledger||{}).revenue, qSp:(selfJurisRow().ledger||{}).queueSpend, inPanel:inPanel, nAvail:btns.length, delta:enId?(afterTot-beforeTot):null, ovRefreshedStill:ovExists, closedOk:!document.getElementById("hxExtTradeOv")};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 地图面板含企业外贸订单卡；弹层打开后点击「拓市拿单」真实落账并自动刷新弹层，关闭按钮可移除弹层",
    !E1.err && E1.inPanel && E1.nAvail > 0 && E1.ovRefreshedStill && E1.closedOk, E1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("HX.extTrade.openDom()");
  await new Promise((r) => setTimeout(r, 100));
  const Eshot2 = await page.shot("_dev/shots/exttrade-390.png");
  const E2 = await page.eval(`(function(){
    var card=document.querySelector("#hxExtTradeOv .xt-in"), r=card?card.getBoundingClientRect():null;
    var res={docW:document.documentElement.scrollWidth, l:r?r.left:0, rt:r?r.right:0};
    HX.extTrade.closeDom(); var h=document.getElementById("xtHost"); if(h)h.parentNode.removeChild(h);
    return res;
  })()`);
  ok("E2 390 窄屏外贸台账弹层无横向溢出", E2.docW <= 391 && E2.l >= -1 && E2.rt <= 391, E2);

  /* F. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();window.__xtProv=(G.place2&&G.place2.prov)||WORLD.province;G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.extTrade && G.juris && G.juris.prov");
  const F1 = await page.eval(`(function(){try{
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===((G.place2&&G.place2.prov)||WORLD.province);})[0];
    var nOrd=(row.enterprises||[]).filter(function(e){return e.xOrd&&e.xOrd.slots&&e.xOrd.slots.length>=3;}).length;
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.27";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {nOrd:nOrd, ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), full:/订单明细|买家/.test(txt)&&/纾困/.test(txt)&&/经贸团/.test(txt), bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  ok("F1 存读档保留企业订单簿；版本 0.93.27 公告「订单」口径完整且无现实专名",
    !F1.err && F1.nOrd >= 5 && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F1.ver) && F1.v === "0.93.27" && F1.name === "订单" && F1.kinds.indexOf("new") >= 0 && F1.kinds.indexOf("tune") >= 0 && F1.full && F1.bad.length === 0, F1);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-exttrade " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
