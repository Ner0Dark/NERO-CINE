export const liveProvider='Stremio';
// Usado apenas para as correspondências de canal verificadas na revisão.
const recovery={name:'IPTV',host:'https://ip-tv.hatip.dev',type:'tv',id:/^iptv:[A-Za-z0-9_-]{1,90}\.br$/};
const services=[
  {name:'IPTV Nexus',host:'https://dearbulut.github.io/iptv/stremio',type:'tv',id:/^nexus-[\w.-]+$/,page:n=>'/catalog/tv/nexus-country/genre=Brazil'+(n?'&skip='+n:'')+'.json'},
  {name:'GuiRepo',host:'https://guirepo-tv-addon.guirepo.workers.dev',type:'channel',id:/^grtv:ch:[\w.-]+$/,page:n=>'/catalog/channel/grtv-canais'+(n?'/skip='+n:'')+'.json'},
  {name:'Canal Ricos',host:'https://zoreu.github.io/ricosstremio',type:'tv',id:/^ricos_canal$/,page:()=>'/catalog/tv/ricos_catalogo.json'}
];
const groups={News:'Notícias',General:'Variedades',Entertainment:'Variedades',Movies:'Filmes e Séries',Sports:'Esportes',Religious:'Religiosos',Music:'Músicas',Kids:'Infantil',Culture:'Cultura',Legislative:'Legislativo',Education:'Educação',Documentary:'Documentários',Animation:'Animação',Business:'Negócios',Lifestyle:'Estilo de vida'};

export const liveNames=services.map(s=>s.name);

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

const extensions=new Map();
const slugPattern=/^[a-z0-9][a-z0-9.-]{1,60}$/;
export async function publicTV(slug,signal){
  if(!slugPattern.test(slug))throw Error('Use o identificador público do complemento.');
  if(extensions.has(slug))return extensions.get(slug);
  const entry=await query({host:'https://stremio-addons.net'},'/api/v0/addons/'+slug,signal);
  const url=safeUrl(entry.manifestUrl);
  if(!url || url.search || url.hash || !url.pathname.endsWith('/manifest.json'))
    throw Error('Manifesto público incompatível.');
  const host=url.href.slice(0,-14);
  const manifest=await query({host},'/manifest.json',signal);
  const catalog=manifest.catalogs?.find(c=>['tv','channel'].includes(c.type) &&
    /^[a-zA-Z0-9_-]{1,90}$/.test(c.id) && !c.extra?.some(e=>e.isRequired));
  if(!catalog || manifest.behaviorHints?.configurationRequired ||
    !manifest.resources?.some(r=>r==='stream'||r.name==='stream'))throw Error('A fonte precisa de um catálogo de TV sem cadastro.');
  const prefix='ext:'+slug+':';
  const service={name:slug,host,type:catalog.type,prefix,
    id:{test:id=>id.startsWith(prefix)&&/^[a-zA-Z0-9_][a-zA-Z0-9._:-]{0,159}$/.test(id.slice(prefix.length))},
    page:n=>'/catalog/'+catalog.type+'/'+catalog.id+(n?'/skip='+n:'')+'.json'};
  extensions.set(slug,service);
  return service;
}
function identify(id){
  if(recovery.id.test(id))return recovery;
  return id.startsWith('ext:')?extensions.get(id.split(':')[1]):services.find(s=>s.id.test(id));
}
export function channelRows(metas) {
  const rows=new Map();
  for(const m of metas){
    if(!m || typeof m.id!=='string' || typeof m.name!=='string'||!m.name.trim())continue;
    const service=identify(m.id);
    if(!service||!service.id.test(m.id))continue;
    const name=m.name.trim();
    const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    if(!key)continue;
    const alias=key==='aparecida'?'tvaparecida':key==='cultura'?'tvcultura':key;
    const genre=typeof m.genres?.[0]==='string'?m.genres[0]:'Outros';
    const existing=rows.get(alias);
    if(existing){
      if(m.id.startsWith('nexus-'))existing.tvgId=m.id.slice(6);
      if(!existing.liveIds.includes(m.id))existing.liveIds.push(m.id);
      if(genre==='TV Aberta')existing.group=genre;
      continue;
    }
    rows.set(alias,{id:'stremio:'+alias,name,liveIds:[m.id],tvgId:m.id.startsWith('nexus-')?m.id.slice(6):'',provider:liveProvider,
      group:typeof groups[genre]==='string'?groups[genre]:genre,logo:safeUrl(m.logo||m.poster)?.href||'',sourceType:'stremio',type:'application/vnd.apple.mpegurl'});
  }
  return Array.from(rows.values()).sort((a,b)=>(b.group==='TV Aberta')-(a.group==='TV Aberta')||a.name.localeCompare(b.name,'pt-BR'));
}

export async function loadLiveChannels(signal,order=liveNames) {
  const lists=await Promise.all(order.slice(0,10).map(async name=>{
    let service=services.find(s=>s.name===name);
    if(!service){
      try{service=await publicTV(name,signal)}catch{return []}
    }
    const rows=new Map();
    for(let skip=0;skip<1500 && !signal.aborted;skip+=100){
      const before=rows.size;
      try{
        const {metas}=await query(service,service.page(skip),signal);
        if(!Array.isArray(metas))break;
        metas.slice(0,1500).forEach(m=>{
          if(typeof m?.id!=='string')return;
          const id=(service.prefix||'')+m.id;
          if(service.id.test(id))rows.set(id,{...m,id});
        });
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

// O complemento renova os endereços a cada sessão. Valide a emissora, inclusive a região.
async function stationStreams(id,signal){
  const match=/^pluto:([a-z0-9-]{1,120}):([a-f0-9]{24})$/.exec(id);
  if(!match)return [];
  const data=await query({host:'https://dev.nebulawp.org/stremio/pluto-tv-addon'},
    '/stream/tv/'+match[1]+'.json',signal);
  const links=liveUrls(data.streams);
  return links.filter(link=>{
    const u=new URL(link);
    return u.hostname==='ipv4.pluto.tv' && u.pathname.endsWith('/channel/'+match[2]+'/master.m3u8');
  }).map(url=>({name:'Pluto TV',url,renewable:true}));
}

export async function resolveLive(ids,signal){
  const lists=await Promise.all(ids.map(async id=>{
    if(id.startsWith('pluto:'))return stationStreams(id,signal).catch(()=>[]);
    const service=identify(id);
    if(!service||!service.id.test(id))return [];
    try{
      const result=await query(service,'/stream/'+service.type+'/'+encodeURIComponent(id.slice(service.prefix?.length||0))+'.json',signal);
      const streams=service===recovery ? result.streams?.filter(s=>!s?.behaviorHints?.proxyHeaders && !s?.behaviorHints?.notWebReady) : result.streams;
      return liveUrls(streams).map(url=>({url,name:service.name}));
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
