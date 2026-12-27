// Manual end-to-end check against a newly provisioned, synthetic sandbox tenant.
// Run only against your own deployment. Never print keys, AWBs, or message bodies.
import {TMS} from './tms.mjs'
import assert from 'node:assert/strict'
import {ist} from './agent.mjs'
const origin=process.argv[2]||'http://localhost:7860'
const response=await fetch('https://d2fx6o52qv8n2b.cloudfront.net/v1/sandbox/tenants',{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Relay smoke '+Date.now()})
})
assert.ok(response.ok,'Sandbox tenant request failed '+response.status)
const tenant=await response.json(),key=tenant.api_key||tenant.key||tenant.tms_api_key
assert.ok(key,'Expected sandbox API key')
const client=new TMS(key)
const rows=[]
for await(const page of client.pages()){
 rows.push(...page)
 if(new Set(rows.map(e=>e.reason_code)).size>=5||rows.length>=250)break
}
assert.ok(rows?.length,'Missing feed data')
console.log('Sandbox feed available')
async function post(path,data){
 const res=await fetch(origin+'/api/eval/conversations'+path,{
  method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',body:JSON.stringify(data)
 })
 assert.ok(res.ok,'Hook failed '+res.status)
 return res.json()
}
const tomorrow=new Date(Date.parse(ist())+86400000)
const skipSunday=tomorrow.getUTCDay()===0
const expectedDay=new Date(+tomorrow+(skipSunday?86400000:0)).toISOString().slice(0,10)
const targets=[
 ['CUSTOMER_NOT_REACHABLE','I do not want to cancel. '+(skipSunday?'Day after tomorrow':'Tomorrow')+' afternoon please','yes'],
 ['CUSTOMER_REFUSED','I never ordered this. Cancel it.','yes'],
 ['COD_NOT_READY','Pay online please','yes'],
 ['FUTURE_DELIVERY_REQUESTED','STOP'],
 ['ADDRESS_ISSUE','address','yes']
]
for(const [reason,first,confirm] of targets){
 const e=rows.find(r=>r.reason_code===reason)
 assert.ok(e,'Missing example for '+reason)
 const path='shipments/'+encodeURIComponent(e.awb)
 const before=await client.call(path)
 const session=await post('',{awb:e.awb,tms_api_key:key})
 assert.ok(session.conversation_id&&session.messages[0]?.text)
 const send=text=>post('/'+session.conversation_id+'/messages',{text})
 const text=first==='address'?'Flat 301, Main Street, near Central Park, '+e.address.pincode:first
 const proposal=await send(text)
 if(reason==='CUSTOMER_NOT_REACHABLE'){
  const label=proposal.messages[0]?.text||''
  assert.ok(label.includes(expectedDay)&&label.includes('afternoon'),'Expected a reschedule proposal, never a return')
  console.log('Negated cancellation proposed the correct afternoon slot')
 }
 if(confirm){
  assert.ok(proposal.messages.length)
  const result=await send(confirm)
  assert.ok(result.messages.length)
 }else assert.equal(proposal.messages.length,0)
 const after=await client.call(path)
 const events=s=>s.timeline||s.shipment?.timeline||[]
 console.log(reason,'timeline length',events(before).length,'to',events(after).length)
 assert.equal(events(after).length,events(before).length+1,'Expected exactly one timeline event')
 if(confirm){
  const duplicate=await send(confirm)
  assert.equal(duplicate.messages.length,0)
  const checked=await client.call(path)
  assert.equal(events(checked).length,events(after).length,'Duplicate confirmation caused another write')
 }
}
