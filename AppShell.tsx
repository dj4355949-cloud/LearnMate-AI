import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  X,
} from 'lucide-react';
import type { AppTab } from '../types';

interface AppShellProps {
  activeTab: AppTab;
  onNavigate: (tab: AppTab) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortTitle: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortTitle: 'Dashboard', icon: LayoutDashboard },
  { id: 'doubt-solver', label: 'Doubt Solver', shortTitle: 'AI Doubt Solver', icon: MessageSquareText },
  { id: 'smart-notes', label: 'Smart Notes', shortTitle: 'Smart Notes Generator', icon: BookOpen },
  { id: 'quiz-generator', label: 'Quiz Generator', shortTitle: 'AI Quiz Generator', icon: ClipboardCheck },
  { id: 'study-planner', label: 'Study Planner', shortTitle: 'Personalized Study Planner', icon: CalendarClock },
];

export function AppShell({ activeTab, onNavigate, children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentItem = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const handleSelect = (tab: AppTab) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex bg-[#F7F8FC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200/80 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900">
              LearnMate AI
            </span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-800">SDG 4 · Quality Education</p>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Built to provide accessible, personalized academic guidance for students everywhere.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-white shadow-xl flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
                  LearnMate AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 -mr-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-5 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-800">SDG 4 · Quality Education</p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Accessible AI learning support for every student.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (compact, single-row, <=64px desktop / 56px mobile) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="lg:hidden font-display text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              LearnMate AI
            </span>
            <span className="hidden lg:block font-display text-base font-semibold text-slate-900 truncate">
              {currentItem.shortTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'doubt-solver' ? (
              <button
                type="button"
                onClick={() => handleSelect('doubt-solver')}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                Ask a Doubt
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelect('dashboard')}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dashboard
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        {/* Clean Footer honoring UN SDG 4: Quality Education */}
        <footer className="border-t border-slate-200/80 bg-white mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              <span className="font-semibold text-slate-700">LearnMate AI</span> · Supporting UN
              Sustainable Development Goal 4: Quality Education
            </p>
            <p>Inclusive, equitable, and lifelong learning tools for students.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
