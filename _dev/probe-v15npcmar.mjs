// V15 M3 NPC 自主婚育（分层模拟）验收：
// 近场真人成家 / 名册人家成家 / famTree 双向 / 添丁镜像两本账 /
// 丧偶与离异再走一步 / 远场统计底账 / 年度幂等 / JSON 往返 / 迁移 / 性能
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  /* ---------- A：连跑十五年，看世界自己走动 ---------- */
  const a = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var M=HX.npcMarriage, T=HX.famTree, out={};
      if(!M) return {err:"no HX.npcMarriage"};
      var st0=M.stat(G);
      /* ① 接口与底账 */
      var s0=M.singles(G);
      var near0=s0.filter(function(x){return M.isNear(G,x.npc);}).length;
      var male0=s0.filter(function(x){return x.npc.gender==="男";}).length;
      var female0=s0.filter(function(x){return x.npc.gender==="女";}).length;
      var rs=HX.romance.rosterList(G);
      out.api={v:M.v,statV:st0.v,fields:["wed","birth","divorce","widow","kids","far","last"].every(function(k){return k in st0;}),
        singles:s0.length,near:near0,male:male0,female:female0,roster:rs&&rs.length,
        rosterStored:!!(G.story.romRoster&&G.story.romRoster.v===1)};
      var npcs0=G.world.npcs.length;
      var years=[], evAll=[], seenPair={}, seenRos={}, pairs=[], rosPairs=[], births=[], exWedYear={};
      for(var y0=0;y0<15;y0++){
        G.month=1;
        var ev=[];
        M.yearTick(G,ev);
        var y=absYear();
        ev.forEach(function(e){evAll.push(e);});
        var w=ev.filter(function(e){return e.kind==="marry";}).length;
        var b=ev.filter(function(e){return e.kind==="birth";}).length;
        var wd=ev.filter(function(e){return e.kind==="widow";}).length;
        var dv=ev.filter(function(e){return e.kind==="divorce";}).length;
        years.push({y:y,wed:w,birth:b,widow:wd,div:dv});
        /* 抓当年新成的家 */
        G.world.npcs.forEach(function(n){
          if(!n||!n.mateId||n.wedY!==y)return;
          var partner=findNpc(n.mateId);
          if(partner){
            var key=[n.id,partner.id].sort().join("|");
            if(seenPair[key])return; seenPair[key]=1;
            pairs.push({a:n.id,b:partner.id,y:y,ga:n.gender,gb:partner.gender});
          }else{
            var key2=n.id+"|"+n.mateId;
            if(seenRos[key2])return; seenRos[key2]=1;
            rosPairs.push({head:n.id,y:y,r:n.mateId});
          }
        });
        /* 抓当年的新生儿（只认 M3 成的家添的，不把既有的名册子女算进来） */
        Object.keys(G.story.kin).forEach(function(pid){
          var k=G.story.kin[pid];
          if(!k||!k.spouse||!k.spouse.m3)return;
          (k.children||[]).forEach(function(c){
            if(c&&c.bornY===y&&c.nid&&!births.some(function(x){return x.nid===c.nid;}))
              births.push({nid:c.nid,bornY:c.bornY,pid:pid,name:c.name,gender:c.gender,fam:c.fam});
          });
        });
        if(y0<14){ G.year++; G.month=1; }
      }
      out.years=years;
      out.wed={total:st0.wed,npcPairs:pairs.length,rosPairs:rosPairs.length,
        sameSex:pairs.filter(function(p){return p.ga===p.gb;}).length,
        firstPair:pairs[0]||null,secondPair:pairs[1]||null,firstRos:rosPairs[0]||null,
        wedYears:years.filter(function(x){return x.wed>0;}).length};
      /* ② 真配偶双向对得上 */
      var p1=pairs[0];
      if(p1){
        var A=findNpc(p1.a), B=findNpc(p1.b);
        var ka=HX.dossier.kinOf(A,G), kb=HX.dossier.kinOf(B,G);
        var sa=T.spouseOf(A.id), sb=T.spouseOf(B.id);
        var fa=T.family(T.familyOf(A.id)), fb=T.family(T.familyOf(B.id));
        out.pairBidi={
          kaSp:ka.spouse&&ka.spouse.personId===B.id, kbSp:kb.spouse&&kb.spouse.personId===A.id,
          fwd:sa&&sa.id===B.id, back:sb&&sb.id===A.id,
          inlF:fa&&fa.inlaws.some(function(x){return x.fam==="F|"+B.id;}),
          inlB:fb&&fb.inlaws.some(function(x){return x.fam==="F|"+A.id;}),
          wedY:A.wedY===p1.y&&B.wedY===p1.y,
          mem:fa&&fa.members.some(function(m){return m.id===B.id;}),
          ev:A.lifeEv&&A.lifeEv.some(function(e){return e.k==="family"&&e.lab==="成家";})};
      }else out.pairBidi={missing:true};
      /* ③ 名册人家成家：账在两边，人不可再被相看 */
      var rp=rosPairs[0];
      if(rp){
        var H=findNpc(rp.head), Rr=null;
        (G.story.romRoster.list||[]).forEach(function(x){if(x.id===rp.r)Rr=x;});
        var kh=HX.dossier.kinOf(H,G);
        var kr=G.story.kin[rp.r];
        out.rosterCouple={
          headSp:kh.spouse&&kh.spouse.roster===1&&kh.spouse.personId===rp.r,
          rosRec:!!kr&&kr.spouse&&kr.spouse.personId===H.id,
          fwd:T.spouseOf(H.id)&&T.spouseOf(H.id).id===rp.r,
          back:T.spouseOf(rp.r)&&T.spouseOf(rp.r).id===H.id,
          kidsEq:T.childrenOf(rp.r).length===T.childrenOf(H.id).length,
          inRom:!HX.romance.eligible(Rr,G),
          marriedFlag:Rr&&Rr.marriedOnce===1&&Rr.marriedTo===H.id,
          ev:H.lifeEv&&H.lifeEv.some(function(e){return e.k==="family"&&e.lab==="成家";})
        };
      }else out.rosterCouple={missing:true};
      /* ④ 添丁：两边记同一个 nid，岁数按出生年长 */
      var b1=births[0];
      if(b1){
        var hk=G.story.kin[b1.pid];
        var spId=hk.spouse&&hk.spouse.personId;
        var spNpc=spId?findNpc(spId):null;
        var spRec=spNpc?G.story.kin[spId]:(G.story.kin[spId]||null);
        var inHead=(hk.children||[]).some(function(c){return c.nid===b1.nid;});
        var inSp=!!spRec&&(spRec.children||[]).some(function(c){return c.nid===b1.nid;});
        var ps=T.parentsOf(b1.nid);
        var grown=null;
        (hk.children||[]).forEach(function(c){ if(c.nid===b1.nid) grown=c; });
        out.birth={
          n:b1.nid,bornY:b1.bornY,hasFam:!!b1.fam,name:b1.name,
          inHead:inHead,inSp:inSp,parents:ps.map(function(x){return x.id;}),
          hasHead:ps.some(function(x){return x.id===b1.pid;}),
          hasSp:!!spId&&ps.some(function(x){return x.id===spId;}),
          ageNow:grown&&grown.age,ageOk:grown&&grown.age===absYear()-b1.bornY,
          lifeEv:hk&&findNpc(b1.pid).lifeEv&&findNpc(b1.pid).lifeEv.some(function(e){return e.k==="family"&&e.lab==="添丁";}),
          kidCap:true
        };
      }else out.birth={missing:true};
      /* ⑤ 丧偶（名册老伴或原配老伴老去）与离异、后续再走一步 */
      out.widow={
        statWid:M.stat(G).widow,
        evWid:evAll.filter(function(e){return e.kind==="widow";}).length,
        anyWidowed:G.world.npcs.filter(function(n){return n.widowedY>0;}).length,
        anyLifeEv:G.world.npcs.filter(function(n){return (n.lifeEv||[]).some(function(e){return e.k==="family"&&e.lab==="丧偶";});}).length
      };
      out.divorce={statDiv:M.stat(G).divorce, evDiv:evAll.filter(function(e){return e.kind==="divorce";}).length,
        anyExMate:G.world.npcs.filter(function(n){return !!n.exMate;}).length};
      /* ⑥ 家谱自检、不另建人物库 */
      out.famTree=T.selfTest(G);
      out.bounds={npcsSame:G.world.npcs.length===npcs0,kinKeys:Object.keys(G.story.kin).length,
        saveKB:(function(){try{return Math.round(compactSaveText(JSON.stringify(G)).length/1024);}catch(e){return Math.round(JSON.stringify(G).length/1024);}})(),
        rawKB:Math.round(JSON.stringify(G).length/1024)};
      /* ⑦ 远场统计层单调累加、不是空账 */
      var st=M.stat(G);
      out.far={wed:st.far.wed,birth:st.far.birth,dead:st.far.dead,
        carryOk:st.far.carry.wed>=0&&st.far.carry.wed<1&&st.far.carry.birth>=0&&st.far.carry.birth<1,
        pop:st.last.pop,byAge:st.last.byAge,y:st.y===absYear()};
      /* ⑧ 生命周期事件记在人物账上、风闻领了名分 */
      out.events={kinds:Array.from(new Set(evAll.map(function(e){return e.kind;}))).sort(),
        metaOk:["marry","birth","divorce","widow"].every(function(k){return !!rumorKindMeta(k).l&&rumorKindMeta(k).l!=="风闻";})};
      /* ⑨ 同一年再跑一遍：不重复记账 */
      var snap=JSON.stringify(st);
      M.yearTick(G,[]);
      out.idempotent=JSON.stringify(M.stat(G))===snap;
      /* ⑩ JSON 往返后账还对得上 */
      var P=JSON.parse(JSON.stringify(G));
      var selfP=T.selfTest(P);
      var p1ok=false;
      if(p1){
        var A2=findNpc(p1.a), B2=findNpc(p1.b);
        if(A2&&B2){
          var kA2=HX.dossier.kinOf(A2,P),kB2=HX.dossier.kinOf(B2,P);
          p1ok=!!(kA2&&kA2.spouse&&kA2.spouse.personId===B2.id&&kB2&&kB2.spouse&&kB2.spouse.personId===A2.id);
        }
      }
      out.roundtrip={selfP:selfP.ok,statP:JSON.stringify(P.world.famStat)===snap,pairOk:p1ok};
      /* ⑪ 性能：再跑八年 */
      var t0=Date.now();
      for(var q=0;q<8;q++){ M.yearTick(G,[]); G.year++; }
      out.perf={ms8:Date.now()-t0};
      return out;
    });
  })()`);

  ok("① 接口/统计底账/单身池分近远", a.api && a.api.v === 1 && a.api.statV === 1 && a.api.fields
    && a.api.singles > 0 && a.api.near > 0 && a.api.roster === 36 && a.api.rosterStored,
    a.api);
  ok("② 近场真人成家（异姓异性、不止一桩）", a.wed && a.wed.total >= 3 && a.wed.npcPairs >= 1
    && a.wed.sameSex === 0 && a.wed.wedYears >= 2, a.wed);
  ok("③ 名册人家成家（社会面配偶）", a.wed && a.wed.rosPairs >= 1, { ros: a.wed && a.wed.rosPairs });
  ok("④ 真配偶双向：kin 账 + famTree + 姻亲 + 事件", a.pairBidi && !a.pairBidi.missing
    && a.pairBidi.kaSp && a.pairBidi.kbSp && a.pairBidi.fwd && a.pairBidi.back
    && a.pairBidi.inlF && a.pairBidi.inlB && a.pairBidi.wedY && a.pairBidi.mem && a.pairBidi.ev, a.pairBidi);
  ok("⑤ 名册配偶双向且退出相看池", a.rosterCouple && !a.rosterCouple.missing
    && a.rosterCouple.headSp && a.rosterCouple.rosRec && a.rosterCouple.fwd && a.rosterCouple.back
    && a.rosterCouple.kidsEq && a.rosterCouple.inRom && a.rosterCouple.marriedFlag && a.rosterCouple.ev, a.rosterCouple);
  ok("⑥ 添丁镜像两本账、岁数按出生年长", a.birth && !a.birth.missing && a.birth.inHead && a.birth.inSp
    && a.birth.hasHead && a.birth.hasSp && a.birth.ageOk && a.birth.lifeEv && a.birth.hasFam, a.birth);
  ok("⑦ 丧偶/离异自然发生并落账", a.widow && a.widow.statWid >= 1 && a.widow.anyWidowed >= 1
    && a.widow.anyLifeEv >= 1 && a.divorce.anyExMate >= a.divorce.statDiv && a.divorce.statDiv >= 1, { w: a.widow, d: a.divorce });
  ok("⑧ famTree 自检通过、不另建人物库", a.famTree && a.famTree.ok && a.bounds.npcsSame
    && a.bounds.kinKeys <= 600 && a.bounds.saveKB < 3200, { ft: a.famTree, b: a.bounds });
  ok("⑨ 远场统计层成家/生育/死亡底账在累加", a.far && a.far.wed > 0 && a.far.birth > 0 && a.far.dead > 0
    && a.far.carryOk && a.far.pop > 0 && a.far.y, a.far);
  ok("⑩ 风闻领到名分、年度幂等、JSON 往返", a.events && a.events.metaOk
    && a.events.kinds.indexOf("marry") >= 0 && a.events.kinds.indexOf("birth") >= 0
    && a.idempotent && a.roundtrip && a.roundtrip.selfP && a.roundtrip.statP && a.roundtrip.pairOk,
    { e: a.events, round: a.roundtrip });
  ok("⑪ 八年推演不卡（<1500ms）", a.perf && a.perf.ms8 < 1500, a.perf);

  /* ---------- B：单条路径（丧偶·离异·再走一步·迁移·真走年度闸门） ---------- */
  const b = await page.eval(`(function(){
    return simSandbox(function(){
      startGame("county",515101,"P06");
      simDrainUi();
      var M=HX.npcMarriage, T=HX.famTree, out={};
      var ss=M.singles(G);
      var males=ss.filter(function(x){return x.npc.gender==="男";});
      var females=ss.filter(function(x){return x.npc.gender==="女";});
      out.avail={m:males.length,f:females.length};
      if(males.length<2||females.length<2){out.err="not enough singles";return out;}
      /* 1. 两对真人：一对走丧偶，一对走离异 */
      var A=males[0].npc, B=females[0].npc, C=males[1].npc, D=females[1].npc;
      var e1=[]; out.wed1=M.marry(A.id,B.id,G,e1);
      out.dupMarry=M.marry(A.id,B.id,G,e1);
      var kA=HX.dossier.kinOf(A,G), kB=HX.dossier.kinOf(B,G);
      out.married=!!(kA.spouse&&kB.spouse&&T.spouseOf(A.id).id===B.id&&T.spouseOf(B.id).id===A.id);
      /* 丧偶：A 走了 */
      A.alive=false; A.status="dead";
      out.widowRet=M.onDeath(A,e1);
      var kB2=HX.dossier.kinOf(B,G);
      out.widow={ret:out.widowRet,bSp:!kB2.spouse,bWid:B.widowedY===absYear(),bMate:!B.mateId,
        aSp:!kA.spouse,fwd:T.spouseOf(B.id)===null,life:B.lifeEv&&B.lifeEv.some(function(e){return e.k==="family"&&e.lab==="丧偶";}),
        ev:e1.some(function(e){return e.kind==="widow";}),single:M.single(G,B)};
      /* 2. 离异 */
      var e2=[]; out.wed2=M.marry(C.id,D.id,G,e2);
      out.divRet=M.divorce(C.id,D.id,G,e2);
      var kC=HX.dossier.kinOf(C,G), kD=HX.dossier.kinOf(D,G);
      out.div={ret:out.divRet,cSp:!kC.spouse,dSp:!kD.spouse,cEx:!!C.exMate&&C.exMate.id===D.id,
        dEx:!!D.exMate&&D.exMate.id===C.id,cSingle:M.single(G,C),dSingle:M.single(G,D),
        ev:e2.some(function(e){return e.kind==="divorce";}),
        life:C.lifeEv&&C.lifeEv.some(function(e){return e.k==="family"&&e.lab==="离异";}),
        fwd:T.spouseOf(C.id)===null};
      /* 3. 离异后再走一步（再嫁/再娶） */
      var C2=M.singles(G).filter(function(x){return x.npc.id===C.id;})[0];
      out.reSingle=!!C2;
      var rf=HX.romance.rosterList(G).filter(function(r){return r.gender==="女"&&!r.marriedOnce&&!r.marriedTo;})[0];
      var e3=[]; out.reMarry=M.marry(C.id,rf.id,G,e3);
      out.remarried=!!(out.reMarry&&M.stat(G).wed>=3&&T.spouseOf(C.id)&&T.spouseOf(C.id).id===rf.id
        &&T.spouseOf(rf.id)&&T.spouseOf(rf.id).id===C.id&&HX.romance.eligible(rf,G)===false);
      /* 4. 添丁两条：同一对连添，nid 递增、两边镜像、可查父母 */
      var e4=[], y=absYear();
      var kid1=M.bear(C.id,G,e4), kid2=M.bear(C.id,G,e4);
      var kC3=HX.dossier.kinOf(C,G), kR=G.story.kin[rf.id];
      out.bear={k1:kid1&&kid1.nid,k2:kid2&&kid2.nid,diff:!!(kid1&&kid2&&kid1.nid!==kid2.nid),
        born:kid1&&kid1.bornY===y, mirror:!!(kR&&(kR.children||[]).some(function(c){return c.nid===kid1.nid;})),
        eq:T.childrenOf(rf.id).length===T.childrenOf(C.id).length,
        parent:T.parentsOf(kid1.nid).some(function(p){return p.id===C.id;})
          &&T.parentsOf(kid1.nid).some(function(p){return p.id===rf.id;}),
        rumor:e4.filter(function(e){return e.kind==="birth";}).length>=2,
        age0:kid1&&kid1.age===0};
      /* 5. 老 synthetic 老伴长一岁（按生年派生，不重复长） */
      var syn=null, synId=null;
      Object.keys(G.story.kin).forEach(function(pid){
        var kk=G.story.kin[pid]; if(!syn&&findNpc(pid)&&kk.spouse&&!kk.spouse.personId&&kk.spouse.age<60){syn=kk.spouse;synId=pid;}
      });
      if(syn){
        var ag0=syn.age;
        M.yearTick(G,[]);
        var syn2=G.story.kin[synId].spouse;
        out.ageSyn={d1:syn2?syn2.age-ag0:null};
        G.year++;
        M.yearTick(G,[]);
        syn2=G.story.kin[synId].spouse;
        out.ageSyn.d2=syn2?syn2.age-ag0:null;
      }else out.ageSyn={skip:true};
      /* 6. 读档迁移：删掉统计底账与配偶生年，迁移补回、不抽骰子 */
      delete G.world.famStat;
      if(syn&&G.story.kin[synId]&&G.story.kin[synId].spouse) delete G.story.kin[synId].spouse.bornY;
      var m1=M.migrate(G);
      var st2=M.ensure(G);
      out.migrate={n:m1,stat:!!G.world.famStat&&st2.v===1,
        born:syn?!!(G.story.kin[synId].spouse&&G.story.kin[synId].spouse.bornY):true,
        wedKeep:st2.wed===0};
      /* 7. 真走年度闸门：livingTickYear 里面确实叫到了 M3（G.world.famStat.y 更新） */
      var yBefore=G.world.famStat.y;
      G.year++;
      try{ livingTickYear(); }catch(e){ out.liveErr=e.message; }
      out.wired=!!(G.world.famStat&&G.world.famStat.y===absYear()&&G.world.famStat.y!==yBefore);
      out.self=T.selfTest(G);
      return out;
    });
  })()`);

  ok("⑫ 两条 singles 真人可成家、重复成家被挡", b.married && b.dupMarry === null
    && b.wed1 && b.wed1.kind === "npc", { m: b.married, dup: b.dupMarry });
  ok("⑬ 丧偶：留下的一半清了配偶、落了账、可再走一步", b.widow && b.widow.ret && b.widow.bSp && b.widow.bWid
    && b.widow.bMate && b.widow.aSp && b.widow.fwd && b.widow.life && b.widow.ev && b.widow.single, b.widow);
  ok("⑭ 离异：两边清配偶、记 exMate、各回单身", b.div && b.div.ret && b.div.cSp && b.div.dSp
    && b.div.cEx && b.div.dEx && b.div.cSingle && b.div.dSingle && b.div.ev && b.div.life && b.div.fwd, b.div);
  ok("⑮ 离异后再成家（名册人家、双向、退出相看池）", b.reMarry && b.remarried, b.reMarry);
  ok("⑯ 添丁：nid 递增、两本账镜像、父母可查、风闻落档", b.bear && b.bear.diff && b.bear.born
    && b.bear.mirror && b.bear.eq && b.bear.parent && b.bear.rumor && b.bear.age0, b.bear);
  ok("⑰ 旧老伴按生年长岁（初年定生年不虚长，之后一年一岁）", b.ageSyn && (b.ageSyn.skip
    || (b.ageSyn.d1 === 0 && b.ageSyn.d2 === 1)), b.ageSyn);
  ok("⑱ 读档迁移补回底账与生年", b.migrate && b.migrate.stat && b.migrate.born, b.migrate);
  ok("⑲ 年度闸门 real wiring（livingTickYear → M3）", b.wired && !b.liveErr, { wired: b.wired, err: b.liveErr });
  ok("⑳ 全部路径后 famTree 自检仍过", b.self && b.self.ok, b.self && { ok: b.self.ok, bad: b.self.bad });

  ok("㉑ 控制台无异常", page.errors.length === 0, page.errors.slice(0, 3));

  console.log(out.join("\n"));
  const fails = out.filter(x => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length + "/" + out.length : "ALL OK / " + out.length + " checks"));
  if (fails.length) process.exitCode = 1;
}