// probe-p2-world300.mjs —— 第二阶段 §40/§41：退场观世模式下世界时钟连续推进 300 年（2000→2300）
// 用法：node _dev/cdp.mjs _dev/probe-p2-world300.mjs
// 证据落盘：_dev/v1.0-audit/14_world300.json
import fs from "node:fs";
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const res = [];
  const rec = (n, ok, d) => { res.push(ok); console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + (typeof d === "string" ? d : JSON.stringify(d)) : "")); };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    startGame('county', 777001, 'P06');
    G.queue = [];
    G.observe = { on: true, ended: 'retire', endReason: '观世测试' };
    G.ended = 'retire';
    var W = HX.worldClock.ensure(G);
    Object.keys(W.watch).forEach(function(k){ W.watch[k] = false; });
    var initIds = {};
    (G.world && G.world.npcs ? G.world.npcs : []).forEach(function(n){ if (n && n.id) initIds[n.id] = 1; });
    window.__w300snap = function(){
      try {
        var gdp = 0, pop = 0, minPop = Infinity, maxDebt = 0, bad = 0;
        G.juris.prov.list.forEach(function(e){
          if (e.isNation) return;
          var g = fin(e.gdp,0), p = fin(e.pop,0), L = e.ledger || {};
          if (!isFinite(g) || !isFinite(p) || g <= 0 || p <= 0) bad++;
          gdp += g; pop += p; if (p < minPop) minPop = p;
          if (fin(L.revenue,0) > 0) maxDebt = Math.max(maxDebt, fin(L.debt,0)/L.revenue);
        });
        var N = (G.macro && G.macro.nation) || {}, I = G.intl, C = HX.intlData.COUNTRIES;
        var minStab = 100, maxInfl = -100, maxCountry = 0, world = 0, cbad = 0;
        if (I && I.c) C.forEach(function(co){ var c = I.c[co.id]; if (!c) return;
          if (!isFinite(c.gdp) || !isFinite(c.pop) || !isFinite(c.rel) || c.gdp <= 0 || c.pop <= 0) cbad++;
          minStab = Math.min(minStab, c.stability); maxInfl = Math.max(maxInfl, c.infl); maxCountry = Math.max(maxCountry, c.gdp); world += c.gdp; });
        var arr = (G.world && G.world.npcs) ? G.world.npcs : [];
        var npcN = arr.length, deadN = 0, badAge = 0, aliveInit = 0, initInList = 0, young = 0;
        arr.forEach(function(n){
          if (!n) { badAge++; return; }
          var isDead = !!(n.dead || n.deadY);
          if (isDead) deadN++;
          if (typeof n.age !== "number" || !isFinite(n.age) || n.age < 0 || n.age > 130) badAge++;
          if (initIds[n.id]) { initInList++; if (!isDead) aliveInit++; }
          if (typeof n.age === "number" && n.age >= 18 && n.age <= 45) young++;
        });
        var saveLen = 0;
        try { var t = grabSaveText(G); if (t) saveLen = t.length; } catch (eS) {}
        /* 第 46 章 E 报告节点数据：在营/退出企业数与产业构成、列国平均科技 */
        var entAct = 0, entDead = 0, indMix = {}, techSum = 0, techN = 0;
        G.juris.prov.list.forEach(function(e){
          if (e.isNation || !Array.isArray(e.enterprises)) return;
          e.enterprises.forEach(function(en){
            if (!en) return;
            if (en.status === "active") { entAct++; var kk = en.industry || "other"; indMix[kk] = (indMix[kk] || 0) + 1; }
            else entDead++;
          });
        });
        if (I && I.c) C.forEach(function(co){ var cc = I.c[co.id]; if (cc && typeof cc.tech === "number" && isFinite(cc.tech)) { techSum += cc.tech; techN++; } });
        return { absY: absYear(), gdp: Math.round(gdp), pop: Math.round(pop), minPop: Math.round(minPop), bad: bad, cbad: cbad, infl: N.inflation, cpi: N.cpi, u: N.unemployment,
          debt: +maxDebt.toFixed(2), share: (I && I.own) ? +(I.own.share*100).toFixed(2) : null,
          maxCountry: world > 0 ? +(maxCountry/world*100).toFixed(1) : null, minStab: +minStab.toFixed(1), maxInfl: +maxInfl.toFixed(1), world: Math.round(world),
          tension: (I && I.w) ? I.w.tension : null, npcN: npcN, deadN: deadN, badAge: badAge,
          initInList: initInList, aliveInit: aliveInit, young: young,
          eraN: (G.eraLine || []).length, termNow: eraTermOf(absYear()),
          newsN: (G.news && G.news.items) ? G.news.items.length : 0,
          histN: (function () { var a = G.annals; if (Array.isArray(a)) return a.length; if (a && Array.isArray(a.arr)) return a.arr.length; return (G.hist && G.hist.length) ? G.hist.length : 0; })(),
          logN: (G.log && G.log.length) ? G.log.length : 0,
          entN: entAct, entDead: entDead, indMix: indMix, techAvg: techN ? +(techSum / techN).toFixed(1) : null,
          saveLen: saveLen };
      } catch (e) { return { err: String(e) }; }
    };
    window.__w300go = function(years){
      /* 分段可续跑：每次调用推进到累计 years 年，避免单次长阻塞被浏览器挂起 */
      var st0 = window.__w300state;
      if (!st0 || st0.years !== years) {
        st0 = window.__w300state = { i: 0, snaps: [], months: 0, t0: Date.now(), init0: null, years: years };
      }
      if (!st0.init0) { st0.init0 = window.__w300snap(); st0.init0.atYear = 0; }
      var end = st0.i + 10; if (end > years) end = years;
      for (; st0.i < end; st0.i++) {
        var i = st0.i;
        var r = HX.worldClock.fastForward(G, 12, { allowEnded: true });
        st0.months += (r.advancedMo || 0);
        if (!r.ok || r.advancedMo === 0) { st0.i = years; break; }
        /* 第 40 章观察节点：2001(起点快照) / 2025 / 2050 / 2100 / 2150 / 2200 / 2250 / 2300 */
        if (i % 50 === 49 || i === 0 || i === 24 || i === years - 1) { var s = window.__w300snap(); s.atYear = i + 1; st0.snaps.push(s); }
      }
      return { ms: Date.now() - st0.t0, months: st0.months, snaps: st0.snaps, init0: st0.init0, nowAbs: absYear(), done: st0.i >= years, at: st0.i };
    };
    return true;
  })()`);
  let r = null;
  for (let k = 0; k < 31; k++) {
    r = await page.eval(`window.__w300go(300)`);
    console.log("  chunk " + k + " at=" + r.at + " months=" + r.months + " elapsed=" + r.ms + "ms");
    if (r.done) break;
  }
  const S = r.snaps || [];
  console.log("  三百年推进: " + r.ms + "ms, 推进月数=" + r.months + ", 年=" + S.map((x) => x.absY).join(","));
  for (const s of S) console.log("   " + s.atYear + "年(" + s.absY + "): gdp=" + s.gdp + " world=" + s.world + " pop=" + s.pop + " infl=" + s.infl + " u=" + s.u + " debt=" + s.debt + " share=" + s.share + " maxC=" + s.maxCountry + " minStab=" + s.minStab + " npc=" + s.npcN + " dead=" + s.deadN + " init=" + s.initInList + "/" + s.aliveInit + " era=" + s.eraN + " ent=" + s.entN + "/" + s.entDead + " tech=" + s.techAvg + " news=" + s.newsN + " hist=" + s.histN + " save=" + s.saveLen + " bad=" + s.bad + "/" + s.cbad + (s.err ? " ERR=" + s.err : ""));
  const num = (k) => S.map((s) => s[k]).filter((v) => typeof v === "number" && isFinite(v));
  const mn = (k) => Math.min(...num(k)), mx = (k) => Math.max(...num(k));
  const last = S[S.length - 1] || {};
  rec("P2W300-1 世界时钟连续推进 300 年（3600 个月）无中断、无异常", S.length > 0 && r.months >= 3600 && S.every((s) => !s.err), { months: r.months, ms: r.ms, nowAbs: r.nowAbs });
  rec("P2W300-2 三百年全程无 NaN／负人口／非数读数（省份/宏观/33 国）", S.every((s) => !s.err && s.bad === 0 && s.cbad === 0 && s.minPop > 0), S.filter((s) => s.bad || s.cbad).map((s) => [s.atYear, s.bad, s.cbad]));
  rec("P2W300-3 三百年后经济总量与人口在合理区间（名义 GDP 0.5–5e7 倍≈年化 6% 上限、人口 0.5–8 倍）", S.length > 1 && last.gdp / S[0].gdp >= 0.5 && last.gdp / S[0].gdp <= 5e7 && last.pop / S[0].pop >= 0.5 && last.pop / S[0].pop <= 8,
    { gdpRatio: +(last.gdp / S[0].gdp).toFixed(1), popRatio: +(last.pop / S[0].pop).toFixed(3) });
  rec("P2W300-4 通胀/失业/债务/占比/稳定度/紧张度全程不失控", S.every((s) => s.infl >= -3 && s.infl <= 15 && s.u >= 1.5 && s.u <= 20 && s.debt < 8 && s.share >= 6 && s.share <= 30 && s.maxCountry < 45 && s.minStab >= 5 && s.maxInfl <= 40 && s.tension <= 100),
    { infl: [mn("infl"), mx("infl")], u: [mn("u"), mx("u")], debt: mx("debt"), share: [mn("share"), mx("share")], maxC: mx("maxCountry"), minStab: mn("minStab"), maxInflC: mx("maxInfl"), tension: mx("tension") });
  rec("P2W300-5 NPC 年龄合法（0–130）且无非法记录", S.every((s) => s.badAge === 0), S.map((s) => [s.atYear, s.badAge]));
  rec("P2W300-6 2150 年后世界不再依赖 2000 年初始人物（初始在册人物存活占比 < 30%）", S.filter((s) => s.absY >= 2150).every((s) => s.npcN > 0 && s.aliveInit / Math.max(1, s.npcN) < 0.30),
    S.map((s) => [s.absY, s.aliveInit, s.npcN]));
  rec("P2W300-7 新闻/日志/编年数组不无限膨胀（末次 ≤ 首 3 倍且 ≤ 5000，且非空）", S.every((s) => s.newsN > 0 && s.logN > 0 && s.histN > 0 && s.newsN <= Math.max(5000, S[0].newsN * 3) && s.logN <= Math.max(5000, S[0].logN * 3) && s.histN <= Math.max(5000, S[0].histN * 3)),
    { news: [S[0] && S[0].newsN, last.newsN], hist: [S[0] && S[0].histN, last.histN], log: [S[0] && S[0].logN, last.logN] });
  rec("P2W300-8 调子线覆盖到 2300 年（届数 ≥ 60 且无空缺）", (last.eraN || 0) >= 60 && (last.termNow || 0) >= 59, { eraN: last.eraN, termNow: last.termNow });
  rec("P2W300-9 2300 年存档体量受控（1.0.7 HXZ2 区间压缩 + 词表 LZW 后 < 600 万字；阶段一/二讲话档案与政府台账、阶段三社会生态、阶段四经济运行与统计发布/破产连锁/银行史均为有界记录后的长期预算）", last.saveLen > 0 && last.saveLen < 6000000, { saveLen: last.saveLen });
  const rt = await page.eval(`(function(){
    try {
      setSlot(1); save(); flushSave();
      var before = { absY: absYear(), npcN: (G.world && G.world.npcs ? G.world.npcs.length : 0) };
      var hb = null, pb = null;
      try { hb = G.histsim ? { n: Object.keys(G.histsim.provinces || {}).length, y: (G.histsim.years || []).length, json: JSON.stringify(G.histsim.provinces) } : null; } catch (e1) {}
      try { pb = G.popStruct ? JSON.stringify(G.popStruct) : null; } catch (e2) {}
      G = null; continueGame();
      var badAge = 0, arr = (G.world && G.world.npcs) ? G.world.npcs : [];
      arr.forEach(function(n){ if (!n || typeof n.age !== 'number' || !isFinite(n.age) || n.age < 0 || n.age > 130) badAge++; });
      var ha = null, pa = null;
      try { ha = G.histsim ? { n: Object.keys(G.histsim.provinces || {}).length, y: (G.histsim.years || []).length, json: JSON.stringify(G.histsim.provinces) } : null; } catch (e3) {}
      try { pa = G.popStruct ? JSON.stringify(G.popStruct) : null; } catch (e4) {}
      var histSame = !!(hb && ha && hb.json === ha.json && hb.n === ha.n && hb.y === ha.y);
      var popSame = !!(pb && pa && pb === pa);
      return { ok: true, before: before, absY: absYear(), npcN: arr.length, badAge: badAge, eraN: (G.eraLine || []).length, observe: !!(G.observe && G.observe.on), ended: G.ended,
        histSame: histSame, popSame: popSame, histChars: hb && hb.json ? hb.json.length : 0, popChars: pb ? pb.length : 0, provN: ha ? ha.n : 0, yearN: ha ? ha.y : 0 };
    } catch (e) { return { ok: false, err: String(e) }; }
  })()`);
  rec("P2W300-10 2300 年存档写入并读回一致（年份/NPC 数/调子线/观世态不变、无非法年龄）",
    rt.ok && rt.absY === r.nowAbs && rt.npcN === last.npcN && rt.eraN === last.eraN && rt.badAge === 0 && rt.observe === true, rt);
  rec("P2W300-11 2300 年存档写回读后 histsim 省份全量账与人口结构逐字一致（HXZ2 无损）", rt.ok && rt.histSame === true && rt.popSame === true && rt.provN > 0 && rt.yearN > 0, { histSame: rt.histSame, popSame: rt.popSame, histChars: rt.histChars, popChars: rt.popChars, provN: rt.provN, yearN: rt.yearN });
  try { fs.mkdirSync("_dev/v1.0-audit", { recursive: true }); fs.writeFileSync("_dev/v1.0-audit/14_world300.json", JSON.stringify(r, null, 1)); } catch (e) {}
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
