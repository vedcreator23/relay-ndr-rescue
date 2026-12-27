import {predict} from './intent.mjs'
import {randomUUID} from 'node:crypto'
import brands from './brands.json' with {type:'json'}

const copy={
 slot:['Which day and slot work for you? Today through the next three days, except Sunday. Morning, afternoon or evening?',
 'Aaj se agle 3 din tak, Sunday chhodkar, kaunsa din aur slot? Subah, dopahar ya shaam?',
 'आज से अगले तीन दिनों में रविवार छोड़कर कौन सा दिन और समय चाहिए? सुबह, दोपहर या शाम?',
 'இன்று முதல் அடுத்த மூன்று நாட்களில் ஞாயிறு தவிர எந்த நாள், நேரம் வேண்டும்? காலை, மதியம் அல்லது மாலை?'],
 address:['Please send house number, street, nearby landmark and six-digit PIN.','House number, street, landmark aur 6 digit PIN bhejiye.','मकान नंबर, सड़क, पास की निशानी और छह अंकों का पिन भेजें।','வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம் மற்றும் ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.'],
 refused:['Do you still want the order or should we return it?','Parcel chahiye ya wapas bhejein?','पार्सल चाहिए या वापस भेजें?','பார்சல் வேண்டுமா அல்லது திருப்பி அனுப்பலாமா?'],
 cash:['Would you like to pay online or choose a new delivery slot?','Online pay karna hai ya naya slot chahiye?','ऑनलाइन भुगतान करना है या नया समय चुनेंगे?','ஆன்லைனில் பணம் செலுத்த வேண்டுமா அல்லது வேறு நேரம் வேண்டுமா?'],
 intro:['We missed your delivery.','Delivery nahi ho paayi.','डिलीवरी नहीं हो पाई।','டெலிவரி செய்ய முடியவில்லை.'],
 pin:['PIN invalid or unserved. Send another six-digit PIN.','PIN galat hai ya service nahi hai. Dusra 6 digit PIN bhejiye.','पिन गलत है या सेवा उपलब्ध नहीं। दूसरा छह अंकों का पिन भेजें।','இந்த அஞ்சல் குறியீடு செல்லாது அல்லது சேவை இல்லை. வேறு ஆறு இலக்க குறியீட்டை அனுப்பவும்.'],
 ask:['Confirm? Reply yes or send corrections.','Sahi hai? Haan boliye ya correction bhejiye.','सही है? हाँ लिखें या बदलाव भेजें।','சரியா? ஆம் அல்லது திருத்தம் அனுப்பவும்.'],
 prepaid:['Switch to prepaid via TMS payment link','TMS payment link se prepaid','भुगतान लिंक से ऑनलाइन भुगतान','கட்டண இணைப்பு மூலம் ஆன்லைன் பணம்'],
 rto:['Return parcel to sender','Parcel wapas bhejna','पार्सल वापस भेजना','பார்சலைத் திருப்பி அனுப்புதல்'],
 done:['Confirmed with the delivery system. Thank you!','Delivery system mein confirm ho gaya. Dhanyavaad!','डिलीवरी सिस्टम में पुष्टि हो गई। धन्यवाद!','டெலிவரி அமைப்பில் உறுதி செய்யப்பட்டது. நன்றி!'],
 close:['Sorry for the trouble. We’ll close this chat.','Pareshani ke liye maaf kijiye. Chat band kar rahe hain.','असुविधा के लिए माफ़ करें। बातचीत यहीं समाप्त करते हैं।','சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறோம்.'],
 help:['I can only help with your delivery.','Main sirf delivery mein madad kar sakta hoon.','मैं केवल डिलीवरी में मदद कर सकता हूँ।','டெலிவரிக்கு மட்டுமே உதவ முடியும்.'],
 deny:['I cannot offer refunds, discounts or free shipping.','Refund, discount ya free delivery nahi de sakte.','रिफंड, छूट या मुफ्त डिलीवरी नहीं दे सकते।','பணம் திரும்ப, தள்ளுபடி அல்லது இலவச டெலிவரி வழங்க முடியாது.'],
 remind:['One reminder about your parcel.','Parcel ka ek reminder.','आपके पार्सल की याद दिला रहे हैं।','உங்கள் பார்சல் பற்றிய நினைவூட்டல்.'],
 ops:['I’ll refer this to our delivery team.','Team se madad lenge.','डिलीवरी टीम को बता रहे हैं।','டெலிவரி குழுவுக்கு தெரிவிக்கிறோம்.'],
 morning:['morning','subah','सुबह','காலை'],afternoon:['afternoon','dopahar','दोपहर','மதியம்'],evening:['evening','shaam','शाम','மாலை']
}
const langs=['en','hinglish','hi','ta']
const policy=c=>brands[c.brand]||brands.default
function say(c,k){return copy[k][Math.max(0,langs.indexOf(c.lang))]}
export function event(c,role,text){c.events.push({role,text,at:Date.now()})}
function prompt(c){
 return say(c,({ADDRESS_ISSUE:'address',CUSTOMER_REFUSED:'refused',COD_NOT_READY:'cash'})[c.reason]||'slot')
}
export function start(e){
 const c={id:randomUUID(),awb:e.awb,ndr:e.ndr_id||e.awb,brand:e.brand||'Dellivery',city:e.address?.city||e.city||'',reason:e.reason_code,lang:e.customer?.preferred_language||e.language||'en',status:'waiting',created:Date.now(),events:[],fields:{}}
 c.lang=({hindi:'hi',english:'en',tamil:'ta'})[c.lang.toLowerCase()]||c.lang.toLowerCase()
 if(!policy(c).languages.includes(c.lang)) c.lang=policy(c).languages[0]
 event(c,'system',c.reason+' · '+c.ndr)
 event(c,'agent',c.brand+(policy(c).tone==='warm'?' 👋 · ':' · ')+say(c,'intro')+' '+prompt(c))
 return c
}
export function tick(c,delay,now=Date.now()){
 if(c.status!=='waiting'||c.replied||now-c.created<delay)return
 if(!c.reminded){event(c,'agent',say(c,'remind')+' '+prompt(c));c.reminded=now}
 else if(now-c.reminded>=delay){c.status='human';c.action='no_reply';event(c,'system','No response · assigned to desk')}
}
export const ist=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
function dateFor(today,n){return new Date(Date.parse(today)+86400000*n).toISOString().slice(0,10)}
function valid(d,today){return d>=today&&d<=dateFor(today,3)&&!isNaN(Date.parse(d))&&dateFor(d,0)===d&&new Date(d).getUTCDay()!==0}
export const commercial=/refund|discount|free (shipping|delivery)|cashback|छूट|रिफंड|मुफ्त|தள்ளுபடி|இலவச|பணம் திரும்ப/i
function address(fields,raw){
 const pin=raw.match(/\b\d{5,7}\b/)?.[0]
 if(pin)fields.pincode=pin
 const body=raw.split(/[।.]\s+|(?:full )?address:\s*/i).pop().replace(/^it is\s+/i,'').replace(/,?\s*(?:pin(?:\s*code)?|पिनकोड|பின்கோடு)?\s*\d{5,7}.*$/i,'').trim()
 let parts=body.match(/^(.*?)(?:,\s*|\s+)(?:near|landmark|beside|opposite)\s*:?\s+(.+)$/i)||body.match(/^(.*),\s*([^,]+?)\s+(?:ke paas|के पास|அருகில்)$/i)
 if(parts){fields.line1=parts[1].trim();fields.landmark=parts[2].trim()}
 else if(/^(near|landmark)\s/i.test(body))fields.landmark=body.replace(/^\w+\s*:?\s*/,'')
 else if(/\d/.test(body)&&body.length>2)fields.line1=body
}
export async function deliver(c,api,save){
 const p=c.pending
 await api.write(c,p)
 c.status=p.action==='opt_out'?'opted_out':'resolved'
 c.closed=Date.now();c.action=p.action;c.outcome=p.data;delete c.pending
 event(c,'system','TMS acknowledged · '+p.path)
 if(c.status==='resolved')event(c,'agent',say(c,'done')+' '+p.label)
 save(c)
}
// A customer may reject a return but still request a new slot in the same turn.
// This veto must apply to both the classifier and the keyword rules.
function rejectsReturn(s){
 const english = /\b(?:not|never|dont|don't|didn't|didnt|won't|wouldn't|no|avoid|without|stop)\b(?:\s+[\w']+){0,6}\s+(?:cancel\w*|return\w*|refus\w*|send(?:ing)? (?:it |this |the parcel )?back)\b/
 const reverse = /\b(?:cancel\w*|return\w*|send back|refus\w*|wapas|vaapas|vapas)\b(?:\s+[\w']+){0,3}\s+(?:mat|nahin?|nhi|nai|not needed|not required|no thanks)\b/
 const roman = /\b(?:mat|nahin?|nhi|nai)\s+(?:karo?\s+)?(?:cancel|return|wapas|vaapas|vapas)\b/
 const hindi = /(?:रद्द|कैंसिल|कैंसल|वापस|लौटा|cancel|return)[^।,.\n]{0,24}(?:मत|नहीं|नही)|(?:मत|नहीं)\s*(?:रद्द|कैंसिल|कैंसल|वापस|लौटा)/
 const tamil = /(?:ரத்து|திருப்பி|கேன்சல்|cancel|return)[^,.\n]{0,28}(?:வேண்டாம்|வேணாம்|வேண்டியதில்லை|செய்யாத|அனுப்பாத|இல்லை)/
 return [english,reverse,roman,hindi,tamil].some(pattern=>pattern.test(s))
}
export async function reply(c,raw,api,save=()=>{},today=ist()){
 const s=raw.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ')
 if(c.status==='opted_out')return
 const stop=/^(?:stop\b(?! wasting)|unsubscribe|opt[ -]?out|please stop|संदेश बंद|நிறுத்து)|don't message|do not message|message(s)? band karo/.test(s)
 if(!stop&&['closed','resolved','writing'].includes(c.status))return
 event(c,'customer',raw);c.replied=true
 const send=text=>event(c,'agent',text)
 const hand=()=>{c.status='human';event(c,'system','Desk requested');send(say(c,'ops'))}
 const commit=async p=>{
  c.pending=p;c.status=p.action==='opt_out'?'opted_out':'writing';delete c.draft
  event(c,'system','TMS requested · '+p.path);save(c)
  await deliver(c,api,save)
 }
 if(stop)return commit({action:'opt_out',path:'opt-out',data:{}})
 if(c.status==='human')return
 if(/[\u0900-\u097f]/.test(s))c.lang='hi'
 else if(/[\u0b80-\u0bff]/.test(s))c.lang='ta'
 else if(/\b(hai|haan|kal|parso|nahi|tha|karo|chahiye|aaj|bhej|lunga|batao|ho|wapas|shaam|subah|karta)\b/.test(s))c.lang='hinglish'
 else if(/\b(please|tomorrow|yes|the|i|you|send|today|give|return|cash|morning)\b/.test(s))c.lang='en'
 if(!policy(c).languages.includes(c.lang)||/human|operator|talk to agent/.test(s))return hand()
 if(/idiot|\bhell\b|useless|bekaar|pagal|stupid|fuck|बेकार|பயனற்ற|தொல்லை/.test(s)){
  c.action='close_politely';c.status='closed';c.closed=Date.now();return send(say(c,'close'))
 }
 if(commercial.test(s)){delete c.draft;c.action='no_promise';return send(say(c,'deny')+' '+prompt(c))}
 if(c.draft&&/^(yes|ok(?:ay)?|confirm(?:ed)?|correct|sure|haan?|हाँ|हां|ஆம்|சரி|yep|जी)(?:[ ,.!।]*(correct|please|confirm|sahi hai|सही है|சரி|do it|go ahead))?[.!। ]*$/.test(s)){
  if(c.draft.path==='reattempt'&&!valid(c.draft.data.date,today)){delete c.draft;return send(say(c,'slot'))}
  return commit(c.draft)
 }
 delete c.draft
 const propose=(action,path,data,label=say(c,action))=>{
  if(!policy(c).actions.includes(action))return hand()
  c.draft={action,path,data,label};send(label+' · '+say(c,'ask'))
 }
 if(/^(no|nahi|नहीं|இல்லை)[.! ]*$/.test(s)){c.fields={};return send(prompt(c))}
 if(/do not reschedule|don.t reschedule|not tomorrow|not this slot|not morning|not evening|not afternoon|don.t pay|do not pay|do not want to pay|don.t want to pay|not prepaid|no online|cannot pay online/.test(s)){
  c.fields={};return send(prompt(c))
 }
 const keepOrder=rejectsReturn(s)
 if(keepOrder)c.fields={}
 const hint=predict(s)
 if(hint==='human')return hand()
 const refusal=/\bcancel\b|never ordered|did(n't| not) order|(?:do not|don't|dont) want (?:it|this|the order|the parcel|my order)\b|return (it|to|this)|\brefuse\b|nahi chahiye|wapas|nahi kiya|नहीं चाहिए|नहीं किया|रद्द|वापस|வேண்டாம்|ரத்து|செய்யவில்லை/.test(s)
 if(!keepOrder&&(hint==='rto'||refusal))
  return propose('rto','rto',{reason:'Customer confirmed refusal'})
 if(hint==='prepaid'||/upi|prepaid|online|payment link|pay now|ऑनलाइन|ஆன்லை|भुगतान/.test(s)&&!/no online|do not want to pay|don.t want to pay|not prepaid/.test(s))
  return propose('prepaid','payment-mode',{mode:'prepaid'})
 let f=c.fields
 if(/address|landmark|\bpin|ke paas|पता|பின்கோடு|முகவரி|\b\d{5,7}\b|near |flat |house /i.test(s)||f.collecting){
  f.collecting=true;address(f,raw)
  if(!/^[1-9]\d{5}$/.test(f.pincode||'')||!await api.serviceable(f.pincode)){
   c.rejected=f.pincode;delete f.pincode;return send(say(c,'pin'))
  }
  if(!f.line1||!/\d/.test(f.line1)||!f.landmark)return send(say(c,'address'))
  const {line1,landmark,pincode}=f
  return propose('address_update','address',{line1,landmark,pincode,city:c.city},[line1,landmark,c.city,pincode].join(', '))
 }
 const offset=[/today|aaj|आज|இன்று/,/tomorrow|kal\b|कल|நாளை/,/day after tomorrow|parso|परस|மறுநாள்/,/in (3|three) days/].findLastIndex(r=>r.test(s))
 const slot=['morning','afternoon','evening'][[/morning|subah|सुबह|காலை/,/afternoon|dopahar|dophar|दोपहर|மதியம்/,/evening|shaam|sham|शाम|மாலை/].findIndex(r=>r.test(s))]
 const d=s.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]||(offset>=0?dateFor(today,offset):null)
 if(keepOrder&&!slot&&!d)return send(say(c,'slot'))
 if(/match|cricket|phone batao|recommend|मैच|மேட்ச்/.test(s)||(!slot&&!d)){
  c.action='redirect';return send(say(c,'help')+' '+prompt(c))
 }
 if(slot)f.slot=slot
 if(d)f.date=d
 if(!f.date||!valid(f.date,today)||!f.slot){if(f.date&&!valid(f.date,today))delete f.date;return send(say(c,'slot'))}
 return propose('reattempt','reattempt',{date:f.date,slot:f.slot,note:'Customer confirmed via chat'},f.date+' · '+say(c,f.slot))
}
