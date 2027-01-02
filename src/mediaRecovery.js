export function bufferEnd(media){
  const ranges=media.buffered;
  for(let i=0;i<ranges.length;i++){
    if(ranges.start(i)<=media.currentTime+0.1 && ranges.end(i)>=media.currentTime)return ranges.end(i);
  }
  return 0;
}

// Observe playback time, not event frequency. Some TVs repeat waiting/timeupdate
// even though neither the decoder nor the network has made progress.
export function createPlaybackMonitor(){
  let previous, since, lastData, retried;
  return (media,now,hidden,timeout)=>{
    if(media.paused || media.ended || hidden){
      previous=null;
      return 'stop';
    }
    const time=media.currentTime, end=bufferEnd(media);
    if(!previous || previous.time!==time || previous.seeking!==media.seeking){
      since=lastData=now;
      retried=false;
    }else if(end>previous.end)lastData=now;
    previous={time,end,seeking:media.seeking};
    if(now-lastData>=timeout || now-since>=timeout*2)return 'fail';
    if(!retried && !media.seeking && media.videoWidth && end-time>=5 && now-since>=8000){
      retried=true;
      return 'resume';
    }
    return 'wait';
  };
}

export function canSaveProgress(media,restored){
  return restored && !media.seeking && !media.ended && Number.isFinite(media.currentTime);
}
