import React,{useState,useEffect,useMemo} from 'react';
import {Flame,Clapperboard,Clock,Mic,Globe,Layers,CalendarDays,ChevronDown,RotateCw,Sparkles,CheckCircle,Play} from 'lucide-react';
import {collectionPage,groups,franchises,week} from './collections';
import './collections.css';

const tabIcons={'Em alta':Flame,'Chegou ao Nero':Sparkles,'Até 90 min':Clock,'Cinema brasileiro':Clapperboard,'Universos e franquias':Layers,'Calendário':CalendarDays,'Séries finalizadas':CheckCircle,'Em exibição':Play};
function Tabs({label,options,value,onPick}){
  return <nav className="nc-tabs" aria-label={label}>{options.map((x,i)=>{
    const Icon=tabIcons[x.label]||(/dublad/i.test(x.label)?Mic:Globe);
    return <button key={x.label} aria-pressed={value===i} onClick={e=>{onPick(i);e.currentTarget.scrollIntoView({inline:'nearest',block:'nearest'})}}>{label==='Coleções'&&<Icon size={16}/>}{x.label}</button>
  })}</nav>;
}

function Shelf({source,api,token,card}){
  const [items,show]=useState([]);
  const [page,next]=useState(1);
  const [state,set]=useState('loading');
  const [retry,again]=useState(0);
  const [missing,skip]=useState(0);
  useEffect(()=>{
    let alive=true;
    set('loading');
    collectionPage(api,token,source,page,()=>alive).then(result=>{
      if(!alive)return;
      show(old=>Array.from(new Map([...old,...result.items].map(x=>[x.media_type+x.id,x])).values()));
      skip(n=>n+(result.missing||0));
      set(result.more?'more':'end');
    }).catch(()=>{if(alive)set('error')});
    return ()=>{alive=false};
  },[api,token,source,page,retry]);
  return <>
    <div className="movie-grid">{items.map(card)}</div>
    <div className="nc-feedback" role="status">
      {state==='loading' && <span>Buscando títulos…</span>}
      {state==='error' && <button onClick={()=>again(n=>n+1)}><RotateCw size={16}/> Fonte indisponível · Tentar novamente</button>}
      {state==='end'&&!items.length&&<span>Nenhum título encontrado para esta seleção.</span>}
      {missing>0&&<small>Alguns títulos não foram encontrados no TMDB.</small>}
      {state==='more' && <button onClick={()=>next(n=>n+1)}>Mostrar mais <ChevronDown size={16}/></button>}
    </div>
  </>;
}

function AnimeLanguage(){
  const [lang,set]=useState(()=>{
    try{return localStorage.getItem('nero-anime-language')||'Legendado'}catch{return 'Legendado'}
  });
  function change(value){
    set(value);
    try{localStorage.setItem('nero-anime-language',value)}catch{}
  }
  return <div className="nc-audio">
    <label>Preferência no Nero Anime
      <select value={lang} onChange={e=>change(e.target.value)}>
        <option>Legendado</option><option>Dublado</option>
      </select>
    </label>
    <small>Quando disponível em português.</small>
  </div>;
}

export function Collections({section,children,...props}){
  const [tab,choose]=useState(0);
  const [sub,pick]=useState(0);
  const days=useMemo(()=>week(),[]);
  const options=[{label:'Em alta'},...groups[section]];
  const selected=options[tab];
  const nested=selected.calendar?days:selected.universe?franchises:null;
  const source=nested?nested[sub]:selected;
  return <>
    <div className="nc-collections">
      <Tabs label="Coleções" options={options} value={tab} onPick={i=>{choose(i);pick(options[i].calendar?2:0)}}/>
      {section==='animes' && <AnimeLanguage/>}
      {nested&&<div className="nc-nested">
        <strong>{selected.calendar?<CalendarDays size={19}/>:<Layers size={19}/>}
          {selected.calendar?'Episódios da semana':'Ordem da história'}</strong>
        <Tabs label={selected.label} options={nested} value={sub} onPick={pick}/>
      </div>}
      {tab>0&&<p>{selected.calendar?'Séries com episódios previstos para o dia selecionado.':
        source.order?'Siga os números nos pôsteres. A sequência pode ter lacunas no catálogo.':
        /dublad/i.test(source.label)?'Seleção indicada como dublada. Confira as opções de áudio de cada episódio ou filme.':
        source.label==='Chegou ao Nero'?'Adições recentes ao catálogo do FenixFlix.':null}</p>}
    </div>
    {tab===0?children:<Shelf key={source.label} source={source} {...props}/>}
  </>;
}
