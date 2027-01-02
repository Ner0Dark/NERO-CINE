import {smartBuffer} from './smartBuffer';
import {createPlaybackMonitor,canSaveProgress} from './mediaRecovery';
import {LocalCaptions} from './Captions';
import {directFormat} from './direct';
import {StreamQuality} from './StreamQuality';
import React, { useEffect, useRef, useState } from 'react';
import { Cast, PictureInPicture2 } from 'lucide-react';

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
// Upscale espacial por interpolação bicúbica e nitidez limitada pelo contraste local.
// É processamento no navegador, não IA nem recuperação de detalhes inexistentes na fonte.
const FS = `precision highp float;uniform sampler2D t;uniform vec2 s;varying vec2 v;
vec4 w(float x){float x2=x*x,x3=x2*x;return .5*vec4(-x3+2.*x2-x,3.*x3-5.*x2+2.,-3.*x3+4.*x2+x,x3-x2);}
void main(){vec2 p=v*s-.5,f=fract(p),b=floor(p)-.5;vec4 x=w(f.x),y=w(f.y);vec3 c=vec3(0.);
for(int j=0;j<4;j++)for(int i=0;i<4;i++)c+=texture2D(t,(b+vec2(i,j))/s).rgb*x[i]*y[j];
vec2 d=1./s;vec3 a=texture2D(t,v+vec2(d.x,0.)).rgb,e=texture2D(t,v-vec2(d.x,0.)).rgb,g=texture2D(t,v+vec2(0.,d.y)).rgb,h=texture2D(t,v-vec2(0.,d.y)).rgb;
vec3 lo=min(c,min(min(a,e),min(g,h))),hi=max(c,max(max(a,e),max(g,h)));
gl_FragColor=vec4(clamp(c+(4.*c-a-e-g-h)*.3,lo,hi),1.);}`;

function getOutputSize(sourceSize, quality) {
  if (!sourceSize || quality === 'original') return [0, 0];
  const [width, height] = sourceSize;
  const longEdge = quality === '4k' ? 3840 : 1920;
  const shortEdge = quality === '4k' ? 2160 : 1080;
  const scale = Math.min(longEdge / Math.max(width, height), shortEdge / Math.min(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

export function Player({ src, nativeMedia=false, resumeOnMount=false, startupMs=15000, onIntent, onSourceFailure, onSourceReady, initialTime = 0, onProgress, onEnded, onPlaybackEvent, remoteCommand }) {
  const box = useRef(null);
  const video = useRef(null);
  const canvas = useRef(null);
  const [engine,setEngine]=useState(null);
  const [nativeOnly,setNativeOnly]=useState(nativeMedia);
  const failure=useRef(onSourceFailure);
  failure.current=onSourceFailure;
  const buffer=useRef(null);
  useEffect(()=>{
    const el=video.current;
    if(!el)return;
    const controller=smartBuffer(el);
    buffer.current=controller;
    return ()=>{controller.dispose();buffer.current=null};
  },[src]);
  const intent=useRef(onIntent);
  intent.current=onIntent;
  useEffect(()=>{
    const el=video.current;
    if(!el || !intent.current)return;
    const start=()=>intent.current?.(true);
    const pause=()=>{if(!buffer.current?.holding() && !el.error && el.currentTime>0)intent.current?.(false)};
    el.addEventListener('play',start);
    el.addEventListener('pause',pause);
    if(resumeOnMount)el.play().catch(()=>{});
    return ()=>{
      el.removeEventListener('play',start);
      el.removeEventListener('pause',pause);
      if(el.isConnected)return;
      el.pause();
      el.removeAttribute('src');
      el.load();
    };
  },[src]);
  const hls=directFormat(src)==='hls';
  useEffect(()=>{
    if (!hls) return;
    const media=video.current;
    let disposed=false, instance;
    let nativeAttempt=false, recovered=false;
    function nativeOrError() {
      if (disposed) return;
      if(nativeAttempt)return;
      nativeAttempt=true;
      instance?.destroy();instance=null;
      setEngine(null);
      if (media.canPlayType('application/vnd.apple.mpegurl')) media.src=src;
      else if(failure.current)failure.current();
      else setErro('Este aparelho não conseguiu abrir o HLS. Tente outra fonte.');
    }
    import('hls.js').then(({default:Hls})=>{
      if (disposed) return;
      if (!Hls.isSupported()) return nativeOrError();
      instance=new Hls({enableWorker:false, maxBufferLength:60, maxMaxBufferLength:90, backBufferLength:30, audioPreference:{lang:'pt-BR'}, subtitlePreference:{lang:'pt-BR'}});
      instance.on(Hls.Events.MANIFEST_PARSED,()=>{if(!disposed) setEngine(instance);});
      instance.on(Hls.Events.ERROR,(_,data)=>{
        if(disposed||!data.fatal||nativeAttempt)return;
        if(!recovered && data.type===Hls.ErrorTypes.MEDIA_ERROR){
          recovered=true;instance.recoverMediaError();return;
        }
        nativeOrError();
      });
      instance.loadSource(src);
      instance.attachMedia(media);
    }).catch(nativeOrError);
    return ()=>{disposed=true;instance?.destroy();};
  },[src,hls]);
  function pref(key, fallback) {
    try {return localStorage.getItem('nero-player-'+key)||fallback;} catch {return fallback;}
  }
  const [quality, setQuality] = useState(()=>pref('quality','original'));
  const [size, setSize] = useState(null);
  const [play, setPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [introEnd,setIntroEnd]=useState(0);
  useEffect(()=>{
    const media=video.current;
    const tracks=media?.textTracks;
    if(!tracks)return;
    function update(){
      let end=0;
      for(const track of Array.from(tracks)){
        if(track.kind!=='chapters')continue;
        if(track.mode==='disabled')track.mode='hidden';
        const intro=Array.from(track.activeCues||[]).find(c=>/^(intro|abertura|opening)\b/i.test(c.text));
        if(intro && intro.endTime<=media.duration)end=intro.endTime;
      }
      setIntroEnd(end);
    }
    media.addEventListener('timeupdate',update);
    return ()=>media.removeEventListener('timeupdate',update);
  },[src]);
  const [erro, setErro] = useState('');

  const [castMessage, setCastMessage] = useState('');
  const [subtitleTracks, setSubtitleTracks] = useState([]);
  const [audioTracks, setAudioTracks] = useState([]);
  const [subtitleChoice, setSubtitleChoice] = useState(() => { try { return localStorage.getItem('nero-subtitle-choice') || 'auto'; } catch (_) { return 'auto'; } });
  const [audioChoice, setAudioChoice] = useState('auto');
  const started = useRef(false);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  useEffect(()=>{
    const element = video.current;
    const checkpoint = ()=>{
      if (started.current && element && canSaveProgress(element,restoredTime.current) && !element.paused)
        progressRef.current?.(element.currentTime,element.duration,true);
    };
    window.addEventListener('pagehide',checkpoint);
    return ()=>{window.removeEventListener('pagehide',checkpoint);checkpoint();};
  },[]);
  useEffect(()=>{
    try {
      localStorage.setItem('nero-player-quality',quality);

    } catch {}
  },[quality]);
  const restoredTime = useRef(false);
  const applyingRemote = useRef(false);
  // Metadata alone does not mean the decoder is advancing.
  useEffect(()=>{
    const el=video.current;
    if(!nativeMedia||!el)return;
    const monitor=createPlaybackMonitor();
    let failed=false;
    function watch(){
      if(failed)return;
      const timeout=intent.current ? (el.videoWidth ? 45000 : startupMs) : 18000;
      const action=monitor(el,performance.now(),document.hidden,timeout);
      if(action==='resume')el.play().catch(()=>{});
      if(action==='fail'){
        failed=true;
        failure.current?.();
      }
    }
    const timer=setInterval(watch,2000);
    const events=['play','waiting','seeking','seeked','pause','ended'];
    for(const name of events)el.addEventListener(name,watch);
    document.addEventListener('visibilitychange',watch);
    return ()=>{
      clearInterval(timer);
      for(const name of events)el.removeEventListener(name,watch);
      document.removeEventListener('visibilitychange',watch);
    };
  },[src,nativeMedia,startupMs]);
  const enhanced = quality !== 'original' && Boolean(size) && !nativeOnly;
  const out = getOutputSize(size, quality);
  const outWidth = out[0];
  const outHeight = out[1];

  useEffect(() => {
    if (!enhanced || !size || !canvas.current) return undefined;
    const gl = canvas.current.getContext('webgl', { preserveDrawingBuffer: false });
    const fail = (message = 'Sua placa de vídeo ou navegador não suporta esta resolução de saída.') => {
      setErro(message);
      setQuality('original');
    };
    if (!gl) {
      fail('WebGL não está disponível neste navegador ou dispositivo.');
      return undefined;
    }

    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (outWidth > maxViewport[0] || outHeight > maxViewport[1] || outWidth > maxTexture || outHeight > maxTexture) {
      fail(`A GPU não suporta a saída ${outWidth}×${outHeight}. Tente 1080p ou Original.`);
      return undefined;
    }

    const program = gl.createProgram();
    const shaders = [];
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader) || 'Falha ao preparar o filtro de imagem.';
        gl.deleteShader(shader);
        shaders.forEach(item => gl.deleteShader(item));
        gl.deleteProgram(program);
        fail(message);
        return undefined;
      }
      shaders.push(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program) || 'Falha ao iniciar o processamento de imagem.';
      shaders.forEach(item => gl.deleteShader(item));
      gl.deleteProgram(program);
      fail(message);
      return undefined;
    }

    gl.useProgram(program);
    gl.viewport(0, 0, outWidth, outHeight);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.uniform1i(gl.getUniformLocation(program, 't'), 0);
    gl.uniform2f(gl.getUniformLocation(program, 's'), size[0], size[1]);

    let frameId;
    let lastTime = -1;
    const draw = () => {
      const currentVideo = video.current;
      if (currentVideo && currentVideo.readyState >= 2 && currentVideo.currentTime !== lastTime) {
        lastTime = currentVideo.currentTime;
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, currentVideo);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } catch {
          fail('Não foi possível processar este vídeo com a GPU.');
          return;
        }
      }
      frameId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(frameId);
      shaders.forEach(shader => gl.deleteShader(shader));
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [enhanced, size, outWidth, outHeight]);


  useEffect(() => {
    if (!video.current || !remoteCommand || !remoteCommand.receivedAt) return;
    const media = video.current;
    buffer.current?.cancel();
    applyingRemote.current = true;
    if (Number.isFinite(remoteCommand.time)) media.currentTime = Math.max(0, remoteCommand.time);
    if (remoteCommand.action === 'play') media.play().catch(() => {});
    else if (remoteCommand.action === 'pause') media.pause();
    const release = window.setTimeout(() => { applyingRemote.current = false; }, 500);
    return () => window.clearTimeout(release);
  }, [remoteCommand?.receivedAt]);

  const toggle = () => {
    if (!video.current) return;
    if (video.current.paused) video.current.play().catch(() => setErro('Não foi possível iniciar a reprodução.'));
    else video.current.pause();
  };


  function chooseSubtitle(value) {
    setSubtitleChoice(value);
    try { localStorage.setItem('nero-subtitle-choice', value); } catch (_) {}
    const tracks = video.current?.textTracks ? Array.from(video.current.textTracks).filter(t=>['captions','subtitles'].includes(t.kind)) : [];
    const portuguese = tracks.findIndex(track => /^pt([_-]|$)/i.test(track.language || ''));
    const preferred = portuguese >= 0 ? portuguese : 0;
    tracks.forEach((track,index)=>{ track.mode = value === 'off' ? 'disabled' : value === 'auto' ? (index === preferred ? 'showing' : 'disabled') : ((track.language || `track-${index}`) === value ? 'showing' : 'disabled'); });
  }

  function chooseAudio(value) {
    setAudioChoice(value);
    const tracks = video.current?.audioTracks ? Array.from(video.current.audioTracks) : [];
    try { localStorage.setItem('nero-player-audio',tracks[Number(value)]?.language || 'track-'+value); } catch {}
    tracks.forEach((track,index)=>{ track.enabled = String(index) === value; });
  }

  async function castVideo() {
    const media = video.current;
    if (!media) return;
    setCastMessage('');
    try {
      // Safari/iOS exposes the native AirPlay target picker on HTMLVideoElement.
      if (typeof media.webkitShowPlaybackTargetPicker === 'function') {
        media.webkitShowPlaybackTargetPicker();
        return;
      }
      // The Remote Playback API can expose compatible external playback devices.
      if (media.remote && typeof media.remote.prompt === 'function') {
        await media.remote.prompt();
        return;
      }
      setCastMessage('Este navegador não oferece transmissão direta para esta fonte. Use o espelhamento nativo do aparelho.');
    } catch (_) {
      setCastMessage('Não foi possível abrir a lista de dispositivos. Confira se a TV está na mesma rede e aceita AirPlay ou reprodução remota.');
    }
  }

  return <>
    <div className="video-frame up" ref={box}>
      <video
        ref={video}
        data-nero-hls={hls && /^https:\/\//i.test(src) ? src : undefined}
        crossOrigin={!hls && /^https:/i.test(src) && !nativeOnly ? 'anonymous' : undefined}
        src={hls ? undefined : src}
        playsInline
        onResize={event=>{
          const {videoWidth:w,videoHeight:h}=event.currentTarget;
          if(w && h && intent.current)onSourceReady?.(w,h);
          if(w && h) setSize(old=>old?.[0]===w && old?.[1]===h ? old : [w,h]);
        }}
        controls={!enhanced}
        preload={nativeMedia?'auto':'metadata'}
        onLoadedMetadata={event => {
          if(!intent.current || event.target.videoWidth)onSourceReady?.(event.target.videoWidth,event.target.videoHeight);
          if (event.target.videoWidth && event.target.videoHeight) setSize([event.target.videoWidth, event.target.videoHeight]);

          const textTracks = event.target.textTracks ? Array.from(event.target.textTracks).filter(t=>['captions','subtitles'].includes(t.kind)) : [];
          const audio = event.target.audioTracks ? Array.from(event.target.audioTracks) : [];
          setSubtitleTracks(textTracks.map((track,index)=>({ index, label:track.label || track.language || `Legenda ${index+1}`, language:track.language || '' })));
          setAudioTracks(audio.map((track,index)=>({ index, label:track.label || track.language || `Áudio ${index+1}`, language:track.language || '' })));
          const portugueseAudio = audio.findIndex(track => /^pt([_-]|$)/i.test(track.language || ''));
          const savedAudio = pref('audio','auto');
          const preferred = audio.findIndex((track,index)=>(track.language || 'track-'+index)===savedAudio);
          const selectedAudio = preferred>=0 ? preferred : Math.max(0,portugueseAudio);
          if (audio.length) setAudioChoice(String(selectedAudio));
          audio.forEach((track,index)=>{ track.enabled = index === selectedAudio; });
          const portugueseSubtitle = textTracks.findIndex(track => /^pt([_-]|$)/i.test(track.language || ''));
          const selectedSubtitle = portugueseSubtitle >= 0 ? portugueseSubtitle : 0;
          textTracks.forEach((track,index)=>{ track.mode = subtitleChoice === 'off' ? 'disabled' : subtitleChoice === 'auto' ? (index === selectedSubtitle ? 'showing' : 'disabled') : ((track.language || `track-${index}`) === subtitleChoice ? 'showing' : 'disabled'); });
          if (!restoredTime.current && Number.isFinite(initialTime) && initialTime > 3 && initialTime < event.target.duration - 3) {
            event.target.currentTime = initialTime;
          }
          restoredTime.current = true;
          setErro('');
        }}
        onPlay={event => {
          const el=event.currentTarget;
          if(!started.current && nativeMedia && !document.fullscreenElement &&
            new URLSearchParams(location.search).get('device')==='tv' && el.requestFullscreen){
            try{el.requestFullscreen()?.catch(()=>{});}catch{}
          }
          started.current=true; setPlay(true); if(canSaveProgress(event.target,restoredTime.current))onProgress?.(event.target.currentTime,event.target.duration,true); if (!applyingRemote.current) onPlaybackEvent?.({ action: 'play', time: event.currentTarget.currentTime }); }}
        onPause={event => { if(buffer.current?.holding())return; if(started.current && canSaveProgress(event.target,restoredTime.current)) onProgress?.(event.target.currentTime,event.target.duration,true); setPlay(false); if (!applyingRemote.current) onPlaybackEvent?.({ action: 'pause', time: event.currentTarget.currentTime }); }}
        onSeeked={event => { if (!applyingRemote.current) onPlaybackEvent?.({ action: 'time', time: event.currentTarget.currentTime }); }}
        onTimeUpdate={event => {
          setTime(event.target.currentTime);
          if (started.current && canSaveProgress(event.target,restoredTime.current)) onProgress?.(event.target.currentTime, event.target.duration);
        }}
        onEnded={event => {started.current=false; onEnded?.(event.target.currentTime)}}
        onVolumeChange={event => setMuted(event.target.muted)}
        onError={event=>{
          if(nativeMedia && onSourceFailure){onSourceFailure();return;}
          if (!hls && !nativeOnly && /^https:/i.test(src)) {
            setNativeOnly(true);
            event.currentTarget.removeAttribute('crossorigin');
            event.currentTarget.load();
          } else setErro('Não foi possível abrir este vídeo. Confira a URL ou o arquivo.');
        }}
      />
      {enhanced && <>
        <canvas ref={canvas} width={outWidth} height={outHeight} onClick={toggle} />
        <div className="up-bar">
          <button onClick={toggle} aria-label={play ? 'Pausar' : 'Tocar'}>{play ? '❚❚' : '▶'}</button>
          <input type="range" aria-label="Posição" min="0" max={Number.isFinite(video.current?.duration) ? video.current.duration : time} step="0.1" value={time}
            onChange={event => {
              if (video.current) video.current.currentTime = Number(event.target.value);
              setTime(Number(event.target.value));
            }} />
          <button onClick={() => { if (video.current) video.current.muted = !muted; }}>{muted ? 'Ativar som' : 'Silenciar'}</button>
          <button onClick={() => {
            if (!box.current) return;
            if (document.fullscreenElement) document.exitFullscreen();
            else box.current.requestFullscreen?.();
          }}>Tela cheia</button>
        </div>
      </>}
    </div>
    {introEnd>time && <button className="primary-btn" onClick={()=>{video.current.currentTime=introEnd}}>Pular abertura</button>}

    <StreamQuality engine={engine}/>
    {engine && engine.audioTracks.length>1 && <div className="up-extended-controls">
      <label>Áudio da transmissão<select defaultValue={engine.audioTrack} onChange={e=>{engine.audioTrack=Number(e.target.value);}}>
        {engine.audioTracks.map((track,index)=><option key={index} value={index}>{track.name || track.lang || 'Áudio '+(index+1)}</option>)}
      </select></label>
    </div>}
    <div className="up-extended-controls">
      {!enhanced && <LocalCaptions video={video}/>}
      {subtitleTracks.length>0 && <label>Legendas<select value={subtitleChoice} onChange={event=>chooseSubtitle(event.target.value)}><option value="auto">Automático</option><option value="off">Desativadas</option>{subtitleTracks.map(track=><option key={track.index} value={track.language || `track-${track.index}`}>{track.label}</option>)}</select></label>}
      {audioTracks.length>1 && <label>Áudio<select value={audioChoice} onChange={event=>chooseAudio(event.target.value)}>{audioTracks.map(track=><option key={track.index} value={String(track.index)}>{track.label}</option>)}</select></label>}
      {document.pictureInPictureEnabled && <button type="button" onClick={async()=>{
        try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else await video.current.requestPictureInPicture(); }
        catch {setCastMessage('Inicie o vídeo para usar a janela flutuante.');}
      }}><PictureInPicture2 size={16}/> Janela flutuante</button>}
      <button type="button" onClick={castVideo}><Cast size={15}/> Transmitir</button>
    </div>
    {castMessage && <p className="cast-inline-message" role="status">{castMessage}</p>}
    {nativeOnly ? (erro && <p role="alert">{erro}</p>) : <div className="up-info">
      <label className="up-quality-select">Qualidade de saída
        <select disabled={nativeOnly} value={nativeOnly ? "original" : quality} onChange={event => { setErro(''); setQuality(event.target.value); }}>
          <option value="original">Original</option>
          <option value="1080p" disabled={!size}>1080p · Full HD</option>
          <option value="4k" disabled={!size}>4K · Ultra HD</option>
        </select>
      </label>
      <span>{erro || (size
        ? `Fonte ${size[0]}×${size[1]}` + (enhanced
          ? ` → saída ${outWidth}×${outHeight} · interpolação bicúbica + nitidez; não é resolução nativa nem IA.`
          : nativeOnly ? ' · esta fonte permite apenas a saída original.' : ' · reprodução original.')
        : 'Aguardando informações do vídeo…')}</span>
    </div>}
  </>;
}
