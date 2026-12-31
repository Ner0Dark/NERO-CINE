export async function verify(req,secret,now=Date.now()){
  const id=new URL(req.url).searchParams.get('data.id')
  const rid=req.headers.get('x-request-id')
  const parts=Object.fromEntries((req.headers.get('x-signature')||'').split(',').map(x=>x.trim().split('=')))
  const {ts,v1}=parts
  if(!secret||!/^\d+$/.test(id||'')||!rid||!/^\d{10}(\d{3})?$/.test(ts||'')||
     Math.abs(now-Number(ts)*(ts.length===10?1000:1))>300000||!/^[a-f0-9]{64}$/i.test(v1||''))return null
  const enc=new TextEncoder()
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
  const ok=await crypto.subtle.verify('HMAC',key,Uint8Array.from(v1.match(/../g),v=>parseInt(v,16)),
    enc.encode('id:'+id+';request-id:'+rid+';ts:'+ts+';'))
  return ok?id:null
}

export function sellerMatches(seller,collector,live){
  return !!collector && String(seller?.id)===collector && seller.site_id==='MLB' &&
    Array.isArray(seller.tags) && seller.tags.includes('test_user')===!live
}

export function settlement(payment,id,collector,live,seller){
  // Checkout Pro can report live_mode=true for a verified test seller.
  if(!sellerMatches(seller,collector,live))return null
  const p=payment
  if(String(p.id)!==id||!collector||String(p.collector_id)!==collector||typeof p.live_mode!=="boolean"||(live&&!p.live_mode)||
     p.currency_id!=='BRL'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(p.external_reference||''))return null
  const reversed=['refunded','charged_back'].includes(p.status)
  if(!reversed&&(p.status!=='approved'||p.status_detail!=='accredited'||Number(p.transaction_amount_refunded||0)>0))return null
  const amount=Math.round(p.transaction_amount*100)
  if(!Number.isSafeInteger(amount)||amount<=0||amount/100!==p.transaction_amount)return null
  return {ref:p.external_reference,receipt_id:id,cents_paid:amount,reversed}
}

export function preference(order,site){
  const back=site+'/?pagamento=retorno'
  return {items:[{id:order.plan,title:'Nero Cine '+order.plan+' · '+order.days+' dias',quantity:1,currency_id:'BRL',unit_price:order.cents/100}],
    external_reference:order.reference,auto_return:'approved',back_urls:{success:back,pending:back,failure:back}}
}
