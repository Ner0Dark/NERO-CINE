import {bufferEnd} from './mediaRecovery.js';

export function bufferGoal(width,repeated,remaining){
  return Math.min(remaining,(width>=3000?8:5)+(repeated?5:0));
}

// Wait only after a real underrun. Do not request a second copy of the media.
export function smartBuffer(video,doc=document,clock=window){
  let timer,holding=false,last=-Infinity,played=!video.paused && video.currentTime>0;
  const now=()=>clock.performance.now();
  const ahead=()=>Math.max(0,bufferEnd(video)-video.currentTime);
  function cancel(){
    clock.clearTimeout(timer);timer=null;
    holding=false;
  }
  function playing(){played=true;cancel()}
  function waiting(){
    if(!played||holding||video.paused||video.seeking||video.ended||doc.hidden||
      !Number.isFinite(video.duration)||video.duration-video.currentTime<4||timer!=null)return;
    const at=video.currentTime;
    timer=clock.setTimeout(()=>{
      timer=null;
      if(video.paused||video.seeking||video.ended||doc.hidden||video.currentTime!==at||
         video.readyState>=3||ahead()>=3)return;
      const began=now();
      const goal=bufferGoal(video.videoWidth,began-last<90000,video.duration-at);
      last=began;
      holding=true;
      video.pause();
      function check(){
        if(!holding)return;
        if(!video.paused||video.seeking||video.ended||doc.hidden||video.error){cancel();return}
        if(ahead()>=goal || now()-began>=12000){
          cancel();
          video.play().catch(()=>{});
          return;
        }
        timer=clock.setTimeout(check,400);
      }
      check();
    },1200);
  }
  function hide(){if(doc.hidden)cancel()}
  const events={waiting,playing,play:cancel,seeking:cancel,emptied:cancel,error:cancel,ended:cancel};
  for(const [name,fn] of Object.entries(events))video.addEventListener(name,fn);
  doc.addEventListener('visibilitychange',hide);
  return {
    holding:()=>holding,
    cancel:cancel,
    dispose(){
      cancel();
      for(const [name,fn] of Object.entries(events))video.removeEventListener(name,fn);
      doc.removeEventListener('visibilitychange',hide);
    }
  };
}
