import test from 'node:test';
import assert from 'node:assert/strict';
import {directFormat,openFilm,streamOptions} from '../src/direct.js';

test('somente endereços HTTPS de mídia são tratados como vídeos diretos',()=>{
  assert.equal(directFormat('https://media.example/filme.M3U8?token=a'),'hls');
  assert.equal(directFormat('https://media.example/ep/2.mp4#t=1'),'video');
  for(const value of ['https://example.org/embed?x=1.mp4','http://server/v.mp4','javascript:noop','https://a:b@test.com/a.mp4','https://example.org/embed/10378'])
    assert.equal(directFormat(value),'');
});
test('HLS preserva o índice real de cada faixa após a ordenação',()=>{
  const levels=streamOptions([{height:480},{height:1080,bitrate:4000000},{height:720},{height:1080,bitrate:6000000}]);
  assert.deepEqual(levels.map(l=>l.index),[3,1,2,0]);
  assert.equal(levels[0].label,'1080p · 6,00 Mbps');
});
test('o filme aberto funciona no catálogo local, TMDB e IMDb e nunca substitui outro título',()=>{
  const url=openFilm({id:10378,media_type:'movie'});
  assert.equal(directFormat(url),'hls');
  assert.equal(openFilm({id:'aqz-KE-bpKQ'}),url);
  assert.equal(openFilm({imdb_id:'tt1254207'}),url);
  assert.equal(openFilm({media_type:'tv',id:10378}),'');
  assert.equal(openFilm({id:299534}),'');
});
