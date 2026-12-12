'use strict';
(() => {
  const model=window.QModel;
  const config=window.quadernoConfig ?? {};
  const key='quaderno-data-v1';
  const sessionKey='quaderno-session-v1';
  const cloud=typeof config.supabaseUrl==='string' && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.supabaseUrl) && typeof config.publishableKey==='string' && config.publishableKey.length>20;
  let revision=0, session, refreshPromise=null;
  let backup;
  try {backup=window.sessionStorage;session=JSON.parse(backup.getItem(sessionKey));} catch {session=null;}
  const localRead=()=>model.readState(JSON.parse(localStorage.getItem(key) ?? '{}'));
  function sessionWrite(value) {
    session=value;
    try { if (value) backup?.setItem(sessionKey,JSON.stringify(value)); else backup?.removeItem(sessionKey); } catch {}
  }
  async function request(path,{method='GET',body,token}={}) {
    const response=await fetch(config.supabaseUrl+path,{method,headers:{apikey:config.publishableKey,...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
    const value=await response.json().catch(()=>null);
    if (!response.ok) {
      const error=new Error(value?.code==='40001'?'Il quaderno è cambiato su un altro dispositivo. Aggiorna i dati prima di riprovare.':response.status===401?'Accesso scaduto o credenziali non valide.':response.status===403?'Profilo senza accesso al quaderno.':'Il servizio online non ha completato la richiesta.');
      error.status=response.status;
      throw error;
    }
    return value;
  }
  function accept(value) {
    if (!value?.access_token || !value?.refresh_token) throw new Error('Sessione non valida.');
    sessionWrite({access:value.access_token,refresh:value.refresh_token,until:Date.now()+Number(value.expires_in||3600)*1000});
    return session.access;
  }
  async function token() {
    if (!session) throw new Error('Accedi per aprire il quaderno.');
    if (Date.now()<session.until-45000) return session.access;
    refreshPromise ??= request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh}}).then(accept).catch(error=>{if([400,401,403].includes(error.status)) sessionWrite(null); throw error;}).finally(()=>{refreshPromise=null;});
    return refreshPromise;
  }
  async function login(email,password) {
    accept(await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}));
    try {return await load();} catch (error) {sessionWrite(null); throw error;}
  }
  async function logout() {
    try {if (cloud && session) await request('/auth/v1/logout?scope=local',{method:'POST',token:await token()});} finally {sessionWrite(null); revision=0;}
  }
  async function load() {
    if (!cloud) return localRead();
    const result=await request('/rest/v1/rpc/quaderno_read',{method:'POST',body:{},token:await token()});
    if (!result || !Number.isSafeInteger(result.revision)) throw new Error('Risposta del quaderno non valida.');
    const data=model.readState(result.state);
    revision=result.revision;
    return data;
  }
  async function save(change,current) {
    if (cloud) {
      const next=structuredClone(current);
      change(next);
      model.readState(next);
      const result=await request('/rest/v1/rpc/quaderno_save',{method:'POST',body:{expected_revision:revision,new_state:next},token:await token()});
      if (!Number.isSafeInteger(result)) throw new Error('Salvataggio da verificare. Ricarica il quaderno.');
      revision=result;
      return next;
    }
    const write=()=>{
      const next=localRead();
      change(next);
      model.readState(next);
      localStorage.setItem(key,JSON.stringify(next));
      return next;
    };
    return navigator.locks?.request ? navigator.locks.request(key,write) : write();
  }
  const hasSellers=cloud&&typeof config.sellersFunction==='string'&&/^[a-z0-9][a-z0-9-]{0,80}$/.test(config.sellersFunction);
  async function sellers() {
    if (!hasSellers) return [];
    return model.readSellers(await request('/functions/v1/'+config.sellersFunction,{token:await token()}));
  }
  window.QStore={key,cloud,hasSellers,hasSession:()=>Boolean(session),login,logout,load,save,sellers};
})();
