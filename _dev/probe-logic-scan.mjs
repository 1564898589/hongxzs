// probe-logic-scan.mjs —— 长局逻辑不变量扫描：在模拟台逐年检查状态一致性
// 检查项：日期单调、属性范围、账户非负、名册重复/死人占位、中央班子与在岗一致、司法辖区首席与真实在岗一致
// 用法：node _dev/cdp.mjs _dev/probe-logic-scan.mjs
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) { pass++; console.log("PASS " + name); } else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(info).slice(0, 1200)); } };
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){
    window.__LS = { cat:{}, samples:{}, years:0, prevAbs:-1, prevMonth:0 };
    function bump(cat, info){ var c=window.__LS.cat; c[cat]=(c[cat]||0)+1; var s=window.__LS.samples[cat]||(window.__LS.samples[cat]=[]); if(s.length<4) s.push(info); }
    function num(v){ return typeof v==="number" && isFinite(v); }
    function chk(){
      var L=window.__LS;
      try{
        L.years++;
        var ay = (typeof absYear==="function") ? absYear() : G.year;
        if(!num(ay)) bump("dateBad",{y:G.year,ay:ay});
        if(L.prevAbs>=0 && ay < L.prevAbs) bump("dateBackwards",{prev:L.prevAbs,now:ay});
        if(L.prevAbs>=0 && ay - L.prevAbs > 1) bump("dateJump",{prev:L.prevAbs,now:ay});
        L.prevAbs = ay;
        if(!(G.month>=1 && G.month<=12)) bump("monthBad",{m:G.month});
        if(!num(G.age) || G.age<15 || G.age>115) bump("ageBad",{age:G.age});
        ["health","integrity","competence","achievement","trust","popularity","peers","family"].forEach(function(k){
          var v=G.stats&&G.stats[k]; if(!num(v)||v<-0.01||v>100.01) bump("statRange",{k:k,v:v});
        });
        if(G.local){ ["economy","finance","debt","livelihood","environment","safety","petition","sentiment"].forEach(function(k){
          var v=G.local[k]; if(v!==undefined && (!num(v)||v<-0.01||v>100.01)) bump("localRange",{k:k,v:v});
        }); }
        var W=G.wealth;
        if(W){
          if(!num(W.cash)||W.cash<-0.01) bump("cashNeg",{cash:W.cash});
          if(!num(W.demand)||W.demand<-0.01) bump("demandNeg",{demand:W.demand});
          (W.deposits||[]).forEach(function(d){ if(!num(d.principal)||d.principal<=0) bump("depositBad",{id:d.id,p:d.principal}); });
          (W.loans||[]).forEach(function(l){ if(!num(l.amt)&&!num(l.remain)) bump("loanNaN",{id:l.id}); });
          (W.ledger||[]).forEach(function(e){ if(!num(e.amt)||e.amt<=0||!num(e.y)||!num(e.m)) bump("ledgerBad",{y:e.y,m:e.m,amt:e.amt}); });
        }
        var npcs=(G.world&&G.world.npcs)||[];
        var byId={};
        npcs.forEach(function(n){
          if(!n||!n.id) { bump("npcNoId",{}); return; }
          if(byId[n.id]) bump("npcDupId",{id:n.id}); byId[n.id]=n;
          if(n.alive===false && n.status==="active") bump("deadActive",{id:n.id,name:n.name,status:n.status});
          if(num(n.age) && (n.age<0 || n.age>115)) bump("npcAgeBad",{id:n.id,age:n.age});
          if(!num(n.age) && num(n.birthY)){ var a2=ay-n.birthY; if(a2<0||a2>115) bump("npcBirthBad",{id:n.id,birthY:n.birthY,ay:ay}); }
        });
        var seats={};
        (G.leadership||[]).forEach(function(e){
          if(!e||!e.npc) return;
          var n=e.npc;
          if(!n.id) bump("leadNoId",{post:e.post});
          if(n.alive===false) bump("leadDead",{post:e.post,name:n.name,status:n.status});
          if(n.status!=="active") bump("leadInactive",{post:e.post,name:n.name,status:n.status});
          if(seats[n.id]) bump("leadDup",{id:n.id,post:e.post,prev:seats[n.id]}); seats[n.id]=e.post;
          if(n.title!==e.post) bump("leadTitleMismatch",{post:e.post,title:n.title,name:n.name});
          if(n.tier!=="state") bump("leadTierBad",{post:e.post,tier:n.tier,name:n.name});
        });
        var list=(G.juris&&G.juris.prov&&G.juris.prov.list)||[];
        var chiefSeen={};
        list.forEach(function(r){
          if(!r||r.isNation) return;
          if(!num(r.gdp)||r.gdp<=0) bump("provGdpBad",{name:r.name,gdp:r.gdp});
          if(!num(r.pop)||r.pop<=0) bump("provPopBad",{name:r.name,pop:r.pop});
          var led=r.ledger||{};
          if(led.revenue!==undefined && (!num(led.revenue)||led.revenue<0)) bump("provRevBad",{name:r.name,rev:led.revenue});
          if(led.debt!==undefined && (!num(led.debt)||led.debt<0)) bump("provDebtBad",{name:r.name,debt:led.debt});
          var cid=r.chiefId;
          if(cid && cid!=="pc"){
            var cn=byId[cid];
            if(!cn || cn.alive===false || cn.status!=="active") bump("chiefInactive",{prov:r.name,chiefId:cid,status:cn?cn.status:"missing",self:!!r.self,tier:r.tier,year:G.year});
            if(chiefSeen[cid]) bump("chiefDup",{chiefId:cid,a:chiefSeen[cid],b:r.name}); chiefSeen[cid]=r.name;
          }
        });
        var boss=G.npc&&G.npc.boss, staff=(G.npc&&G.npc.staff)||[];
        if(boss&&boss.wid){ var bn=byId[boss.wid]; if(!bn||bn.alive===false||bn.status!=="active") bump("bossInactive",{wid:boss.wid,status:bn?bn.status:"missing"}); }
        staff.forEach(function(w){ if(!w||!w.wid) return; var sn=byId[w.wid]; if(!sn||sn.alive===false||sn.status!=="active") bump("staffInactive",{wid:w.wid,status:sn?sn.status:"missing"}); });
        /* 身边人：同一个人不能同时占两个角色位（领导/竞争者/班子成员/下属） */
        var circle={};
        function wrapRole(list, label){ (list||[]).forEach(function(w){ if(!w||!w.wid) return; if(circle[w.wid]) bump("circleDup",{wid:w.wid,a:circle[w.wid],b:label}); circle[w.wid]=label; var n=byId[w.wid]; if(!n||n.alive===false||n.status!=="active") bump("circleInactive",{role:label,wid:w.wid,status:n?n.status:"missing"}); }); }
        wrapRole(G.npc&&G.npc.peers, "peers"); wrapRole(G.npc&&G.npc.staff, "staff");
        (function(){ var d=G.npc&&G.npc.disc; if(d&&d.wid){ if(circle[d.wid]) bump("circleDup",{wid:d.wid,a:circle[d.wid],b:"disc"}); circle[d.wid]="disc"; } })();
        (function(){ var rv=G.npc&&G.npc.rival; if(rv&&rv.wid){ if(circle[rv.wid]) bump("circleDup",{wid:rv.wid,a:circle[rv.wid],b:"rival"}); circle[rv.wid]="rival"; } })();
        /* 玩家本人席位：pc=true 的椅子至多一席，且职务应与当前职级对得上 */
        var pcSeats=(G.leadership||[]).filter(function(e){ return e&&e.pc; });
        if(pcSeats.length>1) bump("pcSeatsDup",{n:pcSeats.length,posts:pcSeats.map(function(e){return e.post;})});
      }catch(e){ bump("checkErr",{msg:String(e&&e.message||e)}); }
    }
    var orig = simSnapshot;
    simSnapshot = function(){ var r=orig(); chk(); return r; };
    window.__lsRun = function(years, opt){
      window.__LS.cat={}; window.__LS.samples={}; window.__LS.years=0; window.__LS.prevAbs=-1; window.__LS.obs=0;
      var rep = debugSimulateYears(years, opt);
      return { rep:{ ended:rep.ended, stopped:rep.stopped, rank:rep.rankEnd, at:rep.at }, years: window.__LS.years, cat: window.__LS.cat, samples: window.__LS.samples, obs: window.__LS.obs };
    };
    return true;
  })()`);
  const runs = [
    { persona: "balanced", origin: "county", seed: 515101, home: "P06", years: 50 },
    { persona: "climber", origin: "farmer", seed: 8888, home: "P11", years: 50 }
  ];
  let allBad = {};
  for (const r of runs) {
    const o = await page.eval(`window.__lsRun(${r.years}, ${JSON.stringify({ persona: r.persona, origin: r.origin, seed: r.seed, home: r.home })})`);
    const cats = Object.keys(o.cat || {});
    console.log(`RUN ${r.persona}/${r.origin}/${r.seed} years=${o.years} rep=${JSON.stringify(o.rep)} cats=${JSON.stringify(o.cat)} obs(bossNonActive)=${o.obs}`);
    cats.forEach(c => { allBad[c] = (allBad[c] || 0) + o.cat[c]; });
    ok(`LS-${r.persona} 长局 ${r.years} 年状态一致性（日期/数值/账户/名册/班子/首席）`, cats.length === 0, { cat: o.cat, samples: o.samples });
  }
  ok("LS-ALL 汇总无任何不变量违规", Object.keys(allBad).length === 0, allBad);
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
