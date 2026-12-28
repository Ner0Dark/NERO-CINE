import React,{useEffect,useState} from 'react';
import {ArrowLeft,Download,Smartphone,Monitor,Tv,ArrowUpRight} from 'lucide-react';
import {ReleaseHistory} from './Updates.jsx';
import {InstallApp} from './InstallApp';
import './downloads.css';

const platforms={
  android:['Android','Celulares e tablets • Android 7 ou superior','APK','Abra o APK no Android e confirme a instalação. Se já tiver o Nero Cine, escolha Atualizar. Esta versão usa uma assinatura de teste.'],
  windows:['Windows','Computadores • Windows x64','ZIP','Feche o Nero Cine. Extraia o ZIP em uma pasta e abra NeroCine.exe com as DLLs ao lado. Requer o WebView2 Runtime. Versão de teste sem assinatura comercial.'],
  androidTV:['Android TV e Google TV','TVs e dispositivos com Android 7 ou superior','APK','Transfira o APK para a TV e abra-o com o gerenciador de arquivos. Confirme a instalação ou atualização. Versão de teste para TV com assinatura própria.'],
  webOS:['LG webOS','Instalação pelo computador • Developer Mode','IPK','O IPK é para testes. Com a TV pareada no Developer Mode, instale o arquivo pelo webOS CLI no computador. A instalação depende da sessão de desenvolvedor.']
};

function Package({id,release}){
  const [name,description,format,help]=platforms[id];
  return <article className="dl-item">
    <div className="dl-copy"><h3>{name}</h3><p>{description}</p>
      <small>Versão {release.version} · {(release.bytes/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})} KB</small>
    </div>
    <a className="dl-button" href={'/pacotes/'+release.file} download={release.file} aria-label={'Baixar '+format+' para '+name}><Download size={17}/> Baixar {format}</a>
    <details><summary>Como instalar</summary><p>{help}</p>
      <small>SHA-256</small><code>{release.sha256}</code>
    </details>
  </article>
}
export default function Downloads(){
  const [releases,setReleases]=useState();
  useEffect(()=>{
    document.title='Baixar aplicativos · Nero Cine';
    let active=true;
    fetch('/pacotes/versoes.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
      if(!Object.keys(platforms).every(id=>data[id]?.file))throw Error();
      if(active)setReleases(data);
    }).catch(()=>{if(active)setReleases(null)});
    return ()=>{active=false};
  },[]);
  return <main className="dl-page">
    <header><a href="/" className="brand"><span className="brand-mark">N</span><span>NERO<span className="brand-light">CINE</span></span></a>
      <a href="/" className="dl-home"><ArrowLeft size={16}/> Início</a></header>
    <div className="dl-intro"><span>APLICATIVOS • VERSÕES DE TESTE</span>
      <h1>Leve o Nero Cine com você</h1>
      <p>Escolha o sistema do seu dispositivo. Todos os aplicativos precisam de internet.</p>
    </div>
    {releases===undefined?<p role="status">Consultando versões…</p>:!releases?<p role="alert">Não foi possível consultar as versões. <a href="/downloads/">Tentar novamente</a></p>:<>
      <div className="dl-pair">{[['android',Smartphone,'Celular'],['windows',Monitor,'Computador']].map(([id,Icon,label])=>
        <section key={id}><h2><Icon/> {label}</h2><Package id={id} release={releases[id]}/></section>)}</div>
      <section className="dl-tv"><h2><Tv/> Smart TVs</h2>
        <div className="dl-pair"><Package id="androidTV" release={releases.androidTV}/><Package id="webOS" release={releases.webOS}/></div>
        <article className="dl-item"><div className="dl-copy"><h3>Samsung Tizen e outras TVs</h3>
          <p>Em navegadores compatíveis, experimente o modo TV. Ainda não há instalador Samsung disponível.</p>
          <small>nero-cine.onrender.com/?device=tv</small></div>
          <a className="dl-button secondary" href="/?device=tv">Abrir modo TV <ArrowUpRight size={17}/></a></article>
      </section></>}
    <section className="dl-info"><h2>Como atualizar</h2>
      <p>O catálogo e a interface recebem as mudanças ao reabrir o aplicativo. Para atualizar o aplicativo instalado, compare a versão do seu dispositivo com a desta página e baixe o novo pacote do mesmo sistema.</p>
      <p>No iPhone e no iPad, abra o Nero Cine no Safari e use Compartilhar → Adicionar à Tela de Início.</p>
      <ReleaseHistory/><div id="install-slot"/><InstallApp/>
    </section>
  </main>
}
