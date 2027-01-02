import {Plus,ChevronLeft,ChevronRight} from 'lucide-react';
import './platforms.css';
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
const descriptions=[
  'Séries originais, filmes e documentários','Cinema, séries e produções originais',
  'Animação, aventura e histórias em família','Doramas, romances e séries asiáticas',
  'Animes, filmes e aventuras japonesas','Dramas, minisséries e sucessos do cinema',
  'Suspense, franquias e séries policiais','Cinema, investigação e reality shows',
  'Cinema independente e filmes de autor','Novelas, séries e produções brasileiras',
  'Ficção científica, dramas e comédias'
];
export function Discover({api,token,go}){
  return <section className="nc-discover">
    <nav className="collection-tiles platform-shortcuts" aria-label="Explorar por coleção">
      {sections.map(([title],i)=><CollectionTile key={title} index={i} title={title}
        onPick={()=>go(i<3?['animes','doramas','novelas'][i]:'platform-'+i)} api={api} token={token}/>)}
      <button className="platform-plus" type="button" aria-label="Ver todas as plataformas" onClick={()=>go('platforms')}><Plus size={25}/><span>Mais</span></button>
    </nav>
  </section>
}

function Mark({i}){
  return <span className={'brand-square tile-'+i}><img className="network-mark" alt="" src={images+'w185/'+marks[i-3]+'.png'} onError={e=>e.currentTarget.hidden=true}/></span>
}

export function PlatformPage({section,go,card,Row,api,token}){
  const directory=section==='platforms';
  const index=Number(section.split('-')[1]);
  const [title,filter]=sections[index]||[];
  const back=section.endsWith('-all')?'platforms':'home';
  const [rows,setRows]=useState([]);
  const [status,setStatus]=useState('loading');
  const [retry,again]=useState(0);
  useEffect(()=>{
    if(!filter)return;
    let active=true;
    const today=new Date().toISOString().slice(0,10);
    const types=index===6?['tv']:['movie','tv'];
    const groups=[
      ['Em alta','popularity.desc'],
      ['Novos lançamentos','date'],
      ['Mais bem avaliados','vote_average.desc','vote_count.gte=50'],
      ['Ação e aventura','popularity.desc','action'],
      ['Comédias','popularity.desc','with_genres=35'],
      ['Suspense e mistério','popularity.desc','with_genres=9648'],
      ['Dramas','popularity.desc','with_genres=18']
    ];
    setStatus('loading');setRows([]);
    (async()=>{
      const seen=new Set();let failed=false;
      for(const [label,order,topic] of groups){
        if(!active)return;
        const pages=await Promise.all(types.map(async kind=>{
          const date=kind==='tv'?'first_air_date':'primary_release_date';
          const sort=order==='date'?date+'.desc':order;
          const genre=topic==='action'?'with_genres='+(kind==='tv'?'10759':'28'):topic;
          const url=discoveryUrl(api,token,kind,filter).replace('popularity.desc',sort)+'&'+date+'.lte='+today+(genre?'&'+genre:'');
          try{
            const data=await (await catalogFetch(url)).json();
            return data.results.filter(x=>x.poster_path&&!x.adult).map(x=>({...x,media_type:kind}));
          }catch{failed=true;return []}
        }));
        if(!active)return;
        const value=x=>order==='date'?Date.parse(x.release_date||x.first_air_date)||0:x[order.split('.')[0]]||0;
        const items=[].concat(...pages).sort((a,b)=>value(b)-value(a)).filter(x=>!seen.has(x.media_type+x.id)).slice(0,14);
        items.forEach(x=>seen.add(x.media_type+x.id));
        if(items.length)setRows(old=>[...old,{label,items}]);
      }
      if(active)setStatus(failed?'error':'done');
    })();
    return ()=>{active=false};
  },[filter,index,api,token,retry]);
  return <section className="platform-page">
    <div className="platform-actions"><button onClick={()=>go(back)}><ChevronLeft size={18}/>Voltar</button>
      {!directory&&<button onClick={()=>go('platforms')}>Todas as plataformas</button>}</div>
    {directory?<><h2>Explore as plataformas</h2><div className="platform-directory">
      {descriptions.map((description,n)=><button key={n} onClick={()=>go('platform-'+(n+3)+'-all')}>
        <Mark i={n+3}/><span><b>{sections[n+3][0]}</b><small>{description}</small></span><ChevronRight size={20}/>
      </button>)}
    </div></>:<>
      <header className={'platform-title tile-'+index}><Mark i={index}/><div><h2>{title}</h2><p>{descriptions[index-3]}</p></div></header>
      {rows.map(row=><Row key={row.label} title={row.label}>{row.items.map(card)}</Row>)}
      {status==='loading'&&!rows.length&&<p role="status">Buscando títulos…</p>}
      {(status==='error'||status==='done'&&!rows.length)&&<button className="secondary-btn" onClick={()=>again(n=>n+1)}>Consultar catálogo novamente</button>}
    </>}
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
