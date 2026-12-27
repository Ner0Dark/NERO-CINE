import React,{createContext,useContext,useEffect,useState} from 'react';
import {supabase} from './supabase';
import {liveNames,loadLiveChannels,resolveLive} from './liveChannels';
import {sourcesForDevice} from './sources';
import {Settings2} from 'lucide-react';

const catalog=sourcesForDevice('');
const labels=catalog.reduce((all,s)=>({...all,[s.id]:s.name}),{});
const defaults={desktop:catalog.map(s=>s.id),mobile:catalog.map(s=>s.id),tv:catalog.map(s=>s.id),live:liveNames};
const names={desktop:'Computador',mobile:'Celular',tv:'TV',live:'Nero TV'};
const Context=createContext(null);
export const useSources=()=>useContext(Context);
export function SourceSettings({children}){
  const [config,update]=useState(null);
  const [error,fail]=useState(false);
  useEffect(()=>{
    if(!supabase)return;
    let alive=true;
    supabase.rpc('nero_sources').then(({data,error})=>{
      if(alive){if(error||!data)fail(true);else update(data)}
    });
    return ()=>{alive=false};
  },[]);
  return <Context.Provider value={{config,error,update}}>{children}</Context.Provider>
}

export function SourceManager(){
  const {config,error,update}=useSources();
  const [draft,setDraft]=useState(null);
  const [tab,switchTab]=useState('desktop');
  const [busy,lock]=useState(false);
  const [message,notify]=useState('');
  const [channels,setChannels]=useState([]);
  const [search,find]=useState('');
  const [shown,limit]=useState(12);
  const matching=channels.filter(c=>c.name.toLowerCase().includes(search.toLowerCase()));
  const [checks,report]=useState({});
  const [addon,enter]=useState('');
  async function add(){
    const slug=addon.trim().toLowerCase().replace(/^(?:https:\/\/)?stremio-addons\.net\/addons\//,'').replace(/\/$/,'');
    if(!/^[a-z0-9][a-z0-9.-]{1,60}$/.test(slug)||order.includes(slug)||order.length>=10){
      notify('Use outro complemento público de TV do Stremio. Limite de 10 fontes.');
      return;
    }
    lock(true);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),24000);
    try{
      const items=await loadLiveChannels(controller.signal,[slug]);
      for(const row of items.slice(0,3)){
        if((await resolveLive(row.liveIds,controller.signal)).length){
          change({live:[...order,slug]});enter('');
          notify(items.length+' canais encontrados. Salve para publicar o complemento.');
          return;
        }
      }
      notify('Não encontrei um sinal HLS público nos primeiros canais. Confira se a fonte está online e dispensa cadastro.');
    }catch{notify('Falha ao verificar a fonte.')}
    finally{clearTimeout(timer);lock(false)}
  }
  const settings=draft||config||{};
  const order=Array.isArray(settings[tab])?settings[tab]:defaults[tab];
  const hidden=Array.isArray(settings.hidden)?settings.hidden:[];
  const change=patch=>{setDraft({...settings,...patch});notify('Alterações ainda não salvas.')};
  async function save(){
    lock(true);
    try{
      const {data,error}=await supabase.rpc('nero_sources',{settings:draft});
      if(error||!data)throw Error();
      update(data);setDraft(null);notify('Salvo. Reabra o Nero Cine nos outros aparelhos para atualizar.');
    }catch{notify('Não foi possível salvar. Confira seu acesso de administrador.')}
    finally{lock(false)}
  }
  async function inspect(channel){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),22000);
    lock(true);
    try{
      if(!channel){
        const items=await loadLiveChannels(controller.signal,order);
        setChannels(items);
        notify(items.length?items.length+' canais encontrados.':'Nenhum catálogo respondeu.');
      }else{
        const links=await resolveLive(channel.liveIds,controller.signal);
        let status='Sem sinal HLS';
        for(const link of links.slice(0,4)){
          try{
            const response=await fetch(link.url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
            if(response.ok && (await response.text()).trim().startsWith('#EXTM3U')){status='Lista HLS disponível · '+link.name;break}
            status='Falha HTTP '+response.status;
          }catch{status='Falha na conexão'}
        }
        report(prev=>({...prev,[channel.id]:status}));
      }
    }finally{lock(false);clearTimeout(timer)}
  }
  if(!config)return <p>{error?'Configurações indisponíveis.':'Carregando fontes…'}</p>
  return <section className="nc-manager">
    <header><h3><Settings2 size={19}/> Central de fontes</h3></header>
    <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
      {Object.keys(names).map(k=><button key={k} aria-pressed={tab===k} onClick={()=>switchTab(k)}>{names[k]}</button>)}
      <p>O primeiro da lista tem prioridade. A LG usa exclusivamente FenixFlix.</p>
      {[...order,...defaults[tab].filter(id=>!order.includes(id))].map((id,i)=>{
        const on=order.includes(id);
        return <div className="nc-row" key={id}>
          <b>{on?(i+1)+' · ':''}{tab==='live'?id:labels[id]}</b>
          {on&&i>0&&<button onClick={()=>change({[tab]:[id,...order.filter(x=>x!==id)]})}>Priorizar</button>}
          <button aria-pressed={on} disabled={on&&order.length===1} onClick={()=>change({[tab]:on?order.filter(x=>x!==id):[...order,id]})}>{on?'Ativo':'Desativado'}</button>
        </div>
      })}
      {tab!=='live'?<div className="nc-row"><b>Nero Anime · FenixFlix</b>
        <button aria-pressed={settings.anime!==false} onClick={()=>change({anime:settings.anime===false})}>{settings.anime!==false?'Ativo':'Desativado'}</button></div>:
      <><h4>Adicionar complemento de TV</h4>
        <small>Use um link público de stremio-addons.net com canais autorizados e HLS via HTTPS. Não inclua senhas ou chaves.</small>
        <input aria-label="Link do complemento" value={addon} onChange={e=>enter(e.target.value)} placeholder="stremio-addons.net/addons/…"/>
        <button disabled={!addon.trim()} onClick={add}>Verificar e adicionar</button>
        <div><button onClick={()=>inspect()}>Consultar canais</button></div>
        <small>O teste consulta a lista de transmissão. A imagem é verificada ao abrir o canal.</small>
        {channels.length>0&&<><input type="search" placeholder="Buscar canal" value={search} onChange={e=>{find(e.target.value);limit(12)}}/>
        {matching.slice(0,shown).map(c=>
          <div className="nc-row" key={c.id}><b>{c.name}<small>{checks[c.id]}</small></b>
            <button onClick={()=>inspect(c)}>Testar</button>
            <button onClick={()=>change({hidden:hidden.includes(c.id)?hidden.filter(x=>x!==c.id):[...hidden,c.id]})}>{hidden.includes(c.id)?'Exibir':'Ocultar'}</button>
          </div>)}
        {matching.length>shown && <button onClick={()=>limit(shown+24)}>Mostrar mais canais</button>}</>}
        {hidden.length>0&&<button onClick={()=>change({hidden:[]})}>Exibir todos os canais ocultos ({hidden.length})</button>}
      </>}
      <div className="nc-row"><button disabled={!draft} onClick={()=>{setDraft(null);notify('')}}>Descartar alterações</button>
        <button className="primary-btn" disabled={!draft} onClick={save}>Salvar fontes</button></div>
    </fieldset>
    <small role="status">{busy?'Aguarde…':message}</small>
  </section>
}
