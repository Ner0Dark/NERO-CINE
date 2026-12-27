import {catalogFetch} from './catalog.js';
import {fenix} from './addons.js';

const brasil='https://classificacao-stremio.pages.dev/publico/catalog/';
const asian='https://nuvio.putrinaqibah.com/drama/catalog/series/';
const kitsu='https://anime-kitsu.strem.fun/catalog/anime/kitsu-anime-';
const saga='https://099757617587-watch-order.baby-beamup.club/meta/series/wo:';
const br=(id,type='series')=>brasil+type+'/classificacao-'+id+'-p100.json';
const anime='with_genres=16&with_original_language=ja';
const franchise=(label,id)=>({label,url:saga+id+'.json',order:true});
export const groups={
  movies:[
    {label:'Chegou ao Nero',url:fenix.base+'/catalog/movie/recentes_servidor.json'},
    {label:'Até 90 min',type:'movie',filter:'with_runtime.gte=40&with_runtime.lte=90&vote_count.gte=50'},
    {label:'Dublados',url:br('dublado-ptbr','movie')},
    {label:'Cinema brasileiro',url:br('cinema-brasileiro','movie')},
    {label:'Universos e franquias',universe:true}
  ],
  novelas:[{label:'Globo',url:br('novelas-globo-v3')},{label:'SBT',url:br('novelas-sbt-v2')},
    {label:'Record',url:br('novelas-record-v2')},{label:'Internacionais dubladas',url:br('novelas-estrangeiras-dubladas')}],
  doramas:[['Estreias','kr-new'],['Em exibição','kr-airing'],['Coreia','kr-popular'],['China','cn-popular'],['Japão','jp-popular'],['Tailândia','th-popular']].map(([label,id])=>({label,url:asian+id+'.json'})),
  animes:[{label:'Da temporada',url:kitsu+'airing.json'},{label:'Populares',url:kitsu+'trending.json'},
    {label:'Calendário',calendar:true},{label:'Séries dubladas',url:br('anime-dublado')},
    {label:'Filmes dublados',url:br('anime-dublado','movie')}],
  series:[{label:'Chegou ao Nero',url:fenix.base+'/catalog/series/recentes_servidor.json'},{label:'Dubladas',url:br('dublado-ptbr')},{label:'Séries finalizadas',url:br('series-finalizadas')}]
};
export const franchises=[['Marvel','mcu'],['DC','dc'],['Harry Potter','wizarding-world'],['Star Wars','star-wars'],['Terra-média','middle-earth'],['Batman','batman'],['X-Men','x-men'],['Matrix','matrix'],['Homem-Aranha','spider-man'],['Jurassic Park','jurassic'],['Toy Story','toy-story'],['Shrek','shrek']].map(x=>franchise(...x));
export function brazilDay(time=Date.now()){
  return new Date(time-10800000).toISOString().slice(0,10);
}
export function week(now=Date.now()){
  return Array.from({length:7},(_,i)=>{
    const date=brazilDay(now+(i-2)*86400000);
    const day=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][new Date(date).getUTCDay()];
    return {label:i===2?'Hoje':day+' '+date.slice(8),filter:anime+'&air_date.gte='+date+'&air_date.lte='+date+'&timezone=America%2FSao_Paulo',type:'tv'};
  });
}
export function references(payload,order){
  const rows=order?payload?.meta?.videos:payload?.metas;
  if(!Array.isArray(rows))return [];
  const seen=new Set(),result=[];
  rows.forEach((m,i)=>{
    const id=String(m?.imdb_id||m?.id||'').match(order?/^wo:[\w-]+:ep:(tt\d{5,12})$/:/^(tt\d{5,12})$/)?.[1];
    if(!id||seen.has(id))return;
    seen.add(id);
    result.push({id,position:order?i+1:undefined,type:m.type==='series'?'tv':m.type==='movie'?'movie':''});
  });
  return result;
}
export async function collectionPage(api,token,source,page,active){
  const tmdb=async path=>(await catalogFetch(api+path+'&language=pt-BR&api_key='+token)).json();
  if(source.filter){
    const data=await tmdb('/discover/'+source.type+'?sort_by=popularity.desc&'+source.filter+'&page='+page);
    return {items:data.results.filter(x=>!x.adult).map(x=>({...x,media_type:source.type})),more:page<Math.min(data.total_pages,500)};
  }
  const refs=references(await (await catalogFetch(source.url)).json(),source.order);
  const batch=refs.slice((page-1)*12,page*12);
  const items=[];
  let failed=0;
  for(let i=0;i<batch.length && active();i+=4){
    items.push(...await Promise.all(batch.slice(i,i+4).map(async ref=>{
      try{
        const data=await tmdb('/find/'+ref.id+'?external_source=imdb_id');
        for(const type of ref.type?[ref.type]:['movie','tv']){
          const item=data[type+'_results']?.find(x=>x.id&&!x.adult);
          if(item)return {...item,media_type:type,imdb_id:ref.id,storyPosition:ref.position};
        }
      }catch{failed++}
      return null;
    })));
  }
  if(failed && failed===batch.length)throw Error();
  return {items:items.filter(Boolean),more:page*12<refs.length,missing:items.filter(x=>!x).length};
}
