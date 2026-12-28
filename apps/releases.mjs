// Execute com node apps/releases.mjs após trocar um pacote ou versão.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const packages={
  android:['0.2.0','Nero-Cine-Android-0.2.0.apk'],
  windows:['0.2.0','Nero-Cine-Windows-0.2.0-x64.zip'],
  androidTV:['0.2.0','Nero-Cine-AndroidTV-0.2.0.apk'],
  webOS:['0.2.0','Nero-Cine-LG-0.2.0.ipk']
};
const releases={};
for(const [platform,[version,file]] of Object.entries(packages)){
  const data=readFileSync(new URL('../public/pacotes/'+file,import.meta.url));
  releases[platform]={version,file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
}
writeFileSync(new URL('../public/pacotes/versoes.json',import.meta.url),JSON.stringify(releases,null,2)+'\n');
