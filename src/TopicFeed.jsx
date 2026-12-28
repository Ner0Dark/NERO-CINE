import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ChevronDown,RotateCw} from 'lucide-react';
import {catalogFetch} from './catalog';
import {Row} from './fx';

const topics={
  movies:[
    ['Ação e aventura','with_genres=28|12'],
    ['Suspense e mistério','with_genres=53|9648'],
    ['Comédias para relaxar','with_genres=35'],
    ['Mundos de ficção científica','with_genres=878'],
    ['No clima de romance','with_genres=10749'],
    ['Cinema brasileiro','with_origin_country=BR'],
    ['Terror depois da meia-noite','with_genres=27']
  ],
  series:[
    ['Crimes e investigações','with_genres=80|9648'],
    ['Fantasia e ficção científica','with_genres=10765'],
    ['Comédias para maratonar','with_genres=35'],
    ['Produções brasileiras','with_origin_country=BR'],
    ['Ação e aventura','with_genres=10759'],
    ['Dramas bem avaliados','with_genres=18&vote_average.gte=8&vote_count.gte=250']
  ],
  novelas:[
    ['Novelas brasileiras recentes','with_origin_country=BR&first_air_date.gte=2020-01-01'],
    ['Clássicos dos anos 90','with_origin_country=BR&first_air_date.gte=1990-01-01&first_air_date.lte=1999-12-31'],
    ['Sucessos dos anos 2000','with_origin_country=BR&first_air_date.gte=2000-01-01&first_air_date.lte=2009-12-31'],
    ['Novelas mexicanas','with_origin_country=MX'],
    ['Histórias da Turquia','with_origin_country=TR'],
    ['Do Brasil nos anos 2010','with_origin_country=BR&first_air_date.gte=2010-01-01&first_air_date.lte=2019-12-31']
  ],
  animes:[['Ação e aventura','with_genres=16,10759'],['Fantasia','with_genres=16,10765'],['Comédias','with_genres=16,35']],
  doramas:[['Comédias coreanas','with_genres=18,35'],['Mistérios da Coreia','with_genres=18,9648'],['Doramas de fantasia','with_genres=18,10765']],
  home:[['Ação em alta','with_genres=28'],['Séries de mistério','with_genres=9648','tv'],['Novelas brasileiras','with_genres=10766&with_origin_country=BR','tv'],['Animação para toda a família','with_genres=16,10751']]
};
const headers={movies:'Filmes',series:'Séries',novelas:'Novelas',animes:'Animes',doramas:'Doramas',home:'Filmes'};
const languages={animes:'&with_original_language=ja',doramas:'&with_original_language=ko'};
const genres={novelas:'10766',animes:'16',doramas:'18'};

function NextBatch({status,request}){
  const marker=useRef(null);
  useEffect(()=>{
    if(status!=='ready'||!window.IntersectionObserver)return;
    const obs=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){obs.disconnect();request()}
    },{rootMargin:'520px 0px'});
    obs.observe(marker.current);
    return ()=>obs.disconnect();
  },[status,request]);
  if(status==='end')return null;
  return <div ref={marker} className="nc-feedback feed-next">
    <button type="button" aria-busy={status==='loading'} onClick={request}>
      {status==='error'?<><RotateCw size={16}/> Tentar novamente</>:status==='loading'?'Buscando títulos…':<>Mostrar mais <ChevronDown size={16}/></>}
    </button>
  </div>;
}

export function TopicFeed({section,items,card,api,token}){
  const list=topics[section];
  const [batch,advance]=useState(0);
  const [status,report]=useState('ready');
  const [parts,append]=useState([]);
  const request=React.useCallback(()=>report(old=>old==='ready'||old==='error'?'loading':old),[]);
  useEffect(()=>{
    if(status!=='loading')return;
    let active=true;
    const [name,filter,kind]=list[batch]||[];
    const type=kind||(['movies','home'].includes(section)?'movie':'tv');
    const page=name?1:batch-list.length+2;
    const path=name?'/discover/'+type:section==='home'||section==='movies'||section==='series'?'/'+type+'/popular':'/discover/tv';
    const conditions=[filter,languages[section]?.slice(1),section==='novelas'||(!name&&genres[section])?'with_genres='+genres[section]:null,!name&&section==='novelas'?'with_origin_country=BR':null].filter(Boolean);
    const url=api+path+'?language=pt-BR&api_key='+token+'&page='+page+'&'+conditions.join('&');
    catalogFetch(url).then(r=>r.json()).then(data=>{
      if(!active)return;
      const titles=data.results.filter(x=>x.poster_path&&!x.adult).map(x=>({...x,media_type:type}));
      append(old=>[...old,{name,titles}]);
      advance(batch+1);
      report(!name&&page>=Math.min(data.total_pages||1,500)?'end':'ready');
    }).catch(()=>{if(active)report('error')});
    return ()=>{active=false};
  },[batch,status,api,token,list,section]);
  const {rows,grid}=useMemo(()=>{
    const seen=new Set();
    const rows=[],grid=[];
    function fresh(x){
      const id=x.media_type+'-'+x.id;
      if((!x.poster_path&&!x.file)||seen.has(id))return false;
      seen.add(id);
      return true;
    }
    const initial=items.filter(fresh);
    if(section!=='home'&&initial.length)rows.push({name:headers[section]+' em alta',titles:initial});
    for(const part of parts){
      const titles=part.titles.filter(fresh);
      if(!part.name)grid.push(...titles);
      else if(titles.length)rows.push({name:part.name,titles});
    }
    return {rows,grid};
  },[parts,items,section]);
  return <div className="topic-feed">
    {rows.map(({name,titles},i)=>{
      const wide=i===0&&section!=='home';
      return <Row key={name} className={'topic-row tone-'+i%4+(wide?' wide-picks':'')} title={name}>
        {titles.map((item,index)=>card(item,index,titles,wide))}
      </Row>
    })}
    {grid.length>0&&<section className="topic-more"><h2>Mais {headers[section].toLowerCase()} para explorar</h2><div className="movie-grid">{grid.map(card)}</div></section>}
    <NextBatch status={status} request={request}/>
  </div>;
}
