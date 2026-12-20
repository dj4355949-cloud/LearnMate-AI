import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  GraduationCap,
  Loader2,
  MessageSquareText,
  Send,
  Trash2,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { formatMessageTime } from '../utils/storage';
import { ErrorBanner } from './ErrorBanner';

type ExplanationLevel = 'beginner' | 'intermediate' | 'advanced';

interface DoubtSolverViewProps {
  messages: ChatMessage[];
  sessionId: string;
  onUpdateMessages: (messages: ChatMessage[], sessionId: string) => void;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  "Explain Newton's second law (F = ma) step by step with a simple everyday example.",
  'How do photosynthesis and cellular respiration work together?',
  'Walk me through solving 2x² - 5x - 3 = 0 using factoring.',
  'What is recursion in programming, and when should I use it?',
];

export function DoubtSolverView({
  messages,
  sessionId,
  onUpdateMessages,
  onClearChat,
}: DoubtSolverViewProps) {
  const [input, setInput] = useState('');
  const [level, setLevel] = useState<ExplanationLevel>('beginner');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading]);

  const sendQuestion = async (rawQuestion: string, appendUserMessage = true) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    setLastFailedQuestion(null);

    const historySnapshot = messages.map((m) => ({ role: m.role, content: m.content }));
    let updatedMessages = messages;

    if (appendUserMessage) {
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      updatedMessages = [...messages, userMsg];
      onUpdateMessages(updatedMessages, sessionId);
      setInput('');
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/doubt-solver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          level,
          sessionId,
          history: historySnapshot,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.reply !== 'string') {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Unable to get an explanation right now. Please try again.'
        );
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
      };
      const nextSessionId = typeof data.sessionId === 'string' ? data.sessionId : sessionId;
      onUpdateMessages([...updatedMessages, assistantMsg], nextSessionId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      setError(message);
      setLastFailedQuestion(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input, true);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input, true);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure quietly
    }
  };

  const handleClear = () => {
    setError(null);
    setLastFailedQuestion(null);
    onClearChat();
    textareaRef.current?.focus();
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            AI Doubt Solver
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-xl">
            Ask any academic question to receive a structured, step-by-step explanation tailored to
            your level.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Explanation depth"
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/70"
          >
            {(['beginner', 'intermediate', 'advanced'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLevel(option)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  level === option
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleClear}
            disabled={messages.length === 0 && !error}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-rose-300 hover:text-rose-700 disabled:opacity-45 disabled:hover:border-slate-200 disabled:hover:text-slate-700 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Chat
          </button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={lastFailedQuestion ? () => void sendQuestion(lastFailedQuestion, false) : undefined}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Chat Workspace */}
      <div className="rounded-2xl border border-slate-200/80 bg-white flex flex-col h-[calc(100vh-18rem)] min-h-[460px] max-h-[760px] overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-8">
              <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <MessageSquareText className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                What would you like to understand today?
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-md leading-relaxed">
                Ask about homework problems, tricky concepts, formulas, or essays. Conversation
                context stays active so you can ask follow-up questions freely.
              </p>

              <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuestion(prompt, true)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/60 hover:border-indigo-200 px-4 py-3 text-sm text-slate-700 hover:text-indigo-900 transition-colors leading-snug text-left cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}

                <div
                  className={`max-w-[90%] sm:max-w-[80%] ${
                    msg.role === 'user'
                      ? 'rounded-2xl rounded-tr-sm bg-indigo-600 text-white px-4 py-3'
                      : 'rounded-2xl rounded-tl-sm bg-slate-50 border border-slate-200/80 px-5 py-4'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="learnmate-prose">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                  )}

                  <div
                    className={`mt-2.5 flex items-center gap-3 text-[11px] ${
                      msg.role === 'user' ? 'text-indigo-100 justify-end' : 'text-slate-400'
                    }`}
                  >
                    <span className="tabular-nums">{formatMessageTime(msg.timestamp)}</span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex gap-3 justify-start" aria-live="polite">
              <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-slate-50 border border-slate-200/80 px-5 py-3.5 flex items-center gap-2.5 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
                <span>Thinking through a step-by-step explanation...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200/80 bg-white px-4 sm:px-5 py-3.5 flex items-end gap-3"
        >
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a doubt or follow-up question... (Press Enter to send, Shift+Enter for new line)"
            aria-label="Academic question input"
            disabled={isLoading}
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60 transition-colors"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Send question"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 sm:px-5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
