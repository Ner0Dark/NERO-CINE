import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';

const directory=new URL('../public/pacotes/',import.meta.url);
const releases=JSON.parse(readFileSync(new URL('versoes.json',directory),'utf8'));
test('Cada pacote publicado tem tamanho e SHA-256 correspondentes à versão anunciada',()=>{
  const names=['Nero-Cine-Android-0.4.5.apk','Nero-Cine-AndroidTV-0.4.5.apk','Nero-Cine-Android-0.4.4.apk','Nero-Cine-AndroidTV-0.4.2.apk','Nero-Cine-Android-0.4.2.apk','Nero-Cine-Android-0.4.1.apk','Nero-Cine-AndroidTV-0.3.0.apk','Nero-Cine-LG-0.3.0.ipk','versoes.json','Nero-Cine-Android-0.2.0.apk','Nero-Cine-Android-0.3.0.apk','Nero-Cine-Android-0.4.0.apk','Nero-Cine-AndroidTV-0.2.0.apk','Nero-Cine-LG-0.2.0.ipk','Nero-Cine-Windows-0.2.0-x64.zip'];
  for(const [id,format] of Object.entries({android:'apk',windows:'zip',androidTV:'apk',webOS:'ipk'})){
    const {file,version,sha256,bytes}=releases[id];
    assert.ok(file.endsWith('.'+format)&&file.includes(version));
    assert.equal(file.includes('/'),false);
    const data=readFileSync(new URL(file,directory));
    assert.equal(data.length,bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256);
    names.push(file);
  }
  assert.deepEqual(readdirSync(directory).sort(),names.sort());
});
