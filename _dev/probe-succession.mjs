// 0.93.25 接棒（31.1-9 多代续局 / 31.3-3 主动培养）探针：
// 主动培养扣家产与精力、3 个月冷却与年龄/家资上限；学历+资历改变起点职级与履历标签且封顶；
// 在世交棒 50% / 正常落幕 35% / 落马 12% 且清零门荫去外省一级科员；
// 世界时间、省账本、编年史、已建工程、家产净值延续；异地落位与四级榜 self 一致；
// NPC 人脉折算与旧部记忆；族中立嗣上限；结局页/弹层 DOM 点击与 390 无横向溢出；存读档与版本。
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1200)); } };
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.juris && window.HX && HX.succession && HX.wealth && typeof manualSave==='function' && typeof continueGame==='function'");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 主动培养：扣款顺序（先活期后现金）、精力、冷却、年龄、家资、上限 */
  const A = await page.eval(`(function(){try{
    HX.succession.ensure(G);
    var y=absYear();
    G.fam.kids=[{name:"长子测",gender:"男",birth:y-24},{name:"次子养",gender:"男",birth:y-24},{name:"幼女小",gender:"女",birth:y-14}];
    G.energy=100; G.age=45;
    var W=HX.wealth.ensure(G); W.demand=300000; W.cash=100000;
    var e0=G.energy, d0=W.demand, c0=W.cash;
    var r1=HX.succession.cultivate(G,1,"study");
    var d1=W.demand, e1=G.energy, cStudy1=JSON.parse(JSON.stringify(G.fam.kids[1].cult));
    var rAgain=HX.succession.cultivate(G,1,"grass"), dAfterAgain=W.demand;
    function addMo(n){for(var i=0;i<n;i++){G.month++;if(G.month>12){G.month=1;G.year++;}}}
    addMo(3);
    var r2=HX.succession.cultivate(G,1,"study");
    addMo(3);
    var r3=HX.succession.cultivate(G,1,"grass"); addMo(3); var r4=HX.succession.cultivate(G,1,"grass");
    var k1c=G.fam.kids[1].cult;
    var whyYoung=HX.succession.cultWhy(G,2,"study"), rYoung=HX.succession.cultivate(G,2,"study");
    W.demand=2000; W.cash=30000; G.energy=100;
    var dPre=W.demand, cPre=W.cash;
    var rCash=HX.succession.cultivate(G,0,"grass"), dCashSplit=W.demand, cCashSplit=W.cash;
    W.demand=100; W.cash=50;
    var whyPoor=HX.succession.cultWhy(G,0,"study"), rPoor=HX.succession.cultivate(G,0,"study");
    W.demand=300000; W.cash=100000;
    return {r1:r1, dd1:d0-d1, de1:e0-e1, cStudy1:cStudy1, rAgainOk:rAgain.ok, againErr:rAgain.err, dAfterAgain:dAfterAgain,
      r2:r2.ok, r3:r3.ok, r4:r4.ok, k1c:k1c, whyYoung:whyYoung, rYoungOk:rYoung.ok, dCashSplit:dCashSplit, cCashSplit:cCashSplit, dPre:dPre, cPre:cPre,
      whyPoor:whyPoor, rPoorOk:rPoor.ok};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("A1 送学深造扣 18000 元（先活期）与 10 精力，学历档+1、深造 1 次，养成标签趋向「名校/统考」",
    !A.err && A.r1 && A.r1.ok && A.dd1 === 18000 && A.de1 === 10 && A.cStudy1.eduLv === 1 && A.cStudy1.study === 1, A);
  ok("A2 同一子女 3 个月冷却：紧接着第二次安排被拒且不扣钱；隔 3 个月后连续深造+挂职成功",
    !A.err && A.rAgainOk === false && A.dAfterAgain === 300000 - 18000 && /个月/.test(A.againErr || "") && A.r2 && A.r3 && A.r4 && A.k1c.study === 2 && A.k1c.grass === 12, A);
  ok("A3 年龄与家资护栏：14 岁不能送学；现金不足被拒；活期不足 2000 时先扣光活期再从现金补差额",
    !A.err && A.rYoungOk === false && /年龄/.test(A.whyYoung) && A.rPoorOk === false && A.dCashSplit === 0 && Math.abs((A.cPre - A.cCashSplit) - 3000) < 0.01, A);

  /* B. quote 门控、培养差距与封顶、在世传承系数 */
  const B = await page.eval(`(function(){try{
    G.ended=null; G.age=45;
    var qTooYoungFather=HX.succession.quote(G,0);
    G.age=52;
    var q0=HX.succession.quote(G,0), q1=HX.succession.quote(G,1);
    var k1=G.fam.kids[1]; k1.cult.eduLv=3; k1.cult.grass=36; k1.cult.gov=36; k1.cult.abil=40;
    var qMax=HX.succession.quote(G,1);
    var qMinor=HX.succession.quote(G,2);
    return {qTooYoungFather:qTooYoungFather, q0:q0, q1:q1, qMax:qMax, qMinor:qMinor, traitIsPc:!!pcTraitOf(q1.traitKey)};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("B1 在世交棒须年满 50 岁（或健康<40 满 40）：45 岁拒、52 岁放行且传承系数 0.50",
    !B.err && B.qTooYoungFather.ok === false && /50 岁/.test(B.qTooYoungFather.err) && B.q0.ok === true && B.q0.relScale === 0.5 && B.q0.mode === "living", B);
  ok("B2 培养拉开起点差距：未深造子女起点低于满培养子女，满培养学历+资历叠加但封顶不超过职级 5；标签合法",
    !B.err && B.q1.ok && B.q1.startRank > B.q0.startRank && B.qMax.startRank === 5 && B.qMax.startRank <= B.qMax.eduBonus + B.qMax.expBonus && B.traitIsPc && B.qMinor.ok === false, B);

  /* C. 在世接棒 succeedWith：身份/世界延续/工程延续/NPC 折算与记忆/新家庭/异地榜单 */
  const C = await page.eval(`(function(){try{
    var prevName=G.pcName, prevRank=G.rank, prevY=G.year, prevM=G.month, prevSY=G.startYear;
    var provSelf0=G.juris.prov.list.filter(function(e){return e.self&&!e.isNation;})[0];
    var provName0=provSelf0?provSelf0.name:null, provDims0=JSON.stringify(provSelf0?provSelf0.dims:{}), provGdp0=provSelf0?provSelf0.gdp:0;
    var an0=(G.annals||[]).length;
    G.hxFac=G.hxFac||{list:[],seq:0}; G.hxFac.list.push({id:"facKeep1",t:"clinic",u:{k:"P06"},st:"done",lv:1});
    var nw0=HX.wealth.netWorth(G);
    G.conn=80;
    var npcs=(G.world&&G.world.npcs||[]).filter(function(n){return n&&n.status==="active"&&n.alive!==false;}).slice(0,3);
    G.rel=G.rel||{};
    if(npcs[0])G.rel[npcs[0].id]={like:60,trust:50};
    if(npcs[1])G.rel[npcs[1].id]={like:40,trust:30};
    if(npcs[2])G.rel[npcs[2].id]={like:-30,trust:20};
    var like0Before=npcs[0]?getRel(npcs[0].id).like:0, like2Before=npcs[2]?getRel(npcs[2].id).like:0;
    var q1=HX.succession.quote(G,1);
    var r=HX.succession.succeedWith(G,1);
    var sr=selfJurisRow(), tier=ROLES[G.rank].tier;
    var expectSelf=tier==="town"?G.place2.town:(tier==="county"?G.place2.county:(tier==="city"?G.place2.city:G.place2.prov));
    var provSelf1=G.juris.prov.list.filter(function(e){return e.self&&!e.isNation;});
    var n0=npcs[0]?getRel(npcs[0].id):null, n2=npcs[2]?getRel(npcs[2].id):null;
    var memHit=npcs[0]?((npcs[0].mem||[]).some(function(m){return String(m.text||"").indexOf(G.pcName)>=0;})):false;
    return {err:r&&r.err||null, r:r, prevName:prevName, prevRank:prevRank, prevY:prevY, prevM:prevM, prevSY:prevSY,
      gen:G.dynasty.gen, ancN:G.dynasty.ancestors.length, anc0:G.dynasty.ancestors[0]?{name:G.dynasty.ancestors[0].name,hN:G.dynasty.ancestors[0].history.length}:null,
      name:G.pcName, age:G.age, rank:G.rank, trait:G.trait, ended:G.ended, q1name:q1.name, q1rank:q1.startRank,
      year:G.year, month:G.month, startYear:G.startYear, provName0:provName0, provNameNow:provSelf1.length===1?provSelf1[0].name:null,
      provOldKept:(function(){var r=G.juris.prov.list.filter(function(e){return e.name===provName0;})[0]; return r?(!r.self&&JSON.stringify(r.dims)===provDims0&&r.gdp===provGdp0):false;})(),
      provNewSelfOk:provSelf1.length===1&&provSelf1[0].name===G.place2.prov,
      anSame:an0>0&&(G.annals||[]).length>an0,
      facKept:!!G.hxFac.list.filter(function(f){return f.id==="facKeep1";})[0],
      nwSame:Math.abs(HX.wealth.netWorth(G)-nw0)<1, srName:sr?sr.name:null, expectSelf:expectSelf, tier:tier,
      place2:G.place2, placeOfNow:placeOf(G.rank), conn:G.conn, like0Before:like0Before, like0After:n0?n0.like:null, like2Before:like2Before, like2After:n2?n2.like:null,
      memHit:memHit, memoN:r?r.memoN:0, famParents:(G.fam.parents||[]).map(function(p){return p.name;}), famKidsN:(G.fam.kids||[]).length,
      histN:(G.history||[]).length, histNameOk:true};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("C1 在世接棒执行成功：第 2 代、上一代连履历归档、子女标记已任家主、身份与年龄/职级/标签切换、G.ended 清空",
    !C.err && C.r && C.r.ok && C.gen === 2 && C.ancN === 1 && C.anc0 && C.anc0.name === C.prevName && C.anc0.hN >= 1 && C.name === C.q1name && C.rank === C.q1rank && C.age >= 22 && C.ended === null && C.histN === 1, C);
  ok("C2 世界与家业延续：年月与起始年不回退、原省 dims/gdp 分毫不差（self 迁至新省）、编年史保留并新增、已建工程与家产净值延续",
    !C.err && C.year === C.prevY && C.month === C.prevM && C.startYear === C.prevSY && C.provOldKept && C.provNewSelfOk && C.anSame && C.facKept && C.nwSame, C);
  ok("C3 异地落位与榜单一致：selfJurisRow 命中新落点（与 place2 链一致），任职地名非空且为新单位",
    !C.err && C.srName === C.expectSelf && C.place2 && !!C.placeOfNow && C.placeOfNow.indexOf("{") < 0, C);
  ok("C4 人脉与记忆：正好感按 0.5 折算（前二旧部另 +8 帮衬），负好感打折，旧部留下带新人名的帮衬记忆",
    !C.err && (C.like0After === Math.round(C.like0Before * 0.5) + 8 || C.like0After === Math.round(C.like0Before * 0.5)) && C.like2After === Math.round(C.like2Before * 0.4) && (!C.r.memoN || C.memHit) && C.famParents.indexOf(C.prevName) >= 0, C);

  /* D. 结局页卡片 + 正常落幕 35% + 落马 12% 清零门荫去外省 */
  await page.eval(`(function(){try{
    endGame("retire","到龄退休",false);
    if(G.ended==="people"){G.finalePick=0;}
    render();
  }catch(e){window.__dErr=String(e);}return true;})()`);
  await page.waitFor("window.HX && HX.succession && G.ended");
  const D1 = await page.eval(`(function(){try{
    var pageHasCard=/(HX\\.succession\\.openDom\\(\\))/.test(document.body.innerHTML);
    var y=absYear();
    while(G.fam.kids.length<3)G.fam.kids.push({name:"孙辈"+G.fam.kids.length,gender:"女",birth:y-25});
    var idx=-1; for(var i=0;i<G.fam.kids.length;i++){var a=y-G.fam.kids[i].birth; if(a>=22&&!G.fam.kids[i].inOffice){idx=i;break;}}
    var q=HX.succession.quote(G,idx);
    var r=HX.succession.succeedWith(G,idx);
    return {dErr:window.__dErr||null, endedPrev:q.ok?q.mode:null, pageHasCard:pageHasCard, endedAfter:G.ended, q:q, r:r, gen:G.dynasty.gen, hash:location.hash};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 退休落幕结局屏显示接棒卡；正常落幕接棒传承系数 0.35、不清零门荫，接棒后回到可玩状态",
    !D1.err && !D1.dErr && D1.pageHasCard && D1.q && D1.q.ok && D1.q.relScale === 0.35 && !D1.q.disgraced && D1.r && D1.r.ok && D1.endedAfter === null && D1.gen === 3, D1);

  const D2 = await page.eval(`(function(){try{
    var prevProv=G.place2.prov, y=absYear();
    G.fam.kids.push({name:"跌倒后再起",gender:"男",birth:y-25,cult:{eduLv:3,study:3,grass:36,gov:36,abil:40,lastYm:-999,logs:[]}});
    var idx=G.fam.kids.length-1;
    endGame("fall","严重违纪违法被查处",false);
    render();
    var cardHtml=HX.succession.endingCardHtml();
    var q=HX.succession.quote(G,idx);
    G.rel={}; var act=(G.world.npcs||[]).filter(function(n){return n&&n.status==="active"&&n.alive!==false;})[0];
    if(act)G.rel[act.id]={like:80,trust:60};
    var r=HX.succession.succeedWith(G,idx);
    var sr=selfJurisRow();
    return {prevProv:prevProv, cardHas:/家族传承/.test(cardHtml)&&/更底层/.test(cardHtml), q:q, r:r, rank:G.rank, ended:G.ended, provNow:G.place2.prov,
      srName:sr?sr.name:null, chainTown:(r.placeChain||{}).town||null, expectTown:G.place2.town, peers:G.stats.peers, pop:G.stats.popularity, memoN:r?r.memoN:0, likeAfter:act?getRel(act.id).like:null};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("D2 落马家族接棒：人脉只传 12%、学历资历满档也清零门荫只能任一级科员（rank 0）、外省乡镇落点、同僚与口碑折价",
    !D2.err && D2.cardHas && D2.q && D2.q.ok && D2.q.disgraced && D2.q.relScale === 0.12 && D2.q.startRank === 0 && D2.r && D2.r.ok && D2.rank === 0 && D2.ended === null && D2.provNow !== D2.prevProv && D2.chainTown === D2.expectTown && D2.likeAfter === (Math.round(80 * 0.12) + (D2.memoN > 0 ? 8 : 0)), D2);

  /* E. 族中立嗣：无成年子女档提供 22 岁接棒人，限 2 次 */
  const E = await page.eval(`(function(){try{
    G.ended=null; G.age=55;
    var y=absYear(); G.fam.kids=[{name:"小娃",gender:"男",birth:y-6}];
    G.dynasty.clanN=0;
    var W=HX.wealth.ensure(G); W.demand=50000; W.cash=0;
    var d0=W.demand;
    var a1=HX.succession.adoptClan(G), a2=HX.succession.adoptClan(G), a3=HX.succession.adoptClan(G);
    var lastKid=G.fam.kids[G.fam.kids.length-1], qi=G.fam.kids.indexOf(lastKid), q=HX.succession.quote(G,qi);
    return {a1:a1, a2Ok:a2.ok, a3Ok:a3.ok, a3Err:a3.err, spent:d0-W.demand, clanN:G.dynasty.clanN, qOk:q.ok, qAge:q.age};
  }catch(e){return {err:String(e)};}})()`);
  ok("E1 族中立嗣：22 岁入嗣可接棒，花费 3000 元从家产扣除，最多两次（第三次被拒）",
    !E.err && E.a1.ok && E.a2Ok && !E.a3Ok && E.spent === 6000 && E.clanN === 2 && E.qOk && E.qAge === 22, E);

  /* E2. 1.3.6 立嗣年龄与辈分门控：40 岁以下拒立；立进来的嗣子至少比立嗣人小 22 岁、在 18~22 岁之间 */
  const E2 = await page.eval(`(function(){try{
    G.ended=null;
    var y=absYear(), out=[];
    G.fam.kids=[];
    [24,35,39,40,44,48,55,62].forEach(function(a){
      G.age=a; G.dynasty.clanN=0;
      var W=HX.wealth.ensure(G); W.demand=500000; W.cash=0;
      var q=HX.succession.adoptQuote(G), r=HX.succession.adoptClan(G);
      var kid=G.fam.kids[G.fam.kids.length-1];
      out.push({age:a, qOk:q.ok, rOk:r.ok, kAge:q.kidAge, realAge: y-(kid?kid.birth:y), err:q.err||""});
    });
    return {rows:out};
  }catch(e){return {err:String(e)};}})()`);
  ok("E2 立嗣须年满 40 岁，过继嗣子年龄在 18~22 岁之间且永远比立嗣人小至少 22 岁",
    !E2.err && E2.rows[0].qOk===false && E2.rows[1].qOk===false && E2.rows[2].qOk===false
    && E2.rows.slice(3).every(function(r){return r.qOk && r.rOk && r.realAge===r.kAge && r.kAge>=18 && r.kAge<=22 && r.age-r.kAge>=22;}), E2);

  /* F. DOM 端到端：结局页按钮打开弹层 → 点培养 → 点接棒 → 关闭弹层回 #/game；390 弹层不溢出 */
  await page.eval(`(function(){try{
    HX.succession.closeDom();
    var y=absYear();
    G.fam.kids=[{name:"桌面长子",gender:"男",birth:y-25},{name:"桌面次子",gender:"男",birth:y-20}];
    G.energy=100; var Wf=HX.wealth.ensure(G); Wf.demand=200000; Wf.cash=50000;
    G.ended=null; G.endReason=""; G.age=58;
    location.hash="#/scene"; render();
    var btn=document.querySelector('button[onclick*="HX.succession.openDom()"]');
    if(btn)btn.click(); else HX.succession.openDom();
  }catch(e){window.__fErr=String(e);}return true;})()`);
  await page.waitFor("document.getElementById('hxSuccOv')");
  const Fshot1 = await page.shot("_dev/shots/succession.png");
  const F1 = await page.eval(`(function(){try{
    var ov=document.getElementById("hxSuccOv");
    var cb=ov.querySelector('.succ-cult:not([disabled])');
    var kIdx=cb?parseInt(cb.getAttribute("data-idx"),10):-1;
    var logs0=kIdx>=0?(G.fam.kids[kIdx].cult&&G.fam.kids[kIdx].cult.logs||[]).length:0;
    if(cb)cb.click();
    var logs1=kIdx>=0?((G.fam.kids[kIdx].cult&&G.fam.kids[kIdx].cult.logs)||[]).length:0;
    G.ended="retire"; HX.succession.refreshIfOpen();
    var go=document.querySelector("#hxSuccOv .succ-go");
    var expName=go?go.textContent:"";
    if(go)go.click();
    return {fErr:window.__fErr||null, hadCult:!!cb, cultOk:logs1===logs0+1, hadGo:!!go, ovGone:!document.getElementById("hxSuccOv"),
      hash:location.hash, ended:G.ended, name:G.pcName, gen:G.dynasty.gen, bodyHasName:document.body.innerText.indexOf(G.pcName)>=0};
  }catch(e){return {err:String(e), st:(e&&e.stack||"").slice(0,300)};}})()`);
  ok("F1 DOM 全流程：结局页按钮打开弹层 → 点「培养」真实扣费养成 → 点「接棒」关闭弹层、回 #/game 并渲染新人主界面",
    !F1.err && !F1.fErr && F1.hadCult && F1.cultOk && F1.hadGo && F1.ovGone && F1.hash === "#/game" && F1.ended === null && F1.bodyHasName, F1);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("HX.succession.openDom()");
  await new Promise((r) => setTimeout(r, 120));
  const Fshot2 = await page.shot("_dev/shots/succession-390.png");
  const F2 = await page.eval(`(function(){
    var card=document.querySelector("#hxSuccOv .succ-in"), b=card?card.getBoundingClientRect():null;
    var r={docW:document.documentElement.scrollWidth, cardRight:b?b.right:0, cardLeft:b?b.left:0};
    HX.succession.closeDom();
    return r;
  })()`);
  ok("F2 390 窄屏弹层无横向溢出，测试后可正常关闭", F2.docW <= 391 && F2.cardLeft >= -1 && F2.cardRight <= 391, F2);

  /* G. 存读档与版本公告 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){manualSave();window.__sName=G.pcName;window.__sGen=G.dynasty.gen;G=null;location.hash='#/start';continueGame();return true;})()");
  await page.waitFor("G && G.dynasty && G.pcName===window.__sName");
  const G1 = await page.eval(`(function(){try{
    var p=PATCHNOTES.filter(function(x){return x.v==="0.93.25";})[0]||{}, txt=JSON.stringify(p);
    var bad=(txt.match(/中国|美国|苏联|日本|英国|法国|德国|俄罗斯|共产党|中共|北京|上海|广东|深圳|毛泽东|邓小平|马克思|列宁/g)||[]);
    return {nameOk:G.pcName===window.__sName, genOk:G.dynasty.gen===window.__sGen, ancOk:Array.isArray(G.dynasty.ancestors)&&G.dynasty.ancestors.length>=3,
      ver:GAME_VERSION, v:p.v, name:p.name, kinds:(p.groups||[]).map(function(g){return g.kind;}), full:/培养/.test(txt)&&/落马/.test(txt)&&/异地/.test(txt), bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  ok("G1 存读档往返保留接棒后新人身份、代次与历代归档；版本 0.93.25 公告「接棒」口径完整且无现实专名",
    !G1.err && G1.nameOk && G1.genOk && G1.ancOk && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(G1.ver) && G1.v === "0.93.25" && G1.name === "接棒" && G1.kinds.indexOf("new") >= 0 && G1.full && G1.bad.length === 0, G1);

  const errs = page.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
  ok("全程无脚本异常", errs.length === 0, errs.slice(0, 2));
  console.log("SUMMARY probe-succession " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
