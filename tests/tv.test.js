import test from 'node:test';
import assert from 'node:assert/strict';
import {playerSandbox,parseReference,resolveReference,sourceUrl,portugueseSources,officialChannels} from '../src/sources.js';

test('aceita link IMDb, ID IMDb e link TMDB sem confundir títulos numéricos',()=>{
  assert.deepEqual(parseReference('https://www.imdb.com/title/tt0133093/?ref_=x'),{imdb:'tt0133093'});
  assert.deepEqual(parseReference('tt0133093'),{imdb:'tt0133093'});
  assert.deepEqual(parseReference('https://www.themoviedb.org/tv/1399-game-of-thrones'),{type:'tv',id:'1399'});
  assert.deepEqual(parseReference('tmdb:filme:603'),{id:'603',type:'movie'});
  assert.equal(parseReference('1917'),null);
  assert.equal(parseReference('https://invalid.example/movie/42'),null);
});
test('fonte dublada recebe IMDb e a legendada usa o identificador resolvido',async()=>{
  const [m]=await resolveReference({imdb:'tt0133093'},async path=>{
    assert.equal(path,'/find/tt0133093?external_source=imdb_id');
    return {movie_results:[{id:603}]};
  });
  assert.equal(sourceUrl(portugueseSources[0],m),'https://mgeb.space/embed/tt0133093');
  assert.equal(sourceUrl(portugueseSources[1],m),'https://nhdapi.com/embed/movie/603');
});
test('novelas e doramas mantêm a temporada e o episódio, inclusive especiais',()=>{
  const item={id:22,media_type:'tv'};
  assert.equal(sourceUrl(portugueseSources[0],item,2,100),'https://mgeb.space/embed/22/2/100');
  assert.equal(sourceUrl(portugueseSources[1],item,0,7),'https://nhdapi.com/embed/tv/22/0/7');
  assert.equal(sourceUrl({series:'javascript:noop'},item,1,2),'');
});
test('TMDB sem tipo respeita resultados em filme e série', async()=>{
  const list=await resolveReference(parseReference('tmdb:21'),async ()=>({id:21}));
  assert.deepEqual(list.map(x=>x.media_type),['movie','tv']);
  const tv=await resolveReference(parseReference('tmdb:21'),async path=>{
    if(path.startsWith('/movie')) throw Object.assign(Error(),{status:404});
    return {id:21};
  });
  assert.equal(tv.length,1);
  assert.equal(tv[0].media_type,'tv');
});
test('preserva parâmetros de fontes cadastradas e preferência de legenda',()=>{
  const item={id:14,media_type:'movie'};
  assert.equal(sourceUrl({movie:'https://example.org/{type}/{id}'},item),'https://example.org/movie/14');
  assert.match(sourceUrl({id:'bingeapi',movie:'https://example.org/{id}'},item),/sub_lang=pob/);
  assert.equal(new URL(officialChannels[0].embed).hostname,'www2.camara.leg.br');
});

test('só o MegaEmbed dublado nas rotas oficiais pode abrir sem sandbox',()=>{
  const restricted = 'allow-scripts allow-same-origin allow-presentation';
  const url = 'https://mgeb.space/embed/603';
  for (const path of [url,url+'/1/2','https://mgeb.space/embed/tt0133093'])
    assert.equal(playerSandbox('mega-dub',path),undefined);
  for (const path of [url+'?next=out',url+'/../out','https://mgeb.space.example/embed/603','https://mgeb.space@evil.example/embed/603','http://mgeb.space/embed/603','/embed/603'])
    assert.equal(playerSandbox('mega-dub',path),restricted);
  assert.equal(playerSandbox('custom',url),restricted);
  assert.equal(playerSandbox('mega-sub','https://nhdapi.com/embed/movie/603'),restricted);
});
