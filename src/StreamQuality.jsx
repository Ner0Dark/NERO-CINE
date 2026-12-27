import React, {useEffect, useState} from 'react';
import {streamOptions} from './direct';

export function StreamQuality({engine}) {
  const [choice,setChoice] = useState(-1);
  const [levels,setLevels] = useState([]);
  useEffect(()=>{
    setChoice(-1);
    const update = ()=>setLevels(streamOptions(engine?.levels || []));
    update();
    if (!engine) return;
    try{
      const height=Number(localStorage.getItem('nero-hls-height'));
      const i=height>0?engine.levels.findIndex(l=>l.height===height):-1;
      if(i>=0){engine.currentLevel=i;setChoice(i)}
    }catch{}
    const event = engine.constructor.Events.LEVELS_UPDATED;
    engine.on(event,update);
    return ()=>engine.off(event,update);
  },[engine]);
  if (!engine || levels.length<2) return null;
  return <div className="up-extended-controls">
    <label>Qualidade da transmissão
      <select value={choice} onChange={e=>{
        const value=Number(e.target.value);
        if (value!==-1 && !engine.levels[value]) return;
        engine.currentLevel=value;
        try{localStorage.setItem('nero-hls-height',String(engine.levels[value]?.height||0))}catch{}
        setChoice(value);
      }}>
        <option value={-1}>Automática</option>
        {levels.map(level=><option value={level.index} key={level.index}>{level.label}</option>)}
      </select>
    </label>
  </div>;
}
