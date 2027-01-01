// 古风内嵌音频探针（1.1.3）：验证 9 首古风曲不依赖网络拉流——阻断音频 URL、模拟断网、file:// 直接打开都能出声。
// 用法：node _dev/cdp.mjs _dev/probe-ancient-embed.mjs
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const FILE = "file:///" + process.cwd().replace(/\\/g, "/") + "/index.html";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ready = "typeof HX!=='undefined'&&HX.musicdyn&&HX.ancient&&document.getElementById('mxDock')&&typeof startGame==='function'";
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + String(JSON.stringify(extra === undefined ? null : extra)).slice(0, 700)); } };
  const E = async (expr) => { try { return await page.eval("(function(){try{return (" + expr + ");}catch(e){return {err:String(e)};}})()"); } catch (e) { return { err: e.message.slice(0, 200) }; } };
  const dec = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };

  const audioReqs = [];
  page.onEvent("Network.requestWillBeSent", (p) => {
    const u = dec(p.request && p.request.url);
    if (/assets\/audio\/ancient\/.*\.(mp3|opus)/i.test(u)) audioReqs.push(u.slice(-48));
  });
  await page.send("Network.enable");
  await page.send("Network.setBlockedURLs", { urls: ["*assets/audio/ancient/*"] });
  // 模拟旧版遗留缓存：旧键 hx_ancient_idx_v1 里存着已不存在的旧文件名（含空格）
  await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "(()=>{try{if(!sessionStorage.getItem('hx_emb_seed')){sessionStorage.setItem('hx_emb_seed','1');localStorage.setItem('hx_ancient_idx_v1',JSON.stringify({t:Date.now(),j:{version:1,tracks:[{id:'旧曲',file:'旧文件 不存在.mp3',dur:5,mood:['daily']}]}}));}}catch(e){}})()"
  });

  const start = async () => {
    await E("(function(){try{window.confirm=function(){return true;};}catch(e){}try{localStorage.removeItem('hx_ancient_idx_v2');localStorage.removeItem('hx_ancient_idx_v3');localStorage.removeItem('hx_ancient_player_v1');localStorage.removeItem('hx_audio_v2');}catch(e){}startGame('town',515007,'P06');G.queue=[];G.screen=null;return true;})()");
    await sleep(1300);
  };
  const playAll = async (tag) => {
    const r = await E("(async function(){var M=HX.musicdyn,A=HX.ancient,out=[];M.setLibMode('ancient');M.frame();await new Promise(function(s){setTimeout(s,300);});for(var i=0;i<A.list().length;i++){M.ancPlay(i);var t0=Date.now(),ok=false,ct=0,rs=0,err=0,file='';while(Date.now()-t0<5000){await new Promise(function(s){setTimeout(s,200);});var c=M._cur&&M._cur();var el=c&&c.el;if(el&&el.readyState>=2&&el.currentTime>0.3){ok=true;ct=Math.round(el.currentTime*100)/100;rs=el.readyState;file=decodeURIComponent(M.status().file||'');break;}if(el&&el.error){err=el.error.code;break;}}out.push({i:i,ok:ok,ct:ct,rs:rs,err:err,file:file});M.ancPause();await new Promise(function(s){setTimeout(s,220);});}return {out:out,state:A.state()};})()");
    if (r && r.err) return r;
    const allOk = r && r.out && r.out.length === 9 && r.out.every((x) => x.ok && /^assets\/audio\/ancient\/\d\d_[a-z_]+\.(mp3|opus)$/.test(x.file));
    ok(tag + " 9 首逐首点播全部出声（currentTime 在走、元数据就绪），文件为 ASCII 名", allOk, r && r.out);
    return r;
  };

  // E1/E2 8780 + 阻断音频 URL：走内嵌音频（Blob），9 首都能播且零音频请求
  await page.goto(B + "?dev=1");
  await page.waitFor(ready, 25000);
  await start();
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 12000);
  const e1 = await E("({anc:HX.ancient.state(),list:HX.ancient.list().map(function(t){return {id:t.id,file:t.file,title:t.title,dur:t.dur};}),oldKey:(function(){try{return !!localStorage.getItem('hx_ancient_idx_v1');}catch(e){return false;}})()})");
  ok("E1 旧版索引缓存键仍在也不干扰：新索引 9 首就绪、文件名为纯英文数字、id 与中文标题保留",
    !e1.err && e1.anc.load === "ready" && e1.anc.n === 9 && e1.list.length === 9 && e1.list.every((t) => /^assets\/audio\/ancient\/\d\d_[a-z_]+\.(mp3|opus)$/.test(t.file) && /[\u4e00-\u9fa5]/.test(t.title) && t.id) && e1.oldKey === true, e1);

  // E1b 解码内嵌音频本身，逐首计算 PCM 均方根并核对完整时长：只有「currentTime 在走」不够，1.1.3 曾把 8 首剪成静音；1.1.6 起为完整曲目
  const e1b = await E("(async function(){var A=HX.ancient,out=[];var L=A.list();var AC=window.AudioContext||window.webkitAudioContext;var ac=new AC();var n=A.state().n;for(var i=0;i<n;i++){var rms=0,ok=false,err='',file='',dur=0,idxDur=(L[i]&&L[i].dur)||0;try{A.playerSetIdx(i);var t=A.playerCurrentTrack();file=t&&t.file||'';var src=t&&t.src||'';if(!/^blob:/.test(src))throw new Error('no blob src: '+String(src).slice(0,30));var r=await fetch(src);var ab=await r.arrayBuffer();var buf=await new Promise(function(res,rej){ac.decodeAudioData(ab,res,rej);});dur=buf.duration;var ch=buf.getChannelData(0),sum=0,nn=ch.length,step=Math.max(1,Math.floor(nn/20000)),cnt=0;for(var k=0;k<nn;k+=step){sum+=ch[k]*ch[k];cnt++;}rms=Math.sqrt(sum/Math.max(1,cnt));ok=rms>0.003&&nn>1000&&dur>15&&Math.abs(dur-idxDur)<=3;}catch(e){err=String(e&&e.message||e);}out.push({i:i,file:file,rms:Math.round(rms*10000)/10000,dur:Math.round(dur*10)/10,idxDur:idxDur,ok:ok,err:err});}try{ac.close();}catch(e){}return out;})()");
  const e1bDur = Array.isArray(e1b) ? e1b.reduce((a, x) => a + (x.dur || 0), 0) : 0;
  ok("E1b 9 首内嵌音频解码后均有实际声音（PCM 均方根 > 0.003，非静音文件）且为完整曲目（时长 > 15s、与索引一致、合计 > 1500s）", Array.isArray(e1b) && e1b.length === 9 && e1b.every((x) => x.ok) && e1bDur > 1500, { e1b, total: Math.round(e1bDur) });

  const e2 = await playAll("E2 阻断音频 URL");
  ok("E3 播放 9 首期间没有发出任何古风 mp3 网络请求（全部来自内嵌数据）", audioReqs.length === 0, audioReqs.slice(0, 5));

  // E4 模拟断网后再点播仍出声
  await page.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  const e4 = await E("(async function(){var M=HX.musicdyn;M.ancPlay(4);var t0=Date.now(),ok=false,ct=0;while(Date.now()-t0<4000){await new Promise(function(s){setTimeout(s,200);});var c=M._cur&&M._cur();var el=c&&c.el;if(el&&el.readyState>=2&&el.currentTime>0.3){ok=true;ct=Math.round(el.currentTime*100)/100;break;}}M.ancPause();return {ok:ok,ct:ct};})()");
  ok("E4 断网状态下再点播第 5 首仍立即出声", e4 && e4.ok === true && e4.ct > 0.3, e4);
  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  // E5 file:// 直接打开：BUILTIN 内嵌兜底，9 首逐首出声
  await page.goto(FILE + "?dev=1");
  await page.waitFor(ready, 25000);
  await start();
  await page.waitFor("HX.ancient.state().load==='ready'&&HX.ancient.state().n===9", 12000);
  const e5s = await E("HX.ancient.state()");
  ok("E5 file:// 直接打开：内嵌清单兜底 9 首就绪（不再依赖被浏览器拦截的 fetch）", !e5s.err && e5s.load === "ready" && e5s.n === 9, e5s);
  const e6 = await playAll("E6 file:// 直接打开");
  ok("E7 file:// 下同样零古风 mp3 网络请求", audioReqs.length === 0, audioReqs.slice(0, 5));

  const errs = (page.errors || []).filter((e) => !/favicon/i.test(String(e)));
  ok("E8 全程无脚本错误", errs.length === 0, errs.slice(0, 3));

  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/ancient_embed.json", JSON.stringify({ e1, e2: e2 && e2.out, e4, e5s, e6: e6 && e6.out, audioReqs: audioReqs.length }, null, 1));
  console.log("SUMMARY probe-ancient-embed " + (n - bad) + "/" + n);
}
