import test from 'node:test';
import assert from 'node:assert/strict';
import {week,references,collectionPage} from '../src/collections.js';
import {games,recentHealth,probe} from '../src/liveStatus.js';

test('a semana vira à meia-noite de Brasília, inclusive na virada de ano',()=>{
  const days=week(Date.parse('2027-01-01T02:59:30Z'));
  assert.equal(days.length,7);
  assert.match(days[2].filter,/gte=2026-12-31/);
  assert.match(days[3].filter,/lte=2027-01-01/);
});
test('Kitsu e IMDb usam uma referência única, sem aceitar URLs',()=>{
  const metas=[{id:'kitsu:12',imdb_id:'tt0388629'},{id:'tt0388629'},{id:'https://example.com/tt1234567'}];
  assert.deepEqual(references({metas}),[{id:'tt0388629',type:'',position:undefined}]);
});
test('a posição da saga é preservada mesmo com lacunas',()=>{
  const videos=[{id:'bad'},{id:'wo:x-men:ep:tt1234567'}];
  assert.equal(references({meta:{videos}},true)[0].position,2);
});
test('agenda separa datas, remove duplicatas e não anuncia partida futura ao vivo',()=>{
  const entry=date=>({id:'grtv:ev:partida:'+date,name:'[AO VIVO - Hoje 15:20] A x B'});
  const rows=games([20261228,20261226,20261227,20261227].map(entry),Date.parse('2026-12-27T15:00Z'));
  assert.deepEqual(rows.map(r=>[r.title,r.day,r.time,r.live]),[['A x B','Hoje','15:20',true],['A x B','28/12','15:20',false]]);
});
test('falhas expiram antes de um teste com imagem',()=>{
  const now=Date.now(),at=now-2000000;
  assert.deepEqual(Object.keys(recentHealth({a:{ok:false,at},b:{ok:true,at},c:{ok:true,at:0}},now)),['b']);
});
test('se a primeira fonte falhar a verificação continua na segunda',async t=>{
  const extra=[{url:'https://a.example/a.m3u8'},{url:'https://b.example/b.m3u8'}];
  t.mock.method(globalThis,'fetch',async url=>{
    if(url===extra[0].url)throw Error();
    return new Response('#EXTM3U\n#EXTINF:5');
  });
  assert.equal(await probe({liveIds:[],extra},null,new AbortController().signal),extra[1]);
});
test('paginação em lotes e idioma PT-BR na consulta de metadados',async t=>{
  const metas=Array.from({length:13},(_,i)=>({id:'tt'+(1234567+i),type:'series'}));
  t.mock.method(globalThis,'fetch',async url=>{
    if(url==='https://catalog.example')return Response.json({metas});
    assert.match(url,/language=pt-BR/);
    return Response.json({tv_results:[{id:123,name:'Exemplo'}]});
  });
  const result=await collectionPage('https://metadata.example','test',{url:'https://catalog.example'},2,()=>true);
  assert.equal(result.items.length,1);
  assert.equal(result.items[0].media_type,'tv');
  assert.equal(result.more,false);
});

import {signalKey,prioritize} from '../src/tvTopics.js';
test('lembra o sinal certo no mesmo servidor sem depender do token da URL',()=>{
  const links=['a','b'].map(id=>({name:'TV',url:'https://tv.example/'+id+'.m3u8?token=novo'}));
  const key=signalKey('https://tv.example/b.m3u8?token=anterior');
  assert.equal(prioritize(links,[],null,{key,name:'TV',host:'tv.example'})[0],links[1]);
});
