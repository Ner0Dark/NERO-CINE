import React,{useRef,useEffect,useState} from 'react';
import {signatureCanvas} from './signature';
import soundtrack from './signature.mp3';

export function Signature(){
  const [visible,show]=useState(()=>!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches&&!location.hash.includes('access_token'));
  const surface=useRef(null);
  useEffect(()=>{
    if(!visible)return;
    const scene=signatureCanvas(surface.current);
    const sound=new Audio(soundtrack);
    sound.volume=.55;
    let stopped=false,frame,blocked=false,start=performance.now();
    const finish=()=>{stopped=true;sound.pause();show(false)};
    const tick=now=>{
      if(stopped)return;
      const elapsed=Math.max(0,(now-start)/1000);
      scene.render(Math.min(3.6,elapsed));
      if(elapsed>=3.6){finish();return}
      frame=requestAnimationFrame(tick);
    };
    function play(){
      blocked=false;
      sound.play()?.then(()=>{
        if(!stopped)start=performance.now()-sound.currentTime*1000;
      }).catch(error=>{blocked=error.name==='NotAllowedError'});
    }
    // Se o navegador exigir um gesto, retoma no ponto atual sem repetir a abertura.
    function resume(){
      if(!blocked||stopped)return;
      const elapsed=(performance.now()-start)/1000;
      if(elapsed>=3.4)return;
      sound.currentTime=elapsed;
      play();
    }
    function key(event){
      if(event.key==='Escape'||event.keyCode===461){event.preventDefault();event.stopPropagation();finish();return}
      resume();
      if(event.key==='Enter'||event.key===' '||event.key?.startsWith('Arrow')||event.key==='Tab'){
        event.preventDefault();event.stopPropagation();
      }
    }
    const hide=()=>{if(document.hidden)finish()};
    play();frame=requestAnimationFrame(tick);
    window.addEventListener('resize',scene.resize);
    window.addEventListener('keydown',key,true);
    window.addEventListener('click',resume,true);
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      stopped=true;cancelAnimationFrame(frame);sound.pause();
      window.removeEventListener('resize',scene.resize);
      window.removeEventListener('keydown',key,true);
      window.removeEventListener('click',resume,true);
      document.removeEventListener('visibilitychange',hide);
    };
  },[visible]);
  if(!visible)return null;
  return <div className="nero-signature">
    <canvas ref={surface} aria-label="Abertura Nero Cine"/>
  </div>
}
