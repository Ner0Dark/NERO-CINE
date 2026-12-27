import test from 'node:test';
import assert from 'node:assert/strict';
import {channelRows,liveUrls,resolveLive,loadLiveChannels} from '../src/liveChannels.js';

test('combina alternativas e preserva as emissoras regionais',()=>{
 const rows=channelRows([
  {id:'grtv:ch:aparecida',name:'Aparecida',genres:['TV Aberta']},
  {id:'nexus-TVAparecida.br',name:'TV Aparecida'},
  {id:'grtv:ch:aparecida',name:'Aparecida'},
  {id:'grtv:ch:aparecida-sp',name:'TV Aparecida SP'},
  {id:'../other',name:'Link inválido'}
 ]);
 assert.equal(rows.length,2);
 assert.equal(rows[0].liveIds.length,2);
});
test('só aceita HLS público HTTPS e descarta duplicatas',()=>{
 const url='https://tv.example/live.m3u8?key=demo';
 assert.deepEqual(liveUrls([url,url,'http://example.org/a.m3u8','https://127.0.0.1/private.m3u8','https://tv.example/page.html'].map(url=>({url}))),[url]);
});
test('intercala alternativas e mantém a grade se um serviço cair',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.includes('zoreu'))throw Error();
  const nexus=url.includes('dearbulut');
  const source=nexus?'nexus':'gui';
  const metas=[{name:'TV Brasil',id:nexus?'nexus-TVBrasil.br':'grtv:ch:tv-brasil'}];
  const streams=[1,2].map(n=>({url:'https://tv.example/'+source+n+'.m3u8'}));
  return {ok:true,json:async()=>({metas,streams})};
 });
 const signal=new AbortController().signal;
 const rows=await loadLiveChannels(signal);
 assert.equal(rows.length,1);
 const streams=await resolveLive(rows[0].liveIds,signal);
 assert.deepEqual(streams.map(s=>s.name),['IPTV Nexus','GuiRepo','IPTV Nexus','GuiRepo']);
});
