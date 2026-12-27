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

test('consulta alternativa verificada sem aceitar links que dependem de cabeçalhos especiais',async t=>{
 const requests=[];
 t.mock.method(globalThis,'fetch',async url=>{
  requests.push(url);
  return {ok:true,json:async()=>({streams:[
   {url:'https://a.example/a.m3u8',behaviorHints:{proxyHeaders:{}}},
   {url:'https://a.example/b.m3u8',behaviorHints:{notWebReady:true}},
   {url:'https://a.example/c.m3u8'}
  ]})};
 });
 const links=await resolveLive(['iptv:TVExemplo.br','iptv:../../x.br'],new AbortController().signal);
 assert.deepEqual(requests,['https://ip-tv.hatip.dev/stream/tv/iptv%3ATVExemplo.br.json']);
 assert.deepEqual(links.map(x=>x.url),['https://a.example/c.m3u8']);
});
