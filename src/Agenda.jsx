import React,{useEffect,useState} from 'react';
import {CalendarDays,ChevronDown} from 'lucide-react';
import {games} from './liveStatus';

export function Agenda(){
  const [open,toggle]=useState(false);
  const [list,update]=useState(null);
  const [error,fail]=useState(false);
  useEffect(()=>{
    if(!open)return;
    let active=true,controller;
    async function refresh(){
      if(document.hidden||controller)return;
      controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),10000);
      try{
        const res=await fetch('https://guirepo-tv-addon.guirepo.workers.dev/catalog/channel/grtv-agenda.json',
          {signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if(!res.ok)throw Error();
        const data=await res.json();
        if(active){update(games(data.metas));fail(false)}
      }catch{if(active)fail(true)}
      finally{clearTimeout(timeout);controller=null}
    }
    refresh();
    const timer=setInterval(refresh,300000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{active=false;controller?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[open]);
  return <details className="nc-agenda" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary tabIndex={0}><CalendarDays size={18}/>Jogos de hoje e próximos<ChevronDown size={17}/></summary>
    {open && (error?<p role="status">Agenda indisponível. Os canais continuam abaixo.</p>:list?.length?
      <><div className="nc-events">{list.map(game=><article key={game.id} tabIndex={0}>
        <span className={game.live?'is-live':''}>{[game.live?'● Ao vivo':game.day,game.time].filter(Boolean).join(' · ')||'Hoje'}</span>
        <b>{game.title}</b></article>)}</div>
      <small>Horários do GuiRepo · Consulte os canais de esportes abaixo.</small></>:
      <p role="status">{list?'Sem partidas informadas.':'Consultando a agenda…'}</p>)}
  </details>;
}
