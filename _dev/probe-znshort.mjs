export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => {
    if (cond) pass++;
    else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 600)); }
  };

  const base = "http://127.0.0.1:8780/index.html";
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov && typeof hxFacMyUnit==='function'");
  await page.eval("(function(){G.queue=[];if(window.confirm2)window.confirm2=function(){return true;};return true;})()");

  const A = await page.eval(`(function(){
    var pn=(PATCHNOTES||[]).filter(function(x){return x&&x.v==='0.93.103';})[0];
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 0.93.103「补短」版本与公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.103" && A.name === "补短" && A.lead.slice(-1) === "。", A);

  // B: gates, spending, road pool separation
  const B = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), C=hxCityEnsure(), row=selfJurisRow();
    if(row&&row.ledger) row.ledger.revenue=Math.max(Number(row.ledger.revenue)||0, 10000000);
    var key=hxCityPlan(mu).key, r0=ZN.compute(mu), act=r0.zones.filter(function(z){return z.active;}).map(function(z){return z.z;});
    var q0=row.ledger.queueSpend;
    var z1=act[0], z2=act[1]||act[0], z3=act[2]||act[0];
    var muOther={k:MAP_REGIONS.filter(function(p){return p.k!==mu.k;})[0].k,city:null,county:null,town:null};
    var whyBadZ=ZN.svcWhy(G,mu,"X"), whyOther=ZN.jobsWhy(G,muOther,z1);
    var s1=ZN.svcWith(G,mu,z1), dup=ZN.svcWith(G,mu,z1);
    var q1=row.ledger.queueSpend;
    var j1=ZN.jobsWith(G,mu,z2);
    var over=ZN.jobsWith(G,mu,z3);
    var r1=ZN.roadWith(G,mu,z1);
    var roadNotBlocked=!!(r1&&r1.ok);
    if(r1&&r1.ok){
      C.works=C.works.filter(function(w){return w.id!==r1.id;});
    }
    return {z1:z1,z2:z2,z3:z3,key:key,whyBadZ:whyBadZ,whyOther:whyOther,
      s1ok:s1.ok,s1cost:s1.item?s1.item.cost:null,dq:q1-q0,dupOk:dup.ok,dupErr:dup.err,
      j1ok:j1.ok,overOk:over.ok,overErr:over.err||'',roadNotBlocked:roadNotBlocked};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,200)};}})()`);
  ok("B1 公服/就业专线门控与列支准确、重复开工与超额并行被拒、不挤占微循环名额也不误报微循环冲突",
    !B.err && !!B.whyBadZ && !!B.whyOther && B.s1ok && B.dq === B.s1cost && !B.dupOk && B.j1ok && !B.overOk && B.overErr.indexOf("最多 2") >= 0 && B.roadNotBlocked, B);

  // C: exact formula credit isolation (zero time passage)
  const C = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), Cc=hxCityEnsure(), plan=hxCityPlan(mu), key=plan.key;
    var zs=Object.keys(plan.cells.reduce(function(a,c){a[c.z]=1;return a;},{})).filter(function(z){return ZN.compute(mu).zones.filter(function(x){return x.z===z&&x.active;}).length;});
    var z1=zs[0], z2=zs[1]||zs[0];
    var sfB=JSON.stringify(Cc.svcFix||{}), jfB=JSON.stringify(Cc.jobsFix||{});
    Cc.svcFix={}; Cc.svcFix[key]={}; Cc.svcFix[key][z1]=1;
    Cc.jobsFix={}; Cc.jobsFix[key]={}; Cc.jobsFix[key][z1]=1;
    var b1=ZN.compute(mu);
    Cc.svcFix=JSON.parse(sfB); Cc.jobsFix=JSON.parse(jfB);
    var b0=ZN.compute(mu);
    function z(r,k){return r.zones.filter(function(x){return x.z===k;})[0];}
    var a0=z(b0,z1), a1=z(b1,z1), o0=z(b0,z2), o1=z(b1,z2);
    return {z1:z1,z2:z2,
      ds:+(a1.service-a0.service).toFixed(3), dh:+(a1.house-a0.house).toFixed(3),
      da:+(a1.air-a0.air).toFixed(3), dc:+(a1.commute-a0.commute).toFixed(3),
      ods:+(o1.service-o0.service).toFixed(3), odh:+(o1.house-o0.house).toFixed(3)};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 公服/就业完工计数精确抬高本片区对应分 +4.5、外溢 +0.6，且不改环境与通勤分",
    !C.err && Math.abs(C.ds - 4.5) <= 0.03 && Math.abs(C.dh - 4.5) <= 0.03 && C.da === 0 && C.dc === 0 && Math.abs(C.ods - 0.6) <= 0.03 && Math.abs(C.odh - 0.6) <= 0.03, C);

  // D: monthly construction lifecycle (jobs 4 mo, svc 6 mo)
  const D = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), Cc=hxCityEnsure(), plan=hxCityPlan(mu), key=plan.key;
    var zs=plan.cells.map(function(c){return c.z;}).filter(function(v,i,a){return a.indexOf(v)===i;}).filter(function(z){return ZN.compute(mu).zones.some(function(x){return x.z===z&&x.active;});});
    var za=zs[0], zb=zs[1]||zs[0];
    Cc.works=[]; // clear prior test works so lifecycle assertions are exact
    var t0=ZN.tickMonth(G); // settle current calendar month first (if not already settled)
    var fA=ZN.svcWith(G,mu,za), fB=ZN.jobsWith(G,mu,zb);
    var same=ZN.tickMonth(G);
    var wS0=Cc.works.filter(function(w){return w.id===fA.id;})[0], wJ0=Cc.works.filter(function(w){return w.id===fB.id;})[0];
    var leftS0=wS0.left, leftJ0=wJ0.left;
    function tick(){G.month=(G.month%12)+1; if(G.month===1)G.year++; return ZN.tickMonth(G);}
    var t1=tick(), t2=tick(), t3=tick();
    var wJ3=Cc.works.filter(function(w){return w.id===fB.id;})[0], wS3=Cc.works.filter(function(w){return w.id===fA.id;})[0];
    var ls3=wS3.left, lj3=wJ3.left, js3=wJ3.st, ss3=wS3.st;
    var t4=tick(), wJ4=Cc.works.filter(function(w){return w.id===fB.id;})[0];
    var t5=tick(), t6=tick(), wS6=Cc.works.filter(function(w){return w.id===fA.id;})[0];
    var zZa=za, zZb=zb;
    return {sameSkip:!!(same&&same.skipped), leftS0:leftS0,leftJ0:leftJ0,
      leftS_after3:ls3, leftJ_after3:lj3, jSt3:js3, sSt3:ss3,
      jDone4:wJ4.st==="done"&&wJ4.left===0, jPct4:wJ4.pct, jfCnt:(Cc.jobsFix[key]||{})[zZb]||0,
      sDone6:wS6.st==="done"&&wS6.left===0, sfCnt:(Cc.svcFix[key]||{})[zZa]||0, t4done:t4.doneWorks, t6done:t6.doneWorks};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,200)};}})()`);
  ok("D1 月度施工按期推进、当月中途开工同月不多扣工期、稳岗 4 月先竣工、公服 6 月后竣工并各记一次账",
    !D.err && D.sameSkip && D.leftS0 === 6 && D.leftJ0 === 4 && D.leftS_after3 === 3 && D.leftJ_after3 === 1 && D.jSt3 === "ing" && D.sSt3 === "ing" && D.jDone4 && D.jfCnt === 1 && D.jPct4 === 100 && D.sDone6 && D.sfCnt === 1 && D.t4done === 1 && D.t6done === 1, D);

  // E: panel bottleneck buttons + confirm cancel/ok + 390px fit
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  const E = await page.eval(`(function(){try{
    var ZN=HX.zoneNeed, mu=hxFacMyUnit(), plan=hxCityPlan(mu), C=hxCityEnsure(), row=selfJurisRow();
    G.mapSel={k:mu.k,d:3,city:mu.city,county:mu.county,town:mu.town,village:null}; G.screen='map'; render();
    var uSel={k:mu.k,city:mu.city,county:mu.county,town:mu.town}, res=ZN.compute(uSel), h=ZN.panelHtml(uSel);
    var needGap=res.zones.filter(function(z){return z.active&&(z.gapKey==="service"||z.gapKey==="house");}).length;
    var tmpDiv=document.createElement('div'); tmpDiv.innerHTML=h;
    var gov2Btns=tmpDiv.querySelectorAll('.zn-gov2').length, oldBtns=tmpDiv.querySelectorAll('.zn-act').length;
    var activeCnt=res.zones.filter(function(z){return z.active;}).length, hasInd=res.zones.some(function(z){return z.z==="工"&&z.builtN>0;});
    var liveGov2=document.querySelectorAll('.zn-gov2').length;
    // DOM click on a non-busy zone via svcDom synthetic button
    var freeZ=res.zones.filter(function(z){return z.active && !C.works.some(function(w){return w.st==="ing"&&w.kind==="svc"&&w.zone===z.z;}) && z.service<88;})[0];
    if(!freeZ) freeZ=res.zones.filter(function(z){return z.active;})[0];
    var fakeBtn={getAttribute:function(k){return k==="data-z"?freeZ.z:"";}};
    var q0=row.ledger.queueSpend, n0=C.works.length, oldC2=window.confirm2;
    window.confirm2=function(){return false;};
    var rc=ZN.svcDom(fakeBtn);
    var cancelOk=!!(rc&&rc.cancel)&&row.ledger.queueSpend===q0&&C.works.length===n0;
    window.confirm2=function(){return true;};
    var r=ZN.svcDom(fakeBtn), rcOk=(r&&r.ok)?true:!!(r&&r.err);
    var spendOk=(r&&r.ok)?(row.ledger.queueSpend-q0===r.item.cost):true;
    window.confirm2=oldC2;
    var gb=Array.prototype.slice.call(document.querySelectorAll('.zn-gov2'));
    var maxR=gb.length?Math.max.apply(null,gb.map(function(b){return Math.round(b.getBoundingClientRect().right);})):0;
    return {needGap:needGap, gov2Btns:gov2Btns, oldBtnsOk:oldBtns===activeCnt+(hasInd?1:0), liveGov2:liveGov2,
      cancelOk:cancelOk, spendOk:spendOk, rcErr:rc&&rc.err, rErr:r&&r.err, dQ:row.ledger.queueSpend-q0, expCost:r&&r.cost, rcOk:rcOk, docOv:document.documentElement.scrollWidth-window.innerWidth, maxR:maxR, iw:window.innerWidth};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,200)};}})()`);
  ok("E1 短板直达治理按钮按最短板精准出现、确认取消不花钱确认后扣款开工、390 窄屏无横向溢出且按钮不出屏",
    !E.err && E.gov2Btns === E.needGap && E.liveGov2 === E.needGap && E.oldBtnsOk && E.cancelOk && E.spendOk && E.rcOk && E.docOv <= 1 && (E.gov2Btns === 0 || E.maxR <= E.iw + 1), E);

  // Screenshot of panel section for visual review (scroll to zn-gov2 or section header)
  await page.eval("(function(){var el=document.querySelector('.zn-gov2')||document.querySelector('.zn-row');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await new Promise(r => setTimeout(r, 150));
  await page.shot("_dev/_zn103_panel.png");

  // F: real save/load roundtrip & legacy missing keys fallback
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const F = await page.eval(`(function(){try{
    var C=hxCityEnsure(), sf=JSON.stringify(C.svcFix), jf=JSON.stringify(C.jobsFix), wk=C.works.length;
    manualSave(); G=null; location.hash='#/start'; continueGame();
    var C1=hxCityEnsure(), mu1=hxFacMyUnit(), ZN=HX.zoneNeed;
    var same=JSON.stringify(C1.svcFix)===sf && JSON.stringify(C1.jobsFix)===jf && C1.works.length===wk;
    delete G.hxCity.svcFix; delete G.hxCity.jobsFix;
    var C2=hxCityEnsure(), legacyOk=!!C2.svcFix && typeof C2.svcFix==="object" && !!C2.jobsFix && typeof C2.jobsFix==="object";
    var res=ZN.compute(mu1);
    return {same:same, legacyOk:legacyOk, compOk:!!(res&&res.zones.length===6)};
  }catch(e){return {err:String(e),st:(e&&e.stack||'').slice(0,200)};}})()`);
  ok("F1 存读档保留 svcFix/jobsFix 与在建工程，旧档缺栏自动立空账", !F.err && F.same && F.legacyOk && F.compOk, F);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
