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
  await page.waitFor("G && G.local && window.HX && HX.multiVoice && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift(); render(); return true;})()");
  await sleep(200);

  const runFn = `(function(standN){
    var MV=HX.multiVoice, TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:0, inspect:0, banquet:0, approve:0}; T.stand.approve=standN; T.standGot={};
    G.energy=80;
    if(!G.rel) G.rel={};
    G.stats.trust=50; G.stats.popularity=50; G.stats.integrity=50; G.local.petition=50; if(typeof G.hidden.discipline!=='number')G.hidden.discipline=20; G.hidden.discipline=20;
    var ev=MV.land(G,{kind:'policy', title:'加码测试'+standN});
    var out={evId:ev.id, roles:{}};
    ['direct','hurt','rival','superior'].forEach(function(role){
      var v=(ev.voices||[]).filter(function(x){return x.role===role;})[0];
      if(v&&v.whoId){ G.rel[v.whoId]={like:10, trust:20, favor:0}; }
    });
    ['direct','hurt','rival','superior'].forEach(function(role){
      var r=MV.talkRole(G, ev.id, role);
      out.roles[role]={ok:r.ok, fx:r.fx||{}, fxText:(r.talk&&r.talk.fxText)||'', boost:r.fx?r.fx.standBoost:0};
    });
    return out;
  })`;

  const T3 = await page.eval(runFn + "(10)");
  const r3 = T3.roles || {};
  ok("A1 一言九鼎（10）：各说约谈四角色主收益 +2 档（直接+5/+5、受损口碑+0.5、对手信任+4、上级信任+0.6），代价不变",
    r3.direct && r3.direct.ok && r3.direct.fx.relLike === 5 && r3.direct.fx.relTrust === 5 && r3.direct.boost === 2 && /场合声望加成/.test(r3.direct.fxText)
    && r3.hurt && r3.hurt.fx.popularity === 0.5 && r3.hurt.fx.petition === -0.7 && r3.hurt.boost === 2
    && r3.rival && r3.rival.fx.rivalTrust === 4 && r3.rival.fx.integrity === -0.2 && r3.rival.boost === 2
    && r3.superior && r3.superior.fx.trust === 0.6 && r3.superior.fx.discipline === -0.2 && r3.superior.boost === 2, T3);

  const T2 = await page.eval(runFn + "(6)");
  const T1 = await page.eval(runFn + "(3)");
  const r2 = T2.roles || {}, r1 = T1.roles || {};
  ok("A2 镇得住场（6）仍 +1 档、熟门熟路（3）仍无加成",
    r2.direct && r2.direct.fx.relLike === 4 && r2.direct.boost === 1 && r2.superior && r2.superior.fx.trust === 0.5
    && r1.direct && r1.direct.fx.relLike === 3 && !r1.direct.boost && r1.superior && r1.superior.fx.trust === 0.4, { T2: r2.direct, T1: r1.direct });

  const U = await page.eval(`(async function(){
    var MV=HX.multiVoice, TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:0, inspect:0, banquet:0, approve:10}; T.standGot={}; G.energy=80;
    var ev=MV.land(G,{kind:'policy', title:'加码提示'});
    MV.openDom('policy', ev.id);
    var bs=Array.from(document.querySelectorAll('.mv-talk-boost'));
    var out={n3:bs.length, txt3:bs.length?bs[0].textContent:'', n1:0, txt2:''};
    T.stand.approve=6; MV.openDom('policy', ev.id);
    var b2=document.querySelector('.mv-talk-boost'); out.txt2=b2?b2.textContent:'';
    T.stand.approve=3; MV.openDom('policy', ev.id);
    out.n1=document.querySelectorAll('.mv-talk-boost').length;
    T.stand.approve=10;
    var dv=(ev.voices||[]).filter(function(x){return x.role==='direct';})[0];
    if(dv&&dv.whoId){ if(!G.rel)G.rel={}; G.rel[dv.whoId]={like:10,trust:20,favor:0}; }
    MV.talkRole(G, ev.id, 'direct'); MV.refreshDom();
    var done=document.querySelector('.mv-talk-done');
    out.doneTxt=done?done.textContent:'';
    MV.closeDom();
    return out;
  })()`);
  ok("B1 弹层提示按档区分：一言九鼎「主收益 +2」、镇得住场「主收益 +1」、熟门熟路不显示；已谈回执带加成",
    U.n3 === 4 && /场合声望加成：主收益 \+2/.test(U.txt3) && /场合声望加成：主收益 \+1/.test(U.txt2) && !/\+2/.test(U.txt2) && U.n1 === 0
    && /场合声望加成/.test(U.doneTxt) && /好感 \+5/.test(U.doneTxt) && /信任 \+5/.test(U.doneTxt), U);

  const D = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.83'})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has:!!p&&p.name==='加码', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("D1 公告含 0.93.83「加码」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(D.v) && D.pnV === D.v && D.has && D.lead === "。", D);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
