import test from 'node:test';
import assert from 'node:assert/strict';
import {fenix,streamEndpoint,videoOptions} from '../src/addons.js';

import {sourcesForDevice} from '../src/sources.js';
test('webOS restringe o catálogo a FenixFlix em qualquer versão',()=>{
  for(const ua of ['Web0S Chrome/68','webOS Chrome/120','NetCast'])assert.deepEqual(sourcesForDevice(ua),[fenix]);
  assert.deepEqual(sourcesForDevice('Chrome',true),[fenix]);
  for(const ua of ['Android','iPhone','Windows'])assert.deepEqual(sourcesForDevice(ua).map(x=>x.id),['fenixflix','bingeapi','embedmovies']);
});
test('filmes e episódios do FenixFlix',()=>{
  assert.ok(streamEndpoint(fenix,{id:42}).endsWith('/stream/movie/tmdb:42.json'));
  assert.ok(streamEndpoint(fenix,{media_type:'tv',imdb_id:'tt1234567'},0,2).endsWith('/stream/series/tt1234567:0:2.json'));
  assert.throws(()=>streamEndpoint(fenix,{id:42,media_type:'tv'},1,0));
});
test('prioriza 1080p dublado, mantém URL assinada e ignora publicidade, duplicatas e fontes incompatíveis',()=>{
  const s={name:'1080p',title:'🇧🇷 Dublado',url:'https://cdn.example/video?x=abc'};
  const options=videoOptions([{...s,name:'4K'}, {...s,url:'https://cdn.example/other'},s,
    {externalUrl:'https://example.org'},null,{...s,url:'http://example.org/video'},
    {...s,url:'https://127.0.0.1/test.mp4'}, {...s,title:'English',url:'https://cdn.example/en.mp4'}]);
  assert.equal(options.length,2);
  assert.equal(options[0].label,'Dublado · 1080p');
  assert.equal(options[1].url,s.url);
});
