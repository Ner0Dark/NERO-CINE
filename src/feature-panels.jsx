import React, { useState } from 'react';
import { CalendarDays, Search, SlidersHorizontal, ListPlus, Trash2, Play, RotateCcw, Users, Copy, Send, Bell, Clock3, Film, Tv, Star, Shuffle, ExternalLink, UserRound } from 'lucide-react';
import { LazyImage } from './LazyImage';

const IMG = 'https://image.tmdb.org/t/p/';
const titleOf = item => item?.title || item?.name || 'Sem título';
const poster = item => item?.poster_path ? `${IMG}w342${item.poster_path}` : '';

export function AdvancedSearchPanel({ filters, onChange, query, onQueryChange, onSearch, busy }) {
  const [expanded, setExpanded] = useState(!query.trim());
  const patch = (key, value) => onChange(old => ({ ...old, [key]: value }));
  return <section className={'feature-panel advanced-search-panel'+(expanded?'':' is-folded')}>
    <div className="feature-panel-heading"><div><span className="eyebrow"><SlidersHorizontal size={13}/> PESQUISA INTELIGENTE</span><h3>Encontre exatamente o que procura</h3></div><button type="button" aria-expanded={expanded} className="secondary-btn nero-filters-toggle" onClick={()=>setExpanded(!expanded)}>{expanded?'Recolher':'Filtros'}</button></div>
    <div className="advanced-search-grid">
      <label>Nome do título<input value={query} onChange={e=>onQueryChange(e.target.value)} placeholder="Buscar por nome"/></label>
      <label>Tipo<select value={filters.type} onChange={e=>patch('type',e.target.value)}><option value="movie">Filmes</option><option value="tv">Séries</option><option value="multi">Filmes e séries</option></select></label>
      <label>Gênero<select value={filters.genre} onChange={e=>patch('genre',e.target.value)}><option value="">Todos os gêneros</option><option value="28">Ação</option><option value="12">Aventura</option><option value="16">Animação</option><option value="35">Comédia</option><option value="80">Crime</option><option value="99">Documentário</option><option value="18">Drama</option><option value="14">Fantasia</option><option value="27">Terror</option><option value="9648">Mistério</option><option value="10749">Romance</option><option value="878">Ficção científica</option><option value="53">Suspense</option><option value="10752">Guerra</option></select></label>
      <label>Ano<input inputMode="numeric" type="number" min="1900" max="2100" placeholder="Ex.: 2026" value={filters.year} onChange={e=>patch('year',e.target.value)}/></label>
      <label>Nota mínima<select value={filters.rating} onChange={e=>patch('rating',e.target.value)}><option value="">Qualquer nota</option><option value="6">6+</option><option value="7">7+</option><option value="8">8+</option><option value="9">9+</option></select></label>
      <label>Ordenar por<select value={filters.sort} onChange={e=>patch('sort',e.target.value)}><option value="popularity.desc">Popularidade</option><option value="vote_average.desc">Melhor avaliados</option><option value="primary_release_date.desc">Mais recentes</option><option value="primary_release_date.asc">Mais antigos</option></select></label>
      <label>Idioma original<select value={filters.language||''} onChange={e=>patch('language',e.target.value)}><option value="">Todos</option>{Object.entries({pt:'Português',en:'Inglês',es:'Espanhol',ja:'Japonês',ko:'Coreano',fr:'Francês',hi:'Hindi'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      {!query.trim() && <><label>País de origem<select value={filters.country||''} onChange={e=>patch('country',e.target.value)}><option value="">Todos</option>{Object.entries({BR:'Brasil',US:'Estados Unidos',KR:'Coreia do Sul',JP:'Japão',GB:'Reino Unido',FR:'França',IN:'Índia'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      <label>Disponível no Brasil<select value={filters.provider||''} onChange={e=>patch('provider',e.target.value)}><option value="">Todas as plataformas</option><option value="8">Netflix</option><option value="119">Prime Video</option><option value="337">Disney+</option><option value="350">Apple TV+</option></select></label></>}
      <button type="button" className="primary-btn advanced-search-submit" onClick={()=>{onSearch();setExpanded(false);}} disabled={busy}><Search size={16}/>{busy?'Buscando…':'Aplicar filtros'}</button>
    </div>
  </section>;
}

export function DiscoverPanel({ mood, onMoodChange, onRoulette, onDiscover, loading }) {
  const moods = [
    ['dark','Sombrio','27,53,9648'], ['mind','Suspense psicológico','53,9648'], ['laugh','Leve e divertido','35,10751'],
    ['scifi','Ficção científica','878'], ['action','Adrenalina','28,12'], ['romance','Romance','10749'], ['adventure','Aventura','12,14'], ['crime','Crime e investigação','80,9648']
  ];
  return <section className="feature-panel discover-panel">
    <div className="feature-panel-heading"><div><span className="eyebrow">SEU PRÓXIMO FILME</span><h3>Descubra por estado de espírito</h3></div><button type="button" className="secondary-btn" onClick={onRoulette}><Shuffle size={16}/> Surpreenda-me</button></div>
    <div className="mood-grid">{moods.map(([id,label,genres])=><button key={id} type="button" className={mood===genres?'active':''} onClick={()=>{onMoodChange(genres);onDiscover(genres);}}>{label}<span>Explorar <span aria-hidden="true">→</span></span></button>)}</div>
    {loading && <div className="series-status">Procurando títulos...</div>}
  </section>;
}

export function CollectionManager({ collections, favorites, onCreate, onDelete, onOpen, onSaveFavorite }) {
  const [name, setName] = useState('');
  return <section className="feature-panel collection-manager">
    <div className="feature-panel-heading"><div><span className="eyebrow"><ListPlus size={13}/> SUA CURADORIA</span><h3>Coleções personalizadas</h3></div></div>
    <form className="collection-create" onSubmit={e=>{e.preventDefault();if(name.trim()){onCreate(name.trim());setName('');}}}>
      <input value={name} onChange={e=>setName(e.target.value)} maxLength={32} placeholder="Nome da coleção (ex.: Noite de terror)" aria-label="Nome da coleção"/>
      <button className="primary-btn" type="submit" disabled={!name.trim()}><ListPlus size={16}/> Criar coleção</button>
    </form>
    <div className="collection-list">{collections.map(collection=><article className="collection-card" key={collection.id}>
      <div className="collection-card-head"><div><b>{collection.name}</b><small>{collection.items.length} título(s)</small></div><button type="button" className="icon-action danger" onClick={()=>onDelete(collection.id)} aria-label={`Excluir ${collection.name}`}><Trash2 size={16}/></button></div>
      <div className="collection-thumbs">{collection.items.slice(0,5).map(entry=><button type="button" key={entry.key} onClick={()=>onOpen(entry.item)} title={titleOf(entry.item)}>{poster(entry.item)?<LazyImage src={poster(entry.item)} alt=""/>:<Film size={18}/>}</button>)}</div>
      <button className="secondary-btn collection-open" type="button" onClick={()=>onOpen({__collectionId:collection.id})}>Abrir coleção <ExternalLink size={14}/></button>
    </article>)}</div>
    {!collections.length && <div className="empty">Crie listas temáticas para organizar seus filmes e séries.</div>}
    {favorites.length>0 && <small className="feature-note">Sua lista de favoritos continua independente das coleções.</small>}
  </section>;
}

function releaseCountdown(date) {
  if (!date) return '';
  const now = new Date();
  const days = (Date.parse(date)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000;
  return days===0?' · Hoje':days===1?' · Amanhã':days>1?' · Em '+days+' dias':'';
}

export function ReleasePanel({ movies, series, onOpen, onEnableNotifications, notificationsEnabled, loading }) {
  const items = [...(movies||[]).map(item=>({...item,media_type:'movie'})), ...(series||[]).map(item=>({...item,media_type:'tv'}))]
    .sort((a,b)=>String(a.release_date||a.first_air_date||'').localeCompare(String(b.release_date||b.first_air_date||'')));
  return <section className="feature-panel release-panel">
    <div className="feature-panel-heading"><div><span className="eyebrow"><CalendarDays size={13}/> FIQUE POR DENTRO</span><h3>Calendário de lançamentos</h3></div><button type="button" className="secondary-btn" onClick={onEnableNotifications}><Bell size={15}/>{notificationsEnabled?'Avisos ativados':'Ativar avisos'}</button></div>
    <p className="feature-note">Estreias e títulos em exibição listados pela TMDB. Os avisos do navegador dependem de o Nero Cine estar aberto; notificações push em segundo plano exigem um serviço adicional.</p>
    {loading && <div className="series-status">Atualizando calendário de lançamentos…</div>}
    <div className="release-list">{items.map(item=><button type="button" className="release-item" key={`${item.media_type}-${item.id}`} onClick={()=>onOpen(item)}>
      <span className="release-date">{(item.release_date||item.first_air_date||'').slice(5,10).split('-').reverse().join('/') || '—'}<small>{(item.release_date||item.first_air_date||'').slice(0,4)}</small></span>
      <span className="release-poster">{poster(item)?<LazyImage src={poster(item)} alt=""/>:<Film size={18}/>}</span>
      <span className="release-copy"><b>{titleOf(item)}</b><small>{item.media_type==='tv'?'Série':'Filme'} · {item.vote_average>0?`★ ${item.vote_average.toFixed(1)}`:'Sem avaliação'}{releaseCountdown(item.release_date||item.first_air_date)}</small></span>
      <span className="release-arrow">›</span>
    </button>)}</div>
    {!loading && !items.length && <div className="empty">Não há lançamentos para exibir agora.</div>}
  </section>;
}

export function WrappedPanel({ history, favorites }) {
  const total = history.length;
  const finished = history.filter(item=>item.completed).length;
  const estimatedSeconds = history.reduce((sum,item)=>sum+(Number(item.watchedSeconds)||0),0);
  const genres = {};
  history.forEach(entry=>(entry.item?.genre_ids||[]).forEach(id=>{genres[id]=(genres[id]||0)+1;}));
  const genreNames = {28:'Ação',12:'Aventura',16:'Animação',35:'Comédia',80:'Crime',99:'Documentário',18:'Drama',14:'Fantasia',27:'Terror',9648:'Mistério',10749:'Romance',878:'Ficção científica',53:'Suspense'};
  const topGenre = Object.entries(genres).sort((a,b)=>b[1]-a[1])[0];
  return <section className="feature-panel wrapped-panel">
    <div className="feature-panel-heading"><div><span className="eyebrow"><Star size={13}/> SEU ANO NO CINEMA</span><h3>Nero Wrapped</h3></div><span className="wrapped-year">{new Date().getFullYear()}</span></div>
    <div className="wrapped-grid">
      <div><strong>{total}</strong><span>Títulos registrados</span></div><div><strong>{finished}</strong><span>Concluídos</span></div><div><strong>{favorites.length}</strong><span>Na sua lista</span></div><div><strong>{Math.floor(estimatedSeconds/3600)}h {Math.floor(estimatedSeconds/60)%60}min</strong><span>Tempo assistido estimado*</span></div>
    </div>
    <div className="wrapped-insight"><b>Seu gênero recorrente</b><span>{topGenre?genreNames[topGenre[0]]||'Variado':'Ainda não há dados suficientes'}</span></div>
    <small className="feature-note">* Estimativa calculada por eventos de reprodução enviados pelo player HTML5 próprio. Players externos em iframe não expõem duração nem tempo assistido ao Nero Cine.</small>
  </section>;
}

export function CastStrip({ cast, crew, onPerson }) {
  const director = (crew||[]).filter(person=>person.job==='Director' || person.job==='Creator').slice(0,3);
  const people = [...director, ...(cast||[]).slice(0,12)].filter((person,index,array)=>array.findIndex(p=>p.id===person.id)===index);
  if (!people.length) return null;
  return <section className="cast-section"><div className="section-heading compact"><h3>Elenco e equipe</h3><span>Conheça quem faz parte</span></div><div className="cast-strip">{people.map(person=><button type="button" className="cast-card" key={person.id} onClick={()=>onPerson(person)}>
    <span className="cast-photo">{person.profile_path?<LazyImage src={`${IMG}w185${person.profile_path}`} alt=""/>:<UserRound size={24}/>}</span><b>{person.name}</b><small>{person.job || person.character || 'Elenco'}</small>
  </button>)}</div></section>;
}

export function PersonPanel({ person, details, credits, onClose, onOpenTitle }) {
  if (!person) return null;
  const known = [...(credits?.cast || []), ...(credits?.crew || [])].sort((a,b)=>(b.popularity||0)-(a.popularity||0));
  return <div className="modal-backdrop person-backdrop" onClick={onClose}><section className="person-modal" role="dialog" aria-modal="true" onClick={event=>event.stopPropagation()}>
    <button type="button" className="close" onClick={onClose}>×</button>
    <div className="person-head"><div className="person-avatar">{person.profile_path?<LazyImage src={`${IMG}h632${person.profile_path}`} alt=""/>:<UserRound size={48}/>}</div><div><span className="eyebrow">ELENCO E FILMOGRAFIA</span><h2>{details?.name || person.name}</h2><p>{details?.known_for_department || person.known_for_department || 'Cinema e televisão'}{details?.birthday?` · ${details.birthday}`:''}</p></div></div>
    {details?.biography && <p className="person-bio">{details.biography}</p>}
    <h3>Filmografia</h3><div className="person-credits">{known.slice(0,36).map((item,index)=><button type="button" key={`${item.media_type}-${item.id}-${index}`} onClick={()=>onOpenTitle({...item,media_type:item.media_type || (item.title?'movie':'tv')})}>
      <span>{poster(item)?<LazyImage src={poster(item)} alt=""/>:<Film size={20}/>}</span><b>{titleOf(item)}</b><small>{(item.release_date||item.first_air_date||'').slice(0,4)} · {item.media_type==='tv'?'Série':'Filme'}</small>
    </button>)}</div>
  </section></div>;
}

export function CinePartyPanel({ supabase, room, setRoom, status, setStatus, onBroadcast, incoming, onApplyIncoming }) {
  const [typedRoom,setTypedRoom] = useState('');
  const createRoom = () => {
    const value = Math.random().toString(36).slice(2,8).toUpperCase();
    setRoom(value); setTypedRoom(value); setStatus('Conectando à sala…');
  };
  const joinRoom = event => { event.preventDefault(); const value=typedRoom.trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8); if(value){setRoom(value);setStatus('Conectando à sala…');} };
  const copyRoom = () => {
    const url = `${window.location.origin}${window.location.pathname}?cineparty=${encodeURIComponent(room)}`;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(()=>setStatus('Link da sala copiado.')).catch(()=>setStatus(`Código da sala: ${room}`));
    else setStatus(`Código da sala: ${room}`);
  };
  return <section className="feature-panel cineparty-panel">
    <div className="feature-panel-heading"><div><span className="eyebrow"><Users size={13}/> ASSISTA EM COMPANHIA</span><h3>CineParty</h3></div><span className="party-status">{status || (supabase?'Desconectado':'Supabase necessário')}</span></div>
    <p className="feature-note">Crie uma sala ou entre com um código para compartilhar o filme ou episódio que está selecionado. A sincronização de play/pause exige uma fonte de vídeo controlável; iframes externos não expõem esses controles ao Nero Cine.</p>
    {!supabase && <div className="series-status">Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para ativar salas entre dispositivos.</div>}
    <form className="party-join" onSubmit={joinRoom}><input aria-label="Código da sala" placeholder="Código da sala" value={typedRoom} onChange={e=>setTypedRoom(e.target.value.toUpperCase())} maxLength={8}/><button className="secondary-btn" disabled={!supabase || !typedRoom.trim()}>Entrar</button><button type="button" className="primary-btn" disabled={!supabase} onClick={createRoom}>Criar sala</button></form>
    {room && <div className="party-room"><b>Sala {room}</b><button type="button" className="secondary-btn" onClick={copyRoom}><Copy size={15}/> Copiar convite</button><button type="button" className="secondary-btn" onClick={()=>onBroadcast()}><Send size={15}/> Compartilhar seleção</button></div>}
    {incoming && <div className="party-incoming"><span><b>{incoming.title}</b><small>{incoming.mediaType==='tv'?`Temporada ${incoming.season} · Episódio ${incoming.episode}`:'Filme'} enviado pela sala.</small></span><button className="primary-btn" type="button" onClick={onApplyIncoming}>Abrir título</button></div>}
  </section>;
}
