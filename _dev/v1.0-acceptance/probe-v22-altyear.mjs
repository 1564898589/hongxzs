// probe-v22-altyear.mjs —— V22 可选开局年代（2010/2025）年份基准修复验证：
// 推演期记成未来年份的新闻/现场直播/国际大事/编年/政策任期/人物履历/风闻/账本等应全部落在开局年及之前；
// 开局后新的一年新产的稿子仍落在正确年份；2000 标准开局不受影响；存读档往返一致。
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v22-altyear.mjs
// 输出：_dev/v1.0-acceptance/out/v22_altyear.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [], detail = {};
  const rec = (n, ok, d) => { res.push(ok); if (d !== undefined) detail[n] = d; console.log((ok ? "PASS " : "FAIL ") + n + "  :: " + JSON.stringify(d === undefined ? "" : d).slice(0, 460)); };

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__errs=[];
    window.onerror=function(m){window.__errs.push(String(m));};
    window.addEventListener('unhandledrejection',function(ev){window.__errs.push('rej:'+String(ev&&ev.reason));});
    window.confirm=function(){return true;};
    return true;
  })()`);

  /* A. 2010 家族长篇开局：各模块推演记录全部落在 2001–2010，无未来年份 */
  const a = await page.eval(`(function(){
    try{
      startGame('county', 961002, 'P06', null, null, null, null, null, 'dynasty', 2010); G.queue=[];
      function yrs(arr,fn){var o={};arr.forEach(function(x){var y=fn(x);o[y]=(o[y]||0)+1;});return o;}
      function mx(o){return Math.max.apply(null,Object.keys(o).map(Number));}
      function mn(o){return Math.min.apply(null,Object.keys(o).map(Number));}
      var news=(G.news&&G.news.items)||[], live=(G.live&&G.live.ev)||[], intl=(G.intl&&G.intl.log)||[], ann=G.annals||[];
      var T=(G.policy&&G.policy.terms)||[];
      var npcs=(G.world&&G.world.npcs)||[], rumors=(G.world&&G.world.rumors)||[], bond=(G.world&&G.world.bondLog)||[];
      var nAbs=yrs(news,function(n){return n.abs;});
      var nYr=yrs(news,function(n){return absYearOf(n.year);});
      var mismatch=news.filter(function(n){return absYearOf(n.year)!==n.abs;}).length;
      var liveY=yrs(live,function(e){return Math.floor(e.startAbs/12);});
      var liveR=yrs(live,function(e){return absYearOf(e.year);});
      var intlY=yrs(intl,function(e){return absYearOf(e.year);});
      var annY=yrs(ann,function(x){return x.y;});
      var annG=yrs(ann,function(x){return absYearOf(x.g);});
      var rumY=yrs(rumors,function(x){return absYearOf(x.year);});
      var bondY=yrs(bond,function(x){return absYearOf(x.y);});
      var npcLife=[]; npcs.forEach(function(n){ (n.lifeEv||[]).forEach(function(e){ npcLife.push(e.y<=1?absYearOf(e.y):e.y); }); });
      var npcTerms=[]; npcs.forEach(function(n){ (n.terms||[]).forEach(function(e){ npcTerms.push(e.y<=1?absYearOf(e.y):e.y); }); });
      var gazY=yrs(G.gazette||[],function(g){return absYearOf(g.year);});
      var waY=yrs((G.worldArc&&G.worldArc.news)||[],function(x){return absYearOf(x.year);});
      var yHistMax=0; (G.juris&&G.juris.prov&&G.juris.prov.list||[]).forEach(function(p){ (p.yHist||[]).forEach(function(h){ yHistMax=Math.max(yHistMax,absYearOf(h.y)); }); });
      return {
        sy:G.startYear, abs:absYear(), yr:G.year, mo:G.month, eraLineN:(G.eraLine||[]).length,
        newsN:news.length, newsMin:mn(nAbs), newsMax:mx(nAbs), newsYearMax:mx(nYr), mismatch:mismatch,
        liveN:live.length, liveMax:mx(liveY), liveRMax:mx(liveR), liveMin:mn(liveY),
        intlN:intl.length, intlMax:mx(intlY), intlMin:mn(intlY),
        annN:ann.length, annMax:mx(annY), annGMax:mx(annG),
        terms:T.map(function(t){return {idx:t.idx,absStart:t.absStart,absEnd:t.absEnd,sy:t.startYear};}),
        termsOk:T.every(function(t){return t.absStart<=2010&&t.idx===Math.floor((t.startYear-1)/5);}),
        lastTermAbs:T.length?T[T.length-1].absStart:-1,
        rumMax:rumors.length?mx(rumY):0, bondMax:bond.length?mx(bondY):0,
        npcLifeMax:npcLife.length?Math.max.apply(null,npcLife):0, npcTermMax:npcTerms.length?Math.max.apply(null,npcTerms):0,
        gazMax:Object.keys(gazY).length?mx(gazY):0, waMax:Object.keys(waY).length?mx(waY):0, yHistMax:yHistMax
      };
    }catch(e){return {err:String(e&&e.stack||e)};}
  })()`);
  rec("V22-Y1 2010 开局：新闻/直播/国际大事/编年/风闻/人物履历/邸报/档案/省账本年份全部 ≤ 2010 且与相对年换算一致",
    !a.err && a.sy === 2010 && a.abs === 2010 && a.yr === 1 && a.mo === 1 && a.eraLineN === 3
    && a.newsN > 50 && a.newsMin >= 2000 && a.newsMax <= 2010 && a.newsYearMax <= 2010 && a.mismatch === 0
    && a.liveN > 0 && a.liveMax <= 2010 && a.liveRMax <= 2010 && a.liveMin >= 2001
    && a.intlN > 0 && a.intlMax <= 2010 && a.intlMin >= 2000
    && a.annN > 0 && a.annMax <= 2010 && a.annGMax <= 2010
    && a.termsOk && a.lastTermAbs === 2010 && a.terms.length === 3
    && a.rumMax <= 2010 && a.bondMax <= 2010 && a.npcLifeMax <= 2010 && a.npcTermMax <= 2010
    && a.gazMax <= 2010 && a.waMax <= 2010 && a.yHistMax <= 2010, a);

  /* B. 开局后新的一年：新产的新闻/直播按 2011 落年，不再偏到未来 */
  const b = await page.eval(`(function(){
    try{
      G.year=2; G.month=3;
      var it=HX.news.add(G,{cat:'nation',title:'探针稿：开局第二年',body:['x'],importance:1});
      var live0=(G.live.ev||[]).length;
      var ev=HX.live.start(G,{kind:'figure',title:'探针直播',year:fin(G.year,0),stages:[{at:0,t:'t'}],total:3});
      return {absY:absYear(), newsAbs:it&&it.abs, newsYearAbs:it?absYearOf(it.year):-1,
        liveStartY:ev?Math.floor(ev.startAbs/12):-1, liveYearAbs:ev?absYearOf(ev.year):-1};
    }catch(e){return {err:String(e&&e.stack||e)};}
  })()`);
  rec("V22-Y2 2010 开局进入第二年（2011）：新稿新直播的绝对年与相对年换算都落在 2011",
    !b.err && b.absY === 2011 && b.newsAbs === 2011 && b.newsYearAbs === 2011 && b.liveStartY === 2011 && b.liveYearAbs === 2011, b);

  /* C. 2025 自由沙盒开局：25 年推演同样无未来年份 */
  const c = await page.eval(`(function(){
    try{
      startGame('county', 961005, 'P06', null, null, null, null, null, 'sandbox', 2025); G.queue=[];
      function mx(arr,fn){var m=0;arr.forEach(function(x){var v=fn(x);if(v>m)m=v;});return m;}
      var news=(G.news&&G.news.items)||[], live=(G.live&&G.live.ev)||[], intl=(G.intl&&G.intl.log)||[], ann=G.annals||[];
      var T=(G.policy&&G.policy.terms)||[];
      var mismatch=news.filter(function(n){return absYearOf(n.year)!==n.abs;}).length;
      return {sy:G.startYear, abs:absYear(), yr:G.year, eraLineN:(G.eraLine||[]).length,
        newsN:news.length, newsMax:mx(news,function(n){return n.abs;}), mismatch:mismatch,
        liveMax:mx(live,function(e){return Math.floor(e.startAbs/12);}),
        intlMax:mx(intl,function(e){return absYearOf(e.year);}),
        annMax:mx(ann,function(x){return x.y;}),
        termsN:T.length, termMax:mx(T,function(t){return t.absStart;}), lastTermAbs:T.length?T[T.length-1].absStart:-1,
        termsOk:T.every(function(t){return t.absStart<=2025&&t.idx===Math.floor((t.startYear-1)/5);})};
    }catch(e){return {err:String(e&&e.stack||e)};}
  })()`);
  rec("V22-Y3 2025 沙盒开局：25 年推演新闻/直播/国际大事/编年/政策任期全部 ≤ 2025，届次线与任期数随年代变长",
    !c.err && c.sy === 2025 && c.abs === 2025 && c.yr === 1 && c.eraLineN === 6
    && c.newsN > 100 && c.newsMax <= 2025 && c.mismatch === 0
    && c.liveMax <= 2025 && c.intlMax <= 2025 && c.annMax <= 2025
    && c.termsN === 6 && c.termMax <= 2025 && c.lastTermAbs === 2025 && c.termsOk, c);

  /* D. 2000 标准开局不受影响：无推演、新闻只在 2000 年、1 届调子 1 段任期 */
  const d = await page.eval(`(function(){
    try{
      startGame('county', 961002, 'P06', null, null, null, null, null, 'standard', 2000); G.queue=[];
      var news=(G.news&&G.news.items)||[];
      function mx(arr,fn){var m=0;arr.forEach(function(x){var v=fn(x);if(v>m)m=v;});return m;}
      return {sy:G.startYear, abs:absYear(), eraLineN:(G.eraLine||[]).length, termsN:(G.policy.terms||[]).length,
        newsN:news.length, newsMax:mx(news,function(n){return n.abs;}), newsMin:news.length?Math.min.apply(null,news.map(function(n){return n.abs;})):0,
        relMax:mx(news,function(n){return absYearOf(n.year);})};
    }catch(e){return {err:String(e&&e.stack||e)};}
  })()`);
  rec("V22-Y4 2000 标准开局不变：开局年 2000、1 届调子线、1 段任期、开局时没有预推演的历史新闻",
    !d.err && d.sy === 2000 && d.abs === 2000 && d.eraLineN === 1 && d.termsN === 1
    && d.newsN === 0 && d.newsMax === 0 && d.relMax === 0, d);

  /* E. 存读档往返：2010 开局落盘读回仍是 2010 年 1 月，未来年份不回流 */
  const e = await page.eval(`(function(){
    try{
      startGame('dynasty', 961006, 'P06', null, null, null, null, null, 'dynasty', 2010); G.queue=[];
      G.month=2; setSlot(1); save(); flushSave();
      G=null; continueGame();
      var news=(G.news&&G.news.items)||[];
      var mx=0; news.forEach(function(n){ if(n.abs>mx)mx=n.abs; });
      return {sy:G.startYear, abs:absYear(), yr:G.year, mo:G.month, newsN:news.length, newsMax:mx,
        eraLineN:(G.eraLine||[]).length, termsN:(G.policy&&G.policy.terms||[]).length};
    }catch(e){return {err:String(e&&e.stack||e)};}
  })()`);
  rec("V22-Y5 2010 开局存读档往返：仍为 2010 年 2 月，新闻最晚 2010 年、届次线与任期保留",
    !e.err && e.sy === 2010 && e.abs === 2010 && e.yr === 1 && e.mo === 2 && e.newsN > 50 && e.newsMax <= 2010
    && e.eraLineN === 3 && e.termsN === 3, e);

  /* F. 运行时错误 */
  const errs = await page.eval("window.__errs||[]");
  rec("V22-Y6 全程无 JS 运行时错误", Array.isArray(errs) && errs.length === 0, errs.slice(0, 3));

  const passed = res.filter(Boolean).length;
  console.log("SUMMARY " + passed + "/" + res.length);
  fs.writeFileSync(OUT + "/v22_altyear.json", JSON.stringify({ passed, total: res.length, detail }, null, 2));
}
