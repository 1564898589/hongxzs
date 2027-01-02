// probe-npc-layers.mjs —— NPC 分层改造验收：五级确定性生成 / 活跃池上限与冷归档 / UI 去全局总数 / 月度跨年快进性能 / 存档往返
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("typeof startGame==='function' && !!document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',777001,'P06');G.queue=[];return true;})()");

  // 1) 初始化与结构
  const init = await page.eval(`(function(){
    var S=HX.seats;
    return {
      has:S&&typeof S.ensureSeatNpc==='function'&&typeof S.degradeCold==='function'&&typeof S.yearTick==='function',
      cap:G.world.npcCap, cold:!!G.world.coldArchive, ledger:!!(G.civicSeats&&G.civicSeats.map),
      npcs:G.world.npcs.length, flags:S?S.selfTest():['no-seats']
    };
  })()`);
  rec("N1 席位层初始化：civicSeats 账本 / npcCap=600 / coldArchive 就绪，自检无异常",
    init.has && init.cap === 600 && init.cold && init.ledger && Array.isArray(init.flags) && init.flags.length === 0,
    { cap: init.cap, npcs: init.npcs, flags: init.flags });

  // 2) 五级确定性生成：同地同任期同人、异地不同人、不同任期不同人
  const det = await page.eval(`(function(){
    var S=HX.seats, out={};
    function gen(tier, code, post, y){ var p=S.ensureSeatNpc(G, tier, code, post, y); return p?{id:p.id,name:p.name,tier:p.tier,seatTier:p.seatTier,title:p.title,place:p.place,age:p.age,probity:p.probity,risk:p.risk,bio:p.bio,posts:p.posts?p.posts.length:0,mem:p.mem?p.mem.length:-1,seatKey:p.seatKey,term:p.seatTerm}:null; }
    out.p1=gen('prov','P06','省委书记',2027);
    out.p1b=gen('prov','P06','省委书记',2027);
    out.p2=gen('prov','P07','省委书记',2027);
    out.p3=gen('prov','P06','省委书记',2032);
    out.c1=gen('county','P06C01K01','县长',2027);
    out.c2=gen('county','P06C01K02','县长',2027);
    out.t1=gen('town','P06C01K01T01','镇长',2027);
    out.t2=gen('town','P06C01K01T02','镇长',2027);
    out.v1=gen('village','P06C01K01T01V01','村主任',2027);
    out.v2=gen('village','P06C01K01T01V02','村主任',2027);
    out.global=ensureSeatNpc('P06C01K01T01','s:town:P06C01K01T01:镇长',2027);
    out.mat=materializeNpc('P06C01K01T01','镇长',2027);
    out.term1=S.termStartOf('town',2027); out.term2=S.termStartOf('town',2032);
    return out;
  })()`);
  const okDet = det.p1 && det.p1b && det.p1.id === det.p1b.id && det.p1.name === det.p1b.name
    && det.p2 && det.p2.id !== det.p1.id && det.p2.name !== det.p1.name
    && det.p3 && det.p3.id !== det.p1.id
    && det.c1 && det.c2 && det.c1.id !== det.c2.id
    && det.t1 && det.t2 && det.t1.id !== det.t2.id
    && det.v1 && det.v2 && det.v1.id !== det.v2.id
    && det.global && det.global.id === det.t1.id && det.mat && det.mat.id === det.t1.id
    && det.p1.bio && det.p1.posts === 1 && det.p1.mem === 0;
  rec("N2 五级席位确定性生成：同地同任期同人、异地不同人、不同任期不同人；简履历 bio/posts 先合成、mem 留空；全局接口与席位键一致",
    okDet, { p1: det.p1 && { id: det.p1.id, name: det.p1.name, term: det.p1.term }, p2: det.p2 && det.p2.name, p3: det.p3 && det.p3.term, t1: det.t1 && det.t1.name, t2: det.t2 && det.t2.name, v1: det.v1 && det.v1.name, v2: det.v2 && det.v2.name });

  // 3) 席位账本字段与聚合账（29,226 乡镇 / 365,508 村不物化）
  const agg = await page.eval(`(function(){
    var S=HX.seats, L=G.civicSeats, keys=Object.keys(L.map), row=L.map[Object.keys(L.map).filter(function(k){return k.indexOf('s:town:')===0;})[0]];
    var a=S.civicAggTick(G);
    var t0=performance.now();
    for(var i=0;i<20;i++) S.yearTick(G);
    var dt=performance.now()-t0;
    return { keys:keys.length, row:row?{tier:row.tier,code:row.code,post:row.post,term:row.term,holderRef:!!row.holderRef,vacant:row.vacant,agg:row.agg,assess:row.agg&&row.agg.assess}:null,
      aggTown:a&&a.tiers&&a.tiers.town, aggVillage:a&&a.tiers&&a.tiers.village, ms20:Math.round(dt), npcs:G.world.npcs.length };
  })()`);
  rec("N3 稀疏席位账本字段齐备（席位ID/层级/地区码/任期/持有人/空缺/操守能力风险/考核），基层只记聚合账且 yearTick 为 O(1)",
    agg.row && agg.row.holderRef && agg.row.term && agg.row.agg && agg.row.agg.probity >= 0 && agg.row.assess
    && agg.aggTown && agg.aggTown.seats === 29226 && agg.aggVillage && agg.aggVillage.seats === 365508
    && agg.ms20 < 800 && agg.keys < 200,
    { row: agg.row && { tier: agg.row.tier, post: agg.row.post, term: agg.row.term, assess: agg.row.assess }, town: agg.aggTown, village: agg.aggVillage, ms20: agg.ms20, ledgerKeys: agg.keys });

  // 4) 活跃池上限与冷归档：降级 / findNpc 回查 / 关系边保留 / 再访问还原
  const cold = await page.eval(`(function(){
    var S=HX.seats, W=G.world;
    var oldCap=W.npcCap; S.setCap(G, 300);
    var orig=W.npcs.length;
    // 先制造一批非保护、长期无互动的普通干部
    for(var i=0;i<60;i++){
      var p=makePerson(new RNG(G.seed+9000+i), {id:'probe_cold_'+i, tier:(i%2?'town':'county'), title:(i%2?'副镇长':'副县长'), place:W_PLACE.town, level:(i%2?0:1)});
      p.jur=W_PLACE.town; p.touchYear=0; W.npcs.push(p);
    }
    var before=W.npcs.length;
    // 指定一个必被降级的普通干部：建立关系边与好感，验证引用不丢
    var target=W.npcs.filter(function(x){return x.id==='probe_cold_1';})[0]||W.npcs[W.npcs.length-1];
    target.touchYear=-5; target.pinned=0; target.close=false;
    G.rel[target.id]={like:5,trust:30,favor:0,fear:0,interact:0,known:0,cSeen:[],cSaid:0};
    W.bonds.push({a:'pc',b:target.id,type:'colleague',w:0.4});
    var moved=S.degradeCold(G);
    var after=W.npcs.length, snap=W.coldArchive[target.id]||null;
    var inPool=W.npcs.some(function(x){return x.id===target.id;});
    var found=findNpc(target.id);
    var relKept=!!G.rel[target.id];
    var bondKept=W.bonds.some(function(b){return b.b===target.id;});
    // 还原前先恢复上限
    S.setCap(G, oldCap);
    var rev=S.revive(G, target.id);
    var inPool2=W.npcs.some(function(x){return x.id===target.id;});
    var coldGone=!W.coldArchive[target.id];
    return { orig:orig, before:before, after:after, cap:300, moved:moved, snap:snap?{name:snap.name,title:snap.title,seatKey:snap.seatKey||'',bioLen:(snap.bio||'').length}:null,
      inPool:inPool, found:!!found, relKept:relKept, bondKept:bondKept, rev:!!rev, inPool2:inPool2, coldGone:coldGone, coldN:Object.keys(W.coldArchive).length, capBack:W.npcCap };
  })()`);
  rec("N4 活跃池超限降级冷归档：npcs 压回上限、快照精简、findNpc 透明回查、G.rel 与 bonds 引用保留、再访问可还原",
    cold.after <= 300 && cold.moved > 0 && cold.snap && cold.snap.name && cold.found && cold.relKept && cold.bondKept
    && cold.rev && cold.inPool2 && cold.coldGone && cold.capBack === 600,
    { before: cold.before, after: cold.after, moved: cold.moved, snap: cold.snap, found: cold.found, relKept: cold.relKept, bondKept: cold.bondKept, inPool2: cold.inPool2, coldN: cold.coldN });

  // 5) 存档往返：coldArchive / civicSeats 可存可读，且存档不膨胀
  const rt = await page.eval(`(function(){
    var txt=grabSaveText(G)||'';
    var o=JSON.parse(txt);
    try{ if(typeof inflateSave==='function') inflateSave(o); }catch(e){}
    var hasLedger=!!(o.civicSeats&&o.civicSeats.map), hasCold=!!(o.world&&o.world.coldArchive);
    var led=Object.keys(G.civicSeats.map).length, coldN=Object.keys(G.world.coldArchive||{}).length;
    // 用同档再序列化一次验证确定性（同档两次写盘一致）
    var txt2=grabSaveText(G)||'';
    var npcsO=(o.world&&Array.isArray(o.world.npcs))?o.world.npcs.length:-1;
    return { len:txt.length, hasLedger:hasLedger, hasCold:hasCold, led:led, coldN:coldN, same:txt===txt2, npcs:npcsO, cap:o.world?o.world.npcCap:-1 };
  })()`);
  rec("N5 存档往返：civicSeats / world.coldArchive 随档保存、同档写盘一致、存档体量可控",
    rt.hasLedger && rt.hasCold && rt.same && rt.cap === 600 && rt.len < 1500000 && rt.npcs <= 600,
    { len: rt.len, led: rt.led, coldN: rt.coldN, same: rt.same, npcs: rt.npcs });

  // 6) UI：世界档案人物档案页与干部档案不再显示全局人数
  const ui = await page.eval(`(function(){
    var out={};
    try{ openScreen('worldarc'); }catch(e){}
    var html='';
    try{ html=document.body.innerHTML||''; }catch(e){}
    var txt=html.replace(/<[^>]+>/g,' ');
    out.hasArchived=/已建档人物/.test(txt);
    out.hasOldCount=/条已建档人物记录/.test(txt);
    out.hasVisible=/人可见/.test(txt);
    out.hasFilterCount=/当前筛选/.test(txt);
    out.hasGlobalCount=/共\\s*\\d+\\s*人/.test(txt);
    try{ closeScreen&&closeScreen(); }catch(e){}
    try{ openScreen('dossier'); }catch(e){}
    var dh=document.body.innerHTML.replace(/<[^>]+>/g,' ');
    out.dossierLocal=/同层级干部名录[^。]{0,30}本辖区\\s*\\d+\\s*人/.test(dh);
    out.dossierOld=/人可见/.test(dh);
    out.dossierRel=/身边人关系\\s*\\d+\\s*人/.test(dh);
    return out;
  })()`);
  rec("N6 界面口径：人物档案/世界档案不再显示全局总数（无「已建档人物」「共 N 人」「人可见」），干部档案改为「本辖区 N 人」",
    ui.hasArchived === false && ui.hasOldCount === false && ui.hasVisible === false && ui.hasGlobalCount === false
    && ui.dossierLocal === true && ui.dossierOld === false,
    ui);

  // 7) 月度 / 跨年 / 快进：不卡、不报错、上限守住、聚合账跨年更新
  const perf = await page.eval(`(function(){
    startGame('county',777001,'P06'); G.queue=[];
    var t0=performance.now();
    try{
      for(var i=0;i<24;i++){ advanceMonth(); if(G.queue&&G.queue.length){ G.queue=[]; } }
    }catch(e){ return {err:String(e&&e.stack||e)}; }
    var m24=performance.now()-t0;
    var aggY24=G.civicSeats&&G.civicSeats.agg&&G.civicSeats.agg.y;
    var npcs=G.world.npcs.length;
    var t1=performance.now();
    try{ if(typeof simRunYears==='function') simRunYears(3,{}); }catch(e){ return {err2:String(e&&e.stack||e)}; }
    var y3=performance.now()-t1;
    var aggY=G.civicSeats&&G.civicSeats.agg&&G.civicSeats.agg.y;
    return { m24:Math.round(m24), y3:Math.round(y3), aggY24:aggY24, aggY:aggY, absY:absYear(), npcs:npcs, npcsAfter:G.world.npcs.length, cap:G.world.npcCap, coldN:Object.keys(G.world.coldArchive||{}).length, flags:HX.seats.selfTest() };
  })()`);
  rec("N7 月度/跨年/快进：24 个月与 3 年模拟无异常、耗时可控、活跃池不超上限、聚合账随跨年更新",
    !perf.err && !perf.err2 && perf.m24 < 15000 && perf.y3 < 30000 && perf.aggY === perf.absY && perf.npcs <= 600 && perf.npcsAfter <= 600 && perf.flags.length === 0,
    perf);

  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
