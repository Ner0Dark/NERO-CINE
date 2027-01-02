// Execute com node apps/releases.mjs após trocar um pacote ou versão.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const packages={
  android:['0.4.6','Nero-Cine-Android-0.4.6.apk'],
  windows:['0.3.0','Nero-Cine-Windows-0.3.0-x64.zip'],
  androidTV:['0.4.6','Nero-Cine-AndroidTV-0.4.6.apk'],
  webOS:['0.4.2','Nero-Cine-LG-0.4.2.ipk']
};
const releases={};
for(const [platform,[version,file]] of Object.entries(packages)){
  const data=readFileSync(new URL('../public/pacotes/'+file,import.meta.url));
  releases[platform]={version,file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
  if(version==='0.4.6' && ['android','androidTV'].includes(platform)){
    releases[platform].announcement='Buffer inteligente para reduzir travamentos e retomar a reprodução do mesmo ponto, mantendo a qualidade selecionada.';
  }
}
writeFileSync(new URL('../public/pacotes/versoes.json',import.meta.url),JSON.stringify(releases,null,2)+'\n');
