import {createPortal} from 'react-dom';
import React, { useEffect, useState } from 'react';
import { Download, X, CheckCircle } from 'lucide-react';

function detectPlatform() {
  var ua = (window.navigator && window.navigator.userAgent) || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  var isTV = /web0s|webos|tizen|smarttv|smart-tv|hbbtv/i.test(ua) || Boolean(window.PalmSystem);
  return { isIOS: isIOS, isAndroid: isAndroid, isTV: isTV };
}

function isStandalone() {
  var displayMode = false;
  try { displayMode = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches; } catch (_) {}
  return Boolean(displayMode || window.navigator.standalone === true);
}

export function InstallApp() {
  var [platform, setPlatform] = useState({ isIOS: false, isAndroid: false, isTV: false });
  var [visible, setVisible] = useState(false);
  var [helpOpen, setHelpOpen] = useState(false);
  var [deferredPrompt, setDeferredPrompt] = useState(null);
  var [installed, setInstalled] = useState(false);
  var [status, setStatus] = useState('');

  useEffect(function () {
    var detected = detectPlatform();
    setPlatform(detected);
    var supportsWebInstall = typeof navigator.install === 'function'
      || (typeof Navigator !== 'undefined' && typeof Navigator.prototype.install === 'function');
    // iOS uses the system Share > Add to Home Screen flow. Other platforms
    // show our button only when a browser install API/prompt is actually available.
    setVisible(!detected.isTV && !isStandalone() && (detected.isIOS || supportsWebInstall));

    function onBeforeInstallPrompt(event) {
      // Mantém o controle do fluxo para abrir o prompt somente após o toque do usuário.
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      setDeferredPrompt(event);
      setVisible(!detected.isTV && !isStandalone());
    }

    function onAppInstalled() {
      setInstalled(true);
      setVisible(false);
      setHelpOpen(false);
      setDeferredPrompt(null);
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return function () {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function handleInstall() {
    // Prefer the modern Web Install API when the browser exposes it.
    // This call must happen directly in the click handler to retain user activation.
    if (typeof navigator.install === 'function') {
      try {
        await navigator.install();
        setStatus('O Nero Cine foi instalado ou aberto como aplicativo.');
        setInstalled(true);
        setVisible(false);
      } catch (error) {
        if (error && error.name !== 'AbortError') console.warn('Falha ao instalar o Nero Cine:', error);
        setStatus(error && error.name === 'AbortError' ? 'A instalação foi cancelada ou não está disponível neste navegador.' : 'Não foi possível iniciar a instalação.');
        if (platform.isIOS) setHelpOpen(true);
      }
      return;
    }

    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      setDeferredPrompt(null);
      try {
        await promptEvent.prompt();
        var choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setStatus('Instalação confirmada. O Nero Cine aparecerá na lista de aplicativos.');
          setInstalled(true);
          setVisible(false);
        } else {
          setStatus('Instalação cancelada. Você também pode usar o menu do navegador.');
          setVisible(false);
          setHelpOpen(true);
        }
      } catch (_) {
        setHelpOpen(true);
      }
      return;
    }
    setHelpOpen(true);
  }

  if ((!visible && !helpOpen) || installed) return null;

  var title = 'Instalar NERO CINE';
  var steps = [];
  if (platform.isIOS) {
    steps = [
      'Abra o endereço do Nero Cine no Safari.',
      'Toque em Compartilhar.',
      'Escolha “Adicionar à Tela de Início”.',
      'Ative “Abrir como App”, caso essa opção apareça, e toque em Adicionar.'
    ];
  } else if (platform.isAndroid) {
    steps = [
      'No Chrome, toque no menu de três pontos (⋮).',
      'Escolha “Instalar app” ou “Adicionar à tela inicial”.',
      'Confirme a instalação. O ícone do Nero Cine aparecerá na tela inicial.'
    ];
  } else {
    steps = [
      'No Chrome, procure o ícone de instalação na barra de endereço; ou abra o menu (⋮).',
      'Escolha “Instalar NERO CINE” ou “Salvar e compartilhar” → “Instalar página como app”.',
      'Confirme em Instalar. O Nero Cine abrirá em uma janela própria.'
    ];
  }

  return <>
    {visible && createPortal(<button type="button" className="install-app-trigger" onClick={handleInstall} aria-label="Instalar NERO CINE">
      <Download size={16} aria-hidden="true" />
      <span>Instalar app</span>
    </button>,document.getElementById('install-slot') || document.body)}

    {helpOpen && <div className="pwa-help-backdrop" role="presentation" onClick={function () { setHelpOpen(false); }}>
      <section className="pwa-help-dialog" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title" onClick={function (event) { event.stopPropagation(); }}>
        <button type="button" className="pwa-help-close" onClick={function () { setHelpOpen(false); }} aria-label="Fechar instruções"><X size={19}/></button>
        <div className="pwa-help-icon"><Download size={22}/></div>
        <h2 id="pwa-help-title">{title}</h2>
        <p className="pwa-help-intro">Adicione o Nero Cine ao seu dispositivo para abrir em uma janela própria, com ícone na tela inicial.</p>
        <ol>{steps.map(function (step, index) { return <li key={index}>{step}</li>; })}</ol>
        {status && <p className="pwa-help-status"><CheckCircle size={15}/>{status}</p>}
        <p className="pwa-help-note">A instalação cria um atalho do aplicativo web. O catálogo e os vídeos continuam precisando de conexão com a internet.</p>
        <button type="button" className="primary-btn pwa-help-done" onClick={function () { setHelpOpen(false); }}>Entendi</button>
      </section>
    </div>}
  </>;
}
