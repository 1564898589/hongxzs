export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info || {}).slice(0, 700)); }
  };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.infoGate");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  const trial = `(function(standN, occ){
    var TS=HX.toneShow, T=TS.ensure(G), IG=HX.infoGate;
    if(IG.ensure) IG.ensure(G);
    if(!G.infoGate) G.infoGate={};
    G.infoGate.verified={};
    G.energy=80;
    T.stand[occ]=standN; T.standGot={}; T.cards=[]; T.seq=0;
    var c=TS.makeCard(G, occ, {});
    var r=TS.reactCard(G, c.id, 'dig');
    var k=c.react && c.react.gateName ? null : null;
    var keys=Object.keys(G.infoGate.verified||{}); var vk=keys[0]||null; var vst=vk?G.infoGate.verified[vk].st:0;
    var html=TS.reactHtml(c);
    return {ok:r.ok, gateSt:c.react.gateSt, gateName:c.react.gateName, verifiedSt:vst, vk:vk,
      htmlHas88:/把握 88%/.test(html), htmlHas91:/把握 91%/.test(html), htmlHas93:/把握 93%/.test(html), htmlBonus:/场合声望加成/.test(html),
      st:TS.standOf(G, occ)};
  })`;

  const A = await page.eval(trial + "(0,'meet')");
  ok("A1 声望 0：私下打听仍按把握 88 记入核实表，回执显示 88% 无加成字样",
    A.ok && A.gateSt === 88 && A.verifiedSt === 88 && A.htmlHas88 && !A.htmlHas91 && !A.htmlBonus, A);

  const B = await page.eval(trial + "(3,'meet')");
  ok("B1 声望 3「熟门熟路」：把握仍为 88，未提前享受加成",
    B.ok && B.gateSt === 88 && B.verifiedSt === 88 && B.htmlHas88 && !B.htmlHas91 && !B.htmlBonus && B.st.tier === 1, B);

  const C = await page.eval(trial + "(6,'meet')");
  ok("C1 声望 6「镇得住场」：私下打听把握提到 91 并写入核实表，回执显示 91% 与场合声望加成",
    C.ok && C.gateSt === 91 && C.verifiedSt === 91 && C.htmlHas91 && C.htmlBonus && !C.htmlHas88 && C.st.tier === 2, C);

  const D = await page.eval(trial + "(10,'inspect')");
  ok("D1 声望 10「一言九鼎」：把握再提到 93（不越过 95 上限），按当前场合计",
    D.ok && D.gateSt === 93 && D.verifiedSt === 93 && D.htmlHas93 && D.htmlBonus && D.st.tier === 3 && D.st.occ === "inspect", D);

  // E. 弹层声望条加成提示（tier2 有，tier1 无）
  const E = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand.meet=6; T.standGot={}; TS.openDom('meet');
    var bar=document.querySelector('.ts-stand-bar'), perk=document.querySelector('.ts-stand-perk');
    var out2={bar:!!bar, perk:!!perk, perkTxt:perk?perk.textContent:'', barTxt:bar?bar.textContent:''};
    T.stand.meet=3; TS.refreshDom();
    var perk1=document.querySelector('.ts-stand-perk');
    out2.perk1=!!perk1;
    T.stand.meet=10; TS.refreshDom();
    var perk3=document.querySelector('.ts-stand-perk');
    out2.perkTxt3=perk3?perk3.textContent:'';
    TS.closeDom();
    return out2;
  })()`);
  ok("E1 声望条在镇得住场及以上显示「私下打听把握 91%」，熟门熟路不显示",
    E.bar && E.perk && /私下打听把握 91%/.test(E.perkTxt) && /私下打听把握 91%/.test(E.barTxt) && !E.perk1 && /私下打听把握 93%/.test(E.perkTxt3), E);

  // F. 旧回执缺 gateSt 按 88 兜底
  const F = await page.eval(`(function(){
    var TS=HX.toneShow;
    var html=TS.reactHtml({id:'x',occ:'meet',react:{k:'dig',n:'私下打听',ay:2000,m:1,fxText:'',text:'t',gateName:'民生底子'}});
    return {has88:/把握 88%/.test(html), no91:!/把握 91%/.test(html)};
  })()`);
  ok("F1 旧卡回执缺 gateSt 时按 88% 兜底显示", F.has88 && F.no91, F);

  const G = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.76';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has076:!!p&&p.name==='人熟', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("G1 公告含 0.93.76「人熟」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(G.v) && G.pnV === G.v && G.has076 && G.lead === "。", G);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
