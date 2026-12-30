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

  // A. 旧档补齐与初始态
  const A = await page.eval(`(function(){
    var TS=HX.toneShow;
    if(G.toneShow){ delete G.toneShow.stand; delete G.toneShow.standGot; }
    var T=TS.ensure(G);
    var st=TS.standOf(G,'meet');
    return {hasStand:!!T.stand&&T.stand.meet===0&&T.stand.inspect===0&&T.stand.banquet===0&&T.stand.approve===0,
      hasGot:!!T.standGot&&typeof T.standGot==='object', st:st, tiers:TS.STAND_TIERS.length, gains:TS.STAND_GAIN.follow+'/'+TS.STAND_GAIN.callout+'/'+TS.STAND_GAIN.dig,
      hasFn:typeof TS.claimStand==='function'};
  })()`);
  ok("A1 旧档缺 stand/standGot 自动补齐零值，初始初来乍到不可领，三档称谓与三接法声望梯度就位",
    A.hasStand && A.hasGot && A.st.n === 0 && A.st.tier === 0 && A.st.name === "初来乍到" && !A.st.canClaim && A.tiers === 3 && A.gains === "1/2/1" && A.hasFn, A);

  // B. 接话原有数值不变 + 声望按场合累加
  const B = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    function r1(v){return Math.round(v*10)/10;}
    T.cards=[]; T.seq=0; T.byOcc={meet:0,inspect:0,banquet:0,approve:0}; T.stand={meet:0,inspect:0,banquet:0,approve:0}; T.standGot={};
    if(typeof G.hidden.discipline!=='number') G.hidden.discipline=20;
    G.energy=80; G.stats.trust=50; G.stats.popularity=50; G.hidden.discipline=20;
    var c1=TS.makeCard(G,'meet',{});
    var r1a=TS.reactCard(G,c1.id,'follow');
    var b1={ok:r1a.ok, trust:r1(r1a.fx.trust), pop:r1(r1a.fx.popularity), gain:r1a.react.standGain, now:r1a.react.standNow, n:TS.standOf(G,'meet').n};
    var c2=TS.makeCard(G,'meet',{});
    var r2a=TS.reactCard(G,c2.id,'callout');
    var b2={ok:r2a.ok, trust:r1(r2a.fx.trust), pop:r1(r2a.fx.popularity), dis:r1(r2a.fx.discipline), gain:r2a.react.standGain, now:r2a.react.standNow, n:TS.standOf(G,'meet').n};
    var c3=TS.makeCard(G,'inspect',{});
    var e0=G.energy; var r3a=TS.reactCard(G,c3.id,'dig');
    var b3={ok:r3a.ok, en:r1(G.energy-e0), gain:r3a.react.standGain, inspectN:TS.standOf(G,'inspect').n, meetN:TS.standOf(G,'meet').n};
    var st=TS.standOf(G,'meet');
    return {b1:b1,b2:b2,b3:b3,st:st};
  })()`);
  ok("B1 顺着官话接原数值不变（信任+0.3/口碑-0.2）且场合声望 +1，当众点破 +2、私下打听 +1 只记本场合",
    B.b1.ok && B.b1.trust === 0.3 && B.b1.pop === -0.2 && B.b1.gain === 1 && B.b1.now === 1 && B.b1.n === 1
    && B.b2.ok && B.b2.trust === -0.4 && B.b2.pop === 0.4 && B.b2.dis === 0.3 && B.b2.gain === 2 && B.b2.now === 3 && B.b2.n === 3
    && B.b3.ok && B.b3.en === -1 && B.b3.gain === 1 && B.b3.inspectN === 1 && B.b3.meetN === 3, B);
  ok("B2 声望 3 进入「熟门熟路」可领压场回响，距下一档「镇得住场」还差 3 点",
    B.st.tier === 1 && B.st.name === "熟门熟路" && B.st.canClaim && !B.st.claimed && B.st.next === 6 && B.st.nextName === "镇得住场", B.st);

  // C. 第一档领取、每月一次、跨月可再领
  const C = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    function r1(v){return Math.round(v*10)/10;}
    G.stats.popularity=50; G.stats.trust=50;
    var p0=G.stats.popularity, t0=G.stats.trust;
    var r=TS.claimStand(G,'meet');
    var d={pop:r1(G.stats.popularity-p0), trust:r1(G.stats.trust-t0)};
    var dup=TS.claimStand(G,'meet');
    var st1=TS.standOf(G,'meet');
    var oldM=G.month, oldY=G.year;
    G.month=oldM===12?1:oldM+1; if(oldM===12)G.year=oldY+1;
    var st2=TS.standOf(G,'meet');
    var r2=TS.claimStand(G,'meet');
    G.month=oldM; G.year=oldY;
    return {ok:r.ok, tier:r.tier, name:r.name, d:d, dupOk:dup.ok, dupErr:dup.err, claimed:st1.claimed, can1:st1.canClaim,
      nextCan:st2.canClaim, nextOk:r2.ok, gotYm:T.standGot.meet};
  })()`);
  ok("C1 熟门熟路领取：口碑 +0.4 / 高层信任 +0.1，同月再领被拒，跨月可再领",
    C.ok && C.tier === 1 && C.name === "熟门熟路" && C.d.pop === 0.4 && C.d.trust === 0.1 && !C.dupOk && /已经领过/.test(C.dupErr || "")
    && C.claimed && !C.can1 && C.nextCan && C.nextOk, C);

  // D. 二档/三档数值与门槛
  const D = await page.eval(`(function(){
    var TS=HX.toneShow, T=TS.ensure(G);
    function r1(v){return Math.round(v*10)/10;}
    function trial(n){
      T.stand.meet=n; T.standGot={}; G.stats.popularity=50; G.stats.trust=50; if(typeof G.hidden.discipline!=='number')G.hidden.discipline=20; G.hidden.discipline=20;
      var st=TS.standOf(G,'meet'), r=TS.claimStand(G,'meet');
      return {n:n,tier:st.tier,name:st.name,can:st.canClaim,ok:r.ok,err:r.err,fx:r.fx||{}};
    }
    var low=trial(2), t2=trial(6), t3=trial(10);
    T.stand.meet=3; T.standGot={};
    return {low:low,t2:t2,t3:t3};
  })()`);
  ok("D1 声望不足 3 不可领；6「镇得住场」口碑+0.6/信任+0.2；10「一言九鼎」口碑+0.8/信任+0.3/纪律-0.2",
    !D.low.ok && D.low.tier === 0 && /还没攒到 3/.test(D.low.err || "")
    && D.t2.tier === 2 && D.t2.name === "镇得住场" && D.t2.ok && Math.abs(D.t2.fx.popularity - 0.6) < 0.011 && Math.abs(D.t2.fx.trust - 0.2) < 0.011
    && D.t3.tier === 3 && D.t3.name === "一言九鼎" && D.t3.ok && Math.abs(D.t3.fx.popularity - 0.8) < 0.011 && Math.abs(D.t3.fx.trust - 0.3) < 0.011 && Math.abs(D.t3.fx.discipline + 0.2) < 0.011, D);

  // E. 弹层声望条与回执
  await page.eval("(function(){var TS=HX.toneShow; TS.ensure(G); G.toneShow.stand.meet=3; G.toneShow.standGot={}; G.toneShow.cards=[]; TS.openDom('meet'); return true;})()");
  await sleep(220);
  const E1 = await page.eval(`(function(){
    var bar=document.querySelector('.ts-stand-bar'), btn=document.querySelector('.ts-stand-btn');
    return {bar:!!bar, occ:bar?bar.getAttribute('data-occ'):'', tier:bar?bar.getAttribute('data-tier'):'', claimed:bar?bar.getAttribute('data-claimed'):'',
      txt:bar?bar.textContent:'', btn:!!btn, ready:btn?btn.getAttribute('data-ready'):'', dis:btn?btn.disabled:null, btnTxt:btn?btn.textContent:''};
  })()`);
  ok("E1 场面弹层显示当前场合声望条与可点领取按钮",
    E1.bar && E1.occ === "meet" && E1.tier === "1" && E1.claimed === "0" && /场合声望 3/.test(E1.txt) && /熟门熟路/.test(E1.txt) && /再攒 3 点/.test(E1.txt) && E1.btn && E1.ready === "1" && E1.dis === false && /领本月压场回响/.test(E1.btnTxt), E1);

  const E2 = await page.eval(`(async function(){
    var TS=HX.toneShow;
    var r=TS.actDom('stand','meet');
    await new Promise(function(x){setTimeout(x,80);});
    var bar=document.querySelector('.ts-stand-bar'), btn=document.querySelector('.ts-stand-btn');
    var after={ok:r.ok, claimed:bar?bar.getAttribute('data-claimed'):'', dis:btn?btn.disabled:null, btnTxt:btn?btn.textContent:'', tier:bar?bar.getAttribute('data-tier'):''};
    var c=TS.makeCard(G,'meet',{});
    var rr=TS.reactCard(G,c.id,'follow');
    TS.refreshDom();
    var gain=document.querySelector('.ts-stand-gain');
    return {after:after, gain:!!gain, gainTxt:gain?gain.textContent:'', gainData:rr.react.standGain, now:rr.react.standNow};
  })()`);
  ok("E2 点领取后弹层刷新为「本月已领」且按钮禁用；接话回执显示场合声望 +N（当前 X）",
    E2.after.ok && E2.after.claimed === "1" && E2.after.dis === true && /本月已领压场回响/.test(E2.after.btnTxt) && E2.gain && /场合声望 \+1/.test(E2.gainTxt) && /当前 4/.test(E2.gainTxt) && E2.gainData === 1 && E2.now === 4, E2);
  await page.eval("(function(){HX.toneShow.closeDom(); return true;})()");

  // F. 存档往返 + 版本公告
  const F = await page.eval(`(function(){
    var T=HX.toneShow.ensure(G);
    var raw=JSON.stringify(T), back=JSON.parse(raw);
    var p075=PATCHNOTES.filter(function(x){return x&&x.v==='0.93.75';})[0];
    return {stand:back.stand&&back.stand.meet, got:back.standGot&&back.standGot.meet===HX.toneShow.standOf(G,'meet').ym,
      v:GAME_VERSION, pnV:PATCHNOTES[0].v, has075:!!p075&&p075.name==='镇场', lead:PATCHNOTES[0].lead.slice(-1)};
  })()`);
  ok("F1 声望与领取账随 toneShow 存档往返保留，公告含 0.93.75「镇场」且头条为当前版本",
    F.stand === 4 && F.got && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(F.v) && F.pnV === F.v && F.has075 && F.lead === "。", F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
