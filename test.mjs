import test from 'node:test'
import assert from 'node:assert/strict'
import {start,reply,tick} from './agent.mjs'
import {TMS} from './tms.mjs'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {Readable} from 'node:stream'
import {randomUUID} from 'node:crypto'
const base={awb:'TEST-1',ndr_id:'N1',reason_code:'CUSTOMER_NOT_REACHABLE',brand:'Test',address:{city:'Delhi'}}
const api={serviceable:async p=>p==='110016',write:async()=>{}}
const say=(c,t)=>reply(c,t,api,()=>{},'2026-12-25')
test('Sunday and out-of-window dates cannot be confirmed',async()=>{
 for(const t of ['day after tomorrow afternoon','2026-12-29 morning','2026-12-24 evening']){
  const c=start(base);await say(c,t);await say(c,'yes');assert.equal(c.status,'waiting');assert.ok(!c.draft)
 }
})
test('collect date and slot over multiple messages and replace a proposal',async()=>{
 const c=start(base);for(const t of ['tomorrow','morning','evening','yes'])await say(c,t)
 assert.equal(c.outcome.date,'2026-12-26');assert.equal(c.outcome.slot,'evening')
})
test('unserved PIN rejected before any address write',async()=>{
 const c=start(base);await say(c,'Flat 12, Main Road, near Park, 999999')
 assert.equal(c.rejected,'999999');assert.ok(!c.draft)
 await say(c,'110016');await say(c,'yes');assert.equal(c.outcome.landmark,'Park')
})
test('STOP overrides takeover and suppresses reminders',async()=>{
 const c=start(base);c.status='human';await say(c,'STOP');const n=c.events.length
 await say(c,'hi');tick(c,1,c.created+100);assert.equal(c.events.length,n);assert.equal(c.status,'opted_out')
})
test('commercial demands invalidate earlier proposal',async()=>{
 const c=start(base);for(const t of ['tomorrow morning','give me a discount','yes'])await say(c,t)
 assert.equal(c.status,'waiting');assert.ok(!c.draft)
})
test('brand action restrictions send case to ops',async()=>{
 const c=start({...base,brand:'Demo Limited'});await say(c,'pay online');assert.equal(c.status,'human')
})
test('lost response and 500 retry reuse one write key',async()=>{
 const seen=new Set();let calls=0
 const client=new TMS('a',async(url,init)=>{
  seen.add(init.headers['Idempotency-Key']);calls++
  if(calls===1)throw Error('response lost')
  return new Response('{}',{status:calls===2?500:200})
 },async()=>{})
 const c=start(base);await say(c,'tomorrow afternoon')
 await reply(c,'yes',client,()=>{},'2026-12-25')
 assert.equal(calls,3);assert.equal(seen.size,1);assert.ok([...seen][0]);assert.equal(c.status,'resolved')
})
test('follow next_page and respect Retry-After',async()=>{
 let i=0,delay
 const client=new TMS('b',async url=>{
  if(!i++)return new Response('',{status:429,headers:{'Retry-After':'2'}})
  const first=new URL(url).searchParams.get('page')==='1'
  return Response.json({items:[{awb:first?'other':'target'}],next_page:first?2:null})
 },async ms=>{delay=ms})
 assert.equal((await client.find('target')).awb,'target');assert.equal(delay,2000)
})
test('31st request must wait for quota',async()=>{
 const client=new TMS('quota',null,async ms=>{assert.ok(ms>59000);throw Error('quota')})
 for(let i=0;i<30;i++)await client.permit()
 await assert.rejects(client.permit(),/quota/)
})
test('replay all supplied events without logging customer data',{skip:!process.env.EVENTS},()=>{
 const rows=readFileSync(process.env.EVENTS,'utf8').trim().split('\n').map(JSON.parse)
 assert.equal(rows.length,2000)
 for(const e of rows){
  const c=start(e);assert.ok(c.events[1].text);assert.ok(!JSON.stringify(c).includes(e.customer.phone))
 }
})
process.env.DATA_DIR=mkdtempSync(tmpdir()+'/relay-')
process.env.ENABLE_EVAL='1';process.env.TMS_API_KEY='';process.env.OPS_TOKEN=randomUUID()
const {handler}=await import('./server.mjs')
async function request(url,body,auth){
 const req=Readable.from(body?[JSON.stringify(body)]:[])
 Object.assign(req,{url,method:body?'POST':'GET',headers:{'content-type':'application/json',authorization:auth}})
 let status,result
 await handler(req,{setHeader(){},writeHead(s){status=s},end(data){result=JSON.parse(data)}})
 return {http:status,...result}
}
test('eval hooks, isolation, repeated start and concurrent confirmations',async()=>{
 const original=global.fetch
 const writes=[]
 try{
  global.fetch=async(url,opt)=>{
   if(opt.method==='GET')return Response.json({items:[base],next_page:null})
   writes.push(url);return Response.json({ok:true})
  }
  const path='/api/eval/conversations',body={awb:base.awb,tms_api_key:randomUUID()}
  const a=await request(path,body),b=await request(path,body)
  assert.equal(a.http,200);assert.equal(a.conversation_id,b.conversation_id);assert.ok(a.messages[0].text)
  const id=a.conversation_id,post=text=>request(path+'/'+id+'/messages',{text})
  assert.equal((await request('/api/cases/'+id)).http,404)
  assert.equal((await request('/api/cases/'+id,null,'Bearer '+process.env.OPS_TOKEN)).http,200)
  await post('pay online');const result=await Promise.all([post('yes'),post('yes')])
  assert.equal(writes.length,1);assert.match(writes[0],/payment-mode$/)
  assert.equal(result.flatMap(r=>r.messages).length,1)
  assert.ok(!readFileSync(process.env.DATA_DIR+'/rescue.db').includes(body.tms_api_key))
  await post('STOP');assert.match(writes[1],/opt-out$/);assert.deepEqual((await post('hi')).messages,[])
 }finally{global.fetch=original}
})
test('desk takeover, canned message, resume and transcript',async()=>{
 const {id}=await request('/api/cases',{reason:2}),path='/api/cases/'+id
 await request(path+'/takeover',{});assert.deepEqual((await request(path+'/messages',{text:'hi'})).messages,[])
 await request(path+'/operator',{choice:1});await request(path+'/resume',{})
 const r=await request(path);assert.equal(r.status,'waiting');assert.ok(r.events.some(e=>e.role==='operator'))
})
test('local intent fallback proposes only, and negation cancels',async()=>{
 const c=start(base);await say(c,'please send it back to the seller')
 assert.equal(c.draft.action,'rto');assert.equal(c.status,'waiting')
 await say(c,'do not return');assert.ok(!c.draft)
 await say(c,'I do not want to pay online');assert.ok(!c.draft)
})
test('negated returns keep the requested slot in all four languages',async()=>{
 for(const text of [
  'I do not want to cancel. Tomorrow afternoon please',
  'I don’t want to return this, tomorrow afternoon please',
  'Please do not send it back. Tomorrow afternoon',
  'Cancel mat karo, kal dopahar',
  'Wapas nahi bhejna, kal dopahar',
  'ऑर्डर रद्द मत करो, कल दोपहर',
  'वापस नहीं भेजना। कल दोपहर',
  'ரத்து செய்ய வேண்டாம். நாளை மதியம்',
  'திருப்பி அனுப்பாதீர்கள். நாளை மதியம்'
 ]){
  const c=start(base),writes=[]
  const deliver=t=>reply(c,t,{write:async(_,p)=>writes.push(p.path)},()=>{},'2026-12-27')
  await deliver(text)
  assert.equal(c.draft?.action,'reattempt',text)
  assert.equal(c.draft.data.slot,'afternoon')
  assert.equal(c.draft.data.date,'2026-12-28')
  assert.deepEqual(writes,[])
  await deliver('yes');await deliver('yes')
  assert.deepEqual(writes,['reattempt'])
 }
})
test('negation withdraws an earlier return, even if followed by yes',async()=>{
 for(const text of ['I do not want to cancel','dont cancel','No cancellation please','cancel nahi karna','रद्द नहीं करना','ரத்து செய்யாதீர்கள்']){
  const c=start(base)
  await say(c,'cancel this order');assert.equal(c.draft.action,'rto')
  await say(c,text);await say(c,'yes')
  assert.ok(!c.draft&&!c.outcome,text)
 }
})
test('explicit returns still require confirmation and hello is not abuse',async()=>{
 const c=start(base)
 await say(c,'Hello');assert.equal(c.status,'waiting')
 await say(c,'I do not want this parcel. Please cancel it.')
 assert.equal(c.draft?.action,'rto');assert.ok(!c.outcome)
 await say(c,'yes');assert.equal(c.action,'rto')
})
