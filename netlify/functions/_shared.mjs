import { createClient } from '@supabase/supabase-js';
export const db=()=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
export const reply=(statusCode,body)=>({statusCode,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify(body)});
export async function userFrom(event,client){const h=event.headers.authorization||event.headers.Authorization||'';if(!h.startsWith('Bearer '))return null;const {data}=await client.auth.getUser(h.slice(7));return data.user||null;}
export async function adminOnly(event,client){const u=await userFrom(event,client);if(!u)return null;const {data}=await client.from('profiles').select('role').eq('id',u.id).maybeSingle();return data?.role==='admin'?u:null;}
