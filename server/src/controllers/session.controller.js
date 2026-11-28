import mongoose from 'mongoose';
import { z } from 'zod';
import { DIFFICULTIES, ROLES, getDifficulty, getRole } from '../data/roles.js';
import { Session } from '../models/Session.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  buildReport,
  computeAverages,
  evaluateAnswer,
  generateQuestions,
} from '../services/interview.service.js';

/* ------------------------------------------------------------------ */
/* Schemas                                                            */
/* ------------------------------------------------------------------ */

export const createSessionSchema = z.object({
  roleSlug: z.enum(ROLES.map((role) => role.slug)),
  difficulty: z.enum(DIFFICULTIES.map((d) => d.slug)).default('mid'),
  questionCount: z.coerce.number().int().min(3).max(10).default(6),
  focusAreas: z.array(z.string().trim().max(80)).max(5).default([]),
});

export const answerSchema = z.object({
  order: z.coerce.number().int().min(1),
  text: z.string().max(8000).default(''),
  inputMode: z.enum(['typed', 'spoken']).default('typed'),
  timeTakenSec: z.coerce.number().int().min(0).max(3600).default(0),
  skipped: z.boolean().default(false),
});

export const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['in_progress', 'completed', 'abandoned', 'all']).default('all'),
  roleSlug: z.string().optional(),
});

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const objectId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid session id');
  return id;
};

async function findOwnedSession(req) {
  const session = await Session.findOne({ _id: objectId(req.params.id), user: req.user._id });
  if (!session) throw ApiError.notFound('Session not found');
  return session;
}

/**
 * Shapes a session for the client. While the interview is running we hide
 * `expectedPoints` — that list is the grading key and would be a giveaway.
 */
function serializeSession(session) {
  const revealKey = session.status === 'completed';

  return {
    id: session._id.toString(),
    role: session.role,
    difficulty: session.difficulty,
    status: session.status,
    origin: session.origin,
    parentSession: session.parentSession?.toString() || null,
    focusAreas: session.focusAreas,
    aiPowered: session.aiPowered,
    totalQuestions: session.questions.length,
    answeredCount: session.questions.filter((q) => q.answer?.submittedAt).length,
    questions: session.questions.map((question) => ({
      order: question.order,
      text: question.text,
      category: question.category,
      difficulty: question.difficulty,
      ...(revealKey ? { expectedPoints: question.expectedPoints } : {}),
      answer: question.answer || null,
      evaluation: question.evaluation || null,
    })),
    report: session.report || null,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSec: session.durationSec,
    createdAt: session.createdAt,
  };
}

async function refreshUserStats(user) {
  const [agg] = await Session.aggregate([
    { $match: { user: user._id, status: 'completed' } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        best: { $max: '$report.overall' },
        avg: { $avg: '$report.overall' },
        last: { $max: '$completedAt' },
      },
    },
  ]);

  user.stats = {
    sessionsCompleted: agg?.count || 0,
    bestScore: Math.round(agg?.best || 0),
    averageScore: Math.round(agg?.avg || 0),
    lastSessionAt: agg?.last || null,
  };
  await user.save();
}

/* ------------------------------------------------------------------ */
/* Handlers                                                           */
/* ------------------------------------------------------------------ */

export const createSession = asyncHandler(async (req, res) => {
  const { roleSlug, difficulty: difficultySlug, questionCount, focusAreas } = req.body;

  const role = getRole(roleSlug);
  const difficulty = getDifficulty(difficultySlug);
  if (!role || !difficulty) throw ApiError.badRequest('Unknown role or difficulty');

  const { questions, aiPowered } = await generateQuestions({
    role,
    difficulty,
    count: questionCount,
    focusAreas,
  });

  const session = await Session.create({
    user: req.user._id,
    role: { slug: role.slug, label: role.label, icon: role.icon },
    difficulty: difficulty.slug,
    focusAreas,
    aiPowered,
    questions: questions.map((question, index) => ({ ...question, order: index + 1 })),
    startedAt: new Date(),
  });

  res.status(201).json({ ok: true, data: { session: serializeSession(session) } });
});

/** Practice again: same role + level, fresh questions weighted to the previous weak areas. */
export const practiceAgain = asyncHandler(async (req, res) => {
  const previous = await findOwnedSession(req);

  const role = getRole(previous.role.slug);
  const difficulty = getDifficulty(req.body?.difficulty || previous.difficulty);
  if (!role || !difficulty) throw ApiError.badRequest('Unknown role or difficulty');

  const weakAreas = [
    ...(previous.report?.weakAreas || []),
    ...(previous.report?.nextFocus || []),
  ].slice(0, 6);

  const { questions, aiPowered } = await generateQuestions({
    role,
    difficulty,
    count: previous.questions.length || 6,
    focusAreas: previous.focusAreas,
    previousQuestions: previous.questions.map((question) => question.text),
    weakAreas,
  });

  const session = await Session.create({
    user: req.user._id,
    role: previous.role,
    difficulty: difficulty.slug,
    focusAreas: previous.focusAreas,
    origin: 'practice-again',
    parentSession: previous._id,
    aiPowered,
    questions: questions.map((question, index) => ({ ...question, order: index + 1 })),
    startedAt: new Date(),
  });

  res.status(201).json({
    ok: true,
    data: { session: serializeSession(session), targetedWeakAreas: weakAreas },
  });
});

/** Real-time grading: one answer in, one graded evaluation straight back. */
export const submitAnswer = asyncHandler(async (req, res) => {
  const session = await findOwnedSession(req);
  if (session.status !== 'in_progress') {
    throw ApiError.badRequest('This interview is already finished');
  }

  const { order, text, inputMode, timeTakenSec, skipped } = req.body;
  const question = session.questions.find((q) => q.order === order);
  if (!question) throw ApiError.notFound(`No question #${order} in this session`);

  const role = getRole(session.role.slug);
  const difficulty = getDifficulty(session.difficulty);

  const evaluation = await evaluateAnswer({
    role,
    difficulty,
    question,
    answer: skipped ? '' : text,
    inputMode,
    timeTakenSec,
  });

  question.answer = {
    text: skipped ? '' : text.trim(),
    inputMode,
    wordCount: skipped ? 0 : text.trim().split(/\s+/).filter(Boolean).length,
    timeTakenSec,
    submittedAt: new Date(),
    skipped,
  };
  question.evaluation = evaluation;

  const answered = session.questions.filter((q) => q.answer?.submittedAt);
  session.durationSec = answered.reduce((total, q) => total + (q.answer.timeTakenSec || 0), 0);
  await session.save();

  res.json({
    ok: true,
    data: {
      evaluation,
      progress: {
        answered: answered.length,
        total: session.questions.length,
        runningAverages: computeAverages(answered.map((q) => q.evaluation).filter(Boolean)),
      },
    },
  });
});

export const finishSession = asyncHandler(async (req, res) => {
  const session = await findOwnedSession(req);

  if (session.status === 'completed') {
    return res.json({ ok: true, data: { session: serializeSession(session) } });
  }

  const answered = session.questions.filter((q) => q.answer?.submittedAt);
  if (!answered.length) {
    session.status = 'abandoned';
    session.completedAt = new Date();
    await session.save();
    throw ApiError.badRequest('Answer at least one question before finishing');
  }

  const role = getRole(session.role.slug);
  const difficulty = getDifficulty(session.difficulty);

  session.report = await buildReport({ role, difficulty, questions: answered });
  session.status = 'completed';
  session.completedAt = new Date();
  await session.save();

  await refreshUserStats(req.user);

  return res.json({
    ok: true,
    data: { session: serializeSession(session), user: req.user.toPublic() },
  });
});

export const getSession = asyncHandler(async (req, res) => {
  const session = await findOwnedSession(req);
  res.json({ ok: true, data: { session: serializeSession(session) } });
});

export const listSessions = asyncHandler(async (req, res) => {
  const { page, limit, status, roleSlug } = req.query;

  const filter = { user: req.user._id };
  if (status !== 'all') filter.status = status;
  if (roleSlug) filter['role.slug'] = roleSlug;

  const [sessions, total] = await Promise.all([
    Session.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Session.countDocuments(filter),
  ]);

  res.json({
    ok: true,
    data: {
      sessions: sessions.map((session) => session.toSummary()),
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    },
  });
});

/** Dashboard analytics: trend line, per-role breakdown and recurring weak areas. */
export const getStats = asyncHandler(async (req, res) => {
  const completed = await Session.find({ user: req.user._id, status: 'completed' })
    .sort({ completedAt: 1 })
    .select('role difficulty report completedAt durationSec');

  const trend = completed.slice(-12).map((session) => ({
    date: session.completedAt,
    role: session.role.label,
    overall: session.report?.overall || 0,
    communication: session.report?.scores?.communication || 0,
    technicalDepth: session.report?.scores?.technicalDepth || 0,
    confidence: session.report?.scores?.confidence || 0,
  }));

  const byRoleMap = new Map();
  const weakCounts = new Map();

  for (const session of completed) {
    const key = session.role.slug;
    const entry = byRoleMap.get(key) || { role: session.role, attempts: 0, total: 0, best: 0 };
    entry.attempts += 1;
    entry.total += session.report?.overall || 0;
    entry.best = Math.max(entry.best, session.report?.overall || 0);
    byRoleMap.set(key, entry);

    for (const area of session.report?.weakAreas || []) {
      weakCounts.set(area, (weakCounts.get(area) || 0) + 1);
    }
  }

  const totals = completed.reduce(
    (acc, session) => ({
      communication: acc.communication + (session.report?.scores?.communication || 0),
      technicalDepth: acc.technicalDepth + (session.report?.scores?.technicalDepth || 0),
      confidence: acc.confidence + (session.report?.scores?.confidence || 0),
      practiceSec: acc.practiceSec + (session.durationSec || 0),
    }),
    { communication: 0, technicalDepth: 0, confidence: 0, practiceSec: 0 }
  );

  const n = completed.length || 1;

  res.json({
    ok: true,
    data: {
      totalSessions: completed.length,
      practiceMinutes: Math.round(totals.practiceSec / 60),
      averages: {
        communication: Math.round(totals.communication / n),
        technicalDepth: Math.round(totals.technicalDepth / n),
        confidence: Math.round(totals.confidence / n),
      },
      bestScore: completed.reduce((max, s) => Math.max(max, s.report?.overall || 0), 0),
      trend,
      byRole: [...byRoleMap.values()]
        .map((entry) => ({
          role: entry.role,
          attempts: entry.attempts,
          average: Math.round(entry.total / entry.attempts),
          best: entry.best,
        }))
        .sort((a, b) => b.attempts - a.attempts),
      recurringWeakAreas: [...weakCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([area, count]) => ({ area, count })),
    },
  });
});

export const deleteSession = asyncHandler(async (req, res) => {
  const result = await Session.deleteOne({ _id: objectId(req.params.id), user: req.user._id });
  if (!result.deletedCount) throw ApiError.notFound('Session not found');

  await refreshUserStats(req.user);
  res.json({ ok: true, data: { deleted: true } });
});
