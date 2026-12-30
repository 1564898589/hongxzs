// 0.93.135「续脉」（P0-2）探针：自然成家与生育闭环、幼子护持成年快进、退休倒查三档接棒、跨代立嗣重置与 200 年自然血脉不断代实测
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 800)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',930201,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && HX.succession && typeof HX.succession.waitHeirAdult==='function' && typeof HX.succession.lineageSummary==='function'");

  // 1. 常规成家与自然生育闭环：单身满适龄自动牵线成家，婚后自然生育 1~2 子（不依赖手动恋爱或随机事件）
  const r1 = await page.eval(`(function(){
    startGame('county', 930201, 'P06'); G.queue=[]; G.ended=null;
    G.age = 29; G.gender = '男';
    G.fam.spouse = null; G.fam.marry = 0; G.fam.stage = 'single'; G.fam.kids = []; G.fam.rom = null;
    var marriedAt = -1, firstKidAt = -1, secondKidAt = -1;
    for (var i = 0; i < 16; i++) {
      G.year++; G.age++;
      famTickYear();
      if (marriedAt < 0 && G.fam.spouse) marriedAt = G.age;
      var kn = (G.fam.kids || []).length;
      if (firstKidAt < 0 && kn >= 1) firstKidAt = G.age;
      if (secondKidAt < 0 && kn >= 2) { secondKidAt = G.age; break; }
    }
    return {
      married: !!G.fam.spouse, marriedAt: marriedAt,
      kidsN: (G.fam.kids || []).length, firstKidAt: firstKidAt, secondKidAt: secondKidAt,
      kidNames: (G.fam.kids || []).map(function(k){ return k.name + '(' + k.birth + ')'; })
    };
  })()`);
  ok("P0-2.1 大龄未婚自动牵线成家且婚后自然生育闭环生效（无手动恋爱亦可育 2 子）",
    r1.married && r1.marriedAt >= 29 && r1.marriedAt <= 36 && r1.kidsN === 2 && r1.firstKidAt > r1.marriedAt && r1.secondKidAt > r1.firstKidAt, r1);

  // 2. 幼子护持成年快进（waitHeirAdult）：父辈落幕留 14 岁幼子，快进 8 年至 22 岁可立即接棒
  const r2 = await page.eval(`(function(){
    startGame('county', 930202, 'P06'); G.queue=[];
    var y0 = absYear();
    G.age = 52; G.fam.spouse = { name: '林氏', gender: '女', age: 48, alive: true };
    G.fam.marry = y0 - 15; G.fam.kids = [{ name: '幼承', gender: '男', birth: y0 - 14 }];
    endGame('retire', '到龄退休', false);
    var qBefore = HX.succession.quote(G, 0);
    var wq = HX.succession.waitHeirQuote(G, 0);
    var uiBefore = HX.succession.bodyHtml();
    var hasWaitBtn = uiBefore.indexOf('护持成年') >= 0;
    var wr = HX.succession.waitHeirAdult(G, 0);
    var qAfter = HX.succession.quote(G, 0);
    var sum = HX.succession.lineageSummary(G);
    return {
      y0: y0, y1: absYear(), qBeforeOk: qBefore.ok, wqOk: wq.ok, wqNeed: wq.need, hasWaitBtn: hasWaitBtn,
      wr: wr, qAfterOk: qAfter.ok, qAfterAge: qAfter.age, regencyWait: sum.regencyWait, adultElig: sum.adultEligible
    };
  })()`);
  ok("P0-2.2 幼子护持成年快进 8 年至 22 岁、世界年份同步推进、弹层含按钮且成年后立即通过接棒报价",
    !r2.qBeforeOk && r2.wqOk && r2.wqNeed === 8 && r2.hasWaitBtn && r2.wr.ok && r2.y1 === r2.y0 + 8 && r2.qAfterOk && r2.qAfterAge === 22 && r2.regencyWait === 8 && r2.adultElig === 1, r2);

  // 3. 退休后被倒查（retire_invest）三档接棒区分 + 跨代 clanN 重置与 clanTotal 递增费率
  const r3 = await page.eval(`(function(){
    var W = HX.wealth.ensure(G); W.demand = 500000; W.cash = 100000;
    endGame('retire_invest', '退休后被倒查', false);
    var qRev = HX.succession.quote(G, 0);
    var tierRev = HX.succession.disgraceTierOf(G);
    // 培养满档测 capRank === 1
    G.fam.kids[0].cult = { eduLv: 3, study: 3, grass: 36, gov: 36, abil: 40, lastYm: -999, logs: [] };
    var qRevMax = HX.succession.quote(G, 0);
    // 接棒为第 2 代：验证 clanN 重置为 0，且两代立嗣后第 3 次（跨代）费率升为 6000
    var sr = HX.succession.succeedWith(G, 0);
    var D = HX.succession.ensure(G);
    var clanAfterSucc = D.clanN;
    W.demand = 500000;
    G.age = 24; var youngBlocked = !HX.succession.adoptQuote(G).ok; G.age = 52; // 1.3.6：立嗣须年满 40
    var a1 = HX.succession.adoptQuote(G); // clanTotal=0 -> 3000
    HX.succession.adoptClan(G);           // clanTotal->1
    var a2 = HX.succession.adoptQuote(G); // clanTotal=1 -> 3000
    HX.succession.adoptClan(G);           // clanTotal->2
    D.clanN = 0; // 模拟下一代（费率单测把新主政者年龄设到可立嗣的 52 岁）
    var aNextGen = HX.succession.adoptQuote(G); // clanTotal=2 -> 6000
    HX.succession.adoptClan(G);           // clanTotal->3
    D.clanN = 0;
    var aFourth = HX.succession.adoptQuote(G);  // clanTotal=3 -> 12000
    HX.succession.adoptClan(G);           // clanTotal->4
    return {
      tierRev: tierRev, relScale: qRev.relScale, disgraced: qRev.disgraced,
      capRank: qRevMax.startRank, srOk: sr.ok, srTier: sr.disgraceTier,
      youngBlocked: youngBlocked, clanAfterSucc: clanAfterSucc, cost1: a1.cost, cost3: aNextGen.cost, cost4: aFourth.cost,
      clanTotal: D.clanTotal
    };
  })()`);
  ok("P0-2.3 retire_invest 单列问责受限档（relScale=0.22, capRank=1）、接棒重置当代 clanN 且跨代立嗣费率递增",
    r3.tierRev === "review" && r3.disgraced && r3.relScale === 0.22 && r3.capRank === 1 && r3.srOk && r3.srTier === "review" && r3.clanAfterSucc === 0 && r3.cost1 === 3000 && r3.cost3 === 6000 && r3.cost4 === 12000 && r3.clanTotal === 4 && r3.youngBlocked === true, r3);

  // 4. 百年纯自然血脉多代实测（禁立嗣 noAdopt=true，直测原 0.93.133 第 1 代即绝嗣的 ch0 township/82001 与 ch3 student/82004）
  const r4 = await page.eval(`(function(){
    var seeds = [
      { origin: 'township', seed: 82001 },
      { origin: 'student', seed: 82004 }
    ];
    var origRender = render, origSave = save; render = function(){}; save = function(){};
    var res = [];
    try {
      seeds.forEach(function(cfg){
        startGame(cfg.origin, cfg.seed, 'P06'); G.queue = [];
        var y0 = absYear(), gens = 1, handovers = 0, waits = 0, extinct = null;
        var guard = 0, s = cfg.seed >>> 0;
        var origRand = Math.random;
        Math.random = function(){ s ^= s<<13; s ^= s>>>17; s ^= s<<5; s = s>>>0; return s / 4294967296; };
        try {
          while (G && (absYear() - y0) < 200 && guard++ < 2500) {
            if (G.queue.length) { G.queue = []; }
            if (G.screen) G.screen = null;
            if (G.stats) { G.stats.integrity = Math.max(G.stats.integrity || 70, 76); G.stats.competence = Math.max(G.stats.competence || 60, 68); G.stats.peers = Math.max(G.stats.peers || 55, 58); }
            if (G.hidden) { G.hidden.discipline = Math.min(G.hidden.discipline || 0, 30); G.fireStreak = 0; }
            if (G.ended) {
              var ks = HX.succession.listKids(G);
              var pick = null;
              for (var i = 0; i < ks.length; i++) {
                var q = HX.succession.quote(G, ks[i].idx);
                if (q && q.ok) { pick = q; break; }
              }
              if (!pick) {
                for (var j = 0; j < ks.length; j++) {
                  var wq = HX.succession.waitHeirQuote(G, ks[j].idx);
                  if (wq && wq.ok) {
                    waits++;
                    var wr = HX.succession.waitHeirAdult(G, ks[j].idx);
                    if (wr && wr.ok) { pick = HX.succession.quote(G, ks[j].idx); break; }
                  }
                }
              }
              if (!pick) {
                extinct = { absY: absYear(), span: absYear() - y0, gen: gens, ended: G.ended, age: G.age, kids: ks.map(function(k){ return k.age; }) };
                break;
              }
              var sr = HX.succession.succeedWith(G, pick.kidIdx);
              if (!sr || !sr.ok) { extinct = { absY: absYear(), gen: gens, why: 'succ_fail' }; break; }
              gens++; handovers++;
              continue;
            }
            G.sched.cur = 4;
            G.month = 12;
            advanceMonth();
            if (G.month === 1 && !G.ended) {
              if (typeof checkEnding === 'function') {
                var ce = checkEnding();
                if (ce && typeof endGame === 'function') endGame(ce.id, ce.reason, ce.left);
              }
            }
          }
        } finally { Math.random = origRand; }
        res.push({ origin: cfg.origin, seed: cfg.seed, span: absYear() - y0, gens: gens, handovers: handovers, waits: waits, extinct: extinct, ancN: G.dynasty.ancestors.length });
      });
    } finally { render = origRender; save = origSave; }
    return res;
  })()`);
  const all200 = r4.length === 2 && r4.every(x => x.span >= 200 && !x.extinct && x.gens >= 5 && x.handovers >= 4);
  ok("P0-2.4 原断代双种子（ch0 乡镇 + ch3 选调生）禁立嗣纯自然血脉连跑 200 年全部不断代（0 绝嗣，每条 ≥5 代）", all200, r4);

  const errs = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("P0-2.5 全程无控制台脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-p0-succession " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
