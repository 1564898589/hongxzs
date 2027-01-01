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
    T.stand={meet:0,inspect:0,banquet:0,approve:0}; T.stand[occ]=standN; T.standGot={};
    G.energy=80;
    var X=Object.keys(A.people)[0], pX=A.people[X];
    pX.score = key==='follow' ? 39 : 41; pX.moral = 50; pX.stage = key==='follow' ? 'wary' : 'coop';
    pX.acts = {forgive:0, concede:0, ally:0, betray:0};
    var c=TS.makeCard(G, occ, {}); c.whoId=X; c.who='测在场';
    var rr=TS.reactCard(G, c.id, key);
    var html=TS.reactHtml(c);
    return {ok:rr.ok, fx:rr.fx, boost:c.react.arcBoost||0, ft:c.react.fxText,
      htmlHas6:/好感分 \\+6/.test(html), htmlHas7:/好感分 -7/.test(html), htmlHas5:/好感分 \\+5/.test(html), htmlHasM6:/好感分 -6/.test(html)};
  })`;

  const T3f = await page.eval(runFn + "(10,'approve','follow')");
  const T3c = await page.eval(runFn + "(10,'approve','callout')");
  ok("A1 一言九鼎（10）：顺着官话接好感分 +6/善意分 +1，当众点破 -7/善意分 -2，arcBoost 记 2，回执显示 +6/-7",
    T3f.ok && T3f.fx.arcScore === 6 && T3f.fx.arcMoral === 1 && T3f.boost === 2 && T3f.ft.indexOf("好感分 +6") >= 0 && T3f.htmlHas6
    && T3c.ok && T3c.fx.arcScore === -7 && T3c.fx.arcMoral === -2 && T3c.boost === 2 && T3c.ft.indexOf("好感分 -7") >= 0 && T3c.htmlHas7, { T3f, T3c });

  const T2f = await page.eval(runFn + "(6,'approve','follow')");
  const T2c = await page.eval(runFn + "(6,'approve','callout')");
  const T1f = await page.eval(runFn + "(3,'approve','follow')");
  ok("A2 镇得住场（6）保持 +5/-6（arcBoost 记 1）、熟门熟路（3）保持 +4 无加成",
    T2f.ok && T2f.fx.arcScore === 5 && T2f.boost === 1 && T2c.ok && T2c.fx.arcScore === -6 && T2c.boost === 1
    && T1f.ok && T1f.fx.arcScore === 4 && !T1f.boost, { T2f, T2c, T1f });

  const U = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G), out={};
    T.stand={meet:0, inspect:0, banquet:0, approve:10}; T.standGot={};
    TS.openDom('approve');
    var p3=document.querySelector('.ts-stand-perk'); out.p3=p3?p3.textContent:'';
    T.stand.approve=6; TS.refreshDom();
    var p2=document.querySelector('.ts-stand-perk'); out.p2=p2?p2.textContent:'';
    TS.closeDom();
    return out;
  })()`);
  ok("B1 声望条加成提示按档：一言九鼎「私下打听把握 93% · 接话好感分 +2」，镇得住场「91% · +1」",
    /私下打听把握 93% · 接话好感分 \+2/.test(U.p3) && /私下打听把握 91% · 接话好感分 \+1/.test(U.p2) && !/\+2/.test(U.p2), U);

  const D = await page.eval("({v:GAME_VERSION, b:GAME_BUILD, pn:PATCHNOTES[0].name, pv:PATCHNOTES[0].v, lead:PATCHNOTES[0].lead.slice(-1), has84:(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.84';})[0]; return !!p&&p.name==='压秤';})()})");
  ok("D1 版本号与更新公告头部正确", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pv === D.v && D.lead === "。" && /^2026-12-25\.\d+$/.test(D.b) && D.has84, D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
