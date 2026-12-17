import React, { useEffect, useMemo, useRef, useState } from 'react';
import './nero-tv.css';
import {
  Radio, Search, Upload, ListVideo, Heart, Play, Pause, Volume2, Maximize,
  Plus, X, Tv, Clock3, CalendarDays, RefreshCw, AlertCircle, ShieldCheck,
  FileVideo, MonitorPlay, ChevronRight, Signal, Trash2, ExternalLink
} from 'lucide-react';

const FAV_KEY = 'nero-tv-favorites-v1';
const HLS_MIME = 'application/vnd.apple.mpegurl';
const REDEFLIX_CHANNELS_URL = 'https://redeflixapi.my/list-channels-ids.json';
const REDEFLIX_ORIGIN = 'https://redeflixapi.my';
let hlsLoaderPromise = null;

function normalizeRedeFlixChannels(payload) {
  const list = Array.isArray(payload && payload.channels) ? payload.channels : [];
  return list.map((item, index) => {
    if (!item || typeof item.name !== 'string' || typeof item.embed !== 'string') return null;
    try {
      const embedUrl = new URL(item.embed);
      const embedParts = embedUrl.pathname.split('/').filter(Boolean);
      if (embedUrl.origin !== REDEFLIX_ORIGIN || embedParts.length !== 2 || embedParts[0] !== 'canal' || !embedParts[1]) return null;
      const slug = embedParts[1];
      let logo = '';
      if (typeof item.logo === 'string' && item.logo.trim()) {
        const logoUrl = new URL(item.logo, REDEFLIX_ORIGIN);
        if (logoUrl.protocol === 'https:' && logoUrl.origin === REDEFLIX_ORIGIN) logo = logoUrl.href;
      }
      return {
        id: `redeflix-${slug}`,
        name: item.name.trim(),
        group: typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'Outros',
        logo,
        tvgId: '',
        tvgName: '',
        embed: embedUrl.href,
        provider: 'RedeFlixAPI',
        sourceType: 'iframe'
      };
    } catch (_) {
      return null;
    }
  }).filter(Boolean);
}

function safeLoad(key, fallback) {
  try { return JSON.parse(window.localStorage.getItem(key) || 'null') || fallback; }
  catch (_) { return fallback; }
}
function safeSave(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); }
  catch (_) { /* alguns navegadores podem bloquear storage */ }
}
function readFileText(file) {
  if (file && typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsText(file);
  });
}
function makeId(value, index) {
  let hash = 0;
  const source = String(value || index);
  for (let i = 0; i < source.length; i += 1) hash = ((hash << 5) - hash + source.charCodeAt(i)) | 0;
  return `tv-${Math.abs(hash)}-${index}`;
}
function parseAttributes(line) {
  const attributes = {};
  const expression = /([\w-]+)="([^"]*)"/g;
  let match;
  while ((match = expression.exec(line))) attributes[match[1].toLowerCase()] = match[2];
  return attributes;
}
function findUnquotedComma(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    if (line.charAt(i) === String.fromCharCode(34)) quoted = !quoted;
    else if (line.charAt(i) === ',' && !quoted) return i;
  }
  return -1;
}
function parseM3U(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const channels = [];
  let pending = null;
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    if (line.indexOf('#EXTINF:') === 0) {
      const comma = findUnquotedComma(line);
      const attrs = parseAttributes(line);
      pending = {
        name: (comma >= 0 ? line.slice(comma + 1).trim() : attrs['tvg-name'] || 'Canal sem nome') || 'Canal sem nome',
        logo: attrs['tvg-logo'] || '',
        group: attrs['group-title'] || 'Outros',
        tvgId: attrs['tvg-id'] || '',
        tvgName: attrs['tvg-name'] || '',
        userAgent: attrs['http-user-agent'] || ''
      };
      return;
    }
    if (line.charAt(0) === '#') return;
    if (/^https?:\/\//i.test(line) && pending) {
      channels.push({ ...pending, id: makeId(line, channels.length), url: line });
      pending = null;
    }
  });
  return channels;
}
function parseXmltvDate(value) {
  const match = String(value || '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s = '00', zone = '+0000'] = match;
  const rawUtc = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  const sign = zone.charAt(0) === '-' ? -1 : 1;
  const offset = (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3, 5))) * sign;
  return new Date(rawUtc - offset * 60000);
}
function parseXmltv(text, channels) {
  if (typeof DOMParser === 'undefined') return {};
  const xml = new DOMParser().parseFromString(String(text || ''), 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('O arquivo EPG XMLTV não parece ser válido.');
  const allowedIds = new Set(channels.map(channel => channel.tvgId).filter(Boolean));
  const programmes = Array.from(xml.getElementsByTagName('programme'));
  const output = {};
  const now = Date.now();
  programmes.forEach(programme => {
    const channelId = programme.getAttribute('channel');
    if (allowedIds.size && !allowedIds.has(channelId)) return;
    const start = parseXmltvDate(programme.getAttribute('start'));
    const stop = parseXmltvDate(programme.getAttribute('stop'));
    if (!start || !stop || stop.getTime() < now - 24 * 60 * 60 * 1000) return;
    if (!output[channelId]) output[channelId] = [];
    if (output[channelId].length >= 8) return;
    const titleNode = programme.getElementsByTagName('title')[0];
    const descNode = programme.getElementsByTagName('desc')[0];
    output[channelId].push({
      title: titleNode ? titleNode.textContent : 'Programação não informada',
      description: descNode ? descNode.textContent : '',
      start: start.getTime(),
      stop: stop.getTime()
    });
  });
  Object.keys(output).forEach(id => output[id].sort((a, b) => a.start - b.start));
  return output;
}
function currentAndNext(epgItems) {
  const now = Date.now();
  const current = (epgItems || []).find(item => item.start <= now && item.stop > now);
  const next = (epgItems || []).find(item => item.start > now);
  return { current, next };
}
function formatTime(timestamp) {
  if (!timestamp) return '--:--';
  try { return new Date(timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  catch (_) { return '--:--'; }
}
function loadHlsJs() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Navegador indisponível.'));
  if (window.Hls) return Promise.resolve(window.Hls);
  if (hlsLoaderPromise) return hlsLoaderPromise;
  hlsLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-nero-hls]');
    if (existing) {
      existing.addEventListener('load', () => window.Hls ? resolve(window.Hls) : reject(new Error('Não foi possível inicializar HLS.')), { once: true });
      existing.addEventListener('error', () => reject(new Error('A biblioteca HLS não carregou.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@0.14.17/dist/hls.min.js';
    script.async = true;
    script.setAttribute('data-nero-hls', 'true');
    script.onload = () => window.Hls ? resolve(window.Hls) : reject(new Error('Biblioteca HLS indisponível neste navegador.'));
    script.onerror = () => reject(new Error('Não foi possível baixar o suporte HLS. Verifique a conexão.'));
    document.head.appendChild(script);
  });
  return hlsLoaderPromise;
}

export function NeroTVPanel() {
  const [channels, setChannels] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Todos');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState(() => safeLoad(FAV_KEY, []));
  const [epg, setEpg] = useState({});
  const [sourceName, setSourceName] = useState('Nenhuma lista importada');
  const [message, setMessage] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [channelName, setChannelName] = useState('');
  const [channelGroup, setChannelGroup] = useState('Favoritos');
  const [channelUrl, setChannelUrl] = useState('');
  const [channelLogo, setChannelLogo] = useState('');
  const [playerStatus, setPlayerStatus] = useState('empty');
  const [playerError, setPlayerError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [apiTotal, setApiTotal] = useState(0);
  const [loadedSource, setLoadedSource] = useState('custom');
  const playlistInput = useRef(null);
  const epgInput = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  useEffect(() => { safeSave(FAV_KEY, favorites); }, [favorites]);
  useEffect(() => () => {
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
  }, []);

  const selected = channels.find(channel => channel.id === selectedId) || null;
  const categories = useMemo(() => ['Todos', ...Array.from(new Set(channels.map(channel => channel.group || 'Outros'))).filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'))], [channels]);
  const filtered = useMemo(() => channels.filter(channel => {
    const matchesCategory = category === 'Todos' || channel.group === category;
    const matchesQuery = `${channel.name} ${channel.group} ${channel.tvgId || ''}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesFavorite = !favoritesOnly || favorites.includes(channel.id);
    return matchesCategory && matchesQuery && matchesFavorite;
  }), [channels, category, query, favoritesOnly, favorites]);
  const guide = selected ? currentAndNext(epg[selected.tvgId] || []) : {};

  async function loadRedeFlixCatalog() {
    setApiLoading(true);
    setApiError('');
    try {
      const response = await fetch(REDEFLIX_CHANNELS_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!response.ok) throw new Error(`A RedeFlixAPI respondeu com HTTP ${response.status}.`);
      const payload = await response.json();
      const parsed = normalizeRedeFlixChannels(payload);
      if (!parsed.length) throw new Error('A API respondeu, mas não encontrei canais válidos no formato documentado.');
      if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
      hlsRef.current = null;
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
      setChannels(parsed);
      setSelectedId('');
      setCategory('Todos');
      setFavoritesOnly(false);
      setEpg({});
      setSourceName('Catálogo RedeFlixAPI');
      setApiTotal(Number(payload.total) || parsed.length);
      setLoadedSource('redeflix');
      setPlayerStatus('empty');
      setPlayerError('');
      setMessage(`${parsed.length} canais carregados do catálogo RedeFlixAPI. Selecione um canal para abrir o player incorporado.`);
    } catch (error) {
      const detail = error && error.message ? error.message : 'Falha ao consultar a RedeFlixAPI.';
      setApiError(/Failed to fetch|NetworkError|Load failed/i.test(detail) ? 'Não foi possível consultar a API pelo navegador. O administrador da RedeFlixAPI precisa liberar CORS para o domínio do Nero Cine, ou fornecer uma URL de catálogo estática compatível.' : detail);
    } finally {
      setApiLoading(false);
    }
  }

  useEffect(() => {
    loadRedeFlixCatalog();
    // Carrega a grade ao abrir a seção NERO TV.
  }, []);

  useEffect(() => {
    if (!selected || !(selected.sourceType === 'iframe' || selected.embed)) return undefined;
    setPlayerStatus('loading');
    const timer = window.setTimeout(() => {
      setPlayerStatus(current => current === 'loading' ? 'error' : current);
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [selectedId, retryToken]);

  function selectChannel(channel) {
    setSelectedId(channel.id);
    setPlayerError('');
    setPlayerStatus('loading');
    setShowGuide(false);
  }
  function toggleFavorite(channel) {
    setFavorites(previous => previous.includes(channel.id) ? previous.filter(id => id !== channel.id) : [...previous, channel.id]);
  }
  function clearPlaylist() {
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
    hlsRef.current = null;
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.removeAttribute('src'); videoRef.current.load(); }
    setChannels([]); setSelectedId(''); setEpg({}); setSourceName('Nenhuma lista importada'); setLoadedSource('custom'); setApiTotal(0); setPlayerStatus('empty'); setPlayerError(''); setMessage('Lista removida desta sessão.');
  }
  async function importPlaylist(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const text = await readFileText(file);
      const parsed = parseM3U(text);
      if (!parsed.length) throw new Error('Não encontrei canais válidos. Verifique se o arquivo está no formato M3U.');
      if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
      hlsRef.current = null;
      setChannels(parsed);
      setSelectedId(parsed[0].id);
      setCategory('Todos');
      setFavoritesOnly(false);
      setEpg({});
      setLoadedSource('m3u');
      setApiTotal(0);
      setSourceName(file.name);
      setPlayerStatus('loading');
      setPlayerError('');
      setMessage(`${parsed.length} canais importados. A lista fica apenas nesta sessão do navegador.`);
    } catch (error) { setMessage(error.message || 'Falha ao importar a lista.'); }
    event.target.value = '';
  }
  async function importEpg(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const text = await readFileText(file);
      const parsed = parseXmltv(text, channels);
      setEpg(parsed);
      const count = Object.keys(parsed).length;
      setMessage(count ? `Guia de programação importado para ${count} canal(is).` : 'EPG carregado, mas não encontrei correspondência entre tvg-id e os canais desta lista.');
    } catch (error) { setMessage(error.message || 'Falha ao importar o EPG.'); }
    event.target.value = '';
  }
  function addManualChannel(event) {
    event.preventDefault();
    const trimmedUrl = channelUrl.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) { setMessage('Informe um endereço HTTPS ou HTTP válido.'); return; }
    const next = { id: makeId(trimmedUrl, channels.length + 1), name: channelName.trim(), group: channelGroup.trim() || 'Outros', url: trimmedUrl, logo: channelLogo.trim(), tvgId: '', tvgName: '' };
    if (!next.name) { setMessage('Informe o nome do canal.'); return; }
    setChannels(previous => [...previous, next]);
    setLoadedSource('custom');
    setSelectedId(next.id);
    setSourceName(sourceName === 'Nenhuma lista importada' ? 'Canais adicionados manualmente' : sourceName);
    setPlayerStatus('loading');
    setChannelName(''); setChannelGroup('Favoritos'); setChannelUrl(''); setChannelLogo(''); setShowAdd(false);
    setMessage('Canal adicionado à sessão atual.');
  }
  function removeChannel(channel) {
    setChannels(previous => previous.filter(item => item.id !== channel.id));
    setFavorites(previous => previous.filter(id => id !== channel.id));
    if (selectedId === channel.id) {
      const replacement = channels.find(item => item.id !== channel.id);
      setSelectedId(replacement ? replacement.id : '');
      setPlayerStatus(replacement ? 'loading' : 'empty');
    }
  }
  function handleVideoReady() { setPlayerStatus('ready'); setPlayerError(''); }
  function handleVideoError() {
    setPlayerStatus('error');
    setPlayerError('Não foi possível reproduzir esta fonte. Verifique se o endereço é válido, está ativo e permite reprodução no seu domínio.');
  }
  function retryPlayback() {
    setPlayerError('');
    setPlayerStatus('loading');
    setRetryToken(value => value + 1);
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!selected) return undefined;
    if (selected.sourceType === 'iframe' || selected.embed) {
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      return undefined;
    }
    if (!video) return undefined;
    let cancelled = false;
    let instance = null;
    let ready = false;
    let timeoutId = null;
    const url = selected.url;
    const isHls = /\.m3u8(?:$|[?#])/i.test(url) || selected.type === 'application/vnd.apple.mpegurl';
    setPlayerStatus('loading');
    setPlayerError('');
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
    hlsRef.current = null;
    video.pause();
    video.removeAttribute('src');
    video.load();

    const markReady = () => {
      if (cancelled) return;
      ready = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      setPlayerStatus('ready');
      setPlayerError('');
    };
    video.addEventListener('loadedmetadata', markReady);
    video.addEventListener('canplay', markReady);
    timeoutId = window.setTimeout(() => {
      if (!cancelled && !ready) {
        setPlayerStatus('error');
        setPlayerError('A fonte não respondeu a tempo. Confira se a URL está ativa e permite reprodução no seu site.');
      }
    }, 18000);

    const attachNative = () => {
      if (cancelled) return;
      video.src = url;
      video.load();
    };
    if (!isHls || (video.canPlayType && video.canPlayType(HLS_MIME))) {
      attachNative();
    } else {
      loadHlsJs().then(Hls => {
        if (cancelled) return;
        if (Hls && typeof Hls.isSupported === 'function' && Hls.isSupported()) {
          instance = new Hls({ enableWorker: false, lowLatencyMode: false, maxBufferLength: 30 });
          hlsRef.current = instance;
          instance.attachMedia(video);
          instance.on(Hls.Events.MEDIA_ATTACHED, () => { if (!cancelled) instance.loadSource(url); });
          instance.on(Hls.Events.MANIFEST_PARSED, markReady);
          instance.on(Hls.Events.ERROR, (_event, data) => {
            if (data && data.fatal && !cancelled) {
              if (timeoutId) window.clearTimeout(timeoutId);
              setPlayerStatus('error');
              setPlayerError('O navegador não conseguiu abrir este HLS. A origem pode bloquear o acesso externo ou exigir autenticação.');
            }
          });
        } else if (!cancelled) {
          if (timeoutId) window.clearTimeout(timeoutId);
          setPlayerStatus('error');
          setPlayerError('Este navegador não oferece suporte HLS para esta fonte.');
        }
      }).catch(error => {
        if (!cancelled) {
          if (timeoutId) window.clearTimeout(timeoutId);
          setPlayerStatus('error');
          setPlayerError(error.message || 'Não foi possível carregar o suporte HLS.');
        }
      });
    }
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      video.removeEventListener('loadedmetadata', markReady);
      video.removeEventListener('canplay', markReady);
      if (instance && typeof instance.destroy === 'function') instance.destroy();
      if (hlsRef.current === instance) hlsRef.current = null;
    };
  }, [selectedId, selected && selected.url, retryToken]);

  return <section className="nero-tv-panel">
    <div className="nero-tv-hero">
      <div className="nero-tv-hero-glow"/>
      <div className="nero-tv-hero-copy">
        <div className="nero-tv-eyebrow"><span className="nero-tv-live-pulse"/> NERO ORIGINALS / TV AO VIVO</div>
        <h2>Todos os canais.<br/><em>Uma só tela.</em></h2>
        <p>Explore o catálogo RedeFlixAPI, organize seus canais favoritos e conecte também listas M3U e guias XMLTV próprios.</p>
        <div className="nero-tv-hero-actions">
          <button type="button" className="nero-tv-primary" onClick={loadRedeFlixCatalog} disabled={apiLoading}><RefreshCw size={16} className={apiLoading ? 'nero-tv-spin' : ''}/> {apiLoading ? 'Carregando catálogo...' : 'Atualizar catálogo API'}</button>
          <button type="button" className="nero-tv-secondary" onClick={() => playlistInput.current && playlistInput.current.click()}><Upload size={16}/> Importar lista M3U</button>
          <button type="button" className="nero-tv-secondary" onClick={() => setShowAdd(true)}><Plus size={16}/> Adicionar canal</button>
        </div>
      </div>
      <div className="nero-tv-hero-stats">
        <div><Radio size={18}/><b>{channels.length}</b><small>canais nesta sessão</small></div>
        <div><Heart size={18}/><b>{favorites.length}</b><small>favoritos neste navegador</small></div>
        <div><Signal size={18}/><b>{Object.keys(epg).length}</b><small>canais com EPG</small></div>
      </div>
    </div>

    <div className="nero-tv-import-strip">
      <div className="nero-tv-import-icon"><ShieldCheck size={19}/></div>
      <div className="nero-tv-import-copy"><b>Suas fontes, seu controle</b><span>Catálogo RedeFlixAPI carregado do endpoint documentado. Você também pode importar uma lista M3U e um EPG XMLTV próprios; esses dados ficam apenas nesta sessão do navegador.</span></div>
      <div className="nero-tv-import-actions">
        <button type="button" onClick={() => epgInput.current && epgInput.current.click()} disabled={!channels.length}><CalendarDays size={15}/> Importar EPG</button>
        {channels.length > 0 && <button type="button" className="nero-tv-clear" onClick={clearPlaylist}><Trash2 size={14}/> Limpar</button>}
      </div>
      <input ref={playlistInput} className="nero-tv-hidden-input" type="file" accept=".m3u,.m3u8,text/plain,application/x-mpegURL" onChange={importPlaylist}/>
      <input ref={epgInput} className="nero-tv-hidden-input" type="file" accept=".xml,.xmltv,text/xml,application/xml" onChange={importEpg}/>
    </div>

    {apiError && <div className="nero-tv-message error" role="alert"><span>{apiError}</span><button type="button" onClick={() => setApiError('')} aria-label="Fechar aviso"><X size={14}/></button></div>}
    {message && <div className="nero-tv-message" role="status"><span>{message}</span><button type="button" onClick={() => setMessage('')} aria-label="Fechar aviso"><X size={14}/></button></div>}

    <div className="nero-tv-workspace">
      <div className="nero-tv-channel-area">
        <div className="nero-tv-list-head">
          <div><span className="nero-tv-eyebrow">SUA GRADE</span><h3>Explorar canais</h3><small>{filtered.length} de {channels.length} canais</small></div>
          <button className={`nero-tv-fav-toggle${favoritesOnly ? ' active' : ''}`} type="button" onClick={() => setFavoritesOnly(value => !value)}><Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'}/> Favoritos</button>
        </div>
        <div className="nero-tv-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar canal, categoria ou identificador..." aria-label="Buscar canais"/></div>
        {categories.length > 1 && <div className="nero-tv-categories">{categories.map(item => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>}
        {!channels.length && apiLoading ? <div className="nero-tv-empty"><div className="nero-tv-spinner"/><h3>Carregando canais</h3><p>Consultando a grade da RedeFlixAPI.</p></div> : !channels.length ? <div className="nero-tv-empty">
          <div className="nero-tv-empty-mark"><Tv size={31}/></div>
          <h3>Sua programação começa aqui</h3>
          <p>Importe uma lista M3U fornecida pelo seu serviço de TV ou adicione canais com URLs que você tenha autorização para reproduzir. A central organiza tudo sem enviar sua lista para a nuvem.</p>
          <div className="nero-tv-empty-actions"><button type="button" className="nero-tv-primary" onClick={() => playlistInput.current && playlistInput.current.click()}><Upload size={15}/> Escolher arquivo M3U</button><button type="button" className="nero-tv-secondary" onClick={() => setShowAdd(true)}><Plus size={15}/> Canal manual</button></div>
          <small>Formatos: M3U / M3U8 · HLS · MP4 · EPG XMLTV</small>
        </div> : filtered.length ? <div className="nero-tv-channel-grid">{filtered.map(channel => {
          const isActive = selectedId === channel.id;
          const isFav = favorites.includes(channel.id);
          const program = currentAndNext(epg[channel.tvgId] || []);
          return <article className={`nero-tv-channel-card${isActive ? ' active' : ''}`} key={channel.id}>
            <button type="button" className="nero-tv-channel-main" onClick={() => selectChannel(channel)} aria-pressed={isActive}>
              <span className="nero-tv-channel-logo">{channel.logo ? <img src={channel.logo} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/> : <Tv size={23}/>}</span>
              <span className="nero-tv-channel-copy"><b>{channel.name}</b><small>{channel.group || 'Outros'}</small>{program.current && <span>{program.current.title}</span>}</span>
              <span className="nero-tv-channel-live"><i/>{isActive ? 'SELECIONADO' : 'CANAL'}</span>
            </button>
            <button type="button" className={`nero-tv-channel-favorite${isFav ? ' active' : ''}`} onClick={() => toggleFavorite(channel)} aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}><Heart size={15} fill={isFav ? 'currentColor' : 'none'}/></button>
          </article>;
        })}</div> : <div className="nero-tv-no-results">Nenhum canal corresponde a esse filtro.</div>}
      </div>

      <aside className="nero-tv-watch-area">
        <div className="nero-tv-watch-head"><div><span className="nero-tv-eyebrow">AGORA NA NERO TV</span><h3>{selected ? selected.name : 'Player ao vivo'}</h3><small>{selected ? selected.group || 'Canal selecionado' : 'Escolha um canal da sua grade'}</small></div><span className="nero-tv-onair"><i/> AO VIVO</span></div>
        <div className="nero-tv-screen">
          {selected ? selected.sourceType === 'iframe' || selected.embed ? <>
            <iframe
              key={`${selected.id}-${retryToken}`}
              className="nero-tv-channel-iframe"
              src={selected.embed}
              title={`Player ao vivo — ${selected.name}`}
              allow="autoplay https://redeflixapi.my; encrypted-media https://redeflixapi.my; fullscreen https://redeflixapi.my; picture-in-picture https://redeflixapi.my"
              allowFullScreen
              loading="eager"
              onLoad={() => setPlayerStatus('ready')}
            />
            {playerStatus === 'loading' && <div className="nero-tv-screen-state"><span className="nero-tv-spinner"/><b>Conectando ao canal</b><small>Carregando o player incorporado...</small></div>}
            {playerStatus === 'error' && <div className="nero-tv-screen-state error"><AlertCircle size={26}/><b>O player não respondeu</b><small>A origem pode estar indisponível ou ter recusado a incorporação.</small><button type="button" onClick={retryPlayback}>Tentar novamente</button></div>}
            <div className="nero-tv-iframe-open"><a href={selected.embed} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Abrir player em outra aba</a></div>
          </> : <>
            <video ref={videoRef} controls playsInline preload="none" onCanPlay={handleVideoReady} onPlaying={handleVideoReady} onError={handleVideoError} aria-label={`Transmissão de ${selected.name}`}/>
            {playerStatus === 'loading' && <div className="nero-tv-screen-state"><span className="nero-tv-spinner"/><b>Preparando transmissão</b><small>Pressione reproduzir quando o vídeo estiver pronto.</small></div>}
            {playerStatus === 'error' && <div className="nero-tv-screen-state error"><AlertCircle size={26}/><b>Não foi possível iniciar</b><small>{playerError}</small><button type="button" onClick={retryPlayback}>Tentar novamente</button></div>}
            {playerError && playerStatus !== 'error' && <div className="nero-tv-player-hint"><AlertCircle size={14}/>{playerError}</div>}
          </> : <div className="nero-tv-screen-placeholder"><div className="nero-tv-screen-mark"><Radio size={34}/></div><b>Sua próxima transmissão começa aqui</b><small>Selecione um canal da sua grade para abrir o player.</small></div>}
        </div>
        {selected && <div className="nero-tv-selected-meta"><div className="nero-tv-selected-logo">{selected.logo ? <img src={selected.logo} alt=""/> : <Tv size={19}/>}</div><div className="nero-tv-selected-copy"><b>{selected.name}</b><small>{sourceName}{loadedSource === "redeflix" ? ` · ${apiTotal || channels.length} listados` : ""}</small></div><button type="button" onClick={() => toggleFavorite(selected)} aria-label="Alternar favorito"><Heart size={17} fill={favorites.includes(selected.id) ? 'currentColor' : 'none'}/></button></div>}
        <div className="nero-tv-guide-card">
          <div className="nero-tv-guide-card-head"><b><CalendarDays size={15}/> Guia de programação</b><button type="button" onClick={() => setShowGuide(value => !value)} disabled={!selected}>{showGuide ? 'Ocultar' : 'Ver guia'}</button></div>
          {selected && guide.current ? <div className="nero-tv-current-program"><span className="nero-tv-program-live">AGORA</span><div><b>{guide.current.title}</b><small>{formatTime(guide.current.start)} — {formatTime(guide.current.stop)}</small></div></div> : <p>{selected ? 'A rota de canais não inclui EPG. Para este canal, o guia depende de um XMLTV separado com tvg-id correspondente.' : 'A programação aparecerá após selecionar um canal e importar o EPG.'}</p>}
          {selected && guide.next && <div className="nero-tv-next-program"><span>EM SEGUIDA</span><div><b>{guide.next.title}</b><small>{formatTime(guide.next.start)}</small></div></div>}
          {showGuide && selected && <div className="nero-tv-full-guide">{(epg[selected.tvgId] || []).map((item, index) => <div key={`${item.start}-${index}`} className={item.start <= Date.now() && item.stop > Date.now() ? 'current' : ''}><span>{formatTime(item.start)}</span><b>{item.title}</b></div>)}</div>}
        </div>
        <div className="nero-tv-watch-foot"><ShieldCheck size={14}/> Reproduza somente fontes e canais que você tenha autorização para acessar.</div>
      </aside>
    </div>

    {showAdd && <div className="nero-tv-add-backdrop" onClick={() => setShowAdd(false)}><form className="nero-tv-add-modal" onSubmit={addManualChannel} onClick={event => event.stopPropagation()}>
      <div className="nero-tv-add-head"><div><span className="nero-tv-eyebrow">NOVA FONTE</span><h3>Adicionar canal</h3></div><button type="button" onClick={() => setShowAdd(false)} aria-label="Fechar"><X size={19}/></button></div>
      <label>Nome do canal<input value={channelName} onChange={event => setChannelName(event.target.value)} required placeholder="Ex.: Canal oficial"/></label>
      <label>Categoria<input value={channelGroup} onChange={event => setChannelGroup(event.target.value)} placeholder="Ex.: Notícias, Esportes..."/></label>
      <label>URL autorizada do vídeo<input type="url" value={channelUrl} onChange={event => setChannelUrl(event.target.value)} required placeholder="https://.../master.m3u8 ou arquivo.mp4"/></label>
      <label>URL do logotipo (opcional)<input type="url" value={channelLogo} onChange={event => setChannelLogo(event.target.value)} placeholder="https://.../logo.png"/></label>
      <p>O endereço será mantido somente na memória desta sessão e não será enviado ao Supabase.</p>
      <button className="nero-tv-primary" type="submit"><Plus size={15}/> Adicionar à grade</button>
    </form></div>}
  </section>;
}
