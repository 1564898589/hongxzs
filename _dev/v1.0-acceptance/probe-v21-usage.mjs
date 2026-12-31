// probe-v21-usage.mjs —— V21-2：功能使用率统计（G.devUse 内部记录）+ 情境引导入口验证
// 用法：HX_BASE=http://127.0.0.1:8791/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-usage.mjs
// 5 档打法各跑 8 年：晋升流 / 经济经营 / 人物关系 / 政治斗争 / 探索全功能。
// 每档只打开自己那一档会点的界面（并做一次屏内动作），年底汇总 G.devUse：
//   首次发现（disc）/ 首次使用（first）/ 次数 n / 生效 fx / 引导跳转 jumps / 来源 from。
// 输出：_dev/v1.0-acceptance/out/v21_usage.json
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
    window.__V21U={
      run:function(style,years,opt){
        return simSandbox(function(){
          var P=SIM_PERSONAS[opt.persona]||SIM_PERSONAS.balanced;
          _simPersona=P;
          var oToast=window.toast; window.toast=function(){};
          try{
            startGame(opt.origin||"county", opt.seed||777001, opt.home||"P06");
            simDrainUi();
            setPace("full");
            var startYear=G.year;
            var log=[];
            function useScreen(name,ctx,act){
              if(!G||G.ended)return;
              var keep={s:G.screen,f:G.flow,p:G.personView};
              try{
                if(G.screen){try{closeScreen();}catch(e){}}
                if(ctx){try{devGuideHit("scr:"+name,ctx);}catch(e){}}
                openScreen(name);
                if(name==="economy"&&act!==false){try{ecoSetTab("ent");}catch(e){}}
                if(name==="admin"&&act!==false){try{simAdminDrive();}catch(e){}}
                closeScreen();
              }catch(e){}
              G.screen=keep.s;G.flow=keep.f;G.personView=keep.p;
            }
            function useEntry(kind,ctx){
              if(!G||G.ended)return;
              var keep={s:G.screen,f:G.flow,p:G.personView};
              try{
                if(G.screen){try{closeScreen();}catch(e){}}
                if(kind==="budget"){
                  var hadB=!!G.budget;
                  if(ctx){try{devGuideHit("scr:budget",ctx);}catch(e){}}
                  try{openBudget();closeScreen();}catch(e){}
                  if(!hadB){try{delete G.budget;}catch(e){}}
                } else if(kind==="meetpick"){
                  if(ctx){try{devGuideHit("scr:meetpick",ctx);}catch(e){}}
                  try{openMeetingPicker();closeScreen();}catch(e){}
                } else if(kind==="person"){
                  var cands=[G.npc&&G.npc.boss,G.npc&&G.npc.disc,G.npc&&G.npc.rival].concat((G.npc&&G.npc.peers)||[]).filter(Boolean);
                  var c=cands[0]||(G.world&&G.world.npcs||[]).filter(function(x){return x&&x.alive;})[0];
                  if(c){ try{openPerson(c.wid||c.id);closePerson();}catch(e){} }
                }
              }catch(e){}
              G.screen=keep.s;G.flow=keep.f;G.personView=keep.p;
            }
            try{navbarHtml();}catch(e){}
            var styleDef={
              promotion:{persona:"balanced",screens:["dossier","admin","news","timeline"],entries:["budget","meetpick"],person:1,guide:""},
              economy:{persona:"steady",screens:["economy","bank","stock","estate","familyBiz","globe","items","command"],entries:["budget"],person:0,guide:"fin"},
              relations:{persona:"party",screens:["dossier","visit","family","leadership","factions","worldarc"],entries:[],person:2,guide:"rel"},
              politics:{persona:"balanced",screens:["factions","leadership","policy","intl","live","dossier","command"],entries:["meetpick"],person:1,guide:""},
              explorer:{persona:"balanced",screens:["dossier","admin","news","live","economy","command","map","rank","bank","stock","globe","estate","familyBiz","poker","items","leadership","factions","policy","family","intl","travel","visit","timeline","annals","worldarc","history","memoir","handbook","music"],entries:["budget","meetpick"],person:2,guide:"all"}
            };
            var sd=styleDef[style];
            var target=G.year+years, guard=0;
            while(G&&!G.ended&&G.year<target&&guard++<years+2){
              var y0=G.year;
              try{ simRunYears(1,{persona:sd.persona}); }catch(e){ log.push("simErr:"+String(e&&e.message||e)); break; }
              if(!G||G.ended)break;
              try{navbarHtml();}catch(e){}
              sd.screens.forEach(function(n){ useScreen(n, (sd.guide==="all"||sd.guide===(n==="bank"||n==="stock"||n==="estate"||n==="familyBiz"?"fin":(n==="visit"||n==="factions"?"rel":""))) ? (n==="bank"||n==="stock"||n==="estate"||n==="familyBiz"?"fin":"rel") : ""); });
              sd.entries.forEach(function(k){ useEntry(k, (sd.guide==="all"&&k==="budget")?"fin":""); });
              for(var i=0;i<sd.person;i++) useEntry("person");
              if(G.year===y0 && !G.ended){ // 年没动：兜底推一月
                try{ if(G.sched&&G.sched.cur<monthCellsN())advanceSlot(); else advanceMonth(); }catch(e){ break; }
              }
            }
            var D=G&&G.devUse?G.devUse:null;
            var items=D&&D.items?D.items:{};
            var keys=Object.keys(items);
            var summary={};
            keys.forEach(function(k){
              var it=items[k];
              summary[k]={label:it.label||"",disc:!!it.disc,first:it.first?it.first:null,n:it.n||0,fx:it.fx||0,from:it.from||"",jumps:it.jumps||0};
            });
            return {style:style,ended:G&&G.ended?String(G.ended):null,rankEnd:G?G.rank:null,startYear:startYear,endYear:G?G.year:null,
                    yearsRun:G?(G.year-startYear):0, nKeys:keys.length, items:summary,
                    jumps:(D&&D.jumps?D.jumps.length:0), log:log.slice(0,5)};
          }catch(e){ return {style:style,err:String(e&&e.stack||e)}; }
          finally{ window.toast=oToast; }
        });
      }
    };
    return true;
  })()`);
  const plan = [
    { style: "promotion", years: 8, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { style: "economy", years: 8, opt: { persona: "steady", origin: "farmer", seed: 4242, home: "P11" } },
    { style: "relations", years: 8, opt: { persona: "party", origin: "student", seed: 8888, home: "P11" } },
    { style: "politics", years: 8, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } },
    { style: "explorer", years: 8, opt: { persona: "balanced", origin: "county", seed: 777001, home: "P06" } }
  ];
  const out = [];
  for (const p of plan) {
    const r = await page.eval(`window.__V21U.run(${JSON.stringify(p.style)}, ${p.years}, ${JSON.stringify(p.opt)})`);
    if (r.err) { console.log("FAIL " + p.style + " " + r.err); out.push(r); continue; }
    let used = 0, discN = 0, fxN = 0, guideN = 0, onceN = 0, contN = 0;
    Object.keys(r.items).forEach((k) => {
      const it = r.items[k];
      if (it.n > 0) used++;
      if (it.disc) discN++;
      if (it.fx > 0) fxN++;
      if (it.jumps > 0) guideN++;
      if (it.n === 1) onceN++;
      if (it.n >= 8) contN++;
    });
    const s = {
      style: p.style, ended: r.ended, rankEnd: r.rankEnd, yearsRun: r.yearsRun,
      discovered: discN, used, effect: fxN, guideHits: guideN, once: onceN, steady: contN,
      jumps: r.jumps, items: r.items, log: r.log
    };
    out.push(s);
    console.log(`  [usage] ${p.style}: years=${s.yearsRun} rankEnd=${s.rankEnd} discovered=${s.discovered} used=${s.used} effect=${s.effect} once=${s.once} steady=${s.steady} guideHits=${s.guideHits} jumps=${s.jumps}`);
  }
  fs.writeFileSync(OUT + "/v21_usage.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, out }, null, 1));
  console.log("SUMMARY " + out.filter((x) => !x.err).length + "/" + plan.length);
}
