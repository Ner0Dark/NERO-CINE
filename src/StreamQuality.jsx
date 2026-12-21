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
        setChoice(value);
      }}>
        <option value={-1}>Automática</option>
        {levels.map(level=><option value={level.index} key={level.index}>{level.label}</option>)}
      </select>
    </label>
  </div>;
}
