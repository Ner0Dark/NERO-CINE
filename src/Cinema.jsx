import React,{useEffect,useRef,useState} from 'react';
import {Award,Heart,Film,Clapperboard} from 'lucide-react';

export function useAccent(src){
  const [accent,setAccent]=useState('');
  useEffect(()=>{
    setAccent('');
    if(!src || !src.startsWith('https://image.tmdb.org/'))return;
    const image=new Image();
    image.crossOrigin='anonymous';
    image.onload=()=>{
      try {
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=16;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0,16,16);
        const pixels=ctx.getImageData(0,0,16,16).data;
        let best=0;
        let color='';
        for(let i=0;i<pixels.length;i+=4){
          const rgb=[pixels[i],pixels[i+1],pixels[i+2]];
          const max=Math.max(...rgb);
          const score=(max-Math.min(...rgb))*(1-Math.abs(max-180)/300);
          if(score>best && score>40){
            best=score;
            color=rgb.join(',');
          }
        }
        setAccent(color);
      } catch { /* Mantém o roxo do tema quando a imagem não permite leitura. */ }
    };
    image.src=src.replace('/w1280/','/w780/');
    return ()=>{image.onload=null};
  },[src]);
  return accent?{'--film':accent}:undefined;
}

export function Preview({clip}){
  const frame=useRef(null);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    const origin='https://www.youtube-nocookie.com';
    let reveal;
    function listen(event){
      if(event.origin!==origin || event.source!==frame.current?.contentWindow)return;
      try {
        const data=JSON.parse(event.data);
        const state=data.info?.playerState;
        if(state===undefined)return;
        clearInterval(timer);
        if(state===1){
          if(!reveal)reveal=setTimeout(()=>setPlaying(true),1800);
        }else{
          clearTimeout(reveal);
          reveal=null;
          setPlaying(false);
        }
      } catch {}
    }
    window.addEventListener('message',listen);
    const timer=setInterval(()=>frame.current?.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'nero'}),origin),800);
    return ()=>{clearTimeout(reveal);clearInterval(timer);window.removeEventListener('message',listen)};
  },[]);
  return <div className={'preview-stage'+(playing?' is-playing':'')}><iframe ref={frame} className="nero-preview" aria-hidden="true" tabIndex={-1} title="Prévia sem som"
    src={'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(clip)+'?enablejsapi=1&autoplay=1&mute=1&controls=0&playsinline=1&origin='+encodeURIComponent(location.origin)} allow="autoplay"/></div>;
}

export function Milestones({history,favorites,collections}){
  const goals=[
    [Film,'Estreia',history.length,1,'título no histórico'],
    [Heart,'Curadoria',favorites.length,5,'favoritos'],
    [Clapperboard,'Cinéfilo',history.filter(x=>x.completed).length,10,'títulos concluídos'],
    [Award,'Colecionador',collections.length,3,'coleções']
  ];
  return <section className="milestones"><h3>Minhas conquistas</h3><div>{goals.map(([Icon,name,count,target,unit])=>
    <article className={count>=target?'won':''} key={name}><Icon size={22}/><strong>{name}</strong>
      <small>{count>=target?'Conquistado':Math.min(count,target)+' de '+target+' · '+unit}</small>
      <progress aria-label={name} max={target} value={Math.min(count,target)}/>
    </article>)}</div></section>;
}
