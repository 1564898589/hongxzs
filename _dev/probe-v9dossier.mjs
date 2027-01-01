// V9 人物完整档案验收：家庭/性格/派系/能力操守/目标/健康/真实评价 + 存档 + UI
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await sleep(500);
  await page.eval(`(function(){ if(G.queue){for(var i=0;i<200&&G.queue.length;i++){try{ if(G.queue[0].event)choose(0); else G.queue.shift(); }catch(e){G.queue.shift();}}} render(); return true; })()`);

  const st = await page.eval(`(function(){
    if(!HX.dossier)return {err:'no dossier'};
    var r=HX.dossier.selfTest(G);
    var npcs=G.world.npcs;
    var a=null,b=null;
    for(var i=0;i<npcs.length;i++){var n=npcs[i];if(!n)continue;if(!a)a=n;else if(n.id!==a.id&&!b){b=n;break;}}
    var ka=JSON.stringify(HX.dossier.kinOf(a,G)),ka2=JSON.stringify(HX.dossier.kinOf(a,G));
    var kb=JSON.stringify(HX.dossier.kinOf(b,G));
    var plain=JSON.stringify(G.story.kin).indexOf('function')<0;
    var html=HX.dossier.dossierHtml(a,G);
    var labels=['家庭','性格','派系','能力与操守','目标','健康','他对你的真实评价'].filter(function(x){return html.indexOf(x)>=0;});
    return {ok:r.ok,checked:r.checked,withSpouse:r.withSpouse,withChild:r.withChild,bad:r.bad,stored:r.stored,plain:r.plain,
      deterministic:ka===ka2,distinct:ka!==kb,kinKeys:Object.keys(G.story.kin).length,labels:labels.length,
      sampleA:a.name,sampleKin:HX.dossier.kinOf(a,G), htmlLen:html.length};
  })()`);
  ok("dossier selfTest covers all sampled NPCs with 7 sections", st.ok && st.checked >= 100 && st.bad.length === 0 && st.labels === 7 && st.htmlLen > 200, st);
  ok("kin generated deterministically, distinct per NPC, stored as plain JSON", st.deterministic && st.distinct && st.stored && st.plain && st.kinKeys >= 100, { keys: st.kinKeys, sample: st.sampleKin });

  /* 真实评价随关系/记忆变化，而非固定模板 */
  const ev = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive&&!x.biz;})[0];
    var id=n.id;
    var bak=G.rel[id]?JSON.parse(JSON.stringify(G.rel[id])):null;
    G.rel[id]=G.rel[id]||{like:0,fear:0,trust:30,favor:0,known:1};
    G.rel[id].like=-45; G.rel[id].trust=10; G.rel[id].fear=0; G.rel[id].favor=0;
    var low=HX.dossier.assess(n,G).text;
    G.rel[id].like=45; G.rel[id].trust=70; G.rel[id].fear=0; G.rel[id].favor=20;
    var high=HX.dossier.assess(n,G).text;
    var st=G.story; var had=st.mem[id]; st.mem[id]=[{k:'帮助',t:'那年汛期你替他说了话',y:absYear(),m:1,w:2}];
    var withMem=HX.dossier.assess(n,G).text;
    st.mem[id]=had||[];
    if(bak)G.rel[id]=bak; else delete G.rel[id];
    return {low:low,high:high,withMem:withMem,diff:low!==high,recall:withMem.indexOf('汛期')>=0};
  })()`);
  ok("true evaluation derives from real relation & memory", ev.diff && /存着看法|对你有气/.test(ev.low) && /认你这个人/.test(ev.high) && ev.recall, { low: ev.low.slice(0, 60), high: ev.high.slice(0, 60), mem: ev.withMem.slice(0, 80) });

  /* 人物档案 UI 渲染详档 + 一生履历 + 记忆 */
  const ui = await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.alive&&!x.biz;})[0];
    G.personView=n.id; render();
    return {id:n.id,name:n.name};
  })()`);
  await sleep(400);
  await page.eval("(function(){var d=document.querySelector('.v9-dossier');if(d&&d.scrollIntoView)d.scrollIntoView({block:'center'});return true;})()");
  await sleep(250);
  const dom = await page.eval(`(function(){
    var d=document.querySelector('.v9-dossier');
    var dz=document.querySelector('.dz');
    var r=d?d.getBoundingClientRect():null;
    return {has:!!d,cnt:document.querySelectorAll('.v9-dossier').length,text:d?d.textContent.length:0,
      labels:['家庭','性格','派系','能力与操守','目标','健康','他对你的真实评价'].filter(function(x){return d&&d.textContent.indexOf(x)>=0;}).length,
      inDz:!!(d&&d.closest('.dz')),dzHasDossier:!!(dz&&dz.querySelector('.v9-dossier')),
      rect:r?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}:null};
  })()`);
  await page.shot("_dev/shot-v9dossier.png");
  ok("person dossier UI renders inside person modal with complete archive", dom.has && dom.text > 120 && dom.labels === 7 && dom.inDz && dom.dzHasDossier && dom.rect && dom.rect.h > 80, dom);
  await page.eval("(function(){if(typeof closePerson==='function')closePerson();return true;})()");

  /* 存档往返保留 kin */
  const sv = await page.eval(`(function(){
    try{save();}catch(e){return {err:'save:'+e.message};}
    var raw=localStorage.getItem(slotKey(curSlot()));
    var o=raw?JSON.parse(raw):null;
    if(o&&o.story&&o.story.$hxPack&&typeof inflateSave==="function")o=inflateSave(o);
    var kin=o&&o.story&&o.story.kin;
    var keys=kin?Object.keys(kin).length:0;
    var pure=kin?JSON.stringify(kin).indexOf('function')<0:false;
    return {keys:keys,pure:pure,hasStory:!!(o&&o.story)};
  })()`);
  ok("save keeps kin plain JSON with G.story", sv.keys >= 100 && sv.pure && sv.hasStory, sv);

  ok("no console/runtime errors", page.errors.length === 0, page.errors.slice(0, 4));
  console.log(out.join("\n"));
  const fails = out.filter((x) => x.startsWith("FAIL"));
  console.log("\n" + (fails.length ? "FAILED " + fails.length : "ALL OK") + " / " + out.length + " checks");
  if (fails.length) process.exitCode = 1;
}
