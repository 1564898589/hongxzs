export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 600)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  // A. 进度条百分比四档
  const A = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G), out={};
    function probe(n){
      T.stand.meet=n; T.standGot={}; TS.openDom('meet');
      var el=document.querySelector('.ts-stand-prog'), i=el?el.querySelector('i'):null;
      return {n:n, pct:el?el.getAttribute('data-pct'):null, w:i?i.style.width:'', txt:el?el.parentNode.textContent:''};
    }
    out.a=probe(1); out.b=probe(4); out.c=probe(8); out.d=probe(10);
    TS.closeDom();
    return out;
  })()`);
  ok("A1 声望进度条按当前档位到下一档计算：1/3→33%、4/6→33%、8/10→50%、最高档→100%",
    A.a.pct === "33" && A.a.w === "33%" && A.b.pct === "33" && A.c.pct === "50" && A.c.w === "50%" && A.d.pct === "100" && A.d.w === "100%", A);

  // B. 领取压场回响弹 toast 回执
  const B = await page.eval(`(async function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand.meet=3; T.standGot={}; G.stats.popularity=50; G.stats.trust=50;
    TS.openDom('meet');
    var r=TS.actDom('stand','meet');
    await new Promise(function(x){setTimeout(x,60);});
    var t=document.getElementById('toast'), btn=document.querySelector('.ts-stand-btn');
    var out={ok:r.ok, show:!!(t&&t.classList.contains('show')), txt:t?t.textContent:'',
      dis:btn?btn.disabled:null, btnTxt:btn?btn.textContent:'', claimed:document.querySelector('.ts-stand-bar').getAttribute('data-claimed')};
    TS.closeDom();
    return out;
  })()`);
  ok("B1 领取压场回响后弹提示回执（含称谓与到手数值），弹层同步刷新为已领禁用",
    B.ok && B.show && /压场回响/.test(B.txt) && /熟门熟路/.test(B.txt) && /口碑 \+0\.4/.test(B.txt) && /高层信任 \+0\.1/.test(B.txt) && B.dis === true && B.claimed === "1", B);

  // C. 小卡场合声望标签（函数输出 + 实际 DOM）
  const C = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand.meet=6; T.standGot={}; T.cards=[]; T.seq=0;
    var c=TS.makeCard(G,'meet',{});
    var html=TS.miniCardHtml(c);
    var box=document.createElement('div'); box.id='probeMiniBox'; box.innerHTML=html; document.body.appendChild(box);
    var sp=box.querySelector('.ts-mini-stand'), btn=box.querySelector('.icon-btn');
    var out={hasSpan:!!sp, txt:sp?sp.textContent:'', hasBtn:!!btn, btnTxt:btn?btn.textContent:'',
      r:sp?sp.getBoundingClientRect().width:0, sw:document.documentElement.scrollWidth, iw:window.innerWidth};
    box.parentNode.removeChild(box);
    return out;
  })()`);
  ok("C1 会议结果/记事小演出卡右上角显示「场合声望 6 · 镇得住场」且保留看更多场面按钮",
    C.hasSpan && /场合声望 6/.test(C.txt) && /镇得住场/.test(C.txt) && C.hasBtn && /看更多场面/.test(C.btnTxt) && C.r > 20 && C.sw <= C.iw, C);

  // D. 手机 390 弹层声望条与进度条不溢出
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const D = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand.meet=6; T.standGot={}; TS.openDom('meet');
    var bar=document.querySelector('.ts-stand-bar'), prog=document.querySelector('.ts-stand-prog');
    var br=bar.getBoundingClientRect(), pr=prog.getBoundingClientRect();
    var out={sw:document.documentElement.scrollWidth, iw:window.innerWidth, barW:Math.round(br.width), progW:Math.round(pr.width),
      progBelow:pr.top>=br.top+20, btn:!!document.querySelector('.ts-stand-btn')};
    TS.closeDom();
    return out;
  })()`);
  ok("D1 手机 390 弹层声望条含进度条不横向溢出、进度条独占一行",
    D.sw <= D.iw && D.progW > 200 && D.progW <= D.barW + 1 && D.progBelow && D.btn, D);

  const E = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.78';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has078:!!p&&p.name==='回响', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("E1 公告含 0.93.78「回响」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.v) && E.pnV === E.v && E.has078 && E.lead === "。", E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
