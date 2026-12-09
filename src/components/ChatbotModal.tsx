import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Calendar,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  MessageSquare,
  RotateCcw,
  Send,
  Ticket,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type { Card } from './structuredEngine';
import type { ChatHistory } from './aiChat';

let chatRuntimePromise: Promise<{
  answerQuery: typeof import('./structuredEngine').answerQuery;
  loadKnowledge: typeof import('./liveKnowledge').loadKnowledge;
  askAI: typeof import('./aiChat').askAI;
}> | null = null;

function loadChatRuntime() {
  if (!chatRuntimePromise) {
    chatRuntimePromise = Promise.all([
      import('./structuredEngine'),
      import('./liveKnowledge'),
      import('./aiChat'),
    ]).then(([structured, knowledge, ai]) => ({
      answerQuery: structured.answerQuery,
      loadKnowledge: knowledge.loadKnowledge,
      askAI: ai.askAI,
    }));
  }
  return chatRuntimePromise;
}

type Sender = 'bot' | 'user';
type ChatMessage = {
  text: string;
  sender: Sender;
  cards?: Card[];
  suggestions?: string[];
};

const QUICK_PROMPTS = [
  { label: 'About BitCA', query: 'What is BitCA?', icon: Info },
  { label: 'Explore Visionexa', query: 'What is Visionexa?', icon: Compass },
  { label: 'Meet our team', query: 'Who are the current core team?', icon: Users },
  { label: 'Events & registration', query: 'Show upcoming Visionexa events and registration', icon: Calendar },
] as const;

const EVENT_FIELD_LABELS = new Set([
  'Date',
  'Time',
  'Venue',
  'Eligibility',
  'Fee',
  'Prizes',
  'Rules',
]);

function isEventCard(card: Card): boolean {
  if (card.link) return true;
  return card.fields.some((field) => EVENT_FIELD_LABELS.has(field.label));
}

function getEventFieldIcon(label: string) {
  switch (label) {
    case 'Date':
      return Calendar;
    case 'Time':
      return Clock;
    case 'Venue':
      return MapPin;
    case 'Eligibility':
      return Users;
    case 'Fee':
      return Ticket;
    case 'Prizes':
      return Trophy;
    case 'Rules':
      return FileText;
    default:
      return Info;
  }
}

function renderMessageText(text: string): React.ReactNode {
  const parts = text.split(/(https:\/\/[^\s]+)/g);
  return parts.map((part, index) => {
    if (/^https:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#55D9F4] underline underline-offset-2 hover:text-[#86E5F8] break-all transition-colors duration-150"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

const ProfileAvatar: React.FC<{ photo?: string; name: string }> = ({ photo, name }) => {
  const [hasError, setHasError] = useState(false);

  if (!photo || hasError) {
    return (
      <div
        className="w-12 h-12 rounded-lg bg-[#141923] border border-white/10 flex items-center justify-center shrink-0 text-[#94A3B8]"
        aria-hidden="true"
      >
        <User className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={photo}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
      className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0 bg-[#141923]"
    />
  );
};

const PersonProfileCard: React.FC<{ card: Card }> = ({ card }) => {
  const visibleFields = card.fields.filter((field) => field.value?.trim());

  return (
    <article className="mt-2.5 rounded-xl bg-[#0D1119] border border-white/10 overflow-hidden text-left">
      <div className="p-3 flex items-center gap-3">
        <ProfileAvatar photo={card.photo} name={card.title} />
        <div className="min-w-0 flex-1">
          <h5 className="text-sm font-semibold text-[#E8EDF5] leading-snug break-words">
            {card.title}
          </h5>
          {card.subtitle && (
            <p className="text-xs text-[#94A3B8] mt-0.5 leading-snug break-words">
              {card.subtitle}
            </p>
          )}
        </div>
      </div>

      {visibleFields.length > 0 && (
        <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
          {visibleFields.map((field) => (
            <div key={field.label} className="px-3 py-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                {field.label}
              </div>
              <p className="text-xs text-[#E8EDF5] mt-1 leading-relaxed whitespace-pre-line break-words">
                {field.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};

const EventDetailCard: React.FC<{ card: Card }> = ({ card }) => {
  const visibleFields = card.fields.filter((field) => field.value?.trim());

  return (
    <article className="mt-2.5 rounded-xl bg-[#0D1119] border border-white/10 overflow-hidden text-left">
      <div className="p-3 border-b border-white/[0.07]">
        {card.subtitle && (
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#55D9F4]">
            {card.subtitle}
          </p>
        )}
        <h5 className="text-sm font-semibold text-[#E8EDF5] mt-0.5 leading-snug break-words">
          {card.title}
        </h5>
      </div>

      {visibleFields.length > 0 && (
        <div className="p-3 space-y-2.5">
          {visibleFields.map((field) => {
            const FieldIcon = getEventFieldIcon(field.label);
            return (
              <div key={field.label} className="flex items-start gap-2.5">
                <FieldIcon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-medium text-[#94A3B8] block leading-tight">
                    {field.label}
                  </span>
                  <p className="text-xs text-[#E8EDF5] mt-0.5 leading-relaxed whitespace-pre-line break-words">
                    {field.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {card.link && (
        <div className="px-3 pb-3 pt-1">
          <a
            href={card.link}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#55D9F4]/15 hover:bg-[#55D9F4]/25 border border-[#55D9F4]/40 text-[#55D9F4] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
          >
            <span>Register</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
};

export const ChatbotModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [lastTopic, setLastTopic] = useState<string | undefined>();
  const [isThinking, setIsThinking] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  const requestRef = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { requestRef.current++; activeRequest.current?.abort(); }, []);
  const busyRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasStarted = messages.length > 0;

  useEffect(() => {
    if (isOpen) {
      void loadChatRuntime();
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isThinking, isOpen]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const vv = window.visualViewport;
    if (!vv) {
      return () => window.removeEventListener('keydown', handleKeyDown);
    }

    const updateViewport = () => setViewportHeight(vv.height);
    updateViewport();
    vv.addEventListener('resize', updateViewport);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      vv.removeEventListener('resize', updateViewport);
    };
  }, [isOpen]);

  const handleReset = () => {
    requestRef.current++;
    activeRequest.current?.abort();
    busyRef.current = false;
    setIsThinking(false);
    setMessages([]);
    setLastTopic(undefined);
    setInput('');
    inputRef.current?.focus();
  };

  const handleSend = (value = input) => {
    const query = value.trim();
    if (!query || query.length > 500 || busyRef.current) return;

    busyRef.current = true;
    const token = ++requestRef.current;
    const controller = new AbortController();
    activeRequest.current = controller;
    const history: ChatHistory = messages.slice(-6).map(m => ({role: m.sender === 'user' ? 'user' : 'assistant', content: m.text}));
    let timeout: ReturnType<typeof setTimeout> | undefined;

    setMessages((prev) => [...prev, { text: query, sender: 'user' }]);
    setInput('');
    setIsThinking(true);

    void (async () => {
      try {
        const [{ answerQuery, loadKnowledge, askAI }] = await Promise.all([loadChatRuntime()]);
        const data = await loadKnowledge();
        if (token !== requestRef.current) return;

        const result = answerQuery(query, lastTopic, data.rows, data.people, data.events);
        // Preserve the existing structured cards for explicit profile/event requests.
        const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const q = norm(query);
        const exact = data.rows.some(r => [r.question, ...(r.aliases || '').split('|')].some(a => norm(a) === q));
        const structured = Boolean(result.cards?.length && (result.topic?.match(/^(person|event):/) || /^(published|these published)/i.test(result.answer)));
        const explicitCard = structured && /^(who (is|are|s)|whos|tell me about|show|list|meet|recommend|suggest|how (do|can) i register)/.test(q);
        const safeLocal = explicitCard || exact || Boolean(result.topic?.match(/^(person|event):/) && /^(and |what |where |when |how |tell me more)/i.test(query)) || Boolean(result.topic && /^(what is (bitca|visionexa)|tell me about (bitca|visionexa)|how (can|do) i join( bitca)?|is (it|visionexa|the fest) free|where is (it|visionexa|the fest)( held)?|and (the fee|how much does it cost))$/.test(q));
        // Non-card queries go through the backend, which chooses local/cache/Gemini.
        // A network or quota failure falls back only to a reasonably specific local match.
        timeout = setTimeout(() => controller.abort(), 18000);
        const ai = explicitCard ? null : await askAI(query, history, controller.signal);
        if (token !== requestRef.current) return;
        const keepCards = explicitCard || (!ai && safeLocal && structured);
        const answer = keepCards ? result.answer : ai?.reply || (safeLocal ? result.answer : 'I don’t have a verified answer to that right now. Please try a more specific BitCA or Visionexa question.');
        setLastTopic(ai?.status === 'outside' || ai?.status === 'unknown' ? undefined : result.topic);
        setMessages((prev) => [
          ...prev,
          {
            text: answer,
            sender: 'bot',
            cards: keepCards ? result.cards : undefined,
            suggestions: keepCards || (!ai && safeLocal) ? result.suggestions : undefined,
          },
        ]);
      } catch {
        if (token !== requestRef.current) return;
        setMessages((prev) => [
          ...prev,
          {
            text: 'I encountered a temporary issue retrieving that information. Please try asking again or select one of the quick topics.',
            sender: 'bot',
            suggestions: ['What is BitCA?', 'What is Visionexa?', 'Show upcoming Visionexa events and registration'],
          },
        ]);
      } finally {
        clearTimeout(timeout);
        if (token === requestRef.current) {
          setIsThinking(false);
          busyRef.current = false;
        }
      }
    })();
  };

  const windowMaxHeightStyle =
    viewportHeight !== null
      ? { maxHeight: `${Math.max(280, Math.round(viewportHeight - 96))}px` }
      : undefined;

  return (
    <div className="font-sans">
      {/* Floating Launcher */}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        onMouseEnter={() => void loadChatRuntime()}
        onFocus={() => void loadChatRuntime()}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-6 sm:right-6 z-40 w-[54px] h-[54px] rounded-full bg-[#080B11] border border-[#55D9F4]/45 text-[#55D9F4] hover:bg-[#0D1119] hover:border-[#55D9F4]/80 hover:text-[#E8EDF5] shadow-lg shadow-black/50 flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
        aria-label={isOpen ? 'Close BitCA AI' : 'Open BitCA AI'}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="w-5 h-5" aria-hidden="true" />
        ) : (
          <MessageSquare className="w-5 h-5" aria-hidden="true" />
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <section
          style={windowMaxHeightStyle}
          className="fixed left-3 right-3 sm:left-auto sm:right-6 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.25rem)] sm:bottom-[calc(1.5rem+4.25rem)] z-50 sm:w-[404px] h-[min(540px,calc(100dvh-6.25rem-env(safe-area-inset-bottom)))] sm:h-[min(560px,calc(100dvh-7.75rem))] bg-[#080B11] border border-white/10 rounded-[18px] shadow-2xl shadow-black/70 flex flex-col overflow-hidden"
          aria-label="BitCA AI chat"
        >
          {/* Header */}
          <header className="px-4 py-3.5 bg-[#0D1119] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#141923] border border-white/10 flex items-center justify-center shrink-0 text-[#55D9F4]">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[#E8EDF5] tracking-tight leading-tight truncate">
                  BitCA AI
                </h4>
                <p className="text-xs text-[#94A3B8] mt-0.5 leading-tight truncate">
                  Your campus &amp; fest assistant
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasStarted && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset conversation"
                  aria-label="Reset conversation"
                  className="w-9 h-9 rounded-lg text-[#94A3B8] hover:text-[#E8EDF5] hover:bg-[#141923] flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close"
                aria-label="Close chat"
                className="w-9 h-9 rounded-lg text-[#94A3B8] hover:text-[#E8EDF5] hover:bg-[#141923] flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Body */}
          <div
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 space-y-3.5 cosmic-scroll"
            aria-live="polite"
          >
            {!hasStarted ? (
              <div className="py-2 space-y-5">
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#141923] border border-[#55D9F4]/25 flex items-center justify-center text-[#55D9F4]">
                    <Bot className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-base font-semibold text-[#E8EDF5] tracking-tight">
                      How can I help you?
                    </h5>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      Explore BitCA, Visionexa, our team, events and campus information.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUICK_PROMPTS.map(({ label, query, icon: PromptIcon }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleSend(query)}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#141923] hover:bg-[#19202D] border border-white/[0.08] hover:border-[#55D9F4]/35 text-left flex items-center gap-2.5 text-[13px] font-medium text-[#E8EDF5] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
                    >
                      <PromptIcon className="w-4 h-4 text-[#55D9F4] shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, index) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={`${index}-${msg.sender}`}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`px-3.5 py-2.5 max-w-[90%] text-[14.5px] sm:text-sm leading-[1.5] text-[#E8EDF5] whitespace-pre-line break-words [overflow-wrap:anywhere] ${
                          isUser
                            ? 'bg-[#142B36] border border-[#55D9F4]/20 rounded-2xl rounded-tr-sm'
                            : 'bg-[#141923] border border-white/[0.07] rounded-2xl rounded-tl-sm'
                        }`}
                      >
                        <div>{renderMessageText(msg.text)}</div>

                        {msg.cards && msg.cards.length > 0 && (
                          <div className="space-y-2.5 mt-1">
                            {msg.cards.map((card, cardIndex) =>
                              isEventCard(card) ? (
                                <EventDetailCard key={`${card.title}-${cardIndex}`} card={card} />
                              ) : (
                                <PersonProfileCard key={`${card.title}-${cardIndex}`} card={card} />
                              ),
                            )}
                          </div>
                        )}
                      </div>

                      {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2 max-w-[92%]">
                          {msg.suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              disabled={isThinking}
                              onClick={() => handleSend(suggestion)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0D1119] hover:bg-[#141923] border border-[#55D9F4]/25 hover:border-[#55D9F4]/50 text-xs font-medium text-[#55D9F4] text-left disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isThinking && (
                  <div className="flex justify-start">
                    <div className="px-3.5 py-2 rounded-2xl rounded-tl-sm bg-[#141923] border border-white/[0.07] text-xs text-[#94A3B8]">
                      Thinking...
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSend();
            }}
            className="p-3 bg-[#080B11] border-t border-white/[0.08] shrink-0"
          >
            <div className="flex items-center gap-2 rounded-xl bg-[#0D1119] border border-white/10 focus-within:border-[#55D9F4]/60 px-3 py-1.5 transition-colors duration-150">
              <input
                ref={inputRef}
                type="text"
                maxLength={500}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask BitCA anything..."
                aria-label="Ask BitCA anything"
                className="min-w-0 flex-1 bg-transparent text-[16px] sm:text-sm text-[#E8EDF5] placeholder:text-[#94A3B8]/70 outline-none py-1.5"
              />
              <button
                type="submit"
                disabled={!input.trim() || isThinking}
                aria-label="Send message"
                className="w-9 h-9 rounded-lg bg-[#55D9F4] text-[#080B11] hover:bg-[#7CE3F7] disabled:bg-[#141923] disabled:text-[#94A3B8]/50 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D9F4]/60"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};

export default ChatbotModal;
