// 0.93.30 人家（31.9-2）：个人档案页（年龄/性格/饭碗单位/收入开销/遭遇处境/月度流水/心路/政策观感/私人帮衬与群体闭环）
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
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.hh && HX.hhDetail");
  await page.eval("(function(){G.queue=[];HX.wealth.ensure(G).demand=80000;G.energy=95;HX.hhDetail.ensureWrap();return true;})()");

  /* A1 建档与档案页字段 */
  const a1 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), sel=H.sel||Object.keys(H.prov)[0], pack=H.prov[sel], h=pack.samples[0];
    var okOpen=HX.hhDetail.openMember(h.id,0), P=HX.hhDetail.profile(G,h.id,0);
    var ov=document.getElementById('hxHhDetailOv'), txt=ov?ov.textContent:'';
    var gids=['worker','biz','farm','tech','retired','flex'];
    var cyc=true; try{JSON.stringify(G);}catch(e){cyc=false;}
    window._pf={sel:sel,hid:h.id};
    return {okOpen:okOpen, hasOv:!!ov, nm:P.name===h.members[0].name, role:P.role===h.members[0].role,
      tr:P.traits.length===2&&P.traits[0]!==P.traits[1], age:P.bAge===h.members[0].age, unit:P.unit.length>3,
      gid:gids.indexOf(P.gid)>=0, fields:(typeof P.mInc==='number'&&P.mExp>0&&typeof P.stash==='number'&&P.viewSat>=5&&P.viewSat<=98&&P.bond>=0),
      txtOk:['饭碗、单位与性格','个人月度收支','遭遇链与生活环境','对政策的看法','个人月度流水','心路节点','托人找门路'].every(function(k){return txt.indexOf(k)>=0;}),
      cyc:cyc, P:P.name};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("A1 个人档案立起并弹出完整档案页（姓名/角色/双性格标签/年龄/单位类型/收入群体/各项评分）且无循环引用",
    a1 && !a1.err && a1.okOpen && a1.hasOv && a1.nm && a1.role && a1.tr && a1.age && a1.unit && a1.gid && a1.fields && a1.txtOk && a1.cyc, a1);

  /* A2 家庭账拆人守恒：收入份额之和=家庭月收入，各项开销分摊之和=家庭该项支出 */
  const a2 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), pack=H.prov[window._pf.sel], h=pack.samples[2]||pack.samples[0];
    var sp=HX.hhDetail.splitFor(h), n=h.members.length;
    function sum(k){return sp.reduce(function(a,x){return a+x[k];},0);}
    for(var i=0;i<n;i++) HX.hhDetail.profile(G,h.id,i);
    return {n:n, dInc:sum('base')-Math.round(h.income), dB:sum('b')-Math.round(h.consumption),
      dE:sum('e')-Math.round(h.eduBurden), dM:sum('med')-Math.round(h.medBurden), nonNeg:sp.every(function(x){return x.base>=0&&x.b>=0&&x.e>=0&&x.med>=0;})};
  }catch(e){return {err:String(e)};}})()`);
  ok("A2 家庭收入与三项开销按人整数分摊严格守恒（全家合计分毫不差且不为负）",
    a2 && !a2.err && a2.n >= 2 && a2.dInc === 0 && a2.dB === 0 && a2.dE === 0 && a2.dM === 0 && a2.nonNeg, a2);

  /* A3 重复打开档案页纯读：心情不越刷越漂、流水不重复记 */
  const a3 = await page.eval(`(function(){try{
    HX.hhDetail.openMember(window._pf.hid,0);
    var P=HX.hhDetail.profile(G,window._pf.hid,0), m0=P.mood, l0=P.led.length, s0=P.stash;
    for(var i=0;i<6;i++) HX.hhDetail.bodyHtml(G);
    return {sameM:P.mood===m0, sameL:P.led.length===l0, sameS:P.stash===s0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A3 反复渲染/打开档案页纯读无副作用（心情、流水条数、私房钱均不变）", a3 && a3.sameM && a3.sameL && a3.sameS, a3);

  /* B1 月度推进幂等 + 私房钱=初始积蓄+累计流水净额 */
  const b1 = await page.eval(`(function(){try{
    var S=HX.hhDetail.ensure(G), key=window._pf.hid+'#m0', P=S.people[key], h=HX.hhDetail.findH(G,window._pf.hid).h, age0=h.members[0].age;
    G.month++; if(G.month>12){G.month=1;G.year++;} S.lastYm=G.year*12+G.month-1;
    var r1=HX.hhDetail.tickMonth(G,false), r2=HX.hhDetail.tickMonth(G,false);
    var lAfter=P.led.length, sAfter=P.stash;
    HX.hhDetail.tickMonth(G,true); var sF1=P.stash, lF1=P.led.length;
    HX.hhDetail.tickMonth(G,true); var sF2=P.stash, lF2=P.led.length;
    return {ran1:r1.ran, ran2:r2.ran, lAfter:lAfter, sEq:Math.abs((P.stash0+P.sumNet)-P.stash)<0.01,
      sF1:sF1===sF2, lF:lF1===lF2, mAge:h.members[0].age===age0, lMin:lAfter>=2};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("B1 月度结算同月幂等、强制重算不重复入账，私房钱恒等于初始积蓄加累计净流水且不改原卡年龄",
    b1 && b1.ran1 === true && b1.ran2 === false && b1.sEq && b1.sF1 && b1.lF && b1.mAge && b1.lMin, b1);

  /* B2 跨 25 个月推进：生日恰好一次/两次口径（13 个月恰好一次）、流水与心路封顶、原卡年龄字段不被污染 */
  const b2 = await page.eval(`(function(){try{
    var S=HX.hhDetail.ensure(G), P=S.people[window._pf.hid+'#m0'], h=HX.hhDetail.findH(G,window._pf.hid).h, age0=h.members[0].age;
    var y0=G.year, m0=G.month, ap0=P.agePlus;
    P.bMonth=(m0%12)+1;
    for(var i=0;i<12;i++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.hhDetail.tickMonth(G); }
    var ap13=P.agePlus-ap0, ageTxtOk=(h.members[0].age===age0);
    for(var j=0;j<12;j++){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.hhDetail.tickMonth(G); }
    var lCap=P.led.length, mCap=P.miles.length, maxLed=(lCap===18);
    G.year=y0; G.month=m0; S.lastYm=y0*12+m0-1;
    return {ap13:ap13, ageTxtOk:ageTxtOk, lCap:lCap, mCapOk:mCap<=24, maxLed:maxLed};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("B2 跨年整 12 个月生日恰好长一岁，24 个月后流水封顶 18 条、心路封顶 24 条",
    b2 && b2.ap13 === 1 && b2.ageTxtOk && b2.lCap === 18 && b2.mCapOk && b2.maxLed, b2);

  /* C1 大事件遭遇链 → 个人处境与档案页显示事件名 */
  const c1 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), prov=window._pf.sel, pack=H.prov[prov], target=null;
    for(var i=1;i<pack.samples.length;i++){ if(!pack.samples[i].chain){target=pack.samples[i];break;} }
    target=target||pack.samples[1];
    var tr=HX.hhChain.trigger(G,{eid:'pf_c1_ev',prov:prov,kind:'crisis',sev:0.85,n:1,mustHid:target.id,title:'外部订单断崖',fill:0.5});
    if(!tr.ok) return {err:'trigger:'+tr.err, prov:prov};
    HX.hhDetail.profile(G,target.id,0);
    HX.hhDetail.quotes(G,target.id,0); // syncLive
    var P=HX.hhDetail.profile(G,target.id,0);
    HX.hhDetail.openMember(target.id,0);
    var ovTxt=document.getElementById('hxHhDetailOv').textContent;
    window._pf.cHid=target.id; window._pf.cEvId=tr.item.id; window._pf.cIdx=0;
    return {st:P.jobSt, stLab:P.jobStLabel, inC:tr.item.targets.indexOf(target.id)>=0,
      pageHasTitle:ovTxt.indexOf('外部订单断崖')>=0, pageHasSt:ovTxt.indexOf(P.jobStLabel)>=0, miles:P.miles.length>=2};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C1 遭遇链落到具体家庭后，该户个人档案即时显示「受冲击减收」处境与大事件名",
    c1 && c1.inC && (c1.st === "shock" || c1.st === "strain") && c1.pageHasTitle && c1.pageHasSt && c1.miles, c1);

  /* C2 托人找门路：私人扣钱与精力、不占公家预算/额度、冷却闸、成了真推遭遇链 */
  const c2 = await page.eval(`(function(){try{
    var G2=G; G2.energy=95; var W=HX.wealth.ensure(G2); W.demand=50000; W.cash=0;
    var hid=window._pf.cHid, idx=window._pf.cIdx;
    var P=HX.hhDetail.profile(G2,hid,idx), S=HX.hhDetail.ensure(G2);
    var ev=null; HX.hhChain.ensure(G2).events.forEach(function(e){if(e.id===window._pf.cEvId)ev=e;});
    var selfRow=null; ['county','city','town','prov'].forEach(function(t){var b=G2.juris&&G2.juris[t]; if(b&&b.list)b.list.forEach(function(x){if(x&&x.self&&!selfRow)selfRow=x;});});
    var q0=selfRow&&selfRow.ledger?selfRow.ledger.queueSpend||0:0, aids0=ev.aids.job;
    var d0=W.demand, e0=G2.energy, r1=HX.hhDetail.referJob(G2,hid,idx), d1=W.demand, e1=G2.energy;
    var blockedAgain=HX.hhDetail.referJob(G2,hid,idx);
    var tries=0, gotHit=r1.hit;
    while(!gotHit&&tries<10){ tries++; P.cool.refer=0; G2.energy=95; var rr=HX.hhDetail.referJob(G2,hid,idx); if(rr.ok&&rr.hit)gotHit=true; }
    var q1=selfRow&&selfRow.ledger?selfRow.ledger.queueSpend||0:0;
    var hasPrivLog=(G2.hhDetail&&hid? (function(){var fh=HX.hhDetail.findH(G2,hid),c=fh.h.chain||{};return (c.log||[]).some(function(l){return l.priv;});})():false);
    var okCool=blockedAgain.ok===false && /个月|工夫|张罗/.test(blockedAgain.err||'');
    return {r1ok:r1.ok, dCost:d0-d1, eCost:e0-e1, blocked:okCool, gotHit:gotHit, aidJob:!!(ev&&hid&&(function(){var h=HX.hhDetail.findH(G2,hid).h;return h.chain&&h.chain.aidJob;})()),
      noPubBudget:q1===q0, noAidSlot:ev.aids.job===aids0, privLog:hasPrivLog, min1:d0-d1===1200};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C2 托人找门路花私人钱与精力、不占公家预算与帮扶轮次、有冷却；门路走通时真把家庭遭遇链接上岗位帮扶",
    c2 && c2.r1ok && c2.min1 && c2.eCost === 4 && c2.blocked && c2.gotHit && c2.aidJob && c2.noPubBudget && c2.noAidSlot && c2.privLog, c2);

  /* C3 群体政策加成（intGroups 脉冲）→ 个人政策观感增减（跨模块闭环） */
  const c3 = await page.eval(`(function(){try{
    var G2=G, hid=window._pf.hid, P=HX.hhDetail.profile(G2,hid,0), h=HX.hhDetail.findH(G2,hid).h, m=h.members[0];
    HX.hhDetail.openMember(hid,0); HX.hhDetail.refreshDom();
    var v0=P.viewSat, w0=P.viewWord;
    var IG=HX.intGroups.ensure(G2), imp={gid:P.gid,amt:14,left:3,src:'探针定向利好'};
    IG.impulses.push(imp);
    HX.hhDetail.refreshDom(); var v1=P.viewSat, w1=P.viewWord, b1=P.groupBonus;
    IG.impulses=IG.impulses.filter(function(x){return x!==imp;});
    HX.hhDetail.refreshDom(); var v2=P.viewSat;
    return {v0:v0,v1:v1,v2:v2,b1:b1,wordChanged:w0!==w1};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C3 给该成员所属收入群体加政策利好脉冲后，其个人对政策的观感分随之上升，撤掉后回落",
    c3 && c3.v1 > c3.v0 && c3.v2 <= c3.v0 + 2 && c3.b1 > 0, c3);

  /* C4 私人处境过不下去 → 推高本级真实信访压力（G.local 真值，呈报侧归信息门控管） */
  const c4 = await page.eval(`(function(){try{
    var S=HX.hhDetail.ensure(G), H=HX.hh.ensure(G), myProv=(HX.hhChain.playerProvName(G)||H.sel), pack=H.prov[myProv];
    var h0=null; (pack?pack.samples:[]).forEach(function(h){if(!h0&&h.members[0])h0=h;});
    if(!h0) return {err:'no sample in '+myProv};
    var P=HX.hhDetail.profile(G,h0.id,0), S2=S; S2.lastYm=G.year*12+G.month-1;
    var pet0=G.local.petition, origMood=P.mood; P.mood=2;
    var r=HX.hhDetail.tickMonth(G,false);
    var pet1=G.local.petition;
    return {dp:r.petitionDelta, petDiff:Math.round((pet1-pet0)*10)/10, hardN:r.hardN, mood:P.mood, provMatch:h0.prov===myProv||!pack};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("C4 心情跌到谷底的成员（本人辖区）在月度结算里把本级真实信访压力推高，且回写数与结算差对得上",
    c4 && c4.dp > 0 && Math.abs(c4.petDiff - c4.dp) <= 0.11, c4);

  /* D1 谈心解锁心里话：解锁前不见真心话，解锁后弹层显示；同月冷却 */
  const d1 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), pack=H.prov[window._pf.sel], h=pack.samples[3]||pack.samples[0], idx=h.members.length-1;
    var P=HX.hhDetail.profile(G,h.id,idx); G.energy=90;
    HX.hhDetail.openMember(h.id,idx);
    var t0=document.getElementById('hxHhDetailOv').textContent, innerBefore=P.inner;
    var r1=HX.hhDetail.talkTo(G,h.id,idx), r2=HX.hhDetail.talkTo(G,h.id,idx);
    HX.hhDetail.refreshDom();
    var t1=document.getElementById('hxHhDetailOv').textContent;
    return {hideBefore:!P.unlocked?false:(t0.indexOf(P.inner)<0||!innerBefore), r1ok:r1.ok, unlocked:P.unlocked,
      inPage:t1.indexOf(P.inner)>=0&&P.inner.length>10, cool:r2.ok===false, bondUp:P.bond>50, labelBefore:t0.indexOf('掏心窝子')>=0};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D1 坐下聊聊：未解锁只见模糊客套、聊过解锁真心话并写进档案页，同月不可连刷",
    d1 && d1.hideBefore && d1.r1ok && d1.unlocked && d1.inPage && d1.cool && d1.labelBefore, d1);

  /* D2 私下贴补家用：私人扣 1500、进当月流水与个人私房钱、force 重算同月不丢不重复 */
  const d2 = await page.eval(`(function(){try{
    var H=HX.hh.ensure(G), pack=H.prov[window._pf.sel], h=pack.samples[4]||pack.samples[0], idx=1<h.members.length?1:0;
    var P=HX.hhDetail.profile(G,h.id,idx), W=HX.wealth.ensure(G); W.demand=30000; G.energy=90;
    HX.hhDetail.tickMonth(G,true); // 保证当月已有标准流水
    var s0=P.stash, d0=W.demand, inc0=P.mInc, net0=P.net;
    var r=HX.hhDetail.giftCash(G,h.id,idx), s1=P.stash, d1=W.demand;
    HX.hhDetail.tickMonth(G,true); var s2=P.stash, m1=P.mInc;
    return {ok:r.ok, dCost:Math.round(d0-d1), dStash:s1-s0, incAdded:P.mInc>=inc0+1500||m1>=inc0+1500-1, stableAfterTick:s2===s1,
      eq:(P.stash-P.stash0)===P.sumNet};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("D2 私下贴补：私人存款减 1500、个人私房钱与当月流水同步加 1500，重算当月账后依然守恒",
    d2 && d2.ok && d2.dCost === 1500 && d2.dStash === 1500 && d2.stableAfterTick && d2.eq, d2);

  /* E1 居民家庭屏入口按钮注入 + 群体诉求面板跳转按钮 + 桌面弹层 */
  const e1 = await page.eval(`(function(){try{
    HX.hhDetail.closeDom(); HX.hhDetail.ensureWrap();
    var H=HX.hh.ensure(G), sel=window._pf.sel; H.sel=sel;
    G.screen='hh';
    var html=HX.hh.screenHtml(), pack=H.prov[sel];
    var totalM=pack.samples.reduce(function(a,h){return a+(h.members?h.members.length:0);},0);
    var bCount=(html.match(/class="hhd-mbtn"/g)||[]).length;
    HX.hhDetail.openMember(window._pf.hid,0);
    var txt=document.getElementById('hxHhDetailOv').textContent;
    return {hasGate:html.indexOf('class="hhd-gate"')>=0, bCount:bCount, totalM:totalM,
      hasGrpLink:txt.indexOf('去看「')>=0&&txt.indexOf('群体诉求')>=0, hasFootGrp:!!document.querySelector('#hxHhDetailOv .hhd-to-grp')};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("E1 居民家庭屏出「点人看个人档案」入口（每成员一枚按钮），档案页含跳转对应群体诉求博弈面板入口",
    e1 && e1.hasGate && e1.bCount === e1.totalM && e1.hasGrpLink && e1.hasFootGrp, e1);

  /* E2 390 窄屏弹层不横溢、按钮在 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("new Promise(r=>setTimeout(r,400))");
  const e2 = await page.eval(`(function(){try{
    var ov=document.getElementById('hxHhDetailOv'), box=ov&&ov.querySelector('.hhd-box');
    if(!box)return {err:'no box'};
    var r=box.getBoundingClientRect(), btn=box.querySelector('.hhd-b-ref');
    return {l:Math.round(r.left), right:Math.round(r.right), sw:document.documentElement.scrollWidth, ovSw:ov.scrollWidth,
      btnW:btn?btn.getBoundingClientRect().width:0, close:!!box.querySelector('.hhd-close')};
  }catch(e){return {err:String(e)};}})()`);
  ok("E2 390 窄屏下个人档案弹层整体在视口内、无横向溢出、操作按钮与关闭按钮可点",
    e2 && e2.l >= -1 && e2.right <= 391 && e2.sw <= 391 && e2.ovSw <= 391 && e2.btnW > 60 && e2.close, e2);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("new Promise(r=>setTimeout(r,200))");

  /* E3 存读档保留个人档案数据 */
  const e3 = await page.eval(`(function(){try{
    var k=window._pf.hid+'#m0', P0=G.hhDetail.people[k], snap={stash:P0.stash, nLed:P0.led.length, nM:P0.miles.length, agePlus:P0.agePlus};
    window._pfSnap=snap;
    manualSave(); G=null; location.hash='#/start'; continueGame(); return true;
  }catch(e){return {err:String(e)};}})()`);
  await page.waitFor("G && window.HX && HX.hhDetail && G.hhDetail && G.hhDetail.people && G.hhDetail.people[Object.keys(G.hhDetail.people)[0]]");
  const e3b = await page.eval(`(function(){try{
    var k=window._pfSnap? (G.hhDetail.people['hh:'+ (G.hh.sel||'') +':0#m0']? Object.keys(G.hhDetail.people).filter(function(x){return x.slice(-3)==='#m0';})[0]||Object.keys(G.hhDetail.people)[0] : Object.keys(G.hhDetail.people)[0]) : Object.keys(G.hhDetail.people)[0];
    var s0=window._pfSnap||{}, matched=false;
    Object.keys(G.hhDetail.people).forEach(function(kk){var p=G.hhDetail.people[kk]; if(p.stash===s0.stash&&p.led.length===s0.nLed&&p.miles.length===s0.nM)matched=true;});
    var S=HX.hhDetail.ensure(G), cyc=true; try{JSON.stringify(G);}catch(e){cyc=false;}
    return {cnt:Object.keys(G.hhDetail.people).length, matched:matched, cyc:cyc};
  }catch(e){return {err:String(e)};}})()`);
  ok("E3 存档再读档后个人档案（私房钱、流水、心路条数）完整保留、无循环引用",
    e3b && e3b.cnt > 0 && e3b.matched && e3b.cyc, e3b);

  /* F1 版本与公告 */
  const f1 = await page.eval(`(function(){var p=PATCHNOTES.filter(function(x){return x.v==="0.93.30";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {ver:GAME_VERSION, v:p.v, name:p.name, full:txt.indexOf('个人档案')>=0&&txt.indexOf('私房钱')>=0&&txt.indexOf('群体')>=0, bad:bad.length};})()`);
  ok("F1 版本 >=0.93.30、PATCHNOTES「人家」条目口径完整且无现实专名", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(f1.ver) && f1.v === "0.93.30" && f1.name === "人家" && f1.full && f1.bad === 0, f1);

  const errs = (page.errors || []).filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("F2 全程无脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-personfile " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
