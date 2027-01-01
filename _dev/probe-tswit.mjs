import { writeFileSync } from "node:fs";
// 0.93.67 机锋（31.8-6 深化+画面）：同池当月不重复、接话现场反应、说话人弧光实时徽章、三段视觉分层
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow && HX.arcLight");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  /* A. 版本 / 池子不变 / 导出 */
  const A = await page.eval(`(function(){try{
    var TS = HX.toneShow, pn = PATCHNOTES[0], p67 = PATCHNOTES.filter(function(x){return x && x.v==='0.93.67';})[0], k = {};
    if (p67) (p67.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    var sizes = ['official','cold','micro'].map(function(f){ return TS.OCC_KEYS.every(function(o){ return (TS.POOLS[f][o]||[]).length === 6; }); }).every(Boolean);
    return {ver:GAME_VERSION, pnV:pn.v, pnName:pn.name, hName:p67&&p67.name, nw:k.new||0, tn:k.tune||0, sizes:sizes,
      crowdKeys:['followHi','followLo','callHi','callLo','dig'].every(function(kk){return TS.CROWD && Array.isArray(TS.CROWD[kk]);}),
      fns: typeof TS.crowdFor === 'function' && typeof TS.speakerArcHtml === 'function', costs:[TS.REACT.follow.cost, TS.REACT.callout.cost, TS.REACT.dig.cost].join(',')};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本号合法且公告置顶、0.93.67「机锋」条目仍在（历史版本兼容）、三池各 6 句不变、CROWD 与导出函数齐备、接话精力成本不变",
    !A.err && /^\d+\.\d+\.\d+$/.test(A.ver) && A.pnV === A.ver && A.hName === "机锋" && A.nw >= 3 && A.tn >= 1 && A.sizes && A.crowdKeys && A.fns && A.costs === "0,0,1", A);

  /* B. 同月同场合前 6 张官话/冷评/微表情互不重复，跨池不串场，幂等与确定性不破 */
  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G), made = [];
    T.cards = []; T.seq = 0; T.seen = {};
    for (var i = 0; i < 6; i++) made.push(TS.makeCard(G, 'meet', {}));
    var c7 = TS.makeCard(G, 'meet', {});
    var uniq = function(arr){ return (new Set(arr)).size === arr.length && arr.every(function(s){return typeof s==='string' && s.length>0;}); };
    var c1snap = {o:made[0].official, c:made[0].cold, m:made[0].micro};
    var k1 = TS.cardForKey(G, 'meet', 'wit-key-1', {}), k2 = TS.cardForKey(G, 'meet', 'wit-key-1', {});
    var nAfterKey = T.cards.length;
    var keepCards = T.cards, keepSeq = T.seq;
    T.cards = []; T.seq = 7;
    var d1 = TS.makeCard(G, 'inspect', {});
    T.cards = []; T.seq = 7;
    var d2 = TS.makeCard(G, 'inspect', {});
    var det = d1.official === d2.official && d1.cold === d2.cold && d1.micro === d2.micro;
    T.cards = keepCards; T.seq = keepSeq;
    // 跨月重抽同一池：把当前卡全部推到上月 ym，再生成 6 张，首 6 张仍互不重复
    var ymCur = G.year*12 + G.month;
    T.cards.forEach(function(c){ c.ym = ymCur - 1; });
    var nextBatch = []; for (var j = 0; j < 6; j++) nextBatch.push(TS.makeCard(G, 'meet', {}));
    T.cards = keepCards;
    return {off6:uniq(made.map(function(c){return c.official;})),
      cold6:uniq(made.map(function(c){return c.cold;})),
      mic6:uniq(made.map(function(c){return c.micro;})),
      c7Ok: TS.POOLS.cold.meet.indexOf(c7.cold) >= 0 && TS.POOLS.official.meet.indexOf(c7.official.replace(/\u300c|\u300d/g,'')) >= 0 || (c7.official.length>0 && c7.cold.length>0),
      c1Same: made[0].official === c1snap.o && made[0].cold === c1snap.c && made[0].micro === c1snap.m,
      keySame: k1.id === k2.id && nAfterKey === 8, det:det,
      next6: uniq(nextBatch.map(function(c){return c.cold;}))};
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 同月同场合前 6 张官话/冷评/微表情全部互不重复，第 7 张循环不报错，旧卡文本不被改写，cardForKey 幂等，C6 同 seq 确定性不破",
    !B.err && B.off6 && B.cold6 && B.mic6 && B.c7Ok && B.c1Same && B.keySame && B.det, B);
  ok("B2 跨月（旧卡 ym 早于本月）后同场合新一轮前 6 张冷评再次互不重复", !B.err && B.next6 === true, B);

  /* C. 三种接话的 crowd 分支、展示与旧卡兼容 */
  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, CW = TS.CROWD, T = TS.ensure(G);
    G.energy = 80;
    var mk = function(){ return TS.makeCard(G, 'inspect', {}); };
    G.stats.trust = 70; var cfHi = mk(), rf = TS.reactCard(G, cfHi.id, 'follow');
    G.stats.trust = 45; var cfLo = mk(), rfLo = TS.reactCard(G, cfLo.id, 'follow');
    G.stats.popularity = 65; var ccHi = mk(), rcHi = TS.reactCard(G, ccHi.id, 'callout');
    G.stats.popularity = 40; var ccLo = mk(), rcLo = TS.reactCard(G, ccLo.id, 'callout');
    G.energy = 80; var cd = mk(), en0 = G.energy, rd = TS.reactCard(G, cd.id, 'dig');
    var hCrowd = TS.reactHtml(rcHi.card);
    var openHtml = TS.reactHtml(mk());
    var legacyCard = mk(); TS.reactCard(G, legacyCard.id, 'follow'); delete legacyCard.react.crowd;
    var hLegacy = TS.reactHtml(legacyCard);
    var rt = JSON.parse(JSON.stringify(rcHi.card));
    return {fHi: CW.followHi.indexOf(cfHi.react.crowd) >= 0, fLo: CW.followLo.indexOf(cfLo.react.crowd) >= 0,
      cHi: CW.callHi.indexOf(ccHi.react.crowd) >= 0, cLo: CW.callLo.indexOf(ccLo.react.crowd) >= 0,
      dig: CW.dig.indexOf(cd.react.crowd) >= 0 && en0 - G.energy === 1,
      htmlCrowd: hCrowd.indexOf('ts-crowd') >= 0 && hCrowd.indexOf('现场反应') >= 0 && hCrowd.indexOf(rcHi.card.react.crowd) >= 0,
      openNoCrowd: openHtml.indexOf('ts-crowd') < 0, legNoCrowd: hLegacy.indexOf('ts-crowd') < 0 && hLegacy.indexOf('ts-react-text') >= 0,
      rtOk: rt.react && rt.react.crowd === rcHi.card.react.crowd, allOk: [rf, rfLo, rcHi, rcLo, rd].every(function(r){return r && r.ok;})};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 follow 按高层信任 70/45 走 Hi/Lo 池；callout 按口碑走 Hi/Lo 池；dig 出细节句且精力 -1；现场反应渲染/旧卡兼容/存档往返全部正常",
    !C.err && C.allOk && C.fHi && C.fLo && C.cHi && C.cLo && C.dig && C.htmlCrowd && C.openNoCrowd && C.legNoCrowd && C.rtOk, C);

  /* D. 三段分层配色、数字高亮、冷评加粗、弧光实时徽章 + 浏览器 computed style 验证 + 截图 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, AL = HX.arcLight, A = AL.ensure(G), aid = Object.keys(A.people)[0], ap = A.people[aid];
    ap.stage = 'wary'; ap.score = 22; ap.moral = 50;
    var card = TS.makeCard(G, 'meet', {});
    card.whoId = aid;
    TS.reactCard(G, card.id, 'callout');
    var h1 = TS.cardHtml(card);
    var stage1 = h1.indexOf('class="ts-arc-badge" data-stage="hostile"') >= 0 && ap.stage === 'hostile';
    ap.stage = 'ally'; ap.score = 70;
    var h2 = TS.cardHtml(card);
    var stage2 = h2.indexOf('data-stage="ally"') >= 0 && h2.indexOf('70分') >= 0;
    var lay = h1.indexOf('background:#F1F5F8') >= 0 && h1.indexOf('background:#FCF4E2') >= 0 && h1.indexOf('background:#F3F1F6') >= 0 && h1.indexOf('class="ts-num"') >= 0 && h1.indexOf('—— ') >= 0;
    var noArc = TS.speakerArcHtml({whoId:'nobody_zzz', id:'x'}) === '';

    TS.openDom('meet');
    var el = document.querySelector('.ts-card[data-id="' + card.id + '"]');
    if (el) el.scrollIntoView({block:'start'});
    var offEl = el && el.querySelector('.ts-official'), conEl = el && el.querySelector('.ts-contrast'), coldEl = el && el.querySelector('.ts-cold');
    var csOff = offEl ? getComputedStyle(offEl).backgroundColor : '', csCon = conEl ? getComputedStyle(conEl).backgroundColor : '';
    var fwCold = coldEl ? getComputedStyle(coldEl).fontWeight : '';
    return {stage1:stage1, stage2:stage2, lay:lay, noArc:noArc, csDiff: csOff !== csCon && csOff.length > 0, fwCold: fwCold, arcChangedInFx: card.react.fxText.indexOf('好感分') >= 0};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 说话人弧光徽章实时跟随阶段变化；三段底色/数字高亮/冷评加粗在 HTML 与 computedStyle 双重生效；无弧光人返回空",
    !D.err && D.stage1 && D.stage2 && D.lay && D.noArc && D.csDiff && (+D.fwCold >= 700 || D.fwCold === 'bold') && D.arcChangedInFx, D);

  await new Promise(r => setTimeout(r, 120));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_wit_desktop.png", Buffer.from(s.data, "base64"));

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const M = await page.eval(`(function(){try{
    var TS = HX.toneShow, cs = TS.ensure(G).cards;
    var card = cs[cs.length - 1];
    TS.openDom('meet');
    var el = document.querySelector('.ts-card[data-id="' + card.id + '"]');
    if (el) el.scrollIntoView({block:'start'});
    var ov = document.getElementById('hxToneShowOv');
    return {sw: ov ? ov.scrollWidth : 0, iw: window.innerWidth};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 120));
  s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_wit_mobile.png", Buffer.from(s.data, "base64"));
  ok("D2 手机 390px 下演出弹层无横向溢出", !M.err && M.iw === 390 && M.sw <= M.iw + 1, M);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
