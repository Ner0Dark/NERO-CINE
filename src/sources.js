import {fenix} from './addons.js';

export const embedMovies={id:'embedmovies',name:'EmbedMovies',movie:'https://myembed.biz/filme/{id}',series:'https://myembed.biz/serie/{id}/{season}/{episode}'};
export const bingeApi={id:'bingeapi',name:'BingeAPI',movie:'https://bingeapi.st/embed/movie/{id}',series:'https://bingeapi.st/embed/tv/{id}/{season}/{episode}'};

export function sourcesForDevice(ua,palm=false){
  return palm || /web[o0]s|netcast/i.test(ua) ? [fenix] : [fenix,bingeApi,embedMovies];
}

export function parseReference(text) {
  const value = text.trim();
  const imdb = value.match(/^(?:https?:\/\/(?:www\.|m\.)?imdb\.com\/title\/|imdb\s*:\s*)?(tt\d{5,12})(?:[/?#].*)?$/i);
  if (imdb) return {imdb:imdb[1].toLowerCase()};
  const tmdb = value.match(/^(?:https?:\/\/(?:www\.)?themoviedb\.org\/|tmdb\s*:\s*)(?:(movie|tv|filme|serie|série)[/: ]+)?([1-9]\d{0,9})(?:[-/?#].*)?$/i);
  if (tmdb) return {id:tmdb[2],type:tmdb[1] ? /^(movie|filme)$/i.test(tmdb[1])?'movie':'tv' : null};
  return null;
}

export async function resolveReference(ref, get) {
  if (ref.imdb) {
    const data = await get('/find/'+ref.imdb+'?external_source=imdb_id');
    return [...(data.movie_results||[]).map(item=>({...item,media_type:'movie',imdb_id:ref.imdb})),
      ...(data.tv_results||[]).map(item=>({...item,media_type:'tv',imdb_id:ref.imdb}))];
  }
  const types = ref.type ? [ref.type] : ['movie','tv'];
  const matches = await Promise.all(types.map(async type=>{
    try {
      const item = await get('/'+type+'/'+ref.id);
      return {...item,media_type:type};
    } catch(error) { if (error.status!==404) throw error; return null; }
  }));
  return matches.filter(Boolean);
}

export function sourceUrl(player,item,season,episode) {
  const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
  const template = type==='tv' ? player.series : player.movie;
  if (!/^https:\/\//i.test(template)) return '';
  const id = item.id;
  const url = template.split('{id}').join(encodeURIComponent(id))
    .split('{season}').join(encodeURIComponent(season))
    .split('{episode}').join(encodeURIComponent(episode)).split('{type}').join(type);
  if (player.id==='bingeapi') return url+'?color=9b6cff&sub_lang=pob&sub_os=1&autoplay=1&skip=1';
  return url;
}

export const officialChannels = [{
  id:'tv-camara-br',name:'TV Câmara',group:'Brasil · Português',provider:'Câmara dos Deputados',
  embed:'https://www2.camara.leg.br/camaranoticias/tv/embedAoVivo.html',sourceType:'iframe',tvgId:'TVCamara.br'
}];
