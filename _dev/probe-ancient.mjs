// 双音乐模式探针（古风手动播放器规则）：
// 原声模式不受影响；古风缺素材时不自动切、拒绝切库；注入测试索引后切古风不自动开唱，玩家点播放/切歌才响；
// 场景/普通危机事件不强制切歌；特殊事件专属配乐（ev.bgm）彩蛋插播后回到手选曲；鉴赏室试听结束回到手选曲；
// 缺文件标记与 map 降级 API 仍有效；设置界面双端布局；刷新保持曲库但保持安静。
// 用法：node _dev/cdp.mjs _dev/probe-ancient.mjs
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = "typeof HX!=='undefined'&&HX.musicdyn&&HX.ancient&&document.getElementById('mxDock')&&typeof startGame==='function'";
  const open = async () => { await page.goto(B + "?dev=1"); await page.waitFor(ready, 20000); await sleep(700); };
  const start = async () => {
    await page.eval("(function(){window.confirm=function(){return true;};localStorage.removeItem('hx_ancient_idx_v1');localStorage.removeItem('hx_ancient_player_v1');startGame('county',515007,'P06');G.queue=[];return true;})()");
    await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
    await page.eval("HX.musicdyn._gap(0)");
  };
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + String(JSON.stringify(extra === undefined ? null : extra)).slice(0, 700)); } };
  const E = async (expr) => { try { return await page.eval("(function(){try{return (" + expr + ");}catch(e){return {err:String(e)};}})()"); } catch (e) { return { err: e.message.slice(0, 200) }; } };
  const IDX = { lingerMs: 900, tracks: [
    { id: "t-daily", file: "/music/renjian.mp3", title: "测试·人间", mood: ["daily"], loop: "yes" },
    { id: "t-gov", file: "/music/gov-night.mp3", title: "测试·官署夜", mood: ["official", "court", "menu", "history"], loop: "yes", gain: 0.8, fadeIn: 1700 },
    { id: "t-tense1", file: "/music/crisis-front.mp3", title: "测试·风前", mood: ["tense"], phase: "pre" },
    { id: "t-tense2", file: "/music/intl-crisis.mp3", title: "测试·风起", mood: ["tense", "escalate"], phase: "escalate" },
    { id: "t-grief", file: "/music/luomu-lonely.mp3", title: "测试·余烬", mood: ["grief"], phase: "grief", loop: "no" },
  ] };
  const evJSON = JSON.stringify(IDX);

  // 拦掉真实 index.json 并关掉内置兜底，专门测「素材真的不在」时的降级边界；随后用 _setIndex 注入测试索引
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: "(()=>{try{window.__HX_ANC_NO_BUILTIN=true;var of=window.fetch&&window.fetch.bind(window);if(of){window.fetch=function(u,o){var s=String((u&&u.url)||u||'');if(s.indexOf('assets/audio/ancient/index.json')>=0)return Promise.reject(new Error('probe-ancient: stub missing index'));return of(u,o);};}}catch(e){}})()" });

  await open(); await start();
  // M1 默认原声
  const a1 = await E("({cfg:HX.musicdyn.cfg(),file:HX.musicdyn._want().file,anc:HX.musicdyn.ancient(),btns:document.querySelectorAll('[data-mus-act=\"libMode\"]').length,dis:Array.from(document.querySelectorAll('[data-mus-act=\"libMode\"]')).some(function(b){return b.disabled;})})");
  ok("M1 默认曲库=游戏原声、逻辑曲目路径不变、设置里两枚曲库按钮、古风按钮可点且不置灰", !a1.err && a1.cfg.libMode === "ost" && /^music\/(shanhe|shitu)\.mp3$/.test(a1.file) && a1.btns >= 1 && !a1.dis && a1.anc.n === 0, a1);
  const a2 = await E("(function(){var r=HX.musicdyn.setLibMode('ancient',{silent:true});return {r:r,mode:HX.musicdyn.cfg().libMode};})()");
  ok("M2 古风索引缺失时拒绝切换、模式仍是原声", !a2.err && a2.r === false && a2.mode === "ost", a2);

  // M3 注入索引切古风：不自动开唱；玩家点播后才响
  const a3 = await E("(function(){HX.ancient._setIndex(" + evJSON + ");HX.musicdyn.ancPause();var r=HX.musicdyn.setLibMode('ancient',{silent:true});G.queue=[];G.screen=null;HX.musicdyn.frame(true);var w=HX.musicdyn._want(),st=HX.musicdyn.status();var fm=HX.ancient.map(HX.music.byId('shanhe'),null);return {r:r,mode:HX.musicdyn.cfg().libMode,w:w,wFile:w&&w.file,st:st,fm:fm,ps:HX.ancient.playerState()};})()");
  ok("M3 切到古风后不自动开唱（_want 为 null，状态未播放），map 翻译 API 仍保留古风标记/增益/淡入", !a3.err && a3.r === true && a3.mode === "ancient" && a3.w && a3.w.id === null && !a3.st.playing && !a3.ps.playing && a3.fm.sub === "古风" && a3.fm.fadeMs === 1700 && a3.fm.gain === 0.8, { w: a3.w, st: a3.st && a3.st.playing, ps: a3.ps });

  const a3b = await E("(function(){HX.musicdyn.ancPlay(1);return {f:HX.musicdyn.status().file};})()");
  await sleep(2100);
  const a3s = await E("({status:HX.musicdyn.status(),ps:HX.ancient.playerState()})");
  ok("M3b 玩家点播放后播选中曲目（第2首 t-gov），同一时刻只有一路音频", a3b.f === "/music/gov-night.mp3" && a3s.status.file === "/music/gov-night.mp3" && a3s.status.aid === "t-gov" && a3s.status.playing && a3s.status.liveAudios <= 1, a3s.status);

  // M4 普通危机事件与切屏不强制换歌
  const a4 = await E("(function(){G.screen='meeting';HX.musicdyn.frame(true);G.screen=null;G.queue=[{event:{id:'audcrisis',cat:'crisis',crisis:true,title:'审计危机',body:'风声很紧',choices:[]}}];HX.musicdyn.frame(true);return {w:HX.musicdyn._want(),st:HX.musicdyn.status()};})()");
  ok("M4 普通危机事件与切屏都不强制换走玩家手选的古风曲", !a4.err && a4.w.file === "/music/gov-night.mp3" && a4.st.file === "/music/gov-night.mp3" && a4.st.aid === "t-gov", a4);

  // M5 特殊事件专属配乐（彩蛋）插播 → 回到手选曲；上一首/下一首有效
  const a5 = await E("(function(){G.queue=[{event:{id:'egg_ev',title:'特殊彩蛋',bgm:'music/cold-water-event.mp3',choices:[]}}];HX.musicdyn.frame(true);var during=HX.musicdyn._want().file;G.queue=[];HX.musicdyn.frame(true);return {during:during,after:HX.musicdyn._want().file,st:HX.musicdyn.status()};})()");
  ok("M5a 事件自带专属配乐（彩蛋）临时插播，事件结束回到玩家手选曲", !a5.err && (a5.during || "").indexOf("cold-water") >= 0 && a5.after === "/music/gov-night.mp3", a5);
  const a5b = await E("(function(){HX.musicdyn.ancNext();return {i:HX.ancient.playerState().cur};})()");
  await sleep(700);
  const a5c = await E("(function(){var s1=HX.musicdyn.status();HX.musicdyn.ancPrev();return {f1:s1.file,aid1:s1.aid};})()");
  await sleep(700);
  const a5d = await E("HX.musicdyn.status()");
  ok("M5b 下一首切到 t-tense1，上一首切回 t-gov 并播放", a5b.i === 2 && a5c.f1 === "/music/crisis-front.mp3" && a5c.aid1 === "t-tense1" && a5d.file === "/music/gov-night.mp3" && a5d.playing, { a5b, a5c, f2: a5d.file });

  // M6 缺文件降级 API（map 认 markFail 记录，OST 模式不受缺失古风影响）
  const a6 = await E("(function(){HX.ancient._setIndex({tracks:[{id:'t-missing',file:'/assets/audio/ancient/none.mp3',mood:['official']},{id:'t-ok',file:'/music/gov-night.mp3',title:'可用',mood:['official']}]});var m1=HX.ancient.map({id:'gov-night',loop:true},null);HX.ancient.markFail('t-missing');var m2=HX.ancient.map({id:'gov-night',loop:true},null);var st=HX.ancient.state();HX.ancient._setIndex(" + evJSON + ");HX.ancient.clearFails();return {m1:m1,m2:m2,missing:st.missing};})()");
  ok("M6 缺失文件被记下后 map 不再返回该缺文件而改挑可用曲（或降级），不影响曲库状态查询", !a6.err && a6.m1 && a6.m1.file === "/assets/audio/ancient/none.mp3" && (!a6.m2 || a6.m2.file !== "/assets/audio/ancient/none.mp3") && a6.missing >= 1, a6);

  // M7 鉴赏室试听播原声；试听结束 backToAuto 回到古风手选曲、不把曲库切走
  const a7 = await E("(function(){G.queue=[];G.screen=null;HX.musicdyn.ancPlay(1);G.screen='music';HX.musicdyn.preview('shanhe');var f=HX.musicdyn.status().file;HX.musicdyn.backToAuto();G.screen=null;HX.musicdyn.frame(true);return {preview:f,mode:HX.musicdyn.cfg().libMode,after:HX.musicdyn.status().file,ps:HX.ancient.playerState()};})()");
  await sleep(900);
  const a7b = await E("({st:HX.musicdyn.status(),mode:HX.musicdyn.cfg().libMode})");
  ok("M7 鉴赏室试听播原声，试听结束回到古风模式与玩家手选曲", !a7.err && a7.preview === "music/shanhe.mp3" && a7b.mode === "ancient" && a7b.st.file === "/music/gov-night.mp3" && a7b.st.playing, { a7, a7b });

  // M8 设置界面双端
  const metrics = (w, h, mob, scale) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: !!mob });
  await E("(function(){G.screen=null;HX.musicdyn.setLibMode('ancient',{silent:true});var d=document.getElementById('mxDock');if(d)d.classList.add('open');return true;})()");
  await metrics(1440, 900, false, 1); await sleep(350);
  const u1 = await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.add('open');var seg=document.querySelector('.mx-seg');if(!seg)return {noSeg:true};var b=seg.querySelectorAll('button');return {dir:getComputedStyle(seg).flexDirection,n:b.length,on:Array.from(b).filter(function(x){return x.classList.contains('on');}).map(function(x){return x.getAttribute('data-lib');}),pressed:b[1].getAttribute('aria-pressed'),hasAncBtns:document.querySelectorAll('[data-mus-act=\"ancPrev\"]').length>=1};})()");
  ok("M8 电脑端两枚曲库按钮左右并列、选中态正确、古风播放器按钮在面板里", !u1.err && !u1.noSeg && u1.dir === "row" && u1.n === 2 && u1.on.join() === "ancient" && u1.pressed === "true" && u1.hasAncBtns, u1);
  await metrics(390, 844, true, 2); await sleep(400);
  const u2 = await E("(function(){var seg=document.querySelector('.mx-seg');var b=seg.querySelectorAll('button');return {dir:getComputedStyle(seg).flexDirection,h:Math.round(b[0].getBoundingClientRect().height),h2:Math.round(b[1].getBoundingClientRect().height),overflow:document.documentElement.scrollWidth-window.innerWidth};})()");
  ok("M8b 手机端曲库按钮上下排列、触控高度≥44px、无横向溢出", !u2.err && u2.dir === "column" && u2.h >= 44 && u2.h2 >= 44 && u2.overflow <= 0, u2);
  mkdirSync("_dev/shots", { recursive: true });
  await page.shot("_dev/shots/v100-music-390.png");
  await metrics(1440, 900, false, 1); await sleep(250);
  await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.remove('open');return true;})()");

  // M9 刷新保留：有本地缓存索引 → 保持古风但不自动响；没有 → 如实回原声
  await E("(function(){HX.musicdyn.ancPause();localStorage.setItem('hx_ancient_idx_v1',JSON.stringify({t:Date.now(),j:" + evJSON + "}));HX.musicdyn.setLibMode('ancient',{silent:true});return HX.musicdyn.cfg().libMode;})()");
  await open();
  const a9 = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.musicdyn.ancient(),ls:JSON.parse(localStorage.getItem('hx_audio_v2')||'{}').libMode,ps:HX.ancient.playerState(),st:HX.musicdyn.status().playing})");
  ok("M9a 索引有本地缓存时刷新后仍是古风模式且测试曲就绪，但不会未经点击自动出声", !a9.err && a9.mode === "ancient" && a9.anc.n === 5 && a9.ls === "ancient" && a9.ps.playing === false && !a9.st, a9);
  await E("(function(){localStorage.removeItem('hx_ancient_idx_v1');localStorage.removeItem('hx_ancient_player_v1');return true;})()");
  await open();
  const a9b = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.musicdyn.ancient()})");
  ok("M9b 素材不在时刷新后如实回到原声，不假装在播古风", !a9b.err && a9b.mode === "ost" && /missing|empty/.test(a9b.anc.load), a9b);

  // M10 切回原声
  const a10 = await E("(function(){HX.ancient._setIndex(" + evJSON + ");HX.musicdyn.setLibMode('ancient',{silent:true});HX.musicdyn.ancPlay(0);var inAnc=HX.musicdyn.status().file;var r=HX.musicdyn.setLibMode('ost',{silent:true});return {r:r,inAnc:inAnc,after:HX.musicdyn._want().file,st:HX.musicdyn.status()};})()");
  await sleep(800);
  const a10b = await E("HX.musicdyn.status()");
  ok("M10 切回原声后恢复原声自动配乐路径与状态", !a10.err && a10.r === true && a10.inAnc === "/music/renjian.mp3" && /^music\//.test(a10.after) && a10b.libMode === "ost" && a10b.file.indexOf("music/") === 0 && a10b.file.indexOf("assets/audio/ancient") < 0, { a10, a10b });
  ok("M11 全程无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_ancient.json", JSON.stringify({ a1, a3, a3s, a4, a5, a6, a7, u1, u2, a9, a9b, a10, a10b }, null, 1));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
