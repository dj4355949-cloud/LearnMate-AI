import { useState, type FormEvent } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Download,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { StudyPlan, StudyPlanMode } from '../types';
import { formatShortDate } from '../utils/storage';
import { ErrorBanner } from './ErrorBanner';

interface StudyPlannerViewProps {
  savedPlans: StudyPlan[];
  activePlan: StudyPlan | null;
  onSelectPlan: (plan: StudyPlan) => void;
  onSavePlan: (plan: StudyPlan) => void;
  onDeletePlan: (planId: string) => void;
}

const SUGGESTED_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'Computer Science', 'English Literature', 'Economics'];

function planToText(plan: StudyPlan): string {
  const lines: string[] = [
    plan.planTitle,
    `Mode: ${plan.mode === 'weekly' ? 'Weekly' : 'Daily'} | Total Planned Hours: ${plan.totalHours}h`,
    `Subjects: ${plan.subjects.join(', ')}`,
    `Goals: ${plan.goals}`,
    '',
    plan.strategySummary,
    '',
  ];

  for (const day of plan.schedule) {
    lines.push(`=== ${day.day} (${day.focusTheme}) ===`);
    for (const session of day.sessions) {
      lines.push(
        `  ${session.timeSlot} | ${session.durationMinutes} min | ${session.subject} - ${session.topic} [${session.activityType}]`
      );
      lines.push(`    Goal: ${session.goal}`);
    }
    lines.push('');
  }

  if (plan.studyTips.length > 0) {
    lines.push('Study Tips:');
    for (const tip of plan.studyTips) {
      lines.push(`- ${tip}`);
    }
  }
  return lines.join('\n');
}

export function StudyPlannerView({
  savedPlans,
  activePlan,
  onSelectPlan,
  onSavePlan,
  onDeletePlan,
}: StudyPlannerViewProps) {
  const [subjects, setSubjects] = useState<string[]>(['Mathematics', 'Biology']);
  const [subjectInput, setSubjectInput] = useState('');
  const [goals, setGoals] = useState('');
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [mode, setMode] = useState<StudyPlanMode>('daily');
  const [preferredTime, setPreferredTime] = useState<'morning' | 'afternoon' | 'evening' | 'flexible'>('morning');
  const [examDate, setExamDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [completedSessions, setCompletedSessions] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const addSubject = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    if (subjects.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSubjectInput('');
      return;
    }
    if (subjects.length >= 10) return;
    setSubjects((prev) => [...prev, clean]);
    setSubjectInput('');
  };

  const removeSubject = (target: string) => {
    setSubjects((prev) => prev.filter((s) => s !== target));
  };

  const generatePlan = async () => {
    if (subjects.length === 0) {
      setError('Please add at least one subject to build your study timetable.');
      return;
    }
    if (!goals.trim()) {
      setError('Please describe your study goals so the schedule fits your priorities.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setSelectedDay('ALL');

    try {
      const response = await fetch('/api/study-planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjects,
          goals: goals.trim(),
          hoursPerDay,
          mode,
          preferredTime,
          examDate: examDate.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(data.schedule) || data.schedule.length === 0) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Unable to create your study plan right now. Please try again.'
        );
      }
      onSavePlan(data as StudyPlan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void generatePlan();
  };

  const toggleSessionDone = (planId: string, dayName: string, sessionIndex: number) => {
    const key = `${planId}:${dayName}:${sessionIndex}`;
    setCompletedSessions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    if (!activePlan) return;
    try {
      await navigator.clipboard.writeText(planToText(activePlan));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!activePlan) return;
    const blob = new Blob([planToText(activePlan)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `learnmate-${activePlan.mode}-study-plan.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const visibleDays = activePlan
    ? selectedDay === 'ALL'
      ? activePlan.schedule
      : activePlan.schedule.filter((d) => d.day === selectedDay)
    : [];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          Personalized Study Planner
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Enter your subjects, learning goals, and available study hours to generate a realistic
          daily or weekly study timetable with balanced breaks.
        </p>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 space-y-5"
      >
        {/* Subjects Input */}
        <div className="space-y-2.5">
          <label htmlFor="subject-input" className="block text-xs font-medium text-slate-700">
            Subjects ({subjects.length}/10)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="subject-input"
              type="text"
              value={subjectInput}
              onChange={(e) => setSubjectInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubject(subjectInput);
                }
              }}
              placeholder="Type a subject name and press Add"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={() => addSubject(subjectInput)}
              disabled={!subjectInput.trim() || subjects.length >= 10}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Subject
            </button>
          </div>

          {subjects.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {subjects.map((subject) => (
                <button
                  key={subject}
                  type="button"
                  onClick={() => removeSubject(subject)}
                  aria-label={`Remove ${subject}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 text-xs font-medium text-indigo-800 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors cursor-pointer"
                >
                  <span>{subject}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap text-xs pt-0.5">
            <span className="text-slate-500">Quick add:</span>
            {SUGGESTED_SUBJECTS.filter((s) => !subjects.includes(s))
              .slice(0, 5)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSubject(s)}
                  className="text-indigo-600 hover:text-indigo-800 hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
                >
                  + {s}
                </button>
              ))}
          </div>
        </div>

        {/* Goals */}
        <div>
          <label htmlFor="study-goals" className="block text-xs font-medium text-slate-700 mb-1.5">
            Study Goals
          </label>
          <textarea
            id="study-goals"
            rows={2}
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder="e.g., Prepare for next week's midterm exams, master calculus integrals, and revise cell biology diagrams."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 resize-none"
          />
        </div>

        {/* Schedule Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Timetable View</span>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 h-[42px]">
              {(['daily', 'weekly'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer ${
                    mode === m
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="study-hours" className="block text-xs font-medium text-slate-700 mb-1.5">
              Hours per Day ({hoursPerDay}h)
            </label>
            <input
              id="study-hours"
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(Number(e.target.value))}
              className="w-full h-[42px] accent-indigo-600 cursor-pointer"
            />
          </div>

          <div>
            <label htmlFor="preferred-time" className="block text-xs font-medium text-slate-700 mb-1.5">
              Preferred Time
            </label>
            <select
              id="preferred-time"
              value={preferredTime}
              onChange={(e) =>
                setPreferredTime(e.target.value as 'morning' | 'afternoon' | 'evening' | 'flexible')
              }
              className="w-full h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 cursor-pointer"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>

          <div>
            <label htmlFor="exam-date" className="block text-xs font-medium text-slate-700 mb-1.5">
              Target Date (optional)
            </label>
            <input
              id="exam-date"
              type="text"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              placeholder="e.g., Next Friday / May 15"
              className="w-full h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            Planned load: {hoursPerDay}h/day ({mode === 'weekly' ? `${hoursPerDay * 7}h across 7 days` : `${hoursPerDay}h today`})
          </p>
          <button
            type="submit"
            disabled={isLoading || subjects.length === 0 || !goals.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Building Timetable...
              </>
            ) : (
              <>
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                Generate Study Plan
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={subjects.length > 0 && goals.trim() ? () => void generatePlan() : undefined}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Saved Plans + Active Timetable */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {savedPlans.length > 0 && (
          <aside className="lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-xs font-semibold text-slate-800">
                Saved Plans ({savedPlans.length})
              </p>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {savedPlans.map((plan) => {
                const isSelected = activePlan?.id === plan.id;
                return (
                  <li
                    key={plan.id}
                    className={`flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPlan(plan);
                        setSelectedDay('ALL');
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          isSelected ? 'text-indigo-800' : 'text-slate-800'
                        }`}
                      >
                        {plan.planTitle}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {plan.mode === 'weekly' ? 'Weekly' : 'Daily'} · {plan.totalHours}h ·{' '}
                        {formatShortDate(plan.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      aria-label={`Delete ${plan.planTitle}`}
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

        <div className={savedPlans.length > 0 ? 'lg:col-span-9' : 'lg:col-span-12'}>
          {isLoading ? (
            <div
              className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-5"
              aria-live="polite"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-700">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Balancing your subjects, goals, and rest intervals...</span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-7 w-1/2 bg-slate-200/80 rounded-lg" />
                <div className="h-14 w-full bg-slate-100 rounded-xl" />
                <div className="h-14 w-full bg-slate-100 rounded-xl" />
                <div className="h-14 w-full bg-slate-100 rounded-xl" />
              </div>
            </div>
          ) : !activePlan ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-14 text-center">
              <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
                <CalendarClock className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Your timetable will appear here
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                Add your subjects, write a quick goal above, and click Generate Study Plan to build
                a tailored daily or weekly schedule.
              </p>
            </div>
          ) : (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-6">
              {/* Plan Header */}
              <div className="pb-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 mb-1">
                    {activePlan.mode === 'weekly' ? 'Weekly Timetable' : 'Daily Timetable'} ·{' '}
                    <span className="tabular-nums">{activePlan.totalHours} total hours</span> ·{' '}
                    {activePlan.subjects.join(', ')}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
                    {activePlan.planTitle}
                  </h2>
                  {activePlan.strategySummary && (
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
                      {activePlan.strategySummary}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Export
                  </button>
                </div>
              </div>

              {/* Day Filter for Weekly Plans */}
              {activePlan.schedule.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDay('ALL')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedDay === 'ALL'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Days
                  </button>
                  {activePlan.schedule.map((d) => (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setSelectedDay(d.day)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedDay === d.day
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {d.day}
                    </button>
                  ))}
                </div>
              )}

              {/* Day Tables */}
              <div className="space-y-6">
                {visibleDays.map((dayPlan) => (
                  <div key={dayPlan.day} className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {dayPlan.day}
                      </h3>
                      <p className="text-xs text-slate-500">{dayPlan.focusTheme}</p>
                    </div>

                    <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50/80 border-b border-slate-200/80 text-xs font-medium text-slate-500">
                            <th className="w-10 px-3 py-2.5 text-center">Done</th>
                            <th className="text-left px-3 py-2.5 whitespace-nowrap">Time</th>
                            <th className="text-left px-3 py-2.5">Subject &amp; Focus</th>
                            <th className="text-left px-3 py-2.5 hidden sm:table-cell">Activity</th>
                            <th className="text-right px-4 py-2.5 whitespace-nowrap">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dayPlan.sessions.map((session, sIdx) => {
                            const sessionKey = `${activePlan.id}:${dayPlan.day}:${sIdx}`;
                            const isDone = Boolean(completedSessions[sessionKey]);
                            const isBreak = session.activityType.toLowerCase().includes('break');

                            return (
                              <tr
                                key={`${dayPlan.day}-${sIdx}`}
                                className={`transition-colors ${
                                  isBreak
                                    ? 'bg-slate-50/60 text-slate-500'
                                    : isDone
                                      ? 'bg-emerald-50/40'
                                      : 'hover:bg-slate-50/60'
                                }`}
                              >
                                <td className="px-3 py-3 text-center align-top">
                                  <button
                                    type="button"
                                    onClick={() => toggleSessionDone(activePlan.id, dayPlan.day, sIdx)}
                                    aria-label={`Mark ${session.topic} as ${isDone ? 'incomplete' : 'complete'}`}
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors cursor-pointer ${
                                      isDone
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'border-slate-300 bg-white hover:border-indigo-400'
                                    }`}
                                  >
                                    {isDone && <Check className="h-3 w-3" aria-hidden="true" />}
                                  </button>
                                </td>
                                <td className="px-3 py-3 align-top font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                                  {session.timeSlot}
                                </td>
                                <td className="px-3 py-3 align-top">
                                  <p
                                    className={`font-medium ${
                                      isDone ? 'line-through text-slate-500' : 'text-slate-900'
                                    }`}
                                  >
                                    {isBreak ? session.topic : `${session.subject}: ${session.topic}`}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                    {session.goal}
                                  </p>
                                </td>
                                <td className="px-3 py-3 align-top text-xs text-slate-600 hidden sm:table-cell whitespace-nowrap">
                                  {session.activityType}
                                </td>
                                <td className="px-4 py-3 align-top text-right font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                                  {session.durationMinutes} min
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>

              {/* Study Tips */}
              {activePlan.studyTips.length > 0 && (
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-5">
                  <h3 className="font-display text-sm font-semibold text-indigo-950 mb-2.5">
                    Pacing &amp; Retention Tips
                  </h3>
                  <ul className="space-y-1.5 text-sm text-indigo-950/90">
                    {activePlan.studyTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="font-mono text-xs text-indigo-600 mt-1 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
