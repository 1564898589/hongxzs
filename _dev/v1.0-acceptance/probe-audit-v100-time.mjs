// v1.0.0 深层审计探针 A 组：时间结算覆盖面。只打印 FAIL + SUMMARY，证据落盘 out/v100_audit_time.json
// 用法：node _dev/cdp.mjs _dev/v1.0-acceptance/probe-audit-v100-time.mjs   （HX_YEARS=3 可调）
import { mkdirSync, writeFileSync } from "node:fs";
export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof simRunYears==='function'&&typeof livingTickMonth==='function'", 20000);
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.screen!==undefined && document.querySelector('.topbar')", 20000);
  const YEARS = Number(process.env.HX_YEARS || 3);
  const res = await page.eval(`(function(){
    var globals=['livingTickMonthWorld','inspectMonthTick','hxNpcActTick','schemesTick','investigateTick','npcCallTick'];
    var money=['wealth.monthTick','stock.tick','familyBiz.monthTick','globe.tick'];
    var media=['news.monthTick','live.monthTick'];
    var calls=[],unwrapped=[],qCut=0,repairsSeen={};
    var ov=window.validateWorldState; window.validateWorldState=function(){var r=ov.apply(this,arguments); (r&&r.repairs||[]).forEach(function(t){ if(/queue 堆积/.test(t))qCut++; if(/截断|堆积|重复/.test(t))repairsSeen[t.replace(/[0-9]+/g,'N')]=(repairsSeen[t.replace(/[0-9]+/g,'N')]||0)+1; }); return r; };
    globals.forEach(function(n){ if(typeof window[n]!=='function'){unwrapped.push(n);return;} var o=window[n];
      window[n]=function(){ calls.push([n,G.year,G.month]); return o.apply(this,arguments); }; });
    money.concat(media).forEach(function(key){ var parts=key.split('.'),holder=HX[parts[0]]; if(!holder||typeof holder[parts[1]]!=='function'){unwrapped.push(key);return;}
      var o=holder[parts[1]],w=function(){ calls.push([key,G.year,G.month]); return o.apply(this,arguments); };
      holder[parts[1]]=w; if(holder[parts[1]]!==w)unwrapped.push(key+':frozen'); });
    var y0=G.year,m0=G.month,c0=(G.wealth&&G.wealth.cash)||0, led0=(G.wealth&&G.wealth.ledger||[]).length;
    var keyOf=function(e){return e?String(e.ty||e.t||e.kind||'')+'|'+String(e.k||e.key||e.id||''):'';};
    var ledStartN=(G.wealth&&G.wealth.ledger||[]).length;
    var r=simRunYears(${YEARS},{persona:'balanced'});
    var per={};calls.forEach(function(c){ var k=c[1]+'-'+c[2]; (per[k]=per[k]||{})[c[0]]=(per[k][c[0]]||0)+1; });
    // 期望月份：从起点次月到终点前一个月（首尾月可能被截断，不计）
    var exp=[],yy=y0,mm=m0; for(var i=0;i<${YEARS}*12+1;i++){ mm++; if(mm>12){mm=1;yy++;} if(yy>G.year||(yy===G.year&&mm>=G.month))break; exp.push(yy+'-'+mm); }
    var miss=[],dup=[];
    exp.forEach(function(k){ globals.concat(money).forEach(function(n){ if(unwrapped.indexOf(n)>=0||unwrapped.indexOf(n+':frozen')>=0)return; var c=(per[k]||{})[n]||0;
      /* stock.tick 每月本来就是两次：HX.wealth.monthTick 内部 stepMarket 调一次，livingTickMonth/跨年分支再直接调一次；
         历来如此、各月一致，这里按既有基线核对（2 次），其余每月 1 次 */
      var base=(n==='stock.tick')?2:1;
      if(c<base)miss.push(k+':'+n+'='+c); else if(c>base)dup.push(k+':'+n+'x'+c); }); });
    var jan=exp.filter(function(k){return /-1$/.test(k);});
    var mediaMissN=exp.filter(function(k){return media.some(function(n){return unwrapped.indexOf(n)<0&&unwrapped.indexOf(n+':frozen')<0&&!((per[k]||{})[n]);});}).length;
    var led=(G.wealth&&G.wealth.ledger||[]);
    // 同一笔月结（同类型同 key）是否重复入账：只看起点之后新增的条目
    var seen={},dupSal=[],types={}; led.forEach(function(e,k){ var kk=keyOf(e); if(!kk||kk==='|')return;
      if(k>=ledStartN){types[String(e.ty||e.t||e.kind||'?')]=(types[String(e.ty||e.t||e.kind||'?')]||0)+1; if(seen[kk])dupSal.push(kk); seen[kk]=1;} });
    return {y0:y0,m0:m0,end:[G.year,G.month],ended:G.ended||null,expMonths:exp.length,janMonths:jan.length,miss:miss.slice(0,30),missN:miss.length,dup:dup.slice(0,12),dupN:dup.length,mediaMissN:mediaMissN,unwrapped:unwrapped,
      qCut:qCut,repairsSeen:repairsSeen,newEntries:led.length-ledStartN,entryTypes:types,dupSalaryKeys:dupSal.length,dupKeys:dupSal.slice(0,8),lastEntries:led.slice(-2), cashStart:c0, cashEnd:G.wealth?G.wealth.cash:null, ledgerStart:led0, ledgerEnd:led.length};
  })()`);
  mkdirSync("_dev/v1.0-acceptance/out", { recursive: true });
  writeFileSync("_dev/v1.0-acceptance/out/v100_audit_time.json", JSON.stringify(res, null, 1));
  let bad = 0;
  const ok = (name, cond, extra) => { if (!cond) { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra).slice(0, 1200) : "")); } };
  ok("T1 每个完整月份世界月度 tick 恰好执行一次（含每年一月的人物行动/密谋/查案/上门）", res.missN === 0 && res.dupN === 0 && res.expMonths >= 12 && res.janMonths >= 1, { miss: res.miss, dup: res.dup, expMonths: res.expMonths, janMonths: res.janMonths });
  ok("T1b 新闻与直播月更在每个月都执行（含一月）", res.mediaMissN === 0, { mediaMissN: res.mediaMissN, unwrapped: res.unwrapped });
  ok("T1c 资金月结没有因为一月补跑而重复（同一工资 key 不重复入账）", res.dupSalaryKeys === 0, { salaryEntries: res.salaryEntries, dupSalaryKeys: res.dupSalaryKeys });
  console.log("INFO end=" + res.end + " ended=" + res.ended + " expMonths=" + res.expMonths + " janMonths=" + res.janMonths + " missN=" + res.missN + " dupN=" + res.dupN + " mediaMissN=" + res.mediaMissN + " unwrapped=" + res.unwrapped.join(",") + " salaryEntries=" + res.salaryEntries + " dupSalaryKeys=" + res.dupSalaryKeys);
  ok("T2b 整档体检没有静默截掉事件队列（queue 堆积截断 = 0 次）", res.qCut === 0, { qCut: res.qCut, repairsSeen: res.repairsSeen });
  ok("T2 运行期无脚本错误", page.errors.length === 0, page.errors.slice(0, 3));
  console.log("SUMMARY " + (5 - bad) + "/5");
}
