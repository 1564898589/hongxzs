import { BROWSER_LIB_SRC, freshPage, saveEvidence } from "./lifecycle-shared.mjs";

export default async function (page) {
  await freshPage(page, true);
  await page.eval("(" + BROWSER_LIB_SRC + ")()");

  const result = await page.eval(`(async function(){
    var L = window.__LCLIB;
    var out = { build: GAME_BUILD, devMode: devSlotMode(), tests: {}, assertions: [] };
    function ok(name, cond, detail) { out.assertions.push({ name: name, ok: !!cond, detail: detail }); }
    function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
    function seedRandom(seed){
      var s = seed >>> 0;
      Math.random = function(){ s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s = s >>> 0; return s / 4294967296; };
    }
    function snapKey(){
      var sumA = 0, aliveN = 0;
      (G.world.npcs || []).forEach(function(p){ if (p && p.alive) { aliveN++; sumA += (p.age || 0); } });
      return {
        absY: absYear(), relY: G.year, month: G.month, cur: G.sched ? G.sched.cur : -1, age: G.age, tenure: G.tenure, rank: G.rank,
        npcAlive: aliveN, npcAgeSum: sumA, npcTotal: (G.world.npcs || []).length,
        annalsN: (G.annals || []).length, annalsOldestY: G.annals && G.annals[0] ? G.annals[0].y : null, annalsLastT: G.annals && G.annals.length ? G.annals[G.annals.length - 1].t : "",
        hp: G.stats.health, cash: G.wealth ? G.wealth.cash : null, gen: G.dynasty ? G.dynasty.gen : 0
      };
    }

    var origRender = render, origRandom = Math.random, origConfirm = window.confirm;
    var snapSlots = saveSlotSnapshots();
    window.confirm = function(){ return true; };
    try {
      render = function(){};

      // ---------- Part A: real save auto-write + reload continuity + A/B branch ----------
      var chosenSeed = 91011, survived5 = false;
      for (var si = 0; si < 4; si++) {
        chosenSeed = 91011 + si * 17;
        startGame("county", chosenSeed, "P06");
        simDrainUi();
        seedRandom(555000 + si);
        var stA = L.makeStepper("balanced"), t0 = performance.now();
        while (G && !G.ended && G.year < 6 && performance.now() - t0 < 45000) stA.tick();
        if (G && !G.ended && G.year >= 6) { survived5 = true; break; }
        await sleep(20);
      }
      var partA = { seed: chosenSeed, survived5: survived5, endedBefore5: G.ended || null };
      if (!survived5) {
        // explicit test release to reach a clean month-start snapshot at year 6
        partA.usedTestRelease = true;
        var stRel = L.makeStepper("balanced"), gRel = 0;
        while (G && G.year < 6 && gRel++ < 5000) {
          stRel.tick();
          if (G.ended) { G.ended = null; G.endReason = ""; G.stats.health = Math.max(50, G.stats.health); G.lowFamilyStreak = 0; if (!window.__LCLIB.sb) {} G.screen = null; G.queue = []; }
        }
      } else partA.usedTestRelease = false;
      // walk to a clean boundary (start of month, empty queue)
      var stA = L.makeStepper("balanced");
      var gClean = 0;
      while (G && (G.queue.length || G.screen || G.pendingBudget || G.sched.cur !== 0) && gClean++ < 3000) {
        if (G.ended) { partA.usedTestRelease = true; G.ended = null; G.endReason = ""; G.stats.health = Math.max(50, G.stats.health); G.lowFamilyStreak = 0; G.screen = null; }
        stA.tick();
      }
      await sleep(30);
      var cleanSt = L.makeStepper("balanced");
      // flush to current slot (set slot 1)
      setSlot(1); save(); flushSave(); await sleep(30); flushSave();
      var savedText = localStorage.getItem(slotKey(1));
      var A0 = snapKey();
      partA.savedAt = A0; partA.savedTextLen = savedText ? savedText.length : -1;
      partA.hxNpcGoalsInSaveText = savedText ? savedText.indexOf('"hxNpcGoals"') >= 0 : null;
      partA.hxNpcGoalsLiveN = G.hxNpcGoals ? Object.keys(G.hxNpcGoals).length : -1;
      partA.saveFailAfterWrite = (typeof SAVE_FAIL !== "undefined" ? SAVE_FAIL : "");

      // Branch A: run 2 more years with real save
      var stBranchA = L.makeStepper("balanced"), targetAbsA = A0.absY + 2, ga = 0;
      seedRandom(777123);
      while (G && !G.ended && absYear() < targetAbsA && ga++ < 4000) stBranchA.tick();
      var A2 = snapKey();

      // Reload exact savedText via production writeSaveText + continueGame
      await sleep(30); flushSave();
      writeSaveText(savedText, 1);
      setSlot(1); continueGame(); await sleep(30);
      var B0 = snapKey();
      partA.afterLoadB0 = B0;
      partA.loadDiff = Object.keys(A0).filter(function(k){ return A0[k] !== B0[k]; }).map(function(k){ return { k: k, saved: A0[k], loaded: B0[k] }; });
      partA.annalsOldPreserved = B0.annalsLastT === A0.annalsLastT && B0.annalsOldestY === A0.annalsOldestY;

      // Advance exactly one month boundary after load to check month settlement runs once
      var mBefore = { month: G.month, relY: G.year, age: G.age, npcAgeSum: B0.npcAgeSum, cur: G.sched.cur };
      var stMonth = L.makeStepper("balanced"), gm = 0, startM = G.month, startY = G.year;
      while (G && (G.month === startM && G.year === startY) && gm++ < 400) {
        if (G.ended) break;
        stMonth.tick();
      }
      var afterOneMonth = { month: G.month, relY: G.year, age: G.age, npcAgeSum: (function(){ var s=0; (G.world.npcs||[]).forEach(function(p){ if(p&&p.alive)s+=p.age; }); return s; })(), ticksUsed: gm };
      partA.oneMonthAfterLoad = { before: mBefore, after: afterOneMonth };

      // Branch B from reloaded save with identical Math.random seed
      writeSaveText(savedText, 1);
      setSlot(1); continueGame();
      seedRandom(777123);
      var stBranchB = L.makeStepper("balanced"), targetAbsB = B0.absY + 2, gb = 0;
      while (G && !G.ended && absYear() < targetAbsB && gb++ < 4000) stBranchB.tick();
      var B2 = snapKey();
      partA.branchA2 = A2; partA.branchB2 = B2;
      partA.branchDiff = Object.keys(A2).filter(function(k){ return A2[k] !== B2[k]; }).map(function(k){ return { k: k, a: A2[k], b: B2[k] }; });
      out.tests.continuity = partA;
      ok("A1 存档落盘成功且非空", partA.savedTextLen > 100000, { len: partA.savedTextLen, fail: partA.saveFailAfterWrite });
      ok("A2 读档瞬间无重复年/月结算（年龄、NPC年龄和、编年数完全一致）", partA.loadDiff.filter(function(d){ return ["absY","relY","month","age","npcAgeSum","annalsN","tenure"].indexOf(d.k)>=0; }).length === 0, partA.loadDiff);
      ok("A3 读档后推进一个月只跨一个月", (afterOneMonth.month !== startM || afterOneMonth.relY !== startY) && afterOneMonth.ticksUsed < 400, afterOneMonth);
      ok("A4 存档文本不含省略缓存字段 hxNpcGoals", partA.hxNpcGoalsInSaveText === false, partA.hxNpcGoalsInSaveText);

      // ---------- Part B: 3 real slots cumulative localStorage quota ----------
      var partB = { slots: [], releases: 0 };
      // ensure alive to reach target years 11/12/13
      setSlot(1);
      var stQ = L.makeStepper("balanced"), gq = 0;
      function reachRelYear(ty) {
        while (G && G.year < ty && gq++ < 30000) {
          stQ.tick();
          if (G.ended) { G.ended = null; G.endReason = ""; G.stats.health = Math.max(55, G.stats.health); G.lowFamilyStreak = 0; G.topLowYears = 0; G.screen = null; G.queue = []; partB.releases++; }
        }
      }
      // run from current save (year 5/6) up to relative year 11
      reachRelYear(11);
      for (var slotIdx = 1; slotIdx <= 3; slotIdx++) {
        await sleep(20);
        setSlot(slotIdx);
        var txtQ = grabSaveText(G);
        writeSaveText(txtQ, slotIdx);
        flushSave();
        var onDisk = null; try { onDisk = localStorage.getItem(slotKey(slotIdx)); } catch (e) {}
        partB.slots.push({ slot: slotIdx, gameRelYear: G.year, absY: absYear(), writtenLen: txtQ.length, onDiskLen: onDisk ? onDisk.length : null, slotBytes: slotBytes(slotIdx), SAVE_FAIL: (typeof SAVE_FAIL !== "undefined" ? SAVE_FAIL : ""), matches: onDisk === txtQ });
        if (slotIdx < 3) { reachRelYear(11 + slotIdx); }
      }
      var totalChars = 0; for (var li = 0; li < localStorage.length; li++) { var kk = localStorage.key(li); try { totalChars += (localStorage.getItem(kk) || "").length; } catch (e) {} }
      partB.originTotalLocalStorageChars = totalChars;
      // read back slot 3 via production continueGame
      setSlot(3); continueGame(); await sleep(20);
      partB.slot3ReadBack = { year: G.year, absY: absYear(), ended: G.ended || null, readFail: (typeof SAVE_FAIL !== "undefined" ? SAVE_FAIL : "") };
      out.tests.multiSlot = partB;
      ok("B1 第 1 槽真实落盘完整", partB.slots[0].matches, partB.slots[0]);
      /* 1.0.0：localStorage 配额写满后，正式设计是「自动转入浏览器大容量库（IndexedDB）并留一枚指针」，
         所以三档并存不再要求每档都整份躺在 localStorage，而是：没溢出的逐字一致；溢出的留指针且能原样读回。 */
      partB.allThreeSlotsIntact = partB.slots.every(function(s){ return s.matches || (s.SAVE_FAIL === "" && s.onDiskLen !== null && s.onDiskLen < 2000 && s.slotBytes > 100000); });
      var sb3 = partB.slots[2], rb3 = partB.slot3ReadBack;
      var slot3Ok = sb3.matches || (sb3.SAVE_FAIL === "" && sb3.onDiskLen !== null && sb3.onDiskLen < 2000 && !!rb3 && rb3.year === sb3.gameRelYear && rb3.absY === sb3.absY && !rb3.readFail);

      ok("B2 三档并存：每档要么完整落在 localStorage，要么转入大容量库（留指针）且第三档能原样读回", partB.allThreeSlotsIntact === true && slot3Ok, { slots: partB.slots.map(function(s){ return { slot: s.slot, matches: s.matches, fail: s.SAVE_FAIL, onDiskLen: s.onDiskLen, writtenLen: s.writtenLen }; }), slot3ReadBack: rb3 });

      // ---------- Part C: succession save/load roundtrip ----------
      var partC = { fixtureNote: "fixture advances avatar to age>=52 with test-only G.ended release; handover/save/load themselves use pure game APIs" };
      var stF = L.makeStepper("balanced"), gf = 0, fRel = 0;
      while (G && G.age < 52 && gf++ < 30000) {
        stF.tick();
        if (G.ended) { fRel++; G.ended = null; G.endReason = ""; G.stats.health = 70; G.lowFamilyStreak = 0; G.topLowYears = 0; G.screen = null; G.flow = null; G.queue = []; }
      }
      partC.fixtureReleases = fRel; partC.fixtureAge = G.age; partC.fixtureEnded = G.ended || null;
      if (G.ended) { G.ended = null; G.endReason = ""; G.screen = null; G.queue = []; } // fixture alive, living handover via real quote rules
      var D = HX.succession.ensure(G);
      var ks = HX.succession.listKids(G) || [], pick = null, lastErr = "";
      for (var ki = 0; ki < ks.length; ki++) { var qq = HX.succession.quote(G, ks[ki].idx); if (qq.ok) { pick = qq; break; } else lastErr = qq.err; }
      if (!pick) {
        if (HX.succession.adoptQuote(G).ok) { HX.succession.adoptClan(G); ks = HX.succession.listKids(G); var q2 = HX.succession.quote(G, G.fam.kids.length - 1); if (q2.ok) pick = q2; else lastErr = q2.err; }
      }
      partC.quoteLastErr = lastErr;
      if (pick) {
        var sr = HX.succession.succeedWith(G, pick.kidIdx);
        partC.succeedRes = { ok: sr && sr.ok, mode: pick.mode, gen: HX.succession.ensure(G).gen, age: G.age, rank: G.rank, absY: absYear(), endedAfter: G.ended || null };
        // clear all three slots first so an isolated single-slot write has the full origin budget
        try { localStorage.removeItem(slotKey(1)); localStorage.removeItem(slotKey(2)); localStorage.removeItem(slotKey(3)); } catch (eClr) {}
        var expectedTxt = grabSaveText(G);
        partC.expectedLen = expectedTxt.length;
        await sleep(20); setSlot(2); save(); flushSave(); await sleep(20); flushSave();
        var cTxt = localStorage.getItem(slotKey(2));
        if (!cTxt) {
          var lsk = [];
          for (var li2 = 0; li2 < localStorage.length; li2++) { var kk2 = localStorage.key(li2); lsk.push({ k: kk2, n: (localStorage.getItem(kk2) || "").length }); }
          partC.lsAtFailure = lsk;
          writeSaveText(expectedTxt, 2);
          partC.afterManualWriteSaveFail = (typeof SAVE_FAIL !== "undefined" ? SAVE_FAIL : "");
          cTxt = localStorage.getItem(slotKey(2));
          partC.manualWriteWorked = !!cTxt;
        }
        partC.slot2Len = cTxt ? cTxt.length : -1;
        partC.slot2SaveFail = (typeof SAVE_FAIL !== "undefined" ? SAVE_FAIL : "");
        if (cTxt) { writeSaveText(cTxt, 2); setSlot(2); continueGame(); await sleep(20); }
        partC.afterLoad = { gen: HX.succession.ensure(G).gen, age: G.age, rank: G.rank, absY: absYear(), ended: G.ended || null, pcName: G.pcName, ancestorsN: HX.succession.ensure(G).ancestors.length };
        var stC = L.makeStepper("balanced"), gc = 0, absC0 = absYear();
        while (G && !G.ended && absYear() < absC0 + 1 && gc++ < 3000) stC.tick();
        partC.oneYearAfterSuccLoad = { absY0: absC0, absY1: absYear(), relY: G.year, ended: G.ended || null };
        out.tests.successionSave = partC;
        ok("C1 接棒后真实存读档代际/年龄/年份/祖先档案一致且真实写盘成功", partC.slot2Len > 100000 && partC.afterLoad.gen === partC.succeedRes.gen && partC.afterLoad.age === partC.succeedRes.age && partC.afterLoad.absY === partC.succeedRes.absY && partC.afterLoad.ancestorsN >= 1, partC);
        ok("C2 接棒读档后能继续推进一年且不自动再结局", partC.oneYearAfterSuccLoad.absY1 >= absC0 + 1 && !partC.oneYearAfterSuccLoad.ended, partC.oneYearAfterSuccLoad);
      } else {
        partC.skipped = "no eligible kid for quote"; partC.adoptQ = HX.succession.adoptQuote(G);
        out.tests.successionSave = partC;
        ok("C0 构造接棒样本", false, partC);
      }

      // ---------- Part D: year 999 scalar bound and absYear ceiling ----------
      var partD = simSandbox(function () {
        startGame("township", 99123, "P06"); simDrainUi();
        G.year = 998; G.month = 11; G.age = 40;
        var tr = [];
        for (var k = 0; k < 4; k++) {
          while (G.month < 12) { G.month++; }
          G.sched.cur = 0; G.queue = [];
          var yBefore = G.year;
          advanceMonth(); // crosses month 12 -> month 1, increments G.year
          var yAfterAdv = G.year, absAfterAdv = absYear();
          G.ended = null; G.queue = [];
          startOfMonth(); // runs worldGate -> clampStats
          var yAfterGate = G.year;
          tr.push({ yBefore: yBefore, yAfterAdvance: yAfterAdv, absAfterAdvance: absAfterAdv, yAfterGate: yAfterGate, absAfterGate: absYear(), intlLastYear: G.intl ? G.intl.lastYear : null });
          G.month = 12; // prepare next Dec rollover boundary
        }
        return tr;
      });
      out.tests.yearCap999 = partD;
      /* 0.93.136 起解除 G.year 999 硬顶：越过 999 不再被夹住，相对年/绝对年/国际年三处同步往前走 */
      var dLast = partD[partD.length - 1];
      var dOk = partD.length >= 2 && partD.every(function(x){ return x.yAfterGate === x.yAfterAdvance && x.absAfterGate === x.absAfterAdvance && x.intlLastYear === x.yAfterGate; }) && dLast.yAfterGate > 999;
      ok("D1 相对年越过 999 不被硬顶卡死：相对年/绝对年/国际年同步推进", dOk, partD);

      out.okCount = out.assertions.filter(function(a){ return a.ok; }).length;
      out.errorsOnPage = (window.__lcErrProbe || []).slice(0, 10);
      return out;
    } catch (e) {
      out.fatal = (e && e.stack) ? String(e.stack).slice(0, 800) : String(e);
      out.okCount = out.assertions.filter(function(a){ return a.ok; }).length;
      return out;
    } finally {
      try { render = origRender; Math.random = origRandom; window.confirm = origConfirm; saveSlotRestore(snapSlots); render(); } catch (e2) {}
    }
  })()`);

  saveEvidence("save-continuity.json", result);
  console.log("ASSERTIONS: " + JSON.stringify(result.assertions.map(a => ({ n: a.name, ok: a.ok }))));
  console.log("PARTB: " + JSON.stringify(result.tests && result.tests.multiSlot));
  if (result.fatal) console.log("FATAL: " + result.fatal);
  const passed = result.okCount || 0, total = result.assertions ? result.assertions.length : 1;
  console.log("SUMMARY " + passed + "/" + total);
}
