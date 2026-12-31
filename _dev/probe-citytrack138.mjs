// 1.3.8 第2批专项：市直起步晋升轨道、风腐/危机冷却与智能托管连续性、768-960近况抽屉、提示音真实触发
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-citytrack138.mjs
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const LOG = "_dev/probe-citytrack138.log";

export default async function (page) {
  const rows = [];
  const check = (name, cond, extra) => rows.push({ name, pass: !!cond, extra });

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");

  // A. 三个市直分口 rank0..5 职务/单位/层级/身边人/晋升仪式一致
  const A = await page.eval(`(function(){try{
    window.confirm=function(){return true;};
    var out=[];
    ['c_zfb','c_zzb','c_fgw'].forEach(function(sec){
      startGame('city',616001,'jianglan',null,null,sec);
      for(var i=0;i<(G.queue||[]).length;i++){try{choose(0);}catch(e){}}
      G.queue=[];G.screen=null;G.pickState=null;G.autoPick=true;
      var seq=[],okRank=true;
      for(var r=0;r<=5;r++){
        G.rank=r;G.prevRank=r===0?0:r-1;G.tenure=0;
        var op=orgTrackPost(r),t=titleOf(r),pl=rolePlace(r),ti=postTier(r),cs=closeSetFor(r),ad=adviserSetFor(r);
        var bossOK=cs&&cs.boss&&cs.boss!==t;
        var staffOK=ad.every(function(a){return a.t!==t&&a.t!==cs.boss;});
        var rec={r:r,title:t,place:pl,tier:ti,short:postShortOf(r),boss:cs.boss,disc:cs.disc,duty:roleDutyOf(r),focus:roleFocus(r),bossOK:bossOK,staffOK:staffOK,jur:closeJur(r),wCity:W_PLACE.city};
        seq.push(rec);
        if(r>=1&&r<=4){
          if(!op||ti!=='city'||pl.indexOf(jurisNow().city)<0||!/人民政府办公室|委组织部|发展和改革委员会/.test(pl)||/副镇长|镇长$|中浦镇/.test(t+'|'+pl)||!bossOK||!staffOK)okRank=false;
        }
      }
      G.rank=0;G.prevRank=0;G.tenure=2;G.stats.appraisal=88;G.stats.trust=88;G.stats.integrity=90;G.stats.achievement=85;
      G.queue=[];G.pickState=null;
      promote({action:'promote',target:1,auto:true});
      var afterPromote={rank:G.rank,title:titleOf(G.rank),place:rolePlace(G.rank),tier:postTier(),pickLeft:!!G.pickState,hasPickTrack:(G.queue||[]).some(function(q){return q.pickTrack;}),city:jurisNow().city};
      // 市直 rank1 降回 rank0 留在市直科室
      G.queue=[];G.rank=1;G.tenure=1;G.pickState=null;
      doDemote();
      var dem0={rank:G.rank,title:titleOf(G.rank),place:placeOf(G.rank),tier:postTier(),jur:closeJur(G.rank)};
      // 提名为 rank1 时的座位：无乡镇纪检头衔错位
      G.rank=0;makeClosePeople(new RNG(12345));relinkAllToWorld(new RNG(12346));
      var seats=nomSeats(1,'gov').map(function(s){return {kind:s.kind,title:s.title,npc:s.p&&s.p.title};});
      out.push({sec:sec,okRank:okRank,seq:seq,afterPromote:afterPromote,dem0:dem0,seats:seats,jurCity:W_PLACE.city});
    });
    // 乡镇起点 rank1 仍是副镇长、降回 rank0 仍留镇
    startGame('township',616002,'jianglan');
    for(var i=0;i<(G.queue||[]).length;i++){try{choose(0);}catch(e){}}
    G.queue=[];G.rank=1;G.prevRank=0;G.tenure=1;
    var tR1={title:titleOf(1),place:rolePlace(1),tier:postTier(1),op:orgTrackPost(1)};
    doDemote();
    var tDem={rank:G.rank,place:placeOf(0),tier:postTier(0),title:titleOf(0)};
    return {tracks:out,townR1:tR1,townDem:tDem};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  check("A0 市直轨道探针无异常", !A.err, A.err || (A.tracks && A.tracks.map(t => t.sec)));
  (A.tracks || []).forEach((t) => {
    const a1 = t.seq[1], a4 = t.seq[4], a5 = t.seq[5];
    check(`${t.sec} rank1-4 走市直科层且单位在市本级、不进镇`, t.okRank && a1.tier === "city" && a4.tier === "city" && !/副镇长|中浦镇/.test(a1.title + a4.title), { a1, a4 });
    check(`${t.sec} 晋升 rank0->rank1 不弹乡镇选岗、直接到市直副科长`, t.afterPromote.rank === 1 && t.afterPromote.tier === "city" && !t.afterPromote.pickLeft && !t.afterPromote.hasPickTrack && !/中浦镇|副镇长/.test(t.afterPromote.title + t.afterPromote.place), t.afterPromote);
    check(`${t.sec} 市直 rank1 降回 rank0 落回市直科室且本级 city`, t.dem0.rank === 0 && t.dem0.tier === "city" && !/中浦镇/.test(t.dem0.place), t.dem0);
    check(`${t.sec} 身边人辖区与提名座位匹配市直纪检岗`, t.seq[1].jur === t.jurCity && t.seats.some(s => s.kind === "watch" && s.title === "派驻纪检监察组长"), { jur: t.seq[1].jur, wCity: t.jurCity, seats: t.seats });
  });
  check("A5 乡镇起点不受影响：rank1 仍为副镇长、降回 rank0 留镇", A.townR1 && !A.townR1.op && A.townR1.tier === "town" && /副/.test(A.townR1.title) && A.townDem && A.townDem.tier === "town", { r1: A.townR1, dem: A.townDem });

  // B. 事件冷却与文案、托管代办风腐与最小代价兜底、底线卡仍停
  const B = await page.eval(`(function(){try{
    window.confirm=function(){return true;};
    startGame('city',616010,'jianglan',null,null,'c_fgw');
    for(var i=0;i<(G.queue||[]).length;i++){try{choose(0);}catch(e){}}
    G.queue=[];G.screen=null;G.pickState=null;
    function evById(id){return EVENTS.filter(function(e){return e.id===id;})[0];}
    var cr=evById('c_crisis_rumor'),fm=evById('feng_meeting'),fw=evById('feng_window'),fs=evById('feng_sign');
    G.pace='full';G.paceHold=false;G.stopLeft=4;G.autoAns=0;
    fengAdd('formal',40,'测试基线');
    var f0=fengVal('formal'),q0=G.queue.length,a0=G.autoAns;
    var fmEv=deep(fm);
    var gFm=paceGate(fmEv);
    var f1=fengVal('formal');
    // 连续 4 张作风日常卡入队（各自 max=2），全托管下都应被稳妥代办、0 张打断上桌
    var qBeforeFeng=G.queue.length, aBeforeFeng=G.autoAns, gFengRet=[];
    ['feng_meeting','feng_sign','feng_meeting','feng_sign'].forEach(function(fid,i){gFengRet.push(queueEvent(deep(evById(fid)))||'q');});
    var fengOnTable=G.queue.length-qBeforeFeng, fengAutoCnt=G.autoAns-aBeforeFeng;
    // c_crisis_rumor 预算耗尽时由兜底代办
    G.stopLeft=0;G.queue=[];
    var crEv=deep(cr),bPet=G.stats.petition||G.local.petition||0;
    var gCr=paceGate(crEv),qCr=G.queue.length;
    // 预算内普通卡仍按预算停
    G.stopLeft=PACE_BUDGET;G.queue=[];
    var mkOrd={id:'b2_ord_'+Math.random(),title:'普通事',choices:[{t:'办',fx:{trust:3}},{t:'险',cls:'danger',fx:{trust:8}}]};
    var gOrd=paceGate(mkOrd);
    // 全底线卡仍停
    G.stopLeft=0;G.queue=[];
    var onlyBad={id:'d2_onlybad2',title:'全是底线',choices:[{t:'A',runKey:'x',fx:{trust:5}},{t:'B',fact:{id:'fb',kind:'severe'},fx:{trust:8}}]};
    var gBad=paceGate(onlyBad),qBad=G.queue.length;
    G.pace='fine';
    return {crCd:cr.cd,crMax:cr.max,crText:cr.text,fmCd:fm.cd.months,fmMax:fm.max,fwCd:fw.cd.months,fwMax:fw.max,fsCd:fs.cd.months,
      gFm:gFm,fengDelta:f1-f0,qFmSame:(G.queue.length===qCr),autoDelta:G.autoAns-a0,fengOnTable:fengOnTable,fengAutoCnt:fengAutoCnt,
      gCr:gCr,qCr:qCr,gOrd:gOrd,gBad:gBad,qBad:qBad,pacingFlags:(typeof debugCheckFeng==='function')?debugCheckFeng().ok:null};
  }catch(e){return {err:String(e&&e.stack||e)};}})()`);
  check("B0 托管分支探针无异常", !B.err, B.err);
  check("B1 重复事件冷却拉长、上限压低且风腐自检通过",
    B.crCd && B.crCd.months >= 24 && B.crMax === 2 && B.fmCd >= 12 && B.fmMax === 2 && B.fwCd >= 14 && B.fsCd >= 14 && B.pacingFlags === true && !/镇上/.test(B.crText || ""), B);
  check("B2 托管下 feng_meeting 自动稳妥批办且回积下降、4 张作风卡 0 张打断上桌",
    B.gFm === "auto" && B.fengDelta < 0 && B.fengOnTable === 0 && B.fengAutoCnt === 4, { gFm: B.gFm, fengDelta: B.fengDelta, onTable: B.fengOnTable, autoCnt: B.fengAutoCnt });
  check("B3 c_crisis_rumor 预算外最小代价兜底代答，预算内普通卡仍停、全底线卡仍停",
    B.gCr === "auto" && B.qCr === 0 && B.gOrd === "ask" && B.gBad === "ask", { gCr: B.gCr, qCr: B.qCr, gOrd: B.gOrd, gBad: B.gBad });

  // C. debugCheckPacing 完整自检（12 年×4 档沙盘）
  const P = await page.eval(`(function(){try{var r=debugCheckPacing();return {ok:r.ok,flags:r.flags,detail:String(r.detail||'').slice(0,400)};}catch(e){return {err:String(e)};}})()`);
  // 基线 HEAD 实跑 debugCheckPacing 四档均红 petition 长期贴在危险区（4 条），本版收窄到 3 条且无新增非基线红项
  check("C1 debugCheckPacing 无新增红项（剩余仅基线已有 petition 危险区均值项）",
    Array.isArray(P.flags) && P.flags.length > 0 && P.flags.length <= 4 && P.flags.every(f => /petition 长期贴在危险区/.test(f)) && !/代答了不该代答|代答口径太冒险|找不到|走不通/.test(JSON.stringify(P)), P);

  // D. 864px（1080p 125% 缩放）近况走右侧抽屉而非掉到正文下方；宽屏仍内嵌
  await page.send("Emulation.setDeviceMetricsOverride", { width: 864, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.eval("(function(){startGame('city',616020,'jianglan',null,null,'c_zfb'); if(G.queue)G.queue.length=0; G.screen=null; G.queue=[]; G.ended=null; render(); return true;})()");
  await page.eval("toggleSide(false)");
  const D864 = await page.eval(`(function(){
    var s=document.getElementById('side'),lay=document.querySelector('.layout'),btn=document.querySelector('.side-toggle');
    var cs=getComputedStyle(s),cols=getComputedStyle(lay).gridTemplateColumns;
    var closedDisp=cs.display,closedPos=cs.position,btnDisp=btn?getComputedStyle(btn).display:'';
    toggleSide(true);
    var cs2=getComputedStyle(s),rc=s.getBoundingClientRect(),cb=s.querySelector('.side-close'),cbRc=cb?cb.getBoundingClientRect():{height:0,width:0};
    return {isDrawer:sideIsDrawer(),closedDisp:closedDisp,closedPos:closedPos,btnDisp:btnDisp,cols:cols,
      openDisp:cs2.display,rectRight:Math.round(rc.right),rectTop:Math.round(rc.top),vw:window.innerWidth,vh:window.innerHeight,
      closeH:Math.round(cbRc.height),closeW:Math.round(cbRc.width),lock:document.body.classList.contains('side-lock'),backdrop:!!document.querySelector('#side-backdrop.on')};
  })()`);
  check("D1 864px 近况默认隐藏、顶栏按钮可见、固定右侧抽屉、单列正文",
    D864.isDrawer && D864.closedDisp === "none" && D864.closedPos === "fixed" && D864.btnDisp !== "none" && D864.cols.trim().split(/\s+/).length === 1 && D864.openDisp === "flex" && Math.abs(D864.rectRight - D864.vw) <= 2, D864);
  check("D2 864px 抽屉打开有遮罩与锁滚动、收起按钮清晰可见", D864.lock && D864.backdrop && D864.closeH >= 28 && D864.closeW >= 80, D864);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const D1440 = await page.eval(`(function(){render();var s=document.getElementById('side');return {drawer:sideIsDrawer(),pos:s?getComputedStyle(s).position:'',disp:s?getComputedStyle(s).display:''};})()`);
  check("D3 1440px 宽屏近况恢复内嵌侧栏", !D1440.drawer && D1440.pos === "sticky" && D1440.disp !== "none", D1440);

  // E. 提示音四类触发 + 单卡只响一次
  const E = await page.eval(`(function(){try{
    var calls=[],orig=window.HX_AUDIO,enabled=window.HX_AUDIO_ENABLED;
    window.HX_AUDIO_ENABLED=true;
    window.HX_AUDIO={
      eventOpen:function(k){calls.push('open:'+k);},
      crisis:function(k){calls.push('crisis:'+k);},
      investigation:function(){calls.push('inv');},
      npc:function(k){calls.push('npc:'+k);}
    };
    try{
      var h1={event:{id:'c_crisis_test',title:'危机',may:'crisis',choices:[{t:'a',fx:{trust:1}}]}};
      eventHtml(h1);eventHtml(h1);
      eventHtml({event:{id:'discipline_talk_x',title:'谈话',choices:[{t:'a',fx:{trust:1}}]}});
      eventHtml({event:{id:'some_call',title:'电话',npc:{id:'n1'},choices:[{t:'a',fx:{trust:1}}]}});
      eventHtml({event:{id:'plain_policy',title:'日常',tier:['city'],choices:[{t:'a',fx:{trust:1}}]}});
    }finally{window.HX_AUDIO=orig;window.HX_AUDIO_ENABLED=enabled;}
    return {calls:calls};
  }catch(e){return {err:String(e)};}})()`);
  check("E1 危机/纪检侦查/人物来电/普通事件分别触发对应提示音且同一卡不重复响",
    E.calls && E.calls.join(",") === "crisis:mid,inv,npc:phone,open:normal", E);

  const log = rows.map(r => (r.pass ? "OK   " : "FAIL ") + r.name + (r.extra !== undefined ? " · " + JSON.stringify(r.extra) : "")).join("\n");
  writeFileSync(LOG, log + "\n");
  const fail = rows.filter(r => !r.pass);
  for (const f of fail) console.log("FAIL " + f.name + " · " + JSON.stringify(f.extra).slice(0, 600));
  console.log("SUMMARY probe-citytrack138 " + (rows.length - fail.length) + "/" + rows.length + (fail.length ? " FAIL" : " ALL OK"));
}
