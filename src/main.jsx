import {SourceSettings} from './SourceManager';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {UpdateGate} from './Updates.jsx';
import App from './App.jsx';
import './tv/screen.css';
import './hub.css';
import './explore.css';
import './cinema.css';
import './playback-layout.css';
import {Signature} from './Signature.jsx';

class Guard extends React.Component {
  state = {};
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <pre className="crash">Erro no NERO CINE: {String(this.state.error)}{'\n\n'}
      <button onClick={() => { window.location.reload(); }}>Recarregar sem apagar dados</button></pre>;
  }
}
const downloads=location.pathname.replace(/\/+$/,'')==='/downloads'||new URLSearchParams(location.search).has('downloads');
const Downloads=React.lazy(()=>import('./Downloads'));
createRoot(document.getElementById('root')).render(<Guard>
  {downloads?<React.Suspense fallback={<div className="empty">Aplicativos Nero Cine</div>}><Downloads/></React.Suspense>
    :<SourceSettings><UpdateGate><App /></UpdateGate>{!window.neroVideoIntro&&<Signature />}</SourceSettings>}
</Guard>);


// Registra o service worker apenas na versão publicada. O cache cobre o app shell
// e os assets compilados; chamadas TMDB e streams externos continuam online.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/service-worker.js', { scope: '/' })
      .then(function (registration) {
        if (registration && typeof registration.update === 'function') {
          registration.update().catch(function () {});
        }
      })
      .catch(function (error) {
        // Falha no registro não deve impedir a abertura do Nero Cine.
        if (import.meta.env.DEV) console.warn('PWA indisponível:', error);
      });
  });
}
