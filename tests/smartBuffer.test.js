import test from 'node:test';
import assert from 'node:assert/strict';
import {smartBuffer,bufferGoal} from '../src/smartBuffer.js';

function setup(){
  let time=0,task;
  const clock={performance:{now:()=>time},setTimeout:(fn,delay)=>task={fn,delay},clearTimeout:()=>task=null};
  const doc=new EventTarget();
  const video=Object.assign(new EventTarget(),{
    currentTime:30,duration:300,paused:false,videoWidth:3840,readyState:2,
    buffered:{length:1,start:()=>0,end:()=>video.end},end:30,
    pause(){this.paused=true;this.dispatchEvent(new Event('pause'))},
    async play(){this.paused=false;this.dispatchEvent(new Event('play'))}
  });
  const ctl=smartBuffer(video,doc,clock);
  const step=()=>{if(task){time+=task.delay;task.fn()}};
  video.dispatchEvent(new Event('waiting'));
  return {doc,video,ctl,step};
}
test('Reserva aumenta em travadas seguidas e respeita o fim do filme',()=>{
 assert.equal(bufferGoal(3840,false,60),8);
 assert.equal(bufferGoal(3840,true,60),13);
 assert.equal(bufferGoal(1920,true,6),6);
});
test('Mantém a posição e retoma com a reserva prevista',()=>{
 const {step,video,ctl}=setup();
 step();assert.ok(ctl.holding());
 video.end=37;step();assert.ok(video.paused);
 video.end=38;step();assert.ok(!video.paused);assert.equal(video.currentTime,30);
 ctl.dispose();
});
test('Pausa manual, busca e segundo plano impedem retomada automática',()=>{
 const {step,video,ctl}=setup();
 video.pause();step();assert.ok(!ctl.holding() && video.paused);
 for(const name of ['seeking','visibilitychange','dispose']){
  const m=setup();m.step();
  if(name==='seeking')m.video.dispatchEvent(new Event(name));
  if(name==='visibilitychange'){m.doc.hidden=true;m.doc.dispatchEvent(new Event(name))}
  if(name==='dispose')m.ctl.dispose();
  m.video.end=54;m.step();assert.ok(m.video.paused && !m.ctl.holding());
 }
});
test('Sai da espera em doze segundos mesmo em aparelho sem preload durante pausa',()=>{
 const {step,video}=setup();step();
 for(let i=0;i<30;i++)step();
 assert.equal(video.paused,false);
});
