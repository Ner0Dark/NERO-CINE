import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Play, Plus, Check, X, Menu, Clapperboard, Film, Tv,
  Heart, LogIn, LogOut, Shield, Sparkles, ChevronRight, User, History, SkipForward, Trash2, Home
} from 'lucide-react';
import { supabase } from './supabase';
import { DEMO, demoFor } from './demo';
import { useRotation, Row, tilt, untilt } from './fx';
import { useCatalogo, OndeAssistir } from './extras';
import { Player } from './upscale';
import { EmbedPlayer } from './EmbedPlayer';
import { LazyImage } from './LazyImage';
import { InstallApp } from './InstallApp';
import './fx.css';

const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
// EmbedMovies aceita IDs numéricos do TMDB ou IDs IMDb.
const EMBED_MOVIES = { id: 'embedmovies', name: 'EmbedMovies', movie: 'https://myembed.biz/filme/{id}', series: 'https://myembed.biz/serie/{id}/{season}/{episode}' };
function titleOf(item) { return item.title || item.name || 'Sem título'; }
function poster(item) { return item.poster_path ? IMG + 'w342' + item.poster_path : item.art || ''; }
function backdrop(item) { return item.backdrop_path ? IMG + 'w1280' + item.backdrop_path : item.wide || ''; }

function load(k, d) { try { return JSON.parse(window.localStorage.getItem(k)) || d; } catch (_) { return d; } }
function save(k, value) { try { window.localStorage.setItem(k, JSON.stringify(value)); } catch (_) { /* armazenamento pode estar indisponível em navegadores de TV */ } }
function revealFocused(node) {
  if (!node || typeof node.scrollIntoView !== 'function') return;
  try { node.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) { try { node.scrollIntoView(false); } catch (__) {} }
}
const CATS = {
  animes: ['Animes', 'tv', 'with_genres=16&with_original_language=ja'],
  doramas: ['Doramas', 'tv', 'with_genres=18&with_original_language=ko'],
  docs: ['Documentários', 'movie', 'with_genres=99'],
  reality: ['Reality', 'tv', 'with_genres=10764']
};

export default function App() {
  const [catItems, setCatItems] = useState([]);
  const [fail, setFail] = useState(false);
  const [section, setSection] = useState('home');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [trending, setTrending] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [favorites, setFavorites] = useState(() => load('nero2-favs', []));
  const [watchHistory, setWatchHistory] = useState(() => load('nero2-watch-history', []));
  const lastProgressSave = useRef(0);
  const [selected, setSelected] = useState(null);
  const [trailer, setTrailer] = useState('');
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [adminTitle, setAdminTitle] = useState('');
  const [adminUrl, setAdminUrl] = useState('');
  const [customItems, setCustomItems] = useState([]);
  const [players, setPlayers] = useState(() => load('nero2-players', []).filter(p => !p.movie.includes('myembed.')));
  useEffect(() => { save('nero2-players', players); }, [players]);
  const [activePlayer, setActivePlayer] = useState('embedmovies');
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [tvSeasons, setTvSeasons] = useState([]);
  const [seasonEpisodes, setSeasonEpisodes] = useState([]);
  const [seasonsLoading, setSeasonsLoading] = useState(false);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState('');
  const detailRequest = useRef(0);
  const seasonRequest = useRef(0);
  const detailModalRef = useRef(null);
  const playerSectionRef = useRef(null);
  const [playerName, setPlayerName] = useState('');
  const [playerMovieUrl, setPlayerMovieUrl] = useState('');
  const [playerSeriesUrl, setPlayerSeriesUrl] = useState('');

  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { document.body.style.overflow = selected || authOpen ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [selected, authOpen]);

  // Detecta o navegador integrado das TVs LG (webOS 5 / Chromium 68 no modelo de referência).
  useEffect(() => {
    const ua = (window.navigator && window.navigator.userAgent) || '';
    const isWebOS = /web0s|webos/i.test(ua) || Boolean(window.PalmSystem);
    if (isWebOS) document.documentElement.classList.add('nero-webos-tv');
    return () => document.documentElement.classList.remove('nero-webos-tv');
  }, []);
  useEffect(() => {
    if (selected && detailModalRef.current) detailModalRef.current.scrollTop = 0;
  }, [selected?.id]);

  const key = (import.meta.env.VITE_TMDB_API_KEY || "").replace(/^COLOQUE.*/, "");
  const livre = useCatalogo(key);

  async function tmdb(path) {
    if (!key) return demoFor(path, CATS);
    try {
    const res = await fetch(`${API}${path}${path.includes('?') ? '&' : '?'}api_key=${key}&language=pt-BR`);
    if (!res.ok) throw new Error('Não foi possível carregar o catálogo.');
    const data = await res.json();
    return (data.results || []).filter(x => x.media_type !== "person").map(x => ({ ...x, media_type: x.media_type || (x.title ? "movie" : "tv") }));
    } catch { setFail(true); return demoFor(path, CATS); }
  }

  useEffect(() => {
    let alive = true;
    // Populate each catalog row independently so slower TMDB endpoints do not
    // hold back the entire home screen, which is especially helpful on TVs.
    tmdb('/trending/all/week').then(items => { if (alive) setTrending(items); }).catch(() => {});
    tmdb('/movie/popular').then(items => { if (alive) setMovies(items); }).catch(() => {});
    tmdb('/tv/popular').then(items => { if (alive) setSeries(items); }).catch(() => {});
    return () => { alive = false; };
  }, [key]);

  useEffect(() => {
    save('nero2-favs', favorites);
  }, [favorites]);

  useEffect(() => {
    save('nero2-watch-history', watchHistory);
  }, [watchHistory]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => handleSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => handleSession(session));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSession(session) {
    const current = session?.user || null;
    setUser(current);
    setIsAdmin(false);
    if (current && supabase) {
      const { data } = await supabase.from('profiles').select('role').eq('id', current.id).maybeSingle();
      setIsAdmin(data?.role === 'admin');
    }
  }

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const timer = setTimeout(async () => {
      try { setResults((await tmdb(`/search/multi?query=${encodeURIComponent(query)}`)).filter(x => x.media_type !== 'person')); }
      catch { setResults([]); }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, key]);

  useEffect(() => {
    const c = CATS[section];
    setCatItems([]);
    if (!c) return;
    let alive = true;
    tmdb(`/discover/${c[1]}?${c[2]}&sort_by=popularity.desc`)
      .then(l => alive && setCatItems(l.map(i => ({ ...i, media_type: c[1] })))).catch(() => {});
    return () => { alive = false; };
  }, [section]);

  useEffect(() => {
    const onKey = e => {
      const code = e.keyCode || e.which || 0;
      const keyName = e.key || '';
      const isBack = keyName === 'Escape' || keyName === 'Back' || keyName === 'BrowserBack'
        || keyName === 'GoBack' || keyName === 'Backspace' || code === 461 || code === 10009;

      if (isBack) {
        e.preventDefault();
        if (mobileMoreOpen) { setMobileMoreOpen(false); return; }
        if (mobileSearchOpen) { setMobileSearchOpen(false); return; }
        if (authOpen) { setAuthOpen(false); return; }
        if (selected) { setSelected(null); return; }
        return;
      }

      // Algumas versões do controle Smart Magic reportam OK como keyCode 23.
      // Enter (13) fica com o comportamento nativo dos elementos button.
      if ((keyName === 'OK' || keyName === 'Accept' || code === 23) && document.activeElement) {
        const active = document.activeElement;
        if (active && typeof active.click === 'function' && !/INPUT|TEXTAREA|SELECT/.test(active.tagName || '')) {
          e.preventDefault();
          active.click();
        }
        return;
      }

      let direction = keyName;
      if (code === 37) direction = 'ArrowLeft';
      else if (code === 38) direction = 'ArrowUp';
      else if (code === 39) direction = 'ArrowRight';
      else if (code === 40) direction = 'ArrowDown';
      const directions = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      if (directions.indexOf(direction) === -1) return;

      const active = document.activeElement;
      const tag = active && active.tagName ? active.tagName : '';
      // Selects e campos de texto precisam manter a navegação nativa do controle.
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;

      const scope = document.querySelector('.modal-backdrop') || document.querySelector('.app') || document;
      const selector = 'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const candidates = Array.prototype.slice.call(scope.querySelectorAll(selector)).filter(node => {
        if (node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (!candidates.length) return;

      if (candidates.indexOf(active) === -1) {
        candidates[0].focus();
        revealFocused(candidates[0]);
        e.preventDefault();
        return;
      }

      const from = active.getBoundingClientRect();
      const cx = from.left + from.width / 2;
      const cy = from.top + from.height / 2;
      const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight';
      let best = null;
      let bestScore = Infinity;

      candidates.forEach(node => {
        if (node === active) return;
        const rect = node.getBoundingClientRect();
        const nx = rect.left + rect.width / 2;
        const ny = rect.top + rect.height / 2;
        const dx = nx - cx;
        const dy = ny - cy;
        const inDirection = direction === 'ArrowRight' ? dx > 4
          : direction === 'ArrowLeft' ? dx < -4
          : direction === 'ArrowDown' ? dy > 4 : dy < -4;
        if (!inDirection) return;
        const primary = horizontal ? Math.abs(dx) : Math.abs(dy);
        const secondary = horizontal ? Math.abs(dy) : Math.abs(dx);
        const score = primary + secondary * 1.65;
        if (score < bestScore) { best = node; bestScore = score; }
      });

      if (best) {
        best.focus();
        revealFocused(best);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey, false);
    return () => window.removeEventListener('keydown', onKey, false);
  }, [authOpen, selected, mobileMoreOpen, mobileSearchOpen]);

  function watchKey(item) {
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    return `${type}-${item.id}`;
  }

  function recordWatch(item, changes = {}) {
    if (!item?.id) return;
    const key = watchKey(item);
    setWatchHistory(old => {
      const previous = old.find(entry => entry.key === key);
      const next = {
        ...(previous || {}), key, item,
        mediaType: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        updatedAt: Date.now(), completed: false,
        ...changes
      };
      return [next, ...old.filter(entry => entry.key !== key)].slice(0, 40);
    });
  }

  async function openDetails(item) {
    setMobileSearchOpen(false);
    setMobileMoreOpen(false);
    const requestId = ++detailRequest.current;
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    const resume = watchHistory.find(entry => entry.key === watchKey(item));
    setSeason(resume?.season ?? 1);
    setEpisode(resume?.episode ?? 1);
    recordWatch(item, resume ? {} : (type === 'tv' ? { season: 1, episode: 1 } : {}));
    setSelected(item);
    setTrailer('');
    setTvSeasons([]);
    setSeasonEpisodes([]);
    setSeriesError('');
    setSeasonsLoading(type === 'tv' && Boolean(key) && !item.art);
    setEpisodesLoading(false);
    if (!key || item.art) return;

    if (type === 'tv') {
      try {
        const res = await fetch(`${API}/tv/${item.id}?api_key=${key}&language=pt-BR`);
        if (!res.ok) throw new Error('Não foi possível carregar as temporadas.');
        const details = await res.json();
        if (requestId !== detailRequest.current) return;
        const seasons = (details.seasons || []).filter(s => Number.isInteger(s.season_number));
        setTvSeasons(seasons);
        const preferred = seasons.find(s => s.season_number === resume?.season)
          || seasons.find(s => s.season_number === 1)
          || seasons.find(s => s.season_number > 0)
          || seasons[0];
        setSeason(preferred?.season_number ?? 1);
        if (!seasons.length) setSeriesError('A TMDB não retornou temporadas para esta série.');
      } catch (error) {
        if (requestId === detailRequest.current) setSeriesError(error.message || 'Erro ao carregar temporadas.');
      } finally {
        if (requestId === detailRequest.current) setSeasonsLoading(false);
      }
    }

    try {
      const res = await fetch(`${API}/${type}/${item.id}/videos?api_key=${key}&language=pt-BR`);
      const data = await res.json();
      if (requestId !== detailRequest.current) return;
      const video = (data.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer')
        || (data.results || []).find(v => v.site === 'YouTube');
      setTrailer(video?.key || '');
    } catch {
      if (requestId === detailRequest.current) setTrailer('');
    }
  }

  useEffect(() => {
    const isSeries = selected && (selected.media_type === 'tv' || selected.first_air_date);
    if (!isSeries || !key || !tvSeasons.length) {
      setSeasonEpisodes([]);
      return;
    }
    const requestId = ++seasonRequest.current;
    let alive = true;
    setEpisodesLoading(true);
    setSeriesError('');
    fetch(`${API}/tv/${selected.id}/season/${season}?api_key=${key}&language=pt-BR`)
      .then(res => {
        if (!res.ok) throw new Error('Não foi possível carregar os episódios desta temporada.');
        return res.json();
      })
      .then(data => {
        if (!alive || requestId !== seasonRequest.current) return;
        const episodes = data.episodes || [];
        setSeasonEpisodes(episodes);
        if (episodes.length) {
          const saved = watchHistory.find(entry => entry.key === watchKey(selected) && entry.season === season);
          const preferredEpisode = episodes.find(ep => ep.episode_number === saved?.episode) || episodes[0];
          setEpisode(preferredEpisode.episode_number);
          const historyKey = watchKey(selected);
          setWatchHistory(old => {
            const previous = old.find(entry => entry.key === historyKey);
            const next = {
              ...(previous || {}), key: historyKey, item: selected, mediaType: 'tv',
              season, episode: preferredEpisode.episode_number,
              episodeName: preferredEpisode.name || `Episódio ${preferredEpisode.episode_number}`,
              episodeStill: preferredEpisode.still_path ? `${IMG}w300${preferredEpisode.still_path}` : '',
              updatedAt: Date.now(), completed: false
            };
            return [next, ...old.filter(entry => entry.key !== historyKey)].slice(0, 40);
          });
        }
      })
      .catch(error => {
        if (alive && requestId === seasonRequest.current) {
          setSeasonEpisodes([]);
          setSeriesError(error.message || 'Erro ao carregar episódios.');
        }
      })
      .finally(() => {
        if (alive && requestId === seasonRequest.current) setEpisodesLoading(false);
      });
    return () => { alive = false; };
  }, [selected?.id, selected?.media_type, selected?.first_air_date, season, key, tvSeasons.length]);

  function toggleFavorite(item) {
    const id = `${item.media_type || (item.first_air_date ? 'tv' : 'movie')}-${item.id}`;
    setToast(isFavorite(item) ? 'Removido da sua lista' : 'Salvo na sua lista');
    setFavorites(old => old.some(x => x.key === id)
      ? old.filter(x => x.key !== id)
      : [...old, { key: id, item }]);
  }
  function isFavorite(item) {
    const id = `${item.media_type || (item.first_air_date ? 'tv' : 'movie')}-${item.id}`;
    return favorites.some(x => x.key === id);
  }

  function addPlayer(e) {
    e.preventDefault();
    const cleanName = playerName.trim();
    if (!cleanName || !playerMovieUrl.trim()) return;
    const id = `custom-${Date.now()}`;
    setPlayers(old => [...old, {
      id, name: cleanName, movie: playerMovieUrl.trim(),
      series: playerSeriesUrl.trim() || playerMovieUrl.trim()
    }]);
    setPlayerName('');
    setPlayerMovieUrl('');
    setPlayerSeriesUrl('');
  }

  function removePlayer(id) {
    setPlayers(old => old.filter(p => p.id !== id));
    if (activePlayer === id) setActivePlayer('');
  }

  function playerUrl(item) {
    const player = activePlayer === EMBED_MOVIES.id
      ? EMBED_MOVIES
      : (players.find(p => p.id === activePlayer) || EMBED_MOVIES);
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    const template = type === 'tv' ? player.series : player.movie;
    const safeTemplate = String(template || '');
    return safeTemplate
      .split('{id}').join(encodeURIComponent(item.id))
      .split('{season}').join(encodeURIComponent(season))
      .split('{episode}').join(encodeURIComponent(episode))
      .split('{type}').join(type);
  }

  function scrollPlayerIntoView() {
    const modal = detailModalRef.current;
    const target = playerSectionRef.current;
    if (!modal || !target) return;

    const modalRect = modal.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const nextTop = Math.max(0, modal.scrollTop + targetRect.top - modalRect.top - 14);
    // Numeric scrollTo is supported more broadly by older TV browsers than
    // the newer options-object form. Fall back to scrollTop if unavailable.
    if (typeof modal.scrollTo === 'function') {
      try { modal.scrollTo(0, nextTop); return; } catch (_) { /* use scrollTop below */ }
    }
    modal.scrollTop = nextTop;
  }

  function schedulePlayerScroll() {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => window.requestAnimationFrame(scrollPlayerIntoView));
    } else {
      setTimeout(scrollPlayerIntoView, 120);
    }
  }

  function selectEpisode(ep) {
    setEpisode(ep.episode_number);
    recordWatch(selected, {
      season, episode: ep.episode_number,
      episodeName: ep.name || `Episódio ${ep.episode_number}`,
      episodeStill: ep.still_path ? `${IMG}w300${ep.still_path}` : ''
    });
    schedulePlayerScroll();
  }

  function playNextEpisode() {
    if (!selected || !(selected.media_type === 'tv' || selected.first_air_date)) return false;
    const index = seasonEpisodes.findIndex(ep => ep.episode_number === episode);
    if (index >= 0 && index < seasonEpisodes.length - 1) {
      selectEpisode(seasonEpisodes[index + 1]);
      return true;
    }
    const nextSeason = tvSeasons
      .filter(item => item.season_number > season && (item.episode_count ?? 0) > 0)
      .sort((a, b) => a.season_number - b.season_number)[0];
    if (nextSeason) {
      setSeason(nextSeason.season_number);
      setEpisode(1);
      recordWatch(selected, { season: nextSeason.season_number, episode: 1, episodeName: 'Carregando próximo episódio', episodeStill: '' });
      return true;
    }
    setToast('Você chegou ao último episódio disponível.');
    return false;
  }

  function handleVideoProgress(currentTime, duration) {
    if (!selected || !Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return;
    const now = Date.now();
    if (now - lastProgressSave.current < 8000) return;
    lastProgressSave.current = now;
    recordWatch(selected, { progress: currentTime, duration, completed: false });
  }

  function handleVideoEnded() {
    if (selected) recordWatch(selected, { progress: 0, duration: 0, completed: true });
    if (selected?.media_type === 'tv' || selected?.first_air_date) playNextEpisode();
    else setToast('Reprodução concluída.');
  }

  function clearWatchHistory() {
    setWatchHistory([]);
    setToast('Histórico apagado.');
  }

  async function authenticate(e) {
    e.preventDefault(); setAuthMessage('');
    if (!supabase) { setAuthMessage('Configure o Supabase no arquivo .env para ativar login.'); return; }
    const action = authMode === 'login'
      ? supabase.auth.signInWithPassword({ email, password })
      : supabase.auth.signUp({ email, password });
    const { error } = await action;
    setAuthMessage(error ? error.message : (authMode === 'login' ? 'Login realizado.' : 'Cadastro iniciado. Verifique seu e-mail.'));
    if (!error && authMode === 'login') setAuthOpen(false);
  }

  async function logout() { if (supabase) await supabase.auth.signOut(); }
  async function addCustom(e) {
    e.preventDefault();
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.from('custom_titles').insert({ title: adminTitle, video_url: adminUrl, created_by: user.id });
    if (error) alert(error.message);
    else { setAdminTitle(''); setAdminUrl(''); alert('Título cadastrado!'); }
  }

  const continueHistory = watchHistory.filter(entry => !entry.completed);
  const slides = (trending.length ? trending : DEMO).slice(0, 5);
  const rot = useRotation(slides.length);
  const featured = slides[rot.i] || DEMO[0];
  const card = item => <MovieCard key={`${item.media_type||'movie'}-${item.id}`} item={item} onOpen={openDetails} favorite={isFavorite(item)} onFavorite={toggleFavorite}/>;
  const currentList = useMemo(() => {
    if (section === 'movies') return [...livre, ...movies];
    if (section === 'series') return series;
    if (section === 'favorites') return favorites.map(x => x.item);
    if (section === 'continue' || section === 'history') return watchHistory.map(entry => entry.item);
    if (section === 'search') return [...livre.filter(m => m.title.toLowerCase().includes(query.trim().toLowerCase())), ...results];
    if (CATS[section]) return catItems;
    return trending;
  }, [section, movies, series, favorites, watchHistory, results, trending, catItems, query, livre]);

  const heading = ({home:'Em destaque', movies:'Filmes', series:'Séries', favorites:'Minha lista', continue:'Continuar assistindo', history:'Histórico', search:'Resultados da busca', admin:'Painel administrativo'})[section] || CATS[section]?.[0];

  function go(next) { setSection(next); setQuery(''); setSelected(null); setMobileSearchOpen(false); setMobileMoreOpen(false); }

  return <div className={`app${selected || authOpen ? ' has-modal' : ''}`}>
    <header className="topbar">
      <button className="brand" onClick={() => go('home')} aria-label="NERO CINE — início"><span className="brand-mark">N</span><span>NERO<span className="brand-light">CINE</span></span></button>
      <nav className="nav" aria-label="Navegação principal">
        <button className={section==='home'?'active':''} onClick={()=>go('home')}>Início</button>
        <button className={section==='movies'?'active':''} onClick={()=>go('movies')}>Filmes</button>
        <button className={section==='series'?'active':''} onClick={()=>go('series')}>Séries</button>
        <button className={section==='favorites'?'active':''} onClick={()=>go('favorites')}>Minha lista</button>
        <button className={section==='continue'?'active':''} onClick={()=>go('continue')}>Continuar</button>
        <button className={section==='history'?'active':''} onClick={()=>go('history')}>Histórico</button>
        {Object.entries(CATS).map(([k,c])=><button key={k} className={section===k?'active':''} onClick={()=>go(k)}>{c[0]}</button>)}
        {isAdmin && <button onClick={()=>go('admin')}>Admin</button>}
      </nav>
      <div className={`top-actions${mobileSearchOpen ? ' mobile-search-open' : ''}`}>
        <button type="button" className="mobile-search-toggle" onClick={()=>setMobileSearchOpen(open=>!open)} aria-label={mobileSearchOpen ? 'Fechar busca' : 'Abrir busca'} aria-expanded={mobileSearchOpen}><Search size={19}/></button>
        <div className="searchbox"><Search size={17}/><input aria-label="Buscar filmes e séries" value={query} onChange={e=>{setQuery(e.target.value);setSection(e.target.value?'search':'home')}} placeholder="Buscar filmes e séries..."/>{query && <button aria-label="Limpar busca" onClick={()=>{setQuery('');setResults([]);setSection('home');}}><X size={15}/></button>}</div>
        {user ? <button className="user-chip" onClick={logout} aria-label="Sair da conta"><User size={16}/><span>Sair</span><LogOut size={15}/></button> : <button className="login-btn" onClick={()=>setAuthOpen(true)} aria-label="Entrar"><LogIn size={16}/><span>Entrar</span></button>}
      </div>
    </header>
    <InstallApp />
    <nav className="mobile-bottom-nav" aria-label="Navegação do celular">
      <button type="button" className={section==='home'?'active':''} onClick={()=>go('home')}><Home size={19}/><span>Início</span></button>
      <button type="button" className={section==='movies'?'active':''} onClick={()=>go('movies')}><Film size={19}/><span>Filmes</span></button>
      <button type="button" className={section==='series'?'active':''} onClick={()=>go('series')}><Tv size={19}/><span>Séries</span></button>
      <button type="button" className={section==='favorites'?'active':''} onClick={()=>go('favorites')}><Heart size={19}/><span>Minha lista</span></button>
      <button type="button" className={mobileMoreOpen?'active':''} onClick={()=>setMobileMoreOpen(open=>!open)} aria-expanded={mobileMoreOpen}><Menu size={19}/><span>Mais</span></button>
    </nav>
    {mobileMoreOpen && <div className="mobile-more-backdrop" onClick={()=>setMobileMoreOpen(false)}>
      <section className="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Mais opções" onClick={event=>event.stopPropagation()}>
        <div className="mobile-more-handle"/>
        <div className="mobile-more-heading"><div><b>Explorar NERO CINE</b><small>Mais opções de navegação</small></div><button type="button" onClick={()=>setMobileMoreOpen(false)} aria-label="Fechar menu"><X size={19}/></button></div>
        <div className="mobile-more-grid">
          <button type="button" onClick={()=>go('continue')}><Play size={18}/><span>Continuar assistindo</span></button>
          <button type="button" onClick={()=>go('history')}><History size={18}/><span>Histórico</span></button>
          {Object.entries(CATS).map(([k,c])=><button type="button" key={k} onClick={()=>go(k)}><Clapperboard size={18}/><span>{c[0]}</span></button>)}
          {isAdmin && <button type="button" onClick={()=>go('admin')}><Shield size={18}/><span>Painel administrativo</span></button>}
          {user && <button type="button" onClick={()=>{logout();setMobileMoreOpen(false);}}><LogOut size={18}/><span>Sair da conta</span></button>}
        </div>
      </section>
    </div>}

    {section==='home' && <section className="hero" onMouseEnter={()=>rot.setPaused(true)} onMouseLeave={()=>rot.setPaused(false)} onFocus={()=>rot.setPaused(true)} onBlur={()=>rot.setPaused(false)}><div className="hero-bg" key={featured.id} style={backdrop(featured)?{backgroundImage:`linear-gradient(90deg,#090910 5%,rgba(9,9,16,.78) 45%,rgba(9,9,16,.1)),linear-gradient(0deg,#090910,transparent 55%),url("${backdrop(featured)}")`}:{}}/>
      <div className="hero-content" key={featured.id}>
        <div className="eyebrow"><Sparkles size={14}/> SEU UNIVERSO DE ENTRETENIMENTO</div>
        <h1>{titleOf(featured)}</h1>
        <p>{featured.overview || 'Descubra histórias incríveis, grandes estreias e mundos que esperam por você.'}</p>
        <div className="hero-meta">{featured.vote_average>0 && <span className="rating">★ {featured.vote_average.toFixed(1)}</span>}<span>{featured.media_type==='tv'?'Série':'Filme'}</span></div>
        <div className="hero-buttons"><button className="primary-btn" onClick={()=>openDetails(featured)}><Play size={18} fill="currentColor"/> Explorar título</button><button className="secondary-btn" onClick={()=>toggleFavorite(featured)}>{isFavorite(featured)?<Check size={18}/>:<Plus size={18}/>} Minha lista</button></div>
      </div>
      <div className="dots">{slides.map((m,n)=><button key={m.id} aria-label={`Destaque ${n+1}: ${titleOf(m)}`} className={n===rot.i?'on':''} onClick={()=>rot.setI(n)}/>)}</div>
    </section>}

    <main className="content">
      {section!=='home' && <div className="section-heading"><h2>{heading}</h2></div>}

      {section==='admin' ? <section className="admin-panel"><div className="admin-title"><Shield/><div><h3>Central de conteúdo</h3><p>Cadastre links de vídeos próprios ou licenciados.</p></div></div>{isAdmin ? <>
        <form onSubmit={addCustom} className="admin-form"><input required placeholder="Nome do título" value={adminTitle} onChange={e=>setAdminTitle(e.target.value)}/><input required type="url" placeholder="URL autorizada do vídeo" value={adminUrl} onChange={e=>setAdminUrl(e.target.value)}/><button className="primary-btn"><Plus size={17}/> Adicionar título</button></form>
        <div className="player-admin">
          <h3>Servidores de reprodução</h3>
          <p>Adicione players que você controla ou tem autorização para incorporar. Use os marcadores {`{id}`}, {`{season}`} e {`{episode}`} nas URLs.</p>
          <form onSubmit={addPlayer} className="player-admin-form">
            <input required placeholder="Nome do player (ex.: Player 2)" value={playerName} onChange={e=>setPlayerName(e.target.value)}/>
            <input required type="url" placeholder="URL de filme: https://site/embed/{id}" value={playerMovieUrl} onChange={e=>setPlayerMovieUrl(e.target.value)}/>
            <input type="url" placeholder="URL de série: https://site/serie/{id}/{season}/{episode}" value={playerSeriesUrl} onChange={e=>setPlayerSeriesUrl(e.target.value)}/>
            <button className="primary-btn"><Plus size={17}/> Adicionar player</button>
          </form>
          <div className="player-admin-list">{players.map(p=><div className="player-admin-row" key={p.id}><span>{p.name}</span><small>{'Player autorizado'}</small><button onClick={()=>removePlayer(p.id)} type="button">Remover</button></div>)}</div>
        </div>
      </> : <p>Área restrita a administradores.</p>}</section>
      : section==='home' ? <>
        {continueHistory.length > 0 && <Row title="Continuar assistindo">{continueHistory.slice(0,10).map(entry => <WatchCard key={entry.key} entry={entry} onOpen={openDetails}/>)}</Row>}
        {[['Assista agora no NERO CINE',livre],['Em alta',trending],['Filmes',movies],['Séries',series]].map(([t,l])=><Row key={t} title={t}>{l.slice(0,18).map(card)}</Row>)}
      </>
      : section==='continue' || section==='history' ? <>
        {section==='history' && watchHistory.length > 0 && <div className="history-actions"><span>{watchHistory.length} título(s) no histórico</span><button type="button" className="secondary-btn" onClick={clearWatchHistory}><Trash2 size={15}/> Limpar histórico</button></div>}
        <div className="watch-grid">{(section==='continue' ? continueHistory : watchHistory).map(entry => <WatchCard key={entry.key} entry={entry} onOpen={openDetails}/>)}</div>
        {!(section==='continue' ? continueHistory : watchHistory).length && <div className="empty">{section==='continue' ? 'Nada pendente por enquanto. Abra um filme ou episódio para ele aparecer aqui.' : 'Seu histórico está vazio. Os títulos que você abrir aparecerão aqui.'}</div>}
      </>
      : <div className="movie-grid" key={section}>{currentList.map(card)}</div>}
      {(!key || fail) && <div className="notice"><Sparkles size={18}/><div><b>{fail?'TMDB indisponível ou chave inválida':'Modo demonstração'}</b><p>Títulos fictícios. Para o catálogo real, copie <code>.env.example</code> para <code>.env</code>, coloque sua chave TMDB e reinicie.</p></div></div>}
      {section==='favorites' && favorites.length===0 && <div className="empty">Sua lista está vazia. Explore o catálogo e salve seus títulos favoritos.</div>}
      {section==='search' && query && currentList.length===0 && <div className="empty">Buscando ou nenhum resultado encontrado.</div>}
    </main>

    <footer><div className="footer-brand">NERO<span>CINE</span></div><p>YOUR CINEMA. YOUR UNIVERSE.</p><small>Catálogo informativo. Disponibilidade de vídeos depende dos direitos e das fontes autorizadas.</small><small>This product uses the TMDB API but is not endorsed or certified by TMDB.</small></footer>
    <div className="toast" role="status">{toast}</div>

    {selected && <div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="detail-modal" ref={detailModalRef} onClick={e=>e.stopPropagation()}>
      <button className="close" onClick={()=>setSelected(null)}><X/></button>
      <div className="detail-cover" style={backdrop(selected)?{backgroundImage:`linear-gradient(0deg,#11111b,transparent),url("${backdrop(selected)}")`}:{}}/>
      <div className="detail-body"><div className="eyebrow">NERO CINE • {selected.media_type==='tv'?'SÉRIE':'FILME'}</div><h2>{titleOf(selected)}</h2><p>{selected.overview || 'Sinopse não disponível.'}</p><div className="hero-meta">{selected.vote_average>0 && <span className="rating">★ {selected.vote_average.toFixed(1)}</span>}<span>{(selected.release_date||selected.first_air_date||'').slice(0,4)}</span></div>
        <div className="hero-buttons"><button className="secondary-btn" onClick={()=>toggleFavorite(selected)}>{isFavorite(selected)?<Check/>:<Heart/>} {isFavorite(selected)?'Salvo':'Favoritar'}</button>{watchHistory.find(entry=>entry.key===watchKey(selected))?.mediaType==='tv' && <span className="resume-pill"><History size={14}/> Retomar T{String(watchHistory.find(entry=>entry.key===watchKey(selected))?.season ?? season).padStart(2,'0')} · E{String(watchHistory.find(entry=>entry.key===watchKey(selected))?.episode ?? episode).padStart(2,'0')}</span>}</div>
        {key && !selected.art && <OndeAssistir item={selected} apiKey={key}/>}
        {selected.file ? <Player key={selected.file} src={selected.file} initialTime={watchHistory.find(entry=>entry.key===watchKey(selected))?.progress || 0} onProgress={handleVideoProgress} onEnded={handleVideoEnded}/> : selected.yt ? <><div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${selected.yt}`} title={selected.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen/></div><p className="player-disclaimer">{selected.license} · studio.blender.org</p></> : <>
        <>{(selected.media_type==='tv' || selected.first_air_date) && <section className="series-browser">
          <div className="series-browser-heading"><div><span className="eyebrow">GUIA DA SÉRIE</span><h3>Temporadas e episódios</h3></div><span className="series-count">{tvSeasons.length ? `${tvSeasons.length} temporada(s)` : 'Catálogo TMDB'}</span></div>
          {seasonsLoading && <div className="series-status">Carregando temporadas...</div>}
          {!key && <div className="series-status">Configure sua chave da TMDB no arquivo <code>.env</code> para carregar as imagens e descrições dos episódios.</div>}
          {seriesError && <div className="series-status series-error">{seriesError}</div>}
          {!seasonsLoading && key && !tvSeasons.length && !seriesError && <div className="series-status">Informações de temporadas indisponíveis para este título.</div>}
          {tvSeasons.length > 0 && <>
            <div className="season-strip" aria-label="Selecionar temporada">
              {tvSeasons.map(s => <button type="button" key={s.id || s.season_number} className={`season-card ${season===s.season_number?'active':''}`} onClick={()=>{setSeason(s.season_number);setEpisode(1);}}>
                <span className="season-poster">{s.poster_path ? <LazyImage src={`${IMG}w185${s.poster_path}`} alt=""/> : poster(selected) ? <LazyImage src={poster(selected)} alt=""/> : <Tv size={22}/>}</span>
                <span className="season-card-copy"><b>{s.name || `Temporada ${s.season_number}`}</b><small>{s.episode_count ?? '—'} episódios</small>{s.air_date && <small>{s.air_date.slice(0,4)}</small>}</span>
              </button>)}
            </div>
            <div className="episodes-heading"><div><b>{tvSeasons.find(s=>s.season_number===season)?.name || `Temporada ${season}`}</b><small>{seasonEpisodes.length ? `${seasonEpisodes.length} episódios disponíveis` : 'Selecione um episódio para reproduzir'}</small></div><span>EPISÓDIOS</span></div>
            {episodesLoading ? <div className="series-status">Carregando episódios...</div> : seasonEpisodes.length ? <div className="episodes-grid">
              {seasonEpisodes.map(ep => <button type="button" key={ep.id || `${season}-${ep.episode_number}`} className={`episode-card ${episode===ep.episode_number?'active':''}`} onClick={()=>selectEpisode(ep)} aria-pressed={episode===ep.episode_number}>
                <span className="episode-still">{ep.still_path ? <LazyImage src={`${IMG}w300${ep.still_path}`} alt={`Cena do episódio ${ep.episode_number}`}/> : <span className="episode-placeholder"><Film size={25}/><small>NERO CINE</small></span>}<i>{String(ep.episode_number).padStart(2,'0')}</i>{episode===ep.episode_number && <em><Check size={16}/> Selecionado</em>}</span>
                <span className="episode-copy"><b>{ep.name || `Episódio ${ep.episode_number}`}</b><small>{ep.air_date || 'Data não disponível'}{ep.runtime ? ` · ${ep.runtime} min` : ''}</small><span>{ep.overview || 'Sinopse deste episódio ainda não disponível.'}</span></span>
              </button>)}
            </div> : !seriesError && <div className="series-status">Nenhum episódio encontrado para esta temporada.</div>}
          </>}
        </section>}
        <section className="player-section" ref={playerSectionRef} aria-label="Central de players">
        <h3 className="trailer-heading"><Play size={17}/> Central de players</h3>
        <div className="player-toolbar">
          <label>Servidor
            <select value={activePlayer} onChange={e=>setActivePlayer(e.target.value)}>
              <option value={EMBED_MOVIES.id}>{EMBED_MOVIES.name} · padrão</option>
              {players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {(selected.media_type==='tv' || selected.first_air_date) && <><div className="selected-episode-label">Reproduzindo: T{String(season).padStart(2,'0')} · E{String(episode).padStart(2,'0')}</div><button type="button" className="next-episode-btn" onClick={playNextEpisode}><SkipForward size={15}/> Próximo episódio</button></>}
        </div>
        <EmbedPlayer
          key={`${activePlayer}-${playerUrl(selected)}`}
          src={playerUrl(selected)}
          title={titleOf(selected)}
          subtitle={(selected.media_type==='tv' || selected.first_air_date) ? `Temporada ${season} · Episódio ${episode}` : 'Filme'}
          serverName={activePlayer === EMBED_MOVIES.id ? EMBED_MOVIES.name : (players.find(p => p.id === activePlayer)?.name || 'Player externo')}
        />
        <p className="player-disclaimer">A resolução e os controles de reprodução são fornecidos pelo servidor selecionado. O Nero Cine não altera a qualidade do vídeo dentro de um iframe externo. Para a melhor imagem, abra as configurações do próprio player e escolha a maior resolução disponível.</p>
        </section></>
        <h3 className="trailer-heading"><Play size={17}/> Trailer / prévia</h3>
        {trailer ? <div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${trailer}`} title="Trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/></div> : <div className="empty trailer-empty">Trailer não disponível para este título.</div>}</>}
      </div>
    </div></div>}

    {authOpen && <div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><div className="auth-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setAuthOpen(false)}><X/></button><div className="brand large"><span className="brand-mark">N</span><span>NERO<span className="brand-light">CINE</span></span></div><h2>{authMode==='login'?'Bem-vindo de volta':'Crie sua conta'}</h2><p>Acesse sua experiência NERO CINE.</p><form onSubmit={authenticate}><input type="email" required placeholder="Seu e-mail" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" required minLength="6" placeholder="Senha (mínimo 6 caracteres)" value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary-btn full">{authMode==='login'?'Entrar':'Criar conta'}</button></form>{authMessage && <p className="auth-message">{authMessage}</p>}<button className="switch-auth" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthMessage('')}}>{authMode==='login'?'Não tem conta? Cadastre-se':'Já tem conta? Entrar'}</button></div></div>}
  </div>;
}

function WatchCard({entry,onOpen}) {
  const item = entry.item || {};
  const isSeries = entry.mediaType === 'tv' || item.media_type === 'tv' || Boolean(item.first_air_date);
  const percent = entry.duration > 0 && entry.progress > 0 ? Math.min(100, Math.round(entry.progress / entry.duration * 100)) : 0;
  const thumb = isSeries && entry.episodeStill ? entry.episodeStill : poster(item);
  const label = isSeries
    ? `T${String(entry.season ?? 1).padStart(2,'0')} · E${String(entry.episode ?? 1).padStart(2,'0')}${entry.episodeName ? ` — ${entry.episodeName}` : ''}`
    : percent ? `${percent}% assistido` : entry.completed ? 'Concluído' : 'Aberto recentemente';
  return <article className="watch-card">
    <button type="button" className="watch-card-main" onClick={()=>onOpen(item)}>
      <span className="watch-thumb">{thumb ? <LazyImage src={thumb} alt=""/> : <span className="poster-placeholder"><Clapperboard size={25}/></span>}<i><Play size={18} fill="currentColor"/></i></span>
      <span className="watch-card-copy"><b>{titleOf(item)}</b><small>{label}</small>{percent > 0 && <span className="watch-progress"><i style={{width:`${percent}%`}}/></span>}</span>
    </button>
  </article>;
}

function MovieCard({item,onOpen,favorite,onFavorite}) {
  return <article className="movie-card" onPointerMove={tilt} onPointerLeave={untilt}>
    <button className="poster-button" onClick={()=>onOpen(item)}>
      {poster(item) ? <LazyImage src={poster(item)} alt={titleOf(item)}/> : <div className="poster-placeholder"><Clapperboard size={30}/><span>NERO CINE</span></div>}
      <span className="poster-overlay"><Play size={28} fill="currentColor"/></span>
    </button>
    <button className={`favorite-toggle ${favorite?'saved':''}`} onClick={()=>onFavorite(item)} aria-label="Favoritar">{favorite?<Check size={16}/>:<Heart size={16}/>}</button>
    <div className="card-info"><b>{titleOf(item)}</b><span>{item.media_type==='tv'||item.first_air_date?'Série':'Filme'} <i>•</i> {item.license ? (item.file ? 'Próprio' : 'Livre') : `★ ${(item.vote_average||0).toFixed(1)}`}</span></div>
  </article>;
}