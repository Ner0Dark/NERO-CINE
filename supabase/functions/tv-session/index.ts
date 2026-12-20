import { createClient } from "npm:@supabase/supabase-js@2.95.3";
const origin = "https://nero-cine.onrender.com";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store"
};
const reply = (status:number, body:unknown) => Response.json(body,{status,headers});
Deno.serve(async req => {
  if (req.method==="OPTIONS") return new Response(null,{headers});
  if (req.method!=="POST" || req.headers.get("origin")!==origin) return reply(403,{error:"origin"});
  try {
    const { request_id, secret } = await req.json();
    if (!/^[0-9a-f-]{36}$/.test(request_id) || !/^[0-9a-f]{64}$/.test(secret))
      return reply(400,{error:"invalid"});
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const {data:owner,error} = await admin.rpc("nero_tv_consume",{request_id,secret});
    if (error) return reply(503,{error:"unavailable"});
    if (!owner?.email) return reply(403,{error:"expired"});
    const {data,error:linkError} = await admin.auth.admin.generateLink({type:"magiclink",email:owner.email});
    if (linkError || data.user?.id!==owner.id || !data.properties?.hashed_token)
      return reply(409,{error:"retry"});
    return reply(200,{token_hash:data.properties.hashed_token});
  } catch { return reply(400,{error:"invalid"}); }
});
