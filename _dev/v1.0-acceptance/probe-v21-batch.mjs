const BASE=process.env.HX_BASE||"http://127.0.0.1:8780/index.html";
export default async function(page){
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  const R=await page.eval(`(function(){try{
    startGame('county',777001,'P06'); G.queue=[]; G.screen=null;
    var out={fn:typeof paceAutoMeeting};
    setPace('full'); G.month=2; G.sched.cur=0; G.lastMeetMo=0;
    var n=0,meets=0;
    for(var i=0;i<24;i++){
      G.energy=100; G.month=2; G.sched.cur=0; G.lastMeetMo=0;
      if(meetingDue()){ var r=paceAutoMeeting(); if(r)meets++; }
    }
    out.month2=G.month; out.cur=G.sched.cur; out.day=curTimeType();
    out.meets=meets;
    setPace('fine'); G.energy=100; G.lastMeetMo=0;
    out.fineAuto=(typeof paceAutoMeeting==='function')?paceAutoMeeting():null;
    out.fineMeetDue=meetingDue();
    return out;
  }catch(e){return {err:String(e)};}})()`);
  console.log("RES "+JSON.stringify(R));
}
