import React,{useState,useEffect} from 'react';
import {supabase} from './supabase';
import './analytics.css';

export async function stats(op,payload={}){
 const {data,error}=await supabase.rpc('nero_stats',{op,payload});
 if(error||!data)throw Error('Consulta indisponível');
 return data;
}
function device(){
 const ua=navigator.userAgent;
 if(/web0s|webos/i.test(ua))return 'LG webOS';
 if(/NeroTV|Android TV/i.test(ua))return 'Android TV';
 if(/NeroWindows/i.test(ua))return 'App Windows';
 if(/NeroAndroid/i.test(ua))return 'App Android';
 if(/SmartTV|Tizen/i.test(ua)||new URLSearchParams(location.search).get('device')==='tv')return 'Smart TV';
 return /Android|iPhone|iPad|Mobile/i.test(ua)?'Celular ou tablet':'Computador';
}
function visitor(){
 const a=crypto.getRandomValues(new Uint8Array(16));
 a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
 return Array.from(a,(x,i)=>([4,6,8,10].includes(i)?'-':'')+('0'+x.toString(16)).slice(-2)).join('');
}
export function useTraffic(uid){
 const key='nero:analytics:v1:'+(uid||'guest');
 const [choice,set]=useState(()=>{try{return localStorage.getItem(key)}catch{return null}});
 const [blocked,deny]=useState(false);
 const [editing,edit]=useState(false);
 function choose(yes){
  const value=yes?visitor():'no';
  try{localStorage.setItem(key,value)}catch{}
  set(value);edit(false);
 }
 useEffect(()=>{
  function sync(e){if(e.key===key||e.key===null){set(e.newValue);edit(false)}}
  window.addEventListener('storage',sync);
  return ()=>window.removeEventListener('storage',sync);
 },[key]);
 const enabled=!!choice&&choice!=='no';
 useEffect(()=>{
  if(!supabase)return;
  let alive=true,busy=false,geo={},checked=false;
  async function beat(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const result=await stats(enabled?'visit':'check',enabled?{id:choice,device:device(),consent:'yes',...geo}:{});
    if(!alive)return;
    deny(!!result.blocked);
    if(enabled&&!checked&&!result.blocked){
     checked=true;
     fetch('https://get.geojs.io/v1/ip/geo.json',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
      .then(r=>r.json()).then(g=>{
       if(!alive||!g.country)return;
       geo={place:[g.city,g.region,g.country].filter(Boolean).join(' · '),lat:g.latitude==null?null:Number(g.latitude),lon:g.longitude==null?null:Number(g.longitude)};
       return stats('visit',{id:choice,device:device(),consent:'yes',...geo});
      }).catch(()=>{});
    }
   }catch{}finally{busy=false}
  }
  beat();const timer=setInterval(beat,enabled?60000:120000);
  document.addEventListener('visibilitychange',beat);
  return ()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',beat)};
 },[choice,enabled]);
 function opened(title){if(enabled&&supabase&&!blocked)stats('open',{id:choice,consent:'yes',title}).catch(()=>{})}
 const question=supabase&&(!choice||editing)&&<aside className="na-choice">
  <div><b>Compartilhar estatísticas com o Nero Cine?</b>
  <p>Se aceitar, guardamos por 30 dias IP, identificador local, conta conectada, dispositivo e horários. O GeoJS recebe o IP para estimar cidade, estado e país. Contamos títulos abertos de forma agregada. Só administradores consultam o painel. Mesmo se recusar, verificamos bloqueios pelo IP. Mude a escolha no rodapé.</p></div>
  <button onClick={()=>choose(false)}>Recusar</button><button onClick={()=>choose(true)}>Aceitar</button>
 </aside>;
 const settings=supabase&&<button className="na-settings" onClick={()=>{edit(true);window.scrollTo(0,document.body.scrollHeight)}}>Privacidade e estatísticas</button>;
 return {question,settings,editing,opened,blocked};
}
