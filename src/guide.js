// Processa uma janela pequena para não criar uma árvore XML inteira em TVs.
export function guideKey(value){
  return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/\.br$|\s+hd$/g,'').replace(/[^a-z0-9+]/g,'');
}
export function xmlTime(value){
  const match=String(value||'').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/);
  if(!match)return 0;
  const [,y,m,d,h,min,s='00',zone='+0000']=match;
  const offset=(+zone.slice(1,3)*60 + +zone.slice(3))*(zone[0]==='-'?-1:1);
  return Date.UTC(+y,m-1,+d,+h,+min,+s)-offset*60000;
}
export function compactGuide(text,now=Date.now()){
  const shows=/<programme\s+([^>]*)>([\s\S]*?)<\/programme>/gi;
  const result=Object.create(null);
  let row;
  while((row=shows.exec(text))){
    const stop=xmlTime(/\bstop=["']([^"']+)/.exec(row[1])?.[1]);
    if(stop<=now)continue;
    const start=xmlTime(/\bstart=["']([^"']+)/.exec(row[1])?.[1]);
    if(!start||start>=stop||start>now+12*3600000)continue;
    const id=guideKey(/\bchannel=["']([^"']+)/.exec(row[1])?.[1]);
    const title=/<title\b[^>]*>([\s\S]*?)<\/title>/.exec(row[2])?.[1];
    if(!id||!title)continue;
    if(!result[id])result[id]=[];
    result[id].push({start,stop,title:title.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'").slice(0,180)});
  }
  for(const id of Object.keys(result))result[id].sort((a,b)=>a.start-b.start);
  return result;
}
export async function loadGuide(signal){
  const response=await fetch('https://raw.githubusercontent.com/limaalef/BrazilTVEPG/HEAD/claro.xml',{signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok||Number(response.headers.get('content-length'))>20000000)throw Error();
  const text=await response.text();
  if(text.length>20000000)throw Error();
  const data=compactGuide(text);
  if(!Object.keys(data).length)throw Error();
  return data;
}
