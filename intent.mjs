// A small local nearest-neighbor intent model. Only closed vocabulary,
// single-topic EEA questions can reach the classifier.
const samples={
 catalog:['eea course list','eea course er link den','eea te ki ki course ache','eea কোর্সের তালিকা দিন','ইইএ কোর্স লিংক দিন','ইইএ তে কি কি কোর্স আছে','please send eea course list','how can i enroll in eea','eea admission link please'],
 bcs:['52nd bcs course fee koto','52nd bcs batch er fee koto','52 bcs admission fee koto','52nd bcs class kobe shuru hobe','৫২তম বিসিএস কোর্সের ফি কত','৫২তম বিসিএস ভর্তি ফি কত টাকা','৫২তম বিসিএস ব্যাচের ক্লাস কবে শুরু হবে','what is the 52nd bcs course fee','how much is the 52nd bcs admission fee','when does the 52nd bcs course start','please send 52nd bcs course link'],
 support:['eea tech support link','eea support group link please','eea website help','eea pdf support','eea সাপোর্ট গ্রুপের লিংক দিন','ইইএ সাপোর্ট লিংক দিন','eea technical support link please']
}
const split=s=>s.split(' ')
const rows=Object.entries(samples).flatMap(([label,lines])=>lines.map(line=>[label,new Set(split(line))]))
const vocab=new Set(rows.flatMap(([,words])=>[...words]))
const weights=new Map([...vocab].map(w=>[w,Math.log(1+rows.length/rows.filter(([,set])=>set.has(w)).length)**2]))
const norm=set=>Math.sqrt([...set].reduce((sum,w)=>sum+weights.get(w),0))
export function classify(t){
 const words=new Set(split(t))
 if(words.size<3||words.size>12||[...words].some(w=>!vocab.has(w)))return null
 const context=[/\b(?:52nd|52) bcs\b|৫২তম বিসিএস/.test(t),/সাপোর্ট|support|help/.test(t)]
 if(context.every(Boolean))return null
 const expected=context[0]?'bcs':context[1]?'support':'catalog'
 if(expected!=='bcs'&&!/^(eea |ইইএ )| eea( |$)/.test(t))return null
 if(expected==='catalog'&&/fee|ফি|কত|koto|class|ক্লাস|bcs|বিসিএস/.test(t))return null
 const scores={catalog:0,bcs:0,support:0}
 for(const [label,ref] of rows){
  const common=[...words].filter(w=>ref.has(w)).reduce((sum,w)=>sum+weights.get(w),0)
  scores[label]=Math.max(scores[label],common/(norm(ref)*norm(words)))
 }
 return scores[expected]>=0.82&&Object.keys(scores).every(k=>k===expected||scores[k]+0.12<scores[expected])?expected:null
}
