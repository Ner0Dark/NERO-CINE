import {nextSignal} from '../src/hub.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {isAnime,zap,rankSignals,byPreference} from '../src/hub.js';
import {compactGuide,guideKey,xmlTime} from '../src/guide.js';

test('anime reconhece dados curtos e detalhes sem misturar animação americana',()=>{
 assert.ok(isAnime({original_language:'ja',genre_ids:[16]}));
 assert.ok(isAnime({origin_country:['JP'],genres:[{id:16}]}));
 assert.equal(isAnime({original_language:'en',genre_ids:[16]}),false);
 assert.equal(isAnime(null),false);
});
test('troca de qualidade e sinal preserva o idioma escolhido',()=>{
 const opts=[{lang:'Dublado',quality:'1080p'},{lang:'Legendado',quality:'1080p'},{lang:'Legendado',quality:'720p'}];
 const {list,index}=byPreference(opts,'Legendado','720p');
 assert.equal(index,1);
 assert.deepEqual(list,opts.slice(1));
 assert.equal(byPreference(opts,'PT-BR','').list[0].lang,'Dublado');
 assert.equal(byPreference([],'Dublado','').list.length,0);
});
test('troca de canal respeita os limites e o filtro',()=>{
 const rows=[{id:'A'},{id:'B'}];
 assert.equal(zap(rows,'B',1).id,'A');assert.equal(zap(rows,'A',-1).id,'B');
 assert.equal(zap([],null,1),undefined);
 assert.deepEqual(rankSignals([{name:'A'},{name:'B'}],'B'),[{name:'B'},{name:'A'}]);
});
test('programação ignora programas antigos e acerta horário do Brasil',()=>{
 const now=Date.UTC(2026,11,27,15,30);
 assert.equal(xmlTime('20261227123000 -0300'),now);
 const item=(start,stop,title)=>'<programme channel="TV Câmara HD" start="20261227'+start+'0000 -0300" stop="20261227'+stop+'0000 -0300"><title lang="pt">'+title+'</title></programme>';
 const result=compactGuide(item('10','11','Antigo').repeat(12)+item('13','14','Depois')+item('12','13','Hoje'),now);
 assert.deepEqual(result[guideKey('TVCamara.br')].map(p=>p.title),['Hoje','Depois']);
});

import {loadLiveChannels,resolveLive,publicTV} from '../src/liveChannels.js';
test('valida o complemento de TV e resolve apenas a transmissão HTTPS',async t=>{
 const signal=new AbortController().signal;
 const calls=[];
 t.mock.method(globalThis,'fetch',async url=>{
   calls.push(url);
   const json=url.includes('/api/v0/')?{manifestUrl:'https://tv.example/stremio/manifest.json'}:
     url.endsWith('manifest.json')?{catalogs:[{type:'tv',id:'aberta'}],resources:['stream']}:
     url.includes('/catalog/')?{metas:[{name:'Teste',id:'a:123'},{name:'Inválido',id:'../teste'}]}:
       {streams:[{url:'https://cdn.example/tv.m3u8'}]};
   return {ok:true,json:async()=>json};
 });
 await assert.rejects(publicTV('https://untrusted.example',signal));
 const list=await loadLiveChannels(signal,['teste-publico']);
 assert.equal(list.length,1);
 const links=await resolveLive(list[0].liveIds,signal);
 assert.equal(links[0].name,'teste-publico');
 assert.equal(calls[3],'https://tv.example/stremio/stream/tv/a%3A123.json');
});
test('Recupera sinais anteriores sem repetir os que já falharam',()=>{
 const list=['a','b','c'].map(url=>({url}));
 const failed=new Set(['c']);
 assert.equal(nextSignal(list,2,failed),0);
 failed.add('a');
 assert.equal(nextSignal(list,0,failed),1);
 failed.add('b');
 assert.equal(nextSignal(list,1,failed),-1);
 assert.equal(nextSignal([list[0]],0,new Set()),-1);
});
test('LG mantém a resolução ao recuperar um sinal',()=>{
 const list=[{url:'a',quality:'4k'},{url:'b',quality:'1080p'},{url:'c',quality:'4k'}];
 assert.equal(nextSignal(list,0,new Set(['a']),true),2);
 assert.equal(nextSignal(list,0,new Set(['a','c']),true),-1);
 assert.equal(nextSignal(list,0,new Set(['a'])),1);
});
