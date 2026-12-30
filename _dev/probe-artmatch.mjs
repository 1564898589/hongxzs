// 1.3.0：事件配图逐条策展（EVENT_SCENE 优先于关键词规则）+ 商品图专图去重
import fs from "fs";
import crypto from "crypto";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const ROOT = process.cwd();
const out = [];
function ok(name, cond, extra) { out.push((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? " " + JSON.stringify(extra) : "")); return cond; }
export default async function (page) {
  await page.goto(BASE);
  await page.waitFor("document.readyState==='complete'", 30000);
  await page.eval("(function(){try{localStorage.clear();return 1}catch(e){return 0}})()");
  await page.goto(BASE);
  await page.waitFor("typeof startGame==='function'", 30000);
  const r = await page.eval(`(function(){
    window.confirm=function(){return true;};
    startGame('county',515007,'P06');
    var A=HX.assets, rows=[], bad=[], missing=[], lib=HX.assets&&HX.assets.lib?null:null;
    EVENTS.forEach(function(e){
      var exp=(A.eventScene&&A.eventScene[e.id])||null, got=A.forEvent(e);
      rows.push({id:e.id,exp:exp,got:got});
      if(!exp)missing.push(e.id);
      else if(got!==exp)bad.push({id:e.id,exp:exp,got:got});
    });
    var extra=Object.keys(A.eventScene||{}).filter(function(k){return !EVENTS.some(function(e){return e.id===k;});});
    var tips=[A.forEvent({id:"",title:"办理回执",text:"他没有答应",kicker:"回执"}),A.forEvent({id:"",title:"全市经济工作会议",text:"部署明年经济工作",kicker:"news"}),A.forEvent({id:"",title:"记者要专访",text:"省报记者来访",kicker:"news"})];
    var imgErr=[]; 
    return {n:EVENTS.length, rows:rows, bad:bad, missing:missing, extra:extra, tips:tips, imgErr:imgErr,
      hasBanquet:!!(HX.assets.lib&&0)};
  })()`);
  ok("A1 EVENT_SCENE 覆盖全部事件（" + r.n + " 条）", r.missing.length === 0 && r.n === 200, r.missing.slice(0, 5));
  ok("A2 每条事件 forEvent 命中策展表且与表一致", r.bad.length === 0, r.bad.slice(0, 5));
  ok("A3 策展表没有多余键", r.extra.length === 0, r.extra.slice(0, 5));
  const missingFiles = [];
  for (const row of r.rows) {
    if (!row.exp) continue;
    const f = "assets/scenes/" + row.exp + ".jpg";
    if (!fs.existsSync(f) || fs.statSync(f).size < 20000) missingFiles.push(row.exp + ":" + row.id);
  }
  ok("A4 策展表指向的每张场景图都在 assets/scenes 且非空", missingFiles.length === 0, missingFiles.slice(0, 5));
  // 抽样核对语义白名单（标题-场景人工策展，防规则回退）
  const spot = {
    "envelope": "banquet-room", "petition_land": "gov-gate", "v_visit_canteen": "canteen",
    "t_humble_kin": "gov-gate", "hc_a2a": "petition-room", "hc_b2": "banquet-room", "hc_b3": "bid-room",
    "fac_st_dev_3": "audit-office", "fac_st_stab_2": "ev-accident", "family_child": "school",
    "health_check": "medical-care", "child_career": "v9-ev-home", "inspection": "dept-discipline",
    "discipline_talk": "discipline-talk-room", "rl_disc_talk": "discipline-talk-room",
    "old_case": "audit-office", "nat_audit": "audit-office", "ch_land_replay": "audit-office",
    "fac_st_prag_3": "audit-office", "o_ent_who": "bid-room", "fm_kid_gao": "exam-gate",
    "tour_heritage_repair": "heritage-house"
  };
  const spotBad = [];
  for (const row of r.rows) if (spot[row.id] && row.got !== spot[row.id]) spotBad.push(row.id + "=" + row.got);
  ok("A5 抽样 22 条典型事件与现场语义吻合", spotBad.length === 0, spotBad);
  ok("A6 非事件卡（回执/动态新闻）仍走规则链并落到有效场景", r.tips.every(x => /^[a-z0-9-]+$/.test(x)), r.tips);
  // 两张新场景登记
  const lib = fs.readFileSync("index.html", "utf8");
  const newScenes = ["banquet-room", "gov-gate", "petition-room", "discipline-talk-room", "audit-office", "bid-room", "canteen", "exam-gate", "heritage-house"];
  const libMissing = newScenes.filter(id => !(new RegExp('id:"' + id + '"[^}]*cat:"event"').test(lib)));
  ok("A7 九张新场景全部登记进 HX_SCENE_LIB", libMissing.length === 0, libMissing);
  // 商品图：52 张新图全部专图、md5 唯一、非空
  const goods = await page.eval(`(function(){
    return (typeof HX!=='undefined'&&HX.items&&HX.items.GOODS)?HX.items.GOODS.map(function(g){return {sku:g.sku,era:g.era,reuse:!!g.reuseImg};}):[];
  })()`);
  ok("B1 79 款商品已无 reuseImg 标记", goods.length >= 79 && goods.every(g => !g.reuse), goods.filter(g => g.reuse).length);
  const hashes = new Map(), dup = [], small = [];
  for (const g of goods) {
    const f = "assets/items/" + g.sku + ".jpg";
    if (!fs.existsSync(f)) { small.push(g.sku + ":missing"); continue; }
    const buf = fs.readFileSync(f);
    if (buf.length < 20000) small.push(g.sku + ":" + buf.length);
    const h = crypto.createHash("md5").update(buf).digest("hex");
    if (hashes.has(h)) dup.push(g.sku + "=" + hashes.get(h)); else hashes.set(h, g.sku);
  }
  ok("B2 全部商品图文件存在且非空（" + goods.length + " 款）", small.length === 0, small.slice(0, 5));
  ok("B3 全部商品图互不重复（md5 唯一）", dup.length === 0, dup.slice(0, 5));
  const fails = out.filter(x => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log("SUMMARY probe-artmatch " + (out.length - fails.length) + "/" + out.length + (fails.length ? " FAIL" : " ALL OK"));
}
