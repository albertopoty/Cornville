// Servidor del juego: cuentas (Google), partidas en la nube y mercado de jugadores en Firebase.
// Se empaqueta en www/backend.js con `npm run backend`. El juego solo usa window.Backend.
//
// Datos en Firestore (reglas en firestore.rules):
//   users/{uid}        perfil público: name, photo, level, xp, createdAt, updatedAt
//   saves/{uid}        partida privada: json (texto; Firestore no admite listas dentro de listas), t, updatedAt
//   offers/{uid}_{0-4} ofertas del mercado: el número de hueco limita a 5 por jugador sin necesitar servidor
//   codes/{código}     código de amigo: a qué jugador pertenece. Se puede consultar uno, pero no verlos todos
//   friends/{a}_{b}    amistad entre dos jugadores (ids en orden): pending hasta que el otro acepta, luego ok
//   farms/{uid}        lo que ven tus amigos al visitarte: json con campo y ampliaciones, sin monedas ni inventario
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,browserPopupRedirectResolver,GoogleAuthProvider,signInWithPopup,signInWithCredential,reauthenticateWithPopup,reauthenticateWithCredential,onAuthStateChanged,signOut,deleteUser,connectAuthEmulator} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,doc,collection,query,where,orderBy,limit,getDocFromServer,getDocsFromServer,setDoc,deleteDoc,updateDoc,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';

const SLOTS=[0,1,2,3,4];
// sin 0/O ni 1/I/L, para poder dictar el código sin confusiones
const ABC='23456789ABCDEFGHJKMNPQRSTUVWXYZ',newCode=()=>[...crypto.getRandomValues(new Uint32Array(6))].map(n=>ABC[n%ABC.length]).join('');
// las escrituras de Firestore esperan a tener conexión: con esto nunca dejan el juego colgado
const within=(p,ms=8000)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);

function create(cfg,{native=null}={}){
 const {emu,...conf}=cfg,app=initializeApp(conf);
 // en la app de Android el inicio de sesión lo hace el sistema: no hace falta el soporte de ventanas emergentes
 const auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence],...(native?{}:{popupRedirectResolver:browserPopupRedirectResolver})});
 const db=getFirestore(app);
 if(emu){connectAuthEmulator(auth,emu.auth,{disableWarnings:true});connectFirestoreEmulator(db,emu.host,emu.port)}
 const uid=()=>{if(!auth.currentUser)throw new Error('not signed in');return auth.currentUser.uid};
 const user=id=>doc(db,'users',id),savd=id=>doc(db,'saves',id),offs=collection(db,'offers'),codes=collection(db,'codes'),frs=collection(db,'friends'),farm=id=>doc(db,'farms',id);
 const pair=(a,b)=>doc(frs,a<b?a+'_'+b:b+'_'+a);
 const offer=s=>{const d=s.data({serverTimestamps:'estimate'});return{id:s.id,seller:d.seller,seller_name:d.sellerName,crop:d.crop,qty:d.qty,price:d.price,status:d.status,buyer_name:d.buyerName,created_at:d.createdAt.toDate().toISOString(),ts:d.createdAt}};
 const provider=()=>{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p};
 const nativeCred=async()=>{const r=await native('FirebaseAuthentication','signInWithGoogle',{skipNativeAuth:true});const t=r&&r.credential&&r.credential.idToken;if(!t)throw new Error('Google no devolvió la sesión');return GoogleAuthProvider.credential(t)};
 return{
  onUser:cb=>onAuthStateChanged(auth,u=>cb(u?{id:u.uid,email:u.email||'',name:u.displayName||''}:null)),
  // en la web hay que abrir la ventana en el mismo toque del jugador: sin esperas antes de signInWithPopup
  login:()=>native?nativeCred().then(c=>signInWithCredential(auth,c)):signInWithPopup(auth,provider()),
  async logout(){await signOut(auth);if(native)await native('FirebaseAuthentication','signOut',{}).catch(()=>{})},
  // borra todos los datos del jugador y su cuenta; Google pide confirmar la identidad si la sesión no es reciente
  async deleteAccount(){const u=auth.currentUser,id=uid();
   if(Date.now()-Date.parse(u.metadata.lastSignInTime)>18e4){if(native)await reauthenticateWithCredential(u,await nativeCred());else await reauthenticateWithPopup(u,provider())}
   const[bought,mine,fr,co]=await Promise.all([getDocsFromServer(query(offs,where('buyer','==',id))),getDocsFromServer(query(offs,where('seller','==',id))),getDocsFromServer(query(frs,where('users','array-contains',id))),getDocsFromServer(query(codes,where('uid','==',id)))]);
   await Promise.all([...bought.docs.map(d=>updateDoc(d.ref,{buyer:null,buyerName:null})),...[...mine.docs,...fr.docs,...co.docs].map(d=>deleteDoc(d.ref)),deleteDoc(savd(id)),deleteDoc(farm(id))]);
   await deleteDoc(user(id));await deleteUser(u)},
  async getProfile(){const s=await getDocFromServer(user(uid()));return s.exists()?s.data():null},
  putProfile:p=>within(setDoc(user(uid()),{name:p.name,photo:p.photo||null,level:p.level,xp:p.xp,updatedAt:serverTimestamp()},{merge:true})),
  async getSave(){const s=await getDocFromServer(savd(uid()));return s.exists()?JSON.parse(s.data().json):null},
  putSave:S=>within(setDoc(savd(uid()),{json:JSON.stringify(S),t:S.t||0,updatedAt:serverTimestamp()})),
  // avisos en directo; devuelven la función para dejar de escuchar
  watchOffers(cb,err){const id=uid();return onSnapshot(query(offs,where('status','==','open'),orderBy('createdAt','desc'),limit(65)),s=>cb(s.docs.map(offer).filter(o=>o.seller!==id)),err)},
  watchMine:(cb,err)=>onSnapshot(query(offs,where('seller','==',uid())),{includeMetadataChanges:false},s=>cb(s.docs.map(offer).sort((a,b)=>b.created_at<a.created_at?-1:1)),err),
  createOffer(crop,qty,price){const id=uid();return runTransaction(db,async tx=>{
   const[me,...sl]=await Promise.all([tx.get(user(id)),...SLOTS.map(n=>tx.get(doc(offs,id+'_'+n)))]);
   const free=sl.find(s=>!s.exists());if(!free)throw new Error('max_offers');
   tx.set(free.ref,{seller:id,sellerName:me.data().name,crop,qty,price,status:'open',buyer:null,buyerName:null,createdAt:serverTimestamp(),soldAt:null})})},
  // los huecos se reutilizan: se comprueba que sigue siendo la misma oferta que vio el comprador
  buyOffer(o){const id=uid();return runTransaction(db,async tx=>{const ref=doc(offs,o.id);
   const[me,s]=await Promise.all([tx.get(user(id)),tx.get(ref)]);
   if(!s.exists()||s.data().status!=='open'||!s.data().createdAt.isEqual(o.ts))throw new Error('gone');
   tx.update(ref,{status:'sold',buyer:id,buyerName:me.data().name,soldAt:serverTimestamp()})})},
  cancelOffer(oid){return runTransaction(db,async tx=>{const ref=doc(offs,oid),s=await tx.get(ref);if(!s.exists()||s.data().status!=='open')throw new Error('gone');tx.delete(ref)})},
  // cobra ventas: la oferta se borra al cobrarla, así ningún otro dispositivo puede cobrarla otra vez
  claimSales(ids){return runTransaction(db,async tx=>{const ss=await Promise.all(ids.map(i=>tx.get(doc(offs,i))));const ok=ss.filter(s=>s.exists()&&s.data().status==='sold');ok.forEach(s=>tx.delete(s.ref));return ok.map(offer)})},
  async resetOffers(){const m=await getDocsFromServer(query(offs,where('seller','==',uid())));await Promise.all(m.docs.map(d=>deleteDoc(d.ref)))},
  // ---- amigos ----
  // mi código; se crea la primera vez. Si el elegido ya es de otro, las reglas lo rechazan y se prueba otro
  async myCode(){const id=uid(),s=await getDocsFromServer(query(codes,where('uid','==',id)));if(!s.empty)return s.docs.map(d=>d.id).sort()[0];
   for(let k=0;;k++){const c=newCode();try{await within(setDoc(doc(codes,c),{uid:id,createdAt:serverTimestamp()}));return c}catch(e){if(k>3||e.code!=='permission-denied')throw e}}},
  watchFriends(cb,err){const id=uid();return onSnapshot(query(frs,where('users','array-contains',id)),s=>cb(s.docs.map(d=>{const f=d.data();return{id:f.users.find(u=>u!==id),status:f.status,mine:f.from===id}})),err)},
  // devuelve 'sent' (falta que acepte) u 'ok' (él ya me lo había pedido: quedamos como amigos)
  async addFriend(code){const id=uid(),c=await getDocFromServer(doc(codes,code));if(!c.exists())throw new Error('no_code');const to=c.data().uid;if(to===id)throw new Error('self');
   return runTransaction(db,async tx=>{const ref=pair(id,to),s=await tx.get(ref);
    if(!s.exists()){tx.set(ref,{users:[id,to].sort(),from:id,status:'pending',createdAt:serverTimestamp()});return'sent'}
    if(s.data().status==='ok')throw new Error('already');if(s.data().from===id)return'sent';
    tx.update(ref,{status:'ok'});return'ok'})},
  acceptFriend:to=>within(updateDoc(pair(uid(),to),{status:'ok'})),
  // sirve para rechazar, cancelar y dejar de ser amigos
  removeFriend:to=>within(deleteDoc(pair(uid(),to))),
  async getPlayers(ids){const s=await Promise.all(ids.map(i=>getDocFromServer(user(i))));return s.filter(d=>d.exists()).map(d=>({id:d.id,name:d.data().name,photo:d.data().photo,level:d.data().level}))},
  async offersOf(id){const s=await getDocsFromServer(query(offs,where('seller','==',id),where('status','==','open')));return s.docs.map(offer)},
  async getFarm(id){const s=await getDocFromServer(farm(id));return s.exists()?s.data().json:null},
  putFarm:json=>within(setDoc(farm(uid()),{json,updatedAt:serverTimestamp()}))
 }}
window.Backend={create};
