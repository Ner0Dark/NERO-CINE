import React,{useEffect,useRef,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {Download,RefreshCw} from 'lucide-react';
import {identify,names,notice,compare,releaseHistory} from './updates.js';
import {supabase} from './supabase';
import './updates.css';

const client=identify(navigator.userAgent,location.search);
const url='https://nero-cine.onrender.com/downloads/';
async function load(){
  const [res,history]=await Promise.all([fetch('/pacotes/versoes.json',{cache:'no-store'}),supabase.rpc('nero_releases')]);
  if(!res.ok||history.error||!Array.isArray(history.data))throw Error();
  const releases=await res.json();
  return {releases,history:releaseHistory(releases,history.data)};
}
const sleepKey=r=>'nero:later:'+r.platform+':'+r.version;

export function UpdateGate({children}){
  const [item,set]=useState(null);
  useEffect(()=>{
    if(!client||!supabase)return;
    let active=true,seq=0;
    async function check(){
      if(document.hidden)return;
      const id=++seq;
      try{
        const {releases,history}=await load();
        if(!active||id!==seq)return;
        const release=notice(client,releases,history);
        if(release&&!release.required){
          try{if(Number(localStorage.getItem(sleepKey(release)))>Date.now()){set(null);return}}catch{}
        }
        set(release);
      }catch{ /* Uma falha de rede não bloqueia o catálogo. */ }
    }
    check();
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
    return ()=>{active=false;document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check)};
  },[]);
  function later(){
    if(item.required)return;
    try{localStorage.setItem(sleepKey(item),String(Date.now()+86400000))}catch{}
    set(null);
  }
  return <>{!item?.required&&children}{item&&<UpdateDialog item={item} later={later}/>}</>;
}

function UpdateDialog({item,later}){
  const pane=useRef(null);
  const [instructions,expand]=useState(!client.version||item.platform==='webOS');
  const direct=client.version&&item.platform!=='webOS';
  useEffect(()=>{
    const el=pane.current,previous=document.activeElement;
    const buttons=()=>Array.from(el.querySelectorAll('a,button'));
    function focus(){buttons()[0]?.focus({preventScroll:true})}
    function guard(e){if(!el.contains(e.target))focus()}
    function key(e){
      const list=buttons();
      if(['Tab','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){
        const dir=e.shiftKey||['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
        list[(list.indexOf(document.activeElement)+dir+list.length)%list.length]?.focus();e.preventDefault();
      }else if(['Escape','Backspace','BrowserBack','GoBack'].includes(e.key)||[461,10009].includes(e.keyCode)){
        e.preventDefault();if(!item.required)later();
      }else if(e.keyCode===23||e.key==='OK'){e.preventDefault();document.activeElement?.click()}
      e.stopImmediatePropagation();
    }
    focus();window.addEventListener('keydown',key,true);document.addEventListener('focusin',guard,true);
    return ()=>{window.removeEventListener('keydown',key,true);document.removeEventListener('focusin',guard,true);if(previous?.isConnected)previous.focus({preventScroll:true})};
  },[item]);
  return <div className="release-layer"><section ref={pane} role="dialog" aria-modal="true" aria-labelledby="release-heading">
    <strong>NERO CINE · {names[item.platform]}</strong>
    <h2 id="release-heading">{item.required?'Atualização necessária':'Nova versão disponível'}</h2>
    <b>{client.version?client.version+' → ':''}{item.version}</b>
    <p>{item.notes}</p>
    {instructions&&<div className="release-help">
      <QRCodeSVG value={url} size={128} marginSize={3} title="Abrir a página de downloads"/>
      <p>{item.platform==='webOS'?'Baixe o IPK pelo computador e atualize pelo Developer Mode.':item.platform==='windows'?'Baixe o ZIP, feche o aplicativo e extraia a nova pasta.':'Abra o APK para confirmar a atualização. Use o mesmo tipo de aplicativo.'}
      <br/>nero-cine.onrender.com/downloads/</p>
    </div>}
    <div className="release-actions">
      {direct&&<a className="primary-btn" href={'/pacotes/'+item.file} download={item.file} onClick={()=>expand(true)}><Download size={18}/> Atualizar agora</a>}
      {!item.required&&<button className="secondary-btn" onClick={later}>Mais tarde</button>}
      {item.required&&<button className="secondary-btn" onClick={()=>location.reload()}>Verificar novamente</button>}
    </div>
  </section></div>
}

export function ReleaseHistory({platform}){
  const [rows,set]=useState(null);
  useEffect(()=>{let active=true;if(supabase)load().then(({history})=>{if(active)set(history)}).catch(()=>{});return ()=>{active=false}},[]);
  const list=rows?.filter(x=>!platform||x.platform===platform).sort((a,b)=>compare(b.version,a.version));
  if(!list?.length)return null;
  return <details className="release-history"><summary>Histórico de versões</summary>
    {list.map(x=><p key={x.platform+x.version}><b>{names[x.platform]} · {x.version}</b><br/>{x.notes}</p>)}
  </details>
}

export function ReleaseAdmin(){
  const [data,set]=useState(null),[p,choose]=useState('android'),[mode,policy]=useState('optional'),[notes,edit]=useState(''),[busy,lock]=useState(false),[message,say]=useState('');
  function select(id,records){
    const entry=records.history.find(x=>x.platform===id&&x.version===records.releases[id].version);
    choose(id);policy(entry?.policy||'optional');edit(entry?.notes||'');say('');
  }
  async function read(){
    try{const d=await load();set(d);select(p,d)}catch{say('Não foi possível consultar as versões.')}
  }
  useEffect(()=>{read()},[]);
  async function save(e){
    e.preventDefault();
    if(busy||!notes.trim())return;
    const v=data.releases[p].version;
    if(mode==='required'&&!window.confirm('Exigir a versão '+v+' para continuar em '+names[p]+'?'))return;
    lock(true);
    try{
      const fresh=await load();
      if(fresh.releases[p].version!==v){await read();say('O pacote mudou. Confira a nova versão.');return}
      const {error}=await supabase.rpc('nero_set_release',{p,v,m:mode,n:notes.trim()});
      if(error)throw error;
      set(await load());say('Aviso salvo para '+names[p]+'.');
    }catch{say('Não foi possível confirmar a alteração. Consulte a versão novamente.')}finally{lock(false)}
  }
  return <section className="nc-vip releases"><h3><RefreshCw size={19}/> Atualizações dos aplicativos</h3>
    {data?<form onSubmit={save}><fieldset disabled={busy}>
      <label>Plataforma<select value={p} onChange={e=>select(e.target.value,data)}>{Object.entries(names).map(([id,name])=><option value={id} key={id}>{name} · {data.releases[id].version}</option>)}</select></label>
      <label>Aviso<select value={mode} onChange={e=>policy(e.target.value)}><option value="optional">Opcional</option><option value="required">Obrigatório</option><option value="paused">Pausado</option></select></label>
      <label>Novidades<textarea value={notes} maxLength={600} required rows={3} onChange={e=>edit(e.target.value)}/></label>
      <p>O aviso vale para o pacote publicado. Versões antigas sem identificação recebem apenas orientação opcional. Pausar mantém o download disponível.</p>
      <button type="submit" className="primary-btn" disabled={!notes.trim()}>Salvar aviso</button>
    </fieldset></form>:<button onClick={read}>Consultar versões</button>}
    <p role="status">{message}</p>{data&&<ReleaseHistory key={p+data.history[0]?.changed} platform={p}/>}
  </section>
}
