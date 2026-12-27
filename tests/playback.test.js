import test from 'node:test';
import assert from 'node:assert/strict';
import {titleLink, readTitle} from '../src/tv/playback.js';

test('QR de título preserva filme e episódio, sem aceitar endereços externos',()=>{
  const read=(item)=>readTitle(new URL(titleLink(item,0,2)).search);
  assert.deepEqual(read({media_type:'tv',id:1396}),{type:'tv',id:1396,season:0,episode:2});
  assert.equal(read({id:603}).type,'movie');
  assert.equal(titleLink({id:'local'}),'');
  for(const s of ['movie/1/2/3','tv/2','https://example.com','tv/2/1/0','movie/../55']) assert.equal(readTitle('?titulo='+s),null);
});
