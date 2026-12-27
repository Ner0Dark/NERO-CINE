import React,{useState,useRef,useEffect} from 'react';

export function LocalCaptions({video}){
  const [message,notify]=useState('');
  const track=useRef(null);
  const filePicker=useRef(null);
  useEffect(()=>()=>{if(track.current)track.current.mode='disabled'},[]);
  function clear(){
    if(track.current)track.current.mode='disabled';
    notify('');
  }
  async function open(event){
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    if(file.size>2000000){notify('Escolha uma legenda de até 2 MB.');return}
    try{
      const text=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsText(file);
      });
      const seconds=value=>value.replace(',','.').split(':').reduce((v,n)=>60*v+Number(n),0);
      const cues=[];
      for(const block of text.replace(/\r/g,'').split(/\n{2,}/)){
        const match=block.match(/^([\d:.,]+)\s+-->\s+([\d:.,]+)[^\n]*\n([\s\S]*)$/m);
        if(!match)continue;
        const start=seconds(match[1]),end=seconds(match[2]);
        if(end>start && start>=0)cues.push(new VTTCue(start,end,match[3].replace(/<[^>]*>/g,'')));
      }
      if(!cues.length||!video.current)throw Error();
      if(!track.current)track.current=video.current.addTextTrack('subtitles','Arquivo local','pt-BR');
      const local=track.current;
      Array.from(video.current.textTracks).filter(t=>/captions|subtitles/.test(t.kind)).forEach(t=>t.mode='disabled');
      local.mode='hidden';
      while(local.cues?.length)local.removeCue(local.cues[0]);
      for(const cue of cues)local.addCue(cue);
      local.mode='showing';
      notify(file.name);
    }catch{notify('Não foi possível ler essa legenda. Use SRT ou WebVTT em UTF-8.')}
  }
  return <div className="nero-pills">
    <input type="file" hidden ref={filePicker} accept=".vtt,.srt" onChange={open}/>
    <button onClick={()=>filePicker.current.click()}>Adicionar legenda · SRT / VTT</button>
    {message && <span role="status">{message}</span>}
    {track.current && message && <button onClick={clear}>Desativar legenda local</button>}
  </div>
}
