import test from 'node:test';
import assert from 'node:assert/strict';
import {addons,streamEndpoint,videoOptions} from '../src/addons.js';

const find=id=>addons.find(a=>a.id===id);
test('catálogo de complementos e vínculo de filme ou episódio',()=>{
  assert.equal(new Set(addons.map(a=>a.id)).size,4);
  const fenix=find('fenixflix');
  assert.ok(streamEndpoint(fenix,{id:42}).endsWith('/stream/movie/tmdb:42.json'));
  assert.ok(streamEndpoint(fenix,{media_type:'tv',imdb_id:'tt1234567'},0,2).endsWith('/stream/series/tt1234567:0:2.json'));
  assert.throws(()=>streamEndpoint(find('king-cine'),{id:42}));
  assert.throws(()=>streamEndpoint(fenix,{id:42,media_type:'tv'},1,0));
});
test('BestCine usa apenas manifesto pessoal na origem esperada',()=>{
  const p=find('bestcine'), item={imdb_id:'tt1234567'};
  assert.equal(streamEndpoint(p,item,1,1,p.base+'/example/manifest.json'),p.base+'/example/stream/movie/tt1234567.json');
  for(const u of [p.base+'/manifest.json',p.base+'.example/x/manifest.json','https://example.org/u/manifest.json'])
    assert.throws(()=>streamEndpoint(p,item,1,1,u));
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
