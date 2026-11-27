export type Row={id:string;sheet:string;question:string;answer:string;status:string;aliases?:string};
export const FALLBACK='I don’t have verified information about that yet. Please check the official BitCa v2.4 or Visionexa announcements.';
const norm=(s:string)=>s.toLowerCase().replace(/k\s*\.\s*c\.?/g,'kc').replace(/[’']/g,'').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
function route(query:string,previousTopic:string|undefined,rows:Row[]):{answer:string;topic?:string}{
 let q=norm(query); const has=(r:RegExp)=>r.test(q); const get=(id:string)=>{const r=rows.find(x=>x.id===id);return r?{answer:r.answer,topic:id}:{answer:FALLBACK}};
 const prev=previousTopic?.split(':')[0];
 let fest=has(/\b(visionexa|fest|festival|multiverse)\b/), club=has(/\b(bitca|club|membership|join)\b/), bca=has(/\bbca\b/);
 if(!fest&&!club&&!bca&&has(/^(and|also|what about|how about|its|the|how much|where|when)\b/)){fest=prev==='Visionexa'||prev==='Events';club=prev==='Membership'||prev==='BitCA_About'||prev==='Team';bca=prev==='BCA';}
 if(has(/\b(principal)\b/))return get('College:Principal');
 if(has(/\b(vc|vice chancellor)\b/))return get('College:Vice Chancellor');
 if(has(/\b(previous|last year|former)\b/)&&has(/\b(team|leadership|president|led)\b/))return get('FAQs:Who was in the previous leadership?');
 if(has(/\b(president|core|executives|committee)\b/))return get('Team:Current core team');
 if(has(/\b(founders?|founded|started|created)\b/)&&club)return get('BitCA_About:Founders');
 if(has(/\b(faculty coordinator|club teacher)\b/))return get('Team:Faculty coordinator');
 if(has(/\b(universes|seven worlds|7 worlds)\b/))return get('FAQs:How many universes are there?');
 for(const r of rows.filter(x=>x.sheet==='Universes'))if(q.split(' ').includes(norm(r.question)))return get(r.id);
 
 if(has(/\b(attendance|attendence)\b/))return get('BCA:Attendance');
 if(bca){if(has(/\b(eligibility|admission|apply|marks)\b/))return get('BCA:Eligibility');if(has(/\b(subjects?|syllabus|study|curriculum)\b/))return get('BCA:Subjects');if(has(/\b(faculty|teachers?|teaches)\b/))return get('BCA:Faculty');if(has(/\b(project)\b/))return get('BCA:Final-year project');return get('BCA:Overview');}
 if(has(/\b(tagline)\b/))return get('Visionexa:Tagline');
 if(has(/\b(theme)\b/))return get('Visionexa:Theme');
 if(has(/\b(prizes?|rules|team sizes?)\b/)){if(has(/\b(prizes?)\b/)&&has(/\brules\b/))return get('FAQs:What are the event rules and prizes?');return get('Events:'+(has(/\bprizes?\b/)?'Prizes':has(/\brules\b/)?'Individual event rules':'Team sizes'));}
 if(fest){if(has(/\b(free|fee|fees|cost|price|charges)\b/))return get('Visionexa:Entry fee');if(has(/\b(timings?|start time|end time)\b/))return get('Visionexa:Daily timings');if(has(/\b(when|dates?|year)\b/))return get('Visionexa:Dates');if(has(/\b(where|venue|location)\b/))return get('Visionexa:Venue');if(has(/\b(participate|eligible|eligibility|other colleges)\b/))return get('Visionexa:Participation');if(has(/\b(register|registration|join)\b/))return get('Visionexa:Registration');if(has(/\b(events?|lineup)\b/))return get('Visionexa:Event lineup');if(has(/\b(contact)\b/))return get('Visionexa:Contact');return get('Visionexa:Overview');}
 if(club){if(has(/\b(fee|fees|cost|price|charges)\b/))return get('Membership:Membership fee');if(has(/\b(who|eligible|eligibility)\b/)&&has(/\b(join|membership)\b/))return get('Membership:Eligibility');if(has(/\b(join|register|registration|membership)\b/))return get('Membership:Registration');if(has(/\b(mission|purpose|goal)\b/))return get('BitCA_About:Mission');if(has(/\b(activities|workshops|events|do)\b/))return get('BitCA_About:Activities');return get('BitCA_About:Club identity');}
 if(has(/\b(kc college)\b/)){if(has(/\b(full name)\b/))return get('College:Official name');if(has(/\b(university)\b/))return get('College:University');return get('College:Address');}
 if(has(/\b(facilities|library|labs)\b/))return get('College:Facilities');
 
 return {answer:FALLBACK};
}

const stop=new Set('what is are the a an of for in do does i me tell about please can you who how to will it be'.split(' '));
const words=(s:string)=>norm(s).split(' ').filter(w=>w&&!stop.has(w));
function distance(a:string,b:string){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(n[j-1]+1,p[j]+1,p[j-1]+Number(a[i-1]!==b[j-1]));p=n;}return p[b.length];}
export function findAnswer(query:string,previousTopic:string|undefined,all:Row[]):{answer:string;topic?:string}{
 const rows=all.filter(r=>['APPROVED','PENDING'].includes(r.status.toUpperCase()));
 const q=norm(query); if(!q||q.length>500)return {answer:FALLBACK};
 const get=(r:Row)=>({answer:r.status.toUpperCase()==='PENDING'?'This information has not yet been confirmed. Please check official announcements.':r.answer,topic:r.id});
 const aliases=(r:Row)=>[r.question,...(r.aliases||'').split('|')].map(norm).filter(Boolean);
 // Prefer canonical records over duplicate FAQ records when both match.
 const exact=rows.filter(r=>aliases(r).includes(q)).sort((a,b)=>Number(a.sheet==='FAQs')-Number(b.sheet==='FAQs'));
 if(exact.length){const r=route(query,previousTopic,rows);if(r.topic&&exact[0].sheet==='FAQs'&&!r.topic.startsWith('FAQs:'))return r;return get(exact[0]);}
 // Custom aliases support new spreadsheet records without a code change.
 const explicit=rows.filter(r=>(r.aliases||'').split('|').map(norm).some(a=>a.length>=4&&(' '+q+' ').includes(' '+a+' ')));
 if(explicit.length===1)return get(explicit[0]);
 const dictionary=new Set(rows.flatMap(r=>words(r.question+' '+r.id+' '+(r.aliases||''))));
 const fixed=q.split(' ').map(w=>{if(w.length<5||dictionary.has(w))return w;const matches=[...dictionary].filter(v=>v.length>=5&&distance(w,v)===1);return matches.length===1?matches[0]:w;}).join(' ');
 const routed=route(fixed,previousTopic,rows);
 if(routed.topic){const r=rows.find(x=>x.id===routed.topic);if(r)return get(r);}
 const tokens=words(fixed);if(!tokens.length)return {answer:FALLBACK};
 const ranked=rows.map(r=>({r,score:Math.max(...aliases(r).map(a=>{const t=words(a);const overlap=t.filter(w=>tokens.includes(w)).length;return overlap>=2?2*overlap/(t.length+tokens.length):0;}))})).sort((a,b)=>b.score-a.score);
 if(ranked[0]?.score>=0.85&&ranked[0].score-(ranked[1]?.score||0)>=0.12)return get(ranked[0].r);
 return {answer:FALLBACK};
}
