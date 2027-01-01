// 第十一章 11.3 视觉回归：大规模 UI 修改后保留关键页面截图（1.0.0 build .178）
// 4 视口（1920×1080、1366×768、390×844、360×800）× 4 屏（主屏/干部档案/经济企业/新闻中心）
// 同时记录横向溢出与字号底线检查，输出 summary 到 out/v100_shots_summary.json
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const DIR = "_dev/v1.0-acceptance/shots-v100";
  mkdirSync(DIR, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'", 20000);
  const VP = [[1920, 1080, false], [1366, 768, false], [390, 844, true], [360, 800, true]];
  const SHOTS = [
    ["overview", "G.screen=null;try{closeScreen();}catch(e){}"],
    ["dossier", "openScreen('dossier')"],
    ["economy", "openScreen('economy')"],
    ["news", "openScreen('news')"],
  ];
  const summary = [];
  for (const [w, h, mobile] of VP) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
    await page.goto(B + "?dev=1");
    await page.eval(`(function(){localStorage.clear();window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,null,null,'dynasty',2010);G.queue=[];return true;})()`);
    await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>0", 20000);
    await new Promise((r) => setTimeout(r, 400));
    for (const [key, code] of SHOTS) {
      await page.eval(`(function(){try{G.queue=[];${code};render();return true;}catch(e){return String(e);}})()`);
      await new Promise((r) => setTimeout(r, 450));
      const m = await page.eval(`(function(){
        var de=document.documentElement;
        var over=Math.max(de.scrollWidth,document.body.scrollWidth)-window.innerWidth;
        var bad=[],tiny=[];
        [].slice.call(document.querySelectorAll('body *')).forEach(function(e){
          var cs=getComputedStyle(e);
          if(cs.display==='none'||cs.visibility==='hidden')return;
          if(!/^(SCRIPT|STYLE)$/.test(e.tagName)&&e.offsetHeight>0&&cs.fontSize){var fs=parseFloat(cs.fontSize);if(fs<11&&e.textContent.trim()&&e.children.length===0&&!/^(svg|path|text|g|tspan)$/i.test(e.tagName)){if(tiny.length<5)tiny.push(e.tagName+'.'+e.className+':'+fs);}}
        });
        return {over:over,tiny:tiny,txt:(document.body.innerText||'').length,errs:(window.__errs||[]).length};
      })()`);
      const fn = `${DIR}/${w}x${h}_${key}.png`;
      await page.shot(fn);
      summary.push({ file: fn, w, h, ...m });
    }
  }
  writeFileSync("_dev/v1.0-acceptance/out/v100_shots_summary.json", JSON.stringify(summary, null, 1));
  const bad = summary.filter((s) => s.over > 2 || s.tiny.length > 0);
  bad.slice(0, 6).forEach((s) => console.log("FAIL " + s.file + " :: " + JSON.stringify(s)));
  console.log("SUMMARY " + (summary.length - bad.length) + "/" + summary.length + " shots");
}
