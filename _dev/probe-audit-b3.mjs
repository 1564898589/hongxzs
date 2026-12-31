// 批次3专项回归：世界主官/榜单/辖区/身边人一致性 + 选举结算落地与落选账 + CALL方向 + inCurCircle修复
// 只打印 FAIL 与 SUMMARY；证据写 HX_AUDIT_EVID 指定文件。
import fs from "node:fs";
const BASE = process.env.HX_AUDIT_BASE || "http://127.0.0.1:8791/index.html";
const EVID = process.env.HX_AUDIT_EVID || "_dev/audit-b3-evidence.json";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function' && typeof simSandbox==='function'");

  const checks = [];
  function add(name, ok, detail) {
    checks.push({ name, ok: !!ok, detail });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(detail || {}).slice(0, 360));
  }
  async function sb(fnSrc) {
    return await page.eval("(function(){ try{ return simSandbox(" + fnSrc + "); }catch(e){ return {__sbErr:String(e&&e.message||e)}; } })()");
  }

  // ---------- A. 榜单 chiefId 与世界真实主官唯一且一致 ----------
  const a1 = await sb(`function(){
    startGame("county", 515007, "jianglan");
    var multiChief = 0, chiefMismatch = 0, pcOnBoard = 0, nonNationRows = 0, badSample = [];
    ["prov","city","county","town"].forEach(function(tier){
      var b = G.juris[tier]; if(!b||!b.list) return;
      b.list.forEach(function(e){
        if(e.isNation || !e.name) return;
        nonNationRows++;
        if(e.chiefId === PC_ID) pcOnBoard++;
        var c = e.chiefId ? findNpc(e.chiefId) : null;
        var bt = boardChiefTitle(tier, e.name);
        if(!c || c.alive === false || c.status !== "active" || (c.jur && c.jur !== e.name)){
          chiefMismatch++;
          if(badSample.length < 5) badSample.push({tier:tier, row:e.name, cid:e.chiefId, cJur:c&&c.jur, cTitle:c&&c.title, bt:bt});
        }
      });
    });
    // 每个省级辖区（非 capital）active 省委书记人数
    MAP_REGIONS.forEach(function(p){
      if(p.kind === "capital") return;
      var n = G.world.npcs.filter(function(x){ return x.alive !== false && x.status === "active" && x.jur === p.n && x.title === "省委书记"; }).length;
      if(n !== 1) { multiChief++; }
    });
    return {multiChief:multiChief, chiefMismatch:chiefMismatch, pcOnBoard:pcOnBoard, nonNationRows:nonNationRows, badSample:badSample};
  }`);
  add("A1 开局每个省级行政区恰有 1 名在职省委书记（无 pv/jc/w 双黄蛋）", a1 && a1.multiChief === 0, a1);
  add("A2 四层榜单全部 chiefId 指向本辖区 active 主官且不写 PC_ID 占位", a1 && a1.chiefMismatch === 0 && a1.pcOnBoard === 0 && a1.nonNationRows >= 40, a1);

  const a3 = await sb(`function(){
    startGame("city", 88011, "P06");
    G.rank = 4; G.energy = 100;
    var mv = hxMoveJurisdiction("city");
    rankUpdate([]);
    var mis = 0;
    ["prov","city","county","town"].forEach(function(tier){
      (G.juris[tier].list||[]).forEach(function(e){
        if(e.isNation || !e.name) return;
        var c = e.chiefId ? findNpc(e.chiefId) : null;
        if(!c || c.status !== "active" || (c.jur && c.jur !== e.name)) mis++;
      });
    });
    return {mv:mv, mis:mis, selfRowCity:(G.juris.city.list.filter(function(e){return e.self;})[0]||{}).name};
  }`);
  add("A3 玩家跨市调动并跑一次年度 rankUpdate 后，所有榜单 chiefId 仍指向本辖区在职 NPC", a3 && a3.mis === 0, a3);

  // ---------- B. 异地交流/平调 职务-辖区-身边人-地方态势一致 ----------
  const b1 = await sb(`function(){
    var crossPicks = 0, moved = 0, refuseNoMove = 0, sameFormPoolMax = 0;
    for(var s = 0; s < 12; s++){
      var one = simSandbox(function(){
        startGame("county", 92000 + s, "P06");
        G.rank = 3; G.title = titleOf(3);
        var beforeC = jurisNow().county, beforeF = countyFormOf(beforeC);
        var b = G.juris.county.list;
        var sf = b.filter(function(e){ return !e.self && !e.isNation && countyFormOf(e.name) === beforeF; });
        var mv = hxMoveJurisdiction("county");
        var afterC = jurisNow().county;
        return {beforeC:beforeC, afterC:afterC, beforeF:beforeF, afterF:countyFormOf(afterC), mv:mv, sfLen:sf.length, titleT:titleOf(4), afterUnit:countyUnitName(afterC)};
      });
      if(sameFormPoolMax < one.sfLen) sameFormPoolMax = one.sfLen;
      if(one.mv){
        moved++;
        if(countyFormOf(one.afterC) !== one.beforeF || one.afterUnit !== countyUnitName(one.afterC)) crossPicks++;
        if(one.titleT.indexOf("县长") >= 0 && countyFormOf(one.afterC) !== "县") crossPicks++;
      }else{
        if(one.afterC === one.beforeC) refuseNoMove++; else crossPicks++;
      }
    }
    return {crossPicks:crossPicks, moved:moved, refuseNoMove:refuseNoMove, sameFormPoolMax:sameFormPoolMax};
  }`);
  add("B1 county 异地交流只去同建制县/区（无同建制目标时原地不动也不跨建制），杜绝「玉山县的区长」",
    b1 && b1.crossPicks === 0 && (b1.moved + b1.refuseNoMove) === 12 && (b1.sameFormPoolMax === 0 || b1.moved > 0), b1);

  const b2 = await sb(`function(){
    startGame("county", 515008, "jianglan");
    G.rank = 3; G.tenure = 4; G.energy = 100; G.autoPick = true;
    G.stats.achievement = 85; G.stats.trust = 80; G.stats.integrity = 80;
    promote({action:"promote", target:4, toTitle:titleOf(4), toPlace:rolePlace(4)});
    if(G.pickState){
      var ps = G.pickState; G.pickState = null;
      G.queue = G.queue.filter(function(q){ return !q.pickTrack; });
      var c = trackCandidates(ps.target)[0];
      promote(Object.assign({}, ps.decision, {trackPicked:c ? c.k : null}));
    }
    var jn = jurisNow(), bossNpc = findNpc(G.npc.boss.wid);
    // 所有 close 身边人 jur 都应在当前任职链上（其对应层级 tier）
    var badJur = 0, totalClose = 0;
    G.world.npcs.forEach(function(x){
      if(!x.close || x.status !== "active" || !x.jur) return;
      totalClose++;
      var cj = jurisNow()[x.tier];
      if(cj && x.jur !== cj) badJur++;
    });
    var selfBefore = (G.juris.county.list.filter(function(e){return e.self;})[0]||{});
    var cidBefore = selfBefore.chiefId;
    rankUpdate([]);
    var selfAfter = (G.juris.county.list.filter(function(e){return e.self;})[0]||{});
    var chiefAfter = selfAfter.chiefId ? findNpc(selfAfter.chiefId) : null;
    return {
      rank:G.rank, bossJur:bossNpc && bossNpc.jur, curCounty:jn.county, bossTitle:bossNpc && bossNpc.title,
      badJur:badJur, totalClose:totalClose,
      chiefAfterId:selfAfter.chiefId, chiefBeforeId:cidBefore, chiefAfterJur:chiefAfter && chiefAfter.jur,
      chiefAfterActive:!!(chiefAfter && chiefAfter.status === "active" && chiefAfter.alive !== false),
      pcLeftover:(selfAfter.chiefId === PC_ID),
      myTitle:titleOf(G.rank), myPlace:placeOf(G.rank), sameForm:countyFormOf(jn.county)
    };
  }`);
  add("B2 晋升正职异地交流后：新 boss 与新身边人 jur 全部落在当前任职辖区（不留老家 jur）",
    b2 && b2.bossJur === b2.curCounty && b2.badJur === 0 && b2.totalClose >= 4, b2);
  const b3clean = await sb(`function(){
    startGame("county", 515008, "jianglan");
    G.rank = 3; G.tenure = 4; G.energy = 100; G.autoPick = true;
    G.stats.achievement = 85; G.stats.trust = 80; G.stats.integrity = 80;
    promote({action:"promote", target:4, toTitle:titleOf(4), toPlace:rolePlace(4)});
    if(G.pickState){
      var ps = G.pickState; G.pickState = null;
      G.queue = G.queue.filter(function(q){ return !q.pickTrack; });
      var c = trackCandidates(ps.target)[0];
      promote(Object.assign({}, ps.decision, {trackPicked:c ? c.k : null}));
    }
    rankUpdate([]);
    var selfRow = (G.juris.county.list.filter(function(e){return e.self;})[0]||{});
    var c = selfRow.chiefId ? findNpc(selfRow.chiefId) : null;
    var bt = boardChiefTitle("county", selfRow.name);
    return {rowName:selfRow.name, cid:selfRow.chiefId, cTitle:c && c.title, cJur:c && c.jur, cActive:!!(c && c.status==="active" && c.alive!==false), bt:bt};
  }`);
  add("B3 晋升后 county self 行 chiefId 是该 self 县区的在职主官（jur===行名、title===boardChiefTitle）",
    b3clean && b3clean.cActive && b3clean.cid !== "pc" && b3clean.cJur === b3clean.rowName && b3clean.cTitle === b3clean.bt, b3clean);

  const b4 = await sb(`function(){
    startGame("city", 77123, "P06");
    var beforeCounty = jurisNow().county, beforeTown = jurisNow().town;
    // 直接走真实平调流程 flatTransfer（在 simSandbox 内）
    flatTransfer();
    var jn = jurisNow();
    var bossNpc = findNpc(G.npc.boss.wid);
    var hk = WORLD.home || "P06";
    var cts = countiesOfCity(hk, jn.city) || [];
    var countyBelongs = cts.some(function(c){ return c.n === jn.county; });
    var tws = townsOfCounty(hk, jn.city, jn.county) || [];
    var townBelongs = tws.some(function(t){ return t.n === jn.town; });
    var closeJurBad = 0, closeTotal = 0;
    G.world.npcs.forEach(function(x){
      if(!x.close || x.status !== "active") return;
      closeTotal++;
      var exp = jurisNow()[x.tier];
      if(x.jur && exp && x.jur !== exp) closeJurBad++;
    });
    // 有平调但原辖区里 G.npc.boss 残留旧县名字？
    var bossPlace = bossNpc && bossNpc.place;
    return {beforeCounty:beforeCounty, afterCounty:jn.county, afterCity:jn.city, bossJur:bossNpc && bossNpc.jur, bossTier:bossNpc && bossNpc.tier,
      bossExpJur:bossNpc ? jurisNow()[bossNpc.tier] : null,
      bossPlace:bossPlace, curCounty:jn.county, countyBelongs:countyBelongs, townBelongs:townBelongs, closeJurBad:closeJurBad, closeTotal:closeTotal};
  }`);
  add("B4 flatTransfer 平调跨辖区后真实刷新身边人与下级县域链（j.town 属于新县、boss 与身边人 jur 各按所属层级落在当前任职链）",
    b4 && b4.countyBelongs && b4.townBelongs && b4.closeJurBad === 0 && b4.closeTotal >= 4 && b4.bossJur === b4.bossExpJur, b4);

  const b5 = await sb(`function(){
    startGame("county", 515007, "jianglan");
    // 取一个非老家的县区榜行：测该行 chiefId 空缺时，successorFor 是否错回老家 W_PLACE 抓人
    var otherRow = G.juris.county.list.filter(function(x){ return !x.self && !x.isNation && x.name !== W_PLACE.county; })[0];
    if(!otherRow) return {err:"no other county row"};
    var tier = "county", bt = boardChiefTitle(tier, otherRow.name), curJ = otherRow.name;
    if(otherRow.chiefId){
      var oldC = findNpc(otherRow.chiefId);
      if(oldC){ oldC.status = "retire"; oldC.close = false; }
    }
    // 在该行本县安置一名新的同职 active 主官（不入 e.chiefId，模拟榜上暂指旧人或已清空）
    otherRow.chiefId = null;
    var r = new RNG(99117);
    var localNew = makePerson(r, {id:"b5_local_chief", tier:tier, title:bt, place:curJ, level:TIER_LEVEL[tier], age:49});
    localNew.jur = curJ; localNew.status = "active"; localNew.alive = true; localNew.close = false;
    G.world.npcs.push(localNew);
    var lg = {rank:4, ho:{tier:tier, place:curJ, placeName:curJ, county:curJ, name:curJ, track:"party"}};
    var s = successorFor(lg);
    // 对照：e.chiefId 有效时，successorFor 直接认该榜行现任主官
    otherRow.chiefId = localNew.id;
    var s2 = successorFor(lg);
    return {otherCounty:curJ, homeCounty:W_PLACE.county, bt:bt, sId:s && s.id, sJur:s && s.jur, sTitle:s && s.title,
      sBelongsLocal:!!(s && (s.jur === curJ || (!s.jur && s.place === curJ))),
      directOk:!!(s2 && s2.id === localNew.id)};
  }`);
  add("B5 successorFor 在异地非主县榜行主官空缺时仍认该县现任主官、不跨回玩家老家县抓人",
    b5 && !b5.err && b5.sBelongsLocal && b5.sId === "b5_local_chief" && b5.sTitle === b5.bt && b5.directOk, b5);

  // B6 standingSeats 含政府正职 TIER_GOVTOP，政府一把手退休出缺后 fillWorldVacancies 真补位
  const b6 = await sb(`function(){
    startGame("county", 515011, "jianglan");
    var missingSeats = [];
    ["town", "county", "city", "prov"].forEach(function(t){
      var gt = TIER_GOVTOP[t];
      var has = standingSeats().some(function(s){ return s.tier === t && s.title === gt; });
      if(!has) missingSeats.push(t + ":" + gt);
    });
    var t0 = TIER_GOVTOP.county, j0 = W_PLACE.county;
    G.world.npcs.forEach(function(x){
      if(x.tier === "county" && x.title === t0 && (!x.jur || x.jur === j0)){ x.status = "retire"; x.close = false; }
    });
    var vacantBefore = !seatHolder("county", t0);
    var out = [];
    fillWorldVacancies(out);
    var after = seatHolder("county", t0);
    return {govTop:t0, missingSeats:missingSeats, vacantBefore:vacantBefore, refilled:!!(after && after.title === t0 && after.status === "active")};
  }`);
  add("B6 standingSeats 覆盖四层政府正职（TIER_GOVTOP），县长/区长退休出缺后 fillWorldVacancies 真补位",
    b6 && b6.missingSeats.length === 0 && b6.vacantBefore && b6.refilled, b6);

  // ---------- C. inCurCircle 按 wid 识别现任 boss/staff ----------
  const c1 = await sb(`function(){
    startGame("county", 66021, "P06");
    var bossNpc = findNpc(G.npc.boss.wid);
    bossNpc.close = true; bossNpc.age = 69; bossNpc._agedY = absYear(); bossNpc.alive = true; bossNpc.status = "active"; bossNpc.amb = null;
    var outsider = makePerson(new RNG(777), {id:"audit_old69_out", tier:bossNpc.tier, title:bossNpc.title, place:bossNpc.place, level:bossNpc.level, age:69});
    outsider.close = true; outsider.alive = true; outsider.status = "active"; outsider._agedY = absYear(); outsider.amb = null;
    G.world.npcs.push(outsider);
    // 现任 staff 也放一个 69 岁
    var staffW = (G.npc.staff || [])[0], staffNpc = staffW ? findNpc(staffW.wid) : null;
    if(staffNpc){ staffNpc.age = 69; staffNpc._agedY = absYear(); staffNpc.close = true; staffNpc.status = "active"; staffNpc.alive = true; staffNpc.amb = null; }
    livingTickYear();
    return {bossStatus:bossNpc.status, bossClose:bossNpc.close, staffStatus:staffNpc && staffNpc.status,
      outStatus:outsider.status, bossAge:bossNpc.age};
  }`);
  add("C1 现任 boss/staff 满 69 岁不被误退圈（inCurCircle 生效），非在圈 69 岁 close 仍正常退休",
    c1 && c1.bossStatus === "active" && c1.bossClose === true && (!c1.staffStatus || c1.staffStatus === "active") && c1.outStatus !== "active", c1);

  // ---------- D. 会议与正式权力辖区边界 ----------
  const d1 = await sb(`function(){
    startGame("county", 515009, "jianglan");
    G.rank = 4; G.energy = 100; G.queue = []; G.lastMeetMo = -1;
    var crossJurAtt = 0, totalRoll = 0, opened = false;
    for(var k = 0; k < 5; k++){
      G.screen = null; G.queue = []; G.energy = 100; G.month = (G.month % 12) + 1; G.lastMeetMo = -1;
      openMeeting("exec");
      if(G.meetState && G.meetState.phase === "agenda"){
        opened = true;
        var curJ = jurisNow().county;
        G.meetState.roll.forEach(function(id){
          var n = findNpc(id); if(!n) return;
          totalRoll++;
          if(n.jur && n.jur !== curJ) crossJurAtt++;
        });
        closeMeeting();
      }
    }
    return {opened:opened, crossJurAtt:crossJurAtt, totalRoll:totalRoll};
  }`);
  add("D1 本地会议与会名单不含外县（jur 非本辖区）人物，且不抽空本桌人数",
    d1 && d1.opened && d1.crossJurAtt === 0 && d1.totalRoll >= 10, d1);

  const d2 = await sb(`function(){
    startGame("county", 515010, "jianglan");
    G.rank = 4; G.energy = 100;
    // 先找当前辖区并强制把一个同层下级迁到当前任职辖区模拟跨区调动后的新班子
    var mv = hxMoveJurisdiction("county");
    var curJ = jurisNow().county;
    var sub = G.world.npcs.filter(function(x){ return x.tier === "county" && npcGradeRank(x) < G.rank && x.status === "active" && x.alive !== false; })[0];
    sub.jur = curJ; sub.close = false;
    var whyLocal = formalPowerWhy(sub, "suppress");
    var foreign = G.world.npcs.filter(function(x){ return x.tier === "county" && npcGradeRank(x) < G.rank; })[1] || sub;
    var savedJur = foreign.jur, savedClose = foreign.close;
    foreign.close = false; foreign.jur = "外省某县";
    var whyForeign = formalPowerWhy(foreign, "suppress");
    foreign.jur = savedJur; foreign.close = savedClose;
    return {mv:mv, curJ:curJ, subJur:sub.jur, whyLocal:whyLocal, whyForeign:whyForeign};
  }`);
  add("D2 formalPowerWhy 在玩家异地后放行当前任职辖区下级、同时仍拦截外省辖区（双向验证）",
    d2 && d2.whyLocal === null && d2.whyForeign === "不是你管的那个口子", d2);

  // ---------- E. 补选池与落座一致性 ----------
  const e1 = await sb(`function(){
    startGame("county", 77001, "jianglan");
    var totalC = 0, chiefInPool = 0, crossJurC = 0, badSeatForm = 0, runs = 0, badChiefSeat = 0;
    var tiers = ["town", "county", "city", "prov"], baseY = G.year;
    tiers.forEach(function(tier){
      var T = W_TITLES[tier], chiefG = npcGradeRank({tier:tier, title:T.vice[0]});
      var curJ = jurisNow()[tier] || W_PLACE[tier];
      for(var q = 0; q < 30; q++){
        G.year = baseY + q;
        curJ = jurisNow()[tier] || W_PLACE[tier];
        var ag = buildByElectAgenda("parlia", tier, new RNG(q * 97 + tier.length * 13 + 7), null, []);
        if(!ag) continue;
        runs++;
        if(/书记$/.test(ag.elect.seat) || ag.elect.seat.indexOf("副书记") >= 0) badChiefSeat++;
        if(tier === "county" && ag.elect.seat === "副县长" && countyFormOf(curJ) !== "县") badSeatForm++;
        if(tier === "town" && ag.elect.seat === "副镇长" && townFormOf(curJ) !== "镇") badSeatForm++;
        ag.elect.cands.forEach(function(c){
          totalC++;
          var n = findNpc(c.id); if(!n){ chiefInPool++; return; }
          var cg = npcGradeRank(n);
          if(cg >= chiefG) chiefInPool++;
          if(curJ && n.jur && n.jur !== curJ) crossJurC++;
        });
      }
    });
    return {runs:runs, totalC:totalC, chiefInPool:chiefInPool, crossJurC:crossJurC, badSeatForm:badSeatForm, badChiefSeat:badChiefSeat};
  }`);
  add("E1 补选候选池：无正职降级混入、无外省/外县跨辖区候选、补选职务名为本辖区政府副职（非党委副书记）",
    e1 && e1.runs >= 20 && e1.totalC >= 40 && e1.chiefInPool === 0 && e1.crossJurC === 0 && e1.badSeatForm === 0 && e1.badChiefSeat === 0, e1);

  const e2 = await sb(`function(){
    startGame("county", 77002, "jianglan");
    var out = [];
    ["town", "county"].forEach(function(tier){
      var ag = null;
      for(var q = 0; q < 50 && !ag; q++) ag = buildByElectAgenda("parlia", tier, new RNG(900 + q * 3), null, []);
      if(!ag){ out.push({err:"no agenda", tier:tier}); return; }
      // 让所有非出席者都极度倾向第一个候选人（压 noise 区间）
      var c0 = ag.elect.cands[0], n0 = findNpc(c0.id);
      G.world.npcs.forEach(function(x){
        if(!x || !x.alive || x.status !== "active") return;
        if(x.id !== n0.id) getRel(x.id).like = -60;
        else getRel(x.id).like = 100;
      });
      var beforeG = npcGradeRank(n0);
      // 直接把 c0 的 score 基线拉满确保在 cast 里胜出：清掉其他候选人 id 的 score 通过降低他们 fac 匹配不可控，直接跑 cast 看是否赢
      G.meetState = {name:"补选测试", phase:"agenda", idx:0, agendas:[ag], attendees:ag.elect.cands.map(function(c){ return c.id; }).filter(function(id){ return findNpc(id) !== n0; }).slice(0, 4), roll:[], history:[]};
      // 用 4 位与 n0 同派或与 c0 关系好的出席代表不可靠，直接以所有投票者偏向构造：ms.attendees 只放与 n0 关系好且 bond 支持？更简单：直接测真实 meetElectVote 对第一位候选人投票 + 构造 meetElectCast 走票
      G.meetState.attendees = [];
      // 覆盖 meetElectScore 仅限本沙盒模拟选民一致投 c0（测结算落座链，选票倾向本身由选举组另测）
      var orig = window.meetElectScore;
      window.meetElectScore = function(id, cand){ return cand.key === c0.key ? 80 : 20; };
      try{
        G.meetState.phase = "agenda"; G.meetState.attendees = ["x1", "x2", "x3"];
        // findNpc 找不到 x1 会记 gone，给真实 attendee：找三个真实 NPC id
        var ids = G.world.npcs.filter(function(x){ return x.id !== n0.id && x.alive && x.status === "active"; }).slice(0, 7).map(function(x){ return x.id; });
        G.meetState.attendees = ids; G.meetState.roll = ids.slice();
        meetElectVote(0);
      }finally{
        window.meetElectScore = orig;
      }
      var seatG = npcGradeRank({tier:n0.tier, title:ag.elect.seat});
      var lt = (n0.terms || [])[n0.terms.length - 1] || {};
      var hasLifeEv = (n0.lifeEv || []).some(function(ev){ return ev && ev.k === "promotion"; });
      var curJ = jurisNow()[n0.tier];
      out.push({tier:tier, won:n0.title === ag.elect.seat, title:n0.title, seat:ag.elect.seat, level:n0.level,
        expLevel:TIER_LEVEL[n0.tier], jur:n0.jur, curJ:curJ, place:n0.place, afterG:npcGradeRank(n0), seatG:seatG,
        beforeG:beforeG, ltTitle:lt.title, hasLifeEv:hasLifeEv});
    });
    return out;
  }`);
  const e2ok = Array.isArray(e2) && e2.length === 2 && e2.every(function(r){
    return r.won && r.level === r.expLevel && r.jur === r.curJ && r.place === r.curJ && r.afterG === r.seatG && r.afterG >= r.beforeG && r.ltTitle === r.seat && r.hasLifeEv;
  });
  add("E2 补选真实计票胜出的当选者完整落座（title/level/place/jur/terms/lifeEv 一致且绝不降职）", e2ok, e2);

  // ---------- F. 大会正职选举 startPromoteElection 结算与落选账 ----------
  const f1 = await sb(`function(){
    startGame("township", 88101, "P06");
    G.rank = 3; G.tenure = 5; G.energy = 100;
    var origScore = window.meetElectScore, origSNYM = window.startNewYearMonth, origCE = window.checkEnding, origET = window.enqueueTip;
    var tips = [];
    try{
      var ok = startPromoteElection({action:"promote", target:4, toTitle:titleOf(4), toPlace:rolePlace(4)});
      var ms = G.meetState;
      if(!ok || !ms) return {err:"startPromoteElection failed"};
      var ag = ms.agendas[ms.idx], seatT = ms.electDec.toTitle;
      var rivalCand = ag.elect.cands.filter(function(c){ return c.key !== "you"; })[0];
      if(!rivalCand) return {err:"no rival candidate"};
      var rn = findNpc(rivalCand.id), rBefore = rn.title;
      window.meetElectScore = function(id, cand){ return cand.key === "you" ? 5 : 95; };
      window.checkEnding = function(){ return null; };
      window.startNewYearMonth = function(){ window._b3Snym = (window._b3Snym || 0) + 1; };
      window.enqueueTip = function(t, b, imp, cb){ tips.push({t:t, b:b}); if(cb) cb(); };
      meetElectVote(0);
      var html = meetElectResultHtml(ms);
      var resObj = {
        htmlHasWinBanner: html.indexOf('class="rt ok"') >= 0 || html.indexOf('class="rt  ok"') >= 0,
        htmlRtClass: (html.match(/class="rt[^"]*"/) || [""])[0],
        htmlHasRivalNameTitle: html.indexOf(rn.name + " 当选" + seatT) >= 0,
        htmlHasSelfPromotePromise: html.indexOf("程序走完你就是新一任") >= 0,
        htmlHasLoseHint: html.indexOf("这一年的收尾按落选办") >= 0,
        lvPass: ms.lastVote.pass, lvWinnerKey: ms.lastVote.winnerKey, myKey: rivalCand.key
      };
      window.meetElectScore = origScore;
      meetingNext();
      var jCur = jurisNow()[rn.tier];
      var holders = G.world.npcs.filter(function(x){ return x.alive !== false && x.status === "active" && x.tier === rn.tier && x.title === seatT && (!x.jur || x.jur === jCur); });
      var logLen = (G.electLog || []).length, lastLog = (G.electLog || [])[(G.electLog || []).length - 1] || {};
      var priorHtml = electPriorHtml({target:4}, 0.5);
      return Object.assign(resObj, {
        seatT:seatT, rBefore:rBefore, rAfter:rn.title, rnJur:rn.jur, curJur:jCur, holdersCount:holders.length, holdersIds:holders.map(function(h){return h.id;}), rnId:rn.id,
        playerRank:G.rank, electLogLen:logLen, failsForTarget:electFailsFor(ms ? 4 : 4), targetUsed:lastLog.target,
        lastPass:lastLog.pass, lastBy:lastLog.by, priorLen:priorHtml.length, priorHasUndef:priorHtml.indexOf("undefined") >= 0 || priorHtml.indexOf("NaN") >= 0,
        playerStillActiveTitle:titleOf(G.rank), snymCount:window._b3Snym || 0
      });
    }finally{
      window.meetElectScore = origScore; window.startNewYearMonth = origSNYM;
      window.checkEnding = origCE; window.enqueueTip = origET;
    }
  }`);
  add("F1 对手胜出时结果页显示对手当选+落选提示（不绿显「你当选」、不说「你就是新一任」）",
    f1 && f1.htmlRtClass === 'class="rt no"' && f1.htmlHasRivalNameTitle && !f1.htmlHasSelfPromotePromise && f1.htmlHasLoseHint, f1);
  add("F2 对手胜出后真实落座目标正职（职务/jur 更新、本地同名在岗者唯一、玩家仍留原级）",
    f1 && f1.rAfter === f1.seatT && f1.rnJur === f1.curJur && f1.holdersCount === 1 && f1.holdersIds[0] === f1.rnId && f1.playerRank === 3, f1);
  add("F3 对手胜出即落选入账：G.electLog 增一条 pass:false、electFailsFor 与 electPriorHtml 可读且无 undefined",
    f1 && f1.electLogLen === 1 && f1.lastPass === false && f1.lastBy && f1.failsForTarget === 1 && f1.priorLen > 10 && !f1.priorHasUndef, f1);

  const f2 = await sb(`function(){
    startGame("township", 88102, "P06");
    G.rank = 3; G.tenure = 5; G.energy = 100; G.autoPick = true;
    var origScore = window.meetElectScore, origSNYM = window.startNewYearMonth, origCE = window.checkEnding;
    try{
      var ok = startPromoteElection({action:"promote", target:4, toTitle:titleOf(4), toPlace:rolePlace(4)});
      if(!ok || !G.meetState) return {err:"no ms"};
      var seatT = G.meetState.electDec.toTitle;
      window.meetElectScore = function(id, cand){ return cand.key === "you" ? 96 : 5; };
      window.checkEnding = function(){ return null; };
      window.startNewYearMonth = function(){ window._b3WinSnym = 1; };
      meetElectVote(0);
      var html = meetElectResultHtml(G.meetState);
      var okBanner = html.indexOf('class="rt ok"') >= 0 && html.indexOf("程序走完你就是新一任") >= 0;
      meetingNext();
      if(G.pickState){
        var ps = G.pickState; G.pickState = null;
        G.queue = G.queue.filter(function(q){ return !q.pickTrack; });
        var c = trackCandidates(ps.target)[0];
        promote(Object.assign({}, ps.decision, {trackPicked:c ? c.k : null}));
      }
      var lastLog = (G.electLog || [])[(G.electLog || []).length - 1] || {};
      return {rank:G.rank, okBanner:okBanner, logLen:(G.electLog || []).length, lastPass:lastLog.pass, lastTarget:lastLog.target, failsFor4:electFailsFor(4), snym:window._b3WinSnym || 0};
    }finally{
      window.meetElectScore = origScore; window.startNewYearMonth = origSNYM; window.checkEnding = origCE;
    }
  }`);
  add("F4 阳性对照：玩家赢下大会正职选举真实晋级、结果页绿显当选、胜选同样入账",
    f2 && f2.rank === 4 && f2.okBanner && f2.logLen === 1 && f2.lastPass === true && f2.failsFor4 === 0, f2);

  // F5 落选折扣确实作用于 planDecision 的正职选举骰（同种子精确捕获 chance 概率参数，非统计抽样）
  const f5 = await sb(`function(){
    function capture(nf, curRank, failTarget){
      startGame("township", 88300, "P06");
      G.rank = curRank; G.tenure = 8; G.age = 38; G.stall = 0;
      G.stats.achievement = 90; G.stats.trust = 88; G.stats.integrity = 90; G.stats.competence = 88;
      G.hidden.discipline = 5; G.merit = 0; G.year = 1050;
      G.electLog = [];
      for(var i = 0; i < nf; i++) G.electLog.push({target:failTarget, pass:false, y:G.year - i - 1, ay:2025 - i - 1});
      var OrigRNG = window.RNG, ps = [];
      window.RNG = function(seed){
        var inst = new OrigRNG(seed), oc = inst.chance;
        inst.chance = function(p){ ps.push(p); return oc(p); };
        return inst;
      };
      var d;
      try{ d = planDecision(88); }finally{ window.RNG = OrigRNG; }
      return {ps:ps, action:d && d.action, meetElect:!!(d && d.meetElect),
        audit:d && d.audit ? {need:d.audit.need, eff:d.audit.eff, apprFloor:d.audit.apprFloor} : null};
    }
    var r0 = capture(0, 3, 4), r4 = capture(4, 3, 4), rOther = capture(4, 3, 5);
    function diffIdx(a, b){
      if(a.length !== b.length || !a.length) return {lenA:a.length, lenB:b.length, diffs:-1};
      var ds = [];
      for(var i = 0; i < a.length; i++) if(Math.abs(a[i] - b[i]) > 1e-9) ds.push(i);
      return {lenA:a.length, lenB:b.length, diffs:ds.length, idx:ds, p0:ds.map(function(k){return a[k];}), p1:ds.map(function(k){return b[k];})};
    }
    var d04 = diffIdx(r0.ps, r4.ps), d0o = diffIdx(r0.ps, rOther.ps);
    var okMain = d04.diffs === 1 && (Math.abs((d04.p0[0] - d04.p1[0]) - 0.6) < 1e-6 || d04.p1[0] === 0.08);
    return {okMain:okMain, otherUnchanged:d0o.diffs === 0 && d0o.lenA > 0, r0ps:r0.ps, r4ps:r4.ps, d04:d04, d0o:d0o, a0:r0.action, a4:r4.action, audit0:r0.audit};
  }`);
  add("F5 同一正职落选 4 次使 planDecision 推上选举概率精确折 0.60（触底 0.08），别的职位落选不误伤本级",
    f5 && f5.okMain && f5.otherUnchanged, f5);

  // ---------- G. CALL 方向性（options[1] 不吃 +0.10） ----------
  const g1 = await sb(`function(){
    window.confirm = function(){ return true; };
    startGame("county", 515007, "jianglan");
    G.rank = 4; G.queue = []; G.lastMeetMo = -1; G.energy = 100;
    openMeeting("exec", {force:true});
    var ms = G.meetState;
    if(!ms) return {err:"no ms"};
    var ag = null, opt1Idx = 1;
    for(var i = 0; i < ms.agendas.length; i++){
      if(ms.agendas[i].options && ms.agendas[i].options.length > 1 && !ms.agendas[i].elect){ ag = ms.agendas[i]; ms.idx = i; break; }
    }
    if(!ag) return {err:"no 2-option agenda"};
    var n = findNpc(ms.attendees[0]);
    n.follow = false; n.pulled = false; n.calledOn = null;
    var o0Before = stanceDetail(n, ag, ag.options[0]).s, o1Before = stanceDetail(n, ag, ag.options[1]).s;
    n.calledOn = ag.id;
    var o0After = stanceDetail(n, ag, ag.options[0]).s, o1After = stanceDetail(n, ag, ag.options[1]).s;
    return {d0:Math.round((o0After - o0Before) * 1000) / 1000, d1:Math.round((o1After - o1Before) * 1000) / 1000};
  }`);
  add("G1 点名发言只对主持人首位方案加分（+0.10），对同题对立选项不白加分",
    g1 && Math.abs(g1.d0 - 0.1) < 1e-6 && g1.d1 === 0, g1);

  const pass = checks.filter(function(c){ return c.ok; }).length;
  fs.writeFileSync(EVID, JSON.stringify({ base: BASE, pass: pass, total: checks.length, checks: checks }, null, 2));
  console.log("SUMMARY " + pass + "/" + checks.length);
}
