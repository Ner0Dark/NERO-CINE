export const addons = [
  {id:'fenixflix',name:'FenixFlix',base:'https://fenixflix.fenixhub.online',tmdb:true},
  {id:'king-cine',name:'King Cine',base:'https://109-111-47-75.sslip.io'},
  {id:'pleiades',name:'PleiadesStream',base:'https://pleiadesstream.duckdns.org/addon/pleiades',tmdb:true},
  {id:'bestcine',name:'BestCine',base:'https://bestcine.dpdns.org',configure:true}
];

export function streamEndpoint(provider, item, season, episode, configuration='') {
  let base=provider.base;
  if(provider.configure){
    const address=new URL(configuration.replace(/^stremio:/,'https:'));
    if(address.origin!==base || address.username || address.password || address.search || address.hash ||
      !/^\/.+\/manifest\.json$/.test(address.pathname)) throw new Error('Use o manifesto pessoal do BestCine.');
    base=address.href.slice(0,-14);
  }
  const series=item.media_type==='tv'||!!item.first_air_date;
  const imdb=/^tt\d{5,12}$/.test(item.imdb_id) ? item.imdb_id : '';
  const id=imdb || (provider.tmdb && /^[1-9]\d{0,9}$/.test(item.id) ? 'tmdb:'+item.id : '');
  if(!id)throw new Error('Identificador IMDb indisponível para este título.');
  if(series && (!Number.isInteger(season)||season<0||!Number.isInteger(episode)||episode<1))
    throw new Error('Escolha uma temporada e um episódio.');
  return base+'/stream/'+(series?'series/':'movie/')+id+(series?':'+season+':'+episode:'')+'.json';
}

export function videoOptions(streams) {
  const result=[], seen=new Set();
  for (const s of Array.isArray(streams)?streams:[]) {
    if(!s || !s.url || s.behaviorHints?.proxyHeaders || s.infoHash || seen.has(s.url))continue;
    let u;
    try {u=new URL(s.url)} catch {continue}
    if (u.protocol!=='https:' || u.username || u.password || u.port ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) || /\.(local|internal|localhost)$/i.test(u.hostname))continue;
    const label=[s.name,s.title,s.description].join(' ');
    if(!/🇧🇷|pt[-_ ]?br|\bpob\b|brasil|dublad[oa]|legendad[oa]/i.test(label)) continue;
    const quality=label.match(/\b(4k|2160p|1080p|720p|480p|360p)\b/i)?.[1] || '';
    const dub=/dublad[oa]|dual [áa]udio/i.test(label);
    const lang=dub?'Dublado':/legendad[oa]/i.test(label)?'Legendado':'PT-BR';
    const score=(dub?20:0)+(/1080p/i.test(quality)?6:/720p/i.test(quality)?4:0)+(/\.(mp4|m3u8)$/i.test(u.pathname)?10:0);
    seen.add(s.url);
    result.push({url:u.href,label:[lang,quality].filter(Boolean).join(' · '),score});
  }
  return result.sort((a,b)=>b.score-a.score);
}

// Apenas respostas públicas bem-sucedidas. Links temporários ficam só na memória.
const recent=new Map();
export async function getVideos(url,signal,refresh=false) {
  const cacheable=!url.startsWith('https://bestcine.dpdns.org/');
  const hit=recent.get(url);
  if(!refresh && hit && hit.expires>Date.now())return hit.videos;
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal});
  if(!response.ok)throw new Error(response.status===429?'Limite de consultas atingido. Aguarde um pouco.':'Fonte indisponível agora (HTTP '+response.status+').');
  const data=await response.json();
  const videos=videoOptions(data.streams);
  if(cacheable && videos.length && !signal?.aborted){
    if(recent.size>=6)recent.delete(recent.keys().next().value);
    recent.set(url,{videos,expires:Date.now()+180000});
  }
  return videos;
}
