// 事件可达性与引用完整性审计
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("document.readyState==='complete'", 30000);
  await page.eval("(function(){try{localStorage.clear();return 1}catch(e){return 0}})()");
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function'", 30000);
  const r = await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',515007,'P06');
    var out={n:EVENTS.length,unreach:[],focusUnreach:[],badRange:[],badFactRef:[],badExcl:[],badGate:[],badMonths:[],badAge:[],badYear:[],noTierNoCond:[],
      ranks:ROLES.length,tiers:{},neverMay:[]};
    ROLES.forEach(function(rl){out.tiers[rl.tier]=(out.tiers[rl.tier]||0)+1;});
    var factIds={};EVENTS.forEach(function(e){(e.choices||[]).forEach(function(c){if(c.fact&&c.fact.id)factIds[c.fact.id]=1;});});
    var evIds={};EVENTS.forEach(function(e){evIds[e.id]=1;});
    var ERA_IDS={};try{(typeof ERAS!=="undefined"?ERAS:[]).forEach(function(x){ERA_IDS[x.id]=1;});}catch(e){}
    EVENTS.forEach(function(e){
      var c=e.cond||{};
      var lo=(c.rankMin===undefined?0:c.rankMin), hi=(c.rankMax===undefined?ROLES.length-1:c.rankMax);
      if(lo>hi||lo>=ROLES.length||hi<0)out.badRange.push(e.id+" rank "+lo+".."+hi);
      var feas=[];
      for(var r=0;r<ROLES.length;r++){
        if(r<lo||r>hi)continue;
        if(e.tier&&e.tier.indexOf(postTier(r))<0)continue;
        feas.push(r);
      }
      if(!feas.length&&!e.chainOnly&&!e.factTrigger)out.unreach.push(e.id+" rank "+lo+".."+hi+" tier "+JSON.stringify(e.tier||null));
      if(c.focus&&feas.length){
        var hit=feas.some(function(r){var f=(typeof roleFocus==="function")?roleFocus(r):(ROLES[r].focus||[]);
          return f.some(function(x){return c.focus.indexOf(x)>=0;});});
        if(!hit)out.focusUnreach.push(e.id+" focus "+JSON.stringify(c.focus)+" ranks "+feas.join(","));
      }
      if(!e.tier&&!e.cond)out.noTierNoCond.push(e.id);
      if(!e.tier&&!e.cond&&!e.may&&!e.factTrigger)out.neverMay.push(e.id);
      (c.facts||[]).concat(c.anyFacts||[],c.noFacts||[]).forEach(function(f){if(!factIds[f])out.badFactRef.push(e.id+" -> "+f);});
      (e.excl||[]).forEach(function(x){if(!evIds[x]&&!factIds[x]&&String(x).indexOf("gate:")!==0&&String(x).indexOf("fact:")!==0)out.badExcl.push(e.id+" -> "+x);});
      (e.choices||[]).forEach(function(ch,ci){
        if(ch.gate){Object.keys(ch.gate).forEach(function(k){
          if(["fac","min","max","flag","nofact","track","dept","fact","notFlag","hook","line","rule"].indexOf(k)<0)out.badGate.push(e.id+"#"+ci+"."+k);
          if(k==="hook"&&!G.npc){out.badGate.push(e.id+"#"+ci+" hook 无 npc 兜底");}
        });}
      });
      if(c.months){c.months.forEach(function(m){if(!(m>=1&&m<=12))out.badMonths.push(e.id+"="+m);});}
      if(c.ageMin!==undefined&&c.ageMax!==undefined&&c.ageMin>c.ageMax)out.badAge.push(e.id+" "+c.ageMin+">"+c.ageMax);
      if(c.yearMin!==undefined&&c.yearMax!==undefined&&c.yearMin>c.yearMax)out.badYear.push(e.id);
      if(c.era){c.era.forEach(function(x){if(!ERA_IDS[x])out.badRange.push(e.id+" era="+x);});}
    });
    out.npcHooks=0;
    return out;
  })()`);
  const lines = [];
  const ok = (n, c, x) => lines.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " " + JSON.stringify(x) : ""));
  ok("R1 每条事件至少有一个可达职级（tier∩rank 区间非空）", r.unreach.length === 0, r.unreach.slice(0, 12));
  ok("R2 写了 focus 的事件至少有一个可达职级分管该口", r.focusUnreach.length === 0, r.focusUnreach.slice(0, 12));
  ok("R3 rank 区间/era 值合法", r.badRange.length === 0, r.badRange.slice(0, 8));
  ok("R4 条件里引用的伏笔 id 都有产出选项", r.badFactRef.length === 0, r.badFactRef.slice(0, 8));
  ok("R5 excl 引用都能对上事件或伏笔", r.badExcl.length === 0, r.badExcl.slice(0, 8));
  ok("R6 选项 gate 键与 hook 兜底合法", r.badGate.length === 0, r.badGate.slice(0, 8));
  ok("R7 months/age/year 区间合法", r.badMonths.length === 0 && r.badAge.length === 0 && r.badYear.length === 0, { m: r.badMonths.slice(0, 5), a: r.badAge.slice(0, 5), y: r.badYear.slice(0, 5) });
  ok("R8 不存在既无 tier 又无 cond 的事件", r.noTierNoCond.length === 0, r.noTierNoCond.slice(0, 8));
  console.log(lines.join("\n"));
  console.log("INFO tiers=" + JSON.stringify(r.tiers));
  const fails = lines.filter(s => s.startsWith("FAIL")).length;
  console.log("SUMMARY _audit_events2 " + (lines.length - fails) + "/" + lines.length + (fails ? "" : " ALL OK"));
}
