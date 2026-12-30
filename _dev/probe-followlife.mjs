// 0.93.31 选路（31.9-3）：跟访开关、遇困才记抉择、4 路打分与理由、玩家出主意听不听、跨月结果与信誉兑现、播放与时间线 UI
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 900)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.followLife && HX.hhDetail");
  await page.eval("(function(){G.queue=[];G.energy=95;HX.wealth.ensure(G).demand=80000;return true;})()");

  /* A1 未开启不记抉择；开启跟访立账（顺利日子不强造抉择） */
  const a1 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), sel=H.sel||Object.keys(H.prov)[0], pack=H.prov[sel];
    var A=pack.samples[0], B=pack.samples[1];
    HX.hhDetail.profile(G,A.id,0); HX.hhDetail.profile(G,B.id,0);
    var S=HX.followLife.ensure(G), keyA=A.id+'#m0', keyB=B.id+'#m0';
    HX.followLife.tickMonth(G,true); // 没跟任何人，不生成
    var beforeAny=Object.keys(S.eps).reduce(function(n,k){return n+(S.eps[k]||[]).length;},0);
    var rA=HX.followLife.startFollow(A.id,0), rB=HX.followLife.startFollow(B.id,0);
    var epsA0=(S.eps[keyA]||[]).length, epsB0=(S.eps[keyB]||[]).length;
    HX.followLife.openReplay(A.id,0);
    var ov=document.getElementById('hxFollowOv'), txt=ov?ov.textContent:'';
    window._fl={sel:sel,keyA:keyA,keyB:keyB,hidA:A.id,hidB:B.id};
    return {beforeAny:beforeAny, rAok:rA.ok, rBok:rB.ok, hasFollows:Object.keys(S.follows).length===2,
      noForceFake:epsA0===0&&epsB0===0, hasOv:!!ov, uiOk:['按回播放','全过程时间线','自动播放','上一回','下一回'].every(function(k){return txt.indexOf(k)>=0;})};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A1 不开启跟访就不记抉择；开启后顺利日子不强造假抉择；回放弹层控件齐全",
    a1 && a1.beforeAny === 0 && a1.rAok && a1.rBok && a1.hasFollows && a1.noForceFake && a1.hasOv && a1.uiOk, a1);

  /* A2 给跟访对象 A 造大事件冲击 → 生成本月抉择：4 条路按分降序、选最高分、理由≥2、账守恒 */
  const a2 = await page.eval(`(function(){try{
    var G2=G, hid=window._fl.hidA, h=HX.hhDetail.findH(G2,hid).h, prov=h.prov;
    var tr=HX.hhChain.trigger(G2,{eid:'fl_crisis_A',prov:prov,kind:'crisis',sev:0.86,n:1,mustHid:hid,title:'园区停产检修风波',fill:0.4});
    HX.followLife.tickMonth(G2,true);
    var S=HX.followLife.ensure(G2), list=S.eps[window._fl.keyA]||[], ep=list[list.length-1];
    if(!ep) return {err:'no ep', trOk:tr.ok, trErr:tr.err};
    var desc=true; for(var i=1;i<ep.opts.length;i++) if(ep.opts[i].score>ep.opts[i-1].score) desc=false;
    HX.followLife.openReplay(hid,0); HX.hhDetail.openMember(hid,0);
    var ovTxt=document.getElementById('hxHhDetailOv').textContent;
    var P=HX.hhDetail.profile(G2,hid,0), b=ep.before;
    return {nEps:list.length, optN:ep.opts.length, desc:desc, chTop:ep.chosen===ep.opts[0].id,
      whyOk:ep.why.length>=2, sitOk:ep.sit.length>10, immOk:ep.imm.length>5,
      realFx:(P.stash!==b.stash||P.mood!==b.mood), eq:Math.abs(P.stash-(P.stash0+P.sumNet))<0.01,
      cardInProfile:ovTxt.indexOf('跟访与遭遇决策回放')>=0, listN:S.eps[window._fl.keyB].length};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A2 遇困当月生成完整抉择：4 条路降序、本人选最高分、理由清楚、当月真改个人账且私房钱守恒；档案内嵌跟访卡",
    a2 && a2.optN === 4 && a2.desc && a2.chTop && a2.whyOk && a2.sitOk && a2.immOk && a2.realFx && a2.eq && a2.cardInProfile && a2.listN === 0, a2);

  /* B1 玩家出主意：高亲近（bond 92）被采纳、主意消耗、扣 1 精力；低亲近（bond 8 + 认死理爱面子）不采纳且写明理由 */
  const b1 = await page.eval(`(function(){try{
    var G2=G, pack=HX.hh.ensure(G2).prov[window._fl.sel];
    var C=pack.samples[3], D=pack.samples[4], cHid=C.id, dHid=D.id;
    var PC=HX.hhDetail.profile(G2,cHid,0), PD=HX.hhDetail.profile(G2,dHid,0);
    PC.traits=['肯吃苦','精打细算']; PD.traits=['认死理','要强','爱面子'];
    PC.bond=92; PD.bond=8;
    HX.followLife.startFollow(cHid,0); HX.followLife.startFollow(dHid,0);
    G2.energy=80;
    var rAdv=HX.followLife.advise(cHid,0,'cut'), e0=G2.energy;
    HX.followLife.advise(dHid,0,'aid');
    function forcePoor(P){P.stash0=-6000;P.stash=P.stash0+P.sumNet;}
    function nextMo(){G.month++;if(G.month>12){G.month=1;G.year++;}HX.hhDetail.tickMonth(G);HX.followLife.tickMonth(G);}
    forcePoor(PC); forcePoor(PD);
    nextMo();
    var F_C=HX.followLife.ensure(G2).follows[cHid+'#m0'], F_D=HX.followLife.ensure(G2).follows[dHid+'#m0'];
    var listC=HX.followLife.ensure(G2).eps[cHid+'#m0'], listD=HX.followLife.ensure(G2).eps[dHid+'#m0'];
    var epC=listC[listC.length-1], epD=listD[listD.length-1];
    window._fl.hidC=cHid; window._fl.hidD=dHid;
    return {advOk:rAdv.ok, eCost:e0-rAdv.ok? (80-G2.energy) : 0, energyNow:G2.energy,
      epCok:!!epC, cutIn:!!epC&&epC.opts.some(function(o){return o.id==='cut';}),
      cAdv:epC&&epC.advice, dAdv:epD&&epD.advice, whyD:(epD?epD.why.join('|'):''),
      advCleared:!F_C.adv&&!F_D.adv};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("B1 出主意：花 1 精力给下回用；亲近分高且话对路就听，低亲近又碰上要强/认死理性格不听，并在「为什么选」里写明",
    b1 && b1.advOk && b1.energyNow <= 78 && b1.epCok && b1.cutIn && b1.cAdv && b1.cAdv.accepted === true
    && b1.dAdv && b1.dAdv.accepted === false && /没听你的/.test(b1.whyD) && b1.advCleared, b1);

  /* B2 跨月结果回填 + 信誉闭环：被采纳且结果好 → bond +7；被采纳结果差 → bond -9；未决 → done */
  const b2 = await page.eval(`(function(){try{
    var G2=G, S=HX.followLife.ensure(G2), C1=HX.followLife.ensure(G2);
    var P1=HX.hhDetail.profile(G2,window._fl.hidC,0), P2=HX.hhDetail.profile(G2,window._fl.hidD,0);
    var k1=window._fl.hidC+'#m0', k2=window._fl.hidD+'#m0';
    var l1=S.eps[k1], l2=S.eps[k2], ep1=l1[l1.length-1], ep2=l2[l2.length-1];
    P1.bond=60; P2.bond=60; P1.mood=65;
    ep1.outcome.status='wait'; ep1.outcome.lines=[]; ep1.advice={optId:'gig',name:'兼职能扛',accepted:true}; ep1.pendKind='gig';
    ep2.outcome.status='wait'; ep2.outcome.lines=[]; ep2.advice={optId:'cut',name:'全家紧缩开销',accepted:true}; ep2.pendKind='cut';
    HX.hhDetail.profile(G2,window._fl.hidC,0);
    // 手工挂下月到期的结果，走正式月度结算
    var ymNext=G2.year*12+(G2.month+1>12?1:G2.month+1);
    HX.followLife.ensure(G2).follows[k1].pend=[{kind:'gig',dueYm:ymNext,epN:ep1.n,amt:400}];
    HX.followLife.ensure(G2).follows[k2].pend=[{kind:'cut',dueYm:ymNext,epN:ep2.n,save:200,kid:null}];
    G.month++; if(G.month>12){G.month=1;G.year++;}
    HX.hhDetail.tickMonth(G); HX.followLife.tickMonth(G);
    var b1After=P1.bond, b2After=P2.bond;
    return {st1:ep1.outcome.status, st2:ep2.outcome.status, db1:b1After-60, db2:b2After-60,
      lines1:ep1.outcome.lines.length, afterOk:!!ep1.after&&typeof ep1.after.stash==='number'};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("B2 上月抉择在下月结算回填「后来的结果」；听了你劝结果好则 bond 加分，带你走错则扣 bond",
    b2 && b2.st1 === "done" && b2.st2 === "done" && b2.db1 === 7 && b2.db2 === -9 && b2.lines1 >= 1 && b2.afterOk, b2);

  /* B3 重当月不重复生成（同一 ym 只记一回） */
  const b3 = await page.eval(`(function(){try{
    var S=HX.followLife.ensure(G), k=window._fl.keyA, n0=S.eps[k].length;
    HX.followLife.tickMonth(G,true); HX.followLife.tickMonth(G,true);
    return {n0:n0, n1:S.eps[k].length};
  }catch(e){return {err:String(e)};}})()`);
  ok("B3 同一月份重复触发月度结算也不会重复记同一回抉择", b3 && b3.n0 === b3.n1, b3);

  /* D1 回放播放器：上一回/下一回步进、自动播放真实翻页并到尾自停、关闭停表 */
  const d0 = await page.eval(`(function(){try{
    var k=window._fl.keyA, S=HX.followLife.ensure(G);
    // 给 A 再补一条上月记录，确保至少两回可翻页
    var l=S.eps[k]; while(l.length<4){ var copy=JSON.parse(JSON.stringify(l[0])); copy.n=l.length+1; copy.ym=l[0].ym-1; copy.t='上月（补样）'; l.splice(0,0,copy); }
    HX.followLife.openReplay(window._fl.hidA,0);
    HX.followLife.jumpEp(0);
    var st0=HX.followLife.playState(), on=HX.followLife.togglePlay(), st1=HX.followLife.playState();
    return {ok:true, i0:st0.idx, on:on, playing:st1.playing, total:(S.eps[k]||[]).length};
  }catch(e){return {err:String(e)};}})()`);
  await page.eval("new Promise(r=>setTimeout(r,1500))");
  const d1 = await page.eval(`(function(){
    if(HX.followLife.playState().playing) HX.followLife.togglePlay(); // 仍在播则暂停
    var st=HX.followLife.playState();
    HX.followLife.playStep(-1); var iBack=HX.followLife.playState().idx;
    HX.followLife.closeReplay(); var afterClose=HX.followLife.playState();
    return {idxAfter:st.idx, iBack:iBack, closedPlaying:afterClose.playing, hasOv:!!document.getElementById('hxFollowOv')};
  })()`);
  ok("D1 回放支持按回步进、自动播放（1.1s/回）真往前翻页、手动暂停与关闭弹层时定时器停干净",
    d0 && d0.on && d0.playing && d1.idxAfter > d0.i0 && d1.iBack === d1.idxAfter - 1 && d1.closedPlaying === false && d1.hasOv === false, { d0: d0, d1: d1 });

  /* D2 全过程时间线视图：节点数与集数一致，点节点跳回该回 */
  const d2 = await page.eval(`(function(){try{
    HX.followLife.openReplay(window._fl.hidA,0);
    HX.followLife.setView('tl');
    var ov=document.getElementById('hxFollowOv'), nodes=ov.querySelectorAll('.hhd-tl-node').length;
    var total=(HX.followLife.ensure(G).eps[window._fl.keyA]||[]).length;
    var tlTxt=ov.textContent.indexOf('全过程时间线')>=0;
    HX.followLife.jumpEp(0);
    var backPlay=HX.followLife.playState().view==='play', txt=ov.textContent;
    return {nodes:nodes, total:total, tlTxt:tlTxt, backPlay:backPlay, hasSec:txt.indexOf('摆在他面前的几条路')>=0&&txt.indexOf('他为什么选了')>=0&&txt.indexOf('走出来的结果')>=0};
  }catch(e){return {err:String(e)};}})()`);
  ok("D2 「全过程时间线」列出全部回目，点节点能跳回那一回细看路线/理由/结果三段",
    d2 && d2.nodes === d2.total && d2.total >= 2 && d2.tlTxt && d2.backPlay && d2.hasSec, d2);

  /* E1 档案页 DOM 按钮真实点击开启跟访、再点击「打开遭遇回放」 */
  const e1 = await page.eval(`(function(){try{
    HX.hhDetail.closeDom(); HX.followLife.closeReplay();
    var H=HX.hh.ensure(G), pack=H.prov[window._fl.sel], h=pack.samples[5]||pack.samples[0];
    HX.hhDetail.openMember(h.id,0);
    var btn=document.querySelector('#hxHhDetailOv .hhd-start-follow');
    if(!btn) return {err:'no start button'};
    btn.click();
    var fol=HX.followLife.ensure(G).follows[h.id+'#m0'];
    var openB=document.querySelector('#hxHhDetailOv .hhd-open-replay');
    if(openB) openB.click();
    return {folOk:!!fol, ovOpened:!!document.getElementById('hxFollowOv')};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("E1 个人档案页里真实 DOM 点击「开启跟访这个人」与「打开遭遇回放」按钮可用", e1 && e1.folOk && e1.ovOpened, e1);

  /* E2 390 窄屏回放弹层不横溢 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("new Promise(r=>setTimeout(r,350))");
  const e2 = await page.eval(`(function(){
    HX.followLife.setView('play'); HX.followLife.jumpEp(0);
    HX.hhDetail.closeDom(); var hcss=document.getElementById('hxHhdCss'); if(hcss) hcss.parentNode.removeChild(hcss);
    HX.followLife.closeReplay(); HX.followLife.openReplay(window._fl.hidA,0); HX.followLife.setView('play');
    var ov=document.getElementById('hxFollowOv'), box=ov&&ov.querySelector('.hhd-box');
    var r=box?box.getBoundingClientRect():{left:-99,right:9999}, bg=box?getComputedStyle(box).backgroundColor:"";
    return {l:Math.round(r.left), right:Math.round(r.right), sw:document.documentElement.scrollWidth, ovSw:ov?ov.scrollWidth:9999, bg:bg};
  })()`);
  ok("E2 390 窄屏下回放弹层不横向溢出、独立样式背景不透明", e2 && e2.l >= -1 && e2.right <= 391 && e2.sw <= 391 && e2.ovSw <= 391 && e2.bg !== "" && e2.bg !== "rgba(0, 0, 0, 0)", e2);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("new Promise(r=>setTimeout(r,200))");

  /* E3 存读档保留跟访与抉择回放 */
  await page.eval(`(function(){HX.followLife.closeReplay();manualSave();G=null;location.hash='#/start';continueGame();return true;})()`);
  await page.waitFor("G && window.HX && HX.followLife && G.followLife");
  const e3 = await page.eval(`(function(){
    var S=HX.followLife.ensure(G), keys=Object.keys(S.follows), tot=0, full=true;
    Object.keys(S.eps).forEach(function(k){(S.eps[k]||[]).forEach(function(ep){tot++; if(!ep.opts||ep.opts.length<3||!ep.why||!ep.chosen)full=false;});});
    var cyc=true; try{JSON.stringify(G);}catch(e){cyc=false;}
    return {nFollow:keys.length, tot:tot, full:full, cyc:cyc};
  })()`);
  ok("E3 存读档后跟访对象与抉择回放记录完整保留、纯 JSON 无循环引用", e3 && e3.nFollow >= 1 && e3.tot >= 1 && e3.full && e3.cyc, e3);

  const f1 = await page.eval(`(function(){var p=PATCHNOTES.filter(function(x){return x.v==="0.93.31";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ver:GAME_VERSION, v:p.v, name:p.name, full:txt.indexOf('跟访')>=0&&txt.indexOf('回放')>=0&&txt.indexOf('主意')>=0, bad:bad.length};})()`);
  ok("F1 版本 >=0.93.31、PATCHNOTES「选路」条目口径完整且无现实专名", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(f1.ver) && f1.v === "0.93.31" && f1.name === "选路" && f1.full && f1.bad === 0, f1);
  const errs = (page.errors || []).filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("F2 全程无脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-followlife " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
