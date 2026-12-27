export const liveProvider='Stremio';
const services=[
  {name:'IPTV Nexus',host:'https://dearbulut.github.io/iptv/stremio',type:'tv',id:/^nexus-[\w.-]+$/,page:n=>'/catalog/tv/nexus-country/genre=Brazil'+(n?'&skip='+n:'')+'.json'},
  {name:'GuiRepo',host:'https://guirepo-tv-addon.guirepo.workers.dev',type:'channel',id:/^grtv:ch:[\w.-]+$/,page:n=>'/catalog/channel/grtv-canais'+(n?'/skip='+n:'')+'.json'},
  {name:'Canal Ricos',host:'https://zoreu.github.io/ricosstremio',type:'tv',id:/^ricos_canal$/,page:()=>'/catalog/tv/ricos_catalogo.json'}
];
const groups={News:'Notícias',General:'Variedades',Entertainment:'Variedades',Movies:'Filmes e Séries',Sports:'Esportes',Religious:'Religiosos',Music:'Músicas',Kids:'Infantil',Culture:'Cultura',Legislative:'Legislativo',Education:'Educação',Documentary:'Documentários',Animation:'Animação',Business:'Negócios',Lifestyle:'Estilo de vida'};

async function query(service,path,signal) {
  const r=await fetch(service.host+path,{credentials:'omit',referrerPolicy:'no-referrer',signal});
  if(!r.ok)throw Error('Falha ao consultar a grade de TV.');
  return r.json();
}

function safeUrl(value){
  try{
    const u=new URL(value);
    if(u.protocol==='https:' && !u.username && !u.password && !u.port &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost)$/i.test(u.hostname))return u;
  }catch{}
  return null;
}

export function channelRows(metas) {
  const rows=new Map();
  for(const m of metas){
    if(!m || typeof m.id!=='string' || typeof m.name!=='string'||!m.name.trim())continue;
    const service=services.find(s=>s.id.test(m.id));
    if(!service)continue;
    const name=m.name.trim();
    const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    if(!key)continue;
    const alias=key==='aparecida'?'tvaparecida':key==='cultura'?'tvcultura':key;
    const genre=typeof m.genres?.[0]==='string'?m.genres[0]:'Outros';
    const existing=rows.get(alias);
    if(existing){
      if(!existing.liveIds.includes(m.id))existing.liveIds.push(m.id);
      if(genre==='TV Aberta')existing.group=genre;
      continue;
    }
    rows.set(alias,{id:'stremio:'+alias,name,liveIds:[m.id],provider:liveProvider,
      group:typeof groups[genre]==='string'?groups[genre]:genre,logo:safeUrl(m.logo||m.poster)?.href||'',sourceType:'stremio',type:'application/vnd.apple.mpegurl'});
  }
  return Array.from(rows.values()).sort((a,b)=>(b.group==='TV Aberta')-(a.group==='TV Aberta')||a.name.localeCompare(b.name,'pt-BR'));
}

export async function loadLiveChannels(signal) {
  const lists=await Promise.all(services.map(async service=>{
    const rows=new Map();
    for(let skip=0;skip<1500 && !signal.aborted;skip+=100){
      const before=rows.size;
      try{
        const {metas}=await query(service,service.page(skip),signal);
        if(!Array.isArray(metas))break;
        metas.forEach(m=>{if(typeof m?.id==='string' && service.id.test(m.id))rows.set(m.id,m)});
        if(rows.size===before||metas.length<100)break;
      }catch{break}
    }
    return Array.from(rows.values());
  }));
  return channelRows([].concat(...lists));
}

export function liveUrls(streams){
  const urls=new Set();
  for(const stream of Array.isArray(streams)?streams:[]){
    const u=safeUrl(stream?.url);
    if(u && /\.m3u8$/i.test(u.pathname))urls.add(u.href);
  }
  return Array.from(urls);
}

export async function resolveLive(ids,signal){
  const lists=await Promise.all(ids.map(async id=>{
    const service=services.find(s=>s.id.test(id));
    if(!service)return [];
    try{
      const result=await query(service,'/stream/'+service.type+'/'+encodeURIComponent(id)+'.json',signal);
      return liveUrls(result.streams).map(url=>({url,name:service.name}));
    }catch{return []}
  }));
  // Intercala as fontes para tentar outro fornecedor já na segunda tentativa.
  const out=new Map();
  for(let i=0;lists.some(list=>i<list.length);i++){
    for(const list of lists){
      const option=list[i];
      if(option && !out.has(option.url))out.set(option.url,option);
    }
  }
  return Array.from(out.values());
}
