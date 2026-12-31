import React,{useEffect,useRef,useState} from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MonitorPlay, Smartphone, CheckCircle, X, RefreshCw } from 'lucide-react';
import { supabase } from '../supabase';
import './pairing.css';

const home='https://nero-cine.onrender.com/';
export const isTV = /web0s|webos|tizen|smart-tv|smarttv|android tv|googletv|aftb|NeroTV/i.test(navigator.userAgent)
  || Boolean(window.PalmSystem) || new URLSearchParams(location.search).get('device')==='tv';
export function scanId() {
  const match=location.hash.match(/^#tv=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
  const pair=new URLSearchParams(location.search).get('pair')||'';
  return match?.[1] || (/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(pair)?pair:'');
}
function Frame({children,onClose}) {
  const pane=useRef(null);
  useEffect(()=>{
    const before=document.activeElement;
    pane.current.querySelector('input,button[data-first]')?.focus();
    function key(e) {
      if (['Escape','BrowserBack','GoBack','Back'].includes(e.key) || [461,10009].includes(e.keyCode)) {
        e.preventDefault();onClose();
      }
      if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Tab'].includes(e.key)) return;
      const nodes=Array.from(pane.current.querySelectorAll('input,button:not(:disabled)'));
      const delta=e.shiftKey||['ArrowUp','ArrowLeft'].includes(e.key)?-1:1;
      e.preventDefault();nodes[(nodes.indexOf(document.activeElement)+nodes.length+delta)%nodes.length]?.focus();
    }
    window.addEventListener('keydown',key);
    return ()=>{window.removeEventListener('keydown',key);if(before?.isConnected)before.focus();};
  },[]);
  return <main className="pair-bg"><section ref={pane} className="pair-card" aria-label="Conectar televisão">
    <header><span className="brand-mark">N</span><b>NERO<span>CINE</span></b>
      <button type="button" onClick={onClose} aria-label="Fechar conexão"><X size={20}/></button>
    </header>{children}</section></main>;
}
export function TvSignIn({onClose,onPassword}) {
  const [linkVisible,toggleLink] = useState(false);
  const [attempt,restart]=useState(0);
  const [request,show]=useState(null);
  const [message,status]=useState('');
  const [left,tick]=useState(180);
  const [ended,finish]=useState(false);
  useEffect(()=>{
    let active=true,timeout,clock,params,deadline,redeeming=false;
    toggleLink(false);show(null);tick(180);status('Gerando QR Code…');finish(false);
    const cancel=()=>{if(params) supabase.rpc('nero_tv_status',{...params,cancel_request:true}).then(()=>{});};
    function expire(msg) {
      if (!active) return;
      clearInterval(clock);clearTimeout(timeout);finish(true);show(null);status(msg);
    }
    async function poll(){
      if (!active || Date.now()>=deadline) return;
      try {
        const {data,error}=await supabase.rpc('nero_tv_status',params);
        if (!active || Date.now()>=deadline) return;
        if (error) throw error;
        if (data==='expired') return expire('Código encerrado. Gere outro para continuar.');
        if (data==='approved') {
          redeeming=true;clearInterval(clock); show(null);status('Autorização recebida. Entrando…');
          const result=await supabase.functions.invoke('tv-session',{body:params});
          if (!active) return;
          if (result.error || !result.data?.token_hash) return expire('Não foi possível concluir. Gere outro código ou use sua senha.');
          // A função já consumiu a solicitação. Após o login, o cancelamento anônimo não se aplica.
          params=null;
          const verified=await supabase.auth.verifyOtp({type:'email',token_hash:result.data.token_hash});
          if (verified.error) expire('A autorização venceu. Gere um novo código.');
          return;
        }
        status('Aguardando confirmação no celular');
      } catch { if(redeeming)return expire('Conexão interrompida. Gere outro código.'); if (active) status('Reconectando…'); }
      if (active) timeout=setTimeout(poll,3000);
    }
    async function begin(){
      try {
        const {data,error}=await supabase.rpc('nero_tv_begin');
        if (error || !data?.secret) throw Error();
        params={request_id:data.id,secret:data.secret};
        if (!active) { cancel();return; }
        deadline=Date.now()+180000;
        show({id:data.id,pin:data.pin});status('Aguardando confirmação no celular');
        clock=setInterval(()=>{
          const n=Math.max(0,Math.ceil((deadline-Date.now())/1000));
          tick(n);if(!n)expire('O código expirou. Gere outro para continuar.');
        },1000);
        timeout=setTimeout(poll,3000);
      } catch { expire('Conexão indisponível. Verifique a rede ou use sua senha.'); }
    }
    begin();
    return ()=>{active=false;clearInterval(clock);clearTimeout(timeout);cancel();};
  },[attempt]);
  return <Frame onClose={onClose}><div className="pair-columns">
    <section><div className="pair-tag"><Smartphone size={16}/> SMART TV</div>
    <h1>Entre pelo celular</h1>
    <ol><li>Aponte a câmera para o QR Code.</li><li>Entre no Nero Cine pelo celular.</li><li>Digite estes seis números e autorize a TV.</li></ol>
    {request && <div className="pair-number" aria-label="Código de confirmação">{request.pin.slice(0,3)} {request.pin.slice(3)}</div>}
    <div role="status" className="pair-status">{message}</div>
    <div className="pair-actions"><button data-first type="button" className={ended?'primary-btn':'secondary-btn'} onClick={()=>restart(n=>n+1)}><RefreshCw size={15}/>Novo código</button>
    <button type="button" className="secondary-btn" onClick={onPassword}>Usar senha</button></div>
    {!isTV && request && <><button type="button" className="pair-link" onClick={()=>toggleLink(!linkVisible)}>{linkVisible?'Ocultar link':'Mostrar link para abrir no navegador'}</button>
      {linkVisible && <input readOnly className="pair-address" aria-label="Endereço de conexão" value={home+'#tv='+request.id} onFocus={e=>e.target.select()}/>}</>}
    </section>
    {request && <aside><QRCodeSVG value={home+'#tv='+request.id} size={280} level="M" marginSize={4} fgColor="#0b0912" title="Escaneie para entrar no Nero Cine"/>
      <p>Válido por {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</p></aside>}
  </div></Frame>;
}

export function AuthorizeTV({id,user,onClose}) {
  const [pin,setPin]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,success]=useState(false);
  const [message,status]=useState('');
  async function approve(e){
    e.preventDefault();
    if (busy || !/^\d{6}$/.test(pin)) return;
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc('nero_tv_approve',{request_id:id,digits:pin});
      if (error) throw error;
      if (data==='approved') success(true);
      else status(data==='invalid'?'Os números não conferem. Veja o código na TV.':data==='restricted'?'Use o login com senha diretamente na televisão.':'Código expirado ou já usado. Gere outro na TV.');
    } catch {status('Erro de conexão. Tente outra vez.');}
    finally {setBusy(false);}
  }
  return <Frame onClose={onClose}><div className="pair-phone">
    <div className="pair-tag"><MonitorPlay size={18}/> SMART TV</div>
    {done ? <><CheckCircle size={42} color="#bb9aff"/><h1>TV autorizada</h1><p>Confira a entrada na televisão. Se a conexão falhar, gere outro QR Code.</p><button className="primary-btn" onClick={onClose}>Concluir</button></> :
    <form onSubmit={approve}><h1>Conectar sua TV</h1><p>Esta TV terá acesso à sua conta <strong>{user.email}</strong> até você sair. Só autorize um aparelho que está à sua frente.</p>
    <label htmlFor="tv-pin">Código de seis dígitos da TV</label>
    <input id="tv-pin" value={pin} autoComplete="off" inputMode="numeric" placeholder="000000" maxLength={6} required pattern="[0-9]{6}" onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/>
    {message && <p role="alert">{message}</p>}
    <button className="primary-btn" disabled={busy||pin.length!==6}>{busy?'Autorizando…':'Autorizar esta TV'}</button>
    <button className="secondary-btn" type="button" onClick={onClose}>Cancelar</button></form>}
    </div></Frame>;
}
