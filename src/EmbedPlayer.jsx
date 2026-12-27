import React, { useEffect, useRef, useState } from 'react';

export function EmbedPlayer({src,title,onFailure}){
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const loaded=useRef(false);
  const loadTimer=useRef(null);
  useEffect(()=>{
    loadTimer.current=setTimeout(()=>setLoading(false),15000);
    return ()=>clearTimeout(loadTimer.current);
  },[src]);
  return <section className="embed-player" aria-label={'Player de '+title}>
    <div className="embed-player-screen">
        <iframe
          key={src}
          src={src}
          title={`Player ${title}`}
          sandbox="allow-scripts allow-same-origin allow-presentation"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          webkitallowfullscreen="true"
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => { loaded.current = true; if (loadTimer.current) window.clearTimeout(loadTimer.current); setLoading(false); setLoadError(false);  }}
          onError={() => { loaded.current = true; if (loadTimer.current) window.clearTimeout(loadTimer.current); setLoading(false);  setLoadError(true); onFailure?.(); }}
        />
        {loading && <div className="embed-player-loading"><span className="embed-spinner"/><b>Conectando ao servidor</b><small>Preparando o player de vídeo…</small></div>}
        {loadError && <div className="embed-player-error">Não foi possível abrir este player. Escolha outra fonte.</div>}
    </div>
  </section>;
}
