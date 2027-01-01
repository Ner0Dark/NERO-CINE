import test from 'node:test';
import assert from 'node:assert/strict';
import {createRemoteSeek} from '../src/tv/remoteSeek.js';

function setup(){
  const pending=new Set(),writes=[];
  const seek=createRemoteSeek(cb=>{pending.add(cb);return cb},cb=>pending.delete(cb));
  const video={currentSrc:'movie',isConnected:true,duration:130,get currentTime(){return 90},set currentTime(n){writes.push(n)}};
  const press=(keyCode,timeStamp=0,repeat=false)=>seek.handle({keyCode,timeStamp,repeat,preventDefault(){},stopPropagation(){}},video);
  return {writes,press,video,seek,flush(){for(const cb of pending)cb()}};
}
test('Smart Magic combina avanços e retrocessos em uma busca',()=>{
  const t=setup();
  t.press(39);t.press(39);t.press(417);t.press(412);
  t.flush();assert.deepEqual(t.writes,[110]);
});
test('Ponteiro e troca de episódio cancelam a busca pendente',()=>{
  const t=setup();
  t.press(37);t.seek.cancel();t.flush();
  t.press(39);t.video.currentSrc='other';t.flush();
  assert.deepEqual(t.writes,[]);
});
test('Filtra repetições rápidas e preserva os limites do vídeo',()=>{
  const t=setup();t.press(39);t.press(39,40,true);t.flush();
  for(let i=0;i<12;i++)t.press(37);
  t.flush();assert.deepEqual(t.writes,[100,0]);
  t.video.duration=Infinity;assert.equal(t.press(39),false);
});
