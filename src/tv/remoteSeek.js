// Keep repeated keys from opening several competing media requests on webOS.
export function createRemoteSeek(schedule=setTimeout,clear=clearTimeout){
  let timer,video,target,source,last;
  function cancel(){
    clear(timer);
    timer=video=target=source=last=undefined;
  }
  function commit(){
    const v=video,t=target,url=source;
    cancel();
    if(v?.isConnected && v.currentSrc===url && Number.isFinite(v.duration)){
      v.currentTime=Math.max(0,Math.min(t,v.duration-0.25));
    }
  }
  function handle(event,v){
    const dir=event.key==='ArrowRight'||[39,417].includes(event.keyCode)?1:
      event.key==='ArrowLeft'||[37,412].includes(event.keyCode)?-1:0;
    if(!dir||!Number.isFinite(v.duration)||v.duration<=0)return false;
    event.preventDefault();
    event.stopPropagation();
    if(v!==video||source!==v.currentSrc)cancel();
    if(event.repeat && last!==undefined && event.timeStamp-last<180)return true;
    last=event.timeStamp;
    video=v;source=v.currentSrc;
    target=Math.max(0,Math.min(v.duration-0.25,(target??v.currentTime)+dir*10));
    clear(timer);
    timer=schedule(commit,260);
    return true;
  }
  return {handle,cancel};
}
