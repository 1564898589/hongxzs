// 真实古风素材探针（古风手动播放器规则）：验证 assets/audio/ancient/index.json 与 9 首真实 mp3 在手动播放链路下全部就位。
// 用法：node _dev/cdp.mjs _dev/probe-ancient-real.mjs
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = "typeof HX!=='undefined'&&HX.musicdyn&&HX.ancient&&document.getElementById('mxDock')&&typeof startGame==='function'";
  const open = async () => { await page.goto(B + "?dev=1"); await page.waitFor(ready, 20000); await sleep(500); };
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + String(JSON.stringify(extra === undefined ? null : extra)).slice(0, 700)); } };
  const E = async (expr) => { try { return await page.eval("(function(){try{return (" + expr + ");}catch(e){return {err:String(e)};}})()"); } catch (e) { return { err: e.message.slice(0, 200) }; } };
  const dec = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };

  await open();
  await E("(function(){window.confirm=function(){return true;};localStorage.removeItem('hx_ancient_idx_v2');localStorage.removeItem('hx_ancient_player_v1');localStorage.removeItem('hx_audio_v2');return true;})()");
  await open();
  // R1 真实索引加载
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 15000);
  const r1 = await E("({anc:HX.ancient.state(),list:HX.ancient.list().map(function(t){return {id:t.id,file:t.file,mood:t.mood,dur:t.dur};})})");
  ok("R1 真实索引被加载：9 首、无缺失、文件路径都在 assets/audio/ancient/ 下", !r1.err && r1.anc.load === "ready" && r1.anc.n === 9 && r1.anc.missing === 0 && r1.list.length === 9 && r1.list.every((t) => t.file.indexOf("assets/audio/ancient/") === 0) && r1.list.every((t) => t.mood.length > 0), r1.anc);

  // R2 设置面板：古风按钮就绪、可点击
  await E("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  await E("HX.musicdyn._gap(0)");
  const r2 = await E("(function(){HX.musicdyn.openSettings?HX.musicdyn.openSettings():null;var d=document.getElementById('mxDock');if(d)d.classList.add('open');HX.musicdyn.setLibMode('ancient',{silent:true});var bs=Array.from(document.querySelectorAll('[data-mus-act=\"libMode\"]'));var anc=bs.filter(function(b){return b.getAttribute('data-lib')==='ancient';})[0]||null;return {btns:bs.length,unready:document.querySelectorAll('[data-mus-act=\"libMode\"][data-unready]').length,dis:anc?anc.disabled:null,hasAncPanel:document.querySelectorAll('[data-mx-anc]').length>=1,dock:!!d};})()");
  ok("R2 设置面板古风按钮可用、无「未就位」标记、古风播放器面板出现", !r2.err && r2.dock && r2.btns >= 2 && r2.unready === 0 && r2.dis !== true && r2.hasAncPanel, r2);
  await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.remove('open');return true;})()");

  // R3 切古风未点播放不出声；点播放后真实古风 mp3 播放
  const r3pre = await E("(function(){HX.musicdyn.setLibMode('ost',{silent:true});var r=HX.musicdyn.setLibMode('ancient',{silent:true});HX.musicdyn.frame(true);return {ret:r,mode:HX.musicdyn.cfg().libMode,st:HX.musicdyn.status()};})()");
  await sleep(500);
  const r3quiet = await E("HX.musicdyn.status()");
  ok("R3a 切到古风成功但玩家未点播放时保持安静（不自动放）", !r3pre.err && r3pre.ret === true && r3pre.mode === "ancient" && !r3quiet.playing && !r3pre.st.playing, { st: r3quiet });

  const r3 = await E("(function(){HX.musicdyn.ancPlay(1);return {mode:HX.musicdyn.cfg().libMode,w:HX.musicdyn._want(),ps:HX.ancient.playerState()};})()");
  await sleep(2600);
  const r3s = await E("HX.musicdyn.status()");
  ok("R3b 玩家点播放后正在播手选的半壶纱真实古风文件，元数据读到、时间在走、只有一路在响", !r3.err && r3.mode === "ancient" && dec(r3s.file).indexOf("assets/audio/ancient/") === 0 && dec(r3s.file).indexOf("02_banhusha") >= 0 && r3s.libMode === "ancient" && r3s.playing === true && r3s.duration > 1 && r3s.currentTime > 0.3 && r3s.liveAudios <= 1 && r3.ps.title === "半壶纱", { st: r3s });

  // R4 九首真实文件逐个可取、可解码
  const r4 = await E("(async function(){var out=[];var ts=HX.ancient.list();for(var i=0;i<ts.length;i++){var t=ts[i];var u=encodeURI(t.file);var code=0,len=0;try{var r=await fetch(u);code=r.status;var b=await r.blob();len=b.size;}catch(e){code=-1;}var md=0,err='';try{md=await new Promise(function(res){var a=new Audio();var done=false;var fin=function(v){if(done)return;done=true;res(v);};a.preload='metadata';a.onloadedmetadata=function(){fin(a.duration||0);};a.onerror=function(){fin(-1);};setTimeout(function(){fin(-2);},8000);a.src=u;});}catch(e){err=String(e);}out.push({id:t.id,code:code,len:len,md:(typeof md==='number'&&isFinite(md))?Math.round(md*10)/10:String(md),idx:t.dur,err:err});}return out;})()");
  const r4ok = Array.isArray(r4) && r4.length === 9 && r4.every((x) => x.code === 200 && x.len > 100000 && (x.md === "Infinity" || (typeof x.md === "number" && x.md > 1 && Math.abs(x.md - x.idx) <= 3)));
  ok("R4 九首真实 mp3 逐个 HTTP 200、体积正常、浏览器可解码且实测时长与索引一致（无时长头的 VBR 允许 Infinity）", r4ok, r4);

  // R5 map 翻译 API 保留（鉴赏室/调试与工具仍可用）
  const r5 = await E("(function(){var cases=[['shanhe'],['shitu'],['anliu'],['meet-council'],['crisis-front'],['npc-rival'],['npc-boss'],['luomu-peak'],['luomu-blocked'],['luomu-ideal'],['npc-family-shadow'],['cold-water'],['luomu-legacy'],['c-test']];var out={},ids={};cases.forEach(function(c){var base=HX.music.byId(c[0])||{id:c[0],loop:true};var m=HX.ancient.map(base,null);out[c[0]]=m?{aid:m.aid,file:m.file,sub:m.sub,mood:m.mood}:null;if(m)ids[m.aid]=1;});return {out:out,distinct:Object.keys(ids)};})()");
  // 注：map 在未播放时按 id 哈希在情绪匹配候选里静态选曲（播放后才按 plays 轮换），14 类逻辑曲只要求合理分散（≥5 首）且全部命中古风素材
  const r5ok = !r5.err && Object.keys(r5.out || {}).length === 14 && Object.keys(r5.out).every((k) => r5.out[k] && r5.out[k].sub === "古风" && dec(r5.out[k].file).indexOf("assets/audio/ancient/") === 0) && (r5.distinct || []).length >= 5;
  ok("R5 map 翻译接口仍能把 14 类逻辑曲映射到真实古风素材（合理分散 ≥5 首），但引擎不拿它强制切玩家的歌", r5ok, { out: r5.out, distinct: (r5.distinct || []).length });

  // R6 普通危机/会议不换歌；事件专属配乐彩蛋插播后回到手选曲
  const r6a = await E("(function(){G.screen='meeting';HX.musicdyn.frame(true);G.screen=null;G.queue=[{event:{id:'audcrisis',cat:'crisis',crisis:true,title:'审计危机',body:'风声很紧',choices:[]}}];HX.musicdyn.frame(true);var s=HX.musicdyn.status(),w=HX.musicdyn._want();return {f:s.file,wf:w.file};})()");
  ok("R6a 危机事件/会议不强制切歌，仍是玩家手选的半壶纱", !r6a.err && dec(r6a.f).indexOf("02_banhusha") >= 0 && dec(r6a.wf).indexOf("02_banhusha") >= 0, r6a);
  const r6b = await E("(function(){G.queue=[{event:{id:'egg_real',title:'特殊彩蛋',bgm:'music/cold-water-event.mp3',choices:[]}}];HX.musicdyn.frame(true);return {w:HX.musicdyn._want().file};})()");
  await sleep(900);
  const r6b2 = await E("HX.musicdyn.status().file");
  await E("(function(){G.queue=[];HX.musicdyn.frame(true);return true;})()");
  await sleep(900);
  const r6c2 = await E("HX.musicdyn.status()");
  ok("R6b 特殊事件彩蛋配乐（冷水）临时插播，关闭后回到玩家手选半壶纱", (r6b.w || "").indexOf("cold-water") >= 0 && (r6b2 || "").indexOf("cold-water") >= 0 && dec(r6c2.file).indexOf("02_banhusha") >= 0 && r6c2.playing === true, { r6b, r6b2, after: r6c2.file });

  // R7 刷新后保持古风模式与选中曲目，但不自动响
  await E("(function(){HX.musicdyn.setLibMode('ancient',{silent:true});return true;})()");
  await open();
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 15000);
  await sleep(800);
  const r7 = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.ancient.state(),w:HX.musicdyn._want(),ls:JSON.parse(localStorage.getItem('hx_audio_v2')||'{}').libMode,ps:HX.ancient.playerState(),st:HX.musicdyn.status()})");
  ok("R7 刷新后仍是古风模式、记住上次选中半壶纱，但保持安静等玩家点播放", !r7.err && r7.mode === "ancient" && r7.anc.n === 9 && r7.ls === "ancient" && r7.ps.title === "半壶纱" && r7.ps.playing === false && !r7.st.playing, { mode: r7.mode, ps: r7.ps, st: r7.st.playing });

  // R8 切回原声
  const r8 = await E("(function(){HX.musicdyn.ancPlay(1);var r=HX.musicdyn.setLibMode('ost',{silent:true});return {r:r,mode:HX.musicdyn.cfg().libMode,w:HX.musicdyn._want().file,st:HX.musicdyn.status()};})()");
  await sleep(900);
  const r8b = await E("HX.musicdyn.status()");
  ok("R8 切回原声后恢复原声路径与自动配乐状态", !r8.err && r8.r === true && r8.mode === "ost" && /^music\/(shanhe|shitu)\.mp3$/.test(String(r8.w)) && r8b.libMode === "ost" && /^music\//.test(String(r8b.file || "")), { mode: r8.mode, w: r8.w, f: r8b.file });

  // R9 全程无脚本错误
  const errs = (page.errors || []).filter((e) => !/favicon/i.test(String(e)));
  ok("R9 全程无脚本错误", errs.length === 0, errs.slice(0, 3));

  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/ancient_real.json", JSON.stringify({ r1, r2, r3, r3s, r4, r5, r6a, r6b, r6c2, r7, r8 }, null, 1));
  console.log("SUMMARY probe-ancient-real " + (n - bad) + "/" + n);
}
