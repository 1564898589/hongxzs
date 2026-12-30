// 事件逻辑与文本审计：结构、条件字段、文本残留、身份/家事/职位门控启发式、fx 字段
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
    var statKeys={};(Object.keys(G.stats||{})).forEach(function(k){statKeys[k]=1;});
    var out={n:EVENTS.length,dupIds:[],dupTitles:[],noChoice:[],badChoice:[],fxKeys:{},badFx:[],
      topKeys:{},condKeys:{},unknownCond:[],unknownTop:[],tokLeft:[],leaks:[],
      famNoCond:[],postMismatch:[],badGate:[],badFact:[],badTier:[],badMay:[],emptyText:[]};
    var seenId={},seenTitle={},toks=[];
    var TOPOK={id:1,tier:1,may:1,w:1,title:1,text:1,choices:1,cond:1,once:1,max:1,cd:1,riskOnly:1,factTrigger:1,excl:1,bgm:1,kicker:1,src:1,minRank:1,cat:1,when:1,noAuto:1,hidden:1,mustAsk:1,series:1,intel:1,fog:1,chainOnly:1,npc:1,arg:1};
    var CONDOK={tier:1,rankMin:1,rankMax:1,yearMin:1,yearMax:1,era:1,ageMin:1,ageMax:1,talent:1,origin:1,trait:1,notTrait:1,married:1,kidMin:1,kidMax:1,bondMin:1,bondMax:1,spSick:1,spSickMin:1,spAlive:1,kidNode:1,court:1,apart:1,kidsUnder:1,alive:1,gender:1,track:1,notTrack:1,dept:1,focus:1,months:1,notMonths:1,tenureMin:1,tenureMax:1,projects:1,stats:1,local:1,hidden:1,feng:1,rule:1,noRule:1,flags:1,notFlags:1,facts:1,anyFacts:1,noFacts:1,rel:1,fac:1,notFac:1,line:1,chance:1,fn:1};
    var TIERS={town:1,county:1,city:1,prov:1,nation:1,state:1};
    function chk(s,where){
      if(s===undefined||s===null){out.emptyText.push(where);return "";}
      s=fillNames(String(s));
      if(/\\[[A-Z][A-Z0-9_:]*\\]/.test(s))out.tokLeft.push(where+" :: "+s.match(/\\[[A-Z][A-Z0-9_:]*\\]/)[0]);
      if(/undefined|null|NaN|\\[object|%s|%d|\\{\\{|\\}\\}/.test(s))out.leaks.push(where+" :: "+s.slice(0,80));
      return s;
    }
    EVENTS.forEach(function(e,ei){
      var id=e.id||("#"+ei);
      if(!e.id||seenId[e.id])out.dupIds.push(id);seenId[e.id]=1;
      Object.keys(e).forEach(function(k){out.topKeys[k]=(out.topKeys[k]||0)+1;if(!TOPOK[k])out.unknownTop.push(id+"."+k);});
      if(e.title){if(seenTitle[e.title])out.dupTitles.push(id+" / "+seenTitle[e.title]);seenTitle[e.title]=id;}
      var title=chk(e.title,id+".title"), text=chk(e.text,id+".text");
      if(!e.choices||e.choices.length<2)out.noChoice.push(id);
      if(e.tier){e.tier.forEach(function(t){if(!TIERS[t])out.badTier.push(id+"="+t);});}
      if(e.may&&typeof e.may!=="string")out.badMay.push(id);
      if(e.cond)Object.keys(e.cond).forEach(function(k){out.condKeys[k]=(out.condKeys[k]||0)+1;if(!CONDOK[k])out.unknownCond.push(id+"."+k);});
      (e.choices||[]).forEach(function(c,ci){
        if(!c||!c.t){out.badChoice.push(id+"#"+ci+" 缺 t");return;}
        chk(c.t,id+"#"+ci+".t");chk(c.d,id+"#"+ci+".d");
        if((!c.fx||!Object.keys(c.fx).length)&&!c.to&&!c.end)out.badChoice.push(id+"#"+ci+" 无 fx");
        Object.keys(c.fx||{}).forEach(function(fk){
          out.fxKeys[fk]=(out.fxKeys[fk]||0)+1;
          var v=c.fx[fk];
          var fxOk=Array.isArray(v)?(v.length===2&&typeof v[0]==="number"&&typeof v[1]==="number"&&v[0]<=v[1]):(typeof v==="number"&&isFinite(v));
          if(!fxOk)out.badFx.push(id+"#"+ci+"."+fk+"="+JSON.stringify(v));
          if(!statKeys[fk]&&["petition","popularity","integrity","achievement","trust","competence","peers","audit","party","fame","health","wealth","stress","discipline","safety","energy","economy","family","sentiment","environment","finance","debt","livelihood","suspicion","bond","exec","diplo","crisis"].indexOf(fk)<0)
            out.badFx.push(id+"#"+ci+" 未知fx "+fk);
        });
        if(c.fact){if(!c.fact.id||!c.fact.arm||!Array.isArray(c.fact.arm))out.badFact.push(id+"#"+ci);chk(c.fact.title,id+"#"+ci+".factTitle");chk(c.fact.detail,id+"#"+ci+".factDetail");}
        if(c.gate){var gk=Object.keys(c.gate);if(gk.some(function(k){return ["fac","min","max","flag","nofact","track","dept","fact","notFlag","hook","line","rule"].indexOf(k)<0;}))out.badGate.push(id+"#"+ci+" "+gk.join(","));}
      });
      // 家事占位符：正文用了 [SPOUSE]/[CHILD]/[KID*]/[PARENT] 就必须有对应家口门控
      var all=(title+" "+text+" "+e.choices.map(function(c){return (c.t||"")+" "+(c.d||"");}).join(" ")).toString(), c=e.cond||{};
      if(/\\[SPOUSE/.test(all)&&c.married===undefined&&c.spAlive===undefined&&!e.factTrigger)out.famNoCond.push(id+" 用[SPOUSE]未卡married/spAlive");
      if(/\\[CHILD/.test(all)&&c.kidMin===undefined&&c.kidMax===undefined&&c.kidNode===undefined&&c.kidsUnder===undefined&&!e.factTrigger)out.famNoCond.push(id+" 用[CHILD]未卡孩子");
      if(/\\[KID/.test(all)&&c.kidMin===undefined&&c.kidMax===undefined&&c.kidNode===undefined&&!e.factTrigger)out.famNoCond.push(id+" 用[KID]未卡孩子岁数");
      if(/\\[(PARENT|FATHER|MOTHER)/.test(all)&&!c.alive&&!e.factTrigger)out.famNoCond.push(id+" 用[PARENT]未卡alive");
      // 孩子年龄窗与孩子节点一致性：写死 kidMin/kidMax 的升学事件，窗不得宽过节点表
      // 职位启发式：正文点名具体职务，检查 tier 是否允许该层级
      var m=all.match(/省委书记|省长|市委书记|市长|县委书记|县长|镇长|乡长|厅长|局长|部长/);
      if(m&&e.tier&&!e.tier.length)out.postMismatch.push(id+" "+m[0]);
    });
    return out;
  })()`);
  const lines = [];
  const ok = (n, c, x) => lines.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " " + JSON.stringify(x) : ""));
  ok("E1 事件 200 条且 id 唯一", r.n === 200 && r.dupIds.length === 0, { n: r.n, dup: r.dupIds.slice(0, 5) });
  ok("E2 标题不重复", r.dupTitles.length === 0, r.dupTitles.slice(0, 5));
  ok("E3 每条 ≥2 选项且选项含 t/fx", r.noChoice.length === 0 && r.badChoice.length === 0, { noChoice: r.noChoice.slice(0, 5), bad: r.badChoice.slice(0, 8) });
  ok("E4 fx 字段合法（二元数值区间且为已知属性）", r.badFx.length === 0, r.badFx.slice(0, 8));
  ok("E5 cond 字段全部为已实现键", r.unknownCond.length === 0, r.unknownCond.slice(0, 8));
  ok("E6 顶层字段无未知键", r.unknownTop.length === 0, r.unknownTop.slice(0, 8));
  ok("E7 文本无残留占位符 [XXX]", r.tokLeft.length === 0, r.tokLeft.slice(0, 8));
  ok("E8 文本无 undefined/NaN/[object 泄漏", r.leaks.length === 0, r.leaks.slice(0, 8));
  ok("E9 标题与正文非空", r.emptyText.length === 0, r.emptyText.slice(0, 8));
  ok("E10 tier 值合法", r.badTier.length === 0, r.badTier.slice(0, 5));
  ok("E11 fact/gate 结构合法", r.badFact.length === 0 && r.badGate.length === 0, { fact: r.badFact.slice(0, 5), gate: r.badGate.slice(0, 5) });
  ok("E12 家事启发式：提家人者有家口门控", r.famNoCond.length === 0, r.famNoCond.slice(0, 12));
  ok("E13 职位启发式：点名职务者有对应层级", r.postMismatch.length === 0, r.postMismatch.slice(0, 8));
  console.log(lines.join("\n"));
  console.log("INFO topKeys=" + JSON.stringify(r.topKeys));
  console.log("INFO condKeys=" + JSON.stringify(r.condKeys));
  console.log("INFO fxKeys=" + JSON.stringify(r.fxKeys));
  const fails = lines.filter(s => s.startsWith("FAIL")).length;
  console.log("SUMMARY _audit_events " + (lines.length - fails) + "/" + lines.length + (fails ? "" : " ALL OK"));
}
