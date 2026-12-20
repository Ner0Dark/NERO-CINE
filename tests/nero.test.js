import test from 'node:test';
import assert from 'node:assert/strict';
import {empty, merge, libraryKey, validate, syncLibrary} from '../src/library.js';
import {normalize,sorted,searchPage,catalogFetch,correction} from '../src/catalog.js';

const entry = id=>({key:'movie-'+id,item:{id}});
const a = entry(1), b = entry(2), c = entry(3);
const list = (...favorites)=>({...empty(),favorites});
test('visitante e duas contas usam três espaços separados',()=>{
  assert.equal(new Set([libraryKey(),libraryKey('A'),libraryKey('B')]).size,3);
});
test('dados inválidos não são usados como biblioteca remota vazia',()=>{
  assert.throws(()=>validate({favorites:null}));
  assert.throws(()=>validate(list({})));
});
test('remoção remota não reaparece após editar outro favorito',()=>{
  assert.deepEqual(merge(list(a),list(a,b),list(c)),list(c,b));
});
test('remoção local preserva adições de outro aparelho',()=>{
  assert.deepEqual(merge(list(a),list(),list(a,b)),list(b));
});
test('coleções preservam edições independentes e exclusões',()=>{
  const col=(...items)=>({...empty(),collections:[{id:'1',items}]});
  assert.deepEqual(merge(col(a),col(b),col(a,c)),col(c,b));
  assert.deepEqual(merge(col(a),col(a,b),empty()),empty());
});
test('histórico usa o progresso mais recente e respeita limpeza',()=>{
  const hist=updatedAt=>({...empty(),watch_history:[{...a,updatedAt}]});
  assert.deepEqual(merge(hist(1),hist(3),hist(5)),hist(5));
  assert.deepEqual(merge(hist(1),empty(),hist(1)),empty());
});
test('leitura com falha ou sessão encerrada não grava',async()=>{
  const client={from(){return this},select(){return this},eq(){return this},maybeSingle(){return {error:Error('offline')}}};
  await assert.rejects(syncLibrary(client,'A',{base:empty(),value:list(a)},()=>true),/offline/);
  await assert.rejects(syncLibrary(null,'A',{},()=>false));
});
test('conflito relê o servidor e repete a escrita condicionada à versão',async()=>{
  let reads=0,writes=0;
  const client={from(){
    let values;
    return {select(){return this},eq(k,v){if(k==='user_id') assert.equal(v,'A');if(k==='updated_at')assert.equal(v,'2026-01-0'+reads);return this},
      update(x){values=x;return this},
      maybeSingle(){
        if(!values) return {data:{...list(...(++reads===1?[a]:[a,c])),updated_at:'2026-01-0'+reads}};
        return {data:++writes===1?null:{updated_at:values.updated_at}};
      }};
  }};
  const result=await syncLibrary(client,'A',{base:list(a),value:list(b)},()=>true);
  assert.deepEqual(result,list(c,b));assert.equal(writes,2);
});
test('termos com e sem acento e sugestão de digitação',()=>{
  assert.equal(normalize('  AÇÃO '),'acao');
  assert.equal(correction('Sintell',['Sintel','Filme']),'Sintel');
  assert.equal(correction('XYZXYZ',['Sintel']),'');
});
test('ordenação mista usa data de estreia e nota, sem duplicatas',()=>{
  const x={id:1,media_type:'movie',release_date:'2020',vote_average:9},y={id:1,media_type:'tv',first_air_date:'2024',vote_average:6};
  assert.deepEqual(sorted([x,y,x],'primary_release_date.desc'),[y,x]);
  assert.deepEqual(sorted([y,x],'primary_release_date.asc'),[x,y]);
  assert.deepEqual(sorted([y,x],'vote_average.desc'),[x,y]);
});
test('filtro vazio não popula outros títulos e retorna paginação',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    assert.match(url,/first_air_date_year=2000/);
    return {ok:true,json:async()=>({total_pages:2,results:[{id:1,vote_average:5,first_air_date:'2000'}]})};
  });
  assert.deepEqual(await searchPage('api','demo','teste',{type:'tv',year:'2000',rating:'9'},1),{items:[],more:true});
});
test('cache compartilha chamadas simultâneas e não mantém erros',async t=>{
  let n=0;
  t.mock.method(globalThis,'fetch',async()=>({ok:++n>1,json:async()=>({})}));
  await assert.rejects(catalogFetch('mock'));
  await Promise.all([catalogFetch('mock'),catalogFetch('mock')]);
  assert.equal(n,2);
});
