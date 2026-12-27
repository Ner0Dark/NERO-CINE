import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTopics,topicFor,cleanTitle,combineChannels,prioritize} from '../src/tvTopics.js';

test('agrupa temas brasileiros e nomes com resolução',()=>{
 assert.equal(cleanTitle('TV Maanaim (720p) [Not 24/7]'),'TV Maanaim');
 assert.equal(topicFor({name:'24H - Naruto',group:'Variedades'}),'Infantil e animação');
 assert.equal(topicFor({name:'Band BA',group:'General'}),'TV aberta');
 assert.equal(topicFor({group:'Movies;Music'}),'Filmes e séries');
 const list=makeTopics([{name:'a',group:'Sports'},{name:'b',group:'Esportes'}],c=>Number(c.name==='b'));
 assert.equal(list.length,1);
 assert.equal(list[0].items[0].name,'b');
});
test('combina a mesma emissora, mantém afiliadas e preserva favoritos',()=>{
 const live=[{id:'1',name:'Band BA'}];
 const src={id:'2',name:'Band BA (720p)',url:'https://tv.example/index.m3u8'};
 const regional={...src,id:'3',name:'Band MG'};
 const rows=combineChannels(live,[src,regional]);
 assert.equal(rows.length,2);
 assert.equal(rows[0].extra[0].alias,'2');
 assert.equal(rows[1].name,'Band MG');
 assert.equal(combineChannels(live,[src],[],['2']).length,2);
 assert.equal(combineChannels(live,[src],['1']).length,0);
});
test('prioriza o sinal testado, respeita a escolha local e evita URLs repetidas',()=>{
 const a={name:'a',url:'https://a.example/a.m3u8'};
 const b={name:'b',url:'https://b.example/b.m3u8'};
 const c={name:'IPTV-org Brasil',url:'https://c.example/c.m3u8'};
 assert.deepEqual(prioritize([a,b],[a,c],['b',2]),[b,a,c]);
 assert.deepEqual(prioritize([a,b],[c],[c.name,1]),[c,a,b]);
 assert.deepEqual(prioritize([a,b],[c],[c.name,1],{name:'a',host:'a.example'}),[a,c,b]);
 assert.deepEqual(prioritize([],[c]),[c]);
});

test('ativa a alternativa só quando o identificador da emissora também confere',()=>{
 const c={id:'br-42',name:'TV Exemplo',tvgId:'TVExemplo.br@SD',url:'https://example.org/original.m3u8'};
 const run=ref=>combineChannels([], [c], [], [], {[c.id]:ref})[0];
 assert.deepEqual(run('iptv:Outra.br'),c);
 const item=run('iptv:TVExemplo.br');
 assert.deepEqual(item.liveIds,['iptv:TVExemplo.br']);
 assert.equal(item.extra[0].url,c.url);
 assert.equal(item.id,c.id);
});
