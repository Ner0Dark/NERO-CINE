export const art=(t,h,wide)=>{const W=wide?1600:500,H=wide?900:750;return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${h},70%,34%)"/><stop offset="1" stop-color="hsl(${h+60},60%,8%)"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${W*.7}" cy="${H*.32}" r="${H*.2}" fill="hsl(${h+30},90%,66%)" opacity=".8"/><path d="M0 ${H*.72}L${W*.3} ${H*.48}L${W*.55} ${H*.7}L${W*.78} ${H*.55}L${W} ${H*.74}V${H}H0Z" fill="hsl(${h+40},50%,7%)"/>${wide?'':`<text x="30" y="${H-55}" fill="#fff" font-family="Georgia" font-size="38">${t}</text>`}</svg>`)};
export const DEMO=[
['Noite de Neon','movie','',265,'Numa cidade que nunca dorme, uma descoberta muda o destino de todos.'],
['Além do Horizonte','movie','',200,'Uma jornada pelos limites do desconhecido.'],
['Código Fantasma','tv','',160,'Um mistério digital ameaça revelar segredos.'],
['Última Frequência','tv','',320,'Uma transmissão conecta mundos diferentes.'],
['Maré de Vidro','movie','',185,'Uma mergulhadora encontra uma cidade submersa.'],
['O Arquivo Âmbar','movie','',30,'Um arquivista descobre um passado apagado.'],
['Lâmina Celeste','tv','animes',225,'Uma aprendiz protege o último céu.'],
['Espíritos de Kumo','tv','animes',340,'Dois irmãos caçam lendas antigas.'],
['Cartas de Outono','tv','doramas',20,'Cartas sem remetente aproximam dois vizinhos.'],
['Café às Onze','tv','doramas',290,'Um encontro diário que ninguém marcou.'],
['Oceanos Silenciosos','movie','docs',195,'A vida onde a luz não chega.'],
['Gigantes de Gelo','movie','docs',215,'Expedição às geleiras do planeta.'],
['Casa em Jogo','tv','reality',5,'Doze pessoas, uma casa e muitas alianças.'],
['Chefs no Limite','tv','reality',42,'Cozinheiros disputam contra o relógio.']
].map(([t,type,tag,h,o],i)=>({id:900001+i,title:t,overview:o,media_type:type,tag,art:art(t,h),wide:art(t,h,true),vote_average:7.6+(i%5)*.3,release_date:'2026'}));
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function demoFor(path,cats){
  const [route,qs='']=path.split('?');
  if(route.startsWith('/search')){const q=norm(new URLSearchParams(qs).get('query')||'');return DEMO.filter(x=>norm(x.title).includes(q));}
  if(route.startsWith('/discover')){const k=Object.keys(cats).find(k=>qs.includes(cats[k][2]));return DEMO.filter(x=>x.tag===k);}
  if(route==='/movie/popular')return DEMO.filter(x=>x.media_type==='movie');
  if(route==='/tv/popular')return DEMO.filter(x=>x.media_type==='tv');
  return DEMO;
}
