import React, {useEffect,useState} from 'react';
import {directFormat} from './direct';
import {Player} from './upscale';

export default function DirectPlayer({url, onSwitch, ...props}) {
  const [src,setSrc]=useState(url);
  const [error,setError]=useState('');
  useEffect(()=>()=>{if(src?.startsWith('blob:')) URL.revokeObjectURL(src);},[src]);
  return <>
    {src ? <Player key={src} src={src} {...props}/> :
      <form className="nero-direct" onSubmit={event=>{
        event.preventDefault();
        const link=event.currentTarget.elements.link.value.trim();
        if(!directFormat(link)) return setError('Use um link HTTPS direto para MP4, M4V, WebM ou M3U8.');
        setError('');
        setSrc(link);
      }}>
        <strong>Nero Player</strong>
        <span>Abra um vídeo seu ou uma transmissão autorizada para este título. A fonte fica nesta sessão.</span>
        <label>Arquivo do aparelho<input type="file" accept="video/mp4,video/webm,.m4v" onChange={event=>{
          const file=event.target.files?.[0];
          if(file) {setError('');setSrc(URL.createObjectURL(file));}
        }}/></label>
        <label>Link direto<input name="link" type="url" required placeholder="https://…/video.m3u8" autoComplete="off"/></label>
        <button className="primary-btn">Abrir link</button>
        {error && <span role="alert">{error}</span>}
      </form>}
    <div className="nero-pills">
      {src && <button onClick={()=>setSrc('')}>Abrir outro vídeo</button>}
      {onSwitch && <button onClick={onSwitch}>Trocar servidor</button>}
    </div>
  </>;
}
