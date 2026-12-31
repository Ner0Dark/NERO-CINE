import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {verify,preference,settlement} from '../supabase/functions/nero-mp/payment.js'
const ref='f72c504d-35c2-406e-adbb-485298270827'
const seller={id:31,site_id:"MLB",tags:["test_user"]}
const p={id:55,status:'approved',status_detail:'accredited',collector_id:31,live_mode:false,currency_id:'BRL',transaction_amount:19.90,external_reference:ref}
test('Webhook valida assinatura, evento e prazo',async()=>{
  const ts=Math.floor(Date.now()/1000)
  const sig=createHmac('sha256','teste').update('id:55;request-id:q;ts:'+ts+';').digest('hex')
  const request=id=>new Request('https://example.org/webhook?data.id='+id,{headers:{'x-request-id':'q','x-signature':'ts='+ts+',v1='+sig}})
  assert.equal(await verify(request(55),'teste'),'55')
  assert.equal(await verify(request(56),'teste'),null)
  assert.equal(await verify(request(55),'errada'),null)
  assert.equal(await verify(request(55),'teste',Date.now()+600000),null)
})
test('Pagamento deve corresponder a conta, ambiente e valor em reais',()=>{
  const parse=patch=>settlement({...p,...patch},'55','31',false,seller)
  assert.deepEqual(parse({}),{ref,receipt_id:'55',cents_paid:1990,reversed:false})
  for(const patch of [{status:'pending'},{status:'rejected'},{id:45},{collector_id:1},{currency_id:'USD'},{live_mode:null},{transaction_amount:0},{external_reference:null}])assert.equal(parse(patch),null)
  for(const status of ['refunded','charged_back'])assert.equal(parse({status}).reversed,true)
})
test('O checkout usa o preço e o prazo do pedido',()=>{
 const body=preference({plan:'Ultimate',days:365,cents:14990,reference:ref},'https://example.org')
 assert.equal(body.items[0].unit_price,149.9)
 assert.equal(body.external_reference,ref)
})

test('Checkout Pro com vendedor de teste e live_mode true permanece isolado',()=>{
 const payment={...p,live_mode:true}
 const real={...seller,tags:['normal']}
 const parse=(live,account)=>settlement(payment,'55','31',live,account)
 assert.ok(parse(false,seller))
 assert.ok(parse(true,real))
 assert.equal(parse(true,seller),null)
 assert.equal(parse(false,real),null)
 assert.equal(parse(false,{...seller,id:32}),null)
 assert.equal(parse(true,undefined),null)
 assert.equal(settlement(p,'55','31',true,real),null)
})
