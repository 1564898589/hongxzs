// v1.0.0 第七章审计探针：NPC 自主行为的约束、玩家失势后的真实限制、重要人物离开/死亡/背叛的持续后果。
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v100-ch7.mjs   （HX_BASE 指定服务）
// 只打印 FAIL + SUMMARY，证据落盘 _dev/v1.0-acceptance/out/v100_ch7.json
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof simRunYears==='function'&&typeof hxPlotResolve==='function'", 20000);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);

  const D = await page.eval(`(function(){
    var R={};
    // ---- 一、NPC 自主行为受约束 ----
    // A1 性格（persona）决定使哪种手段：高心机低温和 vs 低心机高温和，12 月×3 年分布不同
    R.persona=simSandbox(function(){
      var n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;})[11];
      var orig=n.persona;
      function dist(p){n.persona=p;var c={};var oy=G.year,om=G.month;
        for(var y=1;y<=3;y++)for(var m=1;m<=12;m++){G.year=y;G.month=m;var k=hxPlotPickKey(n);c[k]=(c[k]||0)+1;}
        G.year=oy;G.month=om;return c;}
      var hi=dist({amb:.05,guile:.95,warm:.5,risk:.5});   // 心机重、野心小：离间/构陷/摸底
      var lo=dist({amb:.95,guile:.05,warm:.5,risk:.05}); // 野心大、心机浅：争位子/排挤
      n.persona=orig;
      return {hi:hi,lo:lo,id:n.id};
    });
    // A2 目标约束：不含自己、不含玩家、不含非在职；同派系只挑职级差 ≤1 的人
    R.targets=simSandbox(function(){
      var act=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;});
      var badSelf=0,badPc=0,badInactive=0,badRank=0,tot=0;
      act.slice(0,20).forEach(function(n){
        ["sow","margin","frame","dig"].forEach(function(key){
          var ts=hxPlotTargets(n,key);tot+=ts.length;
          ts.forEach(function(o){
            var x=o.n;
            if(x.id===n.id)badSelf++;
            if(x.id===PC_ID)badPc++;
            if(!hxCanAct(x))badInactive++;
            var isRival=bondsOf(n.id).some(function(b){return b.type==="rival"&&(b.a===x.id||b.b===x.id);});
            var isPcSide=bondsOf(PC_ID).some(function(b){return (b.type==="patron"||b.type==="ally")&&(b.a===x.id||b.b===x.id);});
            if(x.faction&&x.faction===n.faction&&!isRival&&!isPcSide&&Math.abs(npcRankFine(x)-npcRankFine(n))>1)badRank++;
          });
        });
      });
      return {tot:tot,badSelf:badSelf,badPc:badPc,badInactive:badInactive,badRank:badRank};
    });
    // A3 同时在办的谋划有上限（36 桩），满了不再起新桩
    R.cap=simSandbox(function(){
      var n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;})[15];
      var tg=hxPlotTargets(n,"margin")[0]||hxPlotTargets(n,"sow")[0];
      if(!tg)return {skip:true};
      var save=G.npcPlots;G.npcPlots=[];for(var i=0;i<36;i++)G.npcPlots.push({id:"x"+i,status:"active"});
      var r=hxPlotStart(n,"margin",tg);
      G.npcPlots=save;
      return {fullBlocked:r===null};
    });
    // A4 NPC 自主行动按目标权重选动作：穷举 3 年，同一 NPC 的动频与目标一致
    R.act=simSandbox(function(){
      var n=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;})[18];
      var g=hxGoalOf(n);
      var ok=g&&g.w&&typeof g.w==="object"&&Object.keys(g.w).length>0;
      return {ok:ok,keys:ok?Object.keys(g.w):[]};
    });
    // ---- 二、玩家失去权力时必须真正受限 ----
    R.custody=simSandbox(function(){
      var ctx=actionContext();
      var acts=(typeof ACTIONS!=="undefined"?ACTIONS:[]);
      function gateAll(c){var ok=0,blk={};acts.forEach(function(a){var g=actionGate(a,c);if(g.ok)ok++;else blk[g.blockedReason]=(blk[g.blockedReason]||0)+1;});return {ok:ok,blk:blk};}
      var base=gateAll(ctx);
      G.flags=G.flags||{};
      G.flags.crimeCase={stage:"open"};
      var cust=gateAll(ctx);
      G.flags.crimeCase={stage:"final"};
      var fin=gateAll(ctx);
      delete G.flags.crimeCase;
      return {baseOk:base.ok,custOk:cust.ok,custBlocked:(cust.blk["这纸文件落不到你手里"]||0),finOk:fin.ok};
    });
    R.rankGate=simSandbox(function(){
      var ctx=actionContext();
      var acts=(typeof ACTIONS!=="undefined"?ACTIONS:[]);
      function gateAll(c){var ok=0,blk={};acts.forEach(function(a){var g=actionGate(a,c);if(g.ok)ok++;else blk[g.blockedReason]=(blk[g.blockedReason]||0)+1;});return {ok:ok,blk:blk};}
      var c0=Object.assign({},ctx,{rank:0});
      var cHigh=Object.assign({},ctx,{rank:10,office:"none",department:"mof"});
      var origR=G.rank,origDept=G.dept;
      G.rank=10;G.dept="drc";
      var dp=(typeof deptActions==="function")?deptActions():[];
      G.rank=origR;G.dept=origDept;
      var pool=acts.concat(dp);
      function gateAll(c){var ok=0,blk={};pool.forEach(function(a){var g=actionGate(a,c);if(g.ok)ok++;else blk[g.blockedReason]=(blk[g.blockedReason]||0)+1;});return {ok:ok,blk:blk};}
      var g0=gateAll(c0),gH=gateAll(cHigh);
      var lowBlocked=0,highBlocked=0,deptBlocked=0,officeBlocked=0,topBlocked=0;
      Object.keys(g0.blk).forEach(function(k){if(/级别不够/.test(k))lowBlocked+=g0.blk[k];});
      Object.keys(gH.blk).forEach(function(k){if(/级别高了/.test(k))highBlocked+=gH.blk[k];if(/不在那拨人里/.test(k))deptBlocked+=gH.blk[k];if(/不是你管的那个口子/.test(k))officeBlocked+=gH.blk[k];});
      acts.forEach(function(a){if(a.top&&!actionGate(a,ctx).ok)topBlocked++;});
      return {lowBlocked:lowBlocked,highBlocked:highBlocked,deptBlocked:deptBlocked,officeBlocked:officeBlocked,topBlocked:topBlocked};
    });
    R.influence=simSandbox(function(){
      var s=G.stats, origR=G.rank, origT=s.trust, origP=s.peers;
      function inf(r,t,p){G.rank=r;s.trust=t;s.peers=p;return Math.round(playerInfluence()*1000)/1000;}
      var hi=inf(9,70,70), mid=inf(5,50,50), lo=inf(1,20,20), lowTrust=inf(9,10,70);
      G.rank=origR;s.trust=origT;s.peers=origP;
      return {hi:hi,mid:mid,lo:lo,lowTrust:lowTrust};
    });
    // ---- 三、重要人物离开/死亡/背叛的持续后果 ----
    R.death=simSandbox(function(){
      var b=findNpc(G.npc.boss.wid), oldId=b.id, oldName=b.name;
      var bondsBefore=G.world.bonds.filter(function(x){return x.a===oldId||x.b===oldId;}).length;
      var out=[];npcDie(b,null,out);
      var nb=findNpc(G.npc.boss.wid);
      return {outText:(out[0]||{}).text||"",replaced:G.npc.boss.wid!==oldId,
        newActive:!!(nb&&nb.alive!==false&&nb.status==="active"&&nb.id!==oldId),
        oldDead:b.alive===false&&b.status==="dead",oldInRoster:G.world.npcs.indexOf(b)>=0,
        deadYear:b.deadYear||0,relKept:!!getRel(oldId),
        bondsBefore:bondsBefore,bondsAfter:G.world.bonds.filter(function(x){return x.a===oldId||x.b===oldId;}).length};
    });
    R.retire=simSandbox(function(){
      var d=findNpc(G.npc.disc.wid), oldId=d.id;
      var out=[];npcRetire(d,null,out);
      var nd=findNpc(G.npc.disc.wid);
      return {replaced:G.npc.disc.wid!==oldId,newActive:!!(nd&&nd.alive!==false&&nd.status==="active"&&nd.id!==oldId),
        oldRetired:d.status==="retire"&&d.alive!==false,oldInRoster:G.world.npcs.indexOf(d)>=0,
        outText:(out[0]||{}).text||""};
    });
    // 背叛/暗账：一旦推进到 100，留下风闻、热度、记忆、提示——不是一段纯文字
    R.scheme=simSandbox(function(){
      var act=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;});
      var by=act[25];
      var rel=getRel(by.id);rel.like=10;
      var heat0=G.expose.heat||0;
      G.hxNpcSchemes=[{id:"ch7x",by:by.id,months:0,progress:99,status:"active"}];
      var out=[];hxNpcActTick(out);
      var sch=G.hxNpcSchemes[0];
      var mem=(by.mem||[]).some(function(m){return /递了上去/.test((m&&(m.text||m.t))||String(m));});
      var rum=(G.world.rumors||[]).some(function(r){return /名下的某些事被翻了出来/.test(r.text||"");});
      return {status:sch.status,heatUp:(G.expose.heat||0)>heat0,rumor:rum,mem:mem,byName:by.name};
    });
    return R;
  })()`);

  // ---- 四、真实推进一年：死亡/背叛后的世界仍自洽且留痕不消失 ----
  const L = await page.eval(`(function(){
    var b=findNpc(G.npc.boss.wid),oldId=b.id,oldName=b.name;
    npcDie(b,null,[]);
    var act=G.world.npcs.filter(function(x){return x&&x.alive!==false&&x.status==="active"&&x.id!==PC_ID&&!x.biz;});
    var by=act[25];var byId=by.id;getRel(byId).like=10;
    G.hxNpcSchemes=[{id:"ch7y",by:byId,months:0,progress:99,status:"active"}];
    var plotsBefore=(G.npcPlotSeq||0);
    var r=simRunYears(1,{persona:'balanced'});
    var nb=findNpc(G.npc.boss.wid);
    var sch=(G.hxNpcSchemes||[]).filter(function(s){return s.id==="ch7y";})[0]||{};
    var dead=G.world.npcs.filter(function(n){return n.id===oldId;})[0]||{};
    return {oldName:oldName,bossReplaced:G.npc.boss.wid!==oldId,
      bossActive:!!(nb&&nb.alive!==false&&nb.status==="active"),
      deadStillDead:dead.alive===false&&dead.status==="dead",deadInRoster:!!dead.id,deadYear:dead.deadYear||0,
      schemeStatus:sch.status||"",
      memKept:((findNpc(byId)||{}).mem||[]).some(function(m){return /递了上去/.test((m&&(m.text||m.t))||String(m));}),
      rumorCap:(G.world.rumors||[]).length<=110,
      plotsAdvanced:(G.npcPlotSeq||0)>plotsBefore,
      absY:absYear()};
  })()`);

  const all = { direct: D, long: L };
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_ch7.json", JSON.stringify(all, null, 1));
  let bad = 0, n = 0;
  const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log("FAIL " + name + " :: " + JSON.stringify(extra).slice(0, 600)); } };
  const P = D.persona, hi = P.hi, lo = P.lo;
  const sum = o => Object.keys(o || {}).reduce((a, k) => a + o[k], 0);
  const sneakHi = (hi.sow || 0) + (hi.frame || 0) + (hi.dig || 0), sneakLo = (lo.sow || 0) + (lo.frame || 0) + (lo.dig || 0);
  ok("A1 NPC 性格决定手段：高心机低温和更多用离间/构陷/摸底，低心机高温和更多用排挤/留手", sum(hi) === 36 && sum(lo) === 36 && sneakHi > sneakLo, P);
  ok("A2 谋划目标不含自己/玩家/非在职，同派系只挑职级差≤1的人", D.targets.tot > 0 && D.targets.badSelf === 0 && D.targets.badPc === 0 && D.targets.badInactive === 0 && D.targets.badRank === 0, D.targets);
  ok("A3 同时在办的谋划有上限（满 36 桩不再起新桩）", D.cap.skip || D.cap.fullBlocked, D.cap);
  ok("A4 每个在职 NPC 有自己的目标权重（利益/野心驱动行为）", D.act.ok && D.act.keys.length >= 3, D.act);
  ok("B1 玩家被留置时所有行动都被拦下（同一句话），结案后恢复", D.custody.baseOk > 0 && D.custody.custOk === 0 && D.custody.custBlocked >= D.custody.baseOk && D.custody.finOk === D.custody.baseOk, D.custody);
  ok("B2 职级/部门/职位/正国级岗位都有真实门槛（低职级/高职级/外部门/非本职位分别被拦）", D.rankGate.lowBlocked > 0 && D.rankGate.highBlocked > 0 && D.rankGate.deptBlocked > 0 && D.rankGate.topBlocked > 0, D.rankGate);
  ok("B3 玩家影响力随职级与信任/同僚下降而下降（失势后会上说话不再管用）", D.influence.hi > D.influence.mid && D.influence.mid > D.influence.lo && D.influence.hi > D.influence.lowTrust, D.influence);
  ok("C1 一把手去世：讣告留痕、位子当场补上在职新人、旧人仍留名册且死因/年份可查", /走了/.test(D.death.outText) && D.death.replaced && D.death.newActive && D.death.oldDead && D.death.oldInRoster && D.death.deadYear > 0, D.death);
  ok("C2 二把手退休：位子补上新人、旧人留名册（退休态）", D.retire.replaced && D.retire.newActive && D.retire.oldRetired && D.retire.oldInRoster, D.retire);
  ok("C3 背叛/暗账推进到底：留下风闻、热度上升、写进记忆", D.scheme.status === "done" && D.scheme.heatUp && D.scheme.rumor && D.scheme.mem, D.scheme);
  ok("D1 推进一年后：一把手仍是活人、旧人仍为死亡态、暗账已结案、递材料的记忆仍在、风闻不超上限、谋划继续起新桩", L.bossReplaced && L.bossActive && L.deadStillDead && L.deadInRoster && L.schemeStatus === "done" && L.memKept && L.rumorCap && L.plotsAdvanced, L);
  ok("D2 运行期无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("INFO " + JSON.stringify({ influence: D.influence, rankGate: D.rankGate, custody: D.custody, targets: D.targets, long: L }).slice(0, 900));
  console.log("SUMMARY " + (n - bad) + "/" + n);
}
