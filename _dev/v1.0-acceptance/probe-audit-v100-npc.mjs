// v1.0.0 深层审计探针 B 组：NPC 自主行动、身份一致性、反制门禁、身边人补位。只打印 FAIL + SUMMARY，证据落盘。
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-audit-v100-npc.mjs   （HX_YEARS=4 可调）
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof simRunYears==='function'&&typeof hxPlotResolve==='function'", 20000);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  const YEARS = Number(process.env.HX_YEARS || 4);
  // ---- 直接验证（沙箱内改动，出来还原） ----
  const D = await page.eval(`(function(){
    var R={};
    function actives(){return G.world.npcs.filter(function(x){return x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&(!x.biz);});}
    // N1 离间：第三个人找得到、情分真的淡了
    R.sow=simSandbox(function(){var a=actives(),by=a[5],tg=a[9],th=a[13],out=[];
      addBond(tg.id,th.id,"ally",0.8,"审计用");var w0=bondBetween(tg.id,th.id).w;
      hxPlotResolve({id:"audsow",key:"sow",status:"active",retarget:0,by:by.id,target:tg.id},by,tg,out);
      var sm=(HX.story&&HX.story._state)?HX.story._state().mem:null;return {w0:w0,w1:bondBetween(tg.id,th.id).w,weakened:bondBetween(tg.id,th.id).w<w0,rumor:(out[0]||{}).text||'',mem:!!(sm&&sm[tg.id]&&sm[tg.id].some(function(m){return /旧话|情分/.test(m.t||'');}))};});
    // N4 构陷收尾：只改还在谈话里的人
    R.fab=simSandbox(function(){var t=actives()[21],o={};t.probity=0.8;
      t.status="retire";schemeAfterFire({kind:"fabricate_after",tid:t.id,tname:t.name});o.retireKept=t.status==="retire";
      t.status="removed";t.probity=0.2;schemeAfterFire({kind:"fabricate_after",tid:t.id,tname:t.name});o.removedKept=t.status==="removed";
      t.status="investigate";t.probity=0.9;schemeAfterFire({kind:"fabricate_after",tid:t.id,tname:t.name});o.clearedToActive=t.status==="active";return o;});
    // N5 反制入口：留置 / 终局 / 看不见 都按不动；看得见才生效
    R.counter=simSandbox(function(){var n=actives()[30],o={};
      var mk=function(){G.hxNpcSchemes=[{id:"audx",by:n.id,months:0,progress:80,status:"active"}];G.energy=50;};
      G.flags=G.flags||{};G.flags.crimeCase={stage:"open"};mk();hxNpcSchemeCounter(n.id);o.custodyBlocked=(G.energy===50);delete G.flags.crimeCase;
      G.ended="aud";mk();hxNpcSchemeCounter(n.id);o.endedBlocked=(G.energy===50);G.ended=null;
      mk();G.hxNpcSchemes[0].progress=10;hxNpcSchemeCounter(n.id);o.unseenBlocked=(G.energy===50);
      mk();hxNpcSchemeCounter(n.id);o.visibleWorks=(G.energy===42&&G.hxNpcSchemes[0].progress<80);return o;});
    // N6 领导去世/退休/被撤职：身边人当场补上，新人活着且在职
    R.refill=simSandbox(function(){var o={};
      var b=findNpc(G.npc.boss.wid),old=b.id;npcDie(b,null,[]);o.dieReplaced=(G.npc.boss.wid!==old);var nb=findNpc(G.npc.boss.wid);o.dieNewOk=!!(nb&&nb.alive!==false&&nb.status==="active"&&nb.id!==old);
      var d0=G.npc.disc.wid,dd=findNpc(d0);npcRetire(dd,null,[]);o.retireReplaced=(G.npc.disc.wid!==d0&&!!findNpc(G.npc.disc.wid)&&findNpc(G.npc.disc.wid).status==="active");
      var b2=findNpc(G.npc.boss.wid);b2.status="investigate";resolveInvestigation(b2,new RNG(7),[]);if(b2.status==="removed"){o.removedReplaced=(G.npc.boss.wid!==b2.id&&findNpc(G.npc.boss.wid).status==="active");}else o.removedReplaced="n/a(查空)";
      return o;});
    return R;
  })()`);
  // ---- 长跑后的不变量 ----
  const L = await page.eval(`(function(){
    var courtSrc0=G.world.bonds.filter(function(b){return b.src==="专程走动";}).length;
    var mem0=G.world.npcs.reduce(function(a,n){return a+(n.mem||[]).filter(function(m){return /走动/.test(m.text||'');}).length;},0);
    var r=simRunYears(${YEARS},{persona:'balanced'});
    var okP=function(w){if(!w||!w.wid)return true;var p=findNpc(w.wid);return !!(p&&p.alive!==false&&p.status==="active");};
    var circle=["boss","disc","rival"].map(function(k){return G.npc&&G.npc[k];}).concat((G.npc&&G.npc.peers)||[],(G.npc&&G.npc.staff)||[]).filter(Boolean);
    var badCircle=circle.filter(function(w){return !okP(w);}).map(function(w){return w.role+":"+(w.name||"");});
    var deadActive=G.world.npcs.filter(function(n){return n.alive===false&&n.status==="active";}).length;
    var leadBad=(G.leadership||[]).filter(function(L){return L.npc&&!(L.npc.alive!==false&&L.npc.status==="active");}).length;
    // 同一个位子（层级+职务）只能有一个在职的人
    /* 副职、科长、科员本就可多人同任，只查一把手位子（非副的书记/市长/县长/镇长/省长/部长/区长/总理/主席/议事长/议长） */
    var chiefRe=/^(?!.*副)(.*书记|.*市长|.*县长|.*镇长|.*省长|.*部长|.*区长|.*总理|.*主席|.*议事长|.*议长)$/;
    var seats={},allSeats={},dupSeats=0;G.world.npcs.forEach(function(n){if(n.alive===false||n.status!=="active"||n.biz)return;var k=n.tier+"|"+(n.title||"")+"|"+(n.jur||"");allSeats[k]=(allSeats[k]||0)+1;if(!chiefRe.test(n.title||""))return;seats[k]=(seats[k]||0)+1;});
    Object.keys(seats).forEach(function(k){if(seats[k]>1)dupSeats++;});
    var dupList=Object.keys(seats).filter(function(k){return seats[k]>1;}).slice(0,10).map(function(k){return k+'x'+seats[k];});
    var dupAll=Object.keys(allSeats).filter(function(k){return allSeats[k]>1;}).length;
    var plots={},plotSeq=G.npcPlotSeq||0;(G.npcPlots||[]).forEach(function(x){plots[x.status]=(plots[x.status]||0)+1;});
    var courtSrc=G.world.bonds.filter(function(b){return b.src==="专程走动";}).length-courtSrc0;
    var mem=G.world.npcs.reduce(function(a,n){return a+(n.mem||[]).filter(function(m){return /走动/.test(m.text||'');}).length;},0)-mem0;
    var npcN=G.world.npcs.length,deadN=G.world.npcs.filter(function(n){return n.alive===false;}).length,retN=G.world.npcs.filter(function(n){return n.status==="retire";}).length;
    return {ended:G.ended||null,end:[G.year,G.month],circleN:circle.length,badCircle:badCircle,deadActive:deadActive,leadBad:leadBad,dupSeats:dupSeats,dupList:dupList,dupAll:dupAll,plots:plots,plotSeq:plotSeq,courtBonds:courtSrc,courtMems:mem,npcN:npcN,deadN:deadN,retN:retN,
      plotsDone:(G.npcPlots||[]).filter(function(s){return s.status!=="active";}).length,bossNow:(G.npc&&G.npc.boss&&G.npc.boss.name)||''};
  })()`);
  const all = { direct: D, long: L };
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_audit_npc.json", JSON.stringify(all, null, 1));
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + "  :: " + JSON.stringify(extra).slice(0, 700)); } };
  ok("N1 离间计找得到第三个人、情分真的变淡（风闻点名两人）", D.sow.weakened && /生分/.test(D.sow.rumor), D.sow);
  ok("N4 构陷收尾不再复活退休/撤职的人，澄清仍回岗位", D.fab.retireKept && D.fab.removedKept && D.fab.clearedToActive, D.fab);
  ok("N5 反制入口：留置/终局/看不见按不动，看得见才生效", D.counter.custodyBlocked && D.counter.endedBlocked && D.counter.unseenBlocked && D.counter.visibleWorks, D.counter);
  ok("N6 领导去世、同僚退休、被撤职后身边人当场补上在职新人", D.refill.dieReplaced && D.refill.dieNewOk && D.refill.retireReplaced && D.refill.removedReplaced !== false, D.refill);
  ok("N7 长跑后身边人全部指向活着且在职的人", L.badCircle.length === 0, L);
  ok("N8 没有「已死亡仍在职」的人", L.deadActive === 0, L);
  ok("N9 中央领导班子名册都指向在职的人", L.leadBad === 0, L);
  ok("N10 没有两个在职的人同时坐同一个一把手位子", L.dupSeats === 0, {dupSeats:L.dupSeats,dupList:L.dupList});
  ok("N11 拉拢上级真的在结盟友边、留记忆", L.courtBonds + L.courtMems >= 3, { courtBonds: L.courtBonds, courtMems: L.courtMems });
  ok("N13 NPC 之间的密谋不再休眠（4 年里至少起过 6 桩，又不超过每月 1 桩）", L.plotSeq >= 6 && L.plotSeq <= 12 * YEARS, {plotSeq:L.plotSeq,plots:L.plots});
  console.log("INFO end=" + L.end + " ended=" + L.ended + " npc=" + L.npcN + " dead=" + L.deadN + " retire=" + L.retN + " circle=" + L.circleN + " courtBonds=" + L.courtBonds + " courtMems=" + L.courtMems + " dupAll=" + L.dupAll + " plots(seq=" + L.plotSeq + ")=" + JSON.stringify(L.plots) + " bossNow=" + L.bossNow);
  ok("N12 运行期无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
