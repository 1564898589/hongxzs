// 修改器改职位全局同步 + 事件按职位匹配专项探针：
// 同职让位（含自定义简称总议长↔总议事长）、中央领导席标本人且不挂别人、干部档案任职地/籍贯分开与中枢排名口径、
// 属地调任后 geoChain/playerRegionKey/mapSel/榜单 self/G.local 同步、旧层级队列事件撤下、DOM 一次点击生效、
// 撤销重做完整还原（含让位 NPC 与队列）、各层级 pickEvent 事件池不串层、存读档一致。
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.console&&HX.life", 25000);

  const res = [], detail = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 360));
  };

  await page.eval(`(function(){
    window.confirm = function(){ return true; };
    try { localStorage.clear(); } catch(e){}
    startGame('county', 515007, 'P06');
    G.queue = []; G.screen = null; render();
  })()`);

  // P1 中枢一把手：自定义简称「东澜国总议长」也认作同一席，原总议事长让位、领导席标本人、档案不挂别人
  const p1 = await page.eval(`(function(){
    var C = HX.console;
    var top = G.world.npcs.filter(function(x){ return x.tier==='state' && x.title==='东澜国总议事长' && x.alive && x.status==='active'; })[0];
    var topId = top && top.id, topName = top && top.name;
    var r = C.act('post', 'pc', JSON.stringify({ rank: 14, title: '东澜国总议长' }));
    var tn = topId && findNpc(topId);
    var seat = (G.leadership || []).filter(function(l){ return l.post === '东澜国总议事长'; })[0] || null;
    var lhHtml = leadershipScreenHtml();
    G.screen = 'dossier';
    var dh = dossierScreenHtml();
    G.screen = null;
    var rosterPart = dh.split('同层级干部名录')[1] || '';
    var mj = myJurisdiction();
    return {
      ok: !!(r && r.ok), silent: !!(r && r.silent), msg: r && r.msg,
      rank: G.rank, title: titleOf(G.rank), tStatus: tn && tn.status, tClose: tn && tn.close,
      seatPc: seat && seat.pc === true, seatNpcNull: seat && seat.npc === null,
      lhHasMe: lhHtml.indexOf('本人担任') >= 0, lhHasTopNameOnRow: (function(){
        var seg = lhHtml.split('东澜国总议事长')[1] || ''; return seg.slice(0, 400).indexOf(topName || '___') >= 0;
      })(),
      dhDuty: dh.indexOf('任职 ') >= 0, dhBirth: dh.indexOf('出生 ') >= 0, dhCenter: dh.indexOf('中枢统筹') >= 0,
      rosterHasOldTop: rosterPart.indexOf(topName || '___') >= 0,
      mjName: mj && mj.name, mjNation: !!(mj && (mj.isNation || mj.name === '全国')),
      screenSub: (function(){ G.screen='dossier'; var h=dossierScreenHtml(); G.screen=null; return h.indexOf('东澜国总议长') >= 0; })()
    };
  })()`);
  rec("P1 中枢任职：一次调用立即生效，简称「总议长」也能让原总议事长调离；中央班子席标本人、名录不再出现原任、中枢指标不再显示省榜第几名",
    p1.ok && !p1.silent && p1.rank === 14 && p1.title === '东澜国总议长' && p1.tStatus === 'transfer' && p1.tClose === false
    && p1.seatPc && p1.seatNpcNull && p1.lhHasMe && !p1.lhHasTopNameOnRow
    && p1.dhDuty && p1.dhBirth && p1.dhCenter && !p1.rosterHasOldTop && p1.mjNation, p1);

  // P2 属地调任：市长赴清川市，同名市长让位、geoChain/地图/榜单/态势/队列/档案同步
  const p2 = await page.eval(`(function(){
    var C = HX.console;
    var inc = G.world.npcs.filter(function(x){ return x.tier==='city' && x.status==='active' && x.alive; })[0];
    inc.title = '市长'; inc.jur = '清川市'; inc.place = '清川市'; inc.status = 'active';
    var incId = inc.id, oldIncNote = inc.note;
    G.queue = [
      { event: { id: 'q_town_test', title: '镇里旧卡', tier: ['town'], choices: [] } },
      { event: { id: 'q_nation_test', title: '中枢旧卡', tier: ['nation'], choices: [] } },
      { event: { id: 'q_chain_test', title: '链条专用卡', tier: ['town'], chainOnly: true, choices: [] } },
      { yearReport: true },
      { event: { id: 'q_city_test', title: '地市事件卡', tier: ['city'], choices: [] } }
    ];
    var r = C.act('post', 'pc', JSON.stringify({ rank: 6, city: '清川市' }));
    var incAfter = findNpc(incId);
    var gc = geoChain(), mj = myJurisdiction();
    var selfCity = (G.juris.city.list || []).filter(function(x){ return x.self; }).map(function(x){ return x.name; });
    var qIds = G.queue.map(function(it){ return it.event ? it.event.id : (it.yearReport ? 'YEARREPORT' : 'OTHER'); });
    G.screen = 'dossier';
    var dh = dossierScreenHtml();
    G.screen = null;
    var homeProv = (regionByKey(G.home) || {}).n || '';
    var cityRow = (G.juris.city.list || []).filter(function(x){ return x.name === '清川市'; })[0];
    var localMatch = cityRow && RANK_DIM.every(function(d){ return Math.abs(G.local[d.k] - Math.round(cityRow.dims[d.k])) <= 1; });
    return {
      ok: !!(r && r.ok), msg: r && r.msg, rank: G.rank, title: titleOf(G.rank), place: placeOf(G.rank),
      incStatus: incAfter && incAfter.status, incNote: incAfter && incAfter.note,
      gc0: gc[0], gcHasCity: gc.indexOf('清川市') >= 0,
      mjName: mj && mj.name, selfCity: selfCity,
      regKeyOk: playerRegionKey() === regionKeyByName(jurisNow().prov),
      mapSelK: G.mapSel && G.mapSel.k, regKey: playerRegionKey(), rankView: G.rankView || null,
      qIds: qIds, localMatch: localMatch,
      dhHasQingchuanDuty: dh.indexOf('任职 东澜省 · 清川市') >= 0 || (dh.indexOf('任职 ') >= 0 && dh.indexOf('清川市') >= 0),
      homeProv: homeProv, stillHasBirth: dh.indexOf('出生 ' + homeProv) >= 0
    };
  })()`);
  rec("P2 市长调任清川市：原市长让位、任职单位/面包屑/地图省份/榜单 self/G.local 同步，旧镇与中枢普通事件撤下而链条/年报/本市事件保留，档案任职地与籍贯分列",
    p2.ok && p2.rank === 6 && p2.title === '市长' && p2.place === '清川市人民政府'
    && p2.incStatus === 'transfer' && /调离/.test(p2.incNote || '')
    && p2.gc0 === '清川市' && p2.mjName === '清川市' && p2.selfCity.join(',') === '清川市'
    && p2.regKeyOk && p2.mapSelK === p2.regKey && !p2.rankView
    && p2.qIds.indexOf('q_town_test') < 0 && p2.qIds.indexOf('q_nation_test') < 0
    && p2.qIds.indexOf('q_chain_test') >= 0 && p2.qIds.indexOf('YEARREPORT') >= 0 && p2.qIds.indexOf('q_city_test') >= 0
    && p2.localMatch && p2.dhHasQingchuanDuty && p2.stillHasBirth, p2);

  // P3 跨省省长调任：地图高亮省份跟随新省而非出生地
  const p3 = await page.eval(`(function(){
    var C = HX.console;
    var r = C.act('post', 'pc', JSON.stringify({ rank: 8, prov: '天岚市' }));
    var homeKey = WORLD.home || 'P06', wantK = regionKeyByName('天岚市');
    var mj = myJurisdiction(), gc = geoChain();
    G.screen = 'dossier'; var dh = dossierScreenHtml(); G.screen = null;
    return { ok: !!(r && r.ok), rank: G.rank, prov2: G.place2 && G.place2.prov, regKey: playerRegionKey(), wantK: wantK, homeKey: homeKey,
      mapK: G.mapSel && G.mapSel.k, mjName: mj && mj.name, gcHasNew: gc.indexOf('天岚市') >= 0, dhDuty: dh.indexOf('任职 天岚市') >= 0 };
  })()`);
  rec("P3 跨省主政：地图玩家位置与地图选中省切到天岚市（不再钉在出生省），省榜 self/面包屑/档案任职标签同步",
    p3.ok && p3.rank === 8 && p3.prov2 === '天岚市' && p3.wantK && p3.regKey === p3.wantK && (p3.homeKey === p3.wantK || p3.regKey !== p3.homeKey)
    && p3.mapK === p3.regKey && p3.mjName === '天岚市' && p3.gcHasNew && p3.dhDuty, p3);

  // P4 DOM 实操：修改器面板只点一次「执行任免 / 调任」立即生效
  const p4 = await page.eval(`(function(){
    HX.console.open();
    HX.console.act('cat', 'person'); HX.console.act('sel', 'pc');
    var root = document.querySelector('.scr-sbx');
    if (!root) return { noRoot: true };
    var sel = root.querySelector('[data-sbx-in="prank"]');
    sel.value = '10';
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    var btn = document.querySelector('.scr-sbx [data-sbx="post"][data-a="pc"]');
    btn.click();
    var conf = HX.console._ui() && HX.console._ui().confirm;
    var afterRank = G.rank, deptOk = !!(G.dept && DEPT_MAP[G.dept]), place = placeOf(G.rank), title = titleOf(G.rank);
    if (typeof HX.console.close === 'function') HX.console.close();
    G.screen = null;
    return { rank: afterRank, conf: conf, deptOk: deptOk, place: place, title: title, uMsg: (HX.console._ui() && HX.console._ui().msg) || '' };
  })()`);
  rec("P4 修改器 DOM 一次点击生效：选职级 10（部长）后只点一下立即到中枢部委，无二次确认拦截",
    p4.rank === 10 && !p4.conf && p4.deptOk && p4.place.indexOf('政务院·') === 0 && p4.title === '部长', p4);

  // P5 撤销 / 重做完整还原：被让位 NPC 复原、榜单 self 还原、队列还原
  const p5 = await page.eval(`(function(){
    var C = HX.console;
    function go(k, a, b, c) { var r = C.act(k, a, b, c); if (r && r.silent) r = C.act(k, a, b, c); return r; }
    go('post', 'pc', JSON.stringify({ rank: 4, county: WORLD.county, title: '' }));
    var inc = G.world.npcs.filter(function(x){ return x.tier==='city' && x.status==='active' && x.alive; })[0];
    inc.title = '市长'; inc.jur = '清川市'; inc.place = '清川市'; inc.status = 'active'; inc.close = false; inc.note = '原任市长笔记';
    var incId = inc.id;
    G.queue = [{ event: { id: 'q_undo_town_ev', title: '县级队列测试卡', tier: ['county'], choices: [] } }];
    var before = {
      r: G.rank, p2: JSON.stringify(G.place2), qLen: G.queue.length,
      cSelf: (G.juris.county.list || []).filter(function(x){ return x.self; }).map(function(x){ return x.name; }).join(','),
      incStatus: inc.status, incNote: inc.note
    };
    var rMid = go('post', 'pc', JSON.stringify({ rank: 6, city: '清川市' }));
    var mid = { r: G.rank, incStatus: findNpc(incId).status, qLen: G.queue.length, hasUndoEv: G.queue.some(function(it){ return it.event && it.event.id === 'q_undo_town_ev'; }) };
    var u = go('undo');
    var afterU = {
      r: G.rank, p2: JSON.stringify(G.place2), qLen: G.queue.length,
      hasUndoEv: G.queue.some(function(it){ return it.event && it.event.id === 'q_undo_town_ev'; }),
      cSelf: (G.juris.county.list || []).filter(function(x){ return x.self; }).map(function(x){ return x.name; }).join(','),
      incStatus: findNpc(incId).status, incNote: findNpc(incId).note
    };
    var rd = go('redo');
    var afterR = { r: G.rank, incStatus: findNpc(incId).status, citySelf: (G.juris.city.list || []).filter(function(x){ return x.self; }).map(function(x){ return x.name; }).join(',') };
    return { rMidOk: !!(rMid && rMid.ok), before: before, mid: mid, uOk: !!(u && u.ok), afterU: afterU, rdOk: !!(rd && rd.ok), afterR: afterR };
  })()`);
  rec("P5 撤销/重做：让位 NPC 的职务状态与笔记、榜单 self、队列卡全部精确还原，重做再次生效",
    p5.rMidOk && p5.mid.r === 6 && p5.mid.incStatus === 'transfer' && !p5.mid.hasUndoEv
    && p5.uOk && p5.afterU.r === p5.before.r && p5.afterU.p2 === p5.before.p2 && p5.afterU.cSelf === p5.before.cSelf
    && p5.afterU.qLen === p5.before.qLen && p5.afterU.hasUndoEv && p5.afterU.incStatus === 'active' && p5.afterU.incNote === '原任市长笔记'
    && p5.rdOk && p5.afterR.r === 6 && p5.afterR.incStatus === 'transfer' && p5.afterR.citySelf === '清川市', p5);

  // P6 事件按职位：六个层级抽事件全部落在该层级 tier 与职级区间内
  const p6 = await page.eval(`(function(){
    var cases = [
      { r: 1, t: 'town', label: '副镇长', band: 'town' }, { r: 4, t: 'county', label: '县区长', band: 'county' }, { r: 6, t: 'city', label: '市长' },
      { r: 8, t: 'prov', label: '省级' }, { r: 10, t: 'nation', label: '部委部长', dept: 'mof' }, { r: 14, t: 'state', label: '中枢议事长' }
    ];
    var out = [], orig0 = G.origin;
    cases.forEach(function(cs, ci) {
      // 县直/市直起点的头两步留在本系统（orgTrackPost），测乡镇层级时显式切到乡镇起点出身
      if (cs.band) {
        var on = (ORIGIN_NODES || []).filter(function(n){ return originBandOf(n.key) === cs.band && !isLockedOrigin(n); })[0] || (ORIGIN_NODES || []).filter(function(n){ return originBandOf(n.key) === cs.band; })[0];
        if (on) G.origin = on.key;
      }
      HX.life.playerPostApply({ rank: cs.r, dept: cs.dept || '', title: '', prov: '', city: '', county: '', town: '' });
      // 清掉缓存可能残留的空字符串地区键
      G.queue = []; G.fired = []; G.facts = [];
      var tierNow = postTier(), seen = {}, badTier = 0, badRank = 0, draws = 0;
      var poolIds = [];
      for (var k = 0; k < 40; k++) {
        try { var cs0 = (typeof cdStore === 'function') ? cdStore() : null; if (cs0) Object.keys(cs0).forEach(function(key){ delete cs0[key]; }); } catch (e) {}
        var r = new RNG(G.seed + (ci + 1) * 1000 + k * 17);
        var e = pickEvent(null, r);
        if (!e) continue;
        draws++;
        seen[e.id] = 1;
        if (e.tier && e.tier.length && e.tier.indexOf(tierNow) < 0) badTier++;
        if (e.cond && ((e.cond.rankMin !== undefined && G.rank < +e.cond.rankMin) || (e.cond.rankMax !== undefined && G.rank > +e.cond.rankMax))) badRank++;
        if (poolIds.length < 5 && poolIds.indexOf(e.title || e.id) < 0) poolIds.push(e.title || e.id);
      }
      out.push({ t: cs.t, label: cs.label, rank: G.rank, tierNow: tierNow, draws: draws, uniq: Object.keys(seen).length, badTier: badTier, badRank: badRank, samples: poolIds });
    });
    G.origin = orig0;
    return out;
  })()`);
  rec("P6 六个层级（镇/县/市/省/部委/中枢）各抽 40 次事件：全部满足新层级与职级条件、每层级候选池充足（≥5 种）",
    Array.isArray(p6) && p6.length === 6 && p6.every(function(x){ return x.tierNow === x.t && x.draws >= 15 && x.uniq >= 5 && x.badTier === 0 && x.badRank === 0; }), p6);

  // P7 存读档往返：中枢职位、让位后的 NPC 状态、领导席归属读档后保持
  const p7 = await page.eval(`(function(){
    HX.life.playerPostApply({ rank: 14, title: '' });
    var topNameBefore = (G.leadership.filter(function(l){ return l.post === '东澜国总议事长'; })[0] || {});
    setSlot(3); save(); flushSave();
    G = null; continueGame();
    if (typeof safeBuildLeadership === 'function') safeBuildLeadership();
    var seat = (G.leadership || []).filter(function(l){ return l.post === '东澜国总议事长'; })[0] || null;
    var mj = myJurisdiction();
    return { rank: G.rank, title: titleOf(G.rank), tier: postTier(), seatPc: !!(seat && seat.pc), seatNpcNull: !!(seat && seat.npc === null),
      mjNation: !!(mj && (mj.isNation || mj.name === '全国')), uErr: (HX.ud.errors || []).length };
  })()`);
  rec("P7 存读档往返：读回后仍是中枢职位、领导席仍归本人不另挂 NPC、中枢榜单口径正确、无运行时错误",
    p7.rank === 14 && p7.tier === 'state' && p7.seatPc && p7.seatNpcNull && p7.mjNation && p7.uErr === 0 && page.errors.length === 0, p7);

  writeFileSync("_dev/v1.0-acceptance/out/postsync.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail }, null, 2));
  console.log("SUMMARY probe-postsync " + res.filter(Boolean).length + "/" + res.length);
}
