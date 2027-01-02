import React,{useEffect,useState} from 'react';
import {catalogFetch} from './catalog';

const sections=[
  ['Animes','with_genres=16&with_original_language=ja'],
  ['Doramas','with_genres=18&with_original_language=ko'],
  ['Novelas brasileiras','with_genres=10766&with_origin_country=BR'],
  ['Netflix','with_watch_providers=8'],
  ['Prime Video','with_watch_providers=119'],
  ['Disney+','with_watch_providers=337'],
  ['Viki','with_networks=1390'],
  ['Crunchyroll','with_watch_providers=283'],
  ['HBO','with_watch_providers=1899'],
  ['Paramount+','with_watch_providers=531'],
  ['Universal+','with_watch_providers=1889'],
  ['MUBI','with_watch_providers=11'],
  ['Globoplay','with_watch_providers=307'],
  ['Apple TV+','with_watch_providers=350']
];
// Logos horizontais do TMDB para as redes 213, 1024, 2739 e 2552.
const marks=['wwemzKWzjKYJFfCeiB57q3r4Bcm','w7HfLNm9CWwRmAMU58udl2L7We7','1edZOYAfoyZyZ3rklNSiUpXX30Q','fI8M458jw2AjOBplniisgdhhVzN','9TI3yfZq3DrTtLFKD7nNULgOLCf','tuomPhY2UtuPTqqFnKMVHvSb724','vwr41qF1boRccLUnglH9c5tO12R','u295y5GvjjGwWx77rVIHXY1Fg9H','qghA6M8Gz8laDKFWiHiISXNM5GH','4CX06LjvgfYkdc78J2uCTK9MT9g','bngHRFi794mnMq34gfVcm9nDxN1'];
const images='https://image.tmdb.org/t/p/';
function discoveryUrl(api,token,kind,filter){
  return api+'/discover/'+kind+'?language=pt-BR&watch_region=BR&sort_by=popularity.desc&'+filter+'&api_key='+token;
}

function CollectionTile({index,title,active,onPick,api,token}){
  const [art,setArt]=useState('');
  const [loaded,ready]=useState(false);
  const brand=index>=3;
  useEffect(()=>{
    if(brand)return;
    let alive=true;
    catalogFetch(discoveryUrl(api,token,'tv',sections[index][1]))
      .then(r=>r.json()).then(data=>{
        const cover=data.results?.find(item=>item.backdrop_path);
        if(alive && cover)setArt(images+'w300'+cover.backdrop_path);
      }).catch(()=>{});
    return ()=>{alive=false};
  },[api,token,index,brand]);
  return <button className={'collection-tile tile-'+index} aria-label={title} aria-pressed={active} onClick={onPick}>
    {brand?<img className="network-mark" alt="" hidden={!loaded} src={images+'w185/'+marks[index-3]+'.png'} onLoad={()=>ready(true)} onError={()=>ready(false)}/>:
      art && <img className="collection-image" alt="" src={art} onError={()=>setArt('')}/>}
    {(!brand||!loaded) && <span>{index===2?'Novelas':title}</span>}
  </button>;
}
export function Discover({api,token,Row,card}){
  const [tab,choose]=useState(0);
  const [data,show]=useState(null);
  const [name,filter]=sections[tab];
  useEffect(()=>{
    let alive=true;
    const kinds=tab<3||filter.startsWith('with_networks=')?['tv']:['tv','movie'];
    Promise.all(kinds.map(async kind=>{
      try{
        const res=await catalogFetch(discoveryUrl(api,token,kind,filter));
        return (await res.json()).results.map(x=>({...x,media_type:kind}));
      }catch{return []}
    })).then(rows=>{
      if(alive)show({tab,items:[...rows[0],...(rows[1]||[])].sort((a,b)=>b.popularity-a.popularity).slice(0,14)});
    });
    return ()=>{alive=false};
  },[tab,token,api,filter]);
  return <section className="nc-discover">
    <nav className="collection-tiles" aria-label="Explorar por coleção">{sections.map(([title],i)=>
      <CollectionTile key={title} index={i} title={title} active={i===tab} onPick={()=>choose(i)} api={api} token={token}/>)}</nav>
    {data?.tab!==tab?<p role="status">Buscando títulos…</p>:data.items.length?
      <Row title={name+' em alta'}>{data.items.map(card)}</Row>:<p role="status">Nenhum título disponível nesta coleção agora.</p>}
  </section>
}

export function Following({api,token,Row,card,history}){
  const [items,show]=useState([]);
  const watched=history.filter(e=>e.item?.media_type==='tv' && /^\d+$/.test(e.item.id)).slice(0,6);
  const ids=watched.map(e=>e.item.id).join(',');
  useEffect(()=>{
    let alive=true;
    const keys=Array.from(new Set(ids.split(',').filter(Boolean)));
    Promise.all(keys.map(async id=>{
      try{
        const res=await catalogFetch(api+'/tv/'+id+'?language=pt-BR&api_key='+token);
        return {...await res.json(),media_type:'tv'};
      }catch{return null}
    })).then(rows=>{if(alive)show(rows.filter(Boolean))});
    return ()=>{alive=false};
  },[api,token,ids]);
  const fresh=items.filter(item=>{
    const last=item.last_episode_to_air;
    const row=watched.find(e=>e.item.id===item.id);
    return row && last && (last.season_number>row.season ||
      (last.season_number===row.season && last.episode_number>row.episode));
  });
  const returning=items.filter(item=>item.status==='Returning Series' && !fresh.includes(item));
  return <>
    {fresh.length>0 && <Row title="Novos episódios das suas séries">{fresh.map(card)}</Row>}
    {returning.length>0 && <Row title="Suas séries em exibição">{returning.map(card)}</Row>}
  </>;
}
