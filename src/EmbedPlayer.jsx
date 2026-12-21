import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, RefreshCw, Clapperboard, Expand, Shrink } from 'lucide-react';

import { playerSandbox } from './sources';

/**
 * Player shell for third-party embeds.
 * The shell improves the viewing experience but intentionally does not pretend
 * to control resolution or playback state inside a cross-origin iframe.
 */
export function EmbedPlayer({ sourceId, src, title, subtitle, onFailure, serverName = 'Player externo' }) {
  const shell = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadId, setReloadId] = useState(0);
  const [cinema, setCinema] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const loadTimer = useRef(null);
  const loaded = useRef(false);

  useEffect(() => {
    const ua = window.navigator?.userAgent || '';
    setIsIOS(/iPad|iPhone|iPod/.test(ua) || (window.navigator?.platform === 'MacIntel' && window.navigator?.maxTouchPoints > 1));
  }, []);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === shell.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    setSlowHint(false);
    loaded.current = false;
    if (loadTimer.current) window.clearTimeout(loadTimer.current);
    loadTimer.current = window.setTimeout(() => {
      // Uma página externa pode não enviar onLoad em alguns navegadores de TV.
      // Liberamos a camada escura sem afirmar que o vídeo está reproduzindo.
      if (!loaded.current) {
        setLoading(false);
        setSlowHint(true);
      }
    }, 15000);
    return () => { if (loadTimer.current) window.clearTimeout(loadTimer.current); };
  }, [src, reloadId]);

  async function toggleFullscreen() {
    if (!shell.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.current.requestFullscreen?.();
    } catch {
      // Alguns navegadores bloqueiam tela cheia fora de uma interação permitida.
    }
  }

  function reloadPlayer() {
    setLoading(true);
    setLoadError(false);
    setReloadId(value => value + 1);
  }

  return (
    <section className={`embed-player ${cinema ? 'is-cinema' : ''}`} ref={shell} aria-label={`Player de ${title}`}>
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
          <button type="button" onClick={reloadPlayer} title="Recarregar player"><RefreshCw size={16}/><span>Recarregar</span></button>
          <button type="button" onClick={toggleFullscreen} title={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}>
            {fullscreen ? <Minimize size={16}/> : <Maximize size={16}/>}<span>{fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}</span>
          </button>
        </div>
      </div>
      <div className="embed-player-screen">
        <iframe
          key={`${src}-${reloadId}`}
          src={src}
          title={`Player ${title}`}
          sandbox={playerSandbox(sourceId, src)}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          webkitallowfullscreen="true"
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => { loaded.current = true; if (loadTimer.current) window.clearTimeout(loadTimer.current); setLoading(false); setLoadError(false); setSlowHint(false); }}
          onError={() => { loaded.current = true; if (loadTimer.current) window.clearTimeout(loadTimer.current); setLoading(false); setSlowHint(false); setLoadError(true); onFailure?.(); }}
        />
        {loading && <div className="embed-player-loading"><span className="embed-spinner"/><b>Conectando ao servidor</b><small>Preparando o player de vídeo…</small></div>}
        {loadError && <div className="embed-player-error"><b>Não foi possível carregar o player.</b><small>Verifique sua conexão ou tente recarregar. A fonte externa também pode estar indisponível.</small><button type="button" onClick={reloadPlayer}><RefreshCw size={14}/> Tentar novamente</button></div>}
      </div>
      <div className="embed-player-footer">
        <span><i className="embed-live-dot"/> {loadError?'Falha na fonte':loading?'Conectando…':slowHint?'Aguardando resposta':'Página carregada'}</span>
        <button type="button" className="secondary-btn" onClick={onFailure}>Trocar fonte</button>
        <span>{slowHint ? (isIOS ? 'O player demorou a responder. Se continuar preto no iPhone, a fonte externa precisa confirmar compatibilidade com Safari/WebKit.' : 'O servidor ainda pode estar carregando. Use Recarregar se o vídeo não aparecer.') : 'Ajuste a resolução nos controles do próprio vídeo, quando disponível.'}</span>
      </div>
    </section>
  );
}
