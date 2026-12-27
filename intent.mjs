// Local nearest-neighbour fallback. Only compares character trigrams.
// Example texts are authored for the pilot; no customer data or network calls.
const examples={
 prepaid:['please send a payment link','i want to pay digitally','can i pay by card','pay by gpay','mujhe link bhejo payment ke liye','கார்டு மூலம் செலுத்த','कार्ड से भुगतान'],
 rto:['send it back to the seller','this order is not mine','i did not place this order','ye mera order nahi hai','विक्रेता को वापस भेजें','இது என் ஆர்டர் இல்லை'],
 human:['let me speak to someone','connect me with a person','call me please','किसी से बात करनी है','யாரிடமாவது பேச வேண்டும்']
}
function grams(text){
 const s=' '+text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()+' '
 return new Set(Array.from({length:s.length-2},(_,i)=>s.slice(i,i+3)))
}
const training=Object.entries(examples).flatMap(([label,items])=>items.map(t=>[label,grams(t)]))
export function predict(text){
 const x=grams(text)
 let best=0.72,intent=null
 for(const [label,y] of training){
  let overlap=0
  for(const token of x)if(y.has(token))overlap++
  const similarity=overlap/Math.sqrt(x.size*y.size)
  if(similarity>best){best=similarity;intent=label}
 }
 return intent
}
