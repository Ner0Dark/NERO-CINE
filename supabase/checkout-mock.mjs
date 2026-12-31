import {createHmac} from "node:crypto"
import assert from "node:assert/strict"
const site="https://nero.example.org"
const ref=crypto.randomUUID()
for(const [key,value] of Object.entries({NERO_SITE_URL:site,MP_MODE:"test",MP_ACCESS_TOKEN:"test",MP_WEBHOOK_SECRET:"teste",MP_COLLECTOR_ID:"31",SUPABASE_URL:"https://db.example.org",SUPABASE_SERVICE_ROLE_KEY:"srv",SUPABASE_ANON_KEY:"anon"}))Deno.env.set(key,value)
let handle,paid,order,missing=false
Deno.serve=fn=>{handle=fn}
globalThis.fetch=async(input,init)=>{
 const r=new Request(input,init)
 const path=new URL(r.url).pathname
 if(path==="/rest/v1/rpc/nero_pending")return Response.json((await r.json()).ref===ref)
 if(path==="/v1/payments/search")return Response.json({results:[{id:55,status:"approved",external_reference:ref}]})
 if(path==="/users/me")return Response.json({id:31,site_id:"MLB",tags:Deno.env.get("MP_MODE")==="test"?["test_user"]:["normal"]})
 if(path==="/auth/v1/user")return Response.json({id:"u",email_confirmed_at:"2026-01-01"})
 if(path==="/rest/v1/rpc/nero_checkout")return Response.json({reference:ref,plan:"Ouro",days:30,cents:1990})
 if(path==="/checkout/preferences"){order=await r.json();return Response.json({init_point:"https://www.mercadopago.com.br/checkout"})}
 if(missing&&path==="/v1/payments/55")return Response.json({},{status:Number(missing)})
 if(path==="/v1/payments/55")return Response.json({id:55,status:"approved",status_detail:"accredited",collector_id:31,live_mode:true,currency_id:"BRL",transaction_amount:19.90,external_reference:ref})
 if(path==="/rest/v1/rpc/nero_payment"){assert.equal(r.headers.get("authorization"),"Bearer srv");paid=await r.json();return Response.json(true)}
 throw Error(path)
}
await import("./functions/nero-mp/index.ts")
const call=(path,headers,plan)=>handle(new Request(site+"/nero-mp"+path,{method:"POST",headers,body:JSON.stringify({plan,cents:1})}))
const auth={origin:site,authorization:"Bearer test"}
assert.equal((await call("",{},"Ouro")).status,403)
assert.equal((await call("",auth,"Bronze")).status,400)
assert.equal((await call("",auth,"Ouro")).status,200)
assert.equal(order.items[0].unit_price,19.90)
const path="/webhook?data.id=55"
assert.equal((await call(path,{})).status,401)
assert.equal(paid,undefined)
const ts=Date.now()
const sig=createHmac("sha256","teste").update("id:55;request-id:q;ts:"+ts+";").digest("hex")
assert.equal((await call(path,{"x-request-id":"q","x-signature":"ts="+ts+",v1="+sig})).status,200)
assert.deepEqual(paid,{ref,receipt_id:"55",cents_paid:1990,reversed:false})
console.log("OK checkout e webhook simulados")


paid=undefined
const reconcile=reference=>handle(new Request(site+"/nero-mp",{method:"POST",headers:auth,body:JSON.stringify({reference})}))
assert.equal((await reconcile(crypto.randomUUID())).status,200)
assert.equal(paid,undefined)
assert.equal((await reconcile(ref)).status,200)
assert.deepEqual(paid,{ref,receipt_id:"55",cents_paid:1990,reversed:false})
console.log("OK consulta de pedido e isolamento")

Deno.env.set("MP_MODE","live")
missing=404
paid=undefined
const notify=live_mode=>handle(new Request(site+"/nero-mp"+path,{method:"POST",headers:{"x-request-id":"q","x-signature":"ts="+ts+",v1="+sig},body:JSON.stringify({live_mode})}))
assert.equal((await notify(false)).status,200)
assert.equal(paid,undefined)
assert.equal((await notify(true)).status,200)
assert.equal(paid,undefined)
missing=503
assert.equal((await notify(true)).status,502)
assert.equal(paid,undefined)
console.log("OK evento fictício ignorado e falhas reais reenviáveis")
