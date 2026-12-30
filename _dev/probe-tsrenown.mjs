import { writeFileSync } from "node:fs";
// 0.93.88 总望：四摊声望合计与三档总称谓，场面弹层标签下方展示
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515027,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.toneShow");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], TS = HX.toneShow, p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.88';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='总望', lead:pn.lead.slice(-1), nw:k.new||0, tn:k.tune||0,
      tot:(TS.STAND_TOTAL||[]).map(function(t){return t.at + ':' + t.name;}).join(','), fn: typeof TS.standTotal === 'function'};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 0.93.88「总望」公告置顶且版本无关、STAND_TOTAL 三档 12/24/36 与 standTotal 导出",
    !A.err && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === A.v && A.has && A.lead === "。" && A.nw >= 2 && A.tn >= 1 &&
    A.tot === "12:小有名气,24:左右逢源,36:八面玲珑" && A.fn === true, A);

  const B = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    function set(a,b,c,d){ T.stand.meet=a; T.stand.inspect=b; T.stand.banquet=c; T.stand.approve=d; }
    var out = {};
    set(0,0,0,0); out.s0 = TS.standTotal(G);
    set(3,3,3,2); out.s11 = TS.standTotal(G);
    set(3,3,3,3); out.s12 = TS.standTotal(G);
    set(6,6,10,6); out.s28 = TS.standTotal(G);
    set(10,10,10,10); out.s40 = TS.standTotal(G);
    return out;
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 总望汇总与分档：0 分尚未起名、11 分未达档、12 分小有名气（差 12 到左右逢源）、28 分左右逢源（最高摊饭局 10、差 8 到八面玲珑）、40 分八面玲珑已满",
    !B.err && B.s0.sum === 0 && B.s0.tier === 0 && B.s0.name === "尚未起名" && B.s0.next === 12 && B.s0.nextName === "小有名气" &&
    B.s11.sum === 11 && B.s11.tier === 0 && B.s11.next === 12 &&
    B.s12.sum === 12 && B.s12.tier === 1 && B.s12.name === "小有名气" && B.s12.next === 24 && B.s12.nextName === "左右逢源" &&
    B.s28.sum === 28 && B.s28.tier === 2 && B.s28.name === "左右逢源" && B.s28.next === 36 && B.s28.nextName === "八面玲珑" && B.s28.bestOcc === "banquet" && B.s28.best === 10 &&
    B.s40.sum === 40 && B.s40.tier === 3 && B.s40.name === "八面玲珑" && B.s40.next === 0, B);

  const C = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    T.stand.meet=6; T.stand.inspect=6; T.stand.banquet=10; T.stand.approve=6;
    TS.openDom('meet');
    var tot = document.querySelector('.ts-stand-total'), tabs = document.querySelector('.ts-tabs'), bar = document.querySelector('.ts-stand-bar');
    var tr = tot ? tot.getBoundingClientRect() : null, br = tabs ? tabs.getBoundingClientRect() : null, sr = bar ? bar.getBoundingClientRect() : null;
    return {has:!!tot, sum:tot?tot.getAttribute('data-sum'):null, tier:tot?tot.getAttribute('data-tier'):null, txt:tot?tot.textContent:'',
      orderOk: !!(tr && br && sr) && tr.top >= br.bottom - 1 && tr.bottom <= sr.top + 1};
  }catch(e){return {err:String(e)};}})()`);
  ok("C1 弹层标签与声望条之间渲染 .ts-stand-total（data-sum=28 / data-tier=2），文案含左右逢源与「再攒 8 点到「八面玲珑」」，位置在两者之间",
    !C.err && C.has && C.sum === "28" && C.tier === "2" && C.txt.indexOf("四摊声望合计") >= 0 && C.txt.indexOf("28") >= 0 &&
    C.txt.indexOf("左右逢源") >= 0 && C.txt.indexOf("再攒 8 点到「八面玲珑」") >= 0 && C.orderOk === true, C);

  const D = await page.eval(`(function(){try{
    var TS = HX.toneShow, before = JSON.stringify(G.toneShow);
    TS.standTotal(G); TS.standTotal();
    var after = JSON.stringify(G.toneShow);
    var old = { year:G.year, month:G.month, toneShow:{v:1, seq:0, lastYm:0, cards:[], byOcc:{}, seen:{}, stand:{}, standGot:{} } };
    var st = TS.standTotal(old);
    return {pure: before === after, oldSum: st.sum, oldTier: st.tier, oldName: st.name, keys: Object.keys(G.toneShow).join(',')};
  }catch(e){return {err:String(e)};}})()`);
  ok("D1 standTotal 只读不改存档（JSON 前后一致）；旧档无 stand 数据时合计 0、尚未起名",
    !D.err && D.pure === true && D.oldSum === 0 && D.oldTier === 0 && D.oldName === "尚未起名", D);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 180));
  const E = await page.eval(`(function(){try{
    var TS = HX.toneShow, T = TS.ensure(G);
    T.stand.meet=10; T.stand.inspect=10; T.stand.banquet=10; T.stand.approve=10;
    TS.openDom('meet');
    var ov = document.getElementById('hxToneShowOv'), tot = document.querySelector('.ts-stand-total'), bar = document.querySelector('.ts-stand-bar');
    return {ovScrollW: ov.scrollWidth, winW: window.innerWidth, txt: tot ? tot.textContent : '', hasMax: tot ? tot.textContent.indexOf('已达最高总望') >= 0 : false,
      totOver: tot ? (tot.getBoundingClientRect().right > window.innerWidth + 1) : true,
      barOver: bar ? (bar.getBoundingClientRect().right > window.innerWidth + 1) : true};
  }catch(e){return {err:String(e)};}})()`);
  await new Promise(r => setTimeout(r, 150));
  let s = await page.send("Page.captureScreenshot", {});
  writeFileSync("_dev/_shot_tsrenown_m.png", Buffer.from(s.data, "base64"));
  ok("E1 手机 390px 总望行与声望条不横向溢出，满档显示「已达最高总望」",
    !E.err && E.ovScrollW <= E.winW + 1 && E.hasMax && E.totOver === false && E.barOver === false, E);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
