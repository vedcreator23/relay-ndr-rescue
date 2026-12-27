import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {start,reply,tick,deliver,event} from './agent.mjs'
import {TMS,digest} from './tms.mjs'
const env=process.env,dir=env.DATA_DIR||'./data'
mkdirSync(dir,{recursive:true,mode:0o700})
if(!existsSync(dir+'/key'))writeFileSync(dir+'/key',randomBytes(32),{mode:0o600})
const secret=readFileSync(dir+'/key')
function seal(value){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv)
 const body=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),body])
}
function open(bytes){
 const d=createDecipheriv('aes-256-gcm',secret,bytes.slice(0,12))
 d.setAuthTag(bytes.slice(12,28))
 return JSON.parse(Buffer.concat([d.update(bytes.slice(28)),d.final()]).toString())
}
const db=new DatabaseSync(dir+'/rescue.db')
db.exec('CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, tenant TEXT, awb TEXT, body BLOB, UNIQUE(tenant,awb))')
const cases=new Map(),byAwb=new Map(),locks=new Map()
function index(c){cases.set(c.id,c);byAwb.set(c.tenant+':'+c.awb,c)}
for(const row of db.prepare('SELECT body FROM cases').all())index(open(row.body))
function save(c){
 db.prepare('INSERT OR REPLACE INTO cases VALUES (?,?,?,?)').run(c.id,c.tenant,c.awb,seal(c))
 index(c)
}
function add(e,key=''){
 const tenant=key?digest(key):'demo'
 const old=byAwb.get(tenant+':'+e.awb)
 if(old)return old
 const c={...start(e),tenant,key}
 save(c);return c
}
const reasons=['CUSTOMER_NOT_REACHABLE','ADDRESS_ISSUE','COD_NOT_READY','CUSTOMER_REFUSED','FUTURE_DELIVERY_REQUESTED']
function demo(i,awb){
 return add({awb,brand:['Wakefit','boAt','Plum','Bewakoof','Mamaearth'][i],reason_code:reasons[i],language:['en','hinglish','ta','hi','en'][i],city:'Bengaluru'})
}
reasons.forEach((_,i)=>demo(i,'DEMO-100'+i))
const api=c=>c.key?new TMS(c.key):{serviceable:async pin=>pin!=='999999',write:async()=>{}}
async function lock(id,fn){
 const p=(locks.get(id)||Promise.resolve()).catch(()=>{}).then(fn)
 locks.set(id,p)
 try{return await p}finally{if(locks.get(id)===p)locks.delete(id)}
}
async function attempt(c,fn){
 try{await fn();delete c.retryAt}
 catch(e){
  event(c,'system','TMS error · '+(e.status||'timeout / unavailable'))
  if(c.pending&&(!e.status||c.pending.path==='opt-out'))c.retryAt=Date.now()+60000
  else{delete c.pending;c.status='human';delete c.retryAt}
  throw e
 }finally{save(c)}
}
const delay=Number(env.REMINDER_MINUTES||30)*60000
const timer=setInterval(()=>{
 for(const c of cases.values()){
  if(locks.has(c.id))continue
  if(c.pending&&(!c.retryAt||c.retryAt<=Date.now())){
   lock(c.id,()=>attempt(c,()=>deliver(c,api(c),save))).catch(()=>{})
  }else{
   const count=c.events.length;tick(c,delay)
   if(c.events.length!==count)save(c)
  }
 }
},5000)
async function poll(){
 try{
  for await(const rows of new TMS(env.TMS_API_KEY).pages())for(const row of rows)if(row.awb)add(row,env.TMS_API_KEY)
 }catch{console.warn('Feed temporarily unavailable')}
 finally{setTimeout(poll,120000)}
}
timer.unref()
if(env.TMS_API_KEY)poll()
const html=readFileSync('index.html')
const fail=status=>{throw Object.assign(Error(),{status})}
const messages=(c,n=0)=>c.events.slice(n).filter(e=>e.role==='agent').map(e=>({text:e.text}))
const routes=/^\/api\/(eval\/conversations|cases)\/([\da-f-]+)(?:\/(messages|takeover|resume|operator))?$/
export async function handler(req,res){
 const path=req.url.split('?')[0],post=req.method==='POST'
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
  if(path==='/'&&!post){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)}
  if(path==='/health')return send({ok:true})
  if(req.method!=='GET'&&!post)fail(405)
  const auth=req.headers.authorization
  const ops=!!env.OPS_TOKEN&&auth==='Bearer '+env.OPS_TOKEN
  if(auth&&!ops)fail(403)
  const visible=c=>c.tenant==='demo'||ops
  let b={}
  if(post){
   if(!req.headers['content-type']?.includes('application/json'))fail(415)
   let buf=''
   req.setEncoding('utf8')
   for await(const chunk of req){buf+=chunk;if(buf.length>12000)fail(413)}
   try{b=JSON.parse(buf)}catch{fail(400)}
   if(!b||typeof b!=='object')fail(400)
  }
  if(path.startsWith('/api/eval/')&&env.ENABLE_EVAL!=='1')fail(404)
  if(path==='/api/eval/conversations'&&post){
   const {awb,tms_api_key:key}=b
   if(typeof awb!=='string'||!/^[\w-]{1,100}$/.test(awb)||typeof key!=='string'||!key.trim()||key.length>1024)fail(400)
   const c=byAwb.get(digest(key)+':'+awb)||add(await new TMS(key).find(awb),key)
   return send({conversation_id:c.id,messages:c.status==='opted_out'?[]:messages(c).slice(0,1)})
  }
  if(path==='/api/cases'){
   if(post){
    if(!Number.isInteger(b.reason)||!reasons[b.reason])fail(400)
    return send({id:demo(b.reason,'DEMO-'+randomBytes(4).toString('hex')).id})
   }
   const rows=[...cases.values()].filter(visible).filter(c=>ops||c.tenant==='demo').map(c=>({
    id:c.id,awb:c.awb,brand:c.brand,status:c.status,reason:c.reason,lang:c.lang,created:c.created,closed:c.closed,action:c.action,
    sent:c.events.filter(e=>['agent','operator'].includes(e.role)).length,updated:c.events.at(-1).at,live:!!c.key
   }))
   return send({rows,ops,cost:Number(env.MESSAGE_INR||0.5)})
  }
  const [,kind,id,action]=path.match(routes)||[]
  const c=cases.get(id),evalMode=kind==='eval/conversations'
  if(!c||(evalMode?(!c.key||action!=='messages'||!post):!visible(c)))fail(404)
  if(!post&&!action)return send({events:c.events,status:c.status})
  if(!post)fail(405)
  await lock(id,async()=>{
   const n=c.events.length
   if(action==='messages'){
    if(typeof b.text!=='string'||!b.text.trim()||b.text.length>1500)fail(400)
    await attempt(c,()=>reply(c,b.text,api(c),save))
   }else if(action==='takeover'&&c.status==='waiting'){c.status='human';event(c,'system','Desk took over')}
   else if(action==='resume'&&c.status==='human'){c.status='waiting';delete c.draft;event(c,'system','Agent resumed')}
   else if(action==='operator'&&c.status==='human'&&Number.isInteger(b.choice)&&[0,1,2].includes(b.choice)){
    event(c,'operator',['I am checking with the courier.','Please confirm the house number and nearest landmark.','Which day and time would suit you?'][b.choice])
   }else fail(409)
   save(c);send({messages:messages(c,n)})
  })
 }catch(e){send({error:e.status===404?'Not found':'Request failed',status:e.status||503},e.status||503)}
}
if(process.argv[1]===fileURLToPath(import.meta.url))createServer(handler).listen(Number(env.PORT||7860),'0.0.0.0',()=>console.log('Rescue desk ready'))
