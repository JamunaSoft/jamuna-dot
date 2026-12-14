import {classify} from './intent.mjs'
export const direct=id=>typeof id==='string'&&/^\d{1,20}@(s\.whatsapp\.net|lid)$/.test(id)
export const secret=t=>/(?:otp|verification code|one.time password|password|passcode|\bpin\b|ভেরিফিকেশন কোড|ওটিপি|পাসওয়ার্ড|পাসওয়ার্ড|পিন|[0-9০-৯]{4,})/iu.test(t)
export const course='https://eea.bd/courses/52nd-bcs-preliminary-long-batch'
export function decide(raw,now,topic=false){
 if(!raw||raw.length>160||secret(raw))return null
 const t=raw.normalize('NFC').toLowerCase().trim().replace(/[?!।,. ]+$/u,'').replace(/ +/g,' ')
 const bn=/[অ-৿]|\b(koto|kobe|vorti|kemon|salam|assalamu|assalamualaikum|chai)\b/.test(t)
 const say=(a,b,subject=false)=>({answer:bn?'Dot • স্বয়ংক্রিয় উত্তর\n'+a:'Dot • Auto-reply\n'+b,subject})
 if(/^(আসসালামু আলাইকুম|আসসালামু আলাইকুম ভাই|সালাম|assalamu alaikum|assalamualaikum|salam)$/.test(t))return say('ওয়ালাইকুম আসসালাম। কীভাবে সাহায্য করতে পারি?','Wa alaikum assalam. How can I help?')
 if(/^(hi|hello|hey|হাই|হ্যালো|হ্যালো ভাই|কেমন আছেন|kemon achen|how are you)$/.test(t))return say('হ্যালো! আমি আপনার সহকারী Dot। কীভাবে সাহায্য করতে পারি?', 'Hello! I’m Dot, a virtual assistant. How can I help?')
 const intent=classify(t)
 if(intent==='support')return say('EEA-এর ওয়েবসাইটে “Join Tech Support Group” থেকে সহায়তা নিন https://eea.bd/','For EEA technical help, select “Join Tech Support Group” at https://eea.bd/')
 if(intent==='catalog'||/^(eea )?(courses?|course list|course link|কোর্স লিস্ট|কোর্সের তালিকা|কোর্স লিংক|ভর্তি হতে চাই|admission|vorti hote chai)$/.test(t))return say('EEA-এর কোর্স ও ভর্তি তথ্য এখানে পাবেন https://eea.bd/courses','For EEA courses and enrollment, visit https://eea.bd/courses')
 const label=/^(?:eea )?(?:52(?:nd)? bcs|৫২(?:তম)? বিসিএস)(?: preliminary long batch| প্রিলিমিনারি লং ব্যাচ)?(?: এর|ের)?(?= |$)/
 const named=label.test(t)
 if(!named&&!topic&&intent!=='bcs')return null
 const q=t.replace(label,'').trim()
 if(intent!=='bcs'&&!/^(details|course details|কোর্স|বিস্তারিত|fee|fees|fee koto|course fee|ভর্তি ফি কত|ফি কত|কত টাকা|class kobe|ক্লাস কবে|ক্লাস কবে শুরু|when does it start|start date|ভর্তি হতে চাই|admission|link)?$/.test(q))return null
 const current=now>=Date.parse('2026-12-14T00:00:00+06:00')&&now<Date.parse('2026-12-16T00:00:00+06:00')
 return say((current?'EEA ৫২তম বিসিএস প্রিলিমিনারি লং ব্যাচের তালিকাভুক্ত ফি ৩,৫০০ টাকা। মূল ক্লাস শুরু ১৫ ডিসেম্বর ২০২৬। ':'')+'সর্বশেষ ফি ও ভর্তি তথ্য দেখুন '+course,
 (current?'EEA 52nd BCS Preliminary Long Batch lists a fee of BDT 3,500 and a class start date of 15 December 2026. ':'')+'Check the current fee and enrollment details at '+course,true)
}
