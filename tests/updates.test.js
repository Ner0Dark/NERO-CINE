import {test} from 'node:test';
import assert from 'node:assert/strict';
import {identify,notice,compare} from '../src/updates.js';
const releases={windows:{version:'0.3.0',file:'Nero-Cine-Windows-0.3.0-x64.zip'}};
const client={platform:'windows',version:'0.2.0'};
const decide=(policy,version='0.2.0')=>notice({...client,version},releases,[{platform:'windows',version:'0.3.0',policy}]);
test('Identifica cada cliente sem confundir um navegador comum com o app',()=>{
  assert.equal(identify('Chrome','?device=tv'),null);
  assert.equal(identify('web0s','?device=tv&webOSVersion=0.3.0').version,'0.3.0');
  assert.equal(identify('NeroTV/0.3.0','').platform,'androidTV');
  assert.equal(identify('NeroAndroid/1.0','').version,null);
  assert.equal(identify('NeroWindows/0.3.0','').platform,'windows');
});
test('Exige atualização só de versão conhecida e anterior',()=>{
  assert.equal(decide('required').required,true);
  assert.equal(decide('optional').required,false);
  assert.equal(decide('required',null).required,false);
  assert.equal(decide('paused'),null);
  assert.equal(decide('required','0.3.0'),null);
  assert.equal(decide('required','0.10.0'),null);
  assert.ok(compare('1.0.0','0.99.9')>0);
});
test('Ignora avisos sem pacote correspondente',()=>{
  assert.equal(notice(client,releases,[]),null);
  assert.equal(notice(client,releases,[{platform:'windows',version:'0.4.0',policy:'required'}]),null);
});
import {releaseHistory} from '../src/updates.js';
test('Aviso dos APKs respeita versão, plataforma e pausa administrativa',()=>{
 for(const [platform,ua] of [['android','NeroAndroid'],['androidTV','NeroTV']]){
  const packages={[platform]:{version:'0.4.5',file:'Nero-Cine-Android-0.4.5.apk',announcement:'Novidades'}};
  const history=releaseHistory(packages,[]);
  const old=identify(ua+'/0.4.4','');
  assert.equal(notice(old,packages,history).required,false);
  assert.equal(notice(old,packages,history).notes,'Novidades');
  assert.equal(notice(identify(ua+'/0.4.5',''),packages,history),null);
  assert.equal(notice(old,packages,releaseHistory(packages,[{...history[0],policy:'paused'}])),null);
 }
});
