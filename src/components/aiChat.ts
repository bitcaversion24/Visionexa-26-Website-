export type ChatHistory = {role: 'user' | 'assistant'; content: string}[];
export type AIReply = {status: string; reply: string; source?: string};
export async function askAI(message: string, history: ChatHistory, signal: AbortSignal): Promise<AIReply | null> {
  try {
    const response = await fetch('https://bitca-knowledge.vercel.app/api/chat', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({message, history: history.slice(-6).map(m => ({...m, content: m.content.slice(0,1200)}))}), signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.ok !== true || !['answered','unknown','outside','greeting','clarify'].includes(data.status) || typeof data.reply !== 'string' || !data.reply.trim() || data.reply.length > 4000) return null;
    return data;
  } catch { return null; }
}
