function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error('Missing configuration');
  return value;
}

Deno.serve(async (request: Request): Promise<Response> => {
  const origin = request.headers.get('Origin');
  const headers = new Headers({'Content-Type':'application/json','Cache-Control':'private, no-store','Vary':'Origin'});
  const result = (body: unknown, status: number) => new Response(JSON.stringify(body),{status,headers});
  try {
    if (origin && origin !== required('QUADERNO_WEB_ORIGIN')) return result({error:'Origin not allowed'},403);
    if (origin) headers.set('Access-Control-Allow-Origin',origin);
    headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type');
    headers.set('Access-Control-Allow-Methods','GET, OPTIONS');
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if (request.method!=='GET') return result({error:'Method not allowed'},405);
    const authorization=request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return result({error:'Authentication required'},401);
    const auth = await fetch(required('SUPABASE_URL')+'/auth/v1/user',{headers:{authorization,apikey:required('QUADERNO_PUBLISHABLE_KEY')},signal:AbortSignal.timeout(6000)});
    if (!auth.ok) return result({error:'Authentication required'},401);
    const user = await auth.json();
    if (user.id!==required('QUADERNO_OWNER_ID')) return result({error:'Access denied'},403);
    const sellers = required('SELLERS_URL'), key = required('SELLERS_PUBLISHABLE_KEY');
    const login = await fetch(sellers+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
      body:JSON.stringify({email:required('SELLERS_READER_EMAIL'),password:required('SELLERS_READER_PASSWORD')}),signal:AbortSignal.timeout(6000)
    });
    if (!login.ok) return result({error:'Source unavailable'},502);
    const token=(await login.json()).access_token;
    if (typeof token!=='string') return result({error:'Source unavailable'},502);
    const source=await fetch(sellers+'/rest/v1/rpc/quaderno_sellers_quote_snapshot',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(6000)
    });
    if (!source.ok) return result({error:'Source unavailable'},502);
    const body=await source.json();
    if (body?.complete!==true||!Array.isArray(body.items)) return result({error:'Source incomplete'},502);
    return result(body,200);
  } catch {
    return result({error:'Source unavailable'},502);
  }
});
