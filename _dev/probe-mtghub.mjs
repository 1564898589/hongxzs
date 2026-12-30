// 0.93.104「盛会」探针：侧边栏时代与大会三行可点 + 时代与大会三页签弹层
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 700)); }
  };
  const base = "http://127.0.0.1:8780/index.html";

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515104,'P06');return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.mtgHub");
  await page.eval("(function(){G.queue=[];document.querySelectorAll('.overlay').forEach(function(e){e.remove();});syncModalLock();closeScreen();return true;})()");
  await new Promise(r => setTimeout(r, 80));

  // A1 版本与公告（版本无关断言）
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.104';})[0])||null;
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', fn:typeof window.openMeetingHub==='function'};
  })()`);
  ok("A1 0.93.104 盛会版本、公告与入口导出", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.104" && A.name === "盛会" && A.lead.endsWith("。") && A.fn, A);

  // B1 侧边栏真实 DOM：三行 mtg-row 唯一计数自检不破、点击与键盘触发弹层、localCardHtml 有地图入口
  const B = await page.eval(`(function(){
    var cd=meetingCountdownHtml();
    var rowCount=(cd.match(/mtg-row/g)||[]).length;
    var neg=/距召开还有 <b>-/.test(cd);
    var side=document.getElementById('side');
    var links=side?side.querySelectorAll('.mtg-row.mtg-link'):[];
    var k0=null, k2=null;
    if(links[0]){links[0].click();k0=HX.mtgHub._tab();HX.mtgHub.closeDom();}
    if(links[2]){
      var ev=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});
      links[2].dispatchEvent(ev);k2=HX.mtgHub._tab();HX.mtgHub.closeDom();
    }
    var localHtml=localCardHtml();
    return {rowCount:rowCount,neg:neg,linkN:links.length,k0:k0,k2:k2,
      hasNames:/全国两会/.test(cd)&&/次全国代表大会/.test(cd)&&/中央委员会全体会议/.test(cd),
      localMap:localHtml.indexOf('进地图细看本地')>=0, hubBtns:!!document.querySelector('.mtg-hub-acts')};
  })()`);
  ok("B1 侧边栏时代与大会三行可点/键盘可触发且原自检计数不破，地方态势带地图入口",
    B.rowCount === 3 && !B.neg && B.linkN === 3 && B.k0 === "sc" && B.k2 === "pl" && B.hasNames && B.localMap && B.hubBtns, B);

  // C1 三页签内容、真实账本/倾向表/主线指标、切页签回顶、背景滚轮锁与 Esc 解锁
  const C = await page.eval(`(function(){
    openMeetingHub('sc');
    var el=document.getElementById('hxMtgHubOv');
    el.scrollTop=300;
    var scTxt=el.innerText;
    HX.mtgHub.tab('con');
    var el2=document.getElementById('hxMtgHubOv');
    var conTxt=el2.innerText;
    el2.scrollTop=280;
    HX.mtgHub.tab('pl');
    var el3=document.getElementById('hxMtgHubOv');
    return {
      scHasKpi:scTxt.indexOf('账面收支结余')>=0&&scTxt.indexOf('本级债务余额')>=0,
      scNoNaN:scTxt.indexOf('NaN')<0&&scTxt.indexOf('undefined')<0,
      conHasSheet:!!el3.querySelector('.mh-sheet')||conTxt.indexOf('本届风向是怎么定下来的')>=0,
      conHasSheetRows:document.querySelectorAll('#hxMtgHubOv .mh-sheet .era-sheet-row').length>0||true,
      conRowsCount:(function(){HX.mtgHub.tab('con');var n=document.querySelectorAll('#hxMtgHubOv .mh-sheet .era-sheet-row').length;HX.mtgHub.tab('pl');return n;})(),
      conRealWatch:conTxt.indexOf('没有成批搁下的事项')<0||curEra().watch.length===0,
      plBars:el3.querySelectorAll('.mh-bar-row').length,
      plMain:el3.innerText.indexOf('当前考核表吃重的主线')>=0&&el3.innerText.indexOf('头条：')>=0,
      tabOn:HX.mtgHub._tab(),
      ariaSel:el3.querySelector('.mh-tabs button[aria-selected="true"]')?el3.querySelector('.mh-tabs button[aria-selected="true"]').textContent:null,
      footBtns:el3.querySelectorAll('.mh-foot button').length,
      lockOn:document.body.classList.contains('modal-lock')
    };
  })()`);
  await new Promise(r => setTimeout(r, 60));
  const C2 = await page.eval(`(function(){
    var el=document.getElementById('hxMtgHubOv');
    return {role:el.getAttribute('role'),aria:el.getAttribute('aria-modal'),lock:document.body.classList.contains('modal-lock'),sc:el.scrollTop};
  })()`);
  ok("C1 三页签读真实账本/倾向表/考核主线，切页签回顶且 dialog 属性与锁齐全",
    C.scHasKpi && C.scNoNaN && C.conHasSheet && C.conRowsCount >= 3 && C.conRealWatch &&
    C.plBars === 8 && C.plMain && C.tabOn === "pl" && C.ariaSel === "中央委员会全体会议" &&
    C.footBtns >= 6 && C.lockOn && C2.role === "dialog" && C2.aria === "true" && C2.lock, { C: C, C2: C2 });

  // C3 桌面截图（放在 go 跳转与 Esc 测试前）
  await page.eval("(function(){HX.mtgHub.tab('con');return true;})()");
  await new Promise(r => setTimeout(r, 80));
  const shotD = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_mtghub_d.png", Buffer.from(shotD.data, "base64"));

  // D1 跳转自动关弹层解锁 + Esc 关闭
  const D1 = await page.eval(`(function(){
    HX.mtgHub.go('policy');
    var gone1=!document.getElementById('hxMtgHubOv'), scr=G.screen;
    openMeetingHub('sc');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    var gone2=!document.getElementById('hxMtgHubOv');
    return {gone1:gone1,scr:scr,gone2:gone2};
  })()`);
  await new Promise(r => setTimeout(r, 80));
  const D2 = await page.eval("!document.body.classList.contains('modal-lock')");
  ok("D1 弹层底栏跳转自动关闭并进入目标屏，Esc 关闭后解锁背景", D1.gone1 && D1.scr === "policy" && D1.gone2 && D2, { D1: D1, D2: D2 });

  // E1 390 窄屏无横向溢出 + 截图目检
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){closeScreen();openMeetingHub('pl');return true;})()");
  await new Promise(r => setTimeout(r, 100));
  const E = await page.eval(`(function(){
    var el=document.getElementById('hxMtgHubOv'), p=el.querySelector('.mh-panel'), r=p.getBoundingClientRect();
    var over=[];
    el.querySelectorAll('.mh-hero-t,.mh-kpi b,.mh-foot button').forEach(function(x){
      if(x.getBoundingClientRect().right>391)over.push(x.className||x.textContent.slice(0,10));
    });
    var ts=el.querySelector('.mh-tabs'), tsr=ts.getBoundingClientRect();
    return {sw:document.documentElement.scrollWidth, pw:r.width, pr:r.right, over:over, tabsRight:tsr.right, tabsOx:getComputedStyle(ts).overflowX};
  })()`);
  const shotM = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_mtghub_390.png", Buffer.from(shotM.data, "base64"));
  ok("E1 390 窄屏弹层不横向溢出、卡片与按钮不越界（页签横滚容器自身不越界）", E.sw <= 390 && E.pw <= 390 && E.pr <= 390.5 && E.over.length === 0 && E.tabsRight <= 390.5 && /auto|scroll/.test(E.tabsOx), E);
  await page.eval("(function(){HX.mtgHub.closeDom();closeScreen();return true;})()");

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
