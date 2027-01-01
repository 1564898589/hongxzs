// 双音乐模式探针（v1.0.0 第五章）：原声模式不受影响、古风模式翻译与切换、缺素材降级、持久化、重大剧情余韵、设置界面双端布局。
// 说明：仓库里目前没有古风素材，这里用「测试索引」把逻辑曲目映射到现有原声文件（路径 /music/…）验证机制本身；
//       真实古风素材的听感与匹配效果未验证，需素材到位后另测。
// 用法：node _dev/cdp.mjs _dev/probe-ancient.mjs
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = "typeof HX!=='undefined'&&HX.musicdyn&&HX.ancient&&document.getElementById('mxDock')&&typeof startGame==='function'";
  const open = async () => { await page.goto(B + "?dev=1"); await page.waitFor(ready, 20000); await sleep(700); };
  const start = async () => {
    await page.eval("(function(){window.confirm=function(){return true;};localStorage.removeItem('hx_ancient_idx_v1');startGame('county',515007,'P06');G.queue=[];return true;})()");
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

  // 真实古风素材已就位（assets/audio/ancient/index.json），本探针验证的是「缺素材降级/测试索引」机制本身：
  // 在每个新文档里拦掉 index.json 的 fetch，让页面回到「素材未就位」的初始态，再用 _setIndex 注入测试索引。
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: "(()=>{try{var of=window.fetch&&window.fetch.bind(window);if(of){window.fetch=function(u,o){var s=String((u&&u.url)||u||'');if(s.indexOf('assets/audio/ancient/index.json')>=0)return Promise.reject(new Error('probe-ancient: stub missing index'));return of(u,o);};}}catch(e){}})()" });

  await open(); await start();
  // M1 默认原声
  const a1 = await E("({cfg:HX.musicdyn.cfg(),file:HX.musicdyn._want().file,anc:HX.musicdyn.ancient(),btns:document.querySelectorAll('[data-mus-act=\"libMode\"]').length,unready:document.querySelectorAll('[data-mus-act=\"libMode\"][data-unready]').length})");
  ok("M1 默认曲库=游戏原声、逻辑曲目路径不变、设置里两枚曲库按钮且古风标为未就位", !a1.err && a1.cfg.libMode === "ost" && /^music\/(shanhe|shitu)\.mp3$/.test(a1.file) && a1.btns >= 1 && a1.unready === 1 && a1.anc.n === 0, a1);
  const a2 = await E("(function(){var r=HX.musicdyn.setLibMode('ancient',{silent:true});return {r:r,mode:HX.musicdyn.cfg().libMode};})()");
  ok("M2 古风索引缺失时拒绝切换、模式仍是原声", !a2.err && a2.r === false && a2.mode === "ost", a2);
  // M3 注入索引并切换
  const a3 = await E("(function(){HX.ancient._setIndex(" + evJSON + ");var r=HX.musicdyn.setLibMode('ancient',{silent:true});G.queue=[];G.screen=null;HX.musicdyn.backToAuto();var w=HX.musicdyn._want(),w2=HX.musicdyn._want(),w3=HX.musicdyn._want();var fm=HX.ancient.map(HX.music.byId('shanhe'),null);return {r:r,mode:HX.musicdyn.cfg().libMode,w:w,w2:w2.file,w3:w3.file,fm:fm};})()");
  await sleep(2300); // 等交叉淡入结束再数在响的音频路数
  const a3s = await E("HX.musicdyn.status()");
  ok("M3 切到古风后政务曲翻成索引里的曲子（古风标记、增益、淡入），同一场景反复取不换曲", !a3.err && a3.r === true && a3.mode === "ancient" && a3.w.file === "/music/gov-night.mp3" && a3.fm.sub === "古风" && a3.w2 === a3.w.file && a3.w3 === a3.w.file && a3.fm.fadeMs === 1700 && a3.fm.gain === 0.8, a3);
  ok("M3b 引擎当前曲就是索引那首，同一时刻只有一路音频", !a3.err && a3s.file === "/music/gov-night.mp3" && a3s.aid === "t-gov" && a3s.liveAudios <= 1, a3s);
  // M4 危机事件 → 紧张曲
  const a4 = await E("(function(){G.queue=[{event:{id:'audcrisis',cat:'crisis',crisis:true,title:'审计危机',body:'风声很紧',choices:[]}}];HX.musicdyn.backToAuto();return {w:HX.musicdyn._want(),st:HX.musicdyn.status()};})()");
  ok("M4 危机事件翻到紧张类古风曲", !a4.err && a4.w.file.indexOf("/music/") === 0 && !!a4.st.mood && (a4.st.mood.indexOf("tense") >= 0 || a4.st.mood.indexOf("escalate") >= 0), a4);
  // M5 余韵
  const a5 = await E("(function(){G.queue=[];G.screen=null;var w=HX.musicdyn._want();var ag=HX.ancient.afterglow(HX.musicdyn._cur(),w,Date.now());HX.musicdyn.backToAuto();return {want:w.file,hold:ag.hold,after:HX.musicdyn.status().file,id:HX.musicdyn.status().id};})()");
  ok("M5a 重大变故之后先留余韵，不立刻切回日常曲", !a5.err && a5.hold === true && a5.after === a4.st.file && a5.after.indexOf("/music/") === 0, a5);
  const a5b = await E("(function(){var el=HX.musicdyn._curEl();if(!el)return {err:'no el'};el.dispatchEvent(new Event('ended'));HX.musicdyn.backToAuto();var s2=HX.musicdyn.status();return {id:s2.id,file:s2.file};})()");
  ok("M5b 重曲放完后换到留白曲，而不是直接回日常", !a5b.err && a5b.id === "grief:t-grief" && a5b.file === "/music/luomu-lonely.mp3", a5b);
  await sleep(1500);
  const a5c = await E("(function(){HX.musicdyn.backToAuto();return {w:HX.musicdyn._want(),st:HX.musicdyn.status()};})()");
  ok("M5c 余韵散尽后回到场景曲", !a5c.err && a5c.w.file === "/music/gov-night.mp3" && a5c.st.file === "/music/gov-night.mp3", a5c);
  // M6 缺文件降级
  const a6 = await E("(function(){HX.ancient._setIndex({tracks:[{id:'t-missing',file:'/assets/audio/ancient/none.mp3',mood:['menu','official']}]});G.queue=[];G.screen=null;HX.musicdyn.backToAuto();return {w:HX.musicdyn._want().file};})()");
  ok("M6a 索引指向缺失文件时先按索引尝试", !a6.err && a6.w === "/assets/audio/ancient/none.mp3", a6);
  await sleep(2200);
  const a6b = await E("(function(){HX.musicdyn.backToAuto();return {w:HX.musicdyn._want().file,anc:HX.ancient.state(),st:HX.musicdyn.status()};})()");
  ok("M6b 缺失文件被记下，自动回落到原声同一曲（music/ 路径），不静音", !a6b.err && /^music\/[a-z-]+\.mp3$/.test(a6b.w) && a6b.anc.missing >= 1, a6b);
  // M7 鉴赏室试听播原声本身
  const a7 = await E("(function(){HX.ancient._setIndex(" + evJSON + ");HX.ancient.clearFails();G.queue=[];G.screen='music';HX.musicdyn.preview('gov-night');var f=HX.musicdyn.status().file;HX.musicdyn.backToAuto();return {preview:f,after:HX.musicdyn.status().file};})()");
  ok("M7 鉴赏室试听播的是原声那一首，试听结束回到古风自动配乐", !a7.err && a7.preview === "music/gov-night.mp3" && a7.after.indexOf("/music/") === 0, a7);
  // M8 设置界面双端
  const metrics = (w, h, mob, scale) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: !!mob });
  await metrics(1440, 900, false, 1); await sleep(300);
  const u1 = await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.add('open');var seg=document.querySelector('.mx-seg');var b=seg.querySelectorAll('button');return {dir:getComputedStyle(seg).flexDirection,n:b.length,on:Array.from(b).filter(function(x){return x.classList.contains('on');}).map(function(x){return x.getAttribute('data-lib');}),pressed:b[1].getAttribute('aria-pressed'),hint:(document.querySelector('.mx-hint')||{}).textContent||''};})()");
  ok("M8 电脑端两枚曲库按钮左右并列、选中态正确", !u1.err && u1.dir === "row" && u1.n === 2 && u1.on.join() === "ancient" && u1.pressed === "true", u1);
  await metrics(390, 844, true, 2); await sleep(400);
  const u2 = await E("(function(){var seg=document.querySelector('.mx-seg');var b=seg.querySelectorAll('button');return {dir:getComputedStyle(seg).flexDirection,h:Math.round(b[0].getBoundingClientRect().height),h2:Math.round(b[1].getBoundingClientRect().height),overflow:document.documentElement.scrollWidth-window.innerWidth};})()");
  ok("M8b 手机端曲库按钮上下排列、触控高度≥44px、无横向溢出", !u2.err && u2.dir === "column" && u2.h >= 44 && u2.h2 >= 44 && u2.overflow <= 0, u2);
  mkdirSync("_dev/shots", { recursive: true });
  await page.shot("_dev/shots/v100-music-390.png");
  await metrics(1440, 900, false, 1); await sleep(250);
  await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.remove('open');return true;})()");
  // M9 刷新保留：有本地缓存索引 → 保持古风；没有 → 如实回原声
  await E("(function(){localStorage.setItem('hx_ancient_idx_v1',JSON.stringify({t:Date.now(),j:" + evJSON + "}));HX.musicdyn.setLibMode('ancient',{silent:true});return HX.musicdyn.cfg().libMode;})()");
  await open();
  const a9 = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.musicdyn.ancient(),ls:JSON.parse(localStorage.getItem('hx_audio_v2')||'{}').libMode})");
  ok("M9a 索引有本地缓存时，刷新后仍是古风模式", !a9.err && a9.mode === "ancient" && a9.anc.n === 5 && a9.ls === "ancient", a9);
  await E("(function(){localStorage.removeItem('hx_ancient_idx_v1');return true;})()");
  await open();
  const a9b = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.musicdyn.ancient()})");
  ok("M9b 素材不在时刷新后如实回到原声，不假装在播古风", !a9b.err && a9b.mode === "ost" && /missing|empty/.test(a9b.anc.load), a9b);
  // M10 切回原声
  const a10 = await E("(function(){HX.ancient._setIndex(" + evJSON + ");HX.musicdyn.setLibMode('ancient',{silent:true});var inAnc=HX.musicdyn._want().file;var r=HX.musicdyn.setLibMode('ost',{silent:true});return {r:r,inAnc:inAnc,after:HX.musicdyn._want().file,st:HX.musicdyn.status()};})()");
  ok("M10 切回原声后路径与状态恢复原样", !a10.err && a10.r === true && a10.inAnc.indexOf("/music/") === 0 && a10.after === "music/shanhe.mp3" && a10.st.libMode === "ost", a10);
  ok("M11 全程无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_ancient.json", JSON.stringify({ a1, a3, a3s, a4, a5, a5b, a5c, a6, a6b, a7, u1, u2, a9, a9b, a10 }, null, 1));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
