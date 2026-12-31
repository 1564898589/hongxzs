// 1.0 审计批次2永久回归：正式权力管辖矩阵（suppress/frame/appoint/polCheck）+ appoint 真落子防刷 +
// interact 记忆类别纠偏 + schemeThird/applyAmbRung displace 在职口径 + 在押菜单/点击反馈一致。
// 只打印 FAIL 与 SUMMARY x/y；详细证据写入 HX_AUDIT_EVID 指定路径。
import { writeFileSync } from "node:fs";

const BASE = process.env.HX_AUDIT_BASE || "http://127.0.0.1:8791/index.html";
const EVID = process.env.HX_AUDIT_EVID || "_dev/audit-b2-evidence.json";

export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function' && typeof interact==='function' && typeof polAct==='function'", 40000);

  const out = await page.eval(`(function(){
    window.confirm=function(){return true;};
    var checks=[];
    function T(name, ok, detail){ checks.push({name:name, ok:!!ok, detail:detail===undefined?null:detail}); }
    function runSB(name, fn){
      try{ simSandbox(fn); }
      catch(e){ T(name+"（沙箱执行无异常）", false, String(e&&e.stack||e)); }
    }
    function originKey(){
      var m={}; ORIGINS.forEach(function(x){m[x.key]=1;});
      return m["township"]?"township":ORIGINS[0].key;
    }
    function boot(){
      startGame(originKey(), 880302, "P06");
      simDrainUi(); G.queue.length=0; G.screen=null; G.ended=false; G.flags.crimeCase=null;
      setDaySlot(); G.energy=100;
    }
    function setDaySlot(){
      for(var s=0;s<12;s++){ G.sched.cur=s; if(curTimeType()==="day")return; }
      G.sched.cur=0;
    }
    var uidSeq=1000;
    function mkNpc(o){
      var id=o.id||("pb2_"+(++uidSeq));
      var t=o.tier||"county";
      var title=o.title||"干部";
      var r=new RNG(991+uidSeq*13);
      var p=makePerson(r,{id:id,tier:t,title:title,place:o.place||W_PLACE[t],level:TIER_LEVEL[t],age:o.age||40,close:!!o.close});
      p.tier=t; p.title=title; p.level=TIER_LEVEL[t];
      p.jur=(o.jur!==undefined)?o.jur:W_PLACE[t];
      p.status=o.status||"active"; p.alive=o.alive!==false;
      p.closeTag=o.closeTag||null;
      if(o.probity!==undefined)p.probity=o.probity;
      p.mem=[];
      G.world.npcs.push(p);
      return p;
    }
    function captureIo(fn){
      var toasts=[],tips=[],_t=window.toast,_e=window.enqueueTip;
      window.toast=function(m){toasts.push(String(m));};
      window.enqueueTip=function(a,b){tips.push(String(a)+"|"+String(b));};
      try{var r=fn();return {ret:r,toasts:toasts,tips:tips};}
      finally{window.toast=_t;window.enqueueTip=_e;}
    }
    function withD20(okVal, fn){
      var d20=window.HX&&HX.d20, orig=d20&&d20.forInteract;
      if(d20){ d20.forInteract=function(){ return {ok:!!okVal,roll:10,dc:10,mod:0}; }; }
      try{ return fn(); }
      finally{ if(d20&&orig)d20.forInteract=orig; }
    }
    function runInteract(id,key,okVal){
      G.queue.length=0; G.screen=null; setDaySlot(); G.energy=100;
      return captureIo(function(){ return withD20(okVal,function(){ return interact(id,key); }); });
    }
    function titleAtGrade(tier, g){
      var T=W_TITLES[tier]||{}, all=(T.vice||[]).concat(T.chiefs||[],T.depts||[]);
      for(var i=0;i<all.length;i++) if(npcGradeRank({tier:tier,title:all[i]})===g) return all[i];
      return null;
    }
    function memHas(n, pred){ return (n.mem||[]).some(pred); }
    function enabledBtnCount(html){
      var tags=html.match(/<button[^>]*>/g)||[], en=0;
      for(var i=0;i<tags.length;i++) if(tags[i].indexOf("disabled")<0) en++;
      return {total:tags.length, enabled:en};
    }

    // ---------- SB1：appoint 真提拔、防刷、空位与文案一致 ----------
    runSB("SB1_appoint", function(){
      boot();
      G.rank=4; G.track=trackForRole(4);
      var townLow=titleAtGrade("town",1), countyVice3=titleAtGrade("county",3);

      // A1. 真实落子：原 closeTag="staff" 的人也拿得到新职务/层级/任期/辖区/晋升生平/邸报风闻/门生边
      var n=mkNpc({tier:"town",title:townLow,closeTag:"staff",status:"active"});
      var rel=getRel(n.id); rel.like=10; rel.trust=50;
      G.stats.peers=20;
      var oldTitle=n.title, oldGrade=npcGradeRank(n), terms0=(n.terms||[]).length;
      var prePost=(typeof appointTargetPost==="function")?appointTargetPost(n):null;
      var r1=runInteract(n.id,"appoint",true);
      var holders=G.world.npcs.filter(function(x){return x.alive&&x.status==="active"&&x.tier===n.tier&&x.title===n.title&&(!x.jur||x.jur===W_PLACE[n.tier]);});
      var pb=bondBetween(PC_ID,n.id,"patron");
      var rumorHit=(G.world.rumors||[]).some(function(x){return (x.related||[]).indexOf(n.id)>=0 && x.text.indexOf(n.title)>=0;});
      T("appoint 成功真正落子晋升且预览与落子一致",
        !!(prePost && n.tier===prePost.tier && n.title===prePost.title && n.title!==oldTitle
          && npcGradeRank(n)>oldGrade && npcGradeRank(n)<G.rank
          && n.level===TIER_LEVEL[n.tier] && n.jur===W_PLACE[n.tier]
          && n.terms.length===terms0+1 && n.terms[n.terms.length-1].title===n.title),
        {oldTitle:oldTitle,newTitle:n.title,newTier:n.tier,prePost:prePost,terms:(n.terms||[]).slice(-2),energy:G.energy});

      T("appoint 落子可被查座且不占双黄蛋/有生平与邸报风闻/建门生边",
        holders.length===1 && holders[0].id===n.id
        && (n.lifeEv||[]).some(function(e){return e.k==="promotion";})
        && rumorHit
        && !!(pb && pb.a===PC_ID && pb.b===n.id)
        && publicWord(n,{topic:"__pb2_none__"})==="你提上来的人，当众不会驳你",
        {holders:holders.length,rumorHit:rumorHit,pubWord:publicWord(n,{topic:"__pb2_none__"}),closeTag:n.closeTag});

      T("appoint 落子结果持久化字段不丢且 done 只写一条具体提携记忆",
        (function(){
          var nj=JSON.parse(JSON.stringify(n));
          return nj.appointedByPc===true && nj.title===n.title && nj.terms.length===n.terms.length
            && (nj.mem||[]).filter(function(m){return m.text.indexOf("受过你的提携")>=0;}).length===1
            && (nj.mem||[]).filter(function(m){return m.text==="提拔亲信";}).length===0;
        })(),
        {mem:(n.mem||[]).map(function(m){return m.cls+":"+m.text;})});

      // A2. 防刷：closeTag 非 appointee 的 NPC 第二次提拔必须被 need 挡住，属性/精力/任期零增长
      var snap={title:n.title,like:rel.like,trust:rel.trust,peers:G.stats.peers,terms:n.terms.length,favor:rel.favor};
      G.energy=100; G.flags.polCd={};
      var r2=runInteract(n.id,"appoint",true);
      T("appoint 同一 NPC 终身只提一次（防 closeTag 非空无限刷属性）",
        n.title===snap.title && rel.like===snap.like && rel.trust===snap.trust
        && G.stats.peers===snap.peers && n.terms.length===snap.terms && rel.favor===snap.favor
        && G.energy===100
        && r2.toasts.indexOf("他已经是你提拔上来的人，再提一次也还是这一位")>=0,
        {before:snap,after:{title:n.title,like:rel.like,trust:rel.trust,peers:G.stats.peers,terms:n.terms.length,favor:rel.favor},energy:G.energy,toasts:r2.toasts});

      // A3. 无合规空位时不谎称提拔（县长久 rank=4 不能把一个已是 grade 3 的人提到不存在的 grade 3.x）
      if(countyVice3){
        var n2=mkNpc({tier:"county",title:countyVice3,status:"active"});
        var rel2=getRel(n2.id); rel2.trust=60;
        var t2=n2.title, nt2=(n2.terms||[]).length;
        var r3=runInteract(n2.id,"appoint",true);
        T("appoint 无低于自身的合规空位时 need 拦截且不消费精力不改职",
          (typeof appointTargetPost==="function" ? appointTargetPost(n2)===null : false)
          && n2.title===t2 && (n2.terms||[]).length===nt2 && !n2.appointedByPc
          && G.energy===100
          && r3.toasts.indexOf("他不在你的下级位子上，这个位子你给不了")>=0,
          {need:(typeof appointTargetPost==="function"),title:n2.title,energy:G.energy,toasts:r3.toasts});
      } else {
        T("appoint 测试前置：县级副职表存在", false, W_TITLES.county.vice);
      }

      // A4. 提拔失败分支（D20 未过）不落子、不标 appointedByPc
      var n3=mkNpc({tier:"town",title:townLow,status:"active",closeTag:"peer"});
      getRel(n3.id).trust=60;
      var nt3=(n3.terms||[]).length;
      runInteract(n3.id,"appoint",false);
      T("appoint D20 未过时不变职位且失败记忆不是恩情",
        n3.title===townLow && (n3.terms||[]).length===nt3 && !n3.appointedByPc
        && !memHas(n3,function(m){return m.cls==="good";}),
        {mem:n3.mem,title:n3.title});
    });

    // ---------- SB2：suppress / frame 管辖矩阵与程序链 ----------
    runSB("SB2_suppress_frame", function(){
      boot();
      G.rank=4; G.track=trackForRole(4);
      var actSup=INTERACT.filter(function(a){return a.key==="suppress";})[0];

      // S1. 跨 tier 平级/上级：旧条件 npcRankFine>=G.rank && n.tier===postTier() 漏掉跨 tier，这里专测跨 tier 高半级/上级
      var cityTitle=titleAtGrade("city",5)||W_TITLES.city.vice[1];
      var s1=mkNpc({tier:"city",title:cityTitle,status:"active"});
      var nS1=actSup.need(s1,getRel(s1.id));
      var rs1=runInteract(s1.id,"suppress",true);
      T("suppress 对跨 tier 平级/上级对象 need 与执行双拦截（不消费精力不改状态）",
        nS1==="他与你平级或更高，你压不动他"
        && s1.status==="active" && G.energy===100
        && rs1.toasts.indexOf("他与你平级或更高，你压不动他")>=0,
        {needBefore:nS1,status:s1.status,energy:G.energy,toasts:rs1.toasts});

      // S2. 同层级但已交流到外辖区（jur 不同）：不能借本级人事权直接挪外县的人
      var county3=titleAtGrade("county",3);
      var s2=mkNpc({tier:"county",title:county3,status:"active",jur:"外县探针县",place:"外县探针县"});
      var nS2=actSup.need(s2,getRel(s2.id));
      var rs2=runInteract(s2.id,"suppress",true);
      T("suppress 对同层级外辖区（jur 外县）对象按「不是你管的那个口子」拦截",
        nS2==="不是你管的那个口子"
        && s2.status==="active" && G.energy===100
        && rs2.toasts.indexOf("不是你管的那个口子")>=0,
        {needBefore:nS2,status:s2.status,energy:G.energy,toasts:rs2.toasts});

      // S3. 本辖区合法下级阳性对照：仍可打压去闲职，但记忆记积怨而非恩情
      var s3=mkNpc({tier:"county",title:county3,status:"active",jur:W_PLACE.county,place:W_PLACE.county});
      var nS3=actSup.need(s3,getRel(s3.id));
      var rs3=runInteract(s3.id,"suppress",true);
      T("suppress 对本辖区下级保留正式人事权（去闲职+结梁子），且记 grievance 而非 good",
        nS3===null
        && s3.status==="transfer"
        && memHas(s3,function(m){return m.cls==="grievance"&&m.imp<0&&m.w>=45;})
        && !memHas(s3,function(m){return m.cls==="good";})
        && !!bondBetween(PC_ID,s3.id,"rival"),
        {needBefore:nS3,status:s3.status,mem:s3.mem.map(function(m){return m.cls+":"+m.text+":"+m.imp;})});

      var s4=mkNpc({tier:"county",title:county3,status:"active",jur:W_PLACE.county,place:W_PLACE.county});
      runInteract(s4.id,"suppress",false);
      T("suppress 失败分支记 bad 冲突且不写 good",
        s4.status==="active"
        && memHas(s4,function(m){return m.cls==="bad"&&m.imp<0;})
        && !memHas(s4,function(m){return m.cls==="good";}), s4.mem);

      // F1. frame 对平级（G.rank=5 对另一副市长/市长）不得借组织程序立案
      G.rank=5; G.track=trackForRole(5);
      var cityEq=titleAtGrade("city",5)||W_TITLES.city.vice[1];
      var f1=mkNpc({tier:"city",title:cityEq,status:"active"});
      var integ0=G.stats.integrity;
      var rf1=runInteract(f1.id,"frame",true);
      T("frame 对平级对象拦截（不立案、不扣精力、不损操守）",
        f1.status==="active" && G.energy===100 && G.stats.integrity===integ0
        && rf1.toasts.indexOf("你的位子还不够高，安排不了这种罪名")>=0,
        {status:f1.status,energy:G.energy,toasts:rf1.toasts});

      // F2. frame 对本级下级：走 2–4 月立案调查程序（非当场定罪/撤职），失败代价与反噬保留
      var cityLow=titleAtGrade("city",4);
      var f2=mkNpc({tier:"city",title:cityLow,status:"active",probity:0.85});
      var rf2=runInteract(f2.id,"frame",true);
      var ym=G.year*12+G.month, span=fin(f2.caseUntil,0)-ym;
      T("frame 对本级下级成功仅进入 investigate（2–4月调查期），记积怨/结梁子而非恩情",
        f2.status==="investigate" && f2.caseBy==="power" && span>=2 && span<=4
        && memHas(f2,function(m){return m.cls==="grievance"&&m.imp<0;})
        && !memHas(f2,function(m){return m.cls==="good";})
        && !!bondBetween(PC_ID,f2.id,"rival")
        && G.stats.integrity===integ0-8 && G.hidden.discipline>=10,
        {status:f2.status,caseBy:f2.caseBy,span:span,mem:f2.mem.map(function(m){return m.cls;}),integrity:G.stats.integrity});

      var rf2b=runInteract(f2.id,"frame",true);
      T("frame 对已立案对象重复发动被拦截（不重复扣精力）",
        rf2b.toasts.length>0 && G.energy===100 && f2.status==="investigate", {toasts:rf2b.toasts,energy:G.energy});
    });

    // ---------- SB3：interact 记忆分类（其余动作） ----------
    runSB("SB3_memory", function(){
      boot();
      G.rank=4; G.track=trackForRole(4);

      var invCost=INTERACT.filter(function(a){return a.key==="investigate";})[0].cost;
      var warnCost=INTERACT.filter(function(a){return a.key==="warn";})[0].cost;
      var m1=mkNpc({tier:"town",status:"active",probity:0.95});
      var rm1=runInteract(m1.id,"investigate",true);
      T("interact 暗中查访未惊动对方（ok）时不写对方记忆（且确实执行了查访）",
        G.energy===100-invCost && m1.mem.every(function(m){return m.text.indexOf("暗中查访")<0;}),
        {energy:G.energy,mem:m1.mem,toasts:rm1.toasts});

      var m2=mkNpc({tier:"town",status:"active",probity:0.95});
      var rm2=runInteract(m2.id,"investigate",false);
      T("interact 暗中查访惊动对方（!ok）时记 scheme（imp<0）而非往来/恩情",
        G.energy===100-invCost && memHas(m2,function(m){return m.cls==="scheme"&&m.imp<0;}) && !memHas(m2,function(m){return m.cls==="good";}),
        {energy:G.energy,mem:m2.mem,toasts:rm2.toasts});

      var w1=mkNpc({tier:"town",status:"active"}); getRel(w1.id).fear=30;
      var rw1=runInteract(w1.id,"warn",true);
      T("interact 当面敲打成功记 warn 敲打类（MEM_META.warn，imp=-3）而非恩情",
        G.energy===100-warnCost && memHas(w1,function(m){return m.cls==="warn"&&m.imp===-3;}) && !memHas(w1,function(m){return m.cls==="good";}),
        {energy:G.energy,mem:w1.mem,toasts:rw1.toasts});

      T("interact 非摊骰子动作记忆映射纯函数口径正确（visit/praise/boundary 不误标）",
        (typeof interactMemCls==="function")
        && interactMemCls("visit",true)==="good" && interactMemCls("visit",false)===""
        && interactMemCls("praise",true)==="good" && interactMemCls("praise",false)===null
        && interactMemCls("boundary",true)==="" && interactMemCls("boundary",false)==="",
        (typeof interactMemCls==="function")?{
          vOk:interactMemCls("visit",true),pNo:interactMemCls("praise",false),bOk:interactMemCls("boundary",true)
        }:"missing");

      // 实跑一次 visit 阳性对照（用高好感高能力把 rate 顶满；若 RNG 判 ok 则必有 good，无 good 必为未 ok 且 cls 为空）
      var v1=mkNpc({tier:"town",status:"active"}), vrel=getRel(v1.id);
      vrel.like=100; G.stats.competence=100;
      runInteract(v1.id,"visit",true);
      T("interact 日常走访不再出错标（只出现 good 或空 cls 往来）",
        v1.mem.every(function(m){return m.cls==="good"||m.cls==="";}) && v1.mem.length>=1, v1.mem);
    });

    // ---------- SB4：polCheck/polAct 与在押菜单、按钮与提示 ----------
    runSB("SB4_pol_custody", function(){
      boot();
      G.rank=5; G.track=trackForRole(5);
      var pt=postTier(), ally=mkNpc({tier:pt,title:"同僚探针职",status:"active"});
      getRel(ally.id).like=60; getRel(ally.id).trust=60;
      ensurePlayerTie(ally.id,"ally","探针结交",0.8,false);
      var alb=bondBetween(PC_ID,ally.id,"ally"); if(alb)alb.w=0.8;
      G.hidden.discipline=40; G.hidden.audit=40; G.hidden.suspicion=30; G.expose.heat=40;
      G.flags.polCd={}; G.energy=100;

      T("polCheck 阳性对照：非在押且关系/名分达标时 ask 与 shelter 均允许",
        polCheck(G,ally,"ask").ok===true && polCheck(G,ally,"shelter").ok===true,
        {ask:polCheck(G,ally,"ask"),shelter:polCheck(G,ally,"shelter"),pressure:polPressure(G)});

      // 进入刑事强制措施（crimeCase 未到 final）
      G.flags.crimeCase={stage:"investigate",nextAt:G.year*12+G.month+2,y:absYear(),m:G.month};
      G.flags.polCd={}; G.flags.polMsg=null; G.energy=100;
      var before={d:G.hidden.discipline,a:G.hidden.audit,h:G.expose.heat,su:G.hidden.suspicion,trust:G.stats.trust,ach:G.stats.achievement,e:G.energy};
      captureIo(function(){ polAct(ally.id,"shelter"); polAct(ally.id,"ask"); });
      var after={d:G.hidden.discipline,a:G.hidden.audit,h:G.expose.heat,su:G.hidden.suspicion,trust:G.stats.trust,ach:G.stats.achievement,e:G.energy};
      var polHtml=polMenuBlock(ally), btnStat=enabledBtnCount(polHtml);
      T("polAct 在押期间 ask/shelter 被统一门禁拦截：精力/纪律/审计/风闻/嫌疑/信任零改动",
        before.d===after.d && before.a===after.a && before.h===after.h && before.su===after.su
        && before.trust===after.trust && before.ach===after.ach && before.e===after.e
        && Object.keys(G.flags.polCd||{}).length===0
        && polCheck(G,ally,"shelter").why==="这纸文件落不到你手里"
        && polCheck(G,ally,"ask").ok===false,
        {before:before,after:after,why:polCheck(G,ally,"shelter").why});

      T("polMenuBlock 在押时全部按钮 disabled 且显示现成原因（UI 与执行同源）",
        btnStat.total===POL_ACTS.length && btnStat.enabled===0 && polHtml.indexOf("这纸文件落不到你手里")>=0,
        btnStat);

      // 服刑/一审/审查/撤职的盟友不能替你「出面挡风」；退休闲职（非涉案）保留非正式出面
      G.flags.crimeCase=null;
      var badShelter=[];
      ["jailed","convicted","investigate","removed"].forEach(function(st){
        ally.status=st; G.flags.polCd={}; G.energy=100; G.hidden.discipline=40; G.expose.heat=40;
        var chk=polCheck(G,ally,"shelter"), d0=G.hidden.discipline, e0=G.energy;
        captureIo(function(){ polAct(ally.id,"shelter"); });
        if(chk.ok!==false || chk.why!=="他眼下不在位子上，这名分落不下去" || G.hidden.discipline!==d0 || G.energy!==e0)
          badShelter.push(st+":"+(chk&&chk.ok));
      });
      T("polCheck 对 jailed/convicted/investigate/removed 盟友的 shelter 一律拒绝且不扣账",
        badShelter.length===0, badShelter);

      // 阳性对照用全新独立盟友，避免前面旧 bug 分支已消耗的冷却/名分强度交叉污染
      var ally2=mkNpc({tier:pt,title:"同僚探针职",status:"active"});
      getRel(ally2.id).like=60; getRel(ally2.id).trust=60;
      ensurePlayerTie(ally2.id,"ally","阳性对照结交",0.8,false);
      var alb2=bondBetween(PC_ID,ally2.id,"ally"); if(alb2)alb2.w=0.8;

      ally2.status="active"; G.flags.polCd={}; G.energy=100;
      G.hidden.discipline=40; G.hidden.audit=40; G.hidden.suspicion=30; G.expose.heat=40;
      captureIo(function(){ polAct(ally2.id,"shelter"); });
      var activeWorked=G.hidden.discipline<40;

      ally2.status="retire"; G.flags.polCd={}; G.energy=100;
      G.hidden.discipline=40; G.hidden.audit=40; G.hidden.suspicion=30; G.expose.heat=40;
      var retChk=polCheck(G,ally2,"shelter");
      captureIo(function(){ polAct(ally2.id,"shelter"); });
      var retWorked=retChk.ok===true && G.hidden.discipline<40;
      var retAsk=polCheck(G,ally2,"ask");
      T("polAct 非在押下在职盟友 shelter 与退休靠山非正式 shelter 保留、retire 的 ask 仍拒绝",
        activeWorked && retWorked && retAsk.ok===false,
        {activeWorked:activeWorked,retWorked:retWorked,retAsk:retAsk});

      // 在押下人物菜单/谋划菜单/直接点击全部给现成提示，不再静默
      G.flags.crimeCase={stage:"investigate",nextAt:G.year*12+G.month+2,y:absYear(),m:G.month};
      G.flags.polCd={}; G.energy=100;
      var u1=mkNpc({tier:pt,title:titleAtGrade(pt,npcGradeRank(ally)-1)||ally.title,status:"active"});
      u1.title=ally.title; u1.tier=pt; u1.level=TIER_LEVEL[pt]; u1.jur=W_PLACE[pt];
      G.personView=u1.id;
      var pm=personMenuHtml(), pmTags=pm.match(/<button[^>]*>/g)||[];
      var pmPowerTags=pmTags.filter(function(t){return t.indexOf("interact(")>=0||t.indexOf("polAct(")>=0;});
      var pmPowerEnabled=pmPowerTags.filter(function(t){return t.indexOf("disabled")<0;}).length;
      var sch=schemeLaunchBlock(u1);
      var e0=G.energy, rc=runInteract(u1.id,"visit",true);
      var sd=SCHEME_TYPES.filter(function(d){return d.key!=="sow"&&(!d.req||d.req(u1,getRel(u1.id)));})[0];
      G.schemes=[];
      var scRes=sd?captureIo(function(){ startScheme(sd.key,u1.id); }):{toasts:[],tips:[]};
      T("在押下 personMenuHtml 职权按钮与 schemeLaunchBlock 全部锁定并显示现成停权句",
        pmPowerTags.length===INTERACT.length+POL_ACTS.length && pmPowerEnabled===0
        && pm.indexOf("这纸文件落不到你手里")>=0
        && sch.indexOf("这纸文件落不到你手里")>=0
        && sch.indexOf("startScheme(")<0 && sch.indexOf("openSowPick(")<0,
        {powerTotal:pmPowerTags.length,powerEnabled:pmPowerEnabled,schHasLock: sch.indexOf("这纸文件落不到你手里")>=0, schHasStart: sch.indexOf("startScheme(")>=0});

      T("在押下直接调 interact/startScheme 不生效且 toast 现成原因（不再静默吞点击）",
        e0===100 && G.energy===100 && rc.toasts.indexOf("这纸文件落不到你手里")>=0
        && G.schemes.length===0 && scRes.toasts.indexOf("这纸文件落不到你手里")>=0,
        {energy:G.energy,interactToasts:rc.toasts,schemeToasts:scRes.toasts,schemes:G.schemes.length});

      G.flags.crimeCase=null; G.ended=true; G.hidden.discipline=40; G.flags.polCd={};
      var endedOk=polCheck(G,ally,"shelter").ok===false && schemeLaunchBlock(u1).indexOf("startScheme(")<0;
      T("G.ended 终局下 polCheck 与 schemeLaunchBlock 同样锁定", endedOk, {endedOk:endedOk});

      G.ended=false;
      var ally3=mkNpc({tier:pt,title:"同僚探针职",status:"active"});
      getRel(ally3.id).like=60; getRel(ally3.id).trust=60;
      ensurePlayerTie(ally3.id,"ally","终局恢复对照",0.8,false);
      var alb3=bondBetween(PC_ID,ally3.id,"ally"); if(alb3)alb3.w=0.8;
      G.flags.polCd={}; G.energy=100;
      G.hidden.discipline=40; G.hidden.audit=40; G.hidden.suspicion=30; G.expose.heat=40;
      var restoreChk=polCheck(G,ally3,"shelter");
      T("G.ended 解除后正常名分与压力下 shelter 恢复可用（恢复阳性对照）",
        restoreChk.ok===true, restoreChk);
    });

    // ---------- SB5：schemeThird / applyAmbRung displace 在职口径 ----------
    runSB("SB5_scheme_and_rung", function(){
      boot();
      var t=mkNpc({tier:"county",status:"active"}); t.faction="F_PB2";
      var j1=mkNpc({tier:"county",status:"jailed",alive:true}); j1.faction="F_PB2";
      var j2=mkNpc({tier:"county",status:"retire",alive:true}); j2.faction="F_PB2";
      var ok1=mkNpc({tier:"county",status:"investigate",alive:true}); ok1.faction="F_PB2";
      G.world.bonds.push({a:t.id,b:j1.id,type:"ally",w:0.6,since:G.year});
      var th1=schemeThird({target:t.id});
      T("schemeThird 候选全是非 active（jailed/retire/investigate）时返回 null 而非服刑/退休者",
        th1===null, th1&&{id:th1.id,status:th1.status});

      ok1.status="active";
      var th2=schemeThird({target:t.id});
      T("schemeThird 同派系存在 active 人选时正常挑出 active 第三方（阳性对照）",
        !!(th2 && th2.id===ok1.id && th2.status==="active"), th2&&{id:th2.id,status:th2.status});

      G.world.npcs.forEach(function(x){ if(x.tier==="state"&&x.title==="政务院副总理") x.title="__pb2_old_moved__"; });
      var oldJ=mkNpc({tier:"state",title:"政务院副总理",status:"jailed",alive:true});
      var oldA=mkNpc({tier:"state",title:"政务院副总理",status:"active",alive:true});
      var mover=mkNpc({tier:"nation",title:W_TITLES.nation.chiefs[0],status:"active",alive:true});
      var outR=[];
      applyAmbRung(mover,{tier:"state",title:"政务院副总理",displace:"政务院副总理"},outR);
      T("applyAmbRung displace 只让 active 现任退位：jailed 档案不被误改 retire，真现任退位、新官落座",
        oldJ.status==="jailed" && oldA.status==="retire" && mover.title==="政务院副总理" && mover.status==="active",
        {oldJ:oldJ.status,oldA:oldA.status,mover:mover.title});
    });

    var pass=checks.filter(function(c){return c.ok;}).length;
    return {pass:pass,total:checks.length,checks:checks};
  })()`);

  for (const c of out.checks) {
    if (!c.ok) console.log("FAIL " + c.name + " :: " + JSON.stringify(c.detail));
  }
  console.log(`SUMMARY ${out.pass}/${out.total}`);
  writeFileSync(EVID, JSON.stringify({ base: BASE, pass: out.pass, total: out.total, checks: out.checks }, null, 2), "utf8");
  return out;
}
