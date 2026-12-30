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
    T.stand={meet:0,inspect:0,banquet:0,approve:0}; T.stand[occ]=standN; T.standGot={}; T.cards=[]; T.seq=0;
    var c=TS.makeCard(G, occ, {});
    var r=TS.reactCard(G, c.id, 'dig');
    var keys=Object.keys(G.infoGate.verified||{}); var vk=keys[0]||null; var vst=vk?G.infoGate.verified[vk].st:0;
    var html=TS.reactHtml(c);
    return {ok:r.ok, gateSt:c.react.gateSt, verifiedSt:vst, htmlHas88:/把握 88%/.test(html), htmlHas91:/把握 91%/.test(html),
      htmlHas93:/把握 93%/.test(html), htmlBonus:/场合声望加成/.test(html), st:TS.standOf(G, occ)};
  })`;

  const D0 = await page.eval(trial + "(0,'meet')");
  const D1 = await page.eval(trial + "(3,'meet')");
  const D2 = await page.eval(trial + "(6,'meet')");
  const D3 = await page.eval(trial + "(10,'approve')");
  ok("A1 四档把握阶梯：0/3→88、6→91、10→93，核实表写入值与回执一致",
    D0.ok && D0.gateSt === 88 && D0.verifiedSt === 88 && D0.htmlHas88 && !D0.htmlBonus
    && D1.ok && D1.gateSt === 88 && D1.verifiedSt === 88 && D1.htmlHas88 && !D1.htmlBonus
    && D2.ok && D2.gateSt === 91 && D2.verifiedSt === 91 && D2.htmlHas91 && D2.htmlBonus
    && D3.ok && D3.gateSt === 93 && D3.verifiedSt === 93 && D3.htmlHas93 && D3.htmlBonus && !D3.htmlHas91, { D0, D1, D2, D3 });

  const E = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G), out={};
    T.stand={meet:10, inspect:6, banquet:3, approve:0}; T.standGot={};
    TS.openDom('meet');
    var p1=document.querySelector('.ts-stand-perk'), bar1=document.querySelector('.ts-stand-bar');
    out.p1=p1?p1.textContent:''; out.b1=bar1?bar1.textContent:''; out.tier=bar1?bar1.getAttribute('data-tier'):'';
    TS.actDom('tab','inspect');
    var p2=document.querySelector('.ts-stand-perk');
    out.p2=p2?p2.textContent:'';
    TS.actDom('tab','banquet');
    var p3=document.querySelector('.ts-stand-perk');
    out.p3=!!p3;
    TS.closeDom();
    return out;
  })()`);
  ok("B1 声望条按档位显示加成：一言九鼎「93% · 关系分+1」、镇得住场「91% · 关系分+1」、熟门熟路无提示，且标已达最高称谓",
    /私下打听把握 93%/.test(E.p1) && /接话关系分 \+2/.test(E.p1) && /已达最高称谓/.test(E.b1) && E.tier === "3"
    && /私下打听把握 91%/.test(E.p2) && /接话关系分 \+1/.test(E.p2) && !/93%/.test(E.p2) && !E.p3, E);

  const F = await page.eval(`(function(){
    var TS=HX.toneShow;
    var html=TS.reactHtml({id:'x',occ:'meet',react:{k:'dig',n:'私下打听',ay:2000,m:1,fxText:'',text:'t',gateName:'民生底子'}});
    var html93=TS.reactHtml({id:'y',occ:'meet',react:{k:'dig',n:'私下打听',ay:2000,m:1,fxText:'',text:'t',gateName:'民生底子',gateSt:93}});
    return {old88:/把握 88%/.test(html) && !/场合声望加成/.test(html), new93:/把握 93%/.test(html93) && /场合声望加成/.test(html93)};
  })()`);
  ok("C1 旧卡缺 gateSt 按 88 兜底，带 gateSt=93 的卡回执显示 93% 与加成", F.old88 && F.new93, F);

  const D = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.82'})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has:!!p&&p.name==='九鼎', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("D1 公告含 0.93.82「九鼎」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pnV === D.v && D.has && D.lead === "。", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
