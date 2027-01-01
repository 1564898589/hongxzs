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
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  const runFn = `(function(standN, occ, key){
    var TS=HX.toneShow, AL=HX.arcLight, A=AL.ensure(G), T=TS.ensure(G);
    T.cards=[]; T.seq=0; T.byOcc={meet:0,inspect:0,banquet:0,approve:0}; T.seen={};
    T.stand[occ]=standN; T.standGot={};
    G.energy=80;
    var X=Object.keys(A.people)[0], pX=A.people[X];
    pX.score = key==='follow' ? 39 : (key==='callout' ? 41 : 50);
    pX.moral = 50; pX.stage = key==='follow' ? 'wary' : 'coop';
    pX.acts = {forgive:0, concede:0, ally:0, betray:0};
    var c=TS.makeCard(G, occ, {}); c.whoId=X; c.who='测在场';
    var rr=TS.reactCard(G, c.id, key);
    var html=TS.reactHtml(c);
    return {ok:rr.ok, key:key, standN:standN, occ:occ,
      fx:rr.fx, arc:c.react.arc||null, boost:c.react.arcBoost||0, standGain:c.react.standGain, standNow:c.react.standNow,
      ft:c.react.fxText, htmlHas5:/好感分 \\+5/.test(html), htmlHas6:/好感分 -6/.test(html), htmlHas4:/好感分 \\+4/.test(html), htmlHasM5:/好感分 -5/.test(html),
      pX:{score:pX.score, moral:pX.moral, stage:pX.stage}};
  })`;

  const A1 = await page.eval(runFn + "(0,'meet','follow')");
  const A2 = await page.eval(runFn + "(0,'meet','callout')");
  ok("A1 声望 0：顺着官话接仍 +4/+1、当众点破仍 -5/-2，无镇场加成标记",
    A1.ok && A1.fx.arcScore === 4 && A1.fx.arcMoral === 1 && !A1.boost && A1.ft.indexOf("好感分 +4") >= 0 && A1.htmlHas4
    && A2.ok && A2.fx.arcScore === -5 && A2.fx.arcMoral === -2 && !A2.boost && A2.ft.indexOf("好感分 -5") >= 0 && A2.htmlHasM5, { A1, A2 });

  const B1 = await page.eval(runFn + "(3,'meet','follow')");
  const B2 = await page.eval(runFn + "(3,'meet','callout')");
  ok("B1 声望 3「熟门熟路」：接话好感分仍为 +4 / -5，不提前加成",
    B1.ok && B1.fx.arcScore === 4 && B1.fx.arcMoral === 1 && !B1.boost && B2.ok && B2.fx.arcScore === -5 && B2.fx.arcMoral === -2 && !B2.boost, { B1, B2 });

  const C1 = await page.eval(runFn + "(6,'meet','follow')");
  const C2 = await page.eval(runFn + "(6,'meet','callout')");
  ok("C1 声望 6「镇得住场」：顺着官话接好感分 +5/善意分 +1，回执显示好感分 +5 并落 arcBoost",
    C1.ok && C1.fx.arcScore === 5 && C1.fx.arcMoral === 1 && C1.boost === 1 && C1.ft.indexOf("好感分 +5") >= 0 && C1.htmlHas5 && C1.arc && C1.arc.dScore === 5, C1);
  ok("C2 声望 6「镇得住场」：当众点破好感分 -6/善意分 -2，回执显示好感分 -6 并落 arcBoost",
    C2.ok && C2.fx.arcScore === -6 && C2.fx.arcMoral === -2 && C2.boost === 1 && C2.ft.indexOf("好感分 -6") >= 0 && C2.htmlHas6 && C2.arc && C2.arc.dScore === -6, C2);

  const D1 = await page.eval(runFn + "(10,'approve','follow')");
  const D2 = await page.eval(runFn + "(10,'approve','callout')");
  const D3 = await page.eval(runFn + "(10,'approve','dig')");
  ok("D1 声望 10「一言九鼎」：按当前场合再抬到 +6 / -7（arcBoost 记 2）；私下打听不碰弧光关系账",
    D1.ok && D1.fx.arcScore === 6 && D1.boost === 2 && D2.ok && D2.fx.arcScore === -7 && D2.boost === 2
    && D3.ok && !D3.arc && !D3.boost && D3.standGain === 1, { D1, D2, D3 });

  const E = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    T.stand.meet=6; T.standGot={}; TS.openDom('meet');
    var perk=document.querySelector('.ts-stand-perk'), bar=document.querySelector('.ts-stand-bar');
    var out={bar:!!bar, perk:!!perk, txt:perk?perk.textContent:'', barTxt:bar?bar.textContent:''};
    T.stand.meet=3; TS.refreshDom();
    out.perk1=!!document.querySelector('.ts-stand-perk');
    TS.closeDom();
    return out;
  })()`);
  ok("E1 镇得住场声望条加成提示合并显示「私下打听把握 91% · 接话好感分 +1」，熟门熟路不显示",
    E.bar && E.perk && /私下打听把握 91%/.test(E.txt) && /接话好感分 \+1/.test(E.txt) && /接话好感分 \+1/.test(E.barTxt) && !E.perk1, E);

  const F = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.77';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has077:!!p&&p.name==='分量', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("F1 公告含 0.93.77「分量」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.v) && F.pnV === F.v && F.has077 && F.lead === "。", F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
