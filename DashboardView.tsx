import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  MessageSquareText,
} from 'lucide-react';
import type { AppTab, QuizAttemptSummary, SmartNote, StudyPlan } from '../types';
import { formatShortDate } from '../utils/storage';

interface DashboardViewProps {
  onNavigate: (tab: AppTab) => void;
  questionsAskedCount: number;
  savedNotes: SmartNote[];
  quizAttempts: QuizAttemptSummary[];
  studyPlans: StudyPlan[];
  onOpenNote: (note: SmartNote) => void;
  onOpenPlan: (plan: StudyPlan) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_learnmate_study_1797751975851.jpg';
const SDG_IMAGE = '/src/assets/images/sdg4_education_banner_1797751977671.jpg';

const FEATURES: Array<{
  id: Exclude<AppTab, 'dashboard'>;
  number: string;
  title: string;
  meta: string;
  description: string;
  cta: string;
  icon: typeof MessageSquareText;
  iconBg: string;
  iconColor: string;
}> = [
  {
    id: 'doubt-solver',
    number: '01',
    title: 'AI Doubt Solver',
    meta: 'Conversational tutor · Step-by-step guidance',
    description:
      'Ask academic questions across mathematics, science, history, literature, or computer science and get clear, beginner-friendly walkthroughs with examples.',
    cta: 'Ask a Question',
    icon: MessageSquareText,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
  },
  {
    id: 'smart-notes',
    number: '02',
    title: 'Smart Notes Generator',
    meta: 'Structured outlines · Concepts & examples',
    description:
      'Turn any subject or chapter topic into organized study notes complete with an introduction, core concepts, detailed explanations, real examples, and key takeaways.',
    cta: 'Generate Notes',
    icon: BookOpen,
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
  },
  {
    id: 'quiz-generator',
    number: '03',
    title: 'AI Quiz Generator',
    meta: 'Multiple-choice · Instant explanations',
    description:
      'Test your mastery with tailored quizzes at Easy, Medium, or Hard difficulty. Answer four-option questions, view your score, and read detailed explanations.',
    cta: 'Start a Quiz',
    icon: ClipboardCheck,
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
  },
  {
    id: 'study-planner',
    number: '04',
    title: 'Personalized Study Planner',
    meta: 'Daily & weekly timetables · Balanced pacing',
    description:
      'Enter your subjects, learning goals, and available study hours to build a realistic daily or weekly timetable with focused sessions and recovery breaks.',
    cta: 'Create Schedule',
    icon: CalendarClock,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-700',
  },
];

export function DashboardView({
  onNavigate,
  questionsAskedCount,
  savedNotes,
  quizAttempts,
  studyPlans,
  onOpenNote,
  onOpenPlan,
}: DashboardViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [sdgImgFailed, setSdgImgFailed] = useState(false);

  const avgQuizScore =
    quizAttempts.length > 0
      ? Math.round(
          quizAttempts.reduce((sum, attempt) => sum + attempt.percentage, 0) / quizAttempts.length
        )
      : null;

  const hasActivity = savedNotes.length > 0 || quizAttempts.length > 0 || studyPlans.length > 0;

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Hero Split Banner */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <p className="text-xs font-medium text-indigo-600 tracking-wide mb-3">
              LearnMate AI · Personal Learning Assistant
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-[1.15] max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              Learn with clarity, at your own pace.
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              LearnMate AI brings together four focused study tools — step-by-step doubt solving,
              structured smart notes, interactive quizzes, and personalized study timetables — to
              make quality academic support accessible to every student.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('doubt-solver')}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Doubt Solver
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('study-planner')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-indigo-700 transition-colors underline underline-offset-4 decoration-slate-300 hover:decoration-indigo-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Build a study plan
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[310px] bg-gradient-to-br from-indigo-50 via-violet-50 to-sky-50 border-t lg:border-t-0 lg:border-l border-slate-200/70">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Bright sunlit study desk with notebooks, geometric prism light, and learning tablet"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                <GraduationCap className="h-12 w-12 text-indigo-500 mb-3" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-slate-800">
                  LearnMate AI Workspace
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Accessible tutoring, notes, quizzes, and planning
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Session Progress Row (real counts only) */}
      <section aria-label="Your study activity summary">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 lg:divide-x divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Questions Asked</p>
            <p className="mt-1.5 font-display text-2xl font-semibold text-slate-900 tabular-nums">
              {questionsAskedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Current session chat</p>
          </div>
          <div className="p-5 border-l border-slate-200/80 lg:border-l-0">
            <p className="text-xs font-medium text-slate-500">Saved Notes</p>
            <p className="mt-1.5 font-display text-2xl font-semibold text-slate-900 tabular-nums">
              {savedNotes.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Ready to revise anytime</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Quizzes Completed</p>
            <p className="mt-1.5 font-display text-2xl font-semibold text-slate-900 tabular-nums">
              {quizAttempts.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {avgQuizScore !== null ? `Average score ${avgQuizScore}%` : 'No quiz attempts yet'}
            </p>
          </div>
          <div className="p-5 border-l border-slate-200/80 lg:border-l-0">
            <p className="text-xs font-medium text-slate-500">Study Plans</p>
            <p className="mt-1.5 font-display text-2xl font-semibold text-slate-900 tabular-nums">
              {studyPlans.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Daily &amp; weekly schedules</p>
          </div>
        </div>
      </section>

      {/* Four Learning Tools */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
              Your Study Toolkit
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select any tool below to get live, tailored assistance powered by AI.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <button
                key={feature.id}
                type="button"
                onClick={() => onNavigate(feature.id)}
                className="group text-left rounded-2xl border border-slate-200/80 bg-white p-6 hover:border-indigo-300 hover:shadow-[0_8px_24px_-12px_rgba(79,70,229,0.2)] transition-all duration-200 flex flex-col justify-between h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feature.iconBg} ${feature.iconColor}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {feature.number}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-1.5">{feature.meta}</p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {feature.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-medium text-indigo-600">
                  <span>{feature.cta}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Saved Activity (renders cleanly when populated, concise guide when empty) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Recent Study Materials
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Your generated notes, completed quizzes, and saved timetables from this browser.
            </p>
          </div>
        </div>

        {!hasActivity ? (
          <div className="py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-600 max-w-lg leading-relaxed">
              You have not saved any notes, quizzes, or study plans yet. Generate your first set of
              smart notes or take a short practice quiz to see your study progress collected here.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('smart-notes')}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Notes
              </button>
              <button
                type="button"
                onClick={() => onNavigate('quiz-generator')}
                className="rounded-lg bg-indigo-50 px-4 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Take a Quiz
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedNotes.slice(0, 2).map((note) => (
              <div
                key={note.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    Smart Notes · {note.subject} · {formatShortDate(note.createdAt)}
                  </p>
                  <p className="text-sm font-medium text-slate-900 truncate mt-0.5">{note.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNote(note)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  Open notes
                </button>
              </div>
            ))}

            {studyPlans.slice(0, 1).map((plan) => (
              <div
                key={plan.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    Study Plan · {plan.mode === 'weekly' ? 'Weekly' : 'Daily'} ·{' '}
                    <span className="tabular-nums">{plan.totalHours}h</span> ·{' '}
                    {formatShortDate(plan.createdAt)}
                  </p>
                  <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                    {plan.planTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlan(plan)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  View schedule
                </button>
              </div>
            ))}

            {quizAttempts.slice(0, 2).map((attempt) => (
              <div
                key={attempt.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    Quiz Attempt · <span className="capitalize">{attempt.difficulty}</span> ·{' '}
                    {formatShortDate(attempt.completedAt)}
                  </p>
                  <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                    {attempt.topic}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0 self-start sm:self-center">
                  Score {attempt.score}/{attempt.total} ({attempt.percentage}%)
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* UN SDG 4 Mission Banner */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[200px] bg-slate-900">
            {!sdgImgFailed ? (
              <img
                src={SDG_IMAGE}
                alt="Diverse students collaborating at a bright library table with notebooks and laptops"
                referrerPolicy="no-referrer"
                onError={() => setSdgImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-900 to-slate-800 p-6 text-white">
                <p className="font-display text-lg font-semibold">SDG 4: Quality Education</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-950/15" />
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-medium text-indigo-600 mb-2">
              UN Sustainable Development Goal 4 · Quality Education
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 max-w-xl">
              Inclusive, equitable learning support for every student.
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-xl">
              SDG 4 calls for inclusive and equitable quality education and lifelong learning
              opportunities for all. By pairing approachable explanations with structured notes,
              self-assessment quizzes, and realistic schedules, LearnMate AI helps bridge gaps in
              access to one-on-one academic tutoring.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
