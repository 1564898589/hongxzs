// 0.93.134「分档」（P0-1）探针：分层存档、IndexedDB 大容量溢出兜底、G.annalsArc 永不丢史、热态瘦身、SAVE_PEND 竞态修复
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 600)); }
}

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',930101,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.juris && HX.idbStore && typeof annalsAll==='function'");
  await sleep(150);

  // 1. 开局初始化 G.dynasty + G.annalsArc，SHAPE_MISS=0，读档无 gen 0->1 跳变
  const r1 = await page.eval(`(function(){
    setSlot(1); save(); flushSave();
    var g0 = G.dynasty ? G.dynasty.gen : -1;
    var shapeMiss = (typeof SHAPE_MISS !== 'undefined' ? SHAPE_MISS.slice() : []);
    var hasPolicyPack = SAVE_PACK_FIELDS.indexOf('policy') >= 0;
    var packAfter = SAVE_PACK_AFTER;
    G = null; continueGame();
    var g1 = G && G.dynasty ? G.dynasty.gen : -1;
    return { g0: g0, g1: g1, shapeMiss: shapeMiss, hasPolicyPack: hasPolicyPack, packAfter: packAfter };
  })()`);
  ok("P0-1.1 开局即建 G.dynasty(gen=1)、SHAPE_MISS=0、policy 进压缩且阈值 3.6M、首读档无 gen 跳变",
    r1.g0 === 1 && r1.g1 === 1 && r1.shapeMiss.length === 0 && r1.hasPolicyPack && r1.packAfter === 3600000, r1);

  // 2. G.annals 超 400 条无损归档进 G.annalsArc，永不丢 2000 年编年且存读档往返完整
  const r2 = await page.eval(`(function(){
    for (var i = 0; i < 520; i++) {
      hxAnnalsLine(i % 5 === 0 ? 'pol' : 'econ', '第' + (2000 + Math.floor(i / 10)) + '年测试编年#' + i);
    }
    annalsFoldExcess(G, 400, 100);
    var hotN = G.annals.length;
    var chunksN = G.annalsArc.chunks.length;
    var all0 = annalsAll(G);
    var firstY0 = all0[0] ? all0[0].y : -1;
    var firstT0 = all0[0] ? all0[0].t : '';
    var lastT0 = all0[all0.length - 1] ? all0[all0.length - 1].t : '';
    setSlot(1); save(); flushSave();
    G = null; continueGame();
    var all1 = annalsAll(G);
    return {
      hotN: hotN, chunksN: chunksN, total0: all0.length, total1: all1.length,
      firstY0: firstY0, firstY1: all1[0] ? all1[0].y : -1,
      sameHead: all1[0] && all1[0].t === firstT0,
      sameTail: all1[all1.length - 1] && all1[all1.length - 1].t === lastT0,
      htmlHas2000: annalsHtml().indexOf('2000') >= 0
    };
  })()`);
  ok("P0-1.2 编年史超 400 条无损折叠进 G.annalsArc，存读档后 521 条全在且 2000 年首条不丢",
    r2.hotN <= 400 && r2.hotN >= 350 && r2.chunksN >= 1 && r2.total0 === 521 && r2.total1 === 521 && r2.firstY0 === 2000 && r2.firstY1 === 2000 && r2.sameHead && r2.sameTail && r2.htmlHas2000, r2);

  // 3. worldArc 新闻瘦身（>420 条精简正文但检索完整）+ globecon 已关闭企业精简
  const r3 = await page.eval(`(function(){
    var A = HX.worldArc.ensure(G);
    var n0 = A.news.length;
    for (var k = 0; k < 460; k++) {
      HX.worldArc.mirror(G, { id: 'tp_' + k, title: '归档测试稿#' + k + ' 东澜工业观察', sub: '副题', abs: 2001 + Math.floor(k / 40), month: (k % 12) + 1,
        cat: 'economy', importance: 1, place: '东澜', people: [], pn: {}, eventKey: 'tp:' + k, related: { country: 'donglan' },
        body: ['正文一段测试内容比较长'.repeat(4), '正文二段'.repeat(4), '正文三段'], facts: [{ k: 'a', v: '1' }, { k: 'b', v: '2' }] });
    }
    var slimmed = A.news.filter(function(x){ return x && x.slim; }).length;
    var searchable = HX.worldArc.newsSearch(G, { q: '归档测试稿#5' }).length;
    var st = HX.globe.ensure(G);
    var f0 = st.firms[0];
    f0.status = 'bankrupt'; f0.closedYear = absYear() - 3;
    f0.bars = [[1,2,3,4,5,6],[2,2,3,4,5,6]]; f0.actions = [{y:2000}]; f0.subs = [{name:'s'}];
    HX.globe.tick(G);
    return { n0: n0, slimmed: slimmed, searchable: searchable, closedSlimOk: f0.bars.length === 0 && f0.actions.length === 0 && f0.subs.length === 0 && f0.hist.length <= 2 };
  })()`);
  ok("P0-1.3 worldArc 超 420 条自动精简旧稿正文且仍可检索；globecon 关闭满 2 年企业清 K 线保身份",
    r3.slimmed >= 100 && r3.searchable >= 1 && r3.closedSlimOk, r3);

  // 4. 三槽超大存档溢出至 IndexedDB：强制超配额写入 3 个 3.5M 档，全成功且清内存后可从 IndexedDB 跨刷新读回
  const r4 = await page.eval(`(async function(){
    var base = JSON.parse(grabSaveText(G));
    // 构造 3 份各 ~3.6M 的不可压缩大载荷（高熵伪随机串，确保 localStorage 3 槽必撞 5MiB 墙）
    function bigNoise(seed, len) {
      var s = seed >>> 0, out = [];
      for (var i = 0; i < len; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; out.push(String.fromCharCode(65 + (s % 26))); }
      return out.join('');
    }
    var res = [];
    for (var sl = 1; sl <= 3; sl++) {
      var copy = JSON.parse(JSON.stringify(base));
      copy.pcName = '大档测试' + sl;
      copy.__lcPad = bigNoise(1000 + sl * 77, 3200000);
      var txt = JSON.stringify(copy);
      writeSaveText(txt, sl);
      await new Promise(function(r){ setTimeout(r, 40); });
      var onLs = localStorage.getItem(slotKey(sl)) || '';
      var isStub = onLs.indexOf('"$hxIdb"') >= 0;
      var info = slotInfo(sl);
      res.push({ sl: sl, fail: SAVE_FAIL, onLsLen: onLs.length, isStub: isStub, infoEmpty: info.empty, infoName: info.name, memOk: !!(SAVE_IDB_MEM[slotKey(sl)] && SAVE_IDB_MEM[slotKey(sl)].txt) });
    }
    // 等待防抖写入落盘至 IndexedDB，再验证跨刷新异步读回第 3 槽
    await new Promise(function(r){ setTimeout(r, 380); });
    var k3 = slotKey(3);
    delete SAVE_IDB_MEM[k3];
    var syncCleared = !SAVE_IDB_MEM[k3];
    var fromIdb = await HX.idbStore.get(k3);
    var idbParsed = fromIdb && fromIdb.txt ? JSON.parse(fromIdb.txt) : null;
    // 验证 delSlot 清理 SAVE_PEND 竞态
    setSlot(3); SAVE_PEND = { ref: G, slot: 3 }; SAVE_DEFER = true;
    delSlot(3);
    var pendCleared = !SAVE_PEND;
    var slot3Gone = !localStorage.getItem(k3) && !SAVE_IDB_MEM[k3];
    return { res: res, syncCleared: syncCleared, idbReadOk: !!(idbParsed && idbParsed.pcName === '大档测试3'), pendCleared: pendCleared, slot3Gone: slot3Gone };
  })()`);
  ok("P0-1.4 三槽 3.2M 大档撞配额自动降级 IndexedDB 索引桩、SAVE_FAIL 为空、清内存后可从 IDB 读回、delSlot 清 SAVE_PEND",
    r4.res.every(x => x.fail === "" && !x.infoEmpty && x.memOk) && r4.res.some(x => x.isStub) && r4.idbReadOk && r4.pendCleared && r4.slot3Gone, r4);

  // 5. 旧档/损坏档世界名册缺失或缺 npcs 数组，且辖区同时缺失：读档先补容器重建，不崩且补齐辖区
  const r5 = await page.eval(`(function(){
    var base = JSON.parse(grabSaveText(G));
    var res = [];
    [ {world:{seq:0}, juris:null}, {world:null, juris:null} ].forEach(function(mut, idx){
      var o = JSON.parse(JSON.stringify(base));
      Object.keys(mut).forEach(function(k){ o[k] = mut[k]; });
      writeSaveText(compactSaveText(JSON.stringify(o), true), 2);
      G = null;
      try {
        setSlot(2); continueGame();
        res.push({ idx: idx, ok: !!(G && G.world && G.world.npcs && G.world.npcs.length > 50 && G.juris && G.juris.prov), npcs: (G && G.world && G.world.npcs ? G.world.npcs.length : 0), jurisOk: !!(G && G.juris && G.juris.prov) });
      } catch (e) { res.push({ idx: idx, ok: false, err: String(e && e.stack || e).slice(0, 450) }); }
    });
    setSlot(1); G = null; continueGame();
    return res;
  })()`);
  ok("P0-1.5 旧档世界名册缺失或缺 npcs 列表且辖区同缺时读档补齐重建不报错", r5.length === 2 && r5.every(x => x.ok && x.jurisOk), r5);

  const errs = (page.errors || []).filter(e => !/favicon|Failed to load resource/.test(e));
  ok("P0-1.6 全程无控制台脚本异常", errs.length === 0, errs.slice(0, 3));
  console.log("SUMMARY probe-p0-save " + pass + "/" + (pass + fail));
  if (fail) process.exitCode = 1;
}
