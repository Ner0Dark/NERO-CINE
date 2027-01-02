import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlaybackMonitor,canSaveProgress,bufferEnd} from '../src/mediaRecovery.js';
const media={currentTime:228,buffered:{length:2,start:i=>i?500:0,end:i=>i?510:237}};
test('LG em 3:48 conserva o sinal enquanto o buffer cresce e retoma sem alterar a posição',()=>{
 const monitor=createPlaybackMonitor();
 let end=232;
 const video={...media,videoWidth:3840,buffered:{length:1,start:()=>0,end:()=>end}};
 assert.equal(bufferEnd(media),237);
 assert.equal(monitor(video,0,false,45000),'wait');
 end=237;
 assert.equal(monitor(video,16000,false,45000),'resume');
 assert.equal(monitor(video,45000,false,45000),'wait');
 assert.equal(monitor(video,61000,false,45000),'fail');
});
test('Eventos repetidos não reiniciam o prazo e pausa, busca ou segundo plano não forçam play',()=>{
 const monitor=createPlaybackMonitor();
 const video={...media,videoWidth:1920,seeking:true};
 for(let t=0;t<45000;t+=1000)assert.equal(monitor(video,t,false,45000),'wait');
 assert.equal(monitor(video,45000,false,45000),'fail');
 assert.equal(monitor(video,46000,true,45000),'stop');
 assert.equal(monitor({...video,paused:true},99000,false,45000),'stop');
 assert.equal(monitor(video,109000,false,45000),'wait');
});
test('Dados insuficientes não prolongam indefinidamente a tela congelada',()=>{
 const monitor=createPlaybackMonitor();
 let end=228;
 const video={...media,buffered:{length:1,start:()=>0,end:()=>end}};
 for(let t=0;t<90000;t+=10000){end+=0.1;assert.equal(monitor(video,t,false,45000),'wait')}
 assert.equal(monitor(video,90000,false,45000),'fail');
 video.currentTime=229;
 assert.equal(monitor(video,92000,false,45000),'wait');
});
test('Não salva zero ao recarregar ou durante busca, mas permite voltar manualmente',()=>{
 assert.equal(canSaveProgress({currentTime:0},false),false);
 assert.equal(canSaveProgress({currentTime:0,seeking:true},true),false);
 assert.equal(canSaveProgress({currentTime:0},true),true);
});
