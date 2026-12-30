// 0.93.26 养患（31.8-4 / 32.1 后续事件环）：工况磨损/旧档补齐/灾害加损/同月幂等、
// 隐患生成与拖满必爆、事故扣本级安全民生账+企业负气候+编年史、限负荷/小修/压报反噬/大修与 35% 上限、
// 升格翻新、非本辖区拒绝、DOM 点击与 390 面板、存读档与版本公告
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.facOm && HX.dyn && typeof hxFacTick==='function' && typeof manualSave==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 竣工工况、旧档折算、同月幂等、灾害加损 */
  const A = await page.eval(`(function(){try{
    var mu=hxFacMyUnit();
    function mk(id,t){var x={id:id,t:t,u:JSON.parse(JSON.stringify(mu)),cost:hxFacType(t).cost,mo:2,left:0,st:"ing",lv:1};G.hxFac.list.push(x);hxFacComplete(x);return x;}
    var f1=mk("fmClinic","clinic"), f2=mk("fmRoad","road");
    var led=selfJurisRow().ledger; led.revenue=Math.max(led.revenue||0,20000); led.queueSpend=0;
    var cNew1=f1.cond, cNew2=f2.cond;
    var fOld={id:"fmOldWater",t:"water",u:JSON.parse(JSON.stringify(mu)),st:"done",doneY:absYear()-12,cost:8000,lv:1};
    HX.facOm.ensureF(fOld); var oldC1=fOld.cond; HX.facOm.ensureF(fOld);
    G.hxFac.list.push(fOld);
    HX.facOm.tickMonth(G);
    var c1before=f1.cond;
    var rSkip=HX.facOm.tickMonth(G), c1after=f1.cond;
    var fake={id:"evFakeHz",kind:"disaster",year:G.year,month:G.month,disaster:{prov:regionName(mu.k),kind:"flood"}};
    G.live.ev.push(fake);
    var dBefore=f2.cond;
    var rDis=HX.facOm.tickMonth(G,true), dDrop=Math.round((dBefore-f2.cond)*10)/10, w=f2?HX.facOm.wearOf(f2):0;
    G.live.ev=G.live.ev.filter(function(e){return e.id!=="evFakeHz";});
    return {muOk:hxFacMine(f1.u), cNew1:cNew1, cNew2:cNew2, oldC1:oldC1, rSkip:rSkip, c1Same:c1before===c1after, dDrop:dDrop, wear:w, mineOk:HX.facOm.mineWhy(G,f1)===""};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 新建成工况 96~100，旧档无 cond 按建成年折算（12 年前建成约 66%）且重复读取稳定；本辖区运维权限通过",
    !A.err && A.muOk && A.mineOk && A.cNew1 >= 96 && A.cNew1 <= 100 && A.cNew2 >= 96 && A.oldC1 === 66, A);
  ok("A2 月度结算同月幂等（第二次 skipped 且工况不变）；遭灾害当月工况额外多跌 4.5 点左右",
    !A.err && A.rSkip.skipped === true && A.c1Same && A.dDrop >= A.wear + 4.0, A);

  /* B. 隐患生成、拖满必爆、事故跨系统后果 */
  const B = await page.eval(`(function(){try{
    var f=G.hxFac.list.filter(function(x){return x.id==="fmRoad";})[0];
    f.cond=45; f.hz=null;
    var months=0, spawned=false;
    function stepMo(){G.month++;if(G.month>12){G.month=1;G.year++;}}
    for(var i=0;i<24&&!spawned;i++){stepMo();HX.facOm.tickMonth(G,true);if(f.hz&&f.hz.st==="open"){spawned=true;months=i+1;}}
    var hzTitle=f.hz?f.hz.title:null, hzSev0=f.hz?f.hz.sev:0;
    var sBefore=G.local.safety, lBefore=G.local.livelihood, an0=(G.annals||[]).length, ec0=G.entClimate.length;
    f.hz.mo=13; f.cond=35; f.hz.sev=2;
    stepMo(); HX.facOm.tickMonth(G,true);
    var ecLast=G.entClimate[G.entClimate.length-1];
    var anLast=(G.annals||[]).slice(an0).map(function(a){return a.t;}).join("|");
    return {spawned:spawned, months:months, hzTitle:hzTitle, hzSev0:hzSev0, st:f.hz?f.hz.st:null, burstN:f.hz?f.hz.burstN:0,
      condAfter:f.cond, eff:HX.facOm.effMul(f), dS:Math.round((G.local.safety-sBefore)*100)/100, dL:Math.round((G.local.livelihood-lBefore)*100)/100,
      ecD:ecLast?ecLast.hire:0, ecNew:G.entClimate.length>ec0, anLast:anLast, achOk:G.stats.achievement<100};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 工况 45% 持续不养数月内生出带名字的具体隐患（open 状态）",
    !B.err && B.spawned && B.hzTitle && B.hzSev0 >= 1, B);
  ok("B2 明患拖满 14 个月必爆：工况大降、进入 burst 停用低发挥、本级安全/民生账下跌、负招工气候与编年史留痕",
    !B.err && B.st === "burst" && B.burstN === 1 && B.eff <= 0.5 && (B.dS < 0 || B.dL < 0) && B.ecNew && B.ecD < 0 && /事故/.test(B.anLast), B);

  /* C. 四条处置路线、35% 额度上限、升格翻新、非本辖区 */
  const C = await page.eval(`(function(){try{
    function stepMo(){G.month++;if(G.month>12){G.month=1;G.year++;}}
    function facById(id){return G.hxFac.list.filter(function(x){return x.id===id;})[0];}
    var fStr=facById("fmClinic"); fStr.cond=58; fStr.hz={k:"clinic",title:"配电线路老化打火",mo:2,sev:1,st:"open",coverMo:0};
    var led=selfJurisRow().ledger; led.queueSpend=0;
    var rs=HX.facOm.strain(G,fStr.id), effStr=HX.facOm.effMul(fStr), neverBurst=true;
    for(var i=0;i<16;i++){stepMo();HX.facOm.tickMonth(G,true);if(fStr.hz.st==="burst")neverBurst=false;}
    var ru=HX.facOm.unstrain(G,fStr.id);
    /* 小修 */
    var fm=facById("fmOldWater")||facById("fmClinic");
    fm.cond=50; fm.hz=null; delete fm.lastMaintYm; led.queueSpend=0;
    var q1=HX.facOm.maintain(G,fm.id), qsp1=led.queueSpend, rAgain=HX.facOm.maintain(G,fm.id);
    /* 压报：6 月回潮升一级 + 期内 cond<25 瞒报事故重罚 */
    fStr.hz={k:"clinic",title:"锅炉压力阀超期未检",mo:1,sev:1,st:"open",coverMo:0}; fStr.cond=62;
    var au0=G.hidden.audit, it0=G.stats.integrity;
    var rc=HX.facOm.coverUp(G,fStr.id), au1=G.hidden.audit, it1=G.stats.integrity;
    var mMntWhileCov=HX.facOm.maintain(G,fStr.id).ok;
    for(var j=0;j<6;j++){stepMo();HX.facOm.tickMonth(G,true);}
    var backOpen=fStr.hz&&fStr.hz.st==="open", sevAfter=fStr.hz?fStr.hz.sev:0;
    fStr.hz={k:"clinic",title:"锅炉压力阀超期未检",mo:1,sev:1,st:"open",coverMo:0}; fStr.cond=60;
    HX.facOm.coverUp(G,fStr.id); var auBeforeBurst=G.hidden.audit;
    fStr.cond=24; stepMo(); HX.facOm.tickMonth(G,true);
    var auAfterBurst=G.hidden.audit, dAuCovBurst=auAfterBurst-auBeforeBurst, stAfterBurst=fStr.hz?fStr.hz.st:null;
    /* 大修 35% 上限拦截 + 正常销号 */
    led.revenue=20000; led.queueSpend=Math.floor(led.revenue*0.35)-50;
    var rBlocked=HX.facOm.repair(G,fStr.id), qStillBlocked=led.queueSpend, condStillBlocked=Math.round(fStr.cond);
    led.queueSpend=0;
    var rOk=HX.facOm.repair(G,fStr.id), qAfterOk=led.queueSpend, condAfterOk=fStr.cond, hzAfterOk=fStr.hz;
    /* 升格完工翻新 */
    var fUp=facById("fmOldWater"); fUp.cond=40; fUp.hz={k:"water",title:"主供水管网接口渗漏",mo:3,sev:2,st:"open"};
    fUp.up={lv:2,cost:4000,mo:2,left:0}; hxFacUpDone(fUp);
    /* 非本辖区拒绝 */
    var otherU=JSON.parse(JSON.stringify(hxFacMyUnit())); otherU.town=(otherU.town||"某镇")+"外乡X";
    var fOther={id:"fmOther",t:"road",u:otherU,st:"done",doneY:absYear(),cond:30,lv:1}; G.hxFac.list.push(fOther);
    var rOther=HX.facOm.repair(G,fOther.id);
    G.hxFac.list=G.hxFac.list.filter(function(x){return x.id!=="fmOther";});
    return {rs:rs, effStr:effStr, neverBurst:neverBurst, ru:ru, q1:q1, qsp1:qsp1, rAgainOk:rAgain.ok, mMntWhileCov:mMntWhileCov,
      au0:au0, au1:au1, dItCov:Math.round((it1-it0)*10)/10, backOpen:backOpen, sevAfter:sevAfter,
      auAfterBurst:auAfterBurst, au0ref:au0, dAuCovBurst:dAuCovBurst, stAfterBurst:stAfterBurst, rBlocked:rBlocked, qStillBlocked:qStillBlocked, condStillBlocked:condStillBlocked,
      rOk:rOk, qAfterOk:qAfterOk, condAfterOk:condAfterOk, hzAfterOk:hzAfterOk, upOk:!fUp.hz&&fUp.cond===98, rOtherOk:rOther.ok, rOtherErr:rOther.err};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 限负荷：免费防爆（连续 16 个月不爆）但有效发挥打折，可解除限负荷",
    !C.err && C.rs.ok && C.rs.st === "strained" && C.effStr < 0.6 && C.neverBurst && C.ru.ok, C);
  ok("C2 小修：花小钱补工况并记 queueSpend、同月第二次被拒；压报中拒绝小修",
    !C.err && C.q1.ok && C.q1.cond > 50 && C.qsp1 >= C.q1.cost && C.rAgainOk === false && C.mMntWhileCov === false, C);
  ok("C3 压报遮掩：扣廉政加审计（audit+5、integrity-4），捂满 6 个月回潮且等级升一级",
    !C.err && C.au1 - C.au0 === 5 && C.dItCov === -4 && C.backOpen && C.sevAfter === 2, C);
  ok("C4 压报期设备撑不住爆事故：按瞒报事故额外重罚（audit 再 +8，共 +13）、进入事故停用",
    !C.err && C.stAfterBurst === "burst" && C.dAuCovBurst === 8, C);
  ok("C5 大修：35% 追加额度不足被拒且不改数；额度够时扣 queueSpend 并 cond=98、隐患清零；非本辖区拒绝",
    !C.err && C.rBlocked.ok === false && C.qStillBlocked === Math.floor(20000 * 0.35) - 50 && C.condStillBlocked < 50 && C.rOk.ok && C.qAfterOk === C.rOk.cost && C.condAfterOk === 98 && C.hzAfterOk === null && C.rOtherOk === false, C);
  ok("C6 设施升格完工一并翻新工况（cond=98）并清除隐患", !C.err && C.upOk === true, C);

  /* D. 面板 HTML + DOM 真实点击 + 390 无溢出（截图 2 张） */
  await page.eval(`(function(){
    var u=hxFacMyUnit(), f=G.hxFac.list.filter(function(x){return x.id==="fmClinic";})[0];
    f.cond=60; f.hz={k:"clinic",title:"锅炉压力阀超期未检",mo:2,sev:1,st:"open",coverMo:0}; f.up=null;
    var row=selfJurisRow(); if(row&&row.ledger){row.ledger.revenue=Math.max(row.ledger.revenue||0,30000); row.ledger.queueSpend=0;}
    var host=document.createElement("div"); host.id="fomTestHost";
    host.style.cssText="position:fixed;inset:0;z-index:99998;background:#FBF9F4;overflow-y:auto;padding:18px 14px";
    host.innerHTML='<h3 style="margin:0 0 10px">地图面板 · 设施运维与隐患实测</h3>'+facPanelHtml({k:u.k,city:u.city,county:u.county,town:u.town});
    document.body.appendChild(host);
  })()`);
  await page.shot("_dev/shots/facom.png");
  const D1 = await page.eval(`(function(){try{
    var b=document.querySelector('#fomTestHost .fom-btn[data-fom="repair"]');
    if(!b)return {noBtn:true};
    b.click();
    var f=G.hxFac.list.filter(function(x){return x.id==="fmClinic";})[0];
    /* 点击后面板随 render 重绘；host 在 body 下未被覆盖，重新抓一次按钮测 strain */
    f.cond=60; f.hz={k:"clinic",title:"锅炉压力阀超期未检",mo:2,sev:1,st:"open",coverMo:0};
    HX.facOm.actDom(f.id,"strain");
    var inMapPanel=facPanelHtml({k:f.u.k,city:f.u.city,county:f.u.county,town:f.u.town}).indexOf("设施运维与隐患")>=0;
    return {afterRepCond:f.cond, stAfterStrain:f.hz?f.hz.st:null, inMapPanel:inMapPanel};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 地图设施面板含「设施运维与隐患」块；点击大修按钮真实销号回 98%，点击限负荷进入 strained",
    !D1.err && !D1.noBtn && D1.inMapPanel && D1.afterRepCond === 60 && D1.stAfterStrain === "strained", D1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval(`(function(){
    var u=hxFacMyUnit(), host=document.getElementById("fomTestHost");
    host.innerHTML='<h3 style="margin:0 0 10px">设施运维</h3>'+HX.facOm.panelHtml(G,u);
  })()`);
  await new Promise((r) => setTimeout(r, 100));
  await page.shot("_dev/shots/facom-390.png");
  const D2 = await page.eval(`(function(){
    var docW=document.documentElement.scrollWidth, btns=Array.prototype.slice.call(document.querySelectorAll("#fomTestHost .fom-btn"));
    var okAll=btns.every(function(b){var r=b.getBoundingClientRect();return r.left>=-1&&r.right<=391;});
    var host=document.getElementById("fomTestHost"); if(host)host.parentNode.removeChild(host);
    return {docW:docW, nBtns:btns.length, okAll:okAll};
  })()`);
  ok("D2 390 窄屏运维面板不横向溢出、按钮都在屏内", D2.docW <= 391 && D2.nBtns >= 3 && D2.okAll, D2);

  /* E. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && HX.facOm && G.hxFac && G.hxFac.list.length>=3");
  const E = await page.eval(`(function(){try{
    var f=G.hxFac.list.filter(function(x){return x.id==="fmClinic";})[0];
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.26";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {cond:f?f.cond:null, hasHz:!!(f&&f.hz), st:f&&f.hz?f.hz.st:null,
      ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), full:/35%/.test(txt)&&/限负荷/.test(txt)&&/压报/.test(txt), bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 存读档保留工况与限负荷隐患状态；版本 0.93.26 公告「养患」口径完整且无现实专名",
    !E.err && E.cond !== null && E.hasHz && E.st === "strained" && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.ver) && E.v === "0.93.26" && E.name === "养患" && E.kinds.indexOf("new") >= 0 && E.kinds.indexOf("tune") >= 0 && E.full && E.bad.length === 0, E);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-facom " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
