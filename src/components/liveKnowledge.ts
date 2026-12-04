import backup from './knowledge.json';
import type { Row } from './knowledgeEngine';
import type { RecordData } from './structuredEngine';
import { VISIONEXA_EVENTS } from '../data/events';

const LOCAL_EVENT_RECORDS: RecordData[] = VISIONEXA_EVENTS.map((ev) => ({
  id: ev.id,
  name: ev.name,
  universe: ev.universe,
  description: ev.about,
  date: ev.day,
  time: ev.timing,
  venue: ev.venue,
  eligibility: ev.format,
  fee: ev.entryFee,
  prizes: ev.prize,
  rules: ev.rules.join('\n'),
  registration_url: ev.registrationUrl,
  interests: ev.interests.join('|'),
  aliases: ev.name.toLowerCase(),
  status: 'APPROVED',
}));

function mergeEvents(remote: RecordData[]): RecordData[] {
  const byName = new Map<string, RecordData>();
  for (const item of LOCAL_EVENT_RECORDS) {
    byName.set(item.name.toLowerCase(), item);
  }
  for (const r of remote) {
    if (r && typeof r.name === 'string' && r.name.trim()) {
      const key = r.name.trim().toLowerCase();
      const existing = byName.get(key);
      byName.set(
        key,
        existing
          ? {
              ...existing,
              ...r,
              universe: existing.universe || r.universe,
              description: existing.description || r.description,
              date: existing.date || r.date,
              time: existing.time || r.time,
              venue: existing.venue || r.venue,
              fee: existing.fee || r.fee,
              prizes: existing.prizes || r.prizes,
              rules: existing.rules || r.rules,
              registration_url: r.registration_url || existing.registration_url,
            }
          : r
      );
    }
  }
  return Array.from(byName.values());
}

let people: RecordData[] = [];
let events: RecordData[] = LOCAL_EVENT_RECORDS;
let current: Row[] = backup;
let refreshed = 0;
let live = false;
let inflight: Promise<{ rows: Row[]; live: boolean; people: RecordData[]; events: RecordData[] }> | undefined;

export async function loadKnowledge() {
  const ttl = live ? 60000 : 10000;
  if (refreshed > 0 && Date.now() - refreshed < ttl) return { rows: current, live, people, events };
  if (inflight) return inflight;
  inflight = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const url = import.meta.env.VITE_BITCA_KNOWLEDGE_URL || 'https://bitca-knowledge.vercel.app/api/knowledge';
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw Error('Unavailable');
      const data = await response.json();
      if (
        !Array.isArray(data.rows) ||
        !data.rows.length ||
        !data.rows.every(
          (r: Row) =>
            typeof r.id === 'string' &&
            typeof r.sheet === 'string' &&
            typeof r.question === 'string' &&
            typeof r.answer === 'string' &&
            ['APPROVED', 'PENDING'].includes(r.status)
        )
      ) {
        throw Error('Invalid knowledge');
      }
      current = data.rows;
      people = Array.isArray(data.people) ? data.people : [];
      events = mergeEvents(Array.isArray(data.events) ? data.events : []);
      live = !data.stale;
    } catch {
      live = false;
      events = LOCAL_EVENT_RECORDS;
    } finally {
      clearTimeout(timer);
      refreshed = Date.now();
      inflight = undefined;
    }
    return { rows: current, live, people, events };
  })();
  return inflight;
}
