import {brazilDay} from './collections.js';
import {resolveLive} from './liveChannels.js';
import {prioritize} from './tvTopics.js';

export function games(metas,now){
  const today=brazilDay(now).replace(/-/g,'');
  const found=new Map();
  for(const event of Array.isArray(metas)?metas:[]){
    if(!/^grtv:ev:[\w.-]+:\d{8}$/.test(event?.id)||event.id.slice(-8)<today||typeof event.name!=='string')continue;
    const match=event.name.match(/^\[([^\]]+)\]\s*(.+)$/);
    const time=match?.[1].match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/)?.[0];
    const date=event.id.slice(-8);
    const day=date===today?'Hoje':date.slice(6)+'/'+date.slice(4,6);
    const live=date===today && /ao vivo/i.test(match?.[1]||'');
    found.set(event.id,{id:event.id,day,date,title:match?.[2]||event.name,time,live});
  }
  return Array.from(found.values()).sort((a,b)=>Number(b.live)-Number(a.live)||a.date.localeCompare(b.date)||(a.time||'99').localeCompare(b.time||'99'));
}

export function recentHealth(rows,now=Date.now()){
  const result={};
  for(const [id,x] of Object.entries(rows||{})){
    if(typeof x?.ok==='boolean' && x.at<=now && now-x.at<(x.ok?86400000:1800000))result[id]=x;
  }
  return result;
}

// A playlist pode responder mesmo quando o vídeo não decodifica.
export async function probe(channel,hint,signal){
  const links=await resolveLive(channel.liveIds,signal);
  const candidates=prioritize(links,channel.extra,hint);
  for(const link of candidates.slice(0,3)){
    if(link.embed)continue;
    if(signal.aborted)break;
    try{
      const res=await fetch(link.url,{credentials:'omit',referrerPolicy:'no-referrer',signal});
      if(res.ok && /^#EXTM3U\b/.test((await res.text()).trim()))return link;
    }catch{}
  }
  return null;
}
