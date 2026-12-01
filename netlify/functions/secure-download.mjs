import {db,reply,userFrom} from './_shared.mjs';
export default async(event)=>{
  if(!['GET','POST'].includes(event.httpMethod))return reply(405,{error:'Méthode refusée'});
  const c=db();
  let id=event.queryStringParameters?.product_id;
  if(event.httpMethod==='POST'){try{id=JSON.parse(event.body||'{}').productId||id;}catch{/* requête invalide */}}
  if(!id)return reply(400,{error:'Produit absent'});
  const {data:p,error:pe}=await c.from('products').select('id,product_type,price_xof,status,ebook_asset_path').eq('id',id).maybeSingle();
  if(pe||!p||p.product_type!=='ebook'||p.status!=='published'||!p.ebook_asset_path)return reply(404,{error:'Fichier absent'});
  const isFree=Number(p.price_xof)===0;
  if(!isFree){
    const u=await userFrom(event,c);
    if(!u)return reply(401,{error:'Connexion requise'});
    const {data:e}=await c.from('user_entitlements').select('order_id').eq('customer_id',u.id).eq('product_id',id).maybeSingle();
    if(!e)return reply(403,{error:'Achat confirmé requis'});
    const {data:o}=await c.from('orders').select('status').eq('id',e.order_id).eq('customer_id',u.id).maybeSingle();
    if(o?.status!=='paid')return reply(403,{error:'Commande non payée'});
  }
  const {data,error}=await c.storage.from('ebooks-private').createSignedUrl(p.ebook_asset_path,300);
  if(error)return reply(503,{error:'Téléchargement indisponible'});
  return reply(200,{url:data.signedUrl,expiresIn:300,free:isFree});
};
