import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client using the Interactions API (@google/genai >= 2.4.0)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

// Keep lightweight in-memory conversation step history for active browser sessions (max 200 sessions)
interface CachedSession {
  steps: Array<unknown>;
  updatedAt: number;
}
const sessionCache = new Map<string, CachedSession>();
const MAX_SESSIONS = 200;
const SESSION_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function pruneSessions() {
  const now = Date.now();
  for (const [id, entry] of sessionCache.entries()) {
    if (now - entry.updatedAt > SESSION_TTL_MS) {
      sessionCache.delete(id);
    }
  }
  while (sessionCache.size > MAX_SESSIONS) {
    const oldestKey = sessionCache.keys().next().value;
    if (!oldestKey) break;
    sessionCache.delete(oldestKey);
  }
}

function getApiErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch =
    (typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
      ? (err as { status: number }).status
      : undefined) ||
    (raw.includes('401') || raw.includes('API_KEY_INVALID') ? 400 :
      raw.includes('403') || raw.includes('PERMISSION_DENIED') ? 403 :
      raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') ? 429 :
      raw.includes('404') || raw.includes('NOT_FOUND') ? 404 : 500);

  if (!process.env.GEMINI_API_KEY || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('API key not valid')) {
    return {
      status: statusMatch === 500 ? 403 : statusMatch,
      message: 'The AI service could not authenticate. Please verify that GEMINI_API_KEY is configured properly in Settings > Secrets.',
    };
  }

  if (statusMatch === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'The AI service rate limit or quota has been reached. Please wait a moment and try again, or check your API key quota in Settings > Secrets.',
    };
  }

  if (statusMatch === 404) {
    return {
      status: 502,
      message: 'The configured AI model is temporarily unavailable. Please try again shortly.',
    };
  }

  return {
    status: statusMatch >= 400 && statusMatch < 600 ? statusMatch : 500,
    message: 'Unable to generate a response right now. Please try again in a moment.',
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('fetch failed') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 500 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('Empty JSON response received from model.');
  }
  return JSON.parse(cleaned) as T;
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Clear session cache for Doubt Solver
app.post('/api/doubt-solver/clear', (req, res) => {
  const { sessionId } = req.body ?? {};
  if (typeof sessionId === 'string' && sessionId.length > 0) {
    sessionCache.delete(sessionId);
  }
  res.json({ ok: true });
});

// 1. AI Doubt Solver endpoint (multi-turn academic tutoring)
app.post('/api/doubt-solver', async (req, res) => {
  try {
    const body = req.body ?? {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const rawLevel = typeof body.level === 'string' ? body.level : 'beginner';
    const level = rawLevel === 'intermediate' || rawLevel === 'advanced' ? rawLevel : 'beginner';
    const clientHistory = Array.isArray(body.history) ? body.history.slice(-16) : [];
    const incomingSessionId = typeof body.sessionId === 'string' && body.sessionId.trim().length > 0
      ? body.sessionId.trim().slice(0, 80)
      : '';

    if (!message) {
      res.status(400).json({ error: 'Please enter a question before sending.' });
      return;
    }
    if (message.length > 3000) {
      res.status(400).json({ error: 'Your question is too long. Please keep it under 3,000 characters.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const sessionId = incomingSessionId || crypto.randomUUID();
    const cached = sessionCache.get(sessionId);

    const levelGuidance =
      level === 'advanced'
        ? 'Use rigorous academic depth, precise terminology, derivations where helpful, and subtle edge cases.'
        : level === 'intermediate'
          ? 'Assume foundational familiarity. Focus on clear conceptual connections, step-by-step reasoning, and a practical example.'
          : 'Assume the student is encountering this topic for the first time. Use plain language, relatable analogies, and very clear step-by-step explanations.';

    const systemInstruction = `You are LearnMate AI, a supportive, accurate academic tutor aligned with UN SDG 4 (Quality Education).
Your role is to help students genuinely understand concepts rather than just handing over bare answers.

Explanation depth requested: ${level}. ${levelGuidance}

Formatting guidelines:
- Start with a brief, direct core answer (1-2 sentences).
- Break down the explanation into clear, numbered steps or short sections with Markdown headings.
- Include one concrete worked example or analogy whenever helpful.
- End with a short "Key Insight" or optional follow-up practice prompt so the student can test their understanding.
- Keep math formulas clean and readable.
- Maintain a warm, encouraging, respectful tone without hype or emojis.`;

    const priorSteps = cached?.steps ?? [];
    let inputPayload: string | Array<unknown> = message;

    if (priorSteps.length > 0) {
      inputPayload = [
        ...priorSteps,
        { type: 'user_input', content: [{ type: 'text', text: message }] },
      ];
    } else if (clientHistory.length > 0) {
      const formattedHistory = clientHistory
        .filter(
          (item: unknown): item is { role: 'user' | 'assistant'; content: string } =>
            typeof item === 'object' &&
            item !== null &&
            ('role' in item) &&
            ('content' in item) &&
            ((item as { role: unknown }).role === 'user' || (item as { role: unknown }).role === 'assistant') &&
            typeof (item as { content: unknown }).content === 'string' &&
            (item as { content: string }).content.trim().length > 0
        )
        .map((item: { role: 'user' | 'assistant'; content: string }) =>
          `${item.role === 'user' ? 'Student' : 'LearnMate AI'}: ${item.content.trim().slice(0, 1800)}`
        )
        .join('\n\n');

      if (formattedHistory) {
        inputPayload = `Previous conversation context:\n${formattedHistory}\n\nStudent's new question:\n${message}`;
      }
    }

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const reply = interaction.output_text?.trim();
    if (!reply) {
      throw new Error('The AI model returned an empty reply.');
    }

    // Save updated steps safely in server memory for follow-up turns
    const nextSteps = Array.isArray(inputPayload)
      ? [...inputPayload, ...(interaction.steps ?? [])]
      : [
          { type: 'user_input', content: [{ type: 'text', text: message }] },
          ...(interaction.steps ?? []),
        ];

    // Keep cached step history bounded so requests stay fast
    const boundedSteps = nextSteps.slice(-24);
    sessionCache.set(sessionId, { steps: boundedSteps, updatedAt: Date.now() });
    pruneSessions();

    res.json({ reply, sessionId });
  } catch (err) {
    console.error('[doubt-solver] error:', err);
    const info = getApiErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 2. Smart Notes Generator endpoint
app.post('/api/smart-notes', async (req, res) => {
  try {
    const body = req.body ?? {};
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const rawLevel = typeof body.level === 'string' ? body.level : 'school';
    const level = rawLevel === 'college' || rawLevel === 'quick-revision' ? rawLevel : 'school';

    if (!topic) {
      res.status(400).json({ error: 'Please enter a subject or topic to generate study notes.' });
      return;
    }
    if (topic.length > 250 || subject.length > 100) {
      res.status(400).json({ error: 'Topic or subject is too long. Please keep it concise.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const levelInstructions =
      level === 'college'
        ? 'Write at an undergraduate university level with precise definitions, mechanisms, and analytical examples.'
        : level === 'quick-revision'
          ? 'Keep explanations crisp, scannable, and focused on high-yield exam revision points.'
          : 'Write clearly for high-school learners with approachable vocabulary and strong intuition.';

    const prompt = `Create comprehensive, well-structured study notes on the topic: "${topic}"${subject ? ` (Subject area: ${subject})` : ''}.
Depth: ${level}. ${levelInstructions}

Include:
- An engaging, clear introduction explaining what the topic is and why it matters.
- 4 to 6 important concepts with clear, concise definitions.
- 3 to 4 detailed explanation sections walking through how things work step by step.
- 2 to 3 concrete real-world or worked examples showing the concept in action.
- 4 to 6 concise key takeaways for memory retention.
- 1 quick self-check review question with its answer.`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an expert educator writing clear, accurate, structured study notes aligned with SDG 4 (Quality Education). Return strictly valid JSON matching the requested schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Clean title for the study notes.' },
              subject: { type: 'string', description: 'Academic subject category.' },
              estimatedReadMinutes: { type: 'integer', description: 'Estimated reading time in minutes (3 to 15).' },
              introduction: { type: 'string', description: 'Clear overview explaining what the topic is and why it matters.' },
              importantConcepts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    definition: { type: 'string' },
                  },
                  required: ['term', 'definition'],
                },
              },
              detailedExplanations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    content: { type: 'string' },
                  },
                  required: ['heading', 'content'],
                },
              },
              examples: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    scenario: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['title', 'scenario', 'explanation'],
                },
              },
              keyTakeaways: {
                type: 'array',
                items: { type: 'string' },
              },
              quickReviewQuestion: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  answer: { type: 'string' },
                },
                required: ['question', 'answer'],
              },
            },
            required: [
              'title',
              'subject',
              'estimatedReadMinutes',
              'introduction',
              'importantConcepts',
              'detailedExplanations',
              'examples',
              'keyTakeaways',
              'quickReviewQuestion',
            ],
          },
        },
      })
    );

    const parsed = parseJsonResponse<{
      title: string;
      subject: string;
      estimatedReadMinutes: number;
      introduction: string;
      importantConcepts: Array<{ term: string; definition: string }>;
      detailedExplanations: Array<{ heading: string; content: string }>;
      examples: Array<{ title: string; scenario: string; explanation: string }>;
      keyTakeaways: string[];
      quickReviewQuestion: { question: string; answer: string };
    }>(interaction.output_text);

    if (!isNonEmptyString(parsed.title) || !isNonEmptyString(parsed.introduction)) {
      throw new Error('Incomplete notes structure returned by model.');
    }

    res.json({
      id: crypto.randomUUID(),
      title: parsed.title.trim(),
      subject: isNonEmptyString(parsed.subject) ? parsed.subject.trim() : subject || 'General Studies',
      level,
      estimatedReadMinutes: Math.max(2, Math.min(20, Number(parsed.estimatedReadMinutes) || 5)),
      createdAt: new Date().toISOString(),
      introduction: parsed.introduction.trim(),
      importantConcepts: Array.isArray(parsed.importantConcepts) ? parsed.importantConcepts : [],
      detailedExplanations: Array.isArray(parsed.detailedExplanations) ? parsed.detailedExplanations : [],
      examples: Array.isArray(parsed.examples) ? parsed.examples : [],
      keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
      quickReviewQuestion: parsed.quickReviewQuestion ?? { question: '', answer: '' },
    });
  } catch (err) {
    console.error('[smart-notes] error:', err);
    const info = getApiErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 3. AI Quiz Generator endpoint
app.post('/api/quiz-generator', async (req, res) => {
  try {
    const body = req.body ?? {};
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const rawDifficulty = typeof body.difficulty === 'string' ? body.difficulty.toLowerCase() : 'medium';
    const difficulty = rawDifficulty === 'easy' || rawDifficulty === 'hard' ? rawDifficulty : 'medium';
    const requestedCount = Number(body.questionCount);
    const questionCount = Number.isFinite(requestedCount)
      ? Math.max(3, Math.min(10, Math.round(requestedCount)))
      : 5;

    if (!topic) {
      res.status(400).json({ error: 'Please enter a quiz topic.' });
      return;
    }
    if (topic.length > 200) {
      res.status(400).json({ error: 'Quiz topic is too long. Please keep it under 200 characters.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const prompt = `Generate a high-quality multiple-choice quiz with exactly ${questionCount} questions on the topic "${topic}" at "${difficulty}" difficulty level.

Requirements:
- Each question must test genuine understanding, not trivia tricks.
- Each question must have exactly 4 distinct, plausible answer options (do NOT prefix options with "A)", "B)", etc.).
- "correctIndex" must be an integer 0, 1, 2, or 3 corresponding to the right option in the "options" array.
- Vary the position of the correct answer across questions so it isn't predictable.
- Provide a clear, educational explanation for why the correct answer is right and, briefly, why common distractors fall short.`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an experienced academic assessment writer creating fair, accurate multiple-choice questions with crystal-clear explanations. Return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              topic: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'integer' },
                    question: { type: 'string' },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Exactly 4 distinct answer choices without letter prefixes.',
                    },
                    correctIndex: {
                      type: 'integer',
                      description: '0-based index (0, 1, 2, or 3) of the correct option.',
                    },
                    explanation: {
                      type: 'string',
                      description: 'Clear explanation of why the correct option is right.',
                    },
                  },
                  required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['topic', 'questions'],
          },
        },
      })
    );

    const parsed = parseJsonResponse<{
      topic: string;
      questions: Array<{
        id: number;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    }>(interaction.output_text);

    const validQuestions = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .filter(
        (q) =>
          q &&
          isNonEmptyString(q.question) &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          q.options.every((opt) => isNonEmptyString(opt)) &&
          Number.isInteger(q.correctIndex) &&
          q.correctIndex >= 0 &&
          q.correctIndex <= 3 &&
          isNonEmptyString(q.explanation)
      )
      .map((q, idx) => ({
        id: idx + 1,
        question: q.question.trim(),
        options: q.options.map((o) => o.trim().replace(/^[A-Da-d][).:\-]\s+/, '')),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim(),
      }));

    if (validQuestions.length === 0) {
      throw new Error('Could not build valid quiz questions from the AI response.');
    }

    res.json({
      id: crypto.randomUUID(),
      topic: isNonEmptyString(parsed.topic) ? parsed.topic.trim() : topic,
      difficulty,
      createdAt: new Date().toISOString(),
      questions: validQuestions,
    });
  } catch (err) {
    console.error('[quiz-generator] error:', err);
    const info = getApiErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 4. Personalized Study Planner endpoint
app.post('/api/study-planner', async (req, res) => {
  try {
    const body = req.body ?? {};
    const rawSubjects = Array.isArray(body.subjects)
      ? body.subjects
      : typeof body.subjects === 'string'
        ? body.subjects.split(',')
        : [];
    const subjects = rawSubjects
      .filter((s: unknown): s is string => typeof s === 'string')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0)
      .slice(0, 10);

    const goals = typeof body.goals === 'string' ? body.goals.trim() : '';
    const rawHours = Number(body.hoursPerDay);
    const hoursPerDay = Number.isFinite(rawHours) ? Math.max(0.5, Math.min(14, rawHours)) : 3;
    const mode = body.mode === 'weekly' ? 'weekly' : 'daily';
    const preferredTime =
      body.preferredTime === 'morning' ||
      body.preferredTime === 'afternoon' ||
      body.preferredTime === 'evening'
        ? body.preferredTime
        : 'flexible';
    const examDate = typeof body.examDate === 'string' ? body.examDate.trim().slice(0, 60) : '';

    if (subjects.length === 0) {
      res.status(400).json({ error: 'Please add at least one subject to build your study timetable.' });
      return;
    }
    if (!goals) {
      res.status(400).json({ error: 'Please describe your study goal so the planner can tailor your schedule.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const totalHours = mode === 'weekly' ? Number((hoursPerDay * 7).toFixed(1)) : hoursPerDay;
    const schedulePrompt =
      mode === 'weekly'
        ? 'Create a balanced 7-day weekly study timetable (Monday through Sunday). Include rest/light-review pacing on Sunday and spaced repetition across the week.'
        : 'Create a realistic, energized 1-day daily study timetable (label the single day as "Today").';

    const prompt = `Build a personalized ${mode} study timetable for a student with the following details:
- Subjects: ${subjects.join(', ')}
- Study goals: ${goals}
- Available study time: ${hoursPerDay} hours per day (${totalHours} hours total)
- Preferred study window: ${preferredTime}
${examDate ? `- Target exam / deadline: ${examDate}` : ''}

${schedulePrompt}
Include short breaks where appropriate (clearly mark them as "Break" activityType so the student stays fresh). Make every study session specific, actionable, and realistic (30 to 90 minutes each).`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an academic coach designing sustainable, evidence-based study timetables using active recall, spaced repetition, and healthy pacing. Return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              planTitle: { type: 'string' },
              strategySummary: { type: 'string', description: 'Brief 2-3 sentence summary explaining how this timetable balances subjects and goals.' },
              schedule: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    day: { type: 'string', description: 'Day label, e.g., Today, Monday, Tuesday.' },
                    focusTheme: { type: 'string', description: 'Short focus theme for the day.' },
                    sessions: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          timeSlot: { type: 'string', description: 'Time range, e.g., 9:00 AM - 9:50 AM' },
                          subject: { type: 'string' },
                          topic: { type: 'string' },
                          durationMinutes: { type: 'integer' },
                          activityType: { type: 'string', description: 'e.g., Concept Study, Practice Problems, Active Recall, Review, Break' },
                          goal: { type: 'string', description: 'Concrete outcome for the session.' },
                        },
                        required: ['timeSlot', 'subject', 'topic', 'durationMinutes', 'activityType', 'goal'],
                      },
                    },
                  },
                  required: ['day', 'focusTheme', 'sessions'],
                },
              },
              studyTips: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 practical study tips tailored to these subjects.',
              },
            },
            required: ['planTitle', 'strategySummary', 'schedule', 'studyTips'],
          },
        },
      })
    );

    const parsed = parseJsonResponse<{
      planTitle: string;
      strategySummary: string;
      schedule: Array<{
        day: string;
        focusTheme: string;
        sessions: Array<{
          timeSlot: string;
          subject: string;
          topic: string;
          durationMinutes: number;
          activityType: string;
          goal: string;
        }>;
      }>;
      studyTips: string[];
    }>(interaction.output_text);

    if (!Array.isArray(parsed.schedule) || parsed.schedule.length === 0) {
      throw new Error('Could not build a valid study schedule from the AI response.');
    }

    res.json({
      id: crypto.randomUUID(),
      planTitle: isNonEmptyString(parsed.planTitle) ? parsed.planTitle.trim() : `${mode === 'weekly' ? 'Weekly' : 'Daily'} Study Plan`,
      mode,
      totalHours,
      subjects,
      goals,
      createdAt: new Date().toISOString(),
      strategySummary: isNonEmptyString(parsed.strategySummary) ? parsed.strategySummary.trim() : '',
      schedule: parsed.schedule,
      studyTips: Array.isArray(parsed.studyTips) ? parsed.studyTips : [],
    });
  } catch (err) {
    console.error('[study-planner] error:', err);
    const info = getApiErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      console.warn('Production dist/ folder not found. Run npm run build first.');
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnMate AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
