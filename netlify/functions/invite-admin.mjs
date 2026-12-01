import {db,reply,adminOnly} from './_shared.mjs';
export default async(event)=>{
  if(event.httpMethod!=='POST')return reply(405,{error:'Méthode refusée'});
  const c=db();
  if(!await adminOnly(event,c))return reply(403,{error:'Réservé à l’administrateur principal'});
  try{
    const {email,role='manager'}=JSON.parse(event.body||'{}');
    if(!/^\S+@\S+\.\S+$/.test(email||''))return reply(400,{error:'E-mail invalide'});
    if(!['manager','admin'].includes(role))return reply(400,{error:'Rôle invalide'});
    const {data,error}=await c.auth.admin.inviteUserByEmail(email,{redirectTo:`${process.env.SITE_URL}/connexion`});
    if(error)throw error;
    const {error:pe}=await c.from('profiles').upsert({id:data.user.id,role});
    if(pe)throw pe;
    return reply(200,{sent:true,role});
  }catch(error){return reply(400,{error:error?.message||'Invitation impossible'});}
};
