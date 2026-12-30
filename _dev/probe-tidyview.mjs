export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 500)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto("http://127.0.0.1:8780/index.html");
  await page.eval("localStorage.clear()");
  await page.goto("http://127.0.0.1:8780/index.html");
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515102,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && typeof render==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();document.querySelectorAll('.overlay,.hs-modal').forEach(function(e){e.remove();});document.body.classList.remove('modal-lock');render();return true;})()");

  // A1 version & patchnotes (version-independent)
  const A = await page.eval(`(function(){
    var pn=(PATCHNOTES||[]).filter(function(x){return x&&x.v==='0.93.102';})[0];
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 0.93.102「净览」版本与公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.102" && A.name === "净览" && A.lead.slice(-1) === "。", A);

  // B1 map mobile: bar below svg, single-row horizontally scrollable layers, active chip scrolled into view
  const B = await page.eval(`(function(){
    G.screen='map';render();
    document.querySelectorAll('.screen').forEach(function(s){s.scrollTop=0;});
    window.scrollTo(0,0);
    var bar=document.querySelector('.map-wrap > .mp-bar'), svg=document.getElementById('mp-map-svg');
    if(!bar||!svg) return {missing:true};
    var br=bar.getBoundingClientRect(), mr=svg.getBoundingClientRect();
    var lays=bar.querySelector('.mp-lays'), cs=getComputedStyle(lays), bs=getComputedStyle(bar);
    var lastBtn=lays.querySelectorAll('button')[lays.querySelectorAll('button').length-1];
    var lastK=lastBtn?lastBtn.getAttribute('data-layer'):'';
    if(lastK) mpSetLayer(lastK);
    var on=lays.querySelector('.mp-lay.on');
    var lr=on?on.getBoundingClientRect():null, sr=lays.getBoundingClientRect();
    return {pos:bs.position, gap:br.top-mr.bottom, wrap:cs.flexWrap, sw:lays.scrollWidth, cw:lays.clientWidth,
      docOv:document.documentElement.scrollWidth-window.innerWidth, lastK:lastK,
      chipInView:!!(lr && lr.left>=sr.left-2 && lr.right<=sr.right+2)};
  })()`);
  ok("B1 手机地图工具条移至图下不遮图、图层单行横滑且末个图层自动入视野", !B.missing && B.pos === "static" && B.gap >= -1 && B.wrap === "nowrap" && B.sw > B.cw && B.docOv <= 0 && B.chipInView, B);

  // C1 dossier uniform tag single line, no orphan wrap, fits inside pill
  const C = await page.eval(`(function(){
    G.screen='dossier';render();
    var t=document.querySelector('.dosx-por .por-tag');
    if(!t) return {missing:true};
    var r=t.getBoundingClientRect(), cs=getComputedStyle(t);
    return {text:t.textContent, ws:cs.whiteSpace, h:Math.round(r.height*10)/10, w:Math.round(r.width), sw:t.scrollWidth, cw:t.clientWidth};
  })()`);
  ok("C1 卷宗制服标签整枚一行不拆尾字且不溢出", !C.missing && C.ws === "nowrap" && C.h < 26 && C.sw <= C.cw + 2 && /制服$/.test(C.text), C);

  // D1 worldArc meta dedupe + concise placeholder
  const D = await page.eval(`(function(){
    G.screen='worldarc';render();
    var metas=Array.from(document.querySelectorAll('.wa-card .wa-meta')).map(function(e){return e.textContent;});
    var badDup=metas.filter(function(t){var p=t.split(' · ');return new Set(p).size!==p.length;});
    var inp=document.getElementById('wa-q');
    var samples=metas.slice(0,3);
    return {n:metas.length, badDup:badDup.slice(0,3), ph:inp?inp.placeholder:'', samples:samples};
  })()`);
  ok("D1 世界档案职务行无首尾重复段、搜索占位精简不以斜杠结尾", D.n > 10 && D.badDup.length === 0 && D.ph.length > 4 && D.ph.length <= 20 && !/\/\s*$/.test(D.ph), D);

  // E1 admin tally breakdown never splits across lines
  const E = await page.eval(`(function(){
    G.screen='admin';render();
    var tiles=Array.from(document.querySelectorAll('.adm-tile'));
    var t=tiles.filter(function(x){return x.textContent.indexOf('累计办结')>=0;})[0];
    if(!t) return {missing:true};
    var sp=t.querySelector('span span');
    var rects=sp?sp.getClientRects().length:0;
    return {text:t.textContent, hasSp:!!sp, rects:rects, ws:sp?getComputedStyle(sp).whiteSpace:''};
  })()`);
  ok("E1 政务运行累计办结括号内明细单行不拆", !E.missing && E.hasSp && E.rects === 1 && E.ws === "nowrap", E);

  // Cleanup viewport + restore home
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
