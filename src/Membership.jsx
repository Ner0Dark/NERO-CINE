import {Analytics} from './Analytics.jsx';
import {ReleaseAdmin} from './Updates.jsx';
import {SourceManager} from './SourceManager';
import React,{useEffect,useRef,useState} from 'react';
import {Crown, ShieldCheck, Clock, Star} from 'lucide-react';
import {supabase} from './supabase';
import './membership.css';

const date=v=>new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const price=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function useMembership(user) {
  const [state,setState]=useState({});
  const [version,reload]=useState(0);
  const hadAccess=useRef(false);
  useEffect(()=>{
    if(!supabase) return;
    let stop=false,timer,busy=false;
    async function check(){
      if(stop||busy) return;
      busy=true;
      clearTimeout(timer);
      let delay=60000;
      try {
        const {data,error}=await supabase.rpc('nero_membership');
        if(stop) return;
        if(error||!data) throw Error();
        if(!user || data.manager!==true){
          data.manager=false;
          delete data.plans;
        }
        if(user && hadAccess.current && !data.access) {
          setState(data);
          hadAccess.current=false;
          await supabase.auth.signOut({scope:'local'});
          return;
        }
        hadAccess.current=data.access;
        const until=Math.max(Date.parse(data.vipUntil)||0,Date.parse(data.paidUntil)||0);
        if(until && !data.manager && !(data.vip&&!data.vipUntil)) delay=Math.max(1000,Math.min(delay,until-Date.parse(data.now)+150));
        setState(data);
      } catch {if(!stop) setState({failed:true});}
      finally {busy=false;if(!stop && user)timer=setTimeout(check,delay);}
    }
    check();
    window.addEventListener('focus',check);
    return ()=>{stop=true;clearTimeout(timer);window.removeEventListener('focus',check);};
  },[user?.id,version]);
  return [state,()=>reload(n=>n+1)];
}

function VipAdmin(){
  const [email,setEmail]=useState('');
  const [term,setTerm]=useState('30');
  const [list,setList]=useState([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [pending,confirm]=useState(null);
  const lock=useRef(false);
  async function update(request={operation:'list'}){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{
      const {data,error}=await supabase.rpc('nero_manage_vip',request);
      if(error)throw error;
      setList(data);
      if(request.operation!=='list'){
        setEmail('');
        setMessage(request.operation==='revoke'?'VIP revogado. Os dias pagos foram preservados.':'VIP atualizado. A conta precisa confirmar o e-mail para usar o acesso.');
      }
    }catch(e){
      setMessage(/VIP já|Administrador já|E-mail inválido|VIP inexistente/.test(e.message)?e.message:'Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.');
    }finally{confirm(null);lock.current=false;setBusy(false);}
  }
  useEffect(()=>{update()},[]);
  const target=email.trim().toLowerCase();
  const visible=list.filter(row=>row.email.includes(target));
  return <section className="nc-vip">
    <h3><ShieldCheck size={20}/>Gerenciar VIP</h3>
    <p>Acesso gratuito por e-mail. Os dias são somados ao prazo ativo. O prazo começa ao conceder o VIP, mesmo para quem ainda não se cadastrou.</p>
    <form onSubmit={e=>{e.preventDefault();confirm({target,operation:term==='life'?'lifetime':'extend',duration:term==='life'?null:Number(term)});}}>
      <label>E-mail da conta<input required type="email" autoComplete="off" maxLength={254} placeholder="nome@exemplo.com" value={email} onChange={e=>{setEmail(e.target.value);confirm(null);setMessage('')}}/></label>
      <label>Prazo<select value={term} onChange={e=>{setTerm(e.target.value);confirm(null)}}>
        {[7,30,365].map(d=><option key={d} value={d}>{d} dias</option>)}<option value="life">Vitalício</option>
      </select></label>
      <button disabled={busy||!!pending} className="primary-btn">Conceder ou prorrogar</button>
    </form>
    {pending && <div className="nc-confirm" role="group" aria-label="Confirmar alteração">
      <strong>{pending.operation==='revoke'?'Revogar o VIP de ':pending.operation==='lifetime'?'Conceder VIP vitalício a ':'Adicionar '+pending.duration+' dias de VIP a '}{pending.target}?</strong>
      <button disabled={busy} className="primary-btn" onClick={()=>update(pending)}>Confirmar</button>
      <button disabled={busy} className="secondary-btn" onClick={()=>confirm(null)}>Cancelar</button>
    </div>}
    <p role="status">{busy?'Consultando o Supabase…':message}</p>
    <div className="nc-access-row"><b>Acessos VIP · {visible.length}</b><button className="secondary-btn" disabled={busy} onClick={()=>update()}>Atualizar lista</button></div>
    {visible.map(row=><div className="nc-access-row" key={row.email}>
      <div><b>{row.email}</b><p>{row.revoked?'Revogado':row.expired?'Expirado':row.until?'Até '+date(row.until):'Vitalício'}{!row.registered&&!row.revoked?' · Aguardando cadastro ou confirmação':''}</p></div>
      <button className="secondary-btn" disabled={busy} onClick={()=>{setEmail(row.email);confirm(null)}}>Selecionar</button>
      {!row.revoked&&!row.expired&&<button className="secondary-btn" disabled={busy} onClick={()=>confirm({operation:'revoke',target:row.email})}>Revogar</button>}
    </div>)}
  </section>
}

export function Membership({state:s,refresh,user,login}){
  return <div className="nc-membership">
    <section className="nc-access">
      <div className="nc-access-row"><h3><Crown size={21}/>{s.manager?'Administrador':s.vip?'Acesso VIP':s.paid?'Acesso ativo':'Meu acesso'}</h3>
       {!user?<button className="primary-btn" onClick={login}>Entrar</button>:<button className="secondary-btn" onClick={refresh}>Atualizar acesso</button>}
      </div>
      {s.vip&&<p>{s.vipUntil?'VIP até '+date(s.vipUntil):'VIP vitalício'}</p>}
      {s.paid&&<p>Acesso até {date(s.paidUntil)}</p>}
      {s.failed?<p role="alert">Acesso indisponível. Verifique sua conexão e tente novamente.</p>:!s.manager?(!s.access && <p>O catálogo é aberto. CineParty e Nero Wrapped exigem acesso VIP.</p>):!s.plans?<p>Consultando os planos…</p>:<>
        <p>O catálogo é aberto. Membros têm acesso às salas CineParty e ao Nero Wrapped.</p>
        <div className="nc-plans">{s.plans.map(plan=><article key={plan.code}>
          <h4><Star size={15}/> {plan.code}</h4><strong>{price(plan.cents)}</strong><span><Clock size={14}/> {plan.days} dias</span>
        </article>)}</div>
        <p>Renovações somam dias ao prazo restante. Sem cobrança automática.</p>
        <strong className="nc-pause">Vendas ainda não abertas. Nenhum pagamento é necessário agora.</strong>
      </>}
    </section>
    {s.manager&&<><Analytics/><VipAdmin/><ReleaseAdmin/><SourceManager/></>}
  </div>
}
