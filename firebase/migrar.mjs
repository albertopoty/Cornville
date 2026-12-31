// Copia única de Supabase a Firebase. Conserva el mismo id de cada jugador, así su partida local sigue siendo suya.
// Uso: node firebase/migrar.mjs export.json ID_PROYECTO      (credenciales: gcloud o GOOGLE_APPLICATION_CREDENTIALS)
// Se puede repetir: no pisa partidas que en Firebase ya sean más nuevas.
// export.json lleva datos personales: nunca al repositorio. Se saca con firebase/exportar.sql
import {readFileSync} from 'node:fs';
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
const[file,projectId]=process.argv.slice(2),X=JSON.parse(readFileSync(file,'utf8'));
initializeApp({projectId,...(process.env.FIRESTORE_EMULATOR_HOST?{}:{credential:applicationDefault()})});
const db=getFirestore(),ts=s=>s?Timestamp.fromDate(new Date(s)):null;
const have=new Set((await getAuth().getUsers(X.users.map(u=>({uid:u.id})))).users.map(u=>u.uid)),nu=X.users.filter(u=>!have.has(u.id));
if(nu.length){const r=await getAuth().importUsers(nu.map(u=>({uid:u.id,email:u.email,emailVerified:true,displayName:u.name||undefined,
 metadata:{creationTime:new Date(u.created_at).toUTCString()},providerData:[{uid:u.google_id,providerId:'google.com',email:u.email,displayName:u.name||undefined}]})));
 if(r.failureCount)throw new Error('Cuentas con error: '+JSON.stringify(r.errors))}
for(const p of X.profiles){const ref=db.doc('users/'+p.id),old=await ref.get();
 if(!old.exists||old.data().updatedAt.toMillis()<Date.parse(p.updated_at))await ref.set({name:p.name,photo:p.photo||null,level:p.level,xp:p.xp,createdAt:ts(p.created_at),updatedAt:ts(p.updated_at)})}
for(const s of X.saves){const ref=db.doc('saves/'+s.user_id),old=await ref.get(),t=s.data.t||0;
 if(!old.exists||old.data().t<t)await ref.set({json:JSON.stringify(s.data),t,updatedAt:ts(s.updated_at)})}
// abiertas y vendidas sin cobrar; las ya cobradas o retiradas no hacen falta
const n={};for(const o of X.offers){const i=n[o.seller]=(n[o.seller]??-1)+1;if(i>4){console.warn('Sin hueco para la oferta',o.id);continue}
 const ref=db.doc(`offers/${o.seller}_${i}`);if((await ref.get()).exists)continue;
 await ref.set({seller:o.seller,sellerName:o.seller_name,crop:o.crop,qty:o.qty,price:o.price,status:o.status,buyer:o.buyer||null,buyerName:o.buyer_name||null,createdAt:ts(o.created_at),soldAt:ts(o.sold_at)})}
console.log(`Cuentas ${X.users.length} (nuevas ${nu.length}), perfiles ${X.profiles.length}, partidas ${X.saves.length}, ofertas ${X.offers.length}`);
