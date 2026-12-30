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
    T.stand={meet:0, inspect:0, banquet:0, approve:0}; T.stand[standN>0?'meet':'meet']=standN; T.standGot={};
    G.energy=80;
    if(!G.rel) G.rel={};
    G.stats.trust=50; G.stats.popularity=50; G.stats.integrity=50; G.local.petition=50; if(typeof G.hidden.discipline!=='number')G.hidden.discipline=20; G.hidden.discipline=20;
    var ev=MV.land(G,{kind:'policy', title:'测试事件'+standN});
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

  const A = await page.eval(runFn + "(0)");
  const aR = A.roles || {};
  ok("A1 声望 0：约谈四角色维持原收益（直接+3/+3、受损口碑+0.3、对手信任+2、上级信任+0.4），无加成",
    aR.direct && aR.direct.ok && aR.direct.fx.relLike === 3 && aR.direct.fx.relTrust === 3 && !aR.direct.boost && aR.direct.fxText.indexOf("场合声望加成") < 0
    && aR.hurt && aR.hurt.fx.popularity === 0.3 && aR.hurt.fx.petition === -0.7 && !aR.hurt.boost
    && aR.rival && aR.rival.fx.rivalTrust === 2 && aR.rival.fx.integrity === -0.2 && !aR.rival.boost
    && aR.superior && aR.superior.fx.trust === 0.4 && aR.superior.fx.discipline === -0.2 && !aR.superior.boost, A);

  const B = await page.eval(runFn + "(3)");
  const bR = B.roles || {};
  ok("B1 声望 3「熟门熟路」：约谈收益不变、无加成提示",
    bR.direct && bR.direct.fx.relLike === 3 && !bR.direct.boost && bR.hurt && bR.hurt.fx.popularity === 0.3
    && bR.rival && bR.rival.fx.rivalTrust === 2 && bR.superior && bR.superior.fx.trust === 0.4 && bR.superior.fxText.indexOf("场合声望加成") < 0, B);

  const C = await page.eval(runFn + "(6)");
  const cR = C.roles || {};
  ok("C1 声望 6「镇得住场」：四角色主收益各 +1 档（直接+4/+4、受损口碑+0.4、对手信任+3、上级信任+0.5），代价不变且效果行标场合声望加成",
    cR.direct && cR.direct.ok && cR.direct.fx.relLike === 4 && cR.direct.fx.relTrust === 4 && cR.direct.boost === 1 && /场合声望加成/.test(cR.direct.fxText)
    && cR.hurt && cR.hurt.fx.popularity === 0.4 && cR.hurt.fx.petition === -0.7 && cR.hurt.boost === 1 && /场合声望加成/.test(cR.hurt.fxText)
    && cR.rival && cR.rival.fx.rivalTrust === 3 && cR.rival.fx.integrity === -0.2 && cR.rival.boost === 1 && /场合声望加成/.test(cR.rival.fxText)
    && cR.superior && cR.superior.fx.trust === 0.5 && cR.superior.fx.discipline === -0.2 && cR.superior.boost === 1 && /场合声望加成/.test(cR.superior.fxText), C);

  // D. 弹层提示与约谈后回执
  const D = await page.eval(`(async function(){
    var MV=HX.multiVoice, TS=HX.toneShow, T=TS.ensure(G);
    T.stand={meet:3, inspect:0, banquet:0, approve:0}; T.standGot={};
    G.energy=80;
    var ev1=MV.land(G,{kind:'policy', title:'弹层提示测试一'});
    MV.openDom('policy', ev1.id);
    var b1=document.querySelectorAll('.mv-talk-boost').length;
    TS.ensure(G).stand={meet:6, inspect:0, banquet:0, approve:0};
    MV.openDom('policy', ev1.id);
    var bs=Array.from(document.querySelectorAll('.mv-talk-boost'));
    var b2=bs.length, txt=bs.length?bs[0].textContent:'';
    var direct=(ev1.voices||[]).filter(function(x){return x.role==='direct';})[0];
    if(direct&&direct.whoId){ if(!G.rel)G.rel={}; G.rel[direct.whoId]={like:10,trust:20,favor:0}; }
    var r=MV.talkRole(G, ev1.id, 'direct');
    MV.refreshDom();
    var done=document.querySelector('.mv-talk-done');
    var out={b1:b1, b2:b2, txt:txt, ok:r.ok, done:!!done, doneTxt:done?done.textContent:'',
      boostsAfter:document.querySelectorAll('.mv-talk-boost').length};
    MV.closeDom();
    return out;
  })()`);
  ok("D1 弹层：未到档不显示加成提示，镇得住场后四份自述各显示「场合声望加成：主收益 +1」，约谈回执同步带加成",
    D.b1 === 0 && D.b2 === 4 && /场合声望加成：主收益 \+1/.test(D.txt) && D.ok && D.done && /场合声望加成/.test(D.doneTxt) && D.boostsAfter === 3, D);

  const E = await page.eval("(function(){var p=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.81';})[0]; return {v:GAME_VERSION, pnV:PATCHNOTES[0].v, has081:!!p&&p.name==='有面', lead:PATCHNOTES[0].lead.slice(-1)};})()");
  ok("E1 公告含 0.93.81「有面」且头条为当前版本", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(E.v) && E.pnV === E.v && E.has081 && E.lead === "。", E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
