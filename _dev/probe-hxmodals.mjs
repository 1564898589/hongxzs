export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 500)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(250);

  const measure = `(function(sel){
    function R(e){if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)};}
    var body=document.querySelector(sel);
    if(!body)return {err:'no body'};
    var head=body.querySelector('.hxm-head'), title=body.querySelector('.hxm-title'), sub=body.querySelector('.hxm-sub'), close=body.querySelector('.hxm-close');
    var br=R(body), tr=R(title), sr=R(sub), cr=R(close);
    var tabs=body.querySelector('.mv-tabs')||body.querySelector('.al-tabs');
    var tbs=tabs?Array.from(tabs.children):[];
    var rs=tbs.map(R);
    var rows={}; rs.forEach(function(x){rows[x.t]=1;});
    return {headDisp:head?getComputedStyle(head).display:'', tabsDisp:tabs?getComputedStyle(tabs).display:'',
      title:tr, sub:sr, close:cr, body:br, n:tbs.length, rs:rs, rowN:Object.keys(rows).length,
      sameRow:!!(tr&&cr&&Math.abs(cr.t-tr.t)<=8), noOverlap:!!(tr&&cr&&tr.r<=cr.l+1),
      closeIn:!!(br&&cr&&cr.r<=br.r-10&&cr.l>=br.l+10), subBelow:!!(sr&&tr&&sr.t>=tr.b-1),
      padL:parseInt(getComputedStyle(body).paddingLeft,10), sw:document.documentElement.scrollWidth, iw:window.innerWidth};
  })`;

  // D 版本
  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1), has73:(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.73';})[0]; return !!p&&p.name==='齐头';})()})");
  ok("D1 版本号与更新公告头部正确", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pv === D.v && D.lead === "。" && /^2026-12-25\.\d+$/.test(D.b) && D.has73, D);

  // B 桌面端各说保持原单行标签
  await page.eval("(function(){HX.multiVoice.openDom(); return true;})()");
  await sleep(200);
  const B = await page.eval(measure + "('#hxMultiVoiceBody')");
  ok("B1 桌面各说弹层：标题与关闭同排、四标签单行 flex 排列", B.headDisp === "grid" && B.tabsDisp === "flex" && B.sameRow && B.noOverlap && B.closeIn && B.n === 4 && B.rowN === 1, B);
  await page.eval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");

  // A 手机 390 三个弹层
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);

  await page.eval("(function(){HX.multiVoice.openDom(); return true;})()");
  await sleep(200);
  const AM = await page.eval(measure + "('#hxMultiVoiceBody')");
  ok("A1 手机各说弹层：头部同排、四标签两列两行、内边距收窄、无横向溢出",
    AM.headDisp === "grid" && AM.tabsDisp === "grid" && AM.sameRow && AM.noOverlap && AM.closeIn && AM.subBelow && AM.n === 4 && AM.rowN === 2 && AM.rs[0].r <= AM.rs[1].l + 1 && Math.abs(AM.rs[2].l - AM.rs[0].l) <= 1 && AM.padL <= 14 && AM.sw <= AM.iw, AM);
  const AMesc = await page.eval("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return !document.getElementById('hxMultiVoiceOv');})()");
  ok("A2 手机各说弹层 Esc 可收起", AMesc, { esc: AMesc });

  await page.eval("(function(){HX.arcLight.openDom('all'); return true;})()");
  await sleep(200);
  const AA = await page.eval(measure + "('#hxArcLightBody')");
  const aRows = AA.rs ? AA.rs.map(x => x.t) : [];
  const threeRows = AA.n === 6 && AA.rowN === 2 && Math.abs(aRows[0] - aRows[1]) <= 1 && Math.abs(aRows[1] - aRows[2]) <= 1 && Math.abs(aRows[3] - aRows[4]) <= 1 && Math.abs(aRows[4] - aRows[5]) <= 1 && aRows[3] > aRows[0] + 10 && AA.rs[0].r <= AA.rs[1].l + 1 && AA.rs[1].r <= AA.rs[2].l + 1;
  ok("A3 手机弧光弹层：头部同排、六枚阶段标签三列两行等宽、内边距收窄、无溢出",
    AA.headDisp === "grid" && AA.tabsDisp === "grid" && AA.sameRow && AA.noOverlap && AA.closeIn && AA.subBelow && threeRows && AA.padL <= 14 && AA.sw <= AA.iw, AA);
  const AAesc = await page.eval("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return !document.getElementById('hxArcLightOv');})()");
  ok("A4 手机弧光弹层 Esc 可收起", AAesc, { esc: AAesc });

  await page.eval("(function(){HX.infoGate.openDom('debt'); return true;})()");
  await sleep(200);
  const AI = await page.eval(measure + "('.ig-in')");
  ok("A5 手机信息门控弹层：头部同排、关闭在弹层内、内边距收窄、无横向溢出",
    AI.headDisp === "grid" && AI.sameRow && AI.noOverlap && AI.closeIn && AI.subBelow && AI.padL <= 14 && AI.sw <= AI.iw, AI);
  const AIesc = await page.eval("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return !document.getElementById('hxInfoGateOv');})()");
  ok("A6 手机信息门控弹层 Esc 可收起", AIesc, { esc: AIesc });

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
