import backup from './knowledge.json';
import type { Row } from './knowledgeEngine';
import type {RecordData} from './structuredEngine';
let people:RecordData[]=[],events:RecordData[]=[];
let current:Row[]=backup, refreshed=0, live=false, inflight:Promise<{rows:Row[];live:boolean;people:RecordData[];events:RecordData[]}>|undefined;
export async function loadKnowledge(){
 const ttl=live?60000:10000;
 if(refreshed>0 && Date.now()-refreshed<ttl) return {rows:current,live,people,events};
 if(inflight) return inflight;
 inflight=(async()=>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
   const url=import.meta.env.VITE_BITCA_KNOWLEDGE_URL || 'https://bitca-knowledge.vercel.app/api/knowledge';
   const response=await fetch(url,{cache:'no-store',signal:controller.signal});
   if(!response.ok) throw Error('Unavailable');
   const data=await response.json();
   if(!Array.isArray(data.rows)||!data.rows.length||!data.rows.every((r:Row)=>typeof r.id==='string'&&typeof r.sheet==='string'&&typeof r.question==='string'&&typeof r.answer==='string'&&['APPROVED','PENDING'].includes(r.status))) throw Error('Invalid knowledge');
   current=data.rows;people=Array.isArray(data.people)?data.people:[];events=Array.isArray(data.events)?data.events:[];live=!data.stale;
  }catch{live=false;}
  finally{clearTimeout(timer);refreshed=Date.now();inflight=undefined;}
  return {rows:current,live,people,events};
 })();return inflight;
}
