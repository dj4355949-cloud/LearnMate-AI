import { useState, type FormEvent } from 'react';
import {
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { SmartNote } from '../types';
import { formatShortDate } from '../utils/storage';
import { ErrorBanner } from './ErrorBanner';

interface SmartNotesViewProps {
  savedNotes: SmartNote[];
  activeNote: SmartNote | null;
  onSelectNote: (note: SmartNote) => void;
  onSaveNote: (note: SmartNote) => void;
  onDeleteNote: (noteId: string) => void;
  onStartQuizForTopic: (topic: string) => void;
}

const SAMPLE_TOPICS = [
  { topic: 'Photosynthesis', subject: 'Biology' },
  { topic: 'Supply and Demand Equilibrium', subject: 'Economics' },
  { topic: 'Data Structures: Binary Trees', subject: 'Computer Science' },
  { topic: 'Causes of World War I', subject: 'History' },
];

function noteToMarkdown(note: SmartNote): string {
  const lines: string[] = [
    `# ${note.title}`,
    `Subject: ${note.subject} | Level: ${note.level} | Est. Read: ${note.estimatedReadMinutes} min`,
    '',
    '## Introduction',
    note.introduction,
    '',
    '## Important Concepts',
    ...note.importantConcepts.map((c) => `- **${c.term}**: ${c.definition}`),
    '',
    '## Detailed Explanations',
    ...note.detailedExplanations.flatMap((exp, i) => [`### ${i + 1}. ${exp.heading}`, exp.content, '']),
    '## Examples',
    ...note.examples.flatMap((ex) => [
      `### ${ex.title}`,
      `**Scenario:** ${ex.scenario}`,
      `**Explanation:** ${ex.explanation}`,
      '',
    ]),
    '## Key Takeaways',
    ...note.keyTakeaways.map((t) => `- ${t}`),
    '',
  ];

  if (note.quickReviewQuestion.question) {
    lines.push(
      '## Quick Review Question',
      `**Q:** ${note.quickReviewQuestion.question}`,
      `**A:** ${note.quickReviewQuestion.answer}`
    );
  }

  return lines.join('\n');
}

export function SmartNotesView({
  savedNotes,
  activeNote,
  onSelectNote,
  onSaveNote,
  onDeleteNote,
  onStartQuizForTopic,
}: SmartNotesViewProps) {
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState<'school' | 'college' | 'quick-revision'>('school');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  const generateNotes = async (overrideTopic?: string, overrideSubject?: string) => {
    const targetTopic = (overrideTopic ?? topic).trim();
    const targetSubject = (overrideSubject ?? subject).trim();

    if (!targetTopic) {
      setError('Please enter a topic to generate structured study notes.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setShowAnswer(false);

    try {
      const response = await fetch('/api/smart-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: targetTopic,
          subject: targetSubject,
          level,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.title) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Unable to generate notes right now. Please try again.'
        );
      }
      onSaveNote(data as SmartNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void generateNotes();
  };

  const handleCopyMarkdown = async () => {
    if (!activeNote) return;
    try {
      await navigator.clipboard.writeText(noteToMarkdown(activeNote));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!activeNote) return;
    const blob = new Blob([noteToMarkdown(activeNote)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = activeNote.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);
    link.download = `${safeName || 'learnmate-notes'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          Smart Notes Generator
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Enter any subject or topic to create structured study notes with an introduction, key
          concepts, step-by-step explanations, examples, and revision takeaways.
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label htmlFor="notes-topic" className="block text-xs font-medium text-slate-700 mb-1.5">
              Topic or Chapter Name
            </label>
            <input
              id="notes-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Cellular Respiration, French Revolution, Big O Notation"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="notes-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
              Subject (optional)
            </label>
            <input
              id="notes-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Biology"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="md:col-span-3 flex flex-col justify-end">
            <button
              type="submit"
              disabled={isLoading || !topic.trim()}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating...
                </>
              ) : (
                <>
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Generate Notes
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-500">Study level:</span>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100">
              {(
                [
                  { id: 'school', label: 'School' },
                  { id: 'college', label: 'College' },
                  { id: 'quick-revision', label: 'Quick Revision' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLevel(item.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    level === item.id
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-slate-500">Try:</span>
            {SAMPLE_TOPICS.map((sample) => (
              <button
                key={sample.topic}
                type="button"
                onClick={() => {
                  setTopic(sample.topic);
                  setSubject(sample.subject);
                  void generateNotes(sample.topic, sample.subject);
                }}
                disabled={isLoading}
                className="text-indigo-600 hover:text-indigo-800 hover:underline underline-offset-2 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {sample.topic}
              </button>
            ))}
          </div>
        </div>
      </form>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={topic.trim() ? () => void generateNotes() : undefined}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Main Content Area: Sidebar Saved Notes + Active Note Document */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {savedNotes.length > 0 && (
          <aside className="lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-xs font-semibold text-slate-800">
                Saved Notes ({savedNotes.length})
              </p>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {savedNotes.map((note) => {
                const isSelected = activeNote?.id === note.id;
                return (
                  <li
                    key={note.id}
                    className={`flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNote(note);
                        setShowAnswer(false);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          isSelected ? 'text-indigo-800' : 'text-slate-800'
                        }`}
                      >
                        {note.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {note.subject} · {formatShortDate(note.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        <div className={savedNotes.length > 0 ? 'lg:col-span-9' : 'lg:col-span-12'}>
          {isLoading ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-6" aria-live="polite">
              <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-700">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Structuring your notes, concepts, examples, and takeaways...</span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-7 w-2/3 bg-slate-200/80 rounded-lg" />
                <div className="h-4 w-1/3 bg-slate-100 rounded-lg" />
                <div className="h-20 w-full bg-slate-100 rounded-xl mt-4" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="h-24 bg-slate-100 rounded-xl" />
                  <div className="h-24 bg-slate-100 rounded-xl" />
                </div>
              </div>
            </div>
          ) : !activeNote ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-14 text-center">
              <div className="h-12 w-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mx-auto mb-4">
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                No study notes generated yet
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                Enter a topic above—or click one of the example subjects—to create a neatly
                structured study guide you can copy, download, or quiz yourself on.
              </p>
            </div>
          ) : (
            <article className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-8">
              {/* Document Header */}
              <header className="pb-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 mb-1.5">
                    {activeNote.subject} ·{' '}
                    <span className="capitalize">
                      {activeNote.level === 'quick-revision' ? 'Quick Revision' : activeNote.level}
                    </span>{' '}
                    · <span className="tabular-nums">{activeNote.estimatedReadMinutes} min read</span>
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                    {activeNote.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartQuizForTopic(activeNote.title)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Quiz This Topic
                  </button>
                </div>
              </header>

              {/* Introduction */}
              <section>
                <h3 className="font-display text-base font-semibold text-slate-900 mb-2">
                  Introduction
                </h3>
                <p className="text-[15px] text-slate-700 leading-relaxed max-w-3xl">
                  {activeNote.introduction}
                </p>
              </section>

              {/* Important Concepts */}
              {activeNote.importantConcepts.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
                    Important Concepts
                  </h3>
                  <dl className="divide-y divide-slate-100 border-t border-b border-slate-100">
                    {activeNote.importantConcepts.map((concept, idx) => (
                      <div
                        key={`${concept.term}-${idx}`}
                        className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
                      >
                        <dt className="sm:col-span-4 text-sm font-semibold text-indigo-900">
                          {concept.term}
                        </dt>
                        <dd className="sm:col-span-8 text-sm text-slate-700 leading-relaxed">
                          {concept.definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {/* Detailed Explanations */}
              {activeNote.detailedExplanations.length > 0 && (
                <section className="space-y-5">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Explanations
                  </h3>
                  <div className="space-y-5">
                    {activeNote.detailedExplanations.map((item, idx) => (
                      <div key={`${item.heading}-${idx}`} className="space-y-1.5">
                        <h4 className="text-sm font-semibold text-slate-900">
                          <span className="font-mono text-xs text-indigo-600 mr-2 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          {item.heading}
                        </h4>
                        <p className="text-[15px] text-slate-700 leading-relaxed max-w-3xl pl-7">
                          {item.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Examples */}
              {activeNote.examples.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
                    Examples
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeNote.examples.map((ex, idx) => (
                      <div
                        key={`${ex.title}-${idx}`}
                        className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-2"
                      >
                        <p className="text-sm font-semibold text-slate-900">{ex.title}</p>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          <span className="font-medium text-slate-900">Scenario: </span>
                          {ex.scenario}
                        </p>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          <span className="font-medium text-indigo-700">Why it works: </span>
                          {ex.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Key Takeaways */}
              {activeNote.keyTakeaways.length > 0 && (
                <section className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-5">
                  <h3 className="font-display text-base font-semibold text-indigo-950 mb-3">
                    Key Takeaways
                  </h3>
                  <ul className="space-y-2">
                    {activeNote.keyTakeaways.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-indigo-950/90 leading-relaxed">
                        <span className="font-mono text-xs text-indigo-600 mt-1 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Quick Review Self-Check */}
              {activeNote.quickReviewQuestion?.question && (
                <section className="pt-4 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Quick Self-Check
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAnswer((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer self-start sm:self-center"
                    >
                      {showAnswer ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Hide Answer
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Reveal Answer
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">
                    {activeNote.quickReviewQuestion.question}
                  </p>
                  {showAnswer && (
                    <p className="mt-2.5 text-sm text-slate-700 leading-relaxed rounded-xl bg-slate-50 border border-slate-200/70 p-4">
                      {activeNote.quickReviewQuestion.answer}
                    </p>
                  )}
                </section>
              )}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
