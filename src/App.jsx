import {addons} from './addons';
import {AddonPlayer} from './AddonPlayer';
import {QRCodeSVG} from 'qrcode.react';
import {needsPhone, readTitle, titleLink} from './tv/playback';
import {Membership,useMembership} from './Membership';
import {directFormat,openFilm} from './direct';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, Play, Plus, Check, X, Menu, Clapperboard, Film, Tv, Radio,
  Heart, LogIn, LogOut, Shield, Sparkles, ChevronRight, User, History, SkipForward, Trash2, Home, CalendarDays, Users, Star, Shuffle, ListPlus, Compass, SlidersHorizontal, Command, Zap, ArrowUpRight
} from 'lucide-react';
import { portugueseSources, parseReference, resolveReference, sourceUrl } from './sources';
import {RemoteHeader,useMagicRemote} from './tv/Remote';
import { isTV, scanId, TvSignIn, AuthorizeTV } from './tv/Pairing';
import { supabase } from './supabase';
import { DEMO, demoFor } from './demo';
import { useRotation, Row, tilt, untilt } from './fx';
import { useCatalogo, OndeAssistir } from './extras';
import { useLibrary } from './useLibrary';
import { catalogFetch, normalize, sorted, searchPage, correction } from './catalog';
const DirectPlayer = React.lazy(()=>import('./DirectPlayer'));
const Player = React.lazy(() => import('./upscale').then(m=>({default:m.Player})));
import { EmbedPlayer } from './EmbedPlayer';
import { LazyImage } from './LazyImage';
import { InstallApp } from './InstallApp';
import { ProfilePanel } from './ProfilePanel';
const NeroTVPanel = React.lazy(() => import('./NeroTVPanel').then(m=>({default:m.NeroTVPanel})));
import { AdvancedSearchPanel, DiscoverPanel, CollectionManager, ReleasePanel, WrappedPanel, CastStrip, PersonPanel, CinePartyPanel } from './feature-panels';
import './fx.css';
import './refinements.css';

const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
// Servidores externos: use apenas fontes que você tenha autorização para incorporar.
const legacyLG = isTV && needsPhone(navigator.userAgent, Boolean(window.PalmSystem));
const EMBED_MOVIES = { id: 'embedmovies', name: 'EmbedMovies', movie: 'https://myembed.biz/filme/{id}', series: 'https://myembed.biz/serie/{id}/{season}/{episode}' };
// BingeAPI: player externo por TMDB. Doramas coreanos usam legenda PT-BR como preferência.
const BINGE_API = { id: 'bingeapi', name: 'BingeAPI · Doramas', movie: 'https://bingeapi.st/embed/movie/{id}', series: 'https://bingeapi.st/embed/tv/{id}/{season}/{episode}' };
function titleOf(item) { return item.title || item.name || 'Sem título'; }
function poster(item) { return item.poster_path ? IMG + 'w342' + item.poster_path : item.art || ''; }
function backdrop(item) { return item.backdrop_path ? IMG + 'w1280' + item.backdrop_path : item.wide || ''; }

function load(k, d) { try { return JSON.parse(window.localStorage.getItem(k)) || d; } catch (_) { return d; } }
function save(k, value) { try { window.localStorage.setItem(k, JSON.stringify(value)); } catch (_) { /* armazenamento pode estar indisponível em navegadores de TV */ } }
function revealFocused(node) {
  if (!node || typeof node.scrollIntoView !== 'function') return;
  if(isTV && node.closest('.tv-head')){window.scrollTo(0,0);return;}
  if(isTV && node.closest('.hero')){window.scrollTo(0,0);return;}
  if(isTV && node.closest('.content') && !node.closest('.nero-tv-panel')){
    node.scrollIntoView({block:'nearest',inline:'nearest'});
    const top=node.getBoundingClientRect().top;
    const limit=(document.querySelector('.tv-head')?.offsetHeight||0)+24;
    if (top<limit)window.scrollBy(0,top-limit);
    return;
  }
  try { node.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) { try { node.scrollIntoView(false); } catch (__) {} }
}
const CATS = {
  animes: ['Animes', 'tv', 'with_genres=16&with_original_language=ja'],
  novelas: ['Novelas','tv','with_genres=10766&with_origin_country=BR'],
  doramas: ['Doramas', 'tv', 'with_genres=18&with_original_language=ko'],
  docs: ['Documentários', 'movie', 'with_genres=99'],
  reality: ['Reality', 'tv', 'with_genres=10764']
};

export default function App() {
  const [session,setSession] = useState(supabase ? undefined : null);
  const [pairId,setPairId] = useState(scanId);
  const [displayQR,setDisplayQR]=useState(isTV && !pairId);
  const [passwordOpen,showLogin]=useState(Boolean(pairId));
  function clearPair() {
    history.replaceState(null,'',location.pathname+location.search);
    setPairId('');showLogin(false);
  }
  useEffect(()=>{
    const changed=()=>{setPairId(scanId());showLogin(!!scanId());setDisplayQR(false);};
    window.addEventListener('hashchange',changed);
    return ()=>window.removeEventListener('hashchange',changed);
  },[]);
  const [recover,setRecover] = useState(false);
  useEffect(()=>{
    if (!supabase) return;
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,next)=>{
      if (event==='PASSWORD_RECOVERY') setRecover(true);
      if (next) { setDisplayQR(false);showLogin(false); }
      if (!next) setRecover(false);
      if (event==='PASSWORD_RECOVERY') setPairId('');
      setSession(next);
    });
    const timeout = setTimeout(()=>setSession(value=>value===undefined ? null : value),8000);
    return ()=>{clearTimeout(timeout);subscription.unsubscribe();};
  },[]);
  if (session === undefined) return <div className="empty">Carregando Nero Cine…</div>;
  if (supabase && pairId && session?.user && !recover)
    return <AuthorizeTV key={pairId} id={pairId} user={session.user} onClose={clearPair}/>;
  if (supabase && displayQR && !session && !pairId)
    return <TvSignIn onClose={()=>{setDisplayQR(false);showLogin(false)}} onPassword={()=>{setDisplayQR(false);showLogin(true)}}/>;
  return <Cinema passwordOpen={passwordOpen} pairing={!!pairId} cancelPair={clearPair} displayCode={()=>setDisplayQR(true)} key={session?.user.id || 'guest'} user={session?.user} recover={recover}/>;
}

function Cinema({user,recover,passwordOpen,pairing,cancelPair,displayCode}) {
  const key = (import.meta.env.VITE_TMDB_API_KEY || "").replace(/^COLOQUE.*/, "");
  useMagicRemote(isTV);
  const [catItems, setCatItems] = useState([]);
  const [fail, setFail] = useState(false);
  const [section, setSection] = useState('home');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const [desktopCommandOpen, setDesktopCommandOpen] = useState(false);
  const [desktopCommandQuery, setDesktopCommandQuery] = useState('');
  const commandInputRef = useRef(null);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [trending, setTrending] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const lastProgressSave = useRef(0);
  const lastVideoCheckpoint = useRef({ key: '', time: 0, pending: 0 });
  const [selected, setSelected] = useState(null);
  const [trailer, setTrailer] = useState('');
  const [detailInfo, setDetailInfo] = useState(null);

  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const sessionLoadRequest = useRef(0);
  const [membership,refreshAccess]=useMembership(user);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authOpen, setAuthOpen] = useState(passwordOpen);
  useEffect(()=>{ if (passwordOpen) setAuthOpen(true); },[passwordOpen]);
  function closeLogin() {
    if (authBusy) return;
    if (pairing) cancelPair();
    setPassword('');setAuthOpen(false);
  }
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [adminTitle, setAdminTitle] = useState('');
  const [adminUrl, setAdminUrl] = useState('');
  const [customItems, setCustomItems] = useState([]);
  const [players, setPlayers] = useState(() => {
    const stored = load('nero2-players', []);
    return (Array.isArray(stored) ? stored : []).filter(p => {
    if (!p || !/^https:\/\//i.test(p.movie) || (p.series && !/^https:\/\//i.test(p.series))) return false;
    const legacyProvider = `${p?.name || ''} ${p?.movie || ''} ${p?.series || ''}`;
    return !/myembed\.|viduki|vikid/i.test(legacyProvider);
    });
  });
  const initialPlayers = useRef(players);
  useEffect(() => { if (initialPlayers.current!==players) save('nero2-players', players); }, [players]);
  const [bestManifest,setBestManifest]=useState('');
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
  const [advancedFilters, setAdvancedFilters] = useState({ type: 'movie', genre: '', year: '', rating: '', sort: 'popularity.desc' });
  const [advancedResults, setAdvancedResults] = useState(null);
  const [searching,setSearching] = useState(false);
  const [searchError,setSearchError] = useState(false);
  const [people,setPeople] = useState([]);
  const [nextPage,setNextPage] = useState(0);
  const searchId = useRef(0);
  const searchesKey = 'nero3:recent:'+(user?.id||'guest');
  const [recent,setRecent] = useState(()=>{const list=load(searchesKey,[]);return Array.isArray(list)?list.filter(x=>typeof x==="string"):[];});
  function remember(term) {
    if (!term.trim()) return;
    const updated = [term.trim(),...recent.filter(x=>x!==term.trim())].slice(0,6);
    setRecent(updated); save(searchesKey,updated);
  }
  function changeQuery(value) {
    searchId.current++;
    setAdvancedLoading(false);setAdvancedResults(null);setNextPage(0);
    if (value && section!=='search') window.scrollTo(0,0);
    setSearchError(false);setPeople([]); setResults([]); setQuery(value);
  }
  const [advancedLoading, setAdvancedLoading] = useState(false);
  const [mood, setMood] = useState('');
  const [discoveryItems, setDiscoveryItems] = useState([]);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [upcoming,setUpcoming] = useState([]);
  useEffect(()=>{
    if (!key || section!=='home') return;
    let active = true;
    const timer = setTimeout(()=>{
      catalogFetch(API+'/movie/upcoming?api_key='+key+'&language=pt-BR&region=BR&page=1').then(r=>r.json()).then(data=>{
        const today = new Date().toISOString().slice(0,10);
        if (active) setUpcoming((data.results||[]).filter(x=>x.release_date>today).sort((a,b)=>a.release_date.localeCompare(b.release_date)).map(x=>({...x,media_type:'movie'})));
      }).catch(()=>{});
    },900);
    return ()=>{ active=false; clearTimeout(timer); };
  },[section]);
  const [releaseMovies, setReleaseMovies] = useState([]);
  const [releaseSeries, setReleaseSeries] = useState([]);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [collectionTarget, setCollectionTarget] = useState('');
  const [activeCollection, setActiveCollection] = useState(null);
  const [credits, setCredits] = useState({ cast: [], crew: [] });
  const [movieCollection, setMovieCollection] = useState(null);

  const [person, setPerson] = useState(null);
  const [personDetails, setPersonDetails] = useState(null);
  const [personCredits, setPersonCredits] = useState(null);
  const [partyRoom, setPartyRoom] = useState('');
  const [partyStatus, setPartyStatus] = useState('');
  const [partyIncoming, setPartyIncoming] = useState(null);
  const [partyPlayback, setPartyPlayback] = useState(null);
  const partyChannel = useRef(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted');

  const [toast, setToast] = useState('');
  const {favorites,setFavorites,watchHistory,setWatchHistory,collections,setCollections} = useLibrary(supabase,user?.id,setToast);
  const [externalStarted,startExternal] = useState(false);
  const tried = useRef(new Set());
  const lastFocus = useRef(null);
  useEffect(()=>{
    if (!selected && lastFocus.current?.isConnected) {
      lastFocus.current.focus();
      revealFocused(lastFocus.current);
      lastFocus.current = null;
    }
    if (selected) detailModalRef.current?.querySelector('.close')?.focus();
  },[selected]);
  useEffect(()=>{
    if (recover) { setAuthMode('new-password'); setAuthMessage('Defina uma nova senha para sua conta.'); setAuthOpen(true); }
  },[recover]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (!desktopCommandOpen || !commandInputRef.current) return undefined;
    const timer = window.setTimeout(() => { if (commandInputRef.current) commandInputRef.current.focus(); }, 30);
    return () => window.clearTimeout(timer);
  }, [desktopCommandOpen]);
  useEffect(() => { document.body.style.overflow = selected || authOpen || person || desktopCommandOpen ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [selected, authOpen, desktopCommandOpen, person]);

  // Detecta o navegador integrado das TVs LG (webOS 5 / Chromium 68 no modelo de referência).
  useEffect(() => {
    const ua = (window.navigator && window.navigator.userAgent) || '';
    const isWebOS = isTV;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (window.navigator?.platform === 'MacIntel' && window.navigator?.maxTouchPoints > 1);
    if (isWebOS) document.documentElement.classList.add('nero-webos-tv');
    if (isIOS) document.documentElement.classList.add('nero-ios');
    return () => {
      document.documentElement.classList.remove('nero-webos-tv');
      document.documentElement.classList.remove('nero-ios');
    };
  }, []);
  useEffect(() => {
    if (selected && detailModalRef.current) detailModalRef.current.scrollTop = 0;
    if (!selected) {detailRequest.current++; setSeasonsLoading(false); setEpisodesLoading(false);}
  }, [selected?.id]);


  const livre = useCatalogo(key);

  async function tmdb(path) {
    if (!key) return demoFor(path, CATS);
    try {
    const res = await catalogFetch(`${API}${path}${path.includes('?') ? '&' : '?'}api_key=${key}&language=pt-BR`);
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
    if (!key || (!favorites.length && !watchHistory.length)) { setRecommendations([]); return; }
    let alive = true;
    const seeds = [...favorites.slice(-2), ...watchHistory.slice(0,2)].map(entry => entry.item).filter(x=>x && !x.art);
    Promise.all(seeds.map(async item => {
      const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      const response = await catalogFetch(`${API}/${type}/${item.id}/recommendations?api_key=${key}&language=pt-BR`);
      if (!response.ok) return [];
      const data = await response.json();
      return (data.results || []).map(result => ({ ...result, media_type: type }));
    })).then(lists => {
      if (!alive) return;
      const seen = new Set(seeds.map(item => `${item.media_type}-${item.id}`));
      setRecommendations([].concat(...lists).filter(item => { const id = `${item.media_type}-${item.id}`; if (seen.has(id)) return false; seen.add(id); return true; }).sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,18));
    }).catch(() => { if (alive) setRecommendations([]); });
    return () => { alive = false; };
  }, [key, favorites, watchHistory[0]?.key]);

  useEffect(()=>{
    if (user) loadProfile(user);
    return ()=>{ sessionLoadRequest.current++; };
  },[user?.id]);

  // Novidades da plataforma: apenas títulos cadastrados pela Central de conteúdo.
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase
      .from('custom_titles')
      .select('id,title,video_url,created_at')
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.info('Novidades da plataforma indisponíveis:', error.message);
          return;
        }
        setCustomItems(Array.isArray(data) ? data.filter(x=>/^https:\/\//i.test(x.video_url)) : []);
      });
    return () => { active = false; };
  }, []);

  async function loadProfile(current) {
    const requestId = ++sessionLoadRequest.current;
    setProfileLoading(true);
    try {
      const {data:profileData,error:profileError} = await supabase.from('profiles')
        .select('role,display_name,avatar_path,banner_path,banner_type').eq('id',current.id).maybeSingle();
      if (requestId !== sessionLoadRequest.current) return;
      if (profileError) console.info('Personalização do perfil indisponível. Execute supabase/profile_customization.sql.', profileError.message);
      const [avatarUrl, bannerUrl] = await Promise.all([
        createProfileMediaUrl(profileData?.avatar_path),
        createProfileMediaUrl(profileData?.banner_path)
      ]);
      if (requestId !== sessionLoadRequest.current) return;
      setProfile({
        display_name: profileData?.display_name || current.user_metadata?.display_name || current.email?.split('@')[0] || 'Cinéfilo',
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
        banner_type: profileData?.banner_type || null
      });
      setIsAdmin(profileData?.role === 'admin');
    } catch {
      setToast('Perfil temporariamente indisponível.');
    } finally {
      if (requestId===sessionLoadRequest.current) setProfileLoading(false);
    }
  }

  useEffect(() => {
    if (!query.trim() || section!=='search' || advancedResults!==null || advancedLoading) { setSearching(false); return; }
    setSearching(true);
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const ref = parseReference(query);
        if (key && ref) {
          const items = await resolveReference(ref,async path=>(await catalogFetch(API+path+(path.includes('?')?'&':'?')+'api_key='+key+'&language=pt-BR')).json());
          if (active) {setResults(items);setPeople([]);setNextPage(0);}
          return;
        }
        const path = '/search/multi?query='+encodeURIComponent(query.trim())+'&page=1';
        const data = key ? await (await catalogFetch(API+path+'&api_key='+key+'&language=pt-BR')).json() : {results:demoFor(path,CATS)};
        if (active) {
          setPeople(data.results.filter(x=>x.media_type==='person').slice(0,6));
          setResults(data.results.filter(x=>x.media_type!=='person'));
          setNextPage(data.total_pages>1 ? 2 : 0);
        }
      } catch {
        if (active) { setResults([]); setSearchError(true); }
      } finally { if (active) setSearching(false); }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, key, section, advancedResults, advancedLoading]);
  useEffect(()=>{ if (section!=='search') {searchId.current++; setAdvancedLoading(false);} },[section]);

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
      if (e.defaultPrevented) return;
      const desktopPaletteAvailable = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        && window.matchMedia('(min-width: 1200px) and (hover: hover)').matches
        && !document.documentElement.classList.contains('nero-webos-tv');
      if (desktopPaletteAvailable && (e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        setDesktopCommandOpen(open => !open);
        setDesktopCommandQuery('');
        return;
      }
      if (desktopCommandOpen && (e.key === 'Escape' || e.keyCode === 27)) {
        e.preventDefault();
        setDesktopCommandOpen(false);
        setDesktopCommandQuery('');
        return;
      }
      const code = e.keyCode || e.which || 0;
      const keyName = e.key || '';
      const targetTag = e.target && e.target.tagName ? e.target.tagName : '';
      const editingText = /INPUT|TEXTAREA|SELECT/.test(targetTag) || Boolean(e.target && e.target.isContentEditable);
      const isBack = keyName === 'Escape' || keyName === 'Back' || keyName === 'BrowserBack'
        || keyName === 'GoBack' || (keyName === 'Backspace' && !editingText) || code === 461 || code === 10009;

      if (isBack) {
        if (document.fullscreenElement) return;
        if (!person && !desktopMoreOpen && !mobileMoreOpen && !mobileSearchOpen && !authOpen && !selected && section==='home') return;
        e.preventDefault();
        if (person) { setPerson(null); return; }
        if (desktopMoreOpen) { setDesktopMoreOpen(false); return; }
        if (mobileMoreOpen) { setMobileMoreOpen(false); return; }
        if (mobileSearchOpen) { setMobileSearchOpen(false); return; }
        if (authOpen) { closeLogin(); return; }
        if (selected) { setSelected(null); return; }
        if (section!=='home') go('home');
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

      const scope = document.querySelector('.tv-sheet') || document.querySelector('.person-backdrop') || document.querySelector('.modal-backdrop') || document.querySelector('.app') || document;
      const selector = 'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const candidates = Array.prototype.slice.call(scope.querySelectorAll(selector)).filter(node => {
        if (node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (!candidates.length) return;

      if (candidates.indexOf(active) === -1) {
        const start=(isTV && scope.querySelector('.hero .primary-btn,.tv-choices button,.content .poster-button')) || candidates[0];
        start.focus();
        revealFocused(start);
        e.preventDefault();
        return;
      }

      const from = active.getBoundingClientRect();
      const cx = from.left + from.width / 2;
      const cy = from.top + from.height / 2;
      const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight';
      if(isTV && active.closest('.tv-head') && direction==='ArrowDown' && window.scrollY<8){
        const hero=scope.querySelector('.hero .primary-btn');
        if(hero){e.preventDefault();hero.focus({preventScroll:true});return;}
      }
      let best = null;
      let bestScore = Infinity;

      candidates.forEach(node => {
        if (node === active) return;
        if(isTV && horizontal && active.closest('.tv-head') && !node.closest('.tv-head'))return;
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
        if(isTV && horizontal && active.closest('.track') && node.closest('.track')!==active.closest('.track'))return;
        if(isTV && horizontal && active.classList.contains('poster-button') && node.classList.contains('favorite-toggle'))return;
        if(isTV && !horizontal && node.closest('.track') && node.closest('.track')!==active.closest('.track') &&
          (rect.right<0 || rect.left>window.innerWidth || node.classList.contains('favorite-toggle')))return;
        const score = primary + secondary * 1.65;
        if (score < bestScore) { best = node; bestScore = score; }
      });

      if (best) {
        best.focus({preventScroll:true});
        revealFocused(best);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey, false);
    return () => window.removeEventListener('keydown', onKey, false);
  }, [authOpen, selected, mobileMoreOpen, mobileSearchOpen, desktopCommandOpen, desktopMoreOpen, person, section, authBusy, pairing]);

  function watchKey(item) {
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    return `${type}-${item.id}`;
  }

  function recordWatch(item, changes = {}, increment = 0) {
    if (!item?.id) return;
    const key = watchKey(item);
    setWatchHistory(old => {
      const previous = old.find(entry => entry.key === key);
      const next = {
        ...(previous || {}),
        ...(changes.episode!=null && (changes.season!==previous?.season || changes.episode!==previous?.episode) ? {progress:0,duration:0} : {}),
        key, item, watchedSeconds: (Number(previous?.watchedSeconds)||0)+increment,
        mediaType: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        updatedAt: Date.now(), completed: false,
        ...changes
      };
      return [next, ...old.filter(entry => entry.key !== key)].slice(0, 40);
    });
  }

  const initialTitle = useRef(readTitle(location.search));
  useEffect(()=>{
    const ref=initialTitle.current;
    if(!ref || !key || pairing || recover) return;
    let alive=true;
    const before=detailRequest.current;
    catalogFetch(API+'/'+ref.type+'/'+ref.id+'?api_key='+key+'&language=pt-BR')
      .then(response=>response.ok ? response.json() : Promise.reject())
      .then(item=>{
        if(!alive || before!==detailRequest.current)return;
        if(item.id!==ref.id)throw new Error();
        openDetails({...item,media_type:ref.type},ref);
        const address=new URL(location.href);
        address.searchParams.delete('titulo');
        window.history.replaceState(window.history.state,'',address.href);
      }).catch(()=>{if(alive)setToast('Esse título não foi encontrado.')});
    return ()=>{alive=false};
  },[key,pairing,recover]);

  async function openDetails(item, resumeOverride = null) {
    if (section==='search') remember(query);
    if (!selected) lastFocus.current = document.activeElement;
    startExternal(false);
    tried.current.clear();
    lastProgressSave.current=0;
    lastVideoCheckpoint.current={key:'',time:0,pending:0};
    const itemType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    setActivePlayer(openFilm(item) ? 'nero' : legacyLG && !item.yt && !item.file ? 'fenixflix' : itemType === 'tv' && item.original_language === 'ko' ? BINGE_API.id : EMBED_MOVIES.id);
    setMobileSearchOpen(false);
    setMobileMoreOpen(false);
    setDesktopMoreOpen(false);
    setPartyPlayback(null);
    setCountdown(null);
    const requestId = ++detailRequest.current;
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    const resume = resumeOverride || watchHistory.find(entry => entry.key === watchKey(item));
    setSeason(resume?.season ?? 1);
    setEpisode(resume?.episode ?? 1);
    setEpisodesLoading(false);
    setCredits({cast:[],crew:[]});setMovieCollection(null);
    setSelected(item);
    setDetailInfo(item);
    setTrailer('');
    setTvSeasons([]);
    setSeasonEpisodes([]);
    setSeriesError('');
    setSeasonsLoading(type === 'tv' && Boolean(key) && !item.art);
    setEpisodesLoading(false);
    if (!key || item.art) return;

    if (type === 'tv') {
      try {
        const res = await catalogFetch(`${API}/tv/${item.id}?api_key=${key}&language=pt-BR&append_to_response=external_ids`);
        if (!res.ok) throw new Error('Não foi possível carregar as temporadas.');
        const details = await res.json();
        if (requestId !== detailRequest.current) return;
        setDetailInfo(details);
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
    } else {
      try {
        const res = await catalogFetch(`${API}/movie/${item.id}?api_key=${key}&language=pt-BR`);
        if (res.ok) {
          const details = await res.json();
          if (requestId === detailRequest.current) setDetailInfo(details);
        }
      } catch { /* Mantém os metadados básicos do catálogo quando a TMDB falhar. */ }
    }

    try {
      const res = await catalogFetch(`${API}/${type}/${item.id}/videos?api_key=${key}&language=pt-BR`);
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
    setSeasonEpisodes([]);
    const requestId = ++seasonRequest.current;
    let alive = true;
    setEpisodesLoading(true);
    setSeriesError('');
    catalogFetch(`${API}/tv/${selected.id}/season/${season}?api_key=${key}&language=pt-BR`)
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
          const ref = initialTitle.current;
          const linked = ref?.type==='tv' && ref.id===selected.id && ref.season===season;
          if(linked)initialTitle.current=null;
          const preferredEpisode = (linked && episodes.find(ep=>ep.episode_number===ref.episode)) || episodes.find(ep => ep.episode_number === saved?.episode) || episodes[0];
          setEpisode(preferredEpisode.episode_number);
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


  // Carrega elenco, equipe e filmografia a partir dos créditos oficiais da TMDB.
  useEffect(() => {
    if (!selected || !key || selected.art) { setCredits({ cast: [], crew: [] }); return; }
    let alive = true;
    const type = selected.media_type || (selected.first_air_date ? 'tv' : 'movie');
    catalogFetch(`${API}/${type}/${selected.id}/credits?api_key=${key}&language=pt-BR`)
      .then(response => response.ok ? response.json() : Promise.reject(new Error('Créditos indisponíveis.')))
      .then(data => { if (alive) setCredits({ cast: data.cast || [], crew: data.crew || data.created_by || [] }); })
      .catch(() => { if (alive) setCredits({ cast: [], crew: [] }); });
    return () => { alive = false; };
  }, [selected?.id, selected?.media_type, selected?.first_air_date, key]);

  useEffect(() => {
    if (!selected || !key || selected.art || (selected.media_type === 'tv' || selected.first_air_date)) { setMovieCollection(null); return; }
    let alive = true;
    catalogFetch(`${API}/movie/${selected.id}?api_key=${key}&language=pt-BR`)
      .then(response => response.ok ? response.json() : null)
      .then(details => {
        if (!alive || !details?.belongs_to_collection?.id) { if (alive) setMovieCollection(null); return null; }
        return catalogFetch(`${API}/collection/${details.belongs_to_collection.id}?api_key=${key}&language=pt-BR`)
          .then(response => response.ok ? response.json() : null);
      })
      .then(collection => { if (alive) setMovieCollection(collection || null); })
      .catch(() => { if (alive) setMovieCollection(null); });
    return () => { alive = false; };
  }, [selected?.id, selected?.media_type, selected?.first_air_date, key]);

  useEffect(() => {
    if (!person || !key) { setPersonDetails(null); setPersonCredits(null); return; }
    let alive = true;
    Promise.all([
      catalogFetch(`${API}/person/${person.id}?api_key=${key}&language=pt-BR`).then(r => r.ok ? r.json() : Promise.reject(new Error('Pessoa indisponível'))),
      catalogFetch(`${API}/person/${person.id}/combined_credits?api_key=${key}&language=pt-BR`).then(r => r.ok ? r.json() : Promise.reject(new Error('Filmografia indisponível')))
    ]).then(([details, filmography]) => {
      if (alive) { setPersonDetails(details); setPersonCredits(filmography); }
    }).catch(() => { if (alive) { setPersonDetails(null); setPersonCredits(null); } });
    return () => { alive = false; };
  }, [person?.id, key]);

  // CineParty usa Supabase Realtime para compartilhar seleção de título entre aparelhos.
  useEffect(() => {
    if (!partyRoom || !supabase || !membership.access) return undefined;
    let active = true;
    const channel = supabase.channel(`nero-vip-${partyRoom}`, { config: { private: true, broadcast: { self: false } } })
      .on('broadcast', { event: 'selection' }, message => {
        if (active && message?.payload?.id) setPartyIncoming(message.payload);
      })
      .on('broadcast', { event: 'playback' }, message => {
        if (active && message?.payload?.action) setPartyPlayback({ ...message.payload, receivedAt: Date.now() });
      })
      .subscribe(status => {
        if (!active) return;
        setPartyStatus(status === 'SUBSCRIBED' ? 'Conectado à sala' : status === 'CHANNEL_ERROR' ? 'Falha ao conectar' : 'Conectando à sala…');
      });
    partyChannel.current = channel;
    return () => {
      active = false;
      partyChannel.current = null;
      supabase.removeChannel(channel);
    };
  }, [partyRoom,membership.access]);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('cineparty');
    if (code) setPartyRoom(code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
  }, []);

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
    if (![playerMovieUrl,playerSeriesUrl].every(url=>!url.trim() || /^https:\/\//i.test(url.trim()))) {
      setToast('Use endereços HTTPS para os players.'); return;
    }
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
    if (activePlayer === id) setActivePlayer(EMBED_MOVIES.id);
  }

  const addon=addons.find(p=>p.id===activePlayer);
  const linkedItem=selected && {...selected,imdb_id:selected.imdb_id || (detailInfo?.id===selected.id && (detailInfo.imdb_id||detailInfo.external_ids?.imdb_id))};
  const sources = [EMBED_MOVIES,BINGE_API,...portugueseSources,...players];
  const currentSource = sources.find(p=>p.id===activePlayer) || EMBED_MOVIES;
  const usePhone = !addon && legacyLG && selected && currentSource.id===EMBED_MOVIES.id && activePlayer!=='nero';
  const phoneLink = usePhone && titleLink(selected,season,episode);
  function playerUrl(item) { return sourceUrl(currentSource,item,season,episode); }
  const directUrl = !selected || addon ? '' : activePlayer==='nero' ? openFilm(selected) : playerUrl(selected);
  const direct = activePlayer==='nero' || Boolean(directFormat(directUrl));
  const seriesSelected = selected?.media_type==='tv'||Boolean(selected?.first_air_date);
  const savedVideo = selected && (direct || addon) && watchHistory.find(entry=>entry.key===watchKey(selected) &&
    (!seriesSelected || (entry.season===season && entry.episode===episode)));
  const directPlayer = selected && direct && <React.Suspense fallback={<p>Carregando Nero Player…</p>}>
    <DirectPlayer key={JSON.stringify([watchKey(selected),season,episode,directUrl])}
      url={directUrl} initialTime={savedVideo?.progress || 0} onProgress={handleVideoProgress}
      onEnded={handleVideoEnded} onPlaybackEvent={event=>sendPartyPlayback(event.action,event.time)}
      remoteCommand={partyPlayback} onSwitch={()=>{startExternal(true); if (selected.yt) setActivePlayer('youtube'); else fallbackSource();}}/>
  </React.Suspense>;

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

  function beginExternal() {
    setCountdown(null);
    if (selected.file || direct) { schedulePlayerScroll(); return; }
    if (seasonsLoading || episodesLoading) {setToast('Aguarde a lista de episódios.');return;}
    if (usePhone || addon) { startExternal(true);schedulePlayerScroll();return; }
    const ep = seasonEpisodes.find(x=>x.episode_number===episode);
    recordWatch(selected, (selected.media_type==='tv'||selected.first_air_date)
      ? {season,episode,episodeName:ep?.name || 'Episódio '+episode,episodeStill:ep?.still_path ? IMG+'w300'+ep.still_path : ''} : {});
    startExternal(true);
    schedulePlayerScroll();
  }

  function fallbackSource() {
    tried.current.add(activePlayer);
    const tv = selected.media_type==='tv' || selected.first_air_date;
    const alternate=addon && addons.find(p=>p.id!==activePlayer && (!p.configure || bestManifest) && !tried.current.has(p.id));
    const next = alternate || sources.find(p=>!(legacyLG && ['embedmovies','mega-dub'].includes(p.id)) && !p.manualOnly && !tried.current.has(p.id) && (tv?p.series:p.movie));
    if (next) { setActivePlayer(next.id); setToast('Tentando '+next.name); }
    else setToast('Sem outra fonte disponível.');
  }

  function selectEpisode(ep) {
    setCountdown(null);
    tried.current.clear();
    startExternal(true);
    setEpisode(ep.episode_number);
    recordWatch(selected, {
      season, episode: ep.episode_number,
      episodeName: ep.name || `Episódio ${ep.episode_number}`,
      episodeStill: ep.still_path ? `${IMG}w300${ep.still_path}` : ''
    });
    schedulePlayerScroll();
  }

  function playNextEpisode() {
    setCountdown(null);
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
      startExternal(true); tried.current.clear(); setSeason(nextSeason.season_number);
      setEpisode(1);
      recordWatch(selected, { season: nextSeason.season_number, episode: 1, episodeName: 'Carregando próximo episódio', episodeStill: '' });
      return true;
    }
    setToast('Você chegou ao último episódio disponível.');
    return false;
  }

  function handleVideoProgress(currentTime, duration, force=false) {
    if (!selected || !Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return;
    const now = Date.now();
    const key = watchKey(selected);
    const checkpoint = lastVideoCheckpoint.current;
    if (checkpoint.key !== key) { checkpoint.key = key; checkpoint.pending = 0; }
    else if (currentTime >= checkpoint.time && currentTime - checkpoint.time <= 5) { checkpoint.pending += currentTime - checkpoint.time; }
    checkpoint.key = key;
    checkpoint.time = currentTime;
    if (!force && now - lastProgressSave.current < 5000) return;
    lastProgressSave.current = now;
    const increment = checkpoint.pending;
    checkpoint.pending = 0;
    recordWatch(selected, { ...(seriesSelected ? {season,episode} : {}), progress: currentTime, duration, completed: false }, increment);
    if (partyChannel.current) {
      partyChannel.current.send({ type: 'broadcast', event: 'playback', payload: { action: 'time', time: currentTime, duration, sentAt: now } });
    }
  }

  function sendPartyPlayback(action, time) {
    if (!partyChannel.current) return;
    partyChannel.current.send({ type: 'broadcast', event: 'playback', payload: { action, time: Number(time) || 0, sentAt: Date.now() } });
  }

  const [countdown,setCountdown] = useState(null);
  useEffect(()=>{
    if (!selected) {setCountdown(null);return;}
    if (countdown===null) return;
    if (!countdown) {setCountdown(null);playNextEpisode();return;}
    const timer=setTimeout(()=>setCountdown(countdown-1),1000);
    return ()=>clearTimeout(timer);
  },[selected,countdown]);
  function handleVideoEnded(endTime=0) {
    if (selected) {
      const checkpoint = lastVideoCheckpoint.current;
      const remaining = (selected.file || direct || addon) && checkpoint.key===watchKey(selected) ? checkpoint.pending + Math.max(0,Math.min(1,(endTime||0)-checkpoint.time)) : 0;
      recordWatch(selected, { progress: 0, duration: 0, completed: true }, remaining);
      lastVideoCheckpoint.current = {key:'',time:0,pending:0};
    }
    if (selected?.media_type === 'tv' || selected?.first_air_date) setCountdown(8);
    else setToast('Reprodução concluída.');
  }


  async function runAdvancedSearch(page=1) {
    if (parseReference(query)) { setToast('A busca por código já mostra o título correspondente.');return; }
    if (!key) { setToast('Configure a chave TMDB para usar a busca avançada.'); return; }
    const request = ++searchId.current;
    setSearchError(false);setAdvancedLoading(true);
    remember(query);
    try {
      const term = query.trim();
      if (page>1 && advancedResults===null) {
        const path = '/search/multi?query='+encodeURIComponent(term)+'&page='+page+'&api_key='+key+'&language=pt-BR';
        const data = await (await catalogFetch(API+path)).json();
        if (request!==searchId.current) return;
        setResults(old=>sorted([...old,...data.results.filter(x=>x.media_type!=='person')],'popularity.desc'));
        setNextPage(page<Math.min(500,data.total_pages) ? page+1 : 0);
      } else {
        const data = await searchPage(API,key,term,advancedFilters,page);
        if (request!==searchId.current) return;
        setPeople([]);
        setAdvancedResults(sorted([...(page===1 ? [] : advancedResults),...data.items],advancedFilters.sort));
        setNextPage(data.more ? page+1 : 0);
      }
    } catch { if (request===searchId.current) setSearchError(true); }
    finally { if (request===searchId.current) setAdvancedLoading(false); }
  }

  async function discoverMood(genres) {
    if (!key) { setToast('Configure a chave TMDB para descobrir títulos.'); return; }
    setMood(genres); setDiscoveryLoading(true); setSection('discover');
    try {
      const [movieResponse, tvResponse] = await Promise.all([
        catalogFetch(`${API}/discover/movie?api_key=${key}&language=pt-BR&with_genres=${encodeURIComponent(genres)}&sort_by=popularity.desc`),
        catalogFetch(`${API}/discover/tv?api_key=${key}&language=pt-BR&with_genres=${encodeURIComponent(genres)}&sort_by=popularity.desc`)
      ]);
      if (!movieResponse.ok || !tvResponse.ok) throw new Error('Não foi possível carregar as recomendações.');
      const [movieData, tvData] = await Promise.all([movieResponse.json(), tvResponse.json()]);
      setDiscoveryItems([
        ...(movieData.results||[]).map(item=>({...item,media_type:'movie'})),
        ...(tvData.results||[]).map(item=>({...item,media_type:'tv'}))
      ].sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,40));
    } catch (error) { setToast(error.message || 'Erro ao descobrir títulos.'); }
    finally { setDiscoveryLoading(false); }
  }

  function surpriseMe() {
    const pool = [...trending, ...movies, ...series].filter(item => item.poster_path || item.backdrop_path);
    if (!pool.length) { setToast('O catálogo ainda está carregando.'); return; }
    const item = pool[Math.floor(Math.random() * pool.length)];
    openDetails(item);
    setToast(`Sua próxima sessão: ${titleOf(item)}`);
  }

  async function loadReleases() {
    setDesktopMoreOpen(false); setMobileMoreOpen(false);
    if (!key) { setToast('Configure a chave TMDB para consultar lançamentos.'); return; }
    setReleaseLoading(true); setSection('releases');
    try {
      const [moviesResponse, seriesResponse] = await Promise.all([
        catalogFetch(`${API}/movie/upcoming?api_key=${key}&language=pt-BR&region=BR&page=1`),
        catalogFetch(`${API}/tv/on_the_air?api_key=${key}&language=pt-BR&page=1`)
      ]);
      if (!moviesResponse.ok || !seriesResponse.ok) throw new Error('Não foi possível carregar o calendário.');
      const [movieData, seriesData] = await Promise.all([moviesResponse.json(), seriesResponse.json()]);
      setReleaseMovies(movieData.results || []); setReleaseSeries(seriesData.results || []);
    } catch (error) { setToast(error.message || 'Erro ao consultar lançamentos.'); }
    finally { setReleaseLoading(false); }
  }

  function enableReleaseNotifications() {
    if (!('Notification' in window)) { setToast('Este navegador não oferece notificações.'); return; }
    Notification.requestPermission().then(permission => {
      const enabled = permission === 'granted';
      setNotificationsEnabled(enabled);
      setToast(enabled ? 'Permissão de avisos ativada neste dispositivo.' : 'Permissão de notificações não concedida.');
      if (enabled) {
        const today = new Date().toISOString().slice(0,10);
        const todayItems = [...releaseMovies.map(item=>({...item,media_type:'movie'})), ...releaseSeries.map(item=>({...item,media_type:'tv'}))]
          .filter(item => (item.release_date || item.first_air_date || '').slice(0,10) === today);
        if (todayItems.length) new Notification('Nero Cine — estreias de hoje', { body: todayItems.slice(0,3).map(titleOf).join(', ') });
      }
    }).catch(()=>setToast('Não foi possível ativar os avisos.'));
  }

  function createCollection(name) {
    const collection = { id: `col-${Date.now()}`, name, items: [] };
    setCollections(old => [...old, collection]);
    setToast(`Coleção “${name}” criada.`);
  }

  function deleteCollection(id) {
    setCollections(old => old.filter(collection => collection.id !== id));
    if (activeCollection === id) { setActiveCollection(null); setSection('collections'); }
  }

  function addToCollection() {
    if (!selected || !collectionTarget) { setToast('Escolha uma coleção primeiro.'); return; }
    const key = watchKey(selected);
    setCollections(old => old.map(collection => collection.id !== collectionTarget ? collection : {
      ...collection,
      items: collection.items.some(entry=>entry.key===key) ? collection.items : [...collection.items, { key, item: selected }]
    }));
    setToast('Título adicionado à coleção.');
  }

  function removeFromActiveCollection() {
    if (!activeCollection || !selected) return;
    const key = watchKey(selected);
    setCollections(old => old.map(collection => collection.id === activeCollection
      ? { ...collection, items: collection.items.filter(entry => entry.key !== key) }
      : collection));
    setToast('Título removido da coleção.');
  }

  function openCollection(id) { setActiveCollection(id); setSection('collectionDetail'); setSelected(null); }

  async function sendPartySelection() {
    if (!partyChannel.current || !selected) { setToast('Entre ou crie uma sala primeiro.'); return; }
    const type = selected.media_type || (selected.first_air_date ? 'tv' : 'movie');
    const payload = { id: selected.id, mediaType: type, title: titleOf(selected), season, episode, sentAt: Date.now() };
    const result = await partyChannel.current.send({ type: 'broadcast', event: 'selection', payload });
    setToast(result === 'ok' ? 'Seleção compartilhada com a sala.' : 'Não foi possível compartilhar agora.');
  }

  async function applyPartyIncoming() {
    if (!partyIncoming) return;
    const type = partyIncoming.mediaType === 'tv' ? 'tv' : 'movie';
    try {
      const response = await catalogFetch(`${API}/${type}/${partyIncoming.id}?api_key=${key}&language=pt-BR`);
      const data = response.ok ? await response.json() : { id: partyIncoming.id, title: partyIncoming.title, name: partyIncoming.title, media_type: type };
      const item = { ...data, media_type: type };
      openDetails(item, type === 'tv' ? { season: Number(partyIncoming.season)||1, episode: Number(partyIncoming.episode)||1 } : null);
      setPartyIncoming(null);
    } catch { setToast('Não foi possível abrir o título compartilhado.'); }
  }

  function clearWatchHistory() {
    setWatchHistory([]);
    setToast('Histórico apagado.');
  }

  function removeWatchEntry(key) {
    setWatchHistory(old => old.filter(entry => entry.key !== key));
    setToast('Título removido do histórico.');
  }

  function authErrorMessage(error) {
    const message = String(error?.message || '').toLowerCase();
    if (message.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (message.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
    if (message.includes('user already registered')) return 'Este e-mail já possui uma conta. Entre ou recupere sua senha.';
    if (message.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (message.includes('rate limit') || message.includes('too many requests')) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    if (message.includes('network') || message.includes('fetch')) return 'Falha de conexão. Verifique sua internet e tente novamente.';
    return error?.message || 'Não foi possível concluir a operação. Tente novamente.';
  }

  async function authenticate(e) {
    e.preventDefault();
    if (authBusy) return;
    setAuthMessage('');
    if (!supabase) { setAuthMessage('O login ainda não está configurado. Adicione as chaves públicas do Supabase nas variáveis de ambiente.'); return; }
    setAuthBusy(true);
    try {
      let result;
      if (authMode === 'recover') {
        result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      } else if (authMode === 'new-password') {
        result = await supabase.auth.updateUser({ password });
      } else if (authMode === 'login') {
        result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      } else {
        result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: email.trim().split('@')[0] } }
        });
      }
      if (result.error) {
        setAuthMessage(authErrorMessage(result.error));
        return;
      }
      if (authMode === 'new-password') {
        setAuthMessage('Senha atualizada com sucesso.');
        setAuthOpen(false);
        setPassword('');
      } else if (authMode === 'login') {
        setAuthMessage('Login realizado com sucesso.');
        setAuthOpen(false);
        setPassword('');
      } else if (authMode === 'signup') {
        setAuthMessage(result.data?.session
          ? 'Conta criada com sucesso! Você já está conectado.'
          : 'Cadastro iniciado! Enviamos um link de confirmação para seu e-mail.');
      } else {
        setAuthMessage('Se esse e-mail estiver cadastrado, você receberá um link para redefinir sua senha.');
      }
    } catch (error) {
      setAuthMessage(authErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({scope:'local'});
    if (error) setToast('Não foi possível sair da conta. Tente novamente.');
    else { setPassword(''); setSection('home'); setToast('Você saiu da sua conta.'); }
  }

  async function createProfileMediaUrl(path) {
    if (!supabase || !path) return null;
    const { data, error } = await supabase.storage.from('profile-media').createSignedUrl(path, 60 * 60 * 24 * 7);
    if (error) {
      console.info('Não foi possível gerar o link temporário da mídia do perfil:', error.message);
      return null;
    }
    return data?.signedUrl || null;
  }

  async function saveProfileName(displayName) {
    if (!supabase || !user) throw new Error('Entre na sua conta para editar o perfil.');
    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: displayName })
      .eq('id', user.id)
      .select('display_name')
      .single();
    if (error) throw new Error(error.message.includes('0 rows') ? 'Seu perfil ainda não existe no banco. Execute o script supabase/profile_customization.sql.' : authErrorMessage(error));
    setProfile(current => ({ ...current, display_name: data.display_name }));
  }

  async function uploadProfileMedia(kind, file) {
    if (!supabase || !user) throw new Error('Entre na sua conta para enviar arquivos.');
    const path = `${user.id}/${kind}`;
    const storage = supabase.storage.from('profile-media');
    const { error: uploadError } = await storage.upload(path, file, {
      cacheControl: '3600', upsert: true, contentType: file.type
    });
    if (uploadError) throw new Error(uploadError.message.includes('Bucket not found') ? 'O armazenamento ainda não foi criado. Execute supabase/profile_customization.sql no SQL Editor.' : uploadError.message);
    const { data: signedData, error: signedError } = await storage.createSignedUrl(path, 60 * 60 * 24 * 7);
    if (signedError) throw new Error(signedError.message);
    const patch = kind === 'avatar'
      ? { avatar_path: path }
      : { banner_path: path, banner_type: file.type.startsWith('video/') ? 'video' : file.type === 'image/gif' ? 'gif' : 'image' };
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id)
      .select('display_name').single();
    if (error) throw new Error(authErrorMessage(error));
    setProfile(current => ({
      ...current,
      avatar_url: kind === 'avatar' ? signedData.signedUrl : current?.avatar_url || null,
      banner_url: kind === 'banner' ? signedData.signedUrl : current?.banner_url || null,
      banner_type: kind === 'banner' ? (file.type.startsWith('video/') ? 'video' : file.type === 'image/gif' ? 'gif' : 'image') : current?.banner_type || null
    }));
  }

  async function removeProfileMedia(kind) {
    if (!supabase || !user) throw new Error('Entre na sua conta para editar o perfil.');
    const path = `${user.id}/${kind}`;
    const patch = kind === 'avatar'
      ? { avatar_path: null }
      : { banner_path: null, banner_type: null };
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id)
      .select('display_name').single();
    if (error) throw new Error(authErrorMessage(error));
    setProfile(current => ({
      ...current,
      avatar_url: kind === 'avatar' ? null : current?.avatar_url || null,
      banner_url: kind === 'banner' ? null : current?.banner_url || null,
      banner_type: kind === 'banner' ? null : current?.banner_type || null
    }));
    const { error: removeError } = await supabase.storage.from('profile-media').remove([path]);
    if (removeError) console.info('O arquivo foi desvinculado do perfil, mas não pôde ser removido do Storage:', removeError.message);
  }

  async function changeAccountPassword(currentPassword, newPassword) {
    if (!supabase || !user?.email) throw new Error('Sua sessão não está disponível. Entre novamente.');
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (verifyError) throw new Error('A senha atual está incorreta.');
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) throw new Error(authErrorMessage(updateError));
  }

  async function addCustom(e) {
    e.preventDefault();
    if (!supabase || !isAdmin) return;
    if (!/^https:\/\//i.test(adminUrl.trim())) { setToast('Use uma URL HTTPS.');return; }
    const { data, error } = await supabase
      .from('custom_titles')
      .insert({ title: adminTitle.trim(), video_url: adminUrl.trim(), created_by: user.id })
      .select('id,title,video_url,created_at')
      .single();
    if (error) alert(error.message);
    else {
      setCustomItems(current => [data, ...current.filter(item => item.id !== data.id)].slice(0, 12));
      setAdminTitle('');
      setAdminUrl('');
      alert('Título cadastrado e exibido em Novidades na plataforma!');
    }
  }

  const continueHistory = watchHistory.filter(entry => !entry.completed);
  const slides = (trending.length ? trending : DEMO).slice(0, 5);
  const rot = useRotation(slides.length);
  const featured = slides[rot.i] || DEMO[0];
  const previewKey = 'nero3:previews:'+(user?.id||'guest');
  const [previews,togglePreviews] = useState(()=>load(previewKey,false));
  const [clip,setClip] = useState('');
  const canPreview = Boolean(!isTV && key && !featured.art && window.matchMedia?.('(min-width:761px) and (prefers-reduced-motion:no-preference)').matches && !document.documentElement.classList.contains('nero-webos-tv'));
  useEffect(()=>{
    let active = true;
    setClip('');
    if (!previews || !canPreview || section!=='home' || selected || authOpen) return;
    catalogFetch(API+'/'+featured.media_type+'/'+featured.id+'/videos?api_key='+key+'&language=pt-BR')
      .then(r=>r.json()).then(data=>{
        const video = data.results?.find(x=>x.site==='YouTube' && x.type==='Trailer');
        if (active && video) setClip(video.key);
      }).catch(()=>{});
    return ()=>{active=false;};
  },[previews,canPreview,section,selected,authOpen,featured.id,featured.media_type]);
  const topTen=trending.slice(0,10);
  const card = (item,index,list) => <MovieCard upcoming={list===upcoming} rank={list===topTen ? index+1 : null} key={`${item.media_type||'movie'}-${item.id}`} item={item} onOpen={openDetails} favorite={isFavorite(item)} onFavorite={toggleFavorite}/>;
  const currentList = useMemo(() => {
    if (section === 'movies') return [...livre, ...movies];
    if (section === 'series') return series;
    if (section === 'favorites') return favorites.map(x => x.item);
    if (section === 'continue' || section === 'history') return watchHistory.map(entry => entry.item);
    if (section === 'search') return advancedResults!==null ? advancedResults : query.trim() ? [...livre.filter(m => normalize(m.title).includes(normalize(query))), ...results] : [];
    if (section === 'discover') return discoveryItems;
    if (section === 'collectionDetail') return collections.find(collection=>collection.id===activeCollection)?.items.map(entry=>entry.item) || [];
    if (CATS[section]) return catItems;
    return trending;
  }, [section, movies, series, favorites, watchHistory, results, trending, catItems, query, livre, advancedResults, discoveryItems, collections, activeCollection]);

  const suggestion = section==='search' && query && !currentList.length && !searching && !advancedLoading && !people.length && advancedResults===null
    ? correction(query,[...trending,...movies,...series,...livre].map(titleOf)) : '';
  const heading = ({home:'Em destaque', movies:'Filmes', series:'Séries', favorites:'Minha lista', continue:'Continuar assistindo', history:'Histórico', search:'Resultados da busca', admin:'Painel administrativo', discover:'Descobrir', releases:'Lançamentos', collections:'Coleções', collectionDetail:collections.find(c=>c.id===activeCollection)?.name || 'Coleção', wrapped:'Nero Wrapped', cineparty:'CineParty', neroTv:'NERO TV — Canais ao vivo', profile:'Meu perfil',plans:'Planos e acesso'})[section] || CATS[section]?.[0];

  const accessPanel=<Membership state={membership} refresh={refreshAccess} user={user} login={()=>isTV && supabase ? displayCode() : setAuthOpen(true)}/>;
  function go(next) { window.scrollTo(0,0); setSection(next); changeQuery(''); setSelected(null); setMobileSearchOpen(false); setMobileMoreOpen(false); setDesktopMoreOpen(false); setDesktopCommandOpen(false); }

  function executeDesktopCommand(action) {
    setDesktopCommandOpen(false);
    setDesktopCommandQuery('');
    if (action === 'roulette') { surpriseMe(); return; }
    if (action === 'releases') { loadReleases(); return; }
    if (action === 'advanced') { setSection('search'); changeQuery(''); setSelected(null); return; }
    if (action === 'mood') { discoverMood('27,53,9648'); return; }
    go(action);
  }

  const desktopCommands = [
    { id: 'home', label: 'Abrir início', detail: 'Voltar para o painel principal', icon: Home },
    { id: 'movies', label: 'Explorar filmes', detail: 'Abrir o catálogo de filmes', icon: Film },
    { id: 'series', label: 'Explorar séries', detail: 'Abrir o catálogo de séries', icon: Tv },
    { id: 'favorites', label: 'Minha lista', detail: 'Ver títulos salvos', icon: Heart },
    { id: 'continue', label: 'Continuar assistindo', detail: 'Retomar títulos recentes', icon: Play },
    { id: 'advanced', label: 'Busca avançada', detail: 'Filtrar por gênero, ano e avaliação', icon: SlidersHorizontal },
    { id: 'discover', label: 'Descobrir', detail: 'Encontrar algo novo para assistir', icon: Compass },
    { id: 'mood', label: 'Noite de suspense', detail: 'Seleção de mistério e suspense', icon: Sparkles },
    { id: 'roulette', label: 'Roleta de filmes', detail: 'Deixe o Nero escolher por você', icon: Shuffle },
    { id: 'releases', label: 'Calendário de lançamentos', detail: 'Ver estreias e episódios', icon: CalendarDays },
    { id: 'collections', label: 'Coleções', detail: 'Organizar sua biblioteca', icon: ListPlus },
    { id: 'wrapped', label: 'Nero Wrapped', detail: 'Ver suas estatísticas', icon: Star },
    { id: 'cineparty', label: 'CineParty', detail: 'Criar ou entrar em uma sala', icon: Users },
    { id: 'history', label: 'Histórico', detail: 'Consultar títulos acessados', icon: History },
    { id: 'neroTv', label: 'NERO TV', detail: 'Abrir canais de televisão ao vivo', icon: Radio },
    ...(user ? [{ id: 'profile', label: 'Meu perfil', detail: 'Personalizar foto, banner e segurança da conta', icon: User }] : [])
  ];
  const filteredDesktopCommands = desktopCommands.filter(command => `${command.label} ${command.detail}`.toLowerCase().includes(desktopCommandQuery.trim().toLowerCase()));

  return <div className={`app${selected || authOpen ? ' has-modal' : ''}`}>
    {isTV ? <RemoteHeader section={section} go={go} categories={CATS} profile={profile} user={user}
      login={()=>supabase?displayCode():setAuthOpen(true)} admin={isAdmin} query={query}
      search={value=>{changeQuery(value);setSection('search')}} releases={loadReleases}/> : <>
    <aside className="desktop-sidebar" aria-label="Navegação desktop">
      <button className="desktop-sidebar-brand" type="button" onClick={() => go('home')} aria-label="NERO CINE — início">
        <span className="brand-mark">N</span><span>NERO<span className="brand-light">CINE</span></span>
      </button>
      <div className="desktop-sidebar-group">
        <span className="desktop-sidebar-label">SEU CINEMA</span>
        <button className={section==='home'?'active':''} onClick={()=>go('home')}><Home size={17}/><span>Visão geral</span><kbd>01</kbd></button>
        <button className={section==='movies'?'active':''} onClick={()=>go('movies')}><Film size={17}/><span>Filmes</span></button>
        <button className={section==='series'?'active':''} onClick={()=>go('series')}><Tv size={17}/><span>Séries</span></button>
        <button className={section==='favorites'?'active':''} onClick={()=>go('favorites')}><Heart size={17}/><span>Minha lista</span><i>{favorites.length}</i></button>
        <button className={section==='continue'?'active':''} onClick={()=>go('continue')}><Play size={17}/><span>Continuar assistindo</span></button>
        <button className={section==='history'?'active':''} onClick={()=>go('history')}><History size={17}/><span>Histórico</span></button>
        <button className={section==='neroTv'?'active':''} onClick={()=>go('neroTv')}><Radio size={17}/><span>NERO TV</span><i className="sidebar-live-dot"/></button>
      </div>
      <div className="desktop-sidebar-group">
        <span className="desktop-sidebar-label">DESCOBRIR</span>
        <button className={section==='discover'?'active':''} onClick={()=>go('discover')}><Compass size={17}/><span>Para você</span><i className="sidebar-live-dot"/></button>
        <button className={section==='search'?'active':''} onClick={()=>executeDesktopCommand('advanced')}><SlidersHorizontal size={17}/><span>Busca avançada</span></button>
        <button className={section==='releases'?'active':''} onClick={loadReleases}><CalendarDays size={17}/><span>Lançamentos</span></button>
        {Object.entries(CATS).map(([k,c])=><button key={k} className={section===k?'active':''} onClick={()=>go(k)}><Clapperboard size={17}/><span>{c[0]}</span></button>)}
      </div>
      <div className="desktop-sidebar-group">
        <span className="desktop-sidebar-label">FERRAMENTAS</span>
        <button className={section==='collections' || section==='collectionDetail'?'active':''} onClick={()=>go('collections')}><ListPlus size={17}/><span>Coleções</span></button>
        <button className={section==='wrapped'?'active':''} onClick={()=>go('wrapped')}><Star size={17}/><span>Nero Wrapped</span></button>
        <button className={section==='cineparty'?'active':''} onClick={()=>go('cineparty')}><Users size={17}/><span>CineParty</span></button>
        <button className={section==='plans'?'active':''} onClick={()=>go('plans')}><Star size={17}/><span>{membership.manager?'Planos e VIP':'Planos'}</span></button>
        {isAdmin && <button className={section==='admin'?'active':''} onClick={()=>go('admin')}><Shield size={17}/><span>Administração</span></button>}
      </div>
      {user && <div className="desktop-sidebar-group">
        <span className="desktop-sidebar-label">CONTA</span>
        <button className={section==='profile'?'active':''} onClick={()=>go('profile')}><User size={17}/><span>Meu perfil</span></button>
      </div>}
      <div className="desktop-sidebar-bottom">
        <div className="desktop-sidebar-promo"><span><Zap size={15}/></span><div><b>Seu cinema, do seu jeito</b><small>Descubra sua próxima história.</small></div></div>
        <button className="desktop-command-hint" type="button" onClick={()=>{setDesktopCommandOpen(true);setDesktopCommandQuery('');}}><Command size={15}/><span>Comandos rápidos</span><kbd>Ctrl K</kbd></button>
        <div className="desktop-sidebar-foot"><span className="sidebar-status-dot"/> NERO CINE <i>SEU UNIVERSO</i></div>
      </div>
    </aside>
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
        <button className={['discover','releases','collections','wrapped','cineparty'].includes(section)?'active':''} onClick={()=>setDesktopMoreOpen(open=>!open)}>Explorar ▾</button>
        {user && <button className={section==='profile'?'active':''} onClick={()=>go('profile')}>Perfil</button>}
        {isAdmin && <button onClick={()=>go('admin')}>Admin</button>}
      </nav>
      <div className="desktop-top-context"><span className="eyebrow">{section==='home' ? 'SUA PRÓXIMA SESSÃO COMEÇA AGORA' : 'NAVEGUE PELO NERO CINE'}</span><b>{section==='home' ? 'Encontre sua próxima história' : heading}</b><span className="top-context-glow"/></div>
      <div className={`top-actions${mobileSearchOpen ? ' mobile-search-open' : ''}`}>
        <button type="button" className="desktop-command-trigger" onClick={()=>{setDesktopCommandOpen(true);setDesktopCommandQuery('');}}><Search size={16}/><span>Buscar ou executar...</span><kbd>Ctrl K</kbd></button>
        <button type="button" className="mobile-search-toggle" onClick={()=>setMobileSearchOpen(open=>!open)} aria-label={mobileSearchOpen ? 'Fechar busca' : 'Abrir busca'} aria-expanded={mobileSearchOpen}><Search size={19}/></button>
        <div className="searchbox"><Search size={17}/><input aria-label="Buscar filmes e séries" value={query} onChange={e=>{changeQuery(e.target.value);setSection(e.target.value?'search':'home')}} placeholder="Nome, TMDB ou IMDb"/>{query && <button aria-label="Limpar busca" onClick={()=>{changeQuery('');setSection('home');}}><X size={15}/></button>}</div>
        {user ? <button className="user-chip" onClick={()=>go('profile')} aria-label="Abrir meu perfil" title="Meu perfil">{profile?.avatar_url ? <img className="user-chip-avatar" src={profile.avatar_url} alt=""/> : <User size={16}/>}<span>{profile?.display_name || 'Meu perfil'}</span></button> : <button className="login-btn" onClick={()=>isTV && supabase ? displayCode() : setAuthOpen(true)} aria-label="Entrar"><LogIn size={16}/><span>Entrar</span></button>}
      </div>
      {desktopMoreOpen && <div className="desktop-extra-menu">
        <button type="button" onClick={()=>go('neroTv')}><Radio size={16}/> NERO TV — Canais ao vivo</button>
        <button type="button" onClick={()=>go('discover')}><Sparkles size={16}/> Descobrir por humor</button>
        <button type="button" onClick={loadReleases}><CalendarDays size={16}/> Calendário de lançamentos</button>
        <button type="button" onClick={()=>go('collections')}><ListPlus size={16}/> Coleções personalizadas</button>
        <button type="button" onClick={()=>go('wrapped')}><Star size={16}/> Nero Wrapped</button>
        <button type="button" onClick={()=>go('cineparty')}><Users size={16}/> CineParty</button>
      </div>}
    </header>
    {!['windows','android','ios','tv'].includes(new URLSearchParams(window.location.search).get('device')) && <InstallApp />}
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
          <button type="button" onClick={()=>go('neroTv')}><Radio size={18}/><span>NERO TV</span></button>
          <button type="button" onClick={()=>go('discover')}><Sparkles size={18}/><span>Descobrir</span></button>
          <button type="button" onClick={loadReleases}><CalendarDays size={18}/><span>Lançamentos</span></button>
          <button type="button" onClick={()=>go('collections')}><ListPlus size={18}/><span>Coleções</span></button>
          <button type="button" onClick={()=>go('wrapped')}><Star size={18}/><span>Nero Wrapped</span></button>
          <button type="button" onClick={()=>go('cineparty')}><Users size={18}/><span>CineParty</span></button>
          {Object.entries(CATS).map(([k,c])=><button type="button" key={k} onClick={()=>go(k)}><Clapperboard size={18}/><span>{c[0]}</span></button>)}
          <button type="button" onClick={()=>go('plans')}><Star size={18}/><span>Planos e acesso</span></button>
          {user && <button type="button" onClick={()=>go('profile')}><User size={18}/><span>Meu perfil</span></button>}
          {isAdmin && <button type="button" onClick={()=>go('admin')}><Shield size={18}/><span>Painel administrativo</span></button>}
          {user && <button type="button" onClick={()=>{logout();setMobileMoreOpen(false);}}><LogOut size={18}/><span>Sair da conta</span></button>}
        </div>
      </section>
    </div>}

    </>}
    {section==='home' && <section className="hero" onMouseEnter={()=>rot.setPaused(true)} onMouseLeave={()=>rot.setPaused(false)} onFocus={()=>rot.setPaused(true)} onBlur={()=>rot.setPaused(false)}><div className="hero-bg" key={"image-"+featured.id} style={backdrop(featured)?{backgroundImage:`linear-gradient(90deg,#090910 5%,rgba(9,9,16,.78) 45%,rgba(9,9,16,.1)),linear-gradient(0deg,#090910,transparent 55%),url("${backdrop(featured)}")`}:{}}/>
      {clip && previews && !selected && <><iframe className="nero-preview" aria-hidden="true" tabIndex={-1} title="Prévia sem som" src={'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(clip)+'?autoplay=1&mute=1&controls=0&playsinline=1'} allow="autoplay"/><div className="nero-preview-cover"/></>}
      <div className="hero-content" key={isTV?'tv':featured.id}>
        <div className="eyebrow"><Sparkles size={14}/> {isTV?'EM DESTAQUE':'SEU UNIVERSO DE ENTRETENIMENTO'}</div>
        <h1 className={isTV && titleOf(featured).length>29?'tv-long':''}>{titleOf(featured)}</h1>
        <p>{featured.overview || 'Descubra histórias incríveis, grandes estreias e mundos que esperam por você.'}</p>
        <div className="hero-meta">{isTV&&<span>{(featured.release_date||featured.first_air_date||'').slice(0,4)}</span>}{featured.vote_average>0 && <span className="rating">★ {featured.vote_average.toFixed(1)}</span>}<span>{featured.media_type==='tv'?'Série':'Filme'}</span>{canPreview && <button className="nero-preview-toggle" aria-pressed={previews} onClick={()=>{save(previewKey,!previews);togglePreviews(!previews)}}>{previews?'Desativar prévias':'Ativar prévias'}</button>}</div>
        <div className="hero-buttons"><button className="primary-btn" onClick={()=>openDetails(featured)}><Play size={18} fill="currentColor"/> {isTV?'Ver detalhes':'Explorar título'}</button><button className="secondary-btn" onClick={()=>toggleFavorite(featured)}>{isFavorite(featured)?<Check size={18}/>:<Plus size={18}/>} Minha lista</button></div>
      </div>
      {isTV && <div className="tv-guide"><span>↑ ↓ ← →</span> Navegar <span>OK</span> Selecionar <span>?</span> Smart Magic</div>}
      <div className="dots">{slides.map((m,n)=><button key={m.id} aria-label={`Destaque ${n+1}: ${titleOf(m)}`} className={n===rot.i?'on':''} onClick={()=>rot.setI(n)}/>)}</div>
    </section>}

    <main className="content">
      {!isTV && section==='home' && <section className="desktop-command-center">
        <div className="desktop-command-center-head">
          <div><span className="eyebrow"><Sparkles size={13}/> CENTRAL DE CINEMA</span><h2>O que vamos assistir hoje?</h2><p>Descubra histórias, organize sua lista e encontre sua próxima sessão.</p></div>
          <div className="desktop-session-badge"><span className="session-pulse"/><div><b>Sua sessão está pronta</b><small>{!key||fail?'Catálogo em modo demonstração':trending.length?'Catálogo conectado à TMDB':'Carregando catálogo…'}</small></div></div>
        </div>
        <div className="desktop-tool-grid">
          <button type="button" className="desktop-tool-card roulette-tool" onClick={surpriseMe}><span className="desktop-tool-icon"><Shuffle size={19}/></span><span className="desktop-tool-copy"><b>Roleta de filmes</b><small>Surpreenda-me com algo novo</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="desktop-tool-card search-tool" onClick={()=>executeDesktopCommand('advanced')}><span className="desktop-tool-icon"><SlidersHorizontal size={19}/></span><span className="desktop-tool-copy"><b>Busca inteligente</b><small>Filtre por gênero, ano e nota</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="desktop-tool-card mood-tool" onClick={()=>executeDesktopCommand('mood')}><span className="desktop-tool-icon"><Sparkles size={19}/></span><span className="desktop-tool-copy"><b>Noite de suspense</b><small>Mistério, tensão e investigação</small></span><ArrowUpRight size={16}/></button>
          <button type="button" className="desktop-tool-card party-tool" onClick={()=>executeDesktopCommand('cineparty')}><span className="desktop-tool-icon"><Users size={19}/></span><span className="desktop-tool-copy"><b>Assistir em companhia</b><small>Abra uma sala no CineParty</small></span><ArrowUpRight size={16}/></button>
        </div>
        <div className="desktop-library-strip">
          <div><span className="desktop-stat-icon"><Play size={15}/></span><span><b>{continueHistory.length}</b><small>Continuar assistindo</small></span><button type="button" onClick={()=>go('continue')}>Abrir <ChevronRight size={14}/></button></div>
          <div><span className="desktop-stat-icon"><Heart size={15}/></span><span><b>{favorites.length}</b><small>Na minha lista</small></span><button type="button" onClick={()=>go('favorites')}>Abrir <ChevronRight size={14}/></button></div>
          <div><span className="desktop-stat-icon"><ListPlus size={15}/></span><span><b>{collections.length}</b><small>Coleções criadas</small></span><button type="button" onClick={()=>go('collections')}>Abrir <ChevronRight size={14}/></button></div>
          <div><span className="desktop-stat-icon"><History size={15}/></span><span><b>{watchHistory.length}</b><small>Títulos no histórico</small></span><button type="button" onClick={()=>go('history')}>Abrir <ChevronRight size={14}/></button></div>
        </div>
      </section>}
      {section!=='home' && <div className="section-heading"><h2>{heading}</h2></div>}

      {section==='plans' || (['wrapped','cineparty'].includes(section)&&!membership.access) ? accessPanel
      : section==='profile' ? (user ? <>{accessPanel}<ProfilePanel user={user} profile={profile} profileLoading={profileLoading} supabaseReady={!!supabase} onSaveName={saveProfileName} onUploadMedia={uploadProfileMedia} onRemoveMedia={removeProfileMedia} onChangePassword={changeAccountPassword} onLogout={logout}/></> : <section className="profile-signin-prompt"><User size={28}/><h3>Entre para acessar seu perfil</h3><p>Crie uma conta gratuita para personalizar sua foto, banner e senha.</p><button className="primary-btn" onClick={()=>setAuthOpen(true)}><LogIn size={16}/> Entrar ou criar conta</button></section>)
      : section==='neroTv' ? <React.Suspense fallback={<div className="empty">Carregando TV…</div>}><NeroTVPanel owner={user?.id}/></React.Suspense>
      : section==='discover' ? <><DiscoverPanel mood={mood} onMoodChange={setMood} onRoulette={surpriseMe} onDiscover={discoverMood} loading={discoveryLoading}/><div className="movie-grid">{discoveryItems.map(card)}</div></>
      : section==='releases' ? <ReleasePanel movies={releaseMovies} series={releaseSeries} onOpen={openDetails} onEnableNotifications={enableReleaseNotifications} notificationsEnabled={notificationsEnabled} loading={releaseLoading}/>
      : section==='collections' ? <CollectionManager collections={collections} favorites={favorites} onCreate={createCollection} onDelete={deleteCollection} onOpen={item=>item.__collectionId?openCollection(item.__collectionId):openDetails(item)}/>
      : section==='collectionDetail' ? <><div className="history-actions"><span>{currentList.length} título(s) nesta coleção</span><button className="secondary-btn" onClick={()=>go('collections')}>Voltar às coleções</button></div><div className="movie-grid">{currentList.map(card)}</div>{!currentList.length&&<div className="empty">Esta coleção ainda está vazia.</div>}</>
      : section==='wrapped' ? <WrappedPanel history={watchHistory} favorites={favorites}/>
      : section==='cineparty' ? <CinePartyPanel supabase={supabase} room={partyRoom} setRoom={setPartyRoom} status={partyStatus} setStatus={setPartyStatus} onBroadcast={sendPartySelection} incoming={partyIncoming} onApplyIncoming={applyPartyIncoming}/>
      : section==='admin' ? <section className="admin-panel"><div className="admin-title"><Shield/><div><h3>Central de conteúdo</h3><p>Cadastre links de vídeos próprios ou licenciados.</p></div></div>{isAdmin ? <>
        <form onSubmit={addCustom} className="admin-form"><input required placeholder="Nome do título" value={adminTitle} onChange={e=>setAdminTitle(e.target.value)}/><input required type="url" placeholder="URL autorizada do vídeo" value={adminUrl} onChange={e=>setAdminUrl(e.target.value)}/><button className="primary-btn"><Plus size={17}/> Adicionar título</button></form>
        <div className="player-admin">
          <h3>Servidores de reprodução</h3>
          <p>Adicione players que você controla ou tem autorização para incorporar. Use os marcadores {`{id}`}, {`{season}`} e {`{episode}`} nas URLs. Links diretos MP4, WebM, M4V e M3U8 abrem no Nero Player.</p>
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
        {continueHistory.length > 0 && <Row title="Continuar assistindo" className="watch-row">{continueHistory.slice(0,10).map(entry => <WatchCard key={entry.key} entry={entry} onOpen={openDetails} onRemove={removeWatchEntry}/>)}</Row>}
        {recommendations.length > 0 && <Row title="Recomendados para você">{recommendations.map(card)}</Row>}
        {customItems.length > 0
          ? <Row title="Novidades na plataforma" className="platform-novelties-row">{customItems.map(item => <PlatformNoveltyCard key={item.id} item={item}/>)}</Row>
          : null}
        {!trending.length && <div className="nero-skeleton" aria-label="Carregando catálogo" role="status">{[1,2,3,4,5,6].map(n=><i key={n}/>)}</div>}
        {topTen.length>0 && <Row title="Top 10 da semana">{topTen.map(card)}</Row>}
        {upcoming.length>0 && <Row title="Próximas estreias no Brasil">{upcoming.map(card)}</Row>}
        {[['Filmes',movies],['Séries',series]].map(([t,l])=><Row key={t} title={t}>{l.slice(0,18).map(card)}</Row>)}
      </>
      : section==='continue' || section==='history' ? <>
        {section==='history' && watchHistory.length > 0 && <div className="history-actions"><span>{watchHistory.length} título(s) no histórico</span><button type="button" className="secondary-btn" onClick={clearWatchHistory}><Trash2 size={15}/> Limpar histórico</button></div>}
        <div className="watch-grid">{(section==='continue' ? continueHistory : watchHistory).map(entry => <WatchCard key={entry.key} entry={entry} onOpen={openDetails} onRemove={removeWatchEntry}/>)}</div>
        {!(section==='continue' ? continueHistory : watchHistory).length && <div className="empty">{section==='continue' ? 'Nada pendente por enquanto. Abra um filme ou episódio para ele aparecer aqui.' : 'Seu histórico está vazio. Comece a assistir para registrar um título.'}</div>}
      </>
      : <>{section==='search' && <AdvancedSearchPanel filters={advancedFilters} onChange={patch=>{changeQuery(query);setAdvancedFilters(patch)}} query={query} onQueryChange={changeQuery} onSearch={()=>runAdvancedSearch()} busy={advancedLoading}/>}
      {section==='search' && <>
        <p className="feature-note">Busque pelo nome, cole o link do título ou use um código como <b>tt0133093</b>, <b>tmdb:movie:603</b> ou <b>tmdb:tv:1399</b>.</p>
        {!query && advancedResults===null && recent.length>0 && <div className="nero-pills">Buscas recentes {recent.map(x=><button key={x} onClick={()=>changeQuery(x)}>{x}</button>)}<button onClick={()=>{save(searchesKey,[]);setRecent([])}}>Limpar</button></div>}
        {suggestion && <div className="nero-pills">Você quis dizer <button onClick={()=>changeQuery(suggestion)}>{suggestion}</button>?</div>}
        {people.length>0 && <div className="nero-pills">Elenco e direção {people.map(p=><button key={p.id} onClick={()=>{remember(query);setPerson(p)}}>{p.name}</button>)}</div>}
        {(searching||advancedLoading) ? <p role="status">Buscando…</p> : searchError ? <p role="alert">Busca indisponível. Tente novamente.</p> : !currentList.length && !people.length && (query.trim() || advancedResults!==null) && <div className="empty" role="status">Nenhum resultado nesta página. Experimente outros termos ou filtros.</div>}
      </>}
      <div className="movie-grid" key={section}>{currentList.map(card)}</div>
      {section==='search' && nextPage>0 && <button className="secondary-btn" disabled={advancedLoading||searching} onClick={()=>runAdvancedSearch(nextPage)}>Carregar mais</button>}</>}
      {(!key || fail) && section !== 'neroTv' && <div className="notice"><Sparkles size={18}/><div><b>{fail?'TMDB indisponível ou chave inválida':'Modo demonstração'}</b><p>Títulos fictícios. Para o catálogo real, copie <code>.env.example</code> para <code>.env</code>, coloque sua chave TMDB e reinicie.</p></div></div>}
      {section==='favorites' && favorites.length===0 && <div className="empty">Sua lista está vazia. Explore o catálogo e salve seus títulos favoritos.</div>}

    </main>

    <footer><div className="footer-brand">NERO<span>CINE</span></div><p>YOUR CINEMA. YOUR UNIVERSE.</p><small>Catálogo informativo. Disponibilidade de vídeos depende dos direitos e das fontes autorizadas.</small><small>This product uses the TMDB API but is not endorsed or certified by TMDB.</small></footer>
    <div className="toast" role="status">{toast}</div>

    {desktopCommandOpen && <div className="desktop-command-backdrop" onClick={()=>setDesktopCommandOpen(false)}>
      <section className="desktop-command-palette" role="dialog" aria-modal="true" aria-label="Comandos rápidos" onClick={event=>event.stopPropagation()}>
        <div className="desktop-command-input"><Search size={19}/><input ref={commandInputRef} value={desktopCommandQuery} onChange={event=>setDesktopCommandQuery(event.target.value)} placeholder="O que você quer fazer?" aria-label="Buscar comandos"/><kbd>ESC</kbd></div>
        <div className="desktop-command-results">
          <span className="desktop-sidebar-label">ATALHOS DO NERO CINE</span>
          {filteredDesktopCommands.length ? filteredDesktopCommands.map(command=>{
            const Icon = command.icon;
            return <button type="button" key={command.id} onClick={()=>executeDesktopCommand(command.id)}><span className="command-result-icon"><Icon size={17}/></span><span><b>{command.label}</b><small>{command.detail}</small></span><ArrowUpRight size={15}/></button>;
          }) : <div className="desktop-command-empty">Nenhum comando encontrado. Tente outro termo.</div>}
        </div>
        <div className="desktop-command-footer"><span><kbd>CTRL</kbd> + <kbd>K</kbd> abrir comandos</span><span>ESC fechar</span></div>
      </section>
    </div>}

    {selected && <div className="modal-backdrop" onClick={()=>setSelected(null)}><div role="dialog" aria-modal="true" aria-label={titleOf(selected)} className="detail-modal" ref={detailModalRef} onClick={e=>e.stopPropagation()}>
      <button aria-label="Fechar detalhes" className="close" onClick={()=>setSelected(null)}><X/></button>
      <div className="detail-cover" style={backdrop(selected)?{backgroundImage:`linear-gradient(90deg,rgba(10,9,15,.08),rgba(10,9,15,.2)),url("${backdrop(selected)}")`}:{}}/>
      <div className="detail-body">
        <section className="detail-intro">
          <div className="detail-poster">{poster(selected) ? <LazyImage src={poster(selected)} alt={`Pôster de ${titleOf(selected)}`}/> : <span><Film size={34}/></span>}</div>
          <div className="detail-copy">
            <div className="detail-kicker"><span className="detail-kicker-dot"/>{selected.media_type==='tv'?'SÉRIE':'FILME'} <i>•</i> NERO CINE ORIGINAL EXPERIENCE</div>
            <h2>{titleOf(selected)}</h2>
            {detailInfo?.tagline && <p className="detail-tagline">“{detailInfo.tagline}”</p>}
            <p className="detail-overview">{detailInfo?.overview || selected.overview || 'Sinopse não disponível.'}</p>
            <div className="detail-meta-chips">{(detailInfo?.genres || []).slice(0,4).map(genre=><span key={genre.id}>{genre.name}</span>)}{(detailInfo?.runtime || detailInfo?.episode_run_time?.[0]) ? <span>{detailInfo.runtime || detailInfo.episode_run_time[0]} min</span> : null}{detailInfo?.number_of_seasons ? <span>{detailInfo.number_of_seasons} temporadas</span> : null}</div>
            <div className="detail-facts">{(detailInfo?.vote_average || selected.vote_average)>0 && <span className="detail-rating">★ {(detailInfo?.vote_average || selected.vote_average).toFixed(1)} <small>TMDB</small></span>}<span>{(detailInfo?.release_date||detailInfo?.first_air_date||selected.release_date||selected.first_air_date||'').slice(0,4)}</span>{detailInfo?.status && <span>{detailInfo.status}</span>}{credits.crew?.find(person=>person.job==='Director')?.name && <span>Direção: {credits.crew.find(person=>person.job==='Director').name}</span>}{detailInfo?.created_by?.length>0 && <span>Criação: {detailInfo.created_by.map(person=>person.name).join(', ')}</span>}</div>
            <div className="hero-buttons detail-actions"><button className="primary-btn" type="button" onClick={beginExternal}><Play size={16} fill="currentColor"/> Ir para reprodução</button><button className="secondary-btn" onClick={()=>toggleFavorite(selected)}>{isFavorite(selected)?<Check/>:<Heart/>} {isFavorite(selected)?'Salvo':'Favoritar'}</button><button className="secondary-btn" type="button" onClick={()=>{setSelected(null);setSection('cineparty');}}><Users size={15}/> CineParty</button>{watchHistory.find(entry=>entry.key===watchKey(selected))?.mediaType==='tv' && <span className="resume-pill"><History size={14}/> Retomar T{String(watchHistory.find(entry=>entry.key===watchKey(selected))?.season ?? season).padStart(2,'0')} · E{String(watchHistory.find(entry=>entry.key===watchKey(selected))?.episode ?? episode).padStart(2,'0')}</span>}</div>
        </div>
        </section>
        {key && !selected.art && <OndeAssistir item={selected} apiKey={key}/> }
        <div className="detail-collection-add"><select aria-label="Escolher coleção" value={collectionTarget} onChange={e=>setCollectionTarget(e.target.value)}><option value="">Adicionar a uma coleção…</option>{collections.map(collection=><option key={collection.id} value={collection.id}>{collection.name}</option>)}</select><button className="secondary-btn" type="button" onClick={addToCollection} disabled={!collectionTarget}><ListPlus size={15}/> Salvar</button><button className="text-button" type="button" onClick={()=>{setSelected(null);setSection('collections');}}>Gerenciar coleções</button>{section==='collectionDetail' && activeCollection && <button className="text-button" type="button" onClick={removeFromActiveCollection}>Remover desta coleção</button>}</div>
        <CastStrip cast={credits.cast} crew={credits.crew} onPerson={setPerson}/>
        {movieCollection?.parts?.length > 0 && <section className="franchise-section"><div className="section-heading compact"><h3>{movieCollection.name}</h3><span>Universo cinematográfico</span></div><div className="franchise-row">{movieCollection.parts.slice().sort((a,b)=>(a.release_date||'').localeCompare(b.release_date||'')).map(part=><button type="button" className="franchise-card" key={part.id} onClick={()=>openDetails({...part,media_type:'movie'})}>{poster(part)?<LazyImage src={poster(part)} alt=""/>:<Film size={22}/>}<b>{titleOf(part)}</b><small>{(part.release_date||'').slice(0,4)}</small></button>)}</div></section>}
        {selected.file && countdown!==null && <div className="nero-pills" role="status">Próximo episódio em {countdown}s <button onClick={()=>setCountdown(null)}>Cancelar</button></div>}
        {selected.file ? <div ref={playerSectionRef}><React.Suspense fallback={<p>Carregando vídeo…</p>}><Player key={selected.file} src={selected.file} initialTime={watchHistory.find(entry=>entry.key===watchKey(selected))?.progress || 0} onProgress={handleVideoProgress} onEnded={handleVideoEnded} onPlaybackEvent={event=>sendPartyPlayback(event.action,event.time)} remoteCommand={partyPlayback}/></React.Suspense></div> : selected.yt ? <><div ref={playerSectionRef}>
          {openFilm(selected) && <div className="nero-pills">
            <button aria-pressed={direct} onClick={()=>setActivePlayer('nero')}>Nero Player · Qualidade</button>
            <button aria-pressed={!direct} onClick={()=>setActivePlayer('youtube')}>YouTube</button>
          </div>}
          {direct ? directPlayer : <div className="video-frame">{!externalStarted ? <button className="primary-btn" onClick={beginExternal}>Abrir vídeo</button> : <iframe src={`https://www.youtube-nocookie.com/embed/${selected.yt}`} title={selected.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen/>}</div>}</div><p className="player-disclaimer">{selected.license} · studio.blender.org</p></> : <>
        <>{(selected.media_type==='tv' || selected.first_air_date) && <section className="series-browser">
          <div className="series-browser-heading"><div><span className="eyebrow">GUIA DA SÉRIE</span><h3>Temporadas e episódios</h3></div><span className="series-count">{tvSeasons.length ? `${tvSeasons.length} temporada(s)` : 'Catálogo TMDB'}</span></div>
          {seasonsLoading && <div className="series-status">Carregando temporadas...</div>}
          {!key && <div className="series-status">Configure sua chave da TMDB no arquivo <code>.env</code> para carregar as imagens e descrições dos episódios.</div>}
          {seriesError && <div className="series-status series-error">{seriesError}</div>}
          {!seasonsLoading && key && !tvSeasons.length && !seriesError && <div className="series-status">Informações de temporadas indisponíveis para este título.</div>}
          {tvSeasons.length > 0 && <>
            <div className="season-strip" aria-label="Selecionar temporada">
              {tvSeasons.map(s => <button type="button" key={s.id || s.season_number} className={`season-card ${season===s.season_number?'active':''}`} onClick={()=>{setCountdown(null);startExternal(false);setSeason(s.season_number);setEpisode(1);}}>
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
            <span className="player-server-select">
              <select value={activePlayer} onChange={e=>{tried.current.clear();setActivePlayer(e.target.value);setCountdown(null)}}>
                <option value="nero">{openFilm(selected) ? 'Nero Player · HLS' : 'Nero Player · Arquivo ou link'}</option>
                <optgroup label="Complementos PT-BR">
                  {addons.map(p=><option key={p.id} value={p.id}>{p.name}{p.configure && !bestManifest?' (configurar)':legacyLG && p.id==='fenixflix'?' (TV)':''}</option>)}
                </optgroup>
                <option value={EMBED_MOVIES.id}>{EMBED_MOVIES.name}{legacyLG?' (celular)':' · padrão'}</option>
                <option value={BINGE_API.id}>{BINGE_API.name}</option>
                {portugueseSources.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                {players.map(p=><option disabled={Boolean((selected.media_type==="tv"||selected.first_air_date) && !p.series)} key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {activePlayer === BINGE_API.id && <span className="player-provider-badge" aria-label="Player selecionado para doramas">✦ Doramas · Legenda PT-BR</span>}
            </span>
          </label>
          {(selected.media_type==='tv' || selected.first_air_date) && <><div className="selected-episode-label">Selecionado: T{String(season).padStart(2,'0')} · E{String(episode).padStart(2,'0')}</div><button type="button" className="next-episode-btn" onClick={playNextEpisode}><SkipForward size={15}/> Próximo episódio</button></>}
        </div>
        {direct ? directPlayer : !externalStarted ? <button className="primary-btn" onClick={beginExternal}><Play size={16}/>Abrir player</button> : addon ?
          <AddonPlayer key={[addon.id,selected.id,season,episode].join(':')} provider={addon} item={linkedItem}
            season={season} episode={episode} configuration={addon.configure?bestManifest:''} configure={setBestManifest}
            initialTime={savedVideo?.progress || 0} onProgress={handleVideoProgress} onEnded={handleVideoEnded}
            onPlaybackEvent={event=>sendPartyPlayback(event.action,event.time)}
            remoteCommand={partyPlayback} onSwitch={fallbackSource}/>
          : usePhone ?
          <div className="tv-transfer">
            {phoneLink && <QRCodeSVG value={phoneLink} size={216} level="M" includeMargin/>}
            <div><h3>EmbedMovies pelo celular</h3>
              <p>Esta LG exibe um blog no lugar do vídeo. {phoneLink ? "Leia o QR Code para abrir o mesmo título no celular." : "Abra o título no celular."} Para assistir na TV, use o espelhamento de tela do celular, se disponível.</p>
              <button className="primary-btn" onClick={fallbackSource}>Testar outra fonte nesta TV</button>
            </div>
          </div> : <EmbedPlayer sourceId={currentSource.id} onFailure={fallbackSource}
          key={`${activePlayer}-${playerUrl(selected)}`}
          src={playerUrl(selected)}
          title={titleOf(selected)}
          subtitle={(selected.media_type==='tv' || selected.first_air_date) ? `Temporada ${season} · Episódio ${episode}` : 'Filme'}
          serverName={currentSource.name}
        />}
        {((externalStarted && !direct && !usePhone && !addon) || countdown!==null) && <div className="nero-pills">
          {countdown===null ? <button onClick={()=>{startExternal(false);handleVideoEnded()}}>Marcar como concluído</button>
            : <><span role="status">Próximo episódio em {countdown}s</span><button onClick={()=>setCountdown(null)}>Cancelar</button></>}
        </div>}
        <p className="player-disclaimer">{direct
          ? (openFilm(selected) ? 'Big Buck Bunny © Blender Foundation · CC BY 3.0 · HLS de demonstração Mux. ' : '') + 'A transmissão depende da fonte. A saída 1080p ou 4K ajusta a imagem na GPU do aparelho.'
          : 'Áudio, legendas e resolução dependem do servidor. Para ajustar a saída de um vídeo próprio, escolha Nero Player em Servidor.'}</p>
        </section></>
        <h3 className="trailer-heading"><Play size={17}/> Trailer / prévia</h3>
        {trailer ? <div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${trailer}`} title="Trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/></div> : <div className="empty trailer-empty">Trailer não disponível para este título.</div>}</>}
      </div>
    </div></div>}

    <PersonPanel person={person} details={personDetails} credits={personCredits} onClose={()=>setPerson(null)} onOpenTitle={item=>{setPerson(null);openDetails(item);}}/>
    {authOpen && <div className="modal-backdrop" onClick={closeLogin}><div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e=>e.stopPropagation()}><button type="button" className="close" aria-label="Fechar" disabled={authBusy} onClick={closeLogin}><X/></button><div className="brand large"><span className="brand-mark">N</span><span>NERO<span className="brand-light">CINE</span></span></div><span className="auth-eyebrow">SUA EXPERIÊNCIA, DO SEU JEITO</span><h2 id="auth-title">{authMode==='login'?'Bem-vindo de volta':authMode==='signup'?'Crie sua conta':authMode==='new-password'?'Nova senha':'Recuperar senha'}</h2><p>{authMode==='login'?'Entre para acessar seu perfil e manter sua biblioteca sincronizada.':authMode==='signup'?'Crie sua conta gratuita para começar.':authMode==='new-password'?'Escolha uma nova senha para proteger sua conta.':'Informe seu e-mail e enviaremos um link seguro para redefinir sua senha.'}</p> {pairing && <p className="auth-message">Entre com sua conta para autorizar a TV. Em seguida, informe os números da tela.</p>}
        {supabase && !pairing && authMode==='login' && <button className="secondary-btn pair-open" type="button" onClick={displayCode}><Tv size={17}/> Entrar com QR Code</button>}
        <form onSubmit={authenticate}>{authMode!=='new-password' && <><label className="auth-label" htmlFor="nero-auth-email">E-mail</label><input id="nero-auth-email" type="email" autoComplete="email" required placeholder="voce@exemplo.com" value={email} onChange={e=>setEmail(e.target.value)}/></>}{authMode!=='recover' && <><label className="auth-label" htmlFor="nero-auth-password">Senha</label><input id="nero-auth-password" type="password" autoComplete={authMode==='login'?'current-password':'new-password'} required minLength="6" placeholder="Mínimo de 6 caracteres" value={password} onChange={e=>setPassword(e.target.value)}/></>}{authMode==='login' && <button type="button" className="auth-forgot" onClick={()=>{setAuthMode('recover');setAuthMessage('');}}>Esqueci minha senha</button>}<button className="primary-btn full" disabled={authBusy}>{authBusy?'Aguarde...':authMode==='login'?'Entrar':authMode==='signup'?'Criar conta':authMode==='new-password'?'Salvar nova senha':'Enviar link de recuperação'}</button></form>{authMessage && <p className="auth-message" role="status">{authMessage}</p>}<button type="button" className="switch-auth" disabled={authBusy} onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthMessage('');setPassword('');}}>{authMode==='login'?'Não tem conta? Cadastre-se':authMode==='signup'?'Já tem conta? Entrar':authMode==='new-password'?'Voltar para entrar':'Voltar para entrar'}</button><p className="auth-privacy">Conta gratuita. Sem planos, pagamentos ou cobranças.</p></div></div>}
  </div>;
}

function WatchCard({entry,onOpen,onRemove}) {
  const item = entry.item || {};
  const isSeries = entry.mediaType === 'tv' || item.media_type === 'tv' || Boolean(item.first_air_date);
  const percent = entry.duration > 0 && entry.progress > 0 ? Math.min(100, Math.round(entry.progress / entry.duration * 100)) : 0;
  const thumb = isSeries && entry.episodeStill ? entry.episodeStill : poster(item);
  const remainingSeconds = entry.duration > 0 && entry.progress > 0 ? Math.max(0, Math.ceil(entry.duration - entry.progress)) : 0;
  const remaining = remainingSeconds ? (remainingSeconds >= 3600 ? `${Math.floor(remainingSeconds/3600)}h ${Math.ceil((remainingSeconds%3600)/60)}min` : `${Math.ceil(remainingSeconds/60)} min`) : '';
  const episodeLabel = isSeries ? `T${String(entry.season ?? 1).padStart(2,'0')} · E${String(entry.episode ?? 1).padStart(2,'0')}${entry.episodeName ? ` — ${entry.episodeName}` : ''}` : 'Filme';
  const statusLabel = entry.completed ? 'Concluído' : percent ? `${percent}% assistido${remaining ? ` · ${remaining} restantes` : ''}` : 'Pronto para continuar';
  return <article className="watch-card">
    <button type="button" className="watch-card-main" onClick={()=>onOpen(item,entry)} aria-label={`Continuar ${titleOf(item)}`}>
      <span className="watch-thumb">{thumb ? <LazyImage src={thumb} alt=""/> : <span className="poster-placeholder"><Clapperboard size={25}/></span>}<i><Play size={18} fill="currentColor"/></i><em>{percent ? `${percent}%` : 'RETOMAR'}</em></span>
      <span className="watch-card-copy"><b>{titleOf(item)}</b><small className="watch-episode-label">{episodeLabel}</small><small className="watch-status-label">{statusLabel}</small>{percent > 0 && <span className="watch-progress" role="progressbar" aria-label={`Progresso de ${titleOf(item)}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><i style={{width:`${percent}%`}}/></span>}</span>
    </button>
    <button type="button" className="watch-card-remove" onClick={()=>onRemove?.(entry.key)} aria-label={`Remover ${titleOf(item)} do histórico`} title="Remover do histórico"><X size={14}/></button>
  </article>;
}

function PlatformNoveltyCard({ item }) {
  const addedAt = item.created_at
    ? new Date(item.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    : 'Agora';
  const initial = String(item.title || 'N').trim().charAt(0).toUpperCase() || 'N';
  return <article className="movie-card platform-novelty-card">
    <a className="poster-button platform-novelty-poster" href={item.video_url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${item.title}`}>
      <span className="platform-novelty-badge">NOVO</span>
      <span className="platform-novelty-letter">{initial}</span>
      <span className="platform-novelty-open"><Play size={22} fill="currentColor"/> Assistir</span>
    </a>
    <div className="card-info"><b title={item.title}>{item.title}</b><span>Adicionado em {addedAt}</span></div>
  </article>;
}

function MovieCard({item,onOpen,favorite,onFavorite,rank,upcoming}) {
  return <article className="movie-card" onPointerMove={isTV?undefined:tilt} onPointerLeave={isTV?undefined:untilt}>
    <button className="poster-button" aria-label={titleOf(item)} onClick={()=>onOpen(item)}>
      {upcoming && <span className="nero-rank">{item.release_date.slice(5).split('-').reverse().join('/')}</span>}
      {rank && <span className="nero-rank">{rank}</span>}
      {poster(item) ? <LazyImage src={poster(item)} alt={titleOf(item)}/> : <div className="poster-placeholder"><Clapperboard size={30}/><span>NERO CINE</span></div>}
      {item.overview && <span className="nero-synopsis">{item.overview.length>95?item.overview.slice(0,92)+'…':item.overview}</span>}
      <span className="poster-overlay"><Play size={28} fill="currentColor"/></span>
    </button>
    <button className={`favorite-toggle ${favorite?'saved':''}`} onClick={()=>onFavorite(item)} aria-label={favorite?'Remover dos favoritos':'Favoritar'} aria-pressed={favorite}>{favorite?<Check size={16}/>:<Heart size={16}/>}</button>
    <div className="card-info"><b>{titleOf(item)}</b><span>{item.media_type==='tv'||item.first_air_date?'Série':'Filme'} <i>•</i> {item.license ? (item.file ? 'Próprio' : 'Livre') : `★ ${(item.vote_average||0).toFixed(1)}`}</span></div>
  </article>;
}
