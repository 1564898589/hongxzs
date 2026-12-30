export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info === undefined ? {} : info).slice(0, 700)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.histsim");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); document.querySelectorAll('.overlay').forEach(function(e){e.remove();}); HX.histsim.ensure(G); HX.histsim.apply(G); openScreen('history'); render(); syncModalLock(); return true;})()");
  await sleep(200);

  // A1 版本与公告（版本无关断言）
  const A = await page.eval(`(function(){
    var pn=(typeof PATCHNOTES!=='undefined'&&PATCHNOTES.filter(function(x){return x&&x.v==='0.93.95';})[0])||null;
    return {v:GAME_VERSION, build:GAME_BUILD, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||'', hasStyle:!!document.getElementById('hx-modals-09395'), hasWrap:!!document.querySelector('.hs-wrap'), hasBody:!!document.querySelector('.hs-wrap > .hs-body')};
  })()`);
  ok("A1 版本/公告/样式挂载", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.95" && A.name === "锁底" && A.lead.endsWith("。") && A.hasStyle && A.hasWrap && A.hasBody, A);

  // B1 .screen 背景真实滚动锁（合成事件 + CDP 真实滚轮）
  const bPre = await page.eval(`(function(){
    var sc=document.querySelector('.screen'); if(!sc) return {err:'no screen'};
    sc.scrollTop=0;
    var h2=document.querySelector('.hs-top h2');
    var evBg=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:300});
    h2.dispatchEvent(evBg);
    return {beforeLockPrevented:evBg.defaultPrevented, scH:sc.scrollHeight, scClientH:sc.clientHeight, canScroll:sc.scrollHeight>sc.clientHeight+100};
  })()`);
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 30, y: 500, deltaX: 0, deltaY: 600 });
  await sleep(120);
  const bScroll1 = await page.eval("document.querySelector('.screen').scrollTop");

  // 打开详情弹层（局部路径），锁背景
  await page.eval("(function(){HX.histsim.trace('gdp',1960); return true;})()");
  await sleep(150);
  const bLocked = await page.eval(`(function(){
    var sc=document.querySelector('.screen'), top=document.querySelector('.hs-modal');
    if(!sc||!top) return {err:'missing'};
    var y0=sc.scrollTop;
    var evOut=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:400});
    document.querySelector('.hs-top h2').dispatchEvent(evOut);
    var evIn=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:400});
    top.querySelector('.hs-modal-in').dispatchEvent(evIn);
    return {bodyLock:document.body.classList.contains('modal-lock'), role:top.getAttribute('role'), ariaModal:top.getAttribute('aria-modal'), outPrevented:evOut.defaultPrevented, inPrevented:evIn.defaultPrevented, y0:y0, modalTop:top.getBoundingClientRect().top};
  })()`);
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 20, y: 840, deltaX: 0, deltaY: 600 });
  await sleep(120);
  const bScrollDuring = await page.eval("document.querySelector('.screen').scrollTop");

  await page.eval("(function(){HX.histsim.closeModal(); return true;})()");
  await sleep(80);
  const bAfterY0 = await page.eval("document.querySelector('.screen').scrollTop");
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 30, y: 500, deltaX: 0, deltaY: 600 });
  await sleep(120);
  const bAfter = await page.eval("({y:document.querySelector('.screen').scrollTop, lock:document.body.classList.contains('modal-lock')})");
  ok("B1 弹层外背景滚轮真锁住、弹层内不拦、关闭后恢复滚动", !bPre.err && bPre.canScroll && bScroll1 > 0 && bLocked.bodyLock && bLocked.role === "dialog" && bLocked.ariaModal === "true" && bLocked.outPrevented && !bLocked.inPrevented && bScrollDuring === bLocked.y0 && !bAfter.lock && bAfter.y > bAfterY0, { bPre, bScroll1, bLocked, bScrollDuring, bAfterY0, bAfter });

  // C1 手机端：标签横滑单行 + 切标签/年份/筛选零 root.render + 标签节点不重建 + 自动横滑到位
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.eval("(function(){render(); HX.histsim.setTab('overview'); return true;})()");
  await sleep(150);
  const C = await page.eval(`(function(){
    var tabsBox=document.querySelector('.hs-tabs'), tabs=document.querySelectorAll('.hs-tab');
    var firstTab=tabs[0];
    var cs=getComputedStyle(tabsBox);
    var spy=0, orig=window.render;
    window.render=function(){spy++; return orig.apply(this,arguments);};
    HX.histsim.setTab('year'); HX.histsim.setTab('chronicle'); HX.histsim.setTab('finance'); HX.histsim.setTab('regions'); HX.histsim.setTab('people');
    HX.histsim.setYear(1960);
    HX.histsim.setProv(typeof WORLD!=='undefined'?WORLD.province:'松川省');
    HX.histsim.setTab('search'); HX.histsim.setQuery('1960');
    window.render=orig;
    var tabs2=document.querySelectorAll('.hs-tab');
    var onTab=document.querySelector('.hs-tab.on');
    var activeKey=onTab?onTab.getAttribute('data-tabkey'):'';
    var L=onTab?onTab.offsetLeft:0, W=onTab?onTab.offsetWidth:0;
    var visible = onTab ? (L < tabsBox.scrollLeft + tabsBox.clientWidth - 4 && L + W > tabsBox.scrollLeft + 4) : false;
    return {flexWrap:cs.flexWrap, tabsCount:tabs2.length, boxH:Math.round(tabsBox.getBoundingClientRect().height), spy:spy, sameFirst:firstTab===tabs2[0], activeKey:activeKey, visible:visible, tabsScrollW:tabsBox.scrollWidth, tabsClientW:tabsBox.clientWidth, sl:tabsBox.scrollLeft};
  })()`);
  ok("C1 手机标签单行横滑、切标签/筛选零 render、标签节点不重建且横滑到位", C.flexWrap === "nowrap" && C.tabsCount === 11 && C.boxH < 64 && C.spy === 0 && C.sameFirst && C.activeKey === "search" && C.visible && C.tabsScrollW > C.tabsClientW, C);

  // D1 详情弹层开关零整屏 render、背景长表节点引用不变、焦点圈定、Esc 关闭后焦点精确归还
  const D = await page.eval(`(function(){
    HX.histsim.setTab('people');
    var btn=null, btns=document.querySelectorAll('.hs-body [onclick*="openPerson"]');
    for(var i=0;i<btns.length;i++){btn=btns[i];break;}
    if(!btn) return {err:'no person btn', n:btns.length};
    btn.focus({preventScroll:true});
    var bodyBox=document.querySelector('.hs-body');
    var keepNode=bodyBox.querySelector('.hs-box')||bodyBox.firstElementChild;
    var spy=0, orig=window.render;
    window.render=function(){spy++; return orig.apply(this,arguments);};
    btn.click();
    var m=document.querySelector('.hs-modal');
    var focusInOpen = m && m.contains(document.activeElement);
    var osy = m ? getComputedStyle(m).overscrollBehaviorY : '';
    document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    window.render=orig;
    var mAfter=document.querySelector('.hs-modal');
    return {spy:spy, sameBody:bodyBox===document.querySelector('.hs-body'), sameKeep:keepNode && keepNode.isConnected && keepNode===document.querySelector('.hs-body .hs-box'), opened:!!m, role:m&&m.getAttribute('role'), ariaModal:m&&m.getAttribute('aria-modal'), focusInOpen:focusInOpen, osy:osy, closed:!mAfter, bodyLockAfter:document.body.classList.contains('modal-lock'), focusBack:document.activeElement===btn, screenStill:G.screen};
  })()`);
  ok("D1 详情弹层开关局部刷新、Esc 关闭并精确归还焦点到原按钮", !D.err && D.spy === 0 && D.sameBody && D.sameKeep && D.opened && D.role === "dialog" && D.ariaModal === "true" && D.focusInOpen && D.osy === "contain" && D.closed && !D.bodyLockAfter && D.focusBack && D.screenStill === "history", D);

  // E1 搜索输入框局部刷新后保留焦点与光标位置
  const E = await page.eval(`(function(){
    HX.histsim.setTab('search');
    var inp=document.getElementById('hsSearchInput');
    if(!inp) return {err:'no input'};
    inp.focus({preventScroll:true}); inp.value='发展派';
    try{inp.setSelectionRange(1,1);}catch(e){}
    HX.histsim.setQuery('发展派');
    var inp2=document.getElementById('hsSearchInput');
    return {sameInp:inp===inp2, active:document.activeElement===inp2, sel:inp2?inp2.selectionStart:-1, val:inp2?inp2.value:''};
  })()`);
  ok("E1 检索后输入框焦点与光标保持", !E.err && E.active && E.sel === 1 && E.val === "发展派", E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
