(()=>{
  if(window!==top)return;
  window.__neroCastAbort?.abort();
  const c=window.__neroCastAbort=new AbortController();
  let video,src,media,sequence=0;
  window.addEventListener('message',e=>{
    if(e.data!=='nero-dlna'||!e.ports.length)return;
    const port=e.ports[0];
    const next=()=>document.querySelector('.episodes-grid .episode-card.active + .episode-card') ||
      (document.querySelector('.episodes-grid .episode-card.active:last-child') &&
       document.querySelector('.season-strip .season-card.active + .season-card'));
    const describe=(type,v)=>JSON.stringify({type,url:v.currentSrc||v.src,
      time:Math.floor(v.currentTime),duration:Math.floor(v.duration)||0,
      width:v.videoWidth,height:v.videoHeight,next:!!next()});
    let monitor;
    function advance(){
      const target=next();
      if(!target){port.postMessage('unavailable');return}
      const old=video,oldSrc=src;
      const changeSeason=target.classList.contains('season-card');
      target.click();
      let chooseFirst=changeSeason;
      const limit=Date.now()+45000;
      clearInterval(monitor);
      monitor=setInterval(()=>{
        if(chooseFirst){
          const first=document.querySelector('.episodes-grid .episode-card');
          if(first && target.classList.contains('active')){chooseFirst=false;first.click()}
        }
        const fresh=document.querySelector('.video-frame.up video');
        if(fresh && (fresh!==old||fresh.currentSrc!==oldSrc) && fresh.currentSrc!==oldSrc &&
           fresh.currentSrc.startsWith('https://') && fresh.readyState>=1 && fresh.videoWidth){
          clearInterval(monitor);video=fresh;src=video.currentSrc;video.pause();
          port.postMessage(describe('episode',video));
        }else if(Date.now()>limit){clearInterval(monitor);port.postMessage('unavailable')}
      },400);
    }
    c.signal.addEventListener('abort',()=>clearInterval(monitor));
    port.onmessage=async ({data})=>{
      if(data==='next'){advance();return}
      if(data.startsWith('sync:')){
        const time=Number(data.slice(5));
        if(video && video.currentSrc===src && video.paused && Number.isFinite(time) &&
           Math.abs(video.currentTime-time)>7 && !document.hidden)video.currentTime=time;
        return;
      }
      if(data==='pause'){
        if(video && video.currentSrc===src)video.pause();
        return;
      }
      if(data==='end'){media=null;return}
      const [key,start,end]=data.split(':');
      const timer=new AbortController();
      const cancel=setTimeout(()=>timer.abort(),14000);
      try {
        if(start==='0' && end==='1023' && !media)media={url:src};
        const current=media;
        if(!current)throw Error();
        const r=await fetch(current.url,{headers:{Range:'bytes='+start+'-'+end},
          credentials:'omit',referrerPolicy:'no-referrer',signal:timer.signal});
        const range=/^bytes (\d+)-(\d+)\/(\d+)$/i.exec(r.headers.get('Content-Range')||'');
        if(r.status!==206||!range||range[1]!==start||range[2]!==end||
           !/^video\/mp4\b/i.test(r.headers.get('Content-Type')||'')||
           !r.url.startsWith('https://')||+end-start>524287) {
          await r.body?.cancel(); throw Error();
        }
        const blob=await r.blob();
        if(blob.size!== +end-start+1 || current!==media)throw Error();
        current.url=r.url;
        if(start==='0'&&end==='1023')port.postMessage('source:'+key+':'+r.url);
        const reader=new FileReader();
        reader.onload=()=>port.postMessage('part:'+key+':'+range[3]+':'+reader.result.split(',')[1]);
        reader.onerror=()=>port.postMessage('part:'+key+':0:');
        reader.readAsDataURL(blob);
      }catch{port.postMessage('part:'+key+':0:')}
      finally{clearTimeout(cancel)}
    };
    document.addEventListener('click',async ev=>{
      if(!ev.isTrusted)return;
      const b=ev.target.closest('button'),row=b?.closest('.up-extended-controls');
      if(!row||b.textContent.trim()!=='Transmitir')return;
      let f=row.previousElementSibling;
      while(f&&!f.matches('.video-frame.up'))f=f.previousElementSibling;
      video=f?.querySelector('video');
      src=video?.currentSrc||video?.src;
      if(!src||!src.startsWith('https://'))return;
      ev.preventDefault();ev.stopImmediatePropagation();
      const ticket=++sequence,limit=Date.now()+8000;
      if(!video.readyState)video.preload='metadata';
      while(!video.videoWidth && !video.error && Date.now()<limit){
        await new Promise(done=>setTimeout(done,150));
        if(c.signal.aborted||ticket!==sequence||!video.isConnected)return;
      }
      if(src!==(video.currentSrc||video.src))return;
      port.postMessage(describe('cast',video));
    },{capture:true,signal:c.signal});
  },{once:true,signal:c.signal});
})()
