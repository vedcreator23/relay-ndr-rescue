import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
export const digest=s=>createHash('sha256').update(s).digest('hex')
const limits=new Map()
export class TMS {
 constructor(key,transport=fetch,sleep=wait){
  this.key=key;this.transport=transport;this.sleep=sleep
 }
 async permit(){
  const k=digest(this.key)
  for(;;){
   const now=Date.now(),times=(limits.get(k)||[]).filter(t=>now-t<60000)
   limits.set(k,times)
   if(times.length<30){times.push(now);return}
   await this.sleep(60010+times[0]-now)
  }
 }
 async call(path,data,id){
  for(let i=0;i<5;i++){
   await this.permit()
   let retry=0
   try{
    const r=await this.transport('https://d2fx6o52qv8n2b.cloudfront.net/v1/'+path,{
     method:data?'POST':'GET',signal:AbortSignal.timeout(8000),redirect:'error',
     headers:{Authorization:'Bearer '+this.key,'Content-Type':'application/json',...(id?{'Idempotency-Key':id}:{})},
     body:data?JSON.stringify(data):undefined
    })
    if(r.ok){const body=await r.text();return body?JSON.parse(body):{}}
    if(r.status<500&&![408,429].includes(r.status))throw Object.assign(Error('TMS rejected'),{status:r.status})
    const value=r.headers.get('retry-after')
    retry=Number(value)*1000||Date.parse(value)-Date.now()||0
   }catch(e){if(e.status)throw e}
   if(i<4)await this.sleep(Math.max(retry,300*2**i+Math.random()*200))
  }
  throw Error('TMS unavailable')
 }
 async *pages(awb){
  let page=1
  const seen=new Set()
  while(page&&!seen.has(page)){
   seen.add(page)
   const res=await this.call('ndr?status=open&page='+page+'&per_page=50'+(awb?'&awb='+encodeURIComponent(awb):''))
   const rows=res.items||res.events||res.ndrs||res.results||res.data?.items||res.data||res
   if(!Array.isArray(rows))throw Error('Invalid feed')
   yield rows
   page=Number(res.next_page??res.pagination?.next_page)
  }
 }
 async find(awb){
  for await(const rows of this.pages(awb)){
   const e=rows.find(x=>x.awb===awb)
   if(e)return e
  }
  throw Object.assign(Error('No open NDR'),{status:404})
 }
 async serviceable(pin){
  try{
   const r=await this.call('pincodes/'+pin)
   return (r.serviceable??r.is_serviceable??r.data?.serviceable)===true
  }catch(e){if([400,404,422].includes(e.status))return false;throw e}
 }
 write(c,p){
  const id=digest(JSON.stringify([c.ndr,c.awb,p.path,p.data]))
  return this.call('shipments/'+encodeURIComponent(c.awb)+'/'+p.path,p.data,id)
 }
}
