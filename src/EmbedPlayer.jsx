import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, RefreshCw, Clapperboard, Expand, Shrink, ExternalLink } from 'lucide-react';

/**
 * Player shell for third-party embeds.
 * The cross-origin player controls its own video, playback and resolution.
 */
export function EmbedPlayer({ src, title, subtitle, serverName = 'Player externo' }) {
  const shell = useRef(null);
  const loadTimer = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [reloadId, setReloadId] = useState(0);
  const [cinema, setCinema] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const safeSrc = typeof src === 'string' ? src.trim() : '';
  const canOpenSource = /^https?:\/\//i.test(safeSrc);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === shell.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => {
    setLoading(Boolean(canOpenSource));
    setLoadError(!canOpenSource);
    setSlowLoad(false);
    if (loadTimer.current) window.clearTimeout(loadTimer.current);
    if (canOpenSource) {
      // Não deixa a camada de carregamento bloquear o toque no player para sempre.
      loadTimer.current = window.setTimeout(() => {
        setLoading(false);
        setSlowLoad(true);
      }, 15000);
    }
    return () => {
      if (loadTimer.current) window.clearTimeout(loadTimer.current);
    };
  }, [safeSrc, reloadId, canOpenSource]);

  function handleFrameLoad() {
    if (loadTimer.current) window.clearTimeout(loadTimer.current);
    setLoading(false);
    setLoadError(false);
    setSlowLoad(false);
  }

  function handleFrameError() {
    if (loadTimer.current) window.clearTimeout(loadTimer.current);
    setLoading(false);
    setLoadError(true);
    setSlowLoad(false);
  }

  async function toggleFullscreen() {
    if (!shell.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (shell.current.requestFullscreen) await shell.current.requestFullscreen();
      else setCinema(value => !value);
    } catch {
      // Em iOS, a tela cheia pode ser controlada pelo próprio player externo.
      setCinema(value => !value);
    }
  }

  function reloadPlayer() {
    if (!canOpenSource) return;
    setLoading(true);
    setLoadError(false);
    setSlowLoad(false);
    setReloadId(value => value + 1);
  }

  return (
    <section className={`embed-player ${cinema ? 'is-cinema' : ''}`} ref={shell} aria-label={`Player de ${title || 'vídeo'}`}>
      <div className="embed-player-toolbar">
        <div className="embed-player-source">
          <span className="embed-player-icon"><Clapperboard size={16}/></span>
          <span className="embed-player-source-copy">
            <b>{serverName}</b>
            <small>{subtitle || 'Pronto para reproduzir'}</small>
          </span>
        </div>
        <div className="embed-player-actions">
          <button type="button" onClick={() => setCinema(value => !value)} aria-pressed={cinema} title={cinema ? 'Sair do modo cinema' : 'Modo cinema'}>
            {cinema ? <Shrink size={16}/> : <Expand size={16}/>}<span>{cinema ? 'Modo normal' : 'Modo cinema'}</span>
          </button>
          <button type="button" onClick={reloadPlayer} title="Recarregar player" disabled={!canOpenSource}><RefreshCw size={16}/><span>Recarregar</span></button>
          <button type="button" onClick={toggleFullscreen} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}>
            {fullscreen ? <Minimize size={16}/> : <Maximize size={16}/>}<span>{fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}</span>
          </button>
          {canOpenSource && <a className="embed-player-open" href={safeSrc} target="_blank" rel="noopener noreferrer" referrerPolicy="origin" title="Abrir o servidor em uma nova aba">
            <ExternalLink size={16}/><span>Abrir fora</span>
          </a>}
        </div>
      </div>
      <div className="embed-player-screen">
        {canOpenSource && <iframe
          key={`${safeSrc}-${reloadId}`}
          src={safeSrc}
          title={`Player ${title || 'vídeo'}`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture; web-share"
          allowFullScreen
          loading="eager"
          referrerPolicy="origin"
          onLoad={handleFrameLoad}
          onError={handleFrameError}
        />}
        {loading && <div className="embed-player-loading"><span className="embed-spinner"/><b>Conectando ao servidor</b><small>Preparando o player de vídeo…</small></div>}
      </div>
      {(loadError || slowLoad) && <div className="embed-player-status" role="status">
        <div>
          <b>{loadError ? 'Não foi possível carregar o player incorporado.' : 'O servidor está demorando para responder.'}</b>
          <small>{loadError
            ? 'O navegador não conseguiu carregar este endereço dentro da página.'
            : 'No iPhone/iPad, teste abrir o servidor fora do Nero Cine. Quando o player abrir, toque em Reproduzir; o iOS pode bloquear reprodução automática.'}</small>
        </div>
        <div className="embed-player-status-actions">
          {canOpenSource && <a href={safeSrc} target="_blank" rel="noopener noreferrer" referrerPolicy="origin"><ExternalLink size={14}/> Abrir em nova aba</a>}
          <button type="button" onClick={reloadPlayer} disabled={!canOpenSource}><RefreshCw size={14}/> Tentar novamente</button>
        </div>
      </div>}
      <div className="embed-player-footer">
        <span><i className="embed-live-dot"/> Player incorporado</span>
        <span>Se o vídeo não iniciar no iPhone, toque em Reproduzir ou use “Abrir fora”.</span>
      </div>
    </section>
  );
}
