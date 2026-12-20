import type { ChatMessage, QuizAttemptSummary, SmartNote, StudyPlan } from '../types';

const KEYS = {
  chatMessages: 'learnmate_chat_messages_v1',
  chatSessionId: 'learnmate_chat_session_id_v1',
  savedNotes: 'learnmate_saved_notes_v1',
  quizAttempts: 'learnmate_quiz_attempts_v1',
  studyPlans: 'learnmate_study_plans_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadChatMessages(): ChatMessage[] {
  return readJson<ChatMessage[]>(KEYS.chatMessages, []);
}

export function saveChatMessages(messages: ChatMessage[]): void {
  writeJson(KEYS.chatMessages, messages.slice(-60));
}

export function loadChatSessionId(): string {
  try {
    return window.localStorage.getItem(KEYS.chatSessionId) || '';
  } catch {
    return '';
  }
}

export function saveChatSessionId(sessionId: string): void {
  try {
    if (sessionId) {
      window.localStorage.setItem(KEYS.chatSessionId, sessionId);
    } else {
      window.localStorage.removeItem(KEYS.chatSessionId);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedNotes(): SmartNote[] {
  return readJson<SmartNote[]>(KEYS.savedNotes, []);
}

export function saveNotesList(notes: SmartNote[]): void {
  writeJson(KEYS.savedNotes, notes.slice(0, 20));
}

export function loadQuizAttempts(): QuizAttemptSummary[] {
  return readJson<QuizAttemptSummary[]>(KEYS.quizAttempts, []);
}

export function saveQuizAttempts(attempts: QuizAttemptSummary[]): void {
  writeJson(KEYS.quizAttempts, attempts.slice(0, 30));
}

export function loadStudyPlans(): StudyPlan[] {
  return readJson<StudyPlan[]>(KEYS.studyPlans, []);
}

export function saveStudyPlans(plans: StudyPlan[]): void {
  writeJson(KEYS.studyPlans, plans.slice(0, 10));
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
