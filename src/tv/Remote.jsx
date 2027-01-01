import {createRemoteSeek} from './remoteSeek';
import React,{useEffect,useRef,useState} from 'react';
import {Search,User,Radio,Grid,MousePointer2,Move,Mouse,CornerUpLeft, X, HelpCircle, CheckCircle} from 'lucide-react';

const main=[['home','Início'],['movies','Filmes'],['series','Séries'],['neroTv','Nero TV'],['favorites','Minha lista']];
const tips=[
  [MousePointer2,'Aponte e clique','Mova o controle para exibir o ponteiro. Clique com a rodinha para selecionar.'],
  [Mouse,'Gire a rodinha','Sobre as capas, avance ou volte na fileira. Fora delas, role a página.'],
  [Move,'Use as setas','Mova o destaque entre títulos e menus. Em uma busca, pressione ↓ para ir aos resultados.'],
  [CheckCircle,'Confirme com OK','Abra um título ou escolha o botão em destaque.'],
  [CornerUpLeft,'Voltar','Feche o painel atual ou volte ao início. Dentro de um player externo, os comandos podem variar.']
];
export function RemoteHeader({section,go,categories,profile,user,login,admin,manager,query,search,releases}){
 const [panel,setPanel]=useState('');
 const [finding,setFinding]=useState(false);
 const trigger=useRef(null);
 const input=useRef(null);
 const layer=useRef(null);
 const extra=[...Object.entries(categories).map(([k,c])=>[k,c[0]]),['continue','Continuar assistindo'],['history','Histórico'],['collections','Coleções'],['discover','Para você'],['releases','Lançamentos'],['wrapped','Nero Wrapped'],['cineparty','CineParty']];
 if(manager)extra.push(['plans','Planos e VIP']);
 if(admin)extra.push(['admin','Administração']);
 function close(restore=true){
   setPanel('');
   if(restore && trigger.current)trigger.current.focus();
 }
 function navigate(id){
   close(false);setFinding(id==='search');
   if(id==='releases')releases();else go(id);
   requestAnimationFrame(()=>{
     const el=document.querySelector('.tv-head [aria-current="page"]') || document.querySelector('.tv-head .tv-more');
     el?.focus({preventScroll:true});
   });
 }
 useEffect(()=>{
   if(!panel)return;
   const prev=document.body.style.overflow;
   document.body.style.overflow='hidden';
   layer.current.querySelector('.tv-choices button,button.tv-dismiss')?.focus();
   const back=e=>{
     if(['Escape','Back','GoBack','BrowserBack','Backspace'].includes(e.key)||[461,10009].includes(e.keyCode)){
       e.preventDefault();e.stopPropagation();close();
     }
   };
   window.addEventListener('keydown',back,true);
   return ()=>{window.removeEventListener('keydown',back,true);document.body.style.overflow=prev;};
 },[panel]);
 useEffect(()=>{if(section!=='search')setFinding(false)},[section]);
 function open(e,name){trigger.current=e.currentTarget;setPanel(name);}
 function results(){
   const item=document.querySelector('.content .poster-button,.content button:not(:disabled)');
   if(item){item.focus();item.scrollIntoView({block:'center'});}
 }
 return <>
   <header className="tv-head">
     <button className="tv-logo" onClick={()=>navigate('home')} aria-label="Nero Cine, início"><span className="brand-mark">N</span>NERO<b>CINE</b></button>
     <nav aria-label="Navegação da televisão">
       {main.map(([id,label])=><button key={id} onClick={()=>navigate(id)} aria-current={section===id?'page':undefined}>{id==='neroTv'&&<Radio/>}{label}</button>)}
       <button className="tv-more" aria-current={extra.some(([id])=>section===id)?'page':undefined} onClick={e=>open(e,'Explorar')}><Grid/>Explorar</button>
     </nav>
     <button aria-label="Buscar" aria-current={section==='search'?'page':undefined} onClick={()=>{if(!finding){go('search');setFinding(true)}requestAnimationFrame(()=>input.current?.focus())}}><Search/></button>
     <button aria-label="Ajuda do Smart Magic" onClick={e=>open(e,'Smart Magic')}><HelpCircle/></button>
     <button className="tv-user" aria-label={user?'Meu perfil':'Entrar'} aria-current={section==='profile'?'page':undefined} onClick={()=>user?navigate('profile'):login()}>{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:<User/>}{!user&&'Entrar'}</button>
   </header>
   {finding&&section==='search'&&<div className="tv-find"><Search/><input ref={input} type="search" placeholder="Buscar filmes, séries, TMDB ou IMDb" aria-label="Buscar filmes e séries" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(['ArrowDown','Enter'].includes(e.key)){e.preventDefault();results()}}}/><button onClick={()=>navigate('home')} aria-label="Fechar busca"><X/></button></div>}
   {panel&&<div className="tv-shade" onClick={e=>{if(e.target===e.currentTarget)close()}}>
     <section className="tv-sheet" role="dialog" aria-modal="true" aria-label={panel} ref={layer}>
       <h2>{panel}</h2>
       {panel==='Explorar'?<div className="tv-choices">{extra.map(([id,name])=><button key={id} onClick={()=>navigate(id)}>{name}</button>)}</div>:
       tips.map(([Icon,name,hint])=><div key={name} className="tv-tip"><Icon/><div><b>{name}</b><p>{hint}</p></div></div>)}
       <button className="tv-dismiss" aria-label="Fechar painel" onClick={()=>close()}><X/></button>
     </section>
   </div>}
 </>;
}

export function useMagicRemote(enabled){
 useEffect(()=>{
   if(!enabled)return;
   let last=null;
   function point(e){
     if(!e.target?.closest)return;
     const node=e.target.closest('button:not(:disabled),a[href],.nc-agenda summary,.nc-events article');
     if(!node||node===last)return;
     const modal=document.querySelector('.person-backdrop,.modal-backdrop');
     if(modal&&!node.closest('.modal-backdrop,.person-backdrop'))return;
     last=node;
     if(document.querySelector('.tv-sheet')&&!node.closest('.tv-sheet'))return;
     if(document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;
     node.focus({preventScroll:true});
   }
   function arrows(){last=null}
   function wheel(e){
     if(!e.target?.closest||e.defaultPrevented||e.ctrlKey||e.target.closest('input,select,textarea,video'))return;
     const track=e.target.closest('.track,.season-strip,.franchise-row,.nero-tv-categories,.nc-tabs,.nc-events,.live-guide-strip');
     if(!track||track.scrollWidth<=track.clientWidth+2)return;
     const delta=e.deltaY||e.deltaX||-e.wheelDelta;
     if(!delta)return;
     const direction=delta>0?1:-1;
     const first=track.firstElementChild;
     const step=first?.nextElementSibling?first.nextElementSibling.offsetLeft-first.offsetLeft:track.clientWidth/3;
     const old=track.scrollLeft;
     track.scrollLeft+=direction*Math.max(80,step);
     if(old!==track.scrollLeft){
       e.preventDefault();last=null;
       const target=document.elementFromPoint(e.clientX,e.clientY);
       if(track.contains(target))point({target});
     }
   }
   const seek=createRemoteSeek();
   function cancelSeek(){seek.cancel()}
   function movieKeys(e){
     if(e.defaultPrevented||e.target?.matches?.('input,select,textarea'))return;
     const full=document.fullscreenElement||document.webkitFullscreenElement;
     const movie=document.querySelector('.detail-modal .player-section .video-frame.up video');
     if(movie && (full===movie||full?.contains(movie)||movie.webkitDisplayingFullscreen)
         && seek.handle(e,movie))arrows();
   }
   function keys(e){
     arrows();
     if(e.repeat||e.defaultPrevented||e.target?.matches?.('input,select,textarea'))return;
     if(![415,19,413,412,417,10252].includes(e.keyCode))return;
     const v=document.querySelector('.detail-modal video,.nero-tv-screen video');
     if(!v)return;
     e.preventDefault();
     if(e.keyCode===415 || (e.keyCode===10252&&v.paused))v.play().catch(()=>{});
     else if([19,413,10252].includes(e.keyCode))v.pause();
     else if(Number.isFinite(v.duration))v.currentTime=Math.min(v.duration,Math.max(0,v.currentTime+(e.keyCode===412?-10:10)));
   }
   const scrollEvent='onwheel' in document?'wheel':'mousewheel';
   document.addEventListener('mousemove',point);
   document.addEventListener('cursorStateChange',arrows);
   document.addEventListener(scrollEvent,wheel,{passive:false});
   document.addEventListener('keydown',movieKeys,true);
   document.addEventListener('keydown',keys);
   const cancelEvents=['mousedown','pointerdown','seeking','emptied','fullscreenchange','webkitfullscreenchange'];
   cancelEvents.forEach(name=>document.addEventListener(name,cancelSeek,true));
   return ()=>{
     document.removeEventListener('mousemove',point);
     document.removeEventListener('cursorStateChange',arrows);
     document.removeEventListener(scrollEvent,wheel);
     document.removeEventListener('keydown',movieKeys,true);
     document.removeEventListener('keydown',keys);
     cancelEvents.forEach(name=>document.removeEventListener(name,cancelSeek,true));
     cancelSeek();
   };
 },[enabled]);
}
