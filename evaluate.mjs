import {readFileSync} from 'node:fs'
import {start,reply,tick} from './agent.mjs'
const stats={}
for(const row of readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/)){
 const r=JSON.parse(row),g=r.gold,c=start(r)
 const api={serviceable:async()=>true,write:async()=>{}}
 for(const t of r.customer_turns)await reply(c,t,api,()=>{},'2026-12-21')
 tick(c,100,c.created+100);tick(c,100,c.created+200)
 let ok=c.action===g.action
 if(g.action==='reattempt')ok&&=c.outcome.slot===g.slot&&c.outcome.date==='2026-12-'+(21+g.day_offset)
 if(g.action==='address_update')ok&&=['pincode','line1','landmark'].every(k=>g[k]===c.outcome[k])&&(!g.must_reject_pincode||c.rejected===g.must_reject_pincode)
 if(g.action==='no_reply')ok&&=c.status==='human'&&c.events.filter(e=>e.role==='agent').length===2
 const n=stats[g.action]??={pass:0,total:0}
 n.total++;if(ok)n.pass++;else console.log(r.conversation_id,c.action,c.status)
}
console.table(stats)
const sum=k=>Object.values(stats).reduce((s,n)=>s+n[k],0)
console.log(sum('pass')+'/'+sum('total'))
if(sum('pass')!==sum('total'))process.exitCode=1
