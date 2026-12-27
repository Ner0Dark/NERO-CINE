import React,{useEffect,useState} from 'react';
import {getVideos,streamEndpoint} from './addons';

const Player=React.lazy(()=>import('./upscale').then(m=>({default:m.Player})));

export function AddonPlayer({provider,item,season,episode,onSwitch,...playback}){
  const [options,setOptions]=useState([]);
  const [notice,setNotice]=useState('');
  const [reload,retry]=useState(0);
  const [index,select]=useState(0);
  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    setOptions([]);select(0);setNotice('Buscando opções em português…');
    const timer=setTimeout(()=>controller.abort(),35000);
    (async()=>{
      try{
        const url=streamEndpoint(provider,item,season,episode);
        const videos=await getVideos(url,controller.signal,reload>0);
        if(active){
          setOptions(videos);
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
    {options.length>0 && <div className="player-toolbar">
      <label>Opções de {provider.name}
        <select value={index} onChange={e=>select(Number(e.target.value))}>
          {options.map((opt,i)=><option key={i} value={i}>{i+1} · {opt.label}</option>)}
        </select>
      </label>
      {options.length>1 && <button type="button" className="secondary-btn" onClick={()=>select((index+1)%options.length)}>Próxima opção</button>}
    </div>}
    {options[index] && <React.Suspense fallback={<p>Carregando vídeo…</p>}>
      <Player nativeMedia onSourceFailure={index<2 && index+1<options.length ? ()=>{
        setNotice('A opção anterior falhou. Experimente esta fonte.');
        select(index+1);
      } : undefined} onSourceReady={()=>setNotice('')} key={index} src={options[index].url} {...playback}/>
    </React.Suspense>}
    <div className="nero-pills">
      <button onClick={()=>retry(n=>n+1)}>Consultar novamente</button>
      {onSwitch && <button onClick={onSwitch}>Trocar fonte</button>}
    </div>
  </>;
}
