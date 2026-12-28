import {probe,recentHealth} from './liveStatus';
import {Agenda} from './Agenda';
import {zap} from './hub';
import {signalKey,cleanTitle,topicFor,topicNames,combineChannels,prioritize,makeTopics} from './tvTopics';
import recovery from './tvRecovery.json';
import tested from './channelChecks.json';
import {Radio, Trophy, Clapperboard, Smile, Newspaper, Globe2, Music2, Coffee, Sun, Landmark, LayoutGrid} from 'lucide-react';
const topicIcons=[Radio,Trophy,Clapperboard,Smile,Newspaper,Globe2,Music2,Coffee,Sun,Landmark,LayoutGrid];
const officialPages={
  'stremio:cancaonova':'https://tv.cancaonova.com/TV-AO-VIVO/',
  'stremio:tvcancaonova':'https://tv.cancaonova.com/TV-AO-VIVO/',
  'stremio:tvalmg':'https://www.almg.gov.br/comunicacao/tv-assembleia/',
  'stremio:sesctv':'https://sesctv.org.br/no-ar/'
};
const confirmed=new Set(tested.confirmed);
const hint=id=>tested.preferred[id];
import {guideKey,loadGuide} from './guide';
import {liveProvider,loadLiveChannels,resolveLive} from './liveChannels';
import {StreamQuality} from './StreamQuality';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './nero-tv.css';
import { normalize } from './catalog';
import { officialChannels } from './sources';
import {
  SlidersHorizontal, MoreHorizontal, Search, Upload, ListVideo, Heart, Play, Pause, Volume2, Maximize,
  Plus, X, Tv, Clock3, CalendarDays, RefreshCw, AlertCircle, ShieldCheck,
  FileVideo, MonitorPlay, ChevronRight, Signal, Trash2, ExternalLink
} from 'lucide-react';

const FAV_KEY = 'nero-tv-favorites-v1';
const BR_LIST = 'https://iptv-org.github.io/iptv/countries/br.m3u';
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
  const output = Object.create(null);
  const now = Date.now();
  programmes.forEach(programme => {
    const channelId = programme.getAttribute('channel');
    if (allowedIds.size && !allowedIds.has(channelId)) return;
    const start = parseXmltvDate(programme.getAttribute('start'));
    const stop = parseXmltvDate(programme.getAttribute('stop'));
    if (!start || !stop || stop.getTime() <= now) return;
    if (!output[channelId]) output[channelId] = [];

    const titleNode = programme.getElementsByTagName('title')[0];
    const descNode = programme.getElementsByTagName('desc')[0];
    output[channelId].push({
      title: titleNode ? titleNode.textContent : 'Programação não informada',
      description: descNode ? descNode.textContent : '',
      start: start.getTime(),
      stop: stop.getTime()
    });
  });
  Object.keys(output).forEach(id => output[id]=output[id].sort((a, b) => a.start - b.start).slice(0,12));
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
async function loadHlsJs() {
  if (!hlsLoaderPromise) {
    hlsLoaderPromise = import('hls.js').then(module=>module.default)
      .catch(error=>{hlsLoaderPromise=null; throw error;});
  }
  return hlsLoaderPromise;
}

export function NeroTVPanel({owner,config}) {
  const favKey = FAV_KEY+':'+(owner||'guest');
  const [channels, setChannels] = useState([]);
  const [network,setNetwork] = useState([]);
  const [brasil,setBrasil] = useState([]);
  const [live,setLive]=useState([]);
  const [signalList,setSignalList]=useState(null);
  const [signalIndex,setSignalIndex]=useState(0);
  const [limit,setLimit] = useState(56);
  const [provider,setProvider] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Todos');
  const [view,setView]=useState('Todos');
  const [drawer,setDrawer]=useState('');
  const [verified,onlyVerified]=useState(false);
  const favoritesOnly=view==='Favoritos';
  function resetFilters(){onlyVerified(false);setProvider('');setCategory('Todos');setQuery('');setView('Todos')}
  const filterCount=Number(verified)+Number(Boolean(provider))+Number(category!=='Todos');
  const grid=useRef(null);
  const [favorites, setFavorites] = useState(() => {
    const value=safeLoad(favKey,[]);
    return Array.isArray(value)?value:[];
  });
  const [epg, setEpg] = useState({});
  const [automatic,setAutomatic]=useState({});
  const [guideStatus,reportGuide]=useState('');
  const [clock,tick]=useState(Date.now);
  const [history,record]=useState(()=>{
    const rows=safeLoad(favKey+'-recent',[]);
    return Array.isArray(rows)?rows.slice(0,8):[];
  });
  const healthKey=favKey+'-health';
  const [health,mark]=useState(()=>recentHealth(safeLoad(healthKey,{})));
  const grade=useMemo(()=>{
    const rows=combineChannels(live,brasil,config?.hidden||[],[...favorites,...history,selectedId],tested.backups,recovery);
    return [...rows,...officialChannels,...network,...channels];
  },[live,network,brasil,channels,config,favorites,history,selectedId]);
  const recent=useMemo(()=>history.map(id=>grade.find(c=>c.id===id)).filter(Boolean),[history,grade]);
  const programmes=c=>epg[c.tvgId]||automatic[guideKey(c.name)]||automatic[guideKey(c.tvgId)]||[];
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),30000);
    let controller,deadline,alive=true;
    async function refresh(){
      if(document.hidden)return;
      controller=new AbortController();
      deadline=setTimeout(()=>controller.abort(),30000);
      try{
        const data=await loadGuide(controller.signal);
        if(alive){setAutomatic(data);reportGuide('Guia automático atualizado')}
      }catch{if(alive)reportGuide('Guia automático indisponível. Você pode importar um XMLTV.')}
      finally{clearTimeout(deadline)}
    }
    refresh();
    const loop=setInterval(refresh,3*3600000);
    return ()=>{alive=false;controller?.abort();clearTimeout(deadline);clearInterval(timer);clearInterval(loop)};
  },[]);
  useEffect(()=>safeSave(favKey+'-recent',history),[history,favKey]);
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
  const playlistInput = useRef(null);
  const epgInput = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [qualityEngine,setQualityEngine]=useState(null);

  useEffect(() => { safeSave(favKey, favorites); }, [favorites]);
  useEffect(() => () => {
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
  }, []);

  useEffect(()=>{setLimit(56);if(grid.current)grid.current.scrollTop=0},[provider,category,query,view,verified]);
  const channel = grade.find(item => item.id === selectedId) || null;
  const liveId=channel?.sourceType==='stremio'?channel.id:'';
  const liveKey=liveId?channel.liveIds.join('|')+'#'+channel.extra.map(t=>t.url).join('|'):'';
  const signals=liveId && signalList?.id===liveId && signalList.retry===retryToken ? signalList.urls : [];
  const selected=liveId ? {...channel,url:signals[signalIndex]?.url,embed:signals[signalIndex]?.embed} : channel;
  useEffect(()=>{
    setSignalIndex(0);
    setSignalList(null);
    if(!liveId)return;
    const controller=new AbortController();
    let active=true;
    const timer=setTimeout(()=>controller.abort(),18000);
    resolveLive(channel.liveIds,controller.signal).then(urls=>{
      if(!active)return;
      if(!urls.length&&!channel.extra.length)throw Error();
      const last=safeLoad('nero-signal-'+liveId,null);
      const preferred=last && Date.now()-last.at<86400000?last:null;
      setSignalList({id:liveId,urls:prioritize(urls,channel.extra,hint(liveId),preferred),retry:retryToken});
    }).catch(()=>{
      if(active){
        if(channel.extra.length)setSignalList({id:liveId,urls:channel.extra,retry:retryToken});
        else{setPlayerStatus('error');setPlayerError('Nenhum sinal disponível agora para este canal.')}
      }
    }).finally(()=>clearTimeout(timer));
    return ()=>{active=false;controller.abort();clearTimeout(timer)};
  },[liveId,liveKey,retryToken]);
  function switchSignal(index){
    setSignalIndex(index);setPlayerError('');setPlayerStatus('loading');
  }
  useEffect(()=>{
    if(playerStatus==='error' && signalIndex+1<signals.length)switchSignal(signalIndex+1);
  },[playerStatus,signalIndex,signals.length]);

  useEffect(()=>{
    if(!liveId || playerStatus!=='error' || signalIndex+1<signals.length)return;
    let active=true,controller;
    async function check(){
      if(document.hidden || controller)return;
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const link=await probe(channel,hint(liveId),controller.signal);
        if(active && link){
          safeSave('nero-signal-'+liveId,{name:link.name,key:signalKey(link.url),host:new URL(link.url).hostname,at:Date.now()});
          retryPlayback();
        }
      }finally{clearTimeout(timeout);controller=null}
    }
    const timer=setInterval(check,180000);
    return ()=>{active=false;clearInterval(timer);controller?.abort()};
  },[liveId,liveKey,playerStatus,signalIndex,signals.length]);

  useEffect(()=>{safeSave(healthKey,health)},[health,healthKey]);
  useEffect(()=>{
    const timer=setInterval(()=>mark(old=>recentHealth(old)),300000);
    return ()=>clearInterval(timer);
  },[]);
  const lastProbe=useRef(new Map());
  const [responding,remember]=useState({});
  useEffect(()=>{
    if(selectedId||!live.length)return;
    let active=true,controller;
    async function inspect(){
      if(document.hidden || controller || navigator.connection?.saveData)return;
      const now=Date.now();
      const row=grade.filter(c=>c.liveIds?.length && !health[c.id]?.ok &&
        now-(lastProbe.current.get(c.id)||0)>900000)
        .sort((a,b)=>priority(b)-priority(a))[0];
      function priority(c){
        return (health[c.id]?8:0)+(favorites.includes(c.id)?4:0)+(history.includes(c.id)?2:0)+(confirmed.has(c.id)?0:1);
      }
      if(!row)return;
      lastProbe.current.set(row.id,now);
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),10000);
      try{
        const link=await probe(row,hint(row.id),controller.signal);
        if(active && link){
          remember(old=>({...old,[row.id]:Date.now()}));
          if(health[row.id]?.ok===false)mark(old=>{const copy={...old};delete copy[row.id];return copy});
        }
      }finally{clearTimeout(timeout);controller=null}
    }
    const start=setTimeout(inspect,12000);
    const timer=setInterval(inspect,45000);
    return ()=>{active=false;clearTimeout(start);clearInterval(timer);controller?.abort()};
  },[selectedId,grade,live,health,favorites,history]);
  const categories=useMemo(()=>{
    const used=new Set(grade.map(topicFor));
    return ['Todos',...topicNames.filter(name=>used.has(name))];
  },[grade]);
  const filtered=useMemo(()=>(view==='Recentes'?recent:grade).filter(c=>{
    const topic=topicFor(c);
    return (!verified||(health[c.id]?.ok??confirmed.has(c.id))) &&
      (category==='Todos'||topic===category) && (!favoritesOnly||favorites.includes(c.id)) &&
      (!provider||provider===(c.provider||'Minhas listas')||c.extra?.some(e=>e.name===provider)) &&
      (!query||normalize([c.name,c.group,topic,c.tvgId].join(' ')).includes(normalize(query)));
  }),[grade,category,query,favoritesOnly,favorites,provider,view,recent,verified,health]);
  const byTopic=!selected && category==='Todos' && view==='Todos' && !query.trim();
  const sections=useMemo(()=>byTopic?makeTopics(filtered,c=>{
    if(health[c.id])return health[c.id].ok?9:-2;
    if(!confirmed.has(c.id) && Date.now()-responding[c.id]<900000)return 3;
    return (confirmed.has(c.id)?4:0)+(c.logo?1:0)+(favorites.includes(c.id)?2:0);
  }):[],[byTopic,filtered,health,favorites,responding]);
  function chooseTopic(name){
    setCategory(name);setDrawer('');
    if(name==='Todos' && selected){setSelectedId('');setPlayerStatus('empty');setPlayerError('')}
    requestAnimationFrame(()=>{const first=name==='Todos'?Array.from(grid.current?.querySelectorAll('.tv-topic')||[]).find(node=>node.getAttribute('aria-label')===category)?.querySelector('button'):grid.current?.querySelector('.nero-tv-channel-main');first?.focus();first?.scrollIntoView({block:'center'})});
  }
  const guide=selected?currentAndNext(programmes(selected)):{};
  const guideCount=useMemo(()=>grade.filter(c=>programmes(c).length).length,[grade,automatic,epg]);
  function step(direction){
    const next=zap(filtered,selectedId,direction);
    if(next && next.id!==selectedId)selectChannel(next);
  }
  useEffect(()=>{
    function navigate(event){
      if(!selectedId || event.repeat || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName))return;
      const direction=event.key==='ChannelUp'||event.keyCode===427?1:
        event.key==='ChannelDown'||event.keyCode===428?-1:0;
      if(direction){event.preventDefault();step(direction)}
    }
    window.addEventListener('keydown',navigate);
    return ()=>window.removeEventListener('keydown',navigate);
  },[filtered,selectedId]);
  useEffect(()=>{
    if(!selectedId || (playerStatus!=='ready' && playerStatus!=='error'))return;
    if(playerStatus==='error' && signalIndex+1<signals.length)return;
    if(!selected?.embed)mark(old=>({...old,[selectedId]:{ok:playerStatus==='ready',at:Date.now()}}));
    if(playerStatus==='ready')record(ids=>[selectedId,...ids.filter(id=>id!==selectedId)].slice(0,8));
  },[selectedId,playerStatus,signalIndex,signals.length]);

  async function loadRedeFlixCatalog() {
    setApiLoading(true);
    setApiError('');
    const failures=[];
    async function read(url,name,parse,update) {
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(),15000);
      try {
        const response = await fetch(url,{signal:controller.signal, credentials:'omit',referrerPolicy:'no-referrer'});
        if (!response.ok) throw Error();
        const items=await parse(response);
        if (!items.length) throw Error();
        update(items);
      } catch { failures.push(name); }
      finally {clearTimeout(timer);}
    }
    async function readLive(){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),30000);
      try{
        const items=await loadLiveChannels(controller.signal,config?.live);
        if(!items.length)throw Error();
        setLive(items);
      }catch{failures.push(liveProvider)}
      finally{clearTimeout(timer)}
    }
    await Promise.all([
      readLive(),
      read(REDEFLIX_CHANNELS_URL,'RedeFlixAPI',async r=>normalizeRedeFlixChannels(await r.json()),setNetwork),
      read(BR_LIST,'IPTV-org Brasil',async r=>parseM3U(await r.text()).map(ch=>({
        ...ch, name:cleanTitle(ch.name), id:'br-'+makeId(ch.url,0),provider:'IPTV-org Brasil',
        logo:/^https:\/\//i.test(ch.logo)?ch.logo:'',
        originalUrl:ch.url, url:ch.url.replace(/^http:/i,'https:')
      })),setBrasil)
    ]);
    if (failures.length) setApiError('Alguns canais não puderam ser atualizados. Tente novamente mais tarde.');
    setApiLoading(false);
  }

  useEffect(() => {
    loadRedeFlixCatalog();
    // Carrega a grade ao abrir a seção NERO TV.
  }, []);

  function selectChannel(channel) {
    if (channel.id===selectedId) {retryPlayback(); return;}
    if(byTopic){setCategory(topicFor(channel));setLimit(56)}
    if(!selectedId || window.innerWidth<=1120)requestAnimationFrame(()=>{
      document.querySelector('.nero-tv-watch-head button')?.focus({preventScroll:true});
      document.querySelector('.nero-tv-watch-area')?.scrollIntoView({block:'start'});
    });
    setSelectedId(channel.id);
    setPlayerError('');
    setPlayerStatus('loading');
    setShowGuide(false);
    setDrawer('');
  }
  function toggleFavorite(channel) {
    setFavorites(previous => previous.includes(channel.id) ? previous.filter(id => id !== channel.id) : [...previous, channel.id]);
  }
  function clearPlaylist() {
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
    hlsRef.current = null;
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.removeAttribute('src'); videoRef.current.load(); }
    setChannels([]); setProvider(''); setQuery('');setCategory('Todos');setView('Todos'); setSelectedId(''); setEpg({}); setSourceName('Nenhuma lista importada'); setPlayerStatus('empty'); setPlayerError(''); setMessage('Lista removida desta sessão.');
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
      const added = parsed.map(ch=>({...ch,id:'list-'+makeId(ch.url,0)}));
      setChannels(old=>[...new Map([...old,...added].map(ch=>[ch.url,ch])).values()]);
      setProvider('Minhas listas'); setQuery('');
      setSelectedId(added[0].id);
      setCategory('Todos');
      setView('Todos');
      setEpg({});

      setSourceName('Listas importadas');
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
      const parsed = parseXmltv(text, grade);
      setEpg(parsed);
      const count = Object.keys(parsed).length;
      setMessage(count ? `Guia de programação importado para ${count} canal(is).` : 'EPG carregado, mas não encontrei correspondência entre tvg-id e os canais desta lista.');
    } catch (error) { setMessage(error.message || 'Falha ao importar o EPG.'); }
    event.target.value = '';
  }
  function addManualChannel(event) {
    event.preventDefault();
    const trimmedUrl = channelUrl.trim();
    if (!/^https:\/\//i.test(trimmedUrl)) { setMessage('Informe um endereço HTTPS válido.'); return; }
    const next = { id: makeId(trimmedUrl, channels.length + 1), name: channelName.trim(), group: channelGroup.trim() || 'Outros', url: trimmedUrl, logo: channelLogo.trim(), tvgId: '', tvgName: '' };
    if (!next.name) { setMessage('Informe o nome do canal.'); return; }
    setProvider('Minhas listas');setQuery('');setCategory('Todos');setView('Todos');setChannels(previous => [...previous, next]);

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
    setQualityEngine(null);
    if (!selected || (liveId && !selected.url)) return undefined;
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
    let retryTimer,emptyRetries=0;
    const url = selected.url;
    if (!/^https:\/\//i.test(url)) {setPlayerError('Este canal precisa de um endereço HTTPS.');setPlayerStatus('error');return;}
    const isHls = /\.m3u8(?:$|[?#])/i.test(url) || selected.type === 'application/vnd.apple.mpegurl';
    setPlayerStatus('loading');
    setPlayerError('');
    if (hlsRef.current && typeof hlsRef.current.destroy === 'function') hlsRef.current.destroy();
    hlsRef.current = null;
    video.pause();
    video.removeAttribute('src');
    video.load();

    let audioTimer;
    const markReady = () => {
      if (cancelled || ready) return;
      if((liveId || selected.provider==='IPTV-org Brasil') && !(video.videoWidth && video.videoHeight)){
        if(!audioTimer)audioTimer=window.setTimeout(()=>{
          if(cancelled || ready)return;
          if(video.videoWidth && video.videoHeight){markReady();return;}
          video.pause();
          setPlayerError('O sinal chegou sem imagem.');
          setPlayerStatus('error');
        },5500);
        return;
      }
      if(liveId && signals[signalIndex])safeSave('nero-signal-'+liveId,{name:signals[signalIndex].name,key:signalKey(url),host:new URL(url).hostname,at:Date.now()});
      ready = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      setPlayerStatus('ready');
      setPlayerError('');
    };

    let stall;
    function watchStall(){
      if(!ready || video.paused || stall || !isHls)return;
      const position=video.currentTime;
      stall=setTimeout(()=>{
        stall=null;
        if(cancelled || video.paused || document.hidden || video.currentTime!==position)return;
        setPlayerStatus('error');
        setPlayerError('O sinal parou de enviar vídeo.');
      },18000);
    }
    function resumed(){
      clearTimeout(stall);stall=null;
      if(ready && !cancelled)handleVideoReady();
    }
    video.addEventListener('playing',resumed);
    video.addEventListener('waiting',watchStall);
    video.addEventListener('stalled',watchStall);
    video.addEventListener('canplay', markReady);
    video.addEventListener('playing', markReady);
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
    const nativeHls=video.canPlayType?.(HLS_MIME);
    if (!isHls || (nativeHls && !signals[signalIndex]?.renewable && !signals[signalIndex]?.primary)) {
      attachNative();
    } else {
      loadHlsJs().then(Hls => {
        if (cancelled) return;
        if (Hls && typeof Hls.isSupported === 'function' && Hls.isSupported()) {
          instance = new Hls({ enableWorker: false, lowLatencyMode: false, maxBufferLength: 30, audioPreference:{lang:'pt-BR'}, subtitlePreference:{lang:'pt-BR'} });
          hlsRef.current = instance;
          instance.attachMedia(video);
          instance.on(Hls.Events.MEDIA_ATTACHED, () => { if (!cancelled) instance.loadSource(url); });
          instance.on(Hls.Events.MANIFEST_PARSED, ()=>{
            if (!cancelled) {setQualityEngine(instance);video.play().catch(()=>{});}
          });
          instance.on(Hls.Events.ERROR, (_event, data) => {
            if (data && data.fatal && !cancelled) {
              if(!ready && signals[signalIndex]?.renewable && data.details==='levelEmptyError' && emptyRetries<2){
                emptyRetries++;
                clearTimeout(retryTimer);
                retryTimer=setTimeout(()=>{if(!cancelled && !ready)instance.loadSource(url)},800*emptyRetries);
                return;
              }
              if (timeoutId) window.clearTimeout(timeoutId);
              setPlayerStatus('error');
              setPlayerError('O navegador não conseguiu abrir este HLS. A origem pode bloquear o acesso externo ou exigir autenticação.');
            }
          });
        } else if (!cancelled && nativeHls) {
          attachNative();
        } else if (!cancelled) {
          if (timeoutId) window.clearTimeout(timeoutId);
          setPlayerStatus('error');
          setPlayerError('Este navegador não oferece suporte HLS para esta fonte.');
        }
      }).catch(error => {
        if (!cancelled) {
          if (timeoutId) window.clearTimeout(timeoutId);
          setPlayerStatus('error');
          setPlayerError('Não foi possível carregar o suporte HLS.');
        }
      });
    }
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);

      clearTimeout(retryTimer);
      window.clearTimeout(audioTimer);
      clearTimeout(stall);
      video.removeEventListener('playing',resumed);
      video.removeEventListener('waiting',watchStall);
      video.removeEventListener('stalled',watchStall);
      video.removeEventListener('canplay', markReady);
      video.removeEventListener('playing', markReady);
      if (instance && typeof instance.destroy === 'function') instance.destroy();
      if (hlsRef.current === instance) hlsRef.current = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [selectedId, selected && selected.url, retryToken, liveId, signalIndex]);

  function channelCard(channel){
          const isActive = selectedId === channel.id;
          const isFav = favorites.includes(channel.id);
          const program=currentAndNext(programmes(channel));
          const last=health[channel.id];
          const status=last && clock-last.at<600000?(last.ok?'Abriu recentemente':'Falha recente'):'';
          return <article className={`nero-tv-channel-card${isActive ? ' active' : ''}`} key={channel.id}>
            <button type="button" className="nero-tv-channel-main" title={[channel.name,program.current?.title,status].filter(Boolean).join(' · ')} onClick={() => selectChannel(channel)} aria-pressed={isActive}>
              <span className="nero-tv-channel-logo">{channel.logo ? <img referrerPolicy="no-referrer" src={channel.logo} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;event.currentTarget.nextElementSibling.hidden=false}}/> : null}<span hidden={!!channel.logo}><Tv size={23}/></span></span>
              <span className="nero-tv-channel-copy"><b>{channel.name}</b>{status && <i className={last.ok?'tv-good':'tv-bad'} aria-label={status}/>}</span>
            </button>
            <button type="button" className={`nero-tv-channel-favorite${isFav ? ' active' : ''}`} onClick={() => toggleFavorite(channel)} aria-label={(isFav?'Remover dos favoritos · ':'Favoritar · ')+channel.name}><Heart size={15} fill={isFav ? 'currentColor' : 'none'}/></button>
          </article>;
  }
  function topicRow({title,items}){
    const Icon=topicIcons[topicNames.indexOf(title)];
    return <section key={title} className="tv-topic" aria-label={title}>
      <div className="tv-topic-head"><h3><Icon size={19}/>{title}</h3>
        <button onClick={()=>chooseTopic(title)} aria-label={'Ver todos · '+title}>Ver todos <ChevronRight size={16}/></button>
      </div>
      {title==='Esportes' && <Agenda/>}
      <div className="nero-tv-channel-grid tv-preview">{items.slice(0,6).map(channelCard)}</div>
    </section>
  }
  return <section className="nero-tv-panel tv-explore">
    {!selected && <div className="nero-tv-hero">
      <div className="nero-tv-hero-glow"/>
      <div className="nero-tv-hero-copy">
        <div className="nero-tv-eyebrow"><span className="nero-tv-live-pulse"/> NERO ORIGINALS / TV AO VIVO</div>
        <h2>Todos os canais.<br/><em>Uma só tela.</em></h2>
        <p>Explore os canais do Brasil, salve favoritos ou adicione sua lista M3U e o guia de programação.</p>
        <div className="nero-tv-hero-actions">
          <button type="button" className="nero-tv-primary" onClick={loadRedeFlixCatalog} disabled={apiLoading}><RefreshCw size={16} className={apiLoading ? 'nero-tv-spin' : ''}/> {apiLoading ? 'Carregando catálogo...' : 'Atualizar canais'}</button>
          <button type="button" className="nero-tv-secondary" onClick={() => playlistInput.current && playlistInput.current.click()}><Upload size={16}/> Importar lista M3U</button>
          <button type="button" className="nero-tv-secondary" onClick={() => setShowAdd(true)}><Plus size={16}/> Adicionar canal</button>
        </div>
      </div>
      <div className="nero-tv-hero-stats">
        <div><Radio size={18}/><b>{grade.length}</b><small>canais</small></div>
        <div><Heart size={18}/><b>{favorites.length}</b><small>favoritos</small></div>
        <div><Signal size={18}/><b>{guideCount}</b><small>com programação</small></div>
      </div>
    </div>}
    <header className="tv-explore-title">
      <h2>Explorar canais</h2>
      <button className="live-toggle" aria-expanded={drawer==='live'} onClick={()=>setDrawer(drawer==='live'?'':'live')}><CalendarDays size={17}/> Guia</button>
      <button type="button" aria-label={apiError?'Opções de canais com aviso de atualização':'Opções de canais'} title={apiError||'Opções de canais'} aria-expanded={drawer==='more'}
        onClick={()=>setDrawer(drawer==='more'?'':'more')}><MoreHorizontal size={22}/>{apiError && <i className="tv-warning"/>}</button>
    </header>
    {drawer==='live' && <section className="live-guide">
      <h3>Agora e a seguir <time>{formatTime(clock)}</time></h3>
      <div className="live-guide-strip">{filtered.map(channel=>{
        const {current,next}=currentAndNext(programmes(channel));
        if(!current&&!next)return null;
        return <button key={channel.id} onClick={()=>{selectChannel(channel);setDrawer('')}}>
          <strong>{channel.name}</strong>
          <b>{current?.title||'Sem informação agora'}</b>
          {current && <progress aria-label="Tempo decorrido" max={current.stop-current.start} value={Math.max(0,clock-current.start)}/>}
          <small>{next?formatTime(next.start)+' · '+next.title:'Sem próxima atração informada'}</small>
        </button>
      })}</div>
      <p>Sem programação disponível para esses canais.</p>
    </section>}
    {drawer==='more' && <div className="tv-drawer">
      <button onClick={loadRedeFlixCatalog} disabled={apiLoading}><RefreshCw size={16}/>Atualizar canais</button>
      <button onClick={()=>playlistInput.current.click()}><Upload size={16}/>Importar M3U</button>
      <button onClick={()=>epgInput.current.click()} disabled={!grade.length}><CalendarDays size={16}/>Importar guia</button>
      <button onClick={()=>setShowAdd(true)}><Plus size={16}/>Adicionar canal</button>
      {channels.length>0 && <button onClick={clearPlaylist}><Trash2 size={16}/>Limpar importados</button>}
      <small>{grade.length} opções · {guideCount} com programação · {guideStatus}</small>
      <small>As listas importadas ficam nesta sessão. Use apenas fontes autorizadas.</small>
    </div>}
    <div style={{display:"none"}}>
      <input ref={playlistInput} className="nero-tv-hidden-input" type="file" accept=".m3u,.m3u8,text/plain,application/x-mpegURL" onChange={importPlaylist}/>
      <input ref={epgInput} className="nero-tv-hidden-input" type="file" accept=".xml,.xmltv,text/xml,application/xml" onChange={importEpg}/>
    </div>

    {apiError && (!grade.length||drawer==='more') && <div className="nero-tv-message error"  role="alert"><span>{apiError}</span><button type="button" onClick={() => setApiError('')} aria-label="Fechar aviso"><X size={14}/></button></div>}
    {message && <div className="nero-tv-message" role="status"><span>{message}</span><button type="button" onClick={() => setMessage('')} aria-label="Fechar aviso"><X size={14}/></button></div>}

    <div className={'nero-tv-workspace'+(selected?' watching':' browsing')}>
      <div className="nero-tv-channel-area">
        <div className="tv-explore-bar">
          <nav aria-label="Listas de canais">{['Todos','Favoritos','Recentes'].map(item=>
            <button key={item} aria-pressed={view===item} onClick={()=>{setView(item);setCategory('Todos');setDrawer('')}}>{item}</button>)}</nav>
          <div className="tv-channel-find">
            <div className="nero-tv-search"><Search size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar canal" aria-label="Buscar canais"/></div>
            <button aria-expanded={drawer==='filters'} aria-label="Filtros de canais" onClick={()=>setDrawer(drawer==='filters'?'':'filters')}><SlidersHorizontal size={17}/>Filtros{filterCount?' ('+filterCount+')':''}</button>
          </div>
        </div>
        {drawer==='filters' && <div className="tv-drawer">
          <label>Categoria<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Fonte<select value={provider} onChange={e=>setProvider(e.target.value)}>
            <option value="">Todas as fontes</option>{Array.from(new Set(grade.map(c=>c.provider||'Minhas listas'))).map((p,i)=><option key={p} value={p}>{p==='Minhas listas'?p:'Lista '+(i+1)}</option>)}
          </select></label>
          <label><input type="checkbox" checked={verified} onChange={e=>onlyVerified(e.target.checked)}/> Com imagem no último teste</label>
          <button onClick={()=>{onlyVerified(false);setProvider('');setCategory('Todos')}}>Limpar filtros</button>
        </div>}
        {!selected && categories.length>1 && <nav className="nero-tv-categories" aria-label="Tópicos dos canais">
          {categories.map(name=><button key={name} className={category===name?'active':''}
            aria-pressed={category===name} onClick={()=>{setCategory(name);setDrawer('');setQuery('')}}>{name==='Todos'?'Todos os temas':name}</button>)}
        </nav>}
        {!selected && category==='Esportes' && !query && <Agenda/>}
        {!grade.length && apiLoading ? <div className="nero-tv-empty"><div className="nero-tv-spinner"/><h3>Carregando canais</h3><p>Consultando as grades de TV.</p></div> : !grade.length ? <div className="nero-tv-empty">
          <div className="nero-tv-empty-mark"><Tv size={31}/></div>
          <h3>Sua programação começa aqui</h3>
          <p>Importe uma lista M3U fornecida pelo seu serviço de TV ou adicione canais com URLs que você tenha autorização para reproduzir. A central organiza tudo sem enviar sua lista para a nuvem.</p>
          <div className="nero-tv-empty-actions"><button type="button" className="nero-tv-primary" onClick={() => playlistInput.current && playlistInput.current.click()}><Upload size={15}/> Escolher arquivo M3U</button><button type="button" className="nero-tv-secondary" onClick={() => setShowAdd(true)}><Plus size={15}/> Canal manual</button></div>
          <small>Formatos: M3U / M3U8 · HLS · MP4 · EPG XMLTV</small>
        </div> : filtered.length ? byTopic ? <div className="tv-topics" ref={grid}>{sections.map(topicRow)}</div> :
        <div className="tv-results">
          {category!=='Todos' && <button className="tv-back-topics" onClick={()=>chooseTopic('Todos')}>‹ Todos os temas · {category}</button>}
          <div className="nero-tv-channel-grid" ref={grid}>{filtered.slice(0,limit).map(channelCard)}{limit<filtered.length && <button className="nero-tv-primary" onClick={()=>setLimit(n=>n+56)}>Mostrar mais ({filtered.length-limit} restantes)</button>}</div></div> : <div className="nero-tv-no-results"><p>{view==='Recentes'&&!recent.length?'Os canais que você assistir aparecerão aqui.':favoritesOnly&&!favorites.length?'Toque no coração de um canal para salvá-lo.':'Nenhum canal encontrado.'}</p><button onClick={resetFilters}>Ver todos os canais</button></div>}
      </div>

      {selected && <aside className="nero-tv-watch-area">
        <div className="nero-tv-watch-head"><h3>{selected.name}</h3>
          <button aria-label="Fechar player" onClick={()=>{setSelectedId('');setPlayerStatus('empty');setPlayerError('');requestAnimationFrame(()=>grid.current?.querySelector('button')?.focus())}}><X size={20}/></button>
        </div>
        <div className="nero-tv-screen">
          {!selected ? <div className="nero-tv-screen-placeholder"><Tv size={32}/><b>Selecione um canal para assistir</b></div>
            : selected.embed ? <iframe title={'NERO TV · '+selected.name} src={selected.embed} key={selected.id+'-'+retryToken}
              sandbox="allow-scripts allow-same-origin allow-presentation" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin" onLoad={handleVideoReady} onError={handleVideoError}/>
            : <video key={selected.id+'-'+(liveId?signalIndex:0)+'-'+retryToken} ref={videoRef} controls playsInline autoPlay onError={handleVideoError}/>}
          {selected && playerError && <div role="alert" className="nero-tv-screen-state error"><b>{signalIndex+1<signals.length?'Tentando outro sinal…':playerError}</b><button onClick={retryPlayback}>Tentar novamente</button></div>}
        </div>
        {selected && !selected.embed && <StreamQuality engine={qualityEngine}/>}
        {selected && <div className="nero-pills"><button onClick={retryPlayback}>Recarregar canal</button>
          {selected.originalUrl?.startsWith('http:') && <span>Fonte HTTP. Tentando a versão segura HTTPS.</span>}
          {signals.length>0 && <span>Sinal {signalIndex+1} de {signals.length}</span>}
          {signals.length>1 && <button type="button" className="nero-tv-primary" onClick={()=>switchSignal((signalIndex+1)%signals.length)}>Trocar sinal</button>}
          {selected.provider==='IPTV-org Brasil' && <a href="https://github.com/iptv-org/iptv" target="_blank" rel="noopener noreferrer">Créditos da lista</a>}
          {playerError && officialPages[selected.id] && <a href={officialPages[selected.id]} target="_blank" rel="noopener noreferrer">Site da emissora</a>}
          {selected.embed && <a href={selected.embed} target="_blank" rel="noopener noreferrer">Abrir na fonte</a>}</div>}
        <div className="nc-switch"><button onClick={()=>step(-1)}>‹ Anterior</button>
          <button onClick={()=>step(1)}>Próximo ›</button>
          <button aria-pressed={showGuide} onClick={()=>setShowGuide(v=>!v)}>Programação</button></div>
        {showGuide && <div className="nero-tv-guide-card">
          {selected && guide.current ? <div className="nero-tv-current-program"><span className="nero-tv-program-live">AGORA</span><div><b>{guide.current.title}</b><small>{formatTime(guide.current.start)} — {formatTime(guide.current.stop)}</small>
            <progress className="nc-progress" aria-label="Progresso do programa" max={guide.current.stop-guide.current.start} value={Math.max(0,clock-guide.current.start)}/></div></div> : <p>{selected ? 'Sem programação confirmada para este horário.' : 'Escolha um canal para consultar a programação.'}</p>}
          <div className="nero-tv-full-guide">{programmes(selected).filter(item=>item.start>clock).map(item=><div key={item.start}><span>{formatTime(item.start)}</span><b>{item.title}</b></div>)}</div>
        </div>}
      </aside>}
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
