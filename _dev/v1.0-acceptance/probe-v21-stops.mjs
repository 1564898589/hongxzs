// probe-v21-stops.mjs —— V21-1b：按「玩家真实被拦下次数」重测 3 种子 60 年（智能托管 full 档）
// 用法：HX_BASE=http://127.0.0.1:8791/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-stops.mjs
// 模型：玩家在 full 档反复点「推进到下一决策」(decNextDecision)，每次 decDecStopReason() 非空记为一次被拦下，
//       随后按玩家/托管该做的事把这一停办完，再继续。估算现实时长按 @6s / @8s / @10s 每次被拦下。
// 输出：_dev/v1.0-acceptance/out/v21_stops.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__V21S={
      run:function(years,opt){
        return simSandbox(function(){
          var P=SIM_PERSONAS[opt.persona]||SIM_PERSONAS.balanced;
          _simPersona=P;
          var oToast=window.toast; window.toast=function(){};
          var oPM=window.paceAutoMeeting;
          var autoMeet=0, meetHandled=0;
          try{
            startGame(opt.origin||"county", opt.seed||777001, opt.home||"P06");
            simDrainUi();
            setPace("full");
            var C={event_must:0,event_auto:0,event_nopick:0,card_digest:0,card_year:0,card_misc:0,
                   budget:0,keymeet:0,election:0,gate:0,flow:0,picktrack:0,monthend:0,screen:0,other:0};
            var total=0, forced=0, guard=0, calls=0, months=0;
            var target=G.year+years;
            var startAbs=(typeof absYear==="function")?absYear():0, startYear=G.year;
            var startAge=G.age;
            var lastSig="", stuck=0, lastY=G.year;
            window.paceAutoMeeting=function(){ var r=oPM.apply(this,arguments); if(r)autoMeet++; return r; };
            function classify(){
              if(G.screen){
                if(G.screen==="meeting"||G.screen==="meetpick")return "keymeet";
                if(G.screen==="election")return "election";
                if(G.screen==="budget")return "budget";
                return "screen";
              }
              if(G.queue&&G.queue.length){
                var h=G.queue[0];
                if(h.event)return paceMustAsk(h.event)?"event_must":"event_auto";
                if(h.endMonthConfirm)return "card_digest";
                if(h.yearReport)return "card_year";
                if(h.flow)return "flow";
                if(h.pickTrack)return "picktrack";
                return "card_misc";
              }
              if(G.pendingBudget)return "budget";
              if(typeof meetingDue==="function"&&meetingDue())return "keymeet";
              if(decProjPendingGates().length)return "gate";
              if(G.flow||G.meetState||G.pickState)return "flow";
              if(!G.sched||G.sched.cur>=monthCellsN())return "monthend";
              return "other";
            }
            function driveMeet(){
              var g0=0;
              while(G&&G.screen==="meeting"&&G.meetState&&g0++<120){ try{simMeetDrive();}catch(e){break;} }
              if(G&&G.screen==="meeting"){ G.meetState=null; G.screen=null; }
              if(G&&G.screen==="election")driveElect();
            }
            function driveElect(){
              var g0=0;
              while(G&&G.screen==="election"&&G.elect&&G.elect.st&&g0++<240){ try{simElectDrive();}catch(e){break;} }
              if(G&&G.screen==="election")G.screen=null;
            }
            function openAndDrive(){
              var c0=G.sched?G.sched.cur:-1;
              try{ openMeeting(meetingAvailable()[0]); }catch(e){}
              if(G&&G.screen==="meetpick"){ try{closeScreen();}catch(e){} try{openMeeting(meetingAvailable()[0]);}catch(e){} }
              if(G&&G.screen==="meeting")driveMeet();
              else if(G&&G.screen==="election")driveElect();
              else if(G&&G.screen){G.screen=null;}
              if(G&&G.sched&&G.sched.cur===c0&&!G.screen&&!(G.queue&&G.queue.length)){try{advanceSlot();}catch(e){}}
            }
            function resolve(cat){
              if(cat==="event_auto"){
                var h=G.queue&&G.queue[0];
                if(h&&h.event&&paceAnswerHead()){ return; }
                if(h&&h.event){ simChoose(h.event); return; }
                C.event_auto--; total--; C.event_nopick++; total++; simChoose(h.event); return;
              }
              if(cat==="event_must"||cat==="event_nopick"){
                var h2=G.queue&&G.queue[0];
                if(h2&&h2.event){ simChoose(h2.event); }
                else if(G.queue&&G.queue.length){ simCloseHead(); }
                return;
              }
              if(cat==="card_digest"||cat==="card_year"||cat==="card_misc"){
                if(!paceAutoHead()){ if(G.queue&&G.queue.length)simCloseHead(); }
                return;
              }
              if(cat==="budget"){
                if(G.screen==="budget"){ try{closeBudget();}catch(e){} }
                if(!G.budget)G.budget=initBudget();
                simBudgetFill();
                try{confirmBudget();}catch(e){}
                if(G.pendingBudget){ try{openBudget();}catch(e){} try{closeBudget();}catch(e){} }
                return;
              }
              if(cat==="keymeet"){
                if(G.screen==="meeting"){ driveMeet(); }
                else if(G.screen==="meetpick"){ openAndDrive(); }
                else if(G.screen==="election"){ driveElect(); }
                else { openAndDrive(); }
                return;
              }
              if(cat==="election"){ driveElect(); return; }
              if(cat==="gate"){
                var gs=decProjPendingGates();
                if(gs.length){
                  var it=gs[0], g=it.g, best=0, bv=-1e9;
                  (g.choices||[]).forEach(function(c,i){
                    var v=simFxScore(c.fx||{},P);
                    if(c.cls==="danger"||c.danger)v-=40;
                    if(v>bv){bv=v;best=i;}
                  });
                  try{projGateChoose(it.p.id,best);}catch(e){ it.p.gatePending=null; }
                }
                return;
              }
              if(cat==="flow"){
                var hf=G.queue&&G.queue[0];
                if(hf&&hf.pickTrack){
                  var ps=G.pickState, k=ps?autoPickTrack(ps.target):null;
                  if(k)applyTrackPick(k); else {G.queue.shift();G.pickState=null;}
                  return;
                }
                if(hf&&hf.flow){ simCloseHead(); return; }
                if(G.screen==="meeting"){ driveMeet(); return; }
                if(G.screen==="election"){ driveElect(); return; }
                if(G.screen){ G.screen=null; G.flow=null; return; }
                if(G.meetState){ try{simMeetDrive();}catch(e){} return; }
                if(G.flow){ G.flow=null; return; }
                if(G.pickState){ try{G.pickState=null;}catch(e){} return; }
                if(G.queue&&G.queue.length){ simCloseHead(); return; }
                return;
              }
              if(cat==="picktrack"){
                var h3=G.queue&&G.queue[0];
                if(h3&&h3.pickTrack){
                  var ps2=G.pickState, k2=ps2?autoPickTrack(ps2.target):null;
                  if(k2)applyTrackPick(k2); else {G.queue.shift();G.pickState=null;}
                } else { if(G.queue&&G.queue.length)simCloseHead(); }
                return;
              }
              if(cat==="monthend"){
                if(G.sched&&G.sched.cur>=monthCellsN()){ advanceMonth(); }
                else { if(G.queue&&G.queue.length)simCloseHead(); }
                return;
              }
              if(cat==="screen"){ G.screen=null; G.flow=null; return; }
              // other：兜底
              if(G.queue&&G.queue.length)simCloseHead();
              else if(G.screen){G.screen=null;G.flow=null;}
              else if(G.sched&&G.sched.cur>=monthCellsN())advanceMonth();
            }
            while(G&&!G.ended&&G.year<target&&guard++<years*900+4000){
              var stop=decDecStopReason();
              if(!stop){
                calls++;
                /* full 档定时器 paceStep 里还有一件托管自动做的事：批办件（paceAdminDrive）。
                   不把它算进来，玩家会被逾期批办件一路扣信任，结局与真实托管局不一致。 */
                var adm=null;
                try{ if(paceKey()==="full"&&typeof paceAdminDrive==="function")adm=paceAdminDrive(); }catch(eA){adm=null;}
                if(adm){
                  var bc=G.sched?G.sched.cur:-1;
                  if(G&&!G.ended&&G.sched&&G.sched.cur===bc&&!(G.queue&&G.queue.length)&&!G.screen&&!G.flow&&!G.pendingBudget){ try{advanceSlot();}catch(eS){} }
                } else {
                  decNextDecision();
                }
                var sig=[G.year,G.month,G.sched?G.sched.cur:-1,(G.queue||[]).length,G.screen||"",G.pendingBudget?1:0,Math.round(G.energy||0),G.rank].join("|");
                if(sig===lastSig){
                  if(++stuck>=5){
                    forced++;
                    if(G.queue&&G.queue.length)G.queue.shift();
                    else if(G.screen){G.screen=null;G.flow=null;G.meetState=null;}
                    else { try{advanceSlot();}catch(e){ try{advanceMonth();}catch(e2){} } }
                    stuck=0;
                  }
                } else { stuck=0; lastSig=sig; }
                continue;
              }
              var cat=classify();
              C[cat]=(C[cat]||0)+1; total++;
              resolve(cat);
            }
            var ms=Date.now();
            return {
              opt:opt, ended:G&&G.ended?String(G.ended):null, rankEnd:G?G.rank:null,
              startAbs:startAbs, endAbs:(typeof absYear==="function")?absYear():null,
              guard:guard, calls:calls, forced:forced, total:total, C:C, autoMeet:autoMeet,
              startYear:startYear, endYear:G?G.year:null, startAge:startAge, endAge:G?G.age:null,
              months:G?((G.year-startYear)*12+(G.month-1)):0, energy:Math.round(G&&G.energy||0)
            };
          }catch(e){ return {err:String(e&&e.stack||e)}; }
          finally{
            window.toast=oToast; window.paceAutoMeeting=oPM;
          }
        });
      }
    };
    return true;
  })()`);
  const plan = [
    { years: 60, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { years: 60, opt: { persona: "steady", origin: "farmer", seed: 4242, home: "P11" } },
    { years: 60, opt: { persona: "party", origin: "student", seed: 8888, home: "P11" } }
  ];
  const out = [];
  for (const p of plan) {
    const r = await page.eval(`window.__V21S.run(${p.years}, ${JSON.stringify(p.opt)})`);
    if (r.err) { console.log("FAIL " + p.opt.seed + " " + r.err); out.push(r); continue; }
    const s = {
      opt: p.opt, ended: r.ended, rankEnd: r.rankEnd, startAbs: r.startAbs, endAbs: r.endAbs,
      startYear: r.startYear, endYear: r.endYear, startAge: r.startAge, endAge: r.endAge, months: r.months,
      total: r.total, C: r.C, autoMeet: r.autoMeet, forced: r.forced, calls: r.calls,
      estHours6: +(r.total * 6 / 3600).toFixed(2),
      estHours8: +(r.total * 8 / 3600).toFixed(2),
      estHours10: +(r.total * 10 / 3600).toFixed(2)
    };
    out.push(s);
    console.log(`  [stops] ${p.opt.persona}/${p.opt.origin}/${p.opt.seed}: rankEnd=${s.rankEnd} ended=${s.ended || "-"} months=${s.months} total=${s.total} est@6s=${s.estHours6}h @8s=${s.estHours8}h @10s=${s.estHours10}h autoMeet=${s.autoMeet} forced=${s.forced} C=${JSON.stringify(s.C)}`);
  }
  fs.writeFileSync(OUT + "/v21_stops.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, out }, null, 1));
  console.log("SUMMARY " + out.filter((x) => !x.err).length + "/" + plan.length);
}
