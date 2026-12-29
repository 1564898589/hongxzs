// 1.1.6 司法链条：调查→处分/移送→起诉→审理→判决→服刑→释放 全阶段有档、有报道、有通报、有名录
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  if (!cond) { bad++; console.log("FAIL " + name + (extra !== undefined ? (" " + JSON.stringify(extra)) : "")); }
  return cond;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");

  // ---------- A. 30 年推演：各司法阶段/状态/报道齐备 ----------
  const sim = await page.eval(`(function(){
    return simSandbox(function(){
      startGame('county',515007,'P06'); G.queue=[];
      simRunYears(30,{persona:'balanced'});
      var A=HX.worldArc.ensure(G); HX.worldArc.syncAll(G);
      var npcs=G.world.npcs, st={};
      npcs.forEach(function(p){st[p.status]=(st[p.status]||0)+1;});
      var js={}, jpeople=0, bad=0, yrsBad=0, crimeBad=0;
      Object.keys(A.people).forEach(function(k){
        var r=A.people[k], j=r.judicial||[];
        if(j.length)jpeople++;
        j.forEach(function(x){ js[x.stage]=(js[x.stage]||0)+1;
          if(x.stage==='convicted'){var m=/判处有期徒刑(\\d+)年/.exec(x.detail||''); if(!m||+m[1]<2||+m[1]>14)yrsBad++;}
          if(x.stage==='investigate'&&/受贿罪|贪污罪|判处/.test(x.detail||''))crimeBad++;
        });
        if(r.alive===false&&r.status!=='dead')bad++;
      });
      npcs.forEach(function(p){ if(p.hist)return; if(p.alive===false&&p.status!=='dead')bad++; if(p.alive&&p.status==='dead')bad++; });
      var all=HX.worldArc.newsAll(G);
      var cn=all.filter(function(n){return n&&/^case:/.test(n.eventKey||'');});
      var ck={}, cByP={};
      cn.forEach(function(n){var a=n.eventKey.split(':'); var k=a[2]; ck[k]=(ck[k]||0)+1; (cByP[a[1]+'|'+k]=cByP[a[1]+'|'+k]||[]).push(n.title);});
      var inspect=cn.filter(function(n){return /:investigate:/.test(n.eventKey)&&n.title&&n.sub;});
      var conv=cn.filter(function(n){return /:convicted:/.test(n.eventKey)&&n.title&&n.sub;});
      var convOk=conv.length>=3&&conv.every(function(n){return /判处有期徒刑\\d+年/.test(n.title+n.sub+n.body.join(''))&&/尚未生效|上诉/.test(n.sub+n.body.join(''));});
      var invNoCrime=inspect.every(function(n){return !/受贿罪|贪污罪|挪用|判处/.test(n.title+n.sub+n.body.join(''));});
      var dupKey={}, dup=0; cn.forEach(function(n){if(dupKey[n.id])dup++;dupKey[n.id]=1;});
      var legal=all.filter(function(n){return n&&n.cat==='legal';}).length;
      var flt={}; ['investigate','removed','convicted','jailed','released'].forEach(function(s){ flt[s]=HX.worldArc.list({status:s}).length; });
      return {y:G.year, st:st, js:js, jpeople:jpeople, bad:bad, yrsBad:yrsBad, crimeBad:crimeBad, flt:flt,
        caseN:cn.length, ck:ck, convOk:convOk, invNoCrime:invNoCrime, dup:dup, legal:legal,
        sample:conv[0]?conv[0].title:''};
    });
  })()`);
  chk("SIM 十年以上有完整司法链条：调查/处理/移送/起诉/审理/判决/生效/释放 各阶段都有档", sim.y >= 30 && sim.jpeople >= 40 && ["investigate","removed","transfer_justice","sue","trial","convicted","verdict_eff","released"].every(k => (sim.js[k] || 0) >= 3), sim.js);
  chk("SIM 人物状态出现 接受调查/已查处/已被判决/服刑中/已出狱（不是只剩已查处）", ["investigate","removed","jailed","released"].every(k => (sim.st[k] || 0) >= 1) && ((sim.st.convicted || 0) + (sim.js.convicted || 0) > 0), sim.st);
  chk("SIM 状态筛选五档都能筛出人（接受调查/已查处/已被判决/服刑中/已出狱）", ["investigate","removed","convicted","jailed","released"].every(k => (sim.flt[k] || 0) >= 1), sim.flt);
  chk("SIM 刑期 2–14 年；调查阶段措辞不含罪名与判刑；亡者状态一致", sim.yrsBad === 0 && sim.crimeBad === 0 && sim.bad === 0, { yrsBad: sim.yrsBad, crimeBad: sim.crimeBad, bad: sim.bad });
  chk("SIM 案件报道成链且不重复：调查/处分或移送/判决/释放 都有稿", (sim.ck.investigate || 0) >= 5 && ((sim.ck.transfer_justice || 0) + (sim.ck.discipline || 0)) >= 3 && (sim.ck.convicted || 0) >= 3 && (sim.ck.released || 0) >= 3 && sim.dup === 0, sim.ck);
  chk("SIM 判决稿写「以…判处有期徒刑…年」且注明尚未生效；调查稿不预设罪名", sim.convOk === true && sim.invNoCrime === true, { convOk: sim.convOk, invNoCrime: sim.invNoCrime, sample: sim.sample });

  // ---------- B. 通报：判决/服刑/释放也发通报，旧案补全 ----------
  const nt = await page.eval(`(function(){
    return simSandbox(function(){
      startGame('county',515007,'P06'); G.queue=[];
      simRunYears(25,{persona:'balanced'});
      var A=HX.worldArc.ensure(G); HX.worldArc.syncAll(G);
      var nst={};
      G.world.npcs.forEach(function(p){ if(p.status)nst[p.status]=(nst[p.status]||0)+1; });
      HX_NOTICE.sweep();
      var R=G.noticeRegistry||{}, ns={};
      (R.list||[]).forEach(function(k){var r=R.byCase[k]; if(r)ns[r.stage]=(ns[r.stage]||0)+1;});
      var conv=null,jail=null,rel=null,rem=null;
      G.world.npcs.forEach(function(p){
        if(!conv&&p.status==='convicted')conv=p; if(!jail&&p.status==='jailed')jail=p;
        if(!rel&&p.status==='released')rel=p; if(!rem&&p.status==='removed')rem=p;
      });
      G.world.npcs.forEach(function(p){
        var r=(A.people||{})[p.id], js=(r&&r.judicial)||[];
        if(!conv&&js.some(function(j){return j&&j.stage==='convicted';}))conv=p;
        if(!jail&&js.some(function(j){return j&&(j.stage==='verdict_eff'||j.stage==='serving');}))jail=p;
        if(!rem&&js.some(function(j){return j&&(j.stage==='removed'||j.stage==='discipline');}))rem=p;
      });
      var t={};
      function mk(n,st){ try{var r=HX_NOTICE.buildNpcNotice(n,st); return r?{title:r.title,body:r.body,stamp:r.stampText,secret:r.secret}:null;}catch(e){return {err:String(e)};} }
      if(conv)t.conv=mk(conv,'convicted'); if(jail)t.jail=mk(jail,'jailed'); if(rel)t.rel=mk(rel,'released'); if(rem)t.rem=mk(rem,'removed');
      var subj=null; if(jail){var fs=HX_NOTICE.forSubject(jail.id); subj={n:fs.length,html:fs.length?HX_NOTICE.noticeHtml(fs[0],true).slice(0,80):''};}
      /* 旧档补全：把一名 removed 的司法履历削到只剩 调查+免职，清空待办，跑年度维护 */
      var oldId=null,oldPend=0;
      Object.keys(A.people).forEach(function(id){
        var r=A.people[id]; if(oldId)return;
        if(r.status==='removed'&&r.alive!==false&&r.judicial&&r.judicial.some(function(x){return x.stage==='removed';})){
          r.judicial=r.judicial.filter(function(x){return x.stage==='investigate'||x.stage==='removed';});
          oldId=id;
        }
      });
      if(oldId){
        A.pending=(A.pending||[]).filter(function(x){return x.id!==oldId;});
        HX.worldArc.annual(G);
        oldPend=(HX.worldArc._pending(G)||[]).filter(function(x){return x.id===oldId;}).length;
      }
      return {nst:nst, ns:ns, t:t, subj:subj, oldId:!!oldId, oldPend:oldPend};
    });
  })()`);
  chk("NOTICE 判刑/服刑/释放三个阶段都有正式通报（不再只有调查与撤职）", (nt.ns.investigate || 0) >= 1 && (nt.ns.removed || 0) >= 1 && (nt.ns.convicted || 0) >= 1 && (nt.ns.jailed || 0) >= 1 && (nt.ns.released || 0) >= 1, nt.ns);
  chk("NOTICE 判决通报写一审宣判与刑期、服刑通报写交付执行、释放通报写刑满释放", nt.t.conv && /一审/.test(nt.t.conv.title) && /判处有期徒刑\d+年/.test(nt.t.conv.body) && /尚未生效/.test(nt.t.conv.body)
    && nt.t.jail && /交付执行/.test(nt.t.jail.title) && nt.t.rel && /刑满释放/.test(nt.t.rel.title), { conv: nt.t.conv && nt.t.conv.title, jail: nt.t.jail && nt.t.jail.title, rel: nt.t.rel && nt.t.rel.title });
  chk("NOTICE 档案可列出个人在册通报（forSubject + noticeHtml）", nt.subj && nt.subj.n >= 1 && /nt-doc/.test(nt.subj.html), nt.subj);
  chk("BACKFILL 旧档「已查处但只有调查+免职」的人，年度维护会接上后续司法流程", nt.oldId === true && nt.oldPend >= 1, { oldId: nt.oldId, oldPend: nt.oldPend });

  // ---------- C. 真实页面：档案区展示通报、名录十个岗位 ----------
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){openScreen('worldarc');return true;})()");
  await page.waitFor("document.querySelector('.wa-wrap')");
  await sleep(300);
  const ui = await page.eval(`(function(){
    var p=G.world.npcs.filter(function(x){return x.alive&&!x.hist&&x.tier==='county';})[0]||G.world.npcs.filter(function(x){return x.alive&&!x.hist;})[0];
    p.probity=0.2;p.risk=82;
    HX.worldArc.ensure(G);HX.worldArc.syncNpc(p,G);
    HX.worldArc.judicial(p.id,'investigate');
    HX_NOTICE.sweep();
    HX.worldArc.judicial(p.id,'removed',{silent:true});
    HX_NOTICE.sweep();
    HX.worldArc.judicial(p.id,'transfer_justice',{crime:'受贿罪',years:6});
    HX.worldArc.judicial(p.id,'sue',{crime:'受贿罪',years:6,silent:true});
    HX.worldArc.judicial(p.id,'trial',{crime:'受贿罪',years:6,silent:true});
    HX.worldArc.judicial(p.id,'convicted',{crime:'受贿罪',years:6});
    HX_NOTICE.sweep();
    HX.worldArc.view(p.id);
    var wrap=document.querySelector('.wa-wrap');
    var txt=wrap?wrap.textContent:'';
    var hasSec=txt.indexOf('纪律通报')>=0;
    var hasConv=txt.indexOf('一审宣判')>=0&&txt.indexOf('有期徒刑6年')>=0;
    var hasJud=txt.indexOf('司法与审查履历')>=0&&txt.indexOf('移送司法')>=0;
    var newsN=(G.news.items||[]).filter(function(n){return n&&/^case:/.test(n.eventKey||'');}).length;
    var newsOk=(G.news.items||[]).filter(function(n){return n&&/^case:/.test(n.eventKey||'');}).every(function(n){return n.cat==='legal'&&/通报|宣判|释放/.test(n.title);});
    var cj=(G.news.items||[]).filter(function(n){return n&&/:convicted:/.test(n.eventKey||'')&&n.sub;})[0];
    var convTxt=cj?(cj.title+' '+cj.sub+' '+(cj.body||[]).join(' ')):'';
    var convFine=!!cj&&/判处有期徒刑6年/.test(convTxt)&&/尚未生效/.test(convTxt)&&/上诉/.test(convTxt);
    var iv=(G.news.items||[]).filter(function(n){return n&&/:investigate:/.test(n.eventKey||'')&&n.sub;})[0];
    var invFine=!!iv&&/接受纪律审查和监察调查/.test(iv.title)&&!/受贿罪|判处/.test(iv.title+' '+iv.sub+' '+(iv.body||[]).join(' '));
    /* 名录：省→市 十个真实岗位 */
    HX.worldArc.setTab('roster');
    var key=(MAP_REGIONS&&MAP_REGIONS[0]&&MAP_REGIONS[0].k)||'';
    HX.worldArc.pickRoster(0,key);
    var city=(genLocalEcon(key).cities||[])[0];
    HX.worldArc.pickRoster(1,city.n);
    var st=document.querySelector('.wa-wrap');
    var rows=st?st.querySelectorAll('.wa-rowfoot').length:0;
    var rt=st?st.textContent:'';
    var okPosts=['市委副书记','纪委书记','组织部长','政法委书记','常务副市长','财政局长','公安局长'].every(function(t){return rt.indexOf(t)>=0;});
    var noFake=rt.indexOf('发展事务负责人')<0&&rt.indexOf('公共服务负责人')<0&&rt.indexOf('民生事务负责人')<0;
    return {hasSec:hasSec,hasConv:hasConv,hasJud:hasJud,newsN:newsN,newsOk:newsOk,convFine:convFine,invFine:invFine,rows:rows,okPosts:okPosts,noFake:noFake,id:p.id};
  })()`);
  chk("UI 人物档案内嵌「纪律通报」节，含一审宣判与刑期；司法履历含移送司法", ui.hasSec === true && ui.hasConv === true && ui.hasJud === true, ui);
  chk("UI 案件报道进入新闻库为法治稿且标题含通报/宣判", ui.newsN >= 3 && ui.newsOk === true, { newsN: ui.newsN, newsOk: ui.newsOk });
  chk("UI 新发判决稿写「有期徒刑6年 / 尚未生效 / 可上诉」；调查稿不预设罪名", ui.convFine === true && ui.invFine === true, { convFine: ui.convFine, invFine: ui.invFine });
  chk("ROSTER 全国干部名录：地级市一屏十个岗位且为真实职务名（无占位职务）", ui.rows === 10 && ui.okPosts === true && ui.noFake === true, { rows: ui.rows, okPosts: ui.okPosts, noFake: ui.noFake });

  // 存读档：pending 携带罪名与刑期不丢
  const sv = await page.eval(`(function(){
    var id=null; Object.keys(HX.worldArc.ensure(G).people).forEach(function(k){if(!id){var r=HX.worldArc.ensure(G).people[k];if(r.judicial&&r.judicial.length)id=k;}});
    var before=(HX.worldArc._pending(G)||[]).length;
    var raw=JSON.stringify(G.worldArc);
    var obj=JSON.parse(raw);
    var back=obj.q||[];
    return {before:before, packed:back.length, keep:back.every(function(x){return x&&x.id&&x.stage;})};
  })()`);
  chk("SAVE 待办司法流程随存档保留（编号+阶段不丢）", sv.keep === true, sv);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("CASE116 FAILED " + bad) : "CASE116 ALL OK");
  return true;
}
