import React,{useEffect,useState} from 'react';
import {byPreference} from './hub';
import {getVideos,streamEndpoint} from './addons';

function remember(key,value){
  try{if(value===undefined)return localStorage.getItem('nero-'+key)||'';
    localStorage.setItem('nero-'+key,value)}catch{}
}

const Player=React.lazy(()=>import('./upscale').then(m=>({default:m.Player})));

export function AddonPlayer({provider,item,season,episode,onSwitch,anime,...playback}){
  const [options,setOptions]=useState([]);
  const [notice,setNotice]=useState('');
  const [reload,retry]=useState(0);
  const [size,measure]=useState(null);
  const [index,select]=useState(0);
  const pref=anime?'anime':'player';
  const [language,choose]=useState(()=>remember(pref+'-language')||(anime?'Legendado':'Dublado'));
  const [quality,setQuality]=useState(()=>remember(pref+'-quality'));
  const languages=[...new Set(options.map(o=>o.lang))];
  const {list,index:preferred}=byPreference(options,language,quality);
  const position=index<list.length?index:preferred;
  const current=list[position];
  const lastTime=React.useRef(playback.initialTime);
  const ready=React.useRef('');
  useEffect(()=>{
    if(!current || position+1>=list.length)return;
    const timer=setTimeout(()=>{
      if(ready.current!==current.url){
        setNotice('O sinal demorou a responder. Tentando outra opção…');
        select(position+1);
      }
    },25000);
    return ()=>clearTimeout(timer);
  },[current,position,list.length]);
  function pick(lang){
    choose(lang);remember(pref+'-language',lang);
    select(byPreference(options,lang,quality).index);setNotice('');
  }
  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    ready.current='';measure(null);setOptions([]);select(0);setNotice('Buscando opções em português…');
    const timer=setTimeout(()=>controller.abort(),35000);
    (async()=>{
      try{
        const url=streamEndpoint(provider,item,season,episode);
        const videos=await getVideos(url,controller.signal,reload>0);
        if(active){
          setOptions(videos);
          select(byPreference(videos,language,quality).index);
          setNotice(videos.length?'':'Nenhum vídeo em português disponível nesta fonte para este título.');
        }
      }catch(e){
        if(active)setNotice(e.name==='AbortError'?'A consulta demorou demais.':e.name==='Error'?e.message:'Não foi possível consultar esta fonte no aparelho.');
      }finally{clearTimeout(timer)}
    })();
    return ()=>{active=false;clearTimeout(timer);controller.abort()};
  },[provider,item.id,item.imdb_id,season,episode,reload]);

  return <>
    {notice && <p role="status">{notice}</p>}
    {current && <div className="nc-options">
      <label><small>Idioma</small><select value={current.lang} onChange={e=>pick(e.target.value)}>
        {languages.map(lang=><option key={lang}>{lang}</option>)}
      </select></label>
      <label><small>Qualidade e sinal</small>
        <select value={position} onChange={e=>{
          const i=Number(e.target.value);select(i);setNotice('');
          setQuality(list[i].quality);remember(pref+'-quality',list[i].quality);
        }}>
          {list.map((opt,i)=><option key={i} value={i}>{size?.url===opt.url?size.w+'×'+size.h:opt.quality||'Padrão da fonte'} · Sinal {i+1}</option>)}
        </select>

      </label>
      {language && language!==current.lang && <small>{language} indisponível neste título. Exibindo {current.lang}.</small>}
    </div>}
    {current && <React.Suspense fallback={<p>Carregando vídeo…</p>}>
      <Player nativeMedia onSourceFailure={position+1<list.length ? ()=>{
        setNotice('Tentando outro sinal no mesmo idioma…');
        select(position+1);
      } : undefined} onSourceReady={(w,h)=>{ready.current=current.url;setNotice('');if(w&&h)measure({url:current.url,w,h})}} key={current.url} src={current.url} {...playback}
        initialTime={lastTime.current} onProgress={(time,...rest)=>{
          if(Number.isFinite(time))lastTime.current=time;
          playback.onProgress?.(time,...rest);
        }}/>
    </React.Suspense>}
    {notice && !current && !notice.startsWith('Buscando') && <select className="nc-retry" aria-label="Recuperar reprodução" value="" onChange={e=>e.target.value==='retry'?retry(n=>n+1):onSwitch?.()}>
      <option disabled value="">Opções de reprodução</option>
      <option value="retry">Consultar novamente</option>
      {onSwitch&&<option value="switch">Próxima fonte</option>}
    </select>}
  </>;
}
