'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, X, ShieldCheck, Sparkles, RotateCcw, ExternalLink } from 'lucide-react';
import { askAssistant, type AskAction, type AskAnswer } from '../../data/dashboardApi';
import { useDashboardData } from '../../data/DashboardDataContext';

const MiniBotFace = () => (
  <svg viewBox="0 0 200 200" className="w-6 h-6 drop-shadow-sm" aria-hidden="true">
    <defs>
      <radialGradient id="miniBotBody" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFAD7A" />
        <stop offset="40%" stopColor="#FA7C35" />
        <stop offset="100%" stopColor="#D95514" />
      </radialGradient>
      <linearGradient id="miniBotFace" x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor="#1B2B65" />
        <stop offset="50%" stopColor="#0B1336" />
        <stop offset="100%" stopColor="#060A1F" />
      </linearGradient>
    </defs>
    <circle cx="100" cy="100" r="95" fill="url(#miniBotBody)" />
    <g transform="rotate(-5 100 100)">
      <path
        d="M 35,100 C 35,160 60,178 100,178 C 140,178 165,160 165,100 C 165,40 140,22 100,22 C 60,22 35,40 35,100 Z"
        fill="url(#miniBotFace)"
        stroke="#1AB3ED"
        strokeWidth="5"
      />
      <path d="M 68 78 Q 80 62 92 72" fill="none" stroke="white" strokeWidth="12" strokeLinecap="round" />
      <path d="M 112 70 Q 124 60 136 74" fill="none" stroke="white" strokeWidth="12" strokeLinecap="round" />
      <path d="M 80 115 C 80 140 120 140 120 115 C 108 123 92 123 80 115 Z" fill="white" />
    </g>
  </svg>
);

const DEFAULT_PROMPTS = [
  'Which product sells best in DF vs RJ?',
  'Why are Hotmart Installments overdue?',
  'Why are Meta conversions 0 in May?',
  'Explain the coproducer formula and USD rule',
  'Top same-day product bundles',
];

type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'bot'; answer: AskAnswer; isWelcome?: boolean };

function timeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function displayShortName(fullName?: string | null): string {
  if (!fullName) return 'there';
  if (fullName.toLowerCase().includes('vamsi') || fullName.toLowerCase().includes('examiner')) {
    return 'Prof. Vamsi';
  }
  return fullName.split(' ')[0];
}

export function FloatingActionBar() {
  const router = useRouter();
  const { start, end, session, setRange, openLineage } = useDashboardData();
  const [isExpanded, setIsExpanded] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  const userName = session?.user?.full_name ?? null;
  const isExaminer = session?.user ? !session.user.can_import : false;

  const welcomeMessage = useMemo<ChatMessage>(() => {
    const shortName = displayShortName(userName);
    const intro = isExaminer
      ? `${timeGreeting()}, ${shortName}! Welcome to the read-only Examiner preview. I answer strictly from verified SQLite tables and local Python ML models, with zero external APIs.`
      : `${timeGreeting()}, ${shortName}! Ready to explore your 2025 Meta Ads, Instagram, and Hotmart numbers? Say hi, ask a question, or tap any prompt below.`;
    return {
      id: 'welcome',
      role: 'bot',
      isWelcome: true,
      answer: {
        observation: intro,
        evidence: [],
        recommendation: 'I can also jump directly to Insights, Activity EKG, the Local ML Lab, or apply month filters for you.',
        confidence: 'high',
        limitations: [],
        retrieval_method: 'Local Assistant',
        actions: [
          { label: 'Open Insights', kind: 'navigate', target: '/insights' },
          { label: 'Inspect SQL Lineage', kind: 'lineage', target: 'hotmart_brl' },
        ],
        suggested_questions: DEFAULT_PROMPTS,
      },
    };
  }, [userName, isExaminer]);

  useEffect(() => {
    if (isExpanded && messages.length === 0) {
      setMessages([welcomeMessage]);
    }
  }, [isExpanded, messages.length, welcomeMessage]);

  useEffect(() => {
    if (isExpanded) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, loading, isExpanded]);

  const activeSuggestions = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.role === 'bot' && m.answer.suggested_questions && m.answer.suggested_questions.length > 0) {
        return m.answer.suggested_questions.slice(0, 4);
      }
    }
    return DEFAULT_PROMPTS.slice(0, 4);
  }, [messages]);

  const handleAction = (action: AskAction) => {
    if (action.kind === 'navigate') {
      router.push(action.target);
    } else if (action.kind === 'range') {
      const [s, e] = action.target.split('|');
      setRange(s || undefined, e || undefined);
    } else if (action.kind === 'lineage') {
      openLineage(action.target || undefined);
    }
  };

  const runQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);
    setQuestion('');
    setMessages((prev) => [
      ...(prev.length === 0 ? [welcomeMessage] : prev),
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);
    setLoading(true);
    try {
      const res = await askAssistant(trimmed, start, end, userName ?? undefined);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: 'bot', answer: res },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to query analytical assistant.');
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setError(null);
    setQuestion('');
    setMessages([welcomeMessage]);
  };

  return (
    <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 sm:right-8 z-50 flex flex-col items-end gap-3 w-[min(460px,calc(100vw-2rem))] pointer-events-none">
      <AnimatePresence>
        {isExpanded && (
          <motion.section
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            aria-label="Grounded analytical assistant"
            className="w-full rounded-3xl bg-[#18181B] text-[#E4E4E7] p-4 shadow-2xl ring-1 ring-white/15 pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[#D4F84F] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-wide uppercase text-gray-200 truncate">
                    Grounded Dataset Analyst
                  </div>
                  <div className="text-[10px] text-emerald-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                    Grounded analyst (zero paid APIs)
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={resetChat}
                  title="Reset chat thread"
                  aria-label="Reset chat thread"
                  className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-gray-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  aria-label="Close analytical assistant"
                  className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-gray-300"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Conversation Thread */}
            <div aria-live="polite" className="my-3 max-h-72 overflow-y-auto space-y-2.5 pr-1 text-xs">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#D4F84F] text-gray-900 px-3.5 py-2 font-medium leading-relaxed">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="rounded-2xl rounded-tl-sm bg-white/5 border border-white/10 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {msg.isWelcome ? 'Welcome' : msg.answer.evidence.length > 0 ? 'Verified SQLite Evidence' : msg.answer.retrieval_method ?? 'Local Analyst'}
                      </span>
                      {!msg.isWelcome && msg.answer.evidence.length > 0 && (
                        <span>Confidence: {msg.answer.confidence}</span>
                      )}
                    </div>

                    <p className="text-[13px] text-gray-100 leading-relaxed font-medium">
                      {msg.answer.observation}
                    </p>

                    {msg.answer.evidence.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.answer.evidence.map((ev, idx) => (
                          <span
                            key={`${ev.metric}-${idx}`}
                            className="px-2 py-0.5 rounded-md bg-black/40 border border-white/10 text-[11px] text-[#D4F84F] tnum"
                          >
                            {ev.metric}: {typeof ev.value === 'number' ? ev.value.toLocaleString() : ev.value} ({ev.period})
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.answer.recommendation && (
                      <p className="text-gray-300 leading-relaxed">
                        {!msg.isWelcome && <strong className="text-white">Next step: </strong>}
                        {msg.answer.recommendation}
                      </p>
                    )}

                    {msg.answer.actions && msg.answer.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.answer.actions.map((act) => (
                          <button
                            key={`${msg.id}-${act.label}`}
                            type="button"
                            onClick={() => handleAction(act)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 hover:bg-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition-colors"
                          >
                            {act.label}
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.answer.limitations.length > 0 && (
                      <p className="text-[10.5px] text-gray-400 border-t border-white/10 pt-2">
                        Boundary: {msg.answer.limitations[0]}
                      </p>
                    )}
                  </div>
                ),
              )}

              {loading && (
                <div className="rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-gray-300 text-xs">
                  Checking local SQLite tables and ML models...
                </div>
              )}
              {error && <p className="text-rose-300 text-xs px-1">{error}</p>}
              <div ref={endRef} />
            </div>

            {/* Dynamic Follow-up Prompt Chips */}
            <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-white/10">
              {activeSuggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void runQuery(prompt)}
                  className="text-left text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-gray-200 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="w-full flex justify-end pointer-events-none">
        {!isExpanded ? (
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new Event('datatime:assistant-open'));
              setIsExpanded(true);
            }}
            className="pointer-events-auto btn-press w-14 h-14 bg-[#18181B] rounded-full flex items-center justify-center shadow-2xl ring-1 ring-white/15 hover:bg-[#242429] relative"
            aria-label="Open grounded analytical assistant"
            title="Ask Grounded Analyst"
          >
            <MiniBotFace />
            <span className="absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#18181B]" />
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runQuery(question);
            }}
            className="pointer-events-auto w-full bg-[#18181B] rounded-full p-2 flex items-center shadow-2xl ring-1 ring-white/15"
          >
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center ml-0.5 shrink-0 hover:bg-white/20"
              aria-label="Minimize assistant"
            >
              <MiniBotFace />
            </button>
            <label htmlFor="datatime-ask-input" className="visually-hidden">
              Ask a question about imported DATAtime metrics
            </label>
            <input
              id="datatime-ask-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
              }}
              placeholder="Ask May, paydays, Pareto..."
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-white px-3 placeholder:text-gray-400 text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              aria-label="Submit analytical question"
              className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white hover:bg-emerald-600 disabled:opacity-50 shrink-0"
            >
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
