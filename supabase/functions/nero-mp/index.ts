import {createClient} from "npm:@supabase/supabase-js@2.95.3";
import {verify,sellerMatches,settlement,preference} from "./payment.js";
const env=(key:string)=>Deno.env.get(key)||"";
const site=env("NERO_SITE_URL");
const headers={"Access-Control-Allow-Origin":site,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store"};
const reply=(status:number,data:unknown={})=>Response.json(data,{status,headers});
const url=env("SUPABASE_URL");
const token=env("MP_ACCESS_TOKEN");
async function seller(){
  const account=await mp("/users/me");
  if(!sellerMatches(account,env("MP_COLLECTOR_ID"),env("MP_MODE")==="live"))throw Error("Vendedor");
  return account;
}
async function mp(path:string,body?:unknown,webhook=false){
  const res=await fetch("https://api.mercadopago.com"+path,{method:body?"POST":"GET",redirect:"error",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},signal:AbortSignal.timeout(8500),
    body:body?JSON.stringify(body):undefined});
  if(!res.ok){
    if(webhook && res.status===404){
      // Unknown payment IDs (including simulator notices) never award access.
      // Retry once for replication delay. Pending orders are also checked on sign-in.
      await new Promise(resolve=>setTimeout(resolve,350));
      const retry=await fetch("https://api.mercadopago.com"+path,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(4500)});
      if(retry.status===404){console.info("MP: payment not found, no credit");return null}
      if(!retry.ok)throw Error("MP retry");
      return retry.json();
    }
    console.warn("MP API",path.split("/")[1],res.status);
    throw Error("MP");
  }
  return res.json();
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response(null,{headers});
  if(req.method!=="POST")return reply(405);
  const mode=env("MP_MODE");
  if(!token||!site||!env("MP_COLLECTOR_ID")||!env("MP_WEBHOOK_SECRET")||!["test","live"].includes(mode))return reply(503);
  try{
    if(new URL(req.url).pathname.endsWith("/webhook")){
      const id=await verify(req,env("MP_WEBHOOK_SECRET"));
      if(!id)return reply(401);
      const account=await seller();
      const event=await req.json().catch(()=>null);
      const simulation=mode==="live"&&event?.live_mode===false;
      const payment=await mp("/v1/payments/"+id,undefined,true);
      if(!payment||simulation)return reply(200);
      const args=settlement(payment,id,env("MP_COLLECTOR_ID"),mode==="live",account);
      if(!args)return reply(200);
      const admin=createClient(url,env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false}});
      const {error}=await admin.rpc("nero_payment",args);
      return reply(error?500:200);
    }
    if(req.headers.get("origin")!==site)return reply(403);
    const auth=req.headers.get("authorization")||"";
    const db=createClient(url,env("SUPABASE_ANON_KEY"),{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
    const {data:{user},error}=await db.auth.getUser(auth.replace(/^Bearer /,""));
    if(error||!user?.email_confirmed_at)return reply(401);
    const {plan,reference}=await req.json();
    if(reference){
      if(typeof reference!=="string"||!(/^[a-f0-9-]{36}$/i).test(reference))return reply(400);
      const pending=await db.rpc("nero_pending",{ref:reference});
      if(pending.error)return reply(503);
      if(!pending.data)return reply(200,{done:true});
      const account=await seller();
      const found=await mp("/v1/payments/search?external_reference="+reference);
      for(const hit of found.results){
        if(hit.external_reference!==reference||!/^\d+$/.test(hit.id)||hit.status!=="approved")continue;
        const p=await mp("/v1/payments/"+hit.id);
        const args=settlement(p,String(hit.id),env("MP_COLLECTOR_ID"),mode==="live",account);
        if(!args||args.ref!==reference||args.reversed)continue;
        const admin=createClient(url,env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false}});
        const {error}=await admin.rpc("nero_payment",args);
        return error?reply(503):reply(200,{done:true});
      }
      return reply(200,{done:false});
    }
    if(!["Prata","Ouro","Ultimate"].includes(plan))return reply(400);
    await seller();
    const order=await db.rpc("nero_checkout",{plan_code:plan});
    if(order.error||!order.data)return reply(403);
    const checkout=await mp("/checkout/preferences",{...preference(order.data,site),notification_url:url+"/functions/v1/nero-mp/webhook?source_news=webhooks"});
    const link=new URL(checkout.init_point);
    if(link.origin!=="https://www.mercadopago.com.br"||link.username||link.password)throw Error("checkout");
    return reply(200,{url:link.href,reference:order.data.reference});
  }catch{return reply(502);}
});
