import React,{useState,useEffect,useRef} from 'react';
import {BarChart3} from 'lucide-react';
import {stats} from './Traffic.jsx';
const stamp=x=>new Date(x).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
export function Analytics(){
 const [show,toggle]=useState(false),[page,select]=useState('Visão geral'),[data,set]=useState(null),[message,say]=useState(''),[query,search]=useState(''),[point,pin]=useState(''),[confirm,ask]=useState(null);
 const seq=useRef(0);
 async function load(op='read',ip){
  const n=++seq.current;
  try{
   const d=await stats(op,{ip});
   if(n!==seq.current)return;
   set(d);say('Atualizado às '+new Date().toLocaleTimeString('pt-BR'));ask(null);
  }catch{if(n===seq.current){say('Falha ao consultar o painel. Tente atualizar.');set(null)}}
 }
 useEffect(()=>{
  if(!show||confirm)return;
  load();const t=setInterval(()=>{if(!document.hidden&&!confirm)load()},30000);
  return ()=>{seq.current++;clearInterval(t)};
 },[show,!!confirm]);
 const d=data;
 const rows=d?.recent.filter(a=>[a.ip,a.place,a.device,a.email].join(' ').toLowerCase().includes(query.toLowerCase()))||[];
 const dots=Array.from(new Map(rows.filter(a=>a.lat!=null&&a.lon!=null).map(a=>[a.lat+','+a.lon,a])).values());
 const alerts=d?.accounts.filter(a=>a.networks>=3)||[];
 return <section className="nc-vip na">
  <button className="na-head" aria-expanded={show} onClick={()=>{toggle(!show);set(null);ask(null)}}><BarChart3/> Nero Analytics <span>{show?'Fechar':'Ver painel'}</span></button>
  {show&&<>
   <p>Somente acessos autorizados pelo visitante. Até 30 dias de histórico, no horário de Brasília. Um visitante é um identificador local por conta ou convidado.</p>
   <div className="na-nav">{['Visão geral','Acessos','Contas','Bloqueios'].map(x=><button key={x} aria-pressed={page===x} onClick={()=>{select(x);ask(null)}}>{x}</button>)}</div>
   <p role="status">{message||'Consultando…'} <button onClick={()=>load()}>Atualizar</button></p>
   {d&&<>
    <div className="na-grid">{[['Online · 2 min',d.online],['Hoje',d.day],['7 dias',d.week],['30 dias',d.month]].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
    {alerts.length>0&&<p className="na-alert">Atenção · {alerts.length} conta(s) com 3 ou mais IPs em 10 minutos. Confira em Contas. Mudanças de rede também podem causar esse sinal.</p>}
    {page==='Visão geral'&&<>
     <h4>Visitantes por dia</h4>
     <div className="na-chart">{d.chart.map((v,i)=><div key={i} title={(29-i)+' dias atrás · '+v} style={{height:Math.max(2,100*v/Math.max(...d.chart,1))+'%'}}/>)}</div>
     <p>Há 29 dias · pico de {Math.max(...d.chart)} · hoje {d.day}</p>
     <h4>Títulos abertos · 30 dias</h4>
     {!d.titles.length&&<p>Ainda sem aberturas.</p>}
     {d.titles.map(a=><div className="na-row" key={a.title}>{a.title}<b>{a.hits}</b></div>)}
     <p>Abrir a ficha de um título não confirma reprodução.</p>
    </>}
    {page==='Acessos'&&<>
     <input placeholder="Filtrar por IP, região, conta ou aparelho" aria-label="Filtrar acessos" value={query} onChange={e=>{search(e.target.value);pin('')}}/>
     <div className="na-map">{dots.map(a=><button key={a.lat+','+a.lon} aria-label={a.place} title={a.place} style={{left:(180+a.lon)/3.6+'%',top:(90-a.lat)/1.8+'%'}} onClick={()=>pin(a.place)}/>)}</div>
     <p>{point||'Selecione um ponto para ver a região aproximada.'} · Até 200 registros recentes agrupados por IP, região, conta e tipo de aparelho.</p>
     {rows.map((a,i)=><div key={i} className="na-record">
      <b>{a.ip}</b> · {a.device}<p>{a.email||'Convidado'} · {a.place||'Região indisponível'}</p>
      <p>{a.hits} visita(s) · Primeiro {stamp(a.first_at)} · Último {stamp(a.last_at)}</p>
      {!d.blocks.some(x=>x.ip===a.ip)&&<button onClick={()=>ask(a.ip)}>Bloquear por 24 h</button>}
      {confirm===a.ip&&<div className="na-alert">Suspender o catálogo para toda a rede {a.ip}? Outras pessoas podem usar este IP. <button onClick={()=>load('block',a.ip)}>Confirmar</button> <button onClick={()=>ask(null)}>Cancelar</button></div>}
     </div>)}
     {!rows.length&&<p>Nenhum acesso encontrado.</p>}
    </>}
    {page==='Contas'&&<><p>Até 100 contas. Uma nova visita começa após 30 minutos sem atividade, em outro IP ou na virada do dia.</p>
     {d.accounts.map(a=><div className="na-record" key={a.email}>{a.email}<p>{a.visits} visitas · {a.devices} identificadores · {a.networks} IPs nos últimos 10 min</p></div>)}</>}
    {page==='Bloqueios'&&<>{!d.blocks.length&&<p>Nenhum bloqueio ativo.</p>}{d.blocks.map(a=><div className="na-record" key={a.ip}>{a.ip} · até {stamp(a.until)} <button onClick={()=>load('unblock',a.ip)}>Desbloquear</button></div>)}</>}
   </>}
  </>}
 </section>
}
