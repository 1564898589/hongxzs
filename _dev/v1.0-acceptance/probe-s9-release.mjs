// 1.1.0 发布关键交互验证：入局页版本/公告条、公告中心 1.1.0 正文、设置面板切古风曲库真实播放、顶栏版本号。
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-s9-release.mjs
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + String(JSON.stringify(extra === undefined ? null : extra)).slice(0, 700)); } };
  const E = async (expr) => { try { return await page.eval("(function(){try{return (" + expr + ");}catch(e){return {err:String(e)};}})()"); } catch (e) { return { err: e.message.slice(0, 200) }; } };
  await page.goto(B + "?dev=1");
  await page.eval("(function(){localStorage.clear();sessionStorage.clear();return 1;})()");
  await page.goto(B + "?dev=1");
  await page.waitFor("document.querySelector('.start') && window.HX && HX.announce && typeof HX_ANNOUNCEMENTS!=='undefined'", 20000);
  await sleep(400);
  const a1 = await E("({hero:(document.querySelector('.hero-ver')||{}).textContent||'',strip:(document.querySelector('.annc-strip')||{}).innerText||'',ver:playerVersion(),build:(typeof GAME_BUILD!=='undefined'?GAME_BUILD:'')})");
  ok("S1 入局页显示 v1.1.0，公告条是最新 1.1.0 公告", !a1.err && a1.hero === "v1.1.0" && a1.ver === "1.1.0" && /1\.1\.0/.test(a1.strip) && /官方公告/.test(a1.strip), a1);
  const a2 = await E("(function(){HX.announce.open('latest');var t=(document.querySelector('.annc-d-title')||{}).textContent||'';var art=document.querySelector('.annc-article');var txt=art?art.innerText:'';return {title:t,heads:document.querySelectorAll('.annc-article .annc-h').length,lists:document.querySelectorAll('.annc-article .annc-ul').length,hasSave:/存档兼容性说明/.test(txt),hasOld:/0\\.93\\.|待整理/.test(txt),hasSig:/开发组/.test(txt),len:txt.length};})()");
  ok("S2 公告中心默认展示 1.1.0 正文：分节/列表/存档兼容/落款齐全，无内部编号与草稿残留", !a2.err && /1\.1\.0/.test(a2.title) && a2.heads >= 6 && a2.lists >= 4 && a2.hasSave && a2.hasSig && !a2.hasOld && a2.len > 800, a2);
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  await page.shot("_dev/v1.0-acceptance/out/s9_annc110.png");
  await E("HX.announce.close()");
  await sleep(250);
  await E("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  const a3 = await E("({ver:playerVersion(),rel:(typeof GAME_RELEASE!=='undefined'?GAME_RELEASE:''),latest:HX.announce.latest().version,mode:HX.musicdyn.cfg().libMode,anc:HX.ancient.state(),dockSet:document.querySelectorAll('#mxDock .mx-set').length})");
  ok("S3 进入游戏：对外版本号 1.1.0 统一、最新公告为 1.1.0、古风索引 9 首就绪", !a3.err && a3.ver === "1.1.0" && a3.rel === "1.1.0" && a3.latest === "1.1.0" && a3.anc.n === 9 && a3.anc.load === "ready", a3);
  const a4 = await E("(function(){openScreen('music');var d=document.getElementById('mxDock');if(d)d.classList.add('open');var bs=Array.from(document.querySelectorAll('[data-mus-act=\"libMode\"]'));var anc=bs.filter(function(b){return b.getAttribute('data-lib')==='ancient';})[0]||null;var hint=(document.querySelector('.mx-hint')||{}).textContent||'';var r=null;if(anc){anc.click();r=HX.musicdyn.cfg().libMode;}return {n:bs.length,unready:document.querySelectorAll('[data-mus-act=\"libMode\"][data-unready]').length,dis:anc?anc.disabled:null,hint:hint,after:r,want:HX.musicdyn._want()};})()");
  await sleep(2200);
  const a5 = await E("(function(){var s=HX.musicdyn.status();return {libMode:s.libMode,file:s.file,playing:s.playing,dur:s.duration,t:s.currentTime,aid:s.aid};})()");
  const dec = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };
  ok("S4 设置面板点「古风沉浸」即切换并播放真实古风曲（9 首就绪、无素材未就位）", !a4.err && a4.unready === 0 && a4.dis === false && /古风曲库 9 首/.test(a4.hint) && a4.after === "ancient" && a5.libMode === "ancient" && a5.playing === true && dec(a5.file).indexOf("assets/audio/ancient/") === 0 && a5.dur > 1, { a4, a5 });
  await page.shot("_dev/v1.0-acceptance/out/s9_music_ancient.png");
  const errs = (page.errors || []).filter((e) => !/favicon/i.test(String(e)));
  ok("S5 全程无脚本错误", errs.length === 0, errs.slice(0, 3));
  writeFileSync("_dev/v1.0-acceptance/out/s9_release.json", JSON.stringify({ a1, a2, a3, a4, a5 }, null, 1));
  console.log("SUMMARY probe-s9-release " + (n - bad) + "/" + n);
}
