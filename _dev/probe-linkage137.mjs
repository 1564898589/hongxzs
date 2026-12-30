// 1.3.7 板块联动与图物核验：预算→事件池闭环权重、立绘性别与年龄匹配、登门去重与重敲
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (n, c, x) => { if (c) pass++; else { fail++; console.log("FAIL " + n + " " + JSON.stringify(x === undefined ? "" : x).slice(0, 800)); } };
  await page.goto(base);
  await page.waitFor("document.readyState==='complete'", 30000);
  await page.eval("(function(){try{localStorage.clear();return 1}catch(e){return 0}})()");
  await page.goto(base);
  await page.waitFor("typeof startGame==='function'", 30000);

  /* A. 预算 → 全年事件触发权重闭环 */
  const A = await page.eval(`(function(){
    startGame('county', 930777, 'P06'); G.queue=[]; G.ended=null;
    G.budget = initBudget(); G.budget.applied = false;
    var evInd = EVENTS.filter(function(e){return e.id==='industry_plant_reform';})[0];
    var evSaf = EVENTS.filter(function(e){return e.id==='accident';})[0];
    var unsub = { ind: budgetEventWeight(evInd), risk: budgetSafetyRiskMul() };
    G.budget.applied = true;
    G.budget.items.industry = 4; G.budget.items.safety = 4;
    var hi = { ind: budgetEventWeight(evInd), risk: budgetSafetyRiskMul(), safW: budgetEventWeight(evSaf) };
    G.budget.items.industry = 2; G.budget.items.safety = 2;
    var mid = { ind: budgetEventWeight(evInd), risk: budgetSafetyRiskMul() };
    G.budget.items.industry = 1; G.budget.items.safety = 1;
    var lo = { ind: budgetEventWeight(evInd), risk: budgetSafetyRiskMul(), safW: budgetEventWeight(evSaf) };
    var domBad = [];
    Object.keys(BUDGET_DOMAIN_IDS).forEach(function(k){
      if (!BUDGET_ITEMS.some(function(b){return b.k===k;})) domBad.push(k);
      BUDGET_DOMAIN_IDS[k].forEach(function(id){ if (!EVENTS.some(function(e){return e.id===id;})) domBad.push(id); });
    });
    return { unsub: unsub, hi: hi, mid: mid, lo: lo, domBad: domBad,
      wired: pickEvent.toString().indexOf('budgetEventWeight') >= 0 && maybeSlotEvent.toString().indexOf('budgetSafetyRiskMul') >= 0 };
  })()`);
  ok("L1 预算提交后科目高档压低对应领域事件权重（0.55）、低档抬高（1.65），未提交恒为 1",
    A.unsub.ind === 1 && A.unsub.risk === 1 && A.hi.ind === 0.55 && A.hi.safW === 0.55 && A.hi.risk === 0.8
    && A.mid.ind === 1 && A.mid.risk === 1 && A.lo.ind === 1.65 && A.lo.risk === 1.25 && A.wired && A.domBad.length === 0, A);

  /* B. 立绘性别与年龄核验 */
  const B = await page.eval(`(function(){
    var lib = HX.portraits.LIB, byId = {};
    lib.forEach(function(x){ byId[x.id] = x; });
    var npcBad = [], agesBad = [];
    var npcs = G.world.npcs.filter(function(n){return n && n.alive !== false && !n.hist;}).slice(0, 80);
    npcs.forEach(function(n){
      var id = HX.portraits.profileOfNpc(n), row = byId[id];
      var wantG = n.gender || (n.female ? '女' : '男');
      if (!row) npcBad.push(n.id + ':no-row');
      else if (row.g !== wantG) npcBad.push(n.name + ':' + wantG + '→' + row.g);
      if (row && row.age && n.age != null && Math.abs(row.age - n.age) > 22) agesBad.push(n.name + ':' + n.age + 'vs' + row.age);
    });
    var oldG = G.gender, pF = null, pM = null;
    G.gender = '女'; pF = byId[HX.portraits.playerPick()];
    G.gender = '男'; pM = byId[HX.portraits.playerPick()];
    G.gender = oldG;
    return { checked: npcs.length, npcBad: npcBad, agesBad: agesBad,
      pF: pF ? pF.g : null, pM: pM ? pM.g : null };
  })()`);
  ok("L2 立绘性别与人物性别 100% 一致（含男/女玩家），无男女串脸", B.checked >= 40 && B.npcBad.length === 0 && B.pF === '女' && B.pM === '男', B);

  /* C. 登门重敲、3 次封顶、实物携礼去重、失败不扣薄礼钱 */
  const C = await page.eval(`(function(){
    startGame('county', 515007, 'P06'); G.queue=[]; G.ended=null;
    HX.items.ensure(G); HX.visit.ensure(G);
    var list = HX.visit.roster(G).filter(function(x){ return x.same && !(typeof reachOf==='function' && reachOf(x.id)>=2); });
    var id = list[0].id;

    // 1) 同槽 3 次封顶（不走 talk.end 以免推进时段；直接退出对话界面回到登门页）
    G.sched.cur = 5; var S = HX.visit.ensure(G); S.tries = {}; S.tk = -1;
    getRel(id).like = 50; getRel(id).known = 60;
    var seq = [], capHit = false, capEnergySame = false, eCapBefore = 0;
    for (var k=0;k<5;k++) {
      G.sched.cur = 5; G.talk = null; G.screen = 'visit';
      if (k === 3) eCapBefore = G.energy;
      var rr = HX.visit.meet(G, id);
      seq.push(rr.ok ? 'ok' : (rr.cap ? 'cap' : 'no'));
      if (rr.cap) { capHit = true; capEnergySame = (G.energy === eCapBefore); break; }
    }
    // 换个时段后计数清零，能再敲（不返回 cap）
    G.sched.cur = 6; G.talk = null; G.screen = 'visit';
    var nextSlot = HX.visit.meet(G, id);
    var nextOk = nextSlot.cap !== true;

    // 2) 失败登门不吞薄礼钱（空手让薄礼按钮触发：包里不带礼）
    HX.items.ensure(G).visIid = '';
    var failChecked = 0, giftLostOnFail = false, gateFailChecked = 0, gateLostMoney = false;
    for (var s2=0; s2<12 && failChecked<4; s2++) {
      G.sched.cur = s2; G.talk = null;
      // 找一个未预约的同城人来撞门房；碰撞成功后重置他这一时段计数
      for (var j=0;j<list.length && failChecked<4;j++) {
        var nid = list[j].id;
        var S2 = HX.visit.ensure(G); S2.tries = {}; S2.tk = -1;
        getRel(nid).like = -30; getRel(nid).known = 2; getRel(nid).trust = 5; getRel(nid).favor = 0;
        G.screen = 'visit'; G.energy = 95;
        var W0 = HX.wealth.ensure(G); var m0 = W0.demand + W0.cash;
        var rf = HX.visit.meet(G, nid, { gift: true });
        if (!rf.ok) {
          var W1 = HX.wealth.ensure(G); var m1 = W1.demand + W1.cash;
          if (rf.gate) { gateFailChecked++; if (Math.abs(m1 - m0) > 0.001) gateLostMoney = true; }
          else { failChecked++; if (Math.abs(m1 - m0) > 0.001) giftLostOnFail = true; }
        }
      }
    }

    // 3) 实物携礼：买茶带上，见成后只消耗实物、不扣薄礼 ¥120
    var g = HX.items.GOODS.filter(function(x){ return x.cat==='tea' || x.cat==='food'; })[0];
    var stId = null;
    for (var s3=0;s3<HX.items.STORES.length;s3++) if (HX.items.STORES[s3].cats.indexOf(g.cat)>=0) { stId = HX.items.STORES[s3].id; break; }
    HX.items.buy(G, stId, g.sku, 1);
    var SI = HX.items.ensure(G);
    var it = SI.bag.filter(function(x){return x.sku===g.sku;})[0];
    SI.visIid = it.iid;
    var bag0 = SI.bag.length, metWithCarry = false, extraThinCharged = false, likeUpCarry = 0, bagShrank = false;
    var cand = [id].concat(list.map(function(x){return x.id;}));
    for (var s4=0; s4<12 && !metWithCarry; s4++) {
      for (var c=0;c<cand.length && !metWithCarry;c++) {
        G.sched.cur = s4; G.talk = null;
        var S4 = HX.visit.ensure(G); S4.tries = {}; S4.tk = -1;
        var relC = getRel(cand[c]); relC.known = 95; relC.like = 90; relC.trust = 90; relC.favor = 5;
        G.screen='visit'; G.energy=95;
        var Wc0 = HX.wealth.ensure(G); var mc0 = Wc0.demand + Wc0.cash;
        var like0 = relC.like;
        var rc = HX.visit.meet(G, cand[c], { gift: true });
        // 紧邻 meet 前后测账（不调用 talk.end，避免茶饭账混进来）
        var Wc1 = HX.wealth.ensure(G); var mc1 = Wc1.demand + Wc1.cash;
        if (rc.ok) {
          G.talk = null;
          metWithCarry = (HX.items.ensure(G).visIid === '');
          bagShrank = HX.items.ensure(G).bag.length < bag0;
          extraThinCharged = Math.abs(mc0 - mc1) > 0.001;
          likeUpCarry = getRel(cand[c]).like - like0;
        }
      }
    }
    return { seq: seq, capHit: capHit, capEnergySame: capEnergySame, nextOk: nextOk,
      failChecked: failChecked, gateFailChecked: gateFailChecked, gateLostMoney: gateLostMoney, giftLostOnFail: giftLostOnFail,
      metWithCarry: metWithCarry, bagShrank: bagShrank, extraThinCharged: extraThinCharged, likeUpCarry: likeUpCarry };
  })()`);
  ok("V1 登门同一时段同一人最多跑 3 次，第 4 次提示改约且不再扣精力，换时段恢复", C.capHit && C.capEnergySame && C.nextOk, C);
  ok("V2 没进门的失败登门（含被门房挡驾）不吞 ¥120 薄礼钱",
    C.giftLostOnFail === false && C.failChecked >= 1 && C.gateLostMoney === false, C);
  ok("V3 包里备好实物礼时登门：见成后礼出包、携礼位清空、关系上涨，且不额外扣 ¥120 薄礼",
    C.metWithCarry === true && C.bagShrank === true && C.extraThinCharged === false && C.likeUpCarry > 0, C);

  console.log("SUMMARY probe-linkage137 " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
