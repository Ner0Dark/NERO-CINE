export const names={android:'Android',windows:'Windows',androidTV:'Android TV e Google TV',webOS:'LG webOS'};
const valid=v=>typeof v==='string'&&/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v);
export function compare(a,b){
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];
}
export function identify(ua,search){
  const params=new URLSearchParams(search);
  const m=ua.match(/\bNero(Android|Windows|TV)\/([\d.]+)/);
  if(m)return {platform:{Android:'android',TV:'androidTV',Windows:'windows'}[m[1]],version:valid(m[2])?m[2]:null};
  if(params.get('device')==='windows'&&/Windows/i.test(ua))return {platform:'windows',version:null};
  if(params.get('device')==='tv'&&/web0s|webos/i.test(ua)){
    const v=params.get('webOSVersion');
    return {platform:'webOS',version:valid(v)?v:null};
  }
  return null;
}
// A regra do administrador, inclusive uma pausa, prevalece sobre o aviso do pacote.
export function releaseHistory(releases,history){
  const announcements=[];
  for(const [platform,pkg] of Object.entries(releases)){
    if(!pkg.announcement||history.some(x=>x.platform===platform&&x.version===pkg.version))continue;
    announcements.push({platform,version:pkg.version,notes:pkg.announcement,policy:'optional'});
  }
  return [...history,...announcements];
}
export function notice(client,releases,history){
  if(!client)return null;
  const {platform,version}=client;
  const pkg=releases[platform];
  if(!pkg||!valid(pkg.version)||!/^Nero-Cine-[A-Za-z0-9.-]+\.(apk|zip|ipk)$/.test(pkg.file))return null;
  const rule=history.find(x=>x.platform===platform&&x.version===pkg.version);
  if(!rule||rule.policy==='paused'||(version&&compare(version,pkg.version)>=0))return null;
  return {...rule,file:pkg.file,required:!!version&&rule.policy==='required'};
}
