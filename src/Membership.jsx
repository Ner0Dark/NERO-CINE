import {QRCodeSVG} from 'qrcode.react';
import {isTV} from './tv/Pairing';
import {Analytics} from './Analytics.jsx';
import {ReleaseAdmin} from './Updates.jsx';
import {SourceManager} from './SourceManager';
import React,{useEffect,useRef,useState} from 'react';
import {Crown, ShieldCheck, Clock, Star, Play, Monitor, User, Check, ArrowRight} from 'lucide-react';
import {supabase} from './supabase';
import './membership.css';

const date=v=>new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const price=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function useMembership(user) {
  const [state,setState]=useState({});
  const [version,reload]=useState(0);

  useEffect(()=>{
    if(!supabase) return;
    let stop=false,timer,busy=false,nextRecovery=0;
    async function check(){
      if(stop||busy) return;
      busy=true;
      clearTimeout(timer);
      let delay=60000;
      try {
        let {data,error}=await supabase.rpc('nero_membership');
        if(stop)return;
        if(error||!data)throw Error();
        if(user && data.pendingOrders?.length && Date.now()>=nextRecovery){
          const key='nero-order-'+user.id;
          let saved;
          try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch{}
          const recent=saved && Date.now()-saved.time<180000 && data.pendingOrders.includes(saved.reference);
          const refs=recent?[saved.reference]:data.pendingOrders.slice(0,3);
          nextRecovery=Date.now()+(recent?8000:300000);
          if(recent)delay=8000;
          const checked=await Promise.all(refs.map(async reference=>{
            try{
              const result=await supabase.functions.invoke('nero-mp',{body:{reference}});
              return result.data?.done===true;
            }catch{return false}
          }));
          if(stop)return;
          if(checked.some(Boolean)){
            const fresh=await supabase.rpc('nero_membership');
            if(stop)return;
            if(fresh.data&&!fresh.error)data=fresh.data;
          }
        }
        if(user&&Array.isArray(data.pendingOrders)){
          try{
            const key='nero-order-'+user.id;
            const saved=JSON.parse(localStorage.getItem(key)||'null');
            if(saved&&!data.pendingOrders.includes(saved.reference))localStorage.removeItem(key);
          }catch{}
        }
        if(!user){data.manager=false;data.access=false;}
        if(!data.manager&&!data.sales)delete data.plans;

        const until=Math.max(Date.parse(data.vipUntil)||0,Date.parse(data.paidUntil)||0);
        if(until && !data.manager && !(data.vip&&!data.vipUntil)) delay=Math.max(1000,Math.min(delay,until-Date.parse(data.now)+150));
        setState({...data,owner:user?.id});
      } catch {if(!stop) setState({failed:true,owner:user?.id});}
      finally {busy=false;if(!stop && user)timer=setTimeout(check,delay);}
    }
    check();
    window.addEventListener('focus',check);
    return ()=>{stop=true;clearTimeout(timer);window.removeEventListener('focus',check);};
  },[user?.id,version]);
  return [state.owner===user?.id?state:{},()=>reload(n=>n+1)];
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
  const [pending,buying]=useState('');
  const [checkout,setCheckout]=useState(null);
  const paymentBox=useRef(null);
  const mobileApp=/NeroAndroid/i.test(navigator.userAgent);
  const external=isTV||mobileApp||/NeroWindows/i.test(navigator.userAgent);
  useEffect(()=>{
    if(!checkout)return;
    paymentBox.current?.scrollIntoView({block:'center'});
    paymentBox.current?.querySelector('a,button')?.focus();
  },[checkout]);
  useEffect(()=>{
    if(checkout && (checkout.owner!==user?.id || (s.paidUntil && checkout.until!==s.paidUntil && !s.pendingOrders?.includes(checkout.reference)))){
      setCheckout(null);buying('');
    }
  },[checkout,user?.id,s.paidUntil,s.pendingOrders]);
  const [error,report]=useState('');
  async function buy(code){
    if(!user)return login();
    if(pending)return;
    buying(code);report('');
    try{
      const result=await supabase.functions.invoke('nero-mp',{body:{plan:code}});
      if(result.error||new URL(result.data.url).origin!=='https://www.mercadopago.com.br')throw Error();
      try{localStorage.setItem('nero-order-'+user.id,JSON.stringify({reference:result.data.reference,time:Date.now()}))}catch{}
      if(external){
        setCheckout({...result.data,code,owner:user.id,until:s.paidUntil});
        refresh();
      }else location.assign(result.data.url);
    }catch{report('O pagamento não abriu. Tente novamente mais tarde.');buying('')}
  }
  return <div className="nc-membership">
    <section className="nc-access">
      <div className="nc-access-row"><h3><Crown size={21}/>{s.manager?'Administrador':s.vip?'Acesso VIP':s.paid?'Acesso ativo':'Meu acesso'}</h3>
       {!user?<button className="primary-btn" onClick={login}>Entrar</button>:<button className="secondary-btn" onClick={refresh}>Atualizar acesso</button>}
      </div>
      {s.vip&&<p>{s.vipUntil?'VIP até '+date(s.vipUntil):'VIP vitalício'}</p>}
      {s.paid&&<p>Acesso até {date(s.paidUntil)}</p>}
      {s.failed?<p role="alert">Acesso indisponível. Verifique sua conexão e tente novamente.</p>:!s.plans?<p>{s.enforced?'Entre para consultar seu acesso.':'Catálogo aberto para explorar.'}</p>:<>
        <header className="nc-offer"><small>NERO CINE</small><h2>Quanto tempo você quer assistir?</h2>
        <div><span><Play/> Filmes e séries</span><span><Monitor/> Nero TV</span><span><User/> Perfil personalizável</span></div></header>
        {location.search.includes('pagamento=retorno')&&<p role="status">{s.paid?'Acesso ativo. Confira a validade acima.':'Aguardando confirmação do Mercado Pago. A liberação é automática após a aprovação.'}</p>}
        {error&&<p role="alert">{error}</p>}
        {checkout && checkout.owner===user?.id && <section className="nc-payment" ref={paymentBox}>
          {!mobileApp&&<QRCodeSVG value={checkout.url} size={220} marginSize={4} title="Abrir checkout do Mercado Pago"/>}
          <div><h3>Plano {checkout.code}</h3>
          <p>{mobileApp?'Continue no Mercado Pago e volte ao aplicativo após o pagamento.':'Leia o QR Code com o celular para pagar pelo Mercado Pago. Mantenha esta tela aberta.'}</p>
          {mobileApp&&<a className="primary-btn" href={checkout.url}>Abrir Mercado Pago</a>}
          <button className="secondary-btn" onClick={refresh}>Conferir pagamento</button>
          <button className="secondary-btn" onClick={()=>{setCheckout(null);buying('')}}>Voltar aos planos</button></div>
        </section>}
        <div className="nc-plans">{s.plans.map((plan,i)=>{
          const Icon=[Play,Star,Crown][i]||Star;
          return <article key={plan.code} data-plan={plan.code} style={{animationDelay:i*75+'ms'}}>
          <div className="nc-tier"><Icon size={25}/><h4>{plan.code}</h4></div>
          <span><Clock size={16}/> {plan.days} dias de acesso</span>
          <strong>{price(plan.cents)}</strong>
          <span>{price(plan.cents/plan.days)} por dia em média</span>
          <div className="nc-perk"><Check size={17}/> Acesso completo</div>
          {s.sales&&<button className="primary-btn" aria-label={(user?'Pagar com Mercado Pago · ':'Entrar para comprar · ')+plan.code} disabled={!!pending} onClick={()=>buy(plan.code)}>{pending===plan.code?(checkout?'Aguardando pagamento':'Abrindo…'):user?'Escolher '+plan.code:'Entrar para comprar'}<ArrowRight size={18}/></button>}
        </article>})}</div>
        <p>Renovações somam dias ao prazo restante. Sem cobrança automática.</p>
        {!s.sales&&<strong className="nc-pause">Vendas ainda não abertas. Nenhum pagamento é necessário agora.</strong>}
      </>}
    </section>
    {s.manager&&<><Analytics/><VipAdmin/><ReleaseAdmin/><SourceManager/></>}
  </div>
}
