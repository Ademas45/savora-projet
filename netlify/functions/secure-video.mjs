import {db,reply,userFrom} from './_shared.mjs';
export default async(event)=>{
  if(event.httpMethod!=='GET')return reply(405,{error:'Méthode refusée'});
  const c=db();
  const id=event.queryStringParameters?.product_id; if(!id)return reply(400,{error:'Formation absente'});
  let pRes=await c.from('products').select('product_type,price_xof,status,video_provider,video_asset_id,video_asset_path').eq('id',id).eq('status','published').maybeSingle();
  if(pRes.error && /video_asset_path|column/i.test(pRes.error.message)) pRes=await c.from('products').select('product_type,price_xof,status,video_provider,video_asset_id').eq('id',id).eq('status','published').maybeSingle();
  const p=pRes.data;
  if(!p||p.product_type!=='formation')return reply(404,{error:'Formation introuvable'});
  const isFree=Number(p.price_xof)===0;
  const u=await userFrom(event,c); if(!u)return reply(401,{error:'Connexion requise'});
  if(!isFree){
    const {data:e}=await c.from('user_entitlements').select('order_id').eq('customer_id',u.id).eq('product_id',id).maybeSingle();
    if(!e)return reply(403,{error:'Achat confirmé requis'});
    const {data:o}=await c.from('orders').select('status').eq('id',e.order_id).eq('customer_id',u.id).maybeSingle();
    if(o?.status!=='paid')return reply(403,{error:'Commande non payée'});
  }
  if(p.video_asset_path){
    const {data,error}=await c.storage.from('course-videos-private').createSignedUrl(p.video_asset_path,3600);
    if(error)return reply(503,{error:'Vidéo indisponible'});
    return reply(200,{videoUrl:data.signedUrl,expiresIn:3600});
  }
  if(p.video_provider!=='cloudflare'||!process.env.CF_ACCOUNT_ID||!process.env.CF_API_TOKEN||!process.env.CF_STREAM_CUSTOMER_CODE)return reply(503,{error:'Lecture sécurisée à configurer'});
  const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream/${p.video_asset_id}/token`,{method:'POST',headers:{Authorization:`Bearer ${process.env.CF_API_TOKEN}`}});
  const j=await r.json(); if(!r.ok||!j.success)return reply(503,{error:'Jeton vidéo indisponible'});
  return reply(200,{playerUrl:`https://customer-${process.env.CF_STREAM_CUSTOMER_CODE}.cloudflarestream.com/${j.result.token}/iframe`,expiresIn:3600});
};
