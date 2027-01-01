// 旧 2010/2025 开局存档「未来年份」追溯迁移验证（build .178，migrateAltEraSave）
// 走真实 save() → continueGame() 读档路径；证据落盘 out/v100_altsave.json
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof continueGame==='function'", 20000);

  async function run(seed, era) {
    return await page.eval(`(function(){
      var seed=${seed}, era=${era};
      window.confirm=function(){return true;};window.confirm2=function(){return true;};
      localStorage.clear();
      setSlot(2);
      // 1) 复刻旧版（170ceb2 之前）开局推演：基准年不拨回、不做 rebase
      var oP=window.prepAltEraWorld;
      window.prepAltEraWorld=function(years){
        var oR=window.render,oS=window.save,oE=window.endGame;
        window.render=function(){};window.save=function(){};window.endGame=function(){};
        for(var i=0;i<years;i++){G.year++;G.month=1;G.queue=[];G.ended=null;try{yearEnd();}catch(e){}}
        window.render=oR;window.save=oS;window.endGame=oE;
        G.year=1;G.month=1;G.queue=[];G.ended=null;
      };
      try{startGame('county',seed,'P06',null,null,null,null,null,'dynasty',era);}finally{window.prepAltEraWorld=oP;}
      G.queue=[];
      save();
      var newsBefore=(G.news&&G.news.items||[]).length;
      var rawSaved=localStorage.getItem(slotKey(2));
      // 2) 另开一局 2000 标准档并保存（好档对照）
      setSlot(1);
      startGame('county',seed+7,'P06');G.queue=[];save();
      // 3) 读回坏档（走 continueGame 真实路径）
      setSlot(2);G=null;continueGame();
      function stat(){
        var news=(G.news&&G.news.items)||[],ann=G.annals||[],live=(G.live&&G.live.ev)||[];
        var intl=(G.intl&&G.intl.log)||[],rum=(G.world&&G.world.rumors)||[],bond=(G.world&&G.world.bondLog)||[],gaz=G.gazette||[];
        var absArr=news.map(function(n){return typeof n.abs==='number'?n.abs:absYearOf(n.year);});
        var relAbs=news.map(function(n){return absYearOf(n.year);});
        var maxAbs=absArr.length?Math.max.apply(null,absArr):0, maxRel=relAbs.length?Math.max.apply(null,relAbs):0;
        var mismatch=news.filter(function(n){return absYearOf(n.year)!==n.abs;}).length;
        var annMax=ann.length?Math.max.apply(null,ann.map(function(x){return x.y||0;})):0;
        var annGMax=ann.length?Math.max.apply(null,ann.map(function(x){return absYearOf(x.g);})):0;
        var liveMax=0;live.forEach(function(e){liveMax=Math.max(liveMax,Math.floor((e.startAbs||0)/12),absYearOf(e.year));});
        var rumMax=0;rum.forEach(function(x){rumMax=Math.max(rumMax,absYearOf(x.year));});
        var intlMax=0;intl.forEach(function(x){intlMax=Math.max(intlMax,absYearOf(x.year));});
        var gazMax=0;gaz.forEach(function(x){gazMax=Math.max(gazMax,absYearOf(x.year));});
        var bondMax=0;bond.forEach(function(x){bondMax=Math.max(bondMax,absYearOf(x.y));});
        var lifeMax=0;npcsLoop: {var ns=(G.world&&G.world.npcs)||[];ns.forEach(function(n){(n.lifeEv||[]).forEach(function(e){var v=e.y<=1?absYearOf(e.y):e.y;lifeMax=Math.max(lifeMax,v);});});}
        return {cur:absYear(),sy:G.year===1?absYear():absYear(),mig:G._altEraMig||0,stat:G._altEraMigStat||null,
          newsN:news.length,maxAbs:maxAbs,maxRel:maxRel,mismatch:mismatch,annN:ann.length,annMax:annMax,annGMax:annGMax,liveMax:liveMax,
          rumMax:rumMax,intlMax:intlMax,gazMax:gazMax,bondMax:bondMax,lifeMax:lifeMax,rawSavedLen:(localStorage.getItem(slotKey(2))||'').length};
      }
      var r1=stat();
      // 4) 存档内仍存着坏档原始文本，先再读一次同一档：幂等（第二次因为 _altEraMig 随档保存，不会再减）
      var saveOut=JSON.stringify(grabSaveText(G));
      var r2;
      // 把迁移后的状态再写回槽 2 再读一次，验证随档标记持久化
      save();
      G=null;continueGame();
      r2=stat();
      // 5) 界面渲染：新闻中心屏文本不含未来年份
      G.screen='news';G.queue=[];
      var html='';try{render();html=document.body.textContent||'';}catch(e){html='ERR '+e.message;}
      var futureFound=[],snips=[],m=null,re=/(20\d\d)年(?!代)/g;
      while((m=re.exec(html))){if(+m[1]>era&&futureFound.length<6){futureFound.push(+m[1]);snips.push(html.slice(Math.max(0,m.index-50),m.index+40));}}
      return {era:era,before:{newsN:newsBefore},r1:r1,r2:r2,uiFuture:futureFound,snips:snips,htmlLen:html.length};
    })()`);
  }

  const a2010 = await run(961002, 2010);
  const a2025 = await run(515007, 2025);

  // 对照组：正确新档（正常 prep）与 2000 标准档读入后不应被动
  const ctrl = await page.eval(`(function(){
    window.confirm=function(){return true;};
    localStorage.clear();setSlot(3);
    startGame('county',4242,'P06',null,null,null,null,null,'dynasty',2010);G.queue=[];save();
    var beforeN=(G.news.items||[]).length;
    G=null;continueGame();
    var goodAfter={newsN:(G.news.items||[]).length,beforeN:beforeN,mig:G._altEraMig||0,skip:!(G._altEraMigStat)};
    localStorage.clear();setSlot(4);
    startGame('county',4242,'P06');G.queue=[];save();
    G=null;continueGame();
    var stdAfter={mig:G._altEraMig||0,skip:!(G._altEraMigStat),yr:G.year};
    return {goodAfter:goodAfter,stdAfter:stdAfter};
  })()`);

  const all = { a2010, a2025, ctrl };
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_altsave.json", JSON.stringify(all, null, 1));
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + " :: " + JSON.stringify(extra).slice(0, 600)); } };
  [a2010, a2025].forEach((r) => {
    const era = r.era, d = r.r1, r2 = r.r2;
    ok(`${era} 坏档迁移：所有条目年份 ≤ ${era}（新闻/编年/直播/风闻/国际/邸报/履历）`, d.cur === era && d.maxAbs <= era && d.maxRel <= era && d.annMax <= era && d.annGMax <= era && d.liveMax <= era && d.rumMax <= era && d.intlMax <= era && d.gazMax <= era && d.bondMax <= era && d.lifeMax <= era, d);
    ok(`${era} 坏档迁移：新闻 abs 与相对年换算一致（无错配）`, d.mismatch === 0, d);
    ok(`${era} 坏档迁移：保留预推演内容不丢空（新闻保留 ≥85%，只减偏移不全删）`, d.newsN >= Math.floor(r.before.newsN * 0.85) && d.newsN > 100, { before: r.before, after: d.newsN });
    ok(`${era} 幂等：再存再读一次年份与条数不变`, r2.newsN === d.newsN && r2.maxAbs === d.maxAbs && r2.annMax === d.annMax && r2.mismatch === 0, { r1: d.newsN + "/" + d.maxAbs, r2: r2.newsN + "/" + r2.maxAbs });
    ok(`${era} 界面：新闻中心渲染文本不含 ${era + 1}–${era + 10} 年份`, r.uiFuture.length === 0 && r.htmlLen > 200, { ui: r.uiFuture, snips: r.snips });
  });
  ok("对照：正确 2010 新档读入不受影响（无迁移记录、条数不变）", ctrl.goodAfter.mig === 0 && ctrl.goodAfter.skip && ctrl.goodAfter.newsN === ctrl.goodAfter.beforeN, ctrl.goodAfter);
  ok("对照：2000 标准档读入不受影响", ctrl.stdAfter.mig === 0 && ctrl.stdAfter.skip && ctrl.stdAfter.yr === 1, ctrl.stdAfter);
  ok("运行期无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
