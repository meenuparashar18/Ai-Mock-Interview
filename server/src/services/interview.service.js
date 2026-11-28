import { isGeminiConfigured } from '../config/env.js';
import { generateJSON } from './gemini.js';
import {
  INTERVIEWER_PERSONA,
  buildEvaluationPrompt,
  buildQuestionsPrompt,
  buildReportPrompt,
  evaluationSchema,
  questionsSchema,
  reportSchema,
} from './prompts.js';
import { heuristicEvaluation, heuristicQuestions, heuristicReport } from './fallback.js';

const clampScore = (value, fallback = 0) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
};

const str = (value, max = 2000) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const list = (value, { max = 6, itemMax = 300 } = {}) =>
  Array.isArray(value)
    ? value.map((item) => str(item, itemMax)).filter(Boolean).slice(0, max)
    : [];

/** Weighted per-answer score. Recomputed server-side so the model can't hand back an inconsistent total. */
export const weightedOverall = ({ communication, technicalDepth, confidence }) =>
  clampScore(technicalDepth * 0.4 + communication * 0.35 + confidence * 0.25);

export const gradeFor = (overall) =>
  overall >= 85 ? 'A+' : overall >= 75 ? 'A' : overall >= 65 ? 'B' : overall >= 55 ? 'C' : 'D';

/* ------------------------------------------------------------------ */
/* Questions                                                          */
/* ------------------------------------------------------------------ */

export async function generateQuestions({
  role,
  difficulty,
  count = 6,
  focusAreas = [],
  previousQuestions = [],
  weakAreas = [],
}) {
  if (isGeminiConfigured()) {
    try {
      const data = await generateJSON({
        systemInstruction: INTERVIEWER_PERSONA,
        prompt: buildQuestionsPrompt({ role, difficulty, count, focusAreas, previousQuestions, weakAreas }),
        responseSchema: questionsSchema,
        temperature: 0.9,
      });

      const questions = (data.questions || [])
        .map((question) => ({
          text: str(question.text, 600),
          category: str(question.category, 40) || 'General',
          difficulty: difficulty.slug,
          expectedPoints: list(question.expectedPoints, { max: 5, itemMax: 200 }),
        }))
        .filter((question) => question.text.length > 10)
        .slice(0, count);

      if (questions.length >= Math.min(3, count)) {
        return { questions, aiPowered: true };
      }
      console.warn('[interview] Gemini returned too few questions, using fallback');
    } catch (err) {
      console.warn('[interview] question generation fell back to offline:', err.message);
    }
  }

  return { questions: heuristicQuestions({ role, difficulty, count }), aiPowered: false };
}

/* ------------------------------------------------------------------ */
/* Per-answer evaluation                                              */
/* ------------------------------------------------------------------ */

export async function evaluateAnswer({ role, difficulty, question, answer, inputMode = 'typed', timeTakenSec = 0 }) {
  const trimmed = (answer || '').trim();

  // Don't burn a Gemini call on an empty answer — the outcome is deterministic.
  if (trimmed.split(/\s+/).filter(Boolean).length < 5) {
    return { ...heuristicEvaluation({ question, answer: trimmed, inputMode, timeTakenSec }), evaluatedAt: new Date() };
  }

  if (isGeminiConfigured()) {
    try {
      const data = await generateJSON({
        systemInstruction: INTERVIEWER_PERSONA,
        prompt: buildEvaluationPrompt({
          role,
          difficulty,
          question,
          answer: trimmed.slice(0, 6000),
          inputMode,
          timeTakenSec,
        }),
        responseSchema: evaluationSchema,
        temperature: 0.3,
      });

      const scores = {
        communication: clampScore(data.scores?.communication),
        technicalDepth: clampScore(data.scores?.technicalDepth),
        confidence: clampScore(data.scores?.confidence),
      };

      return {
        scores,
        overall: weightedOverall(scores),
        verdict: str(data.verdict, 80),
        feedback: str(data.feedback, 1200),
        strengths: list(data.strengths, { max: 3 }),
        improvements: list(data.improvements, { max: 4 }),
        keywordsHit: list(data.keywordsHit, { max: 8, itemMax: 80 }),
        keywordsMissed: list(data.keywordsMissed, { max: 8, itemMax: 80 }),
        modelAnswer: str(data.modelAnswer, 1200),
        aiPowered: true,
        evaluatedAt: new Date(),
      };
    } catch (err) {
      console.warn('[interview] evaluation fell back to offline:', err.message);
    }
  }

  return { ...heuristicEvaluation({ question, answer: trimmed, inputMode, timeTakenSec }), evaluatedAt: new Date() };
}

/* ------------------------------------------------------------------ */
/* Final report                                                       */
/* ------------------------------------------------------------------ */

export function computeAverages(evaluations) {
  if (!evaluations.length) {
    return { communication: 0, technicalDepth: 0, confidence: 0, overall: 0 };
  }

  const sum = evaluations.reduce(
    (acc, evaluation) => ({
      communication: acc.communication + (evaluation.scores?.communication || 0),
      technicalDepth: acc.technicalDepth + (evaluation.scores?.technicalDepth || 0),
      confidence: acc.confidence + (evaluation.scores?.confidence || 0),
    }),
    { communication: 0, technicalDepth: 0, confidence: 0 }
  );

  const scores = {
    communication: clampScore(sum.communication / evaluations.length),
    technicalDepth: clampScore(sum.technicalDepth / evaluations.length),
    confidence: clampScore(sum.confidence / evaluations.length),
  };

  return { ...scores, overall: weightedOverall(scores) };
}

function buildTranscript(questions) {
  return questions
    .map((question, index) => {
      const answer = question.answer?.text?.trim() || '(no answer)';
      const evaluation = question.evaluation;
      return [
        `Q${index + 1} [${question.category}]: ${question.text}`,
        `ANSWER: ${answer.slice(0, 1500)}`,
        evaluation
          ? `GRADED: comm ${evaluation.scores.communication} / depth ${evaluation.scores.technicalDepth} / conf ${evaluation.scores.confidence} — ${evaluation.verdict}`
          : 'GRADED: not evaluated',
      ].join('\n');
    })
    .join('\n\n');
}

export async function buildReport({ role, difficulty, questions }) {
  const evaluations = questions.map((question) => question.evaluation).filter(Boolean);
  const averages = computeAverages(evaluations);

  if (isGeminiConfigured() && evaluations.some((evaluation) => evaluation.aiPowered)) {
    try {
      const data = await generateJSON({
        systemInstruction: INTERVIEWER_PERSONA,
        prompt: buildReportPrompt({ role, difficulty, transcript: buildTranscript(questions), averages }),
        responseSchema: reportSchema,
        temperature: 0.5,
      });

      const scores = {
        communication: clampScore(data.scores?.communication, averages.communication),
        technicalDepth: clampScore(data.scores?.technicalDepth, averages.technicalDepth),
        confidence: clampScore(data.scores?.confidence, averages.confidence),
      };
      const overall = weightedOverall(scores);

      return {
        scores,
        overall,
        grade: str(data.grade, 3) || gradeFor(overall),
        readiness: str(data.readiness, 300),
        summary: str(data.summary, 1500),
        strengths: list(data.strengths, { max: 4 }),
        weakAreas: list(data.weakAreas, { max: 4, itemMax: 80 }),
        tips: Array.isArray(data.tips)
          ? data.tips
              .map((tip) => ({
                area: str(tip.area, 60) || 'General',
                tip: str(tip.tip, 400),
                action: str(tip.action, 300),
              }))
              .filter((tip) => tip.tip)
              .slice(0, 5)
          : [],
        nextFocus: list(data.nextFocus, { max: 3, itemMax: 80 }),
        aiPowered: true,
        generatedAt: new Date(),
      };
    } catch (err) {
      console.warn('[interview] report fell back to offline:', err.message);
    }
  }

  return { ...heuristicReport({ role, averages, evaluations }), generatedAt: new Date() };
}
