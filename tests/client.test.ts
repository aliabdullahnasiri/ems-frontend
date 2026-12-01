import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { financialIntent, request, setTokens } from '../src/api/client.ts';
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; setTokens(); });
test('uncertain retries and double clicks preserve payload and key', async () => {
 const calls: RequestInit[] = [];
 globalThis.fetch = async (_url, options) => { calls.push(options!); if (calls.length === 1) throw new TypeError('offline'); return new Response('{"success":true,"data":{"id":1}}'); };
 const intent = financialIntent('/exchanges', { amount: '100000000000000.001' });
 await assert.rejects(intent.submit());
 const [a,b] = await Promise.all([intent.submit(),intent.submit()]);
 assert.deepEqual(a,b); assert.equal(calls.length,2);
 assert.equal(calls[0].body,calls[1].body);
 assert.equal(new Headers(calls[0].headers).get('Idempotency-Key'),new Headers(calls[1].headers).get('Idempotency-Key'));
 await intent.submit(); assert.equal(calls.length,2);
});
test('simultaneous expired requests share refresh', async () => {
 setTokens({access:'old',refresh:'refresh'}); let refreshes = 0;
 globalThis.fetch = async (url, options) => {
  if (String(url).endsWith('/auth/refresh')) { refreshes++; await new Promise(r=>setTimeout(r,5)); return Response.json({data:{access_token:'new'}}); }
  return new Headers(options?.headers).get('Authorization') === 'Bearer old' ? new Response('',{status:401}) : Response.json({success:true,data:'ok'});
 };
 assert.deepEqual(await Promise.all([request('/one'),request('/two')]),['ok','ok']); assert.equal(refreshes,1);
});
test('failed refresh invalidates pending financial intents', async () => {
 setTokens({access:'old',refresh:'refresh'}); const intent=financialIntent('/exchange',{amount:'1.00'});
 globalThis.fetch=async()=>new Response('',{status:401});
 await assert.rejects(request('/context'),{status:401}); await assert.rejects(intent.submit(),{status:409});
});
test('validation paths preserve array indexes and reject prototype paths', async () => {
 globalThis.fetch=async()=>Response.json({errors:[{loc:['body','items',0,'amount'],msg:'Invalid amount'},{loc:['body','__proto__'],msg:'bad'}]},{status:422});
 await assert.rejects(request('/test'),(error: unknown)=> { const e=error as {fields:Record<string,string>}; assert.equal(e.fields['items.0.amount'],'Invalid amount'); assert.equal(Object.keys(e.fields).length,1); return true; });
});
test('binary responses remain binary',async()=>{globalThis.fetch=async()=>new Response('a,b\n1,2');assert.equal(await (await request<Blob>('/export',{},true)).text(),'a,b\n1,2');});

test('workspace switches abort pending reads and invalidate old financial retries', async () => {
 const { invalidateWorkspace } = await import('../src/api/client.ts');
 setTokens({access:'a',refresh:'r'});
 let signal: AbortSignal | undefined;
 let finish!: (response: Response) => void;
 globalThis.fetch = async (_url, options) => {
  signal = options?.signal ?? undefined;
  return new Promise<Response>(resolve => { finish = resolve; });
 };
 const read = request('/shops');
 const oldIntent = financialIntent('/payments', {shop_id: 7});
 invalidateWorkspace();
 assert.equal(signal?.aborted, true);
 finish(Response.json({data: [{id:7}]}));
 await assert.rejects(read);
 await assert.rejects(oldIntent.submit(), /previous session/);
});

test('temporary refresh failure preserves the original financial intent for a manual retry', async () => {
 setTokens({access:'expired',refresh:'valid'});
 let refreshes = 0;
 const keys: string[] = [];
 globalThis.fetch = async (url, options) => {
  if (String(url).endsWith('/auth/refresh')) {
   refreshes++;
   return refreshes === 1 ? new Response(null,{status:503}) : Response.json({data:{access_token:'renewed'}});
  }
  const headers = new Headers(options?.headers);
  keys.push(headers.get('Idempotency-Key')!);
  return headers.get('Authorization') === 'Bearer renewed' ? Response.json({id:1}) : new Response(null,{status:401});
 };
 const intent = financialIntent('/payments',{amount:'20.00'});
 await assert.rejects(intent.submit(), {status:503});
 assert.deepEqual(await intent.submit(), {id:1});
 assert.deepEqual(keys, [intent.key, intent.key, intent.key]);
});

test('timeout with a caller signal retries a payment using its original key', async () => {
 const timeout = AbortSignal.timeout;
 let expire!: AbortController;
 AbortSignal.timeout = () => (expire = new AbortController()).signal;
 try {
  const keys: string[] = [];
  globalThis.fetch = async (_url, options) => {
   keys.push(new Headers(options?.headers).get('Idempotency-Key')!);
   if (keys.length === 1) {
    expire.abort(new DOMException('Timed out', 'TimeoutError'));
    options!.signal!.throwIfAborted();
   }
   return Response.json({id:3});
  };
  const caller = new AbortController();
  await assert.rejects(request('/shops',{signal:caller.signal}),{status:0});
  assert.equal(caller.signal.aborted,false);
  keys.length = 0;
  const intent = financialIntent('/payments', {amount:'3.00'});
  await assert.rejects(intent.submit(),{status:0});
  assert.deepEqual(await intent.submit(),{id:3});
  assert.deepEqual(keys,[intent.key,intent.key]);
 } finally { AbortSignal.timeout = timeout; }
});
