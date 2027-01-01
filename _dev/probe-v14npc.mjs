// P1d NPC 自主施谋：按性格挑手段、对宿敌/同派竞争位子者/玩家靠山盟友下手，
// 月度推进并结算留痕；被玩家敲打后胆小收手、中等换目标、胆大记仇反扑。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-v14npc.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length");
  await sleep(300);

  /* 1) 性格选型：阴狠寡廉者更多选构陷，温厚清白者几乎不选 */
  const pick = await page.eval(`(function(){
    try{
      function cohort(villain){
        var cnt={sow:0,margin:0,frame:0,dig:0};
        for(var i=0;i<60;i++){
          var n={id:'zz'+villain+i,persona:villain?{amb:.7,guile:.7,warm:.3,risk:.6}:{amb:.3,guile:.3,warm:.9,risk:.2},
            probity:villain?0.2:0.8,villain:villain};
          cnt[hxPlotPickKey(n)]++;
        }
        return cnt;
      }
      var v=cohort(true), h=cohort(false);
      return {v:v,h:h};
    }catch(e){return {err:e.message};}
  })()`);
  chk("PICK 性格选型：阴狠寡廉那组「构陷」显著多过温厚清白组，且各有多种手段",
    !!pick && !pick.err && pick.v.frame >= pick.h.frame + 5 &&
    pick.v.frame >= 10 && pick.h.sow >= 5 && pick.v.margin >= 3, pick);

  /* 2) 挑目标：宿敌权重 2；玩家靠山/盟友在摸底与离间下权重 2.6；绝不挑自己与玩家 */
  const tgt = await page.eval(`(function(){
    try{
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      var a=null,b=null,c=null;
      for(var i=0;i<ns.length&&!b;i++){
        for(var j=i+1;j<ns.length;j++){
          var x=ns[i],y=ns[j];
          if(bondBetween(x.id,y.id))continue;
          if(!x.faction||!y.faction)continue;
          a=x;b=y;break;
        }
      }
      for(var k=0;k<ns.length;k++){var z=ns[k];
        if(z.id===a.id||z.id===b.id)continue;
        if(bondBetween(PC_ID,z.id))continue;
        c=z;break;}
      if(!a||!b||!c)return {err:'no clean pair'};
      G.world.bonds.push({a:a.id,b:b.id,type:'rival',w:.5,ev:0});
      G.world.bonds.push({a:PC_ID,b:c.id,type:'ally',w:.6,ev:0});
      var ts=hxPlotTargets(a,'sow'), td=hxPlotTargets(a,'dig');
      function wOf(list,id){var e=list.filter(function(o){return o.n.id===id;})[0];return e?e.w:null;}
      var selfHit=ts.some(function(o){return o.n.id===a.id;}), pcHit=ts.some(function(o){return o.n.id===PC_ID;});
      var dup=0,seen={};ts.forEach(function(o){if(seen[o.n.id])dup++;seen[o.n.id]=1;});
      return {rivalW:wOf(ts,b.id),allySowW:wOf(ts,c.id),allyDigW:wOf(td,c.id),selfHit:selfHit,pcHit:pcHit,dup:dup};
    }catch(e){return {err:e.message};}
  })()`);
  chk("TARGET 挑目标：宿敌权重 2、玩家盟友在离间/摸底下 2.6，去重且不挑自己与玩家",
    !!tgt && !tgt.err && tgt.rivalW === 2 && tgt.allySowW === 2.6 && tgt.allyDigW === 2.6 &&
    !tgt.selfHit && !tgt.pcHit && tgt.dup === 0, tgt);

  /* 3) 推进与结算：排挤按月推进，满 100 落地——目标风声 +4（临时账，逐月回落）、风闻点名差事被分走；得手后换人继续 */
  const flow = await page.eval(`(function(){
    try{
      if(!G.npcPlots)G.npcPlots=[];
      G.npcPlots.length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      var by=ns[0], tg=ns[1]||ns[0];
      by.persona={amb:.7,guile:.8,warm:.3,risk:.6};by.villain=false;
      var r0=tg.plotRisk||0, base0=tg.risk||0;
      var s=hxPlotStart(by,'margin',{n:tg});
      s.progress=100;
      var texts=[],delMax=0;
      var out0=[];hxPlotsTick(out0,new RNG(9000));
      out0.forEach(function(o){texts.push(o.text);});
      var dRisk=(tg.plotRisk||0)-r0;
      for(var m=0;m<12;m++){
        var before=G.npcPlots.length;
        var out=[];hxPlotsTick(out,new RNG(9100+m));
        delMax=Math.max(delMax,G.npcPlots.length-before);
        out.forEach(function(o){texts.push(o.text);});
      }
      var joined=texts.join('|');
      return {retarget:s.retarget,status:s.status,prog:s.progress,dRisk:dRisk,baseSame:(tg.risk||0)===base0,
        hasRumor:joined.indexOf('手上的差事被分走了几块')>=0,delMax:delMax};
    }catch(e){return {err:e.message};}
  })()`);
  chk("FLOW 推进与结算：排挤满百落地（风声+4、底子风险不动、风闻点名差事被分走），得手后换目标续办；每月最多新起一桩",
    !!flow && !flow.err && flow.dRisk >= 4 && flow.baseSame && flow.hasRumor && flow.delMax <= 1 &&
    (flow.status === "active" || flow.status === "rest"), flow);

  /* 4) 被敲打·胆小收手：进度 90 → 压到 50 仍续；重置到 40 再压 → 收手；精力扣 8、畏惧 +10 */
  const cw = await page.eval(`(function(){
    try{
      G.npcPlots.length=0;(G.hxNpcSchemes||[]).length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      /* v1.0.0：反制入口在底层也验「看得见」——密谋的对象得是你的盟友，面板上才有这一桩 */
      var by=ns[0],tg=ns.filter(function(x){return x!==by&&!bondBetween(PC_ID,x.id);})[0]||ns[1];addBond(PC_ID,tg.id,'ally',.6,'探针用');
      by.persona={amb:.3,guile:.3,warm:.8,risk:.2};by.villain=false;
      var s=hxPlotStart(by,'dig',{n:tg});s.progress=90;
      G.energy=30;var f0=getRel(by.id).fear;
      hxNpcSchemeCounter(by.id);
      var kept=s.status,prog1=s.progress,energy1=G.energy,fear1=getRel(by.id).fear-f0;
      s.progress=40;s.status='active';s.countered=false;
      G.energy=30;
      hxNpcSchemeCounter(by.id);
      return {kept:kept,prog1:prog1,energy1:energy1,fear1:fear1,
        after:s.status,energy2:G.energy,rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("COUNTER·收手：压到 50 仍续办；压到 10 以下胆小者收手，精力每次扣 8、畏惧 +10",
    !!cw && !cw.err && cw.kept === "active" && cw.prog1 === 50 && cw.energy1 === 22 && cw.fear1 === 10 &&
    cw.after === "withdrawn" && cw.energy2 === 22 && cw.rm.indexOf("忽然安静了") >= 0, cw);

  /* 5) 被敲打·胆大记仇：反派被压到 30 以下 → 转手立一桩针对玩家的暗账（grudge），风闻见报 */
  const cr = await page.eval(`(function(){
    try{
      G.npcPlots.length=0;(G.hxNpcSchemes||[]).length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      /* v1.0.0：反制入口在底层也验「看得见」——密谋的对象得是你的盟友，面板上才有这一桩 */
      var by=ns[0],tg=ns.filter(function(x){return x!==by&&!bondBetween(PC_ID,x.id);})[0]||ns[1];addBond(PC_ID,tg.id,'ally',.6,'探针用');
      by.persona={amb:.8,guile:.8,warm:.2,risk:.8};by.villain=true;
      var s=hxPlotStart(by,'frame',{n:tg});s.progress=50;
      G.energy=30;
      hxNpcSchemeCounter(by.id);
      var rev=(G.hxNpcSchemes||[]).filter(function(x){return x.by===by.id&&x.status==='active';})[0];
      return {plot:s.status,rev:!!rev,grudge:rev?rev.grudge:null,rprog:rev?rev.progress:null,
        rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("COUNTER·记仇：胆大者被压到底不认输，转而立一桩针对玩家的暗账（progress 35、grudge），风闻放话「不打算算了」",
    !!cr && !cr.err && cr.plot === "retaliate" && cr.rev && cr.grudge === true && cr.rprog === 35 &&
    cr.rm.indexOf("不打算算了") >= 0, cr);

  /* 6) 被敲打·换目标：中等胆量者被压到底后换个人下手（id 变、进度归 15、retarget+1） */
  const ct = await page.eval(`(function(){
    try{
      G.npcPlots.length=0;(G.hxNpcSchemes||[]).length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      var by=ns[0],tg=ns[1]||ns[0],other=null;
      for(var i=0;i<ns.length;i++){var z=ns[i];
        if(z.id===by.id||z.id===tg.id)continue;
        if(bondBetween(by.id,z.id))continue;other=z;break;}
      if(!other)return {err:'no third'};
      G.world.bonds.push({a:by.id,b:other.id,type:'rival',w:.5,ev:0});
      by.persona={amb:.5,guile:.5,warm:.5,risk:.45};by.villain=false;
      var s=hxPlotStart(by,'sow',{n:tg});s.progress=50;
      var oldT=s.target;
      G.energy=30;
      hxNpcSchemeCounter(by.id);
      return {status:s.status,retarget:s.retarget,changed:s.target!==oldT,prog:s.progress,
        rm:(G.world.rumors[0]||{}).text||''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("COUNTER·换目标：中等胆量者被压到底后改换下手对象（retarget≥1、进度归 15、风闻「换了处走动」）",
    !!ct && !ct.err && ct.status === "active" && ct.retarget >= 1 && ct.changed && ct.prog === 15 &&
    ct.rm.indexOf("换了处走动") >= 0, ct);

  /* 7) 主动起意：没人指派，反派也会自己按月挑人下手（宿敌必在靶内），一次只起一桩并带淡风闻 */
  const auto = await page.eval(`(function(){
    try{
      G.npcPlots.length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      var by=null,foe=null;
      for(var i=0;i<ns.length&&!by;i++){var z=ns[i];
        if(bondBetween(z.id,ns[(i+1)%ns.length].id))continue;
        by=z;foe=ns[(i+1)%ns.length];}
      if(!by)return {err:'none'};
      G.world.bonds.push({a:by.id,b:foe.id,type:'rival',w:.5,ev:0});
      by.persona={amb:.8,guile:.7,warm:.2,risk:.7};by.villain=true;
      var texts=[],seen=null,delMax=0,hits=0;
      for(var m=0;m<40;m++){
        var before=G.npcPlots.length;
        var out=[];hxPlotsTick(out,new RNG(70000+m));
        delMax=Math.max(delMax,G.npcPlots.length-before);
        out.forEach(function(o){texts.push(o.text);});
        if(!seen){var s=(G.npcPlots||[]).filter(function(x){return x.by===by.id&&x.status==='active';})[0];
          if(s){seen={key:s.key,target:s.target};hits++;}}
      }
      var j=texts.join('|');
      return {seen:!!seen,hits:hits,delMax:delMax,
        rumor:j.indexOf('挡了谁的路')>=0,
        targetOk:seen?seen.target===foe.id||seen.target!==by.id:false};
    }catch(e){return {err:e.message};}
  })()`);
  chk("START 主动起意：无指派也会自己挑宿敌下手（40 个月内起意、风闻「挡了谁的路」），每月最多新起一桩",
    !!auto && !auto.err && !!auto.seen && auto.hits <= 1 && auto.delMax <= 1 && auto.rumor && auto.targetOk, auto);

  /* 8) 存读档：在办的谋划随存档保留 */
  const trip = await page.eval(`(function(){
    try{
      G.npcPlots.length=0;
      var ns=G.world.npcs.filter(function(x){return x.alive!==false&&x.status==='active'&&x.id!==PC_ID;});
      /* v1.0.0：反制入口在底层也验「看得见」——密谋的对象得是你的盟友，面板上才有这一桩 */
      var by=ns[0],tg=ns.filter(function(x){return x!==by&&!bondBetween(PC_ID,x.id);})[0]||ns[1];addBond(PC_ID,tg.id,'ally',.6,'探针用');
      hxPlotStart(by,'margin',{n:tg});
      save();flushSave();
      G=null;
      continueGame();
      var s=(G.npcPlots||[])[0];
      return {n:(G.npcPlots||[]).length,by:s?s.by:'',key:s?s.key:'',status:s?s.status:''};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 存读档：在办的 NPC 施谋原样保留（by/key/status 齐全）",
    !!trip && !trip.err && trip.n === 1 && trip.key === "margin" && trip.status === "active", trip);

  /* 9) 风闻实渲染：谋划风声出现在主屏风闻卡（桌面 + 390 截图） */
  const ui = await page.eval(`(function(){
    try{
      if(G.queue)G.queue.length=0;
      pushRumor("insider","风闻 有人在下面递了话，说某某近来好像挡了谁的路。",1,[]);
      /* 总览默认只露前 5 行，风闻在「其他线」抽屉里且默认收起：像真人一样先展开再数 */
      window._decOvRest=true;window._deskOpen=window._deskOpen||{};window._deskOpen.rumor=true;
      G.screen=null;if(typeof closeScreen==='function')closeScreen();render();
      var rows=document.querySelectorAll('.rumor-row');
      var hit=false;
      for(var i=0;i<rows.length;i++){if((rows[i].textContent||'').indexOf('挡了谁的路')>=0)hit=true;}
      var hs=document.querySelectorAll('.card-h h2');
      for(var j=0;j<hs.length;j++){if((hs[j].textContent||'').indexOf('风闻')>=0){hs[j].scrollIntoView({block:'start'});break;}}
      return {hit:hit,rows:rows.length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 风闻卡：谋划风声真实渲染在风闻行里",
    !!ui && !ui.err && ui.hit && ui.rows >= 1, ui);
  await sleep(400);
  await page.shot("_dev/shots/v14npc-rumor-desk.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(400);
  await page.eval(`(function(){
    var hs=document.querySelectorAll('.card-h h2');
    for(var j=0;j<hs.length;j++){if((hs[j].textContent||'').indexOf('风闻')>=0){hs[j].scrollIntoView({block:'start'});break;}}
    return true;})()`);
  await sleep(300);
  await page.shot("_dev/shots/v14npc-rumor-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});
  await sleep(200);

  chk("ERRORS 全程无脚本异常", page.errors.length === 0, { pageErrors: page.errors.slice(0, 3) });
  console.log("SUMMARY: " + (10 - bad) + "/10 passed");
}