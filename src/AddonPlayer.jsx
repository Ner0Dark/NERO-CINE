import React,{useEffect,useState} from 'react';
import {byPreference,nextSignal} from './hub';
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
  const lg=/web0s|webos/i.test(navigator.userAgent);
  const resume=React.useRef(false);
  // MP4 UHD pode exigir vários MB de metadados antes do primeiro quadro na LG.
  const startupMs=lg ? (/^(4k|2160p)$/i.test(current?.quality) ? 120000 : 45000) : (/^(4k|2160p)$/i.test(current?.quality) ? 60000 : 30000);
  const lastTime=React.useRef(playback.initialTime);
  const ready=React.useRef('');
  const failed=React.useRef(new Set());
  const refreshed=React.useRef(false);
  const recoveryChoice=React.useRef(null);
  const [exhausted,finish]=useState(false);
  function reset(){
    failed.current.clear();ready.current='';refreshed.current=false;recoveryChoice.current=null;finish(false);setNotice('');
  }
  function fail(){
    if(!current||failed.current.has(current.url)||exhausted)return;
    failed.current.add(current.url);
    ready.current='';
    const i=nextSignal(list,position,failed.current,true);
    if(i>=0){
      setNotice('Tentando outro sinal no mesmo idioma…');
      select(i);
    }else if(!refreshed.current){
      refreshed.current=true;
      recoveryChoice.current={lang:current.lang,quality:current.quality};
      retry(n=>n+1);
    }else{
      finish(true);
      setNotice('Nenhum sinal respondeu. Tente novamente ou escolha outro sinal.');
    }
  }
  useEffect(()=>{
    if(!current || exhausted)return;
    const timer=setTimeout(()=>{
      if(!document.hidden && ready.current!==current.url){
        fail();
      }
    },startupMs);
    return ()=>clearTimeout(timer);
  },[current,position,list.length,exhausted,startupMs]);
  function pick(lang){
    if(lang===current?.lang&&!exhausted){choose(lang);return;}
    reset();choose(lang);remember(pref+'-language',lang);
    select(byPreference(options,lang,quality).index);setNotice('');
  }
  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    failed.current.clear();finish(false);ready.current='';measure(null);setOptions([]);select(0);setNotice('Buscando opções em português…');
    const timer=setTimeout(()=>controller.abort(),35000);
    (async()=>{
      try{
        const url=streamEndpoint(provider,item,season,episode);
        const videos=await getVideos(url,controller.signal,reload>0);
        if(active){
          const target=recoveryChoice.current;
          if(target && !videos.some(o=>o.lang===target.lang && o.quality===target.quality)){
            setNotice('O sinal nesta qualidade ficou indisponível. Consulte novamente para ver as opções.');
            return;
          }
          setOptions(videos);
          select(byPreference(videos,target?.lang||language,target?.quality??quality).index);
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
          const i=Number(e.target.value);reset();select(i);setNotice('');
          setQuality(list[i].quality);remember(pref+'-quality',list[i].quality);
        }}>
          {list.map((opt,i)=><option key={i} value={i}>{size?.url===opt.url?size.w+'×'+size.h:opt.quality||'Padrão da fonte'} · Sinal {i+1}</option>)}
        </select>

      </label>
      {language && language!==current.lang && <small>{language} indisponível neste título. Exibindo {current.lang}.</small>}
    </div>}
    {current && !exhausted && <React.Suspense fallback={<p>Carregando vídeo…</p>}>
      <Player nativeMedia startupMs={startupMs} resumeOnMount={resume.current} onIntent={playing=>{resume.current=playing}} onSourceFailure={fail} onSourceReady={(w,h)=>{ready.current=current.url;setNotice('');if(w&&h)measure({url:current.url,w,h})}} key={current.url} src={current.url} {...playback}
        initialTime={lastTime.current} onProgress={(time,...rest)=>{
          if(Number.isFinite(time))lastTime.current=time;
          playback.onProgress?.(time,...rest);
        }}/>
    </React.Suspense>}
    {notice && (!current || exhausted) && !notice.startsWith('Buscando') && <select className="nc-retry" aria-label="Recuperar reprodução" value="" onChange={e=>e.target.value==='retry'?(reset(),retry(n=>n+1)):onSwitch?.()}>
      <option disabled value="">Opções de reprodução</option>
      <option value="retry">Consultar novamente</option>
      {onSwitch&&<option value="switch">Próxima fonte</option>}
    </select>}
  </>;
}
