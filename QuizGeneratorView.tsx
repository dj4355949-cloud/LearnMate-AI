import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { GeneratedQuiz, QuizAttemptSummary, QuizDifficulty } from '../types';
import { formatShortDate } from '../utils/storage';
import { ErrorBanner } from './ErrorBanner';

interface QuizGeneratorViewProps {
  initialTopic: string;
  onConsumeInitialTopic: () => void;
  attempts: QuizAttemptSummary[];
  onRecordAttempt: (attempt: QuizAttemptSummary) => void;
  onClearAttempts: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const SAMPLE_QUIZ_TOPICS = [
  'Newton’s Laws of Motion',
  'Python Lists and Dictionaries',
  'Human Digestive System',
  'Quadratic Equations',
];

export function QuizGeneratorView({
  initialTopic,
  onConsumeInitialTopic,
  attempts,
  onRecordAttempt,
  onClearAttempts,
}: QuizGeneratorViewProps) {
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      onConsumeInitialTopic();
    }
  }, [initialTopic, onConsumeInitialTopic]);

  const generateQuiz = async (overrideTopic?: string) => {
    const targetTopic = (overrideTopic ?? topic).trim();
    if (!targetTopic) {
      setError('Please enter a topic to generate a quiz.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setSubmitted(false);
    setAnswers({});
    setCurrentQuestionIdx(0);

    try {
      const response = await fetch('/api/quiz-generator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: targetTopic,
          difficulty,
          questionCount,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Unable to generate quiz questions right now. Please try again.'
        );
      }
      setQuiz(data as GeneratedQuiz);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    void generateQuiz();
  };

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleFinishQuiz = () => {
    if (!quiz || submitted) return;
    const correctCount = quiz.questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const total = quiz.questions.length;
    const percentage = Math.round((correctCount / total) * 100);

    setSubmitted(true);
    onRecordAttempt({
      id: crypto.randomUUID(),
      topic: quiz.topic,
      difficulty: quiz.difficulty,
      score: correctCount,
      total,
      percentage,
      completedAt: new Date().toISOString(),
    });
  };

  const handleRetake = () => {
    setAnswers({});
    setSubmitted(false);
    setCurrentQuestionIdx(0);
  };

  const answeredCount = quiz ? quiz.questions.filter((q) => answers[q.id] !== undefined).length : 0;
  const totalQuestions = quiz ? quiz.questions.length : 0;
  const finalScore = quiz
    ? quiz.questions.reduce((sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0), 0)
    : 0;
  const finalPercentage = totalQuestions > 0 ? Math.round((finalScore / totalQuestions) * 100) : 0;

  const activeQuestion = quiz ? quiz.questions[currentQuestionIdx] : null;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          AI Quiz Generator
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Choose any topic and difficulty level to practice with multiple-choice questions, instant
          scoring, and clear explanations.
        </p>
      </div>

      {/* Quiz Setup Card */}
      <form
        onSubmit={handleSubmitForm}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label htmlFor="quiz-topic" className="block text-xs font-medium text-slate-700 mb-1.5">
              Quiz Topic
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Photosynthesis, Linear Algebra, World Geography"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="md:col-span-3">
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Difficulty</span>
            <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 h-[42px]">
              {(['easy', 'medium', 'hard'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer ${
                    difficulty === lvl
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="quiz-count" className="block text-xs font-medium text-slate-700 mb-1.5">
              Questions
            </label>
            <select
              id="quiz-count"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 tabular-nums cursor-pointer"
            >
              {[3, 5, 8, 10].map((num) => (
                <option key={num} value={num}>
                  {num} questions
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex flex-col justify-end">
            <button
              type="submit"
              disabled={isLoading || !topic.trim()}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Building...
                </>
              ) : (
                'Generate Quiz'
              )}
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 flex-wrap text-xs">
          <span className="text-slate-500">Quick start:</span>
          {SAMPLE_QUIZ_TOPICS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setTopic(sample);
                void generateQuiz(sample);
              }}
              disabled={isLoading}
              className="text-indigo-600 hover:text-indigo-800 hover:underline underline-offset-2 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={topic.trim() ? () => void generateQuiz() : undefined}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Loading State */}
      {isLoading && (
        <div
          className="rounded-2xl border border-slate-200/80 bg-white p-8 space-y-5"
          aria-live="polite"
        >
          <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-700">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Writing {questionCount} {difficulty} multiple-choice questions...</span>
          </div>
          <div className="space-y-3 animate-pulse">
            <div className="h-6 w-3/4 bg-slate-200/80 rounded-lg" />
            <div className="h-12 w-full bg-slate-100 rounded-xl" />
            <div className="h-12 w-full bg-slate-100 rounded-xl" />
            <div className="h-12 w-full bg-slate-100 rounded-xl" />
            <div className="h-12 w-full bg-slate-100 rounded-xl" />
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !quiz && (
        <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-14 text-center">
          <div className="h-12 w-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto mb-4">
            <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Ready to test your knowledge?
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Enter a subject or click one of the quick-start topics above to generate an interactive
            quiz with explanations for every question.
          </p>
        </div>
      )}

      {/* Active Quiz Attempt Mode */}
      {!isLoading && quiz && !submitted && activeQuestion && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500">
                {quiz.topic} · <span className="capitalize">{quiz.difficulty}</span>
              </p>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5 tabular-nums">
                Question {currentQuestionIdx + 1} of {totalQuestions}
              </h2>
            </div>
            <p className="text-xs font-medium text-slate-600 tabular-nums">
              {answeredCount} of {totalQuestions} answered
            </p>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-200"
              style={{ width: `${Math.round(((currentQuestionIdx + 1) / totalQuestions) * 100)}%` }}
            />
          </div>

          {/* Question Text */}
          <p className="font-display text-lg sm:text-xl font-medium text-slate-900 leading-snug">
            {activeQuestion.question}
          </p>

          {/* Options */}
          <div className="space-y-3" role="radiogroup" aria-label={`Options for question ${currentQuestionIdx + 1}`}>
            {activeQuestion.options.map((optionText, optIdx) => {
              const isSelected = answers[activeQuestion.id] === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectOption(activeQuestion.id, optIdx)}
                  className={`w-full text-left flex items-start gap-3.5 rounded-xl border px-4 py-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-slate-50/70'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold font-mono ${
                      isSelected
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {OPTION_LETTERS[optIdx]}
                  </span>
                  <span className="text-sm leading-relaxed pt-0.5">{optionText}</span>
                </button>
              );
            })}
          </div>

          {/* Question Step Dots & Navigation */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 flex-wrap" aria-label="Jump to question">
              {quiz.questions.map((q, idx) => {
                const isAnswered = answers[q.id] !== undefined;
                const isCurrent = idx === currentQuestionIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentQuestionIdx(idx)}
                    aria-label={`Question ${idx + 1}${isAnswered ? ', answered' : ''}`}
                    className={`h-8 w-8 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-600 text-white'
                        : isAnswered
                          ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 self-end sm:self-center">
              <button
                type="button"
                onClick={() => setCurrentQuestionIdx((prev) => Math.max(0, prev - 1))}
                disabled={currentQuestionIdx === 0}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>

              {currentQuestionIdx < totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentQuestionIdx((prev) => Math.min(totalQuestions - 1, prev + 1))}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Next Question
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishQuiz}
                  disabled={answeredCount === 0}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
                >
                  Submit Quiz ({answeredCount}/{totalQuestions})
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Results & Answer Review */}
      {!isLoading && quiz && submitted && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs text-slate-500 mb-1">
                Quiz Complete · {quiz.topic} · <span className="capitalize">{quiz.difficulty}</span>
              </p>
              <h2 className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
                You scored {finalScore} out of {totalQuestions} ({finalPercentage}%)
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-xl">
                {finalPercentage >= 80
                  ? 'Strong grasp of this topic. Review any nuances below and try a higher difficulty when ready.'
                  : finalPercentage >= 50
                    ? 'Solid progress. Read through the explanations below to lock in the concepts you missed.'
                    : 'A helpful starting point. Review the step-by-step explanations below, then retake the quiz to boost recall.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retake Quiz
              </button>
              <button
                type="button"
                onClick={() => void generateQuiz(quiz.topic)}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                New Questions
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {quiz.questions.map((q, idx) => {
              const selected = answers[q.id];
              const isCorrect = selected === q.correctIndex;
              const skipped = selected === undefined;

              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <p className="font-medium text-slate-900 text-sm sm:text-base leading-snug">
                      <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {q.question}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 whitespace-nowrap ${
                        isCorrect
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          {skipped ? 'Unanswered' : 'Incorrect'}
                        </>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isRightOption = optIdx === q.correctIndex;
                      const isUserWrongChoice = selected === optIdx && !isRightOption;

                      return (
                        <div
                          key={optIdx}
                          className={`rounded-xl border px-3.5 py-2.5 text-sm flex items-start gap-2.5 ${
                            isRightOption
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                              : isUserWrongChoice
                                ? 'border-rose-300 bg-rose-50 text-rose-950'
                                : 'border-slate-100 bg-slate-50/50 text-slate-600'
                          }`}
                        >
                          <span className="font-mono text-xs font-semibold shrink-0 mt-0.5">
                            {OPTION_LETTERS[optIdx]}
                          </span>
                          <span className="leading-snug flex-1">
                            {opt}
                            {isRightOption && (
                              <span className="block text-[11px] font-medium text-emerald-700 mt-0.5">
                                Correct answer
                              </span>
                            )}
                            {isUserWrongChoice && (
                              <span className="block text-[11px] font-medium text-rose-700 mt-0.5">
                                Your selection
                              </span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed rounded-xl bg-slate-50 px-4 py-3 border border-slate-100">
                    <span className="font-semibold text-slate-900">Explanation: </span>
                    {q.explanation}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Past Attempts Table */}
      {attempts.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Recent Quiz Attempts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Saved locally in this browser for progress tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={onClearAttempts}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="text-left px-5 py-2.5">Topic</th>
                  <th className="text-left px-4 py-2.5">Difficulty</th>
                  <th className="text-right px-4 py-2.5">Score</th>
                  <th className="text-right px-5 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.slice(0, 8).map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900">{attempt.topic}</td>
                    <td className="px-4 py-3 text-slate-600 capitalize">{attempt.difficulty}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums">
                      {attempt.score}/{attempt.total} ({attempt.percentage}%)
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(attempt.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
