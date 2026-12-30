// 0.93.48「群像」专项探针：选脸库 120 张全油画覆盖与实载、撞脸率与定脸链验证、地图真实督办事件脉冲
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 340) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [];
  await page.send("Network.enable");
  const fontUrls = [];
  page.onEvent("Network.requestWillBeSent", (p) => { const u = (p.request && p.request.url) || ""; if (/\.woff2/.test(u)) fontUrls.push(u); });
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
  });
  const setView = (w, h, mob) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mob });

  await setView(1600, 1000, false);
  await page.goto(BASE + "#/game");
  await page.waitFor("window.HX && HX.portraits && HX.musicdyn && typeof startGame==='function'");
  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];G.screen=null;location.hash='#/game';render();return 1;})()");
  await sleep(900);

  const pool = await page.eval(`(function(){
    var L=HX.portraits.LIB;
    var allRe=L.every(function(x){return HX.portraits.OIL_RE.test(x.id);});
    var allUrl=L.every(function(x){var u=HX.portraits.url(x.id);return u==='portraits/oil/'+x.id+'.jpg?v=4';});
    return {n:L.length,allRe:allRe,allUrl:allUrl,roots:HX.portraits.ROOTS.length,namedNonOil:HX.portraits.url('intl-beiyuan'),
      ver:GAME_VERSION,pn:PATCHNOTES[0]&&PATCHNOTES[0].v+':'+PATCHNOTES[0].name};
  })()`);
  ok("选脸库 120 个立绘项全部命中 OIL_RE 并指向 portraits/oil/*.jpg?v=4，非选脸库头像保持原路径，当前版本号与首条公告一致", pool.n === 120 && pool.allRe && pool.allUrl && pool.namedNonOil === "portraits/intl-beiyuan.jpg" && pool.ver && /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(pool.ver) && pool.pn && pool.pn.indexOf(pool.ver + ":") === 0, pool);

  const decode = await page.eval(`(async function(){
    var ids=HX.portraits.LIB.map(function(x){return x.id;});
    var errs=[];
    var dims=await Promise.all(ids.map(function(id){
      return new Promise(function(res){
        var im=new Image();
        im.onload=function(){res({id:id,w:im.naturalWidth,h:im.naturalHeight});};
        im.onerror=function(){errs.push(id);res({id:id,w:0,h:0});};
        im.src=HX.portraits.url(id);
      });
    }));
    var bad=dims.filter(function(d){return d.w!==300||d.h!==400;});
    return {n:dims.length,errN:errs.length,badN:bad.length,errs:errs.slice(0,4)};
  })()`);
  ok("120 张油画全部经 <img> 真实解码成功且尺寸均为 300×400、0 加载失败", decode.n === 120 && decode.errN === 0 && decode.badN === 0, decode);

  const alloc = await page.eval(`(function(){
    var bak=G.hxPortraitProfiles;
    G.hxPortraitProfiles={};
    var oilN=0,total=0,maleRoots={},femRoots={},synth=[];
    for(var i=0;i<240;i++){
      var fem=(i%2===1),age=26+(i%44);
      var n={id:'g48_syn_'+i,name:'群像测试'+i,gender:fem?'女':'男',age:age,title:'科员'};
      var id=HX.portraits.profileOfNpc(n),u=HX.portraits.url(id),r=HX.portraits.rootOf(id);
      total++;if(u.indexOf('portraits/oil/')===0)oilN++;
      if(fem)femRoots[r]=1;else maleRoots[r]=1;
      synth.push(n);
    }
    var mDist=Object.keys(maleRoots).length,fDist=Object.keys(femRoots).length;
    // 撞脸集中度：同性别同年龄档（45 岁男）连续分配 80 人，统计被用得最多的单 root 出现次数
    G.hxPortraitProfiles={};
    var top={};
    for(var j=0;j<80;j++){
      var h={id:'g48_age_'+j,name:'同龄测试'+j,gender:'男',age:45,title:'副处长'};
      var rr=HX.portraits.rootOf(HX.portraits.profileOfNpc(h));
      top[rr]=(top[rr]||0)+1;
    }
    var maxOne=Math.max.apply(null,Object.values(top)),usedSameAge=Object.keys(top).length;
    // 新增女性链锁 root 三档油画验证 + 单档老年
    G.hxPortraitProfiles={__v:2,'g48_f04':{por:'f04',root:'f04',age0:28},'g48_m06':{por:'m06',root:'m06',age0:60}};
    var fNode={id:'g48_f04',gender:'女',age:28,name:'甲'};
    var u28=HX.portraits.url(HX.portraits.profileOfNpc(fNode));
    fNode.age=46;var u46=HX.portraits.url(HX.portraits.profileOfNpc(fNode));
    fNode.age=66;var u66=HX.portraits.url(HX.portraits.profileOfNpc(fNode));
    var sNode={id:'g48_m06',gender:'男',age:62,name:'乙'};
    var uSolo=HX.portraits.url(HX.portraits.profileOfNpc(sNode));
    G.hxPortraitProfiles=bak;
    return {oilN:oilN,total:total,mDist:mDist,fDist:fDist,usedSameAge:usedSameAge,maxOne:maxOne,
      u28:u28,u46:u46,u66:u66,uSolo:uSolo};
  })()`);
  ok("240 名混合性别/年龄新 NPC 分配肖像 100% 为油画，非具名可随机油画人物链覆盖男 ≥14、女 ≥12", alloc.oilN === 240 && alloc.mDist >= 14 && alloc.fDist >= 12, { oilN: alloc.oilN, mDist: alloc.mDist, fDist: alloc.fDist });
  ok("同档 80 名 45 岁男性分配覆盖 ≥12 个不同人物 root 且最大单一 root 重复 ≤10（同档撞脸显著摊薄）", alloc.usedSameAge >= 12 && alloc.maxOne <= 10, { usedSameAge: alloc.usedSameAge, maxOne: alloc.maxOne });
  ok("新增女性 f04 链锁 root 三档年龄切换全部走对应油画且不换脸，单档 m06 正确取 m06.jpg 油画", alloc.u28 === "portraits/oil/f04.jpg?v=4" && alloc.u46 === "portraits/oil/f04_2.jpg?v=4" && alloc.u66 === "portraits/oil/f04_3.jpg?v=4" && alloc.uSolo === "portraits/oil/m06.jpg?v=4", alloc);

  // 地图真实督办脉冲
  const pulse = await page.eval(`(function(){
    G.screen='map';mpSetLayer('watch');render();
    var initialRings=document.querySelectorAll('.mp-ev-ring').length;
    var orig=G.news.watch;
    var ks=Object.keys(GEO_SHAPES).slice(0,2);
    var n1=regionByKey(ks[0]).n,n2=regionByKey(ks[1]).n;
    G.news.watch=[
      {id:'ev48_w1',inspected:true,status:'inspected',inspectRegion:n1+'、'+n2,title:'督办甲'},
      {id:'ev48_w2',inspected:true,status:'inspected',inspectRegion:n1,title:'督办乙'},
      {id:'ev48_w3',inspected:true,status:'resolved',inspectRegion:n2,title:'已办结不应亮'},
      {id:'ev48_w4',inspected:false,status:'inspected',inspectRegion:n2,title:'未立项不亮'}
    ];
    render();
    var rings=Array.from(document.querySelectorAll('.mp-ev-ring'));var markCount=document.querySelectorAll('.mp-ev-mark').length;
    var byK={};
    rings.forEach(function(r){var g=r.closest('.mp-lblg');var k=g&&g.getAttribute('data-k');byK[k]=(byK[k]||0)+1;});
    var r0=rings[0],cs=r0?getComputedStyle(r0):null,br=r0?r0.getBoundingClientRect():null;
    var hit=null;
    if(br){hit=document.elementFromPoint(br.left+br.width/2,br.top+br.height/2);}
    var anim=cs?cs.animationName:'',pe=cs?cs.pointerEvents:'';
    // 截屏前等一帧让脉冲处于可见阶段（在动画早段冻结一瞬样式以便目检）
    rings.forEach(function(r){r.style.animationDelay='-0.55s';r.style.animationPlayState='paused';});
    var nonEmptyRes=rings.length;
    // 恢复真实 watch 前先用另一图层测试不随图层消失
    mpSetLayer('fiscal');
    var afterLayerSwitch=document.querySelectorAll('.mp-ev-ring').length;
    window.__ev48Restore=function(){G.news.watch=orig;render();};
    var evVals={};rings.forEach(function(r){var g=r.closest('.mp-lblg');if(g)evVals[g.getAttribute('data-k')]=r.parentNode.getAttribute('data-ev');});
    return {initialRings:initialRings,markCount:markCount,seeded:nonEmptyRes,byK:byK,evVals:evVals,k0Count:byK[ks[0]]||0,expectedK0:mpEvWatchCount(ks[0]),pe:pe,anim:anim,
      hitTag:hit?(hit.tagName+'.'+hit.getAttribute('class')):'',afterLayerSwitch:afterLayerSwitch};
  })()`);
  ok("地图脉冲严格绑定在查督办台账（2 个在查省份各出 1 环且 data-ev 分别为 1/2 项、已办结/未立项不出环，切图层保留且穿透不挡点）",
    pulse.markCount === 2 && pulse.seeded === 2 && pulse.evVals && pulse.evVals[Object.keys(pulse.evVals)[0]] && Object.values(pulse.evVals).sort().join(',') === '1,2' && pulse.pe === "none" && pulse.afterLayerSwitch === 2, pulse);
  ok("脉冲圆环使用朱砂呼吸扩散动画且中心命中测试不落在脉冲环自身", pulse.anim.indexOf("mpEvPulseRing") >= 0 && pulse.hitTag.indexOf("mp-ev-ring") < 0, { anim: pulse.anim, hit: pulse.hitTag });
  await page.shot("_dev/视听审计/v48_map_event_pulse.png");
  await page.eval("(function(){window.__ev48Restore();delete window.__ev48Restore;mpSetLayer('econ');return 1;})()");

  // 游戏内人物群像截图（真实 factions 屏与会议/干部头像）
  await page.eval("(function(){G.screen=null;openScreen('factions');window.scrollTo(0,0);render();return 1;})()");
  await sleep(800);
  const facOil = await page.eval(`(function(){
    var imgs=Array.from(document.querySelectorAll('#app img')).filter(function(i){return /portraits/.test(i.getAttribute('src')||'');});
    return {total:imgs.length,oil:imgs.filter(function(i){return (i.getAttribute('src')||'').indexOf('portraits/oil/')>=0;}).length,
      broken:imgs.filter(function(i){return i.complete&&i.naturalWidth===0;}).length};
  })()`);
  ok("派系屏真实人物头像全部油画且无破图", facOil.total >= 1 && facOil.oil === facOil.total && facOil.broken === 0, facOil);
  await page.shot("_dev/视听审计/v48_factions_group_oil.png");


  const fontInfo = await page.eval(`(async function(){
    var linkOk=Array.from(document.styleSheets).some(function(s){return s.href&&s.href.indexOf('assets/fonts/noto-serif-sc/fonts.css')>=0;});
    var r400=await document.fonts.load('400 20px "Noto Serif SC"','山河中京市编年史政策');
    var r700=await document.fonts.load('700 20px "Noto Serif SC"','群像人物');
    var c400=document.fonts.check('400 20px "Noto Serif SC"','山河');
    var c700=document.fonts.check('700 20px "Noto Serif SC"','群像');
    openScreen('map');mpSetLayer('econ');render();
    var nm=document.querySelector('.mp-name');
    var ff=nm?getComputedStyle(nm).fontFamily:'';
    return {linkOk:linkOk,l400:r400.length,l700:r700.length,c400:c400,c700:c700,ff:ff};
  })()`);
  const fontExternal = fontUrls.filter(u => !u.startsWith("http://127.0.0.1:8780/assets/fonts/noto-serif-sc/"));
  ok("本地随包 Noto Serif SC 400/700 字族成功加载生效（--serif 优先命中），woff2 全部本地托管零外部 CDN 依赖",
     fontInfo.linkOk && fontInfo.l400 > 0 && fontInfo.l700 > 0 && fontInfo.c400 && fontInfo.c700 && fontInfo.ff.indexOf("Noto Serif SC") >= 0 && fontUrls.length >= 2 && fontExternal.length === 0,
     { fontInfo: fontInfo, woffReq: fontUrls.length, ext: fontExternal.slice(0, 2) });

  await setView(390, 844, true);
  await page.eval("(function(){openScreen('map');mpSetLayer('pop');render();window.scrollTo(0,0);return 1;})()");
  await sleep(500);
  const mobOver = await page.eval("(function(){return document.documentElement.scrollWidth-window.innerWidth;})()");
  ok("手机 390 地图在群像版本下无横向溢出", mobOver <= 0, { overflow: mobOver });

  ok("全程非 favicon 0 个 4xx/5xx 网络错误、0 未捕获 JS 异常", netBad.length === 0 && page.errors.length === 0, { netBad: netBad.slice(0, 5), errs: page.errors.slice(0, 4) });

  writeFileSync("_dev/_last_group48_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
