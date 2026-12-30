// 1.2.0 B：应知应会改商业游戏人话攻略（入口→第1步→第2步→花费/收益→注意、速查、真按钮、全映射屏玩法入口与返回、锁格、hbGo）
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) pass++;
  else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1600)); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

export default async function (page) {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");

  // 1. 静态结构、debugCheckHandbook、优先重写篇目结构与真实函数
  const S = await page.eval(`(function(){try{
    window.confirm=function(){return true;};
    startGame('county',515007,'jianglan'); G.queue=[]; G.rank=2;
    var dc=debugCheckHandbook();
    var tocKeys=HB_TOC.map(function(s){return s[0];});
    var dupN=tocKeys.length-(new Set(tocKeys)).size;
    var sh=Object.keys(SCREEN_HELP);
    var badMap=sh.filter(function(k){return tocKeys.indexOf(SCREEN_HELP[k])<0;});
    var handoff14=['map','gazette','news','globe','history','intl','command','hh','forecast','live','music','poker','travel','talk'];
    var miss14=handoff14.filter(function(k){return !SCREEN_HELP[k];});
    var pri=['first','time','nav','actions','money','bank','stock','estate','items','meet','visit','family','ladder','appr','promo','crisis','faction','people','meta'];
    var badPri=[], reviews=[];
    pri.forEach(function(k){
      var s=HB_TOC.filter(function(x){return x[0]===k;})[0];
      var o=(typeof HB_HUMAN_TEXTS!=='undefined')?HB_HUMAN_TEXTS[k]:null;
      if(!s||!o){badPri.push({k:k,why:'missing'});return;}
      var html=s[3](), t=hbText(html);
      var need=['速查','是什么','何时用','第一步点哪','最怕什么','入口','第1步','第2步','花费与收益','注意'];
      var missLab=need.filter(function(w){return t.indexOf(w)<0;});
      var lat=(t.match(/[A-Za-z][A-Za-z_]{2,}/g)||[]).filter(function(w){return w!=='GDP'&&!(typeof HB_OK_LATIN!=='undefined'&&HB_OK_LATIN[w]);});
      var dirty=['undefined','NaN','[object Object]','CPI'].filter(function(w){return t.indexOf(w)>=0;});
      var rows=(html.match(/class="hb-row"/g)||[]).length;
      var gos=(html.match(/class="hb-go"/g)||[]).length;
      if(missLab.length||lat.length||dirty.length||t.indexOf("'")>=0||t.indexOf('"')>=0||rows<8)badPri.push({k:k,missLab:missLab,lat:lat,dirty:dirty,rows:rows});
      reviews.push({key:k,title:s[1],lead:o.lead,quick:o.quick,s1:o.s1,s2:o.s2,cost:o.cost,note:o.note,go:(o.go||[]).map(function(g){return g[0];}),lat:lat,dirty:dirty});
    });
    // hbGo 里的函数都必须存在，且至少 6 个 hbGo 在 first
    var badFn=[];
    Object.keys(HB_HUMAN_TEXTS||{}).forEach(function(k){
      (HB_HUMAN_TEXTS[k].go||[]).forEach(function(g){
        var m=String(g[1]).match(/^\\s*([A-Za-z_$][A-Za-z0-9_$]*)\\s*\\(/);
        if(!m||typeof window[m[1]]!=='function')badFn.push({k:k,onclick:g[1]});
      });
    });
    var firstHtml=HB_TOC.filter(function(s){return s[0]==='first';})[0][3]();
    var firstGos=(firstHtml.match(/class="hb-go"/g)||[]).length;
    return {dcOk:!!(dc&&dc.ok),dcFlags:dc?dc.flags:['no dc'],shN:sh.length,dupN:dupN,badMap:badMap,miss14:miss14,
      priN:pri.length,badPri:badPri,badFn:badFn,firstGos:firstGos,tocN:HB_TOC.length,reviews:reviews};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("G1 攻略自检通过、SCREEN_HELP 无重复且全部映射到有效 HB_TOC、14 个原缺屏全部覆盖", !S.err && S.dcOk && S.dupN === 0 && S.badMap.length === 0 && S.miss14.length === 0 && S.shN >= 45, { err: S.err, dcFlags: S.dcFlags, shN: S.shN, dupN: S.dupN, badMap: S.badMap, miss14: S.miss14 });
  ok("G2 头一个月/时段/五组导航/房车/物件/证券/钱与银行/会议/拜访/家庭/晋升/危机等 19 篇均有速查+分步+花费+注意且无人话红线", !S.err && S.priN >= 18 && S.badPri.length === 0, { err: S.err, badPri: S.badPri });
  ok("G3 hbGo 指向真实全局函数且首篇至少 6 枚直达按钮", !S.err && S.badFn.length === 0 && S.firstGos >= 6, { badFn: S.badFn, firstGos: S.firstGos });

  // 2. tier/rank 锁格 + hbGo 实点 + 全部映射屏「玩法→返回原屏」
  const N = await page.eval(`(async function(){try{
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    startGame('county',515007,'jianglan'); G.queue=[]; G.pace='fine'; setPace('fine'); G.rank=1; G.screen=null;
    location.hash='#/game'; render();
    var t3=HB_TOC.filter(function(s){return (s[4]||1)===3;})[0];
    var lockRes={hasT3:!!t3};
    if(t3){
      G.rank=Math.max(0,t3[5]-1); _hbCur=t3[0]; _helpBack=null; openScreen('handbook'); _hbCur=t3[0]; render(); _hbCur=t3[0]; _hbHay={};
      var h1=handbookScreenHtml(), t1=hbText(h1);
      var bodyHtml=t3[3](), head16=hbText(bodyHtml).replace(/\\s/g,'').slice(0,16);
      lockRes.lowLocked=h1.indexOf('class="hb-lock"')>=0 && t1.replace(/\\s/g,'').indexOf(head16)<0;
      lockRes.needGradeTxt=t1.indexOf(hbNeedGrade(t3))>=0;
      G.rank=ROLES.length-1; _hbCur=t3[0]; _hbHay={}; render(); _hbCur=t3[0];
      var h2=handbookScreenHtml();
      lockRes.highOpen=h2.indexOf('class="hb-lock"')<0 && hbText(h2).replace(/\\s/g,'').indexOf(head16)>=0;
      // EXTRA 新格 tier=1 在低职级直接可读
      G.rank=0; var ex=HB_TOC.filter(function(s){return s[0]==='bank';})[0];
      lockRes.extraTier=(ex[4]||1); lockRes.extraUnlocked=!hbLocked(ex);
    }
    // hbGo 实点：first 的预算与选会按钮
    G.rank=2; _helpBack=null; openScreen('handbook'); _hbCur='first'; render();
    var gos=Array.from(document.querySelectorAll('#app button.hb-go'));
    var goClicked=[];
    for(var i=0;i<Math.min(3,gos.length);i++){
      var label=gos[i].textContent.trim();
      gos[i].click(); await sleep(25);
      goClicked.push({label:label,screen:G.screen});
      _helpBack=null; openScreen('handbook'); _hbCur='first'; render();
      gos=Array.from(document.querySelectorAll('#app button.hb-go'));
    }
    // 遍历全部 SCREEN_HELP 屏：可见玩法按钮 -> 手册 -> 真返回按钮回原屏
    var shKeys=Object.keys(SCREEN_HELP), fails=[], headerN=0, dockN=0;
    for(var j=0;j<shKeys.length;j++){
      var scr=shKeys[j];
      G.screen=null; G.meetState=null; G.pace='fine'; G.paceHold=false;
      try{
        openScreen(scr); render(); syncPaceDock();
        await sleep(15);
        var btns=Array.from(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='玩法'&&b.offsetParent!==null;});
        var inHdr=btns.some(function(b){return b.classList.contains('st-help');});
        if(inHdr)headerN++; else dockN++;
        var btn=btns[0];
        if(!btn){fails.push({scr:scr,why:'no visible 玩法'});continue;}
        var r=btn.getBoundingClientRect();
        if(r.width<10||r.right>window.innerWidth+1||r.left<-1){fails.push({scr:scr,why:'btn rect',r:[r.left,r.right,r.width]});continue;}
        btn.click(); await sleep(20);
        if(G.screen!=='handbook'||_hbCur!==SCREEN_HELP[scr]){fails.push({scr:scr,why:'open help mismatch',gs:G.screen,cur:_hbCur});continue;}
        var back=Array.from(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim()==='返回'&&b.offsetParent!==null;})[0];
        if(!back){fails.push({scr:scr,why:'no back btn'});continue;}
        back.click(); await sleep(20);
        if(G.screen!==scr){fails.push({scr:scr,why:'back mismatch',gs:G.screen});}
      }catch(e){fails.push({scr:scr,why:'err '+e});}
    }
    return {lockRes:lockRes,goClicked:goClicked,mapN:shKeys.length,fails:fails,headerN:headerN,dockN:dockN};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  ok("G4 叁级锁格按 tier/rank 收起且写出所需级别、满级摊开、新增格壹级开放", !N.err && N.lockRes && N.lockRes.hasT3 && N.lockRes.lowLocked && N.lockRes.needGradeTxt && N.lockRes.highOpen && N.lockRes.extraTier === 1 && N.lockRes.extraUnlocked, { err: N.err, lockRes: N.lockRes });
  ok("G5 hbGo 按钮实点能打开对应真实界面", !N.err && Array.isArray(N.goClicked) && N.goClicked.length >= 3 && N.goClicked.every(x => x.screen && x.screen !== "handbook"), N.goClicked);
  ok("G6 全部 45 个 SCREEN_HELP 映射屏均有可见不越界的「玩法」按钮、进入对应篇目且点「返回」回到原屏", !N.err && N.mapN >= 45 && N.fails.length === 0, { err: N.err, mapN: N.mapN, fails: N.fails, headerN: N.headerN, dockN: N.dockN });

  // 3. 390 宽：手册与几个代表映射屏不横溢，玩法按钮可用
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const M = await page.eval(`(async function(){
    var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
    G.meetState=null; G.screen=null; location.hash='#/game'; render();
    var out=[];
    var list=['items','estate','stock','globe','poker','music','travel','talk'];
    for(var i=0;i<list.length;i++){
      var scr=list[i];
      openScreen(scr); render(); syncPaceDock(); await sleep(20);
      var b=Array.from(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='玩法'&&x.offsetParent!==null;})[0];
      var ov=document.documentElement.scrollWidth>window.innerWidth+1;
      var rec={scr:scr,ov:ov,hasBtn:!!b};
      if(b){b.click();await sleep(20);rec.toHb=G.screen==='handbook';rec.hbOv=document.documentElement.scrollWidth>window.innerWidth+1;}
      out.push(rec);
    }
    return out;
  })()`);
  ok("G7 390 宽下手册与代表屏（含 globe/poker/talk 自定义头）不横溢且玩法可用", Array.isArray(M) && M.length === 8 && M.every(x => !x.ov && x.hasBtn && x.toHb && !x.hbOv), M);

  // 4. 保存 ≥12 篇人话攻略抽样供人工审读，并对照各目标屏真实按钮文字核查引用
  const REV = await page.eval(`(function(){
    var out=[];
    var keys=['first','time','nav','bank','stock','estate','items','meet','visit','family','ladder','appr','promo','crisis','money','actions'];
    keys.forEach(function(k){
      var o=HB_HUMAN_TEXTS[k]; if(!o)return;
      var scr=(o.go&&o.go.length)?(String(o.go[0][1]).match(/openScreen\\('([^']+)'\\)/)||[])[1]:null;
      var prev=G.screen, btns=[];
      if(scr){try{G.screen=null;openScreen(scr);btns=Array.from(document.querySelectorAll('#app button')).map(function(b){return b.textContent.trim();}).filter(function(t){return t&&t.length<=24;}).slice(0,40);}catch(e){}}
      G.screen=prev;
      var quoted=[];
      [o.entry,o.s1,o.s2,o.s3||''].join(' ').replace(/「([^」]+)」/g,function(m,p){quoted.push(p);return m;});
      out.push({key:k,lead:o.lead,quick:o.quick.map(function(q){return q[0]+':'+q[1];}),s1:o.s1,s2:o.s2,cost:o.cost,note:o.note,quoted:quoted,screen:scr,realButtons:btns});
    });
    G.screen=null; location.hash='#/game'; render();
    return out;
  })()`);
  writeFileSync("_dev/guidehuman-review.json", JSON.stringify(REV, null, 2), "utf8");
  // 对照源码原文（剔除攻略自身数据块）与顶栏动态真实渲染：44 篇全部「…」引号内标签必须是游戏真实字样
  const BTN_OK = await page.eval(`(async function(){
    var full=await fetch(location.pathname+'?hbchk='+Date.now()).then(function(r){return r.text();});
    var a=full.indexOf('var HB_HUMAN_TEXTS='), b=full.indexOf('var HB_HUMAN_SOLO=');
    var src=(a>=0&&b>a)?(full.slice(0,a)+full.slice(b)):full;
    var prevP=G.pace; G.pace='fine'; var topFine=topbarHtml(); G.pace=prevP;
    src=src+'\\n'+topFine;
    var bad=[], cnt=0;
    Object.keys(HB_HUMAN_TEXTS).forEach(function(k){
      var o=HB_HUMAN_TEXTS[k];
      var fields=[o.lead,o.entry,o.s1,o.s2,o.cost,o.note].concat((o.quick||[]).map(function(q){return q[0]+' '+q[1];}));
      if(o.s3)fields.push(o.s3);
      fields.forEach(function(f){
        var re=/「([^」]+)」/g,m;
        while((m=re.exec(f||''))){
          cnt++;
          var q=m[1];
          if(src.indexOf(q)<0||/[A-Za-z<>]/.test(q))bad.push({key:k,q:q});
        }
      });
    });
    return {cnt:cnt,bad:bad.slice(0,10)};
  })()`);
  ok("G8 全部 44 篇人话攻略的引号界面标签（≥200 处）逐字对得上游戏真实文本且无英文占位符（非只换标题）", REV.length >= 12 && BTN_OK && BTN_OK.cnt >= 200 && BTN_OK.bad.length === 0, BTN_OK);
  if (page.errors && page.errors.length) console.log("FAIL 页面脚本异常 " + JSON.stringify(page.errors.slice(0, 3)));
  console.log(`SUMMARY probe-guidehuman ${pass}/${pass + fail}`);
}
