import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const page=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const code=page.match(/<script>([\s\S]*?)<\/script>/)[1];

test('webOS 5 inicializa o ambiente antes dos módulos do Supabase',()=>{
  assert.ok(page.indexOf('typeof globalThis') < page.indexOf('type="module"'));
  const context={};
  runInNewContext('this.window=this;delete this.globalThis;delete Object.fromEntries;',context);
  runInNewContext(code,context);
  assert.ok(runInNewContext('globalThis===window && globalThis.localStorage===window.localStorage',context));
  assert.ok(runInNewContext('Object.fromEntries(new Map([["x",1]])).x===1',context));
  assert.ok(runInNewContext('Object.fromEntries([["__proto__",3]]).__proto__===3',context));
});
test('mantém os recursos nativos em navegadores mais recentes',()=>{
  assert.equal(runInNewContext('const old=Object.fromEntries;const root=globalThis;'+code+';old===Object.fromEntries&&root===globalThis'),true);
});
