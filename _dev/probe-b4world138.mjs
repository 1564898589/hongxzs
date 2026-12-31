// 1.3.8 第4批：财政债务/全量工商口径/邸报商情/指挥中心/派系实权份额
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); } };

  const A = await page.eval(`(() => {
    startGame('prov', 515007, 'P06');
    G.queue = [];
    var rs = (G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; });
    var html = HX.command.screenHtml();
    var div = document.createElement('div'); div.innerHTML = html;
    var txt = div.innerText.replace(/\\s+/g, ' ');
    var tot = { debt: 0, gdp: 0, mktStock: 0, mktFounded: 0, mktClosed: 0, mktJobs: 0 };
    rs.forEach(function (r) { var L = r.ledger || {};
      tot.debt += (L.debt || 0); tot.gdp += (r.gdp || 0) * 10000;
      tot.mktStock += (L.mktStock || 0); tot.mktFounded += (L.mktFounded || 0); tot.mktClosed += (L.mktClosed || 0); tot.mktJobs += (L.mktJobsAdd || 0); });
    var fst = HX.factions.stats(G);
    var psum = 0; fst.powerList.forEach(function (r) { psum += r.powerShare; });
    var sorted = true; for (var i = 1; i < fst.powerList.length; i++) if (fst.powerList[i - 1].powerShare < fst.powerList[i].powerShare) sorted = false;
    var allPos = fst.powerList.every(function (r) { return r.members > 0 ? r.powerShare > 0 : true; });
    var pcts = (txt.match(/(\\d+(?:\\.\\d+)?)% · 样本/g) || []).map(function (s) { return parseFloat(s); });
    var psumInd = pcts.reduce(function (a, b) { return a + b; }, 0);
    return { debt: tot.debt, gdp: tot.gdp, ratio: Math.round(tot.debt / tot.gdp * 100), mktStock: tot.mktStock, mktFounded: tot.mktFounded, mktClosed: tot.mktClosed, mktJobs: tot.mktJobs,
      hasKpi: ['市场主体', '城镇就业', '债务余额', '实权份额', '产业禀赋', '招商在建'].map(function (k) { return [k, txt.indexOf(k) >= 0]; }),
      pcts: pcts, psumInd: Math.round(psumInd * 10) / 10, psum: Math.round(psum * 1000) / 1000, sorted: sorted, allPos: allPos,
      powerList: fst.powerList.map(function (r) { return { k: r.k, members: r.members, ps: Math.round(r.powerShare * 1000) / 1000 }; }),
      txtHead: txt.slice(0, 420) };
  })()`);
  ok("A1 指挥中心债务余额非 0 且债务率约 30%", A.debt > 0 && A.ratio >= 20 && A.ratio <= 45, { debt: A.debt, ratio: A.ratio });
  ok("A2 全量工商口径：市场主体/新登记/注销/就业净增均有真实数", A.mktStock > 1000 && A.mktFounded > 0 && A.mktClosed > 0 && Math.abs(A.mktJobs) > 0, { s: A.mktStock, f: A.mktFounded, c: A.mktClosed, j: A.mktJobs });
  ok("A3 8 格 KPI 与口径说明齐全", A.hasKpi.every(function (x) { return x[1]; }), A.hasKpi);
  ok("A4 产业结构按 GDP×禀赋加权且占比合计 100%", A.pcts.length === 5 && A.psumInd >= 99 && A.psumInd <= 101, { pcts: A.pcts, sum: A.psumInd });
  ok("A5 派系实权份额：五派均非零、合计 1、按份额降序", A.allPos && A.sorted && Math.abs(A.psum - 1) < 0.02, { psum: A.psum, sorted: A.sorted, list: A.powerList });

  const B = await page.eval(`(() => {
    var rs = (G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; });
    var y0 = G.year, out = { years: [], newsTexts: [] };
    for (var i = 0; i < 4; i++) {
      G.year = y0 + i + 1; G.month = 1;
      var reports = [];
      try { economyYearTick(reports); } catch (e) { out.ecErr = String(e); }
      try { HX.dyn.yearTick(G, reports); } catch (e2) { out.dynErr = String(e2); }
      try { HX.news.tick(G, reports); } catch (e3) { out.newsErr = String(e3); }
      var totDebt = 0, zero = 0, mkF = 0, mkC = 0, mkJ = 0, mkS = 0;
      rs.forEach(function (r) { var L = r.ledger || {};
        totDebt += (L.debt || 0); if (!(L.debt > 0)) zero++;
        mkF += (L.mktFounded || 0); mkC += (L.mktClosed || 0); mkJ += (L.mktJobsAdd || 0); mkS += (L.mktStock || 0); });
      out.years.push({ y: G.year, debt: Math.round(totDebt), zero: zero, mkF: mkF, mkC: mkC, mkJ: Math.round(mkJ * 10) / 10, mkS: mkS });
    }
    var nw = G.dyn.news || [];
    out.newsTexts = nw.map(function (x) { return x.text; });
    var absNow = absYear();
    out.futureNews = nw.filter(function (x) { return x.abs > absNow; }).length;
    out.dup = out.newsTexts.length - (new Set(out.newsTexts)).size;
    out.newsDates = nw.slice(0, 6).map(function (x) { return x.abs + '-' + x.m; });
    /* 邸报：注入未来稿与未来大会，渲染后不应出现 */
    G.dyn.news.unshift({ abs: absNow + 2, y: G.year, m: 1, text: 'ZZFUTURENEWS' });
    G.gazette = G.gazette || [];
    G.gazette.unshift({ abs: absNow + 2, month: 1, type: 'congress', title: 'ZZFUTURECONGRESS', text: 'future' });
    var gz = gazetteHtml();
    out.gzFuture = gz.indexOf('ZZFUTURE') >= 0;
    out.gzBiz = gz.indexOf('市场主体') >= 0 && gz.indexOf('万户') >= 0 && gz.indexOf('重点监测企业样本') >= 0;
    out.gzOld = gz.indexOf('本省在营 <b>') >= 0;
    out.gzDup = /今年新登记企业 1 家，市场主体又添了一批/.test(gz);
    var d2 = document.createElement('div'); d2.innerHTML = gz;
    out.gzDates = (d2.innerText.match(/20\\d\\d年\\d+月/g) || []).filter(function (s) { var m = /(20\\d\\d)年(\\d+)月/.exec(s); return parseInt(m[1], 10) > absNow; });
    G.dyn.news = G.dyn.news.filter(function (x) { return x.text !== 'ZZFUTURENEWS'; });
    G.gazette = G.gazette.filter(function (x) { return x.title !== 'ZZFUTURECONGRESS'; });
    return out;
  })()`);
  ok("B1 连推 4 年经济/商情/新闻不抛错", !B.ecErr && !B.dynErr && !B.newsErr, { ec: B.ecErr, dyn: B.dynErr, news: B.newsErr });
  ok("B2 逐年债务余额始终为正（无省份归零）", B.years.every(function (x) { return x.zero === 0 && x.debt > 0; }), B.years);
  ok("B3 全量工商指标逐年为正且随年份变化", B.years.every(function (x) { return x.mkF > 0 && x.mkC > 0 && x.mkS > 0; }) && new Set(B.years.map(function (x) { return x.mkF; })).size > 1, B.years);
  ok("B4 商情新闻不重复、日期不超前", B.dup === 0 && B.futureNews === 0 && B.newsTexts.length >= 4, { dup: B.dup, future: B.futureNews, dates: B.newsDates, texts: B.newsTexts.slice(0, 3) });
  ok("B5 邸报过滤未来稿与未来大会", B.gzFuture === false && B.gzDates.length === 0, { fut: B.gzFuture, dates: B.gzDates });
  ok("B6 邸报商情用全量口径并保留样本小字", B.gzBiz === true && B.gzOld === false && B.gzDup === false, { biz: B.gzBiz, old: B.gzOld, dup: B.gzDup });

  const C = await page.eval(`(() => {
    var rs = (G.juris.prov.list || []).filter(function (x) { return x && !x.isNation; });
    var r = rs[0]; var L = r.ledger;
    L.debt = 10; delete L.mktStock; delete L.mktFounded; delete L.mktClosed; delete L.mktJobsAdd;
    HX.economy.initFiscal(G.juris, G.year);
    var want = Math.round((r.gdp || 0) * 10000 * 0.30);
    return { debt: L.debt, want: want, ok: Math.abs(L.debt - want) <= Math.max(2, want * 0.001), mkt: L.mktStock, founded: L.mktFounded };
  })()`);
  ok("C1 旧档债务 10 万元/缺全量工商字段时自动修复", C.ok && C.mkt > 0 && C.founded > 0, C);

  console.log("SUMMARY pass=" + pass + " fail=" + fail + " total=" + (pass + fail));
}
