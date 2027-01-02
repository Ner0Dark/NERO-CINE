export function isAnime(item){
  const animation=item?.genre_ids?.includes(16)||item?.genres?.some(g=>g.id===16);
  return Boolean(animation && (item.original_language==='ja'||item.origin_country?.includes('JP')));
}

export function nextSignal(list,position,failed,keepQuality=false){
  for(let step=1;step<list.length;step++){
    const i=(position+step)%list.length;
    if(keepQuality && list[i].quality!==list[position].quality)continue;
    if(!failed.has(list[i].url))return i;
  }
  return -1;
}

export function byPreference(options,language,quality){
  const matches=options.filter(o=>o.lang===language);
  const list=matches.length?matches:options.filter(o=>o.lang===options[0]?.lang);
  const index=list.findIndex(o=>o.quality===quality);
  return {list,index:Math.max(0,index)};
}

export function zap(items,id,step){
  const index=items.findIndex(item=>item.id===id);
  return items[index<0?(step>0?0:items.length-1):(index+step+items.length)%items.length];
}

export function rankSignals(urls,preferred){
  if(!preferred)return urls;
  return [...urls.filter(u=>u.name===preferred),...urls.filter(u=>u.name!==preferred)];
}
