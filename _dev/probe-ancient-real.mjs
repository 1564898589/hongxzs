// 真实古风素材探针：验证 assets/audio/ancient/index.json 与 9 首真实 mp3 就位后的整条链路。
// 与 probe-ancient.mjs（测试索引验证机制）互补：这里不注入假索引，全部走真实文件与真实索引。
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

  await open();
  await E("(function(){window.confirm=function(){return true;};localStorage.removeItem('hx_ancient_idx_v1');localStorage.removeItem('hx_audio_v2');return true;})()");
  await open();
  // R1 真实索引加载
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 15000);
  const r1 = await E("({anc:HX.ancient.state(),list:HX.ancient.list().map(function(t){return {id:t.id,file:t.file,mood:t.mood,dur:t.dur};})})");
  ok("R1 真实索引被加载：9 首、无缺失、文件路径都在 assets/audio/ancient/ 下", !r1.err && r1.anc.load === "ready" && r1.anc.n === 9 && r1.anc.missing === 0 && r1.list.length === 9 && r1.list.every((t) => t.file.indexOf("assets/audio/ancient/") === 0) && r1.list.every((t) => t.mood.length > 0), r1.anc);

  // R2 设置面板：古风按钮就绪、不再显示「素材未就位」
  await E("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  await E("HX.musicdyn._gap(0)");
  const r2 = await E("(function(){HX.musicdyn.openSettings?HX.musicdyn.openSettings():null;var d=document.getElementById('mxDock');if(d)d.classList.add('open');var bs=Array.from(document.querySelectorAll('[data-mus-act=\"libMode\"]'));var anc=bs.filter(function(b){return b.getAttribute('data-lib')==='ancient';})[0]||null;return {btns:bs.length,unready:document.querySelectorAll('[data-mus-act=\"libMode\"][data-unready]').length,dis:anc?anc.disabled:null,hint:(document.querySelector('.mx-hint')||{}).textContent||'',dock:!!d};})()");
  ok("R2 设置面板古风按钮可用、无「素材未就位」、提示显示古风曲库 9 首", !r2.err && r2.dock && r2.btns >= 2 && r2.unready === 0 && r2.dis !== true && /古风曲库 9 首/.test(r2.hint), r2);
  await E("(function(){var d=document.getElementById('mxDock');if(d)d.classList.remove('open');return true;})()");

  // R3 切到古风：真实文件被播放
  const r3 = await E("(function(){var ret=HX.musicdyn.setLibMode('ancient',{silent:true});G.queue=[];G.screen=null;HX.musicdyn.backToAuto();return {ret:ret,mode:HX.musicdyn.cfg().libMode,w:HX.musicdyn._want(),st:HX.musicdyn.status()};})()");
  await sleep(2600);
  const r3s = await E("HX.musicdyn.status()");
  const dec = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };
  ok("R3 切到古风成功，正在播的是 assets/audio/ancient/ 下的真实曲目，元数据已读到、时间在走", !r3.err && r3.ret === true && r3.mode === "ancient" && dec(r3s.file).indexOf("assets/audio/ancient/") === 0 && r3s.libMode === "ancient" && r3s.playing === true && r3s.duration > 1 && r3s.currentTime > 0.3 && r3s.liveAudios <= 1 && !!r3s.aid && r1.list.some((t) => t.id === r3s.aid), { st: r3s, want: r3.w && r3.w.file });

  // R4 九首真实文件逐个可取、可解码
  const r4 = await E("(async function(){var out=[];var ts=HX.ancient.list();for(var i=0;i<ts.length;i++){var t=ts[i];var u=encodeURI(t.file);var code=0,len=0;try{var r=await fetch(u);code=r.status;var b=await r.blob();len=b.size;}catch(e){code=-1;}var md=0,err='';try{md=await new Promise(function(res){var a=new Audio();var done=false;var fin=function(v){if(done)return;done=true;res(v);};a.preload='metadata';a.onloadedmetadata=function(){fin(a.duration||0);};a.onerror=function(){fin(-1);};setTimeout(function(){fin(-2);},8000);a.src=u;});}catch(e){err=String(e);}out.push({id:t.id,code:code,len:len,md:(typeof md==='number'&&isFinite(md))?Math.round(md*10)/10:String(md),idx:t.dur,err:err});}return out;})()");
  const r4ok = Array.isArray(r4) && r4.length === 9 && r4.every((x) => x.code === 200 && x.len > 100000 && (x.md === "Infinity" || (typeof x.md === "number" && x.md > 1 && Math.abs(x.md - x.idx) <= 3)));
  ok("R4 九首真实 mp3 逐个 HTTP 200、体积正常、浏览器可解码且实测时长与索引一致（无时长头的 VBR 允许 Infinity）", r4ok, r4);

  // R5 逻辑曲目 → 古风曲：覆盖全部关键场景，翻译结果都在真实素材里
  const r5 = await E("(function(){var cases=[['shanhe',['menu','history']],['shitu',['official']],['anliu',['daily']],['meet-council',['court']],['crisis-front',['tense','escalate']],['npc-rival',['scheme','tense']],['npc-boss',['talk','official']],['luomu-peak',['rise']],['luomu-blocked',['fall','heavy']],['luomu-ideal',['parting','memory']],['npc-family-shadow',['death','grief']],['cold-water',['heavy','death']],['luomu-legacy',['memory','history']],['c-test',['travel','daily']]];var out={},ids={};cases.forEach(function(c){var base=HX.music.byId(c[0])||{id:c[0],loop:true};var m=HX.ancient.map(base,null);out[c[0]]=m?{aid:m.aid,file:m.file,sub:m.sub,mood:m.mood,loop:m.loop,gain:m.gain}:null;if(m)ids[m.aid]=1;});return {out:out,distinct:Object.keys(ids)};})()");
  const r5ok = !r5.err && Object.keys(r5.out || {}).length === 14 && Object.keys(r5.out).every((k) => r5.out[k] && r5.out[k].sub === "古风" && dec(r5.out[k].file).indexOf("assets/audio/ancient/") === 0) && (r5.distinct || []).length >= 8;
  ok("R5 14 类场景逻辑曲全部翻到真实古风素材，且覆盖 ≥8 首不同曲目（不反复同一首）", r5ok, r5);

  // R6 危机事件 → 紧张古风曲；清场后留余韵，重曲结束切到留白曲「叹云兮」
  const r6 = await E("(function(){G.queue=[{event:{id:'audcrisis',cat:'crisis',crisis:true,title:'审计危机',body:'风声很紧',choices:[]}}];G.screen=null;HX.musicdyn.backToAuto();return {w:HX.musicdyn._want(),st:HX.musicdyn.status()};})()");
  await sleep(1500);
  const r6b = await E("(function(){var s=HX.musicdyn.status();return {file:s.file,dur:s.duration,aid:s.aid,mood:s.mood,playing:s.playing};})()");
  ok("R6a 危机事件在古风模式下翻到 tense/escalate 的真实曲目并在播放", !r6.err && r6.w && r6.w.file && dec(r6.w.file).indexOf("assets/audio/ancient/") === 0 && r6b.playing === true && r6b.dur > 1 && Array.isArray(r6b.mood) && (r6b.mood.indexOf("tense") >= 0 || r6b.mood.indexOf("escalate") >= 0), { w: r6.w, st: r6b });
  const r6c = await E("(function(){G.queue=[];G.screen=null;var w=HX.musicdyn._want();var ag=HX.ancient.afterglow(HX.musicdyn._cur(),w,Date.now());HX.musicdyn.backToAuto();return {want:w.file,hold:ag.hold,after:HX.musicdyn.status().file};})()");
  ok("R6b 重大变故之后先留余韵不立刻切回日常曲", !r6c.err && r6c.hold === true && dec(r6c.after).indexOf("assets/audio/ancient/") === 0, r6c);
  const r6d = await E("(function(){var el=HX.musicdyn._curEl();if(!el)return {err:'no el'};el.dispatchEvent(new Event('ended'));HX.musicdyn.backToAuto();var s2=HX.musicdyn.status();return {id:s2.id,file:s2.file,aid:s2.aid};})()");
  await sleep(1600);
  const r6e = await E("(function(){var s=HX.musicdyn.status();return {id:s.id,file:s.file,aid:s.aid,dur:s.duration,playing:s.playing};})()");
  ok("R6c 重曲结束后切到留白曲「叹云兮」（22 秒短片段，真实文件）", !r6d.err && /^grief:/.test(String(r6e.id || "")) && dec(r6e.file).indexOf("叹云兮") >= 0 && r6e.dur > 1 && r6e.playing === true, { r6d, r6e });

  // R7 刷新后保持古风（本地缓存索引 + 重新 fetch 真实索引）
  await E("(function(){HX.musicdyn.setLibMode('ancient',{silent:true});return true;})()");
  await open();
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 15000);
  const r7 = await E("({mode:HX.musicdyn.cfg().libMode,anc:HX.ancient.state(),w:HX.musicdyn._want(),ls:JSON.parse(localStorage.getItem('hx_audio_v2')||'{}').libMode})");
  ok("R7 刷新后仍是古风模式、索引 9 首就绪、自动配乐指向真实古风素材", !r7.err && r7.mode === "ancient" && r7.anc.n === 9 && r7.ls === "ancient" && r7.w && dec(r7.w.file).indexOf("assets/audio/ancient/") === 0, { mode: r7.mode, anc: r7.anc, w: r7.w && r7.w.file });

  // R8 切回原声
  const r8 = await E("(function(){var r=HX.musicdyn.setLibMode('ost',{silent:true});return {r:r,mode:HX.musicdyn.cfg().libMode,w:HX.musicdyn._want().file,st:HX.musicdyn.status()};})()");
  ok("R8 切回原声后恢复原声路径与状态", !r8.err && r8.r === true && r8.mode === "ost" && /^music\/(shanhe|shitu)\.mp3$/.test(String(r8.w)) && r8.st.libMode === "ost", { mode: r8.mode, w: r8.w });

  // R9 全程无脚本错误
  const errs = (page.errors || []).filter((e) => !/favicon/i.test(String(e)));
  ok("R9 全程无脚本错误", errs.length === 0, errs.slice(0, 3));

  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/ancient_real.json", JSON.stringify({ r1, r2, r3, r3s, r4, r5, r6, r6b, r6c, r6d, r6e, r7, r8 }, null, 1));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
