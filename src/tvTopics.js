const topics=[
 ['TV aberta','TV Aberta','General BR'],
 ['Esportes','Sports','Outdoor Sports'],
 ['Filmes e séries','Movies','Series','Filmes e Séries','Classic','Comedy','Clássicos','Comédia'],
 ['Infantil e animação','Kids','Family','Animation','Infantil','Animação'],
 ['Notícias','News','Business','Negócios'],
 ['Documentários e cultura','Documentary','Culture','Cultura','Documentários','Education','Educação','Science'],
 ['Música','Music','Músicas'],
 ['Estilo de vida','Cooking','Lifestyle','Outdoor','Auto','Travel','Viagem','Ao ar livre','Shop','Compras'],
 ['Fé e espiritualidade','Religious','Religiosos'],
 ['Públicos e legislativos','Public','Legislative','Legislativo','Públicos','Brasil · Português'],
 ['Variedades','General','Entertainment','Undefined','Outros']
];
export const topicNames=topics.map(t=>t[0]);
const simplify=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const names=new Map();
topics.forEach(([name,...aliases])=>[name,...aliases].forEach(alias=>names.set(simplify(alias),name)));
export const cleanTitle=name=>name.replace(/(?:\s*(?:\(\d+[pi]\)|\[(?:Not 24\/7|Geo-blocked|Offline|Not always online)\]))+$/ig,'').trim();
export function topicFor(c){
  const name=simplify(c.name);
  const first=String(c.group||'').split(';')[0];
  const base=names.get(simplify(first));
  if(base && base!=='Variedades')return base;
  if(/^(tv )?(globo|rede globo|band|sbt|record|rede tv|redetv|rede familia|rede cnt|tv brasil|tv cultura)\b/.test(name))return 'TV aberta';
  if(/^(tv )?(senado|camara|justica|assembleia|alego|almg|alerj|alergs|alba|alesp)\b/.test(name))return 'Públicos e legislativos';
  if(/\b(novelas|series|filmes|cinema|cine|chapolin|mr\. bean|todo mundo odeia o chris)\b/.test(name))return 'Filmes e séries';
  if(/\b(cartoon|kids|anime|naruto|desenhos|irmao do jorel|nickelodeon)\b/.test(name))return 'Infantil e animação';
  if(/\b(gospel|cancao nova|boas novas|evangelizar)\b/.test(name))return 'Fé e espiritualidade';
  if(/\b(news|noticias|jornalismo)\b/.test(name))return 'Notícias';
  return 'Variedades';
}

export function channelKey(c){
  const name=simplify(cleanTitle(c.name)).replace(/[^a-z0-9+]/g,'');
  return ({tvgazeta:'gazeta',tvcancaonova:'cancaonova',tvfutura:'canalfutura',aparecida:'tvaparecida'})[name]||name;
}
export function combineChannels(live,brasil,hidden=[],saved=[],backups={},recovery={}){

  const byName=new Map(),byId=new Map();
  const items=live.map(c=>({...c,extra:[]}));
  for(const row of items){
    byName.set(channelKey(row),row);
    if(row.tvgId)byId.set(row.tvgId.toLowerCase(),row);
  }
  const separate=[];
  for(const c of brasil){
    const id=(c.tvgId||'').split('@')[0].toLowerCase();
    const match=byId.get(id)||byName.get(channelKey(c));
    if(!match||!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?\/[^?#]*\.m3u8(?:[?#]|$)/i.test(c.url)){
      separate.push(c);
      continue;
    }
    if(hidden.includes(match.id))continue;
    match.extra.push({name:'IPTV-org Brasil',url:c.url,alias:c.id});
    if(saved.includes(c.id))separate.push(c);
  }
  return [...items.filter(c=>!hidden.includes(c.id)),...separate].map(c=>{
    const source=recovery[c.id];
    if(source && !hidden.includes(c.id)){
      const liveIds=[...(c.liveIds||[])];
      const extra=c.extra?.slice() || (c.url?[{url:c.url,name:'IPTV-org Brasil'}]:[]);
      if(source.slug){
        if(!c.url?.endsWith('/plu-'+source.station+'.m3u8'))return c;
        liveIds.unshift('pluto:'+source.slug+':'+source.station);
      }else if(source.url || source.embed){
        extra.unshift({url:source.url||source.embed,embed:source.embed,name:'TV',primary:true});
      }else return c;
      return {...c,sourceType:'stremio',liveIds,extra};
    }
    const ref=backups[c.id];
    if(!ref || ref!=='iptv:'+(c.tvgId||'').split('@')[0] || hidden.includes(c.id))return c;
    const extra=c.extra || (c.url?[{url:c.url,name:'IPTV-org Brasil'}]:[]);
    return {...c,sourceType:'stremio',liveIds:[ref,...(c.liveIds||[])],extra};
  });
}
// Não grava a URL nem tokens temporários do sinal no aparelho.
export function signalKey(url){
  const u=new URL(url);
  let code=0;
  for(const letter of u.hostname+u.pathname)code=(code*31+letter.charCodeAt(0))|0;
  return code.toString(36);
}
export function prioritize(links,extra,hint,remembered){
  const list=links.slice();
  if(hint && hint[0]!=='IPTV-org Brasil' && list[hint[1]-1]?.name===hint[0]){
    list.unshift(...list.splice(hint[1]-1,1));
  }
  for(const entry of extra||[]){
    if(entry.primary || hint?.[0]==='IPTV-org Brasil')list.unshift(entry);
    else list.push(entry);
  }
  const seen=new Set();
  const unique=list.filter(v=>!seen.has(v.url)&&seen.add(v.url));
  if(remembered){
    const exact=remembered.key?unique.findIndex(v=>v.name===remembered.name && signalKey(v.url)===remembered.key):-1;
    const index=exact>=0?exact:unique.findIndex(v=>v.name===remembered.name && (!remembered.host || new URL(v.url).hostname===remembered.host));
    if(index>0)unique.unshift(...unique.splice(index,1));
  }
  return unique;
}
export function makeTopics(rows,score){
  const groups=new Map(topicNames.map(t=>[t,[]]));
  for(const c of rows)groups.get(topicFor(c)).push(c);
  return Array.from(groups).filter(([,items])=>items.length).map(([title,items])=>({
    title,items:items.sort((a,b)=>score(b)-score(a))
  }));
}
