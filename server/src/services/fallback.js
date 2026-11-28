/**
 * Offline scoring engine.
 *
 * Used when GEMINI_API_KEY is absent, or when a Gemini call fails mid-interview —
 * the session must never dead-end on the candidate. It is a heuristic (keyword
 * coverage + delivery signals), clearly flagged with aiPowered:false in the API
 * response so the UI can label it.
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'for', 'with', 'as', 'is', 'are',
  'was', 'were', 'be', 'been', 'it', 'its', 'that', 'this', 'these', 'those', 'by', 'at', 'from',
  'you', 'your', 'they', 'their', 'we', 'our', 'i', 'my', 'how', 'what', 'when', 'why', 'which',
  'can', 'could', 'should', 'would', 'will', 'do', 'does', 'did', 'not', 'if', 'then', 'than',
  'about', 'into', 'over', 'such', 'use', 'using', 'used', 'via', 'e.g', 'etc',
]);

const HEDGES = ['maybe', 'i guess', 'i think', 'not sure', 'probably', 'kind of', 'sort of', 'i dont know', "i don't know", 'perhaps', 'possibly'];
const FILLERS = ['um', 'uh', 'like', 'basically', 'actually', 'you know', 'literally'];
const STRUCTURE_CUES = ['first', 'second', 'third', 'finally', 'for example', 'because', 'however', 'trade-off', 'tradeoff', 'in my last', 'we had', 'the result', 'so that'];

const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));

const tokenize = (text) =>
  (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

const countOccurrences = (haystack, needles) =>
  needles.reduce((total, needle) => total + (haystack.split(needle).length - 1), 0);

/** Prefix match so "optimise"/"optimised"/"optimisation" all count as the same concept. */
const looseMatch = (token, answerTokens) => {
  if (answerTokens.has(token)) return true;
  const stem = token.slice(0, Math.max(4, token.length - 3));
  for (const candidate of answerTokens) {
    if (candidate.startsWith(stem) || token.startsWith(candidate.slice(0, 4))) return true;
  }
  return false;
};

/** Which expected points does the answer visibly cover? */
function coverage(answer, expectedPoints = []) {
  const answerTokens = new Set(tokenize(answer));
  const hit = [];
  const missed = [];

  for (const point of expectedPoints) {
    const keyTokens = tokenize(point);
    if (!keyTokens.length) continue;
    const matched = keyTokens.filter((token) => looseMatch(token, answerTokens)).length;
    (matched / keyTokens.length >= 0.25 ? hit : missed).push(point);
  }

  return { hit, missed, ratio: expectedPoints.length ? hit.length / expectedPoints.length : 0.5 };
}

/**
 * Specificity signal — the thing keyword matching misses. Real depth shows up as
 * numbers ("cut latency from 320ms to 90ms"), named tools (React, PostgreSQL, S3)
 * and causal language, none of which need to appear in the expected-points list.
 */
function specificity(text) {
  const metrics = (text.match(/\b\d[\d.,]*\s*(%|ms|s\b|k\b|x\b|users|hours|days|weeks|months|years)?/gi) || []).length;
  const namedTech = (text.match(/\b([A-Z][a-z]+[A-Z]\w*|[A-Z]{2,}|\w+\.(js|py|sql|ts))\b/g) || []).length;
  const causal = countOccurrences(text.toLowerCase(), ['because', 'so that', 'which meant', 'the result', 'instead of', 'trade-off', 'tradeoff']);

  return Math.min(metrics, 5) * 6 + Math.min(namedTech, 5) * 4 + Math.min(causal, 4) * 5;
}

export function heuristicEvaluation({ question, answer, inputMode = 'typed', timeTakenSec = 0 }) {
  const text = (answer || '').trim();
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (wordCount < 5) {
    return {
      scores: { communication: 8, technicalDepth: 5, confidence: 6 },
      overall: 6,
      verdict: 'No real answer given',
      feedback:
        'You did not give a usable answer here. In a real interview, silence reads as "I do not know" — say what you do know, state your assumptions out loud, and reason towards an answer.',
      strengths: [],
      improvements: [
        'Always give a structured attempt, even when unsure — interviewers score reasoning, not just the final answer.',
        'Open with one sentence that restates the question in your own words to buy thinking time.',
      ],
      keywordsHit: [],
      keywordsMissed: question.expectedPoints || [],
      modelAnswer: '',
      aiPowered: false,
    };
  }

  const { hit, missed, ratio } = coverage(text, question.expectedPoints || []);

  // Technical depth: expected-point coverage, plus the specificity the keyword list can't see.
  const lengthSignal = clamp((Math.min(wordCount, 160) / 160) * 100);
  const detail = specificity(text);
  const technicalDepth = clamp(ratio * 50 + detail + lengthSignal * 0.18 + 8);

  // Communication: rewards structure cues and a healthy length band, penalises fillers.
  const structureScore = Math.min(countOccurrences(lower, STRUCTURE_CUES), 5) * 8;
  const lengthBand = wordCount < 25 ? 35 : wordCount <= 220 ? 62 : 48;
  const fillerPenalty = Math.min(countOccurrences(lower, FILLERS) * 4, 20);
  const communication = clamp(lengthBand + structureScore - fillerPenalty);

  // Confidence: hedging and very slow/very rushed delivery pull it down.
  const hedgePenalty = Math.min(countOccurrences(lower, HEDGES) * 9, 40);
  const pacePenalty = timeTakenSec > 210 ? 10 : timeTakenSec > 0 && timeTakenSec < 15 && wordCount < 40 ? 8 : 0;
  const spokenBonus = inputMode === 'spoken' && wordCount > 60 ? 5 : 0;
  const confidence = clamp(72 - hedgePenalty - pacePenalty + spokenBonus);

  const overall = clamp(technicalDepth * 0.4 + communication * 0.35 + confidence * 0.25);

  const strengths = [];
  if (ratio >= 0.6) strengths.push('Covered most of the key points the question was testing.');
  if (detail >= 20) strengths.push('Backed the answer with concrete numbers, named tools and causal reasoning.');
  if (structureScore >= 16) strengths.push('Structured delivery with clear signposting and examples.');
  if (wordCount >= 60 && wordCount <= 220) strengths.push('Good answer length — detailed without rambling.');

  const improvements = [];
  if (detail < 10) improvements.push('Get specific: name the tools, quote the numbers, state the outcome.');
  if (missed.length) improvements.push(`Missing: ${missed.slice(0, 2).join('; ')}.`);
  if (hedgePenalty > 0) improvements.push('Cut hedging phrases like "I think" and "maybe" — commit to your answer.');
  if (wordCount < 40) improvements.push('Expand with a concrete example from a real project — aim for 60-150 words.');
  if (wordCount > 250) improvements.push('Tighten your answer; lead with the conclusion, then support it.');
  if (structureScore < 8) improvements.push('Use a visible structure: situation → what you did → result.');

  return {
    scores: { communication, technicalDepth, confidence },
    overall,
    verdict: overall >= 75 ? 'Solid, well-covered answer' : overall >= 55 ? 'Reasonable, needs more depth' : 'Surface-level answer',
    feedback: `Offline scoring: you covered ${hit.length} of ${(question.expectedPoints || []).length || '—'} expected points in ${wordCount} words. ${
      missed.length ? `The biggest gap was "${missed[0]}".` : 'Coverage of the core points was good.'
    } Add a specific example with a measurable outcome to lift this answer.`,
    strengths,
    improvements: improvements.slice(0, 3),
    keywordsHit: hit,
    keywordsMissed: missed,
    modelAnswer: '',
    aiPowered: false,
  };
}

export function heuristicQuestions({ role, difficulty, count }) {
  const areas = role.focusAreas;
  const opener = {
    text: `Let's start easy — walk me through your background and why you're targeting a ${role.label} role.`,
    category: 'Introduction',
    difficulty: difficulty.slug,
    expectedPoints: [
      'Clear, concise career narrative',
      'Relevant projects or experience tied to the role',
      'Genuine, specific motivation for this role',
    ],
  };

  const templates = [
    (area) => `Tell me how you'd approach ${area.toLowerCase()} in a real project. Walk me through your reasoning.`,
    (area) => `What's the hardest problem you've hit around ${area.toLowerCase()}, and how did you solve it?`,
    (area) => `Explain ${area.toLowerCase()} to a teammate who's new to it, then tell me one trade-off involved.`,
    (area) => `A project is failing because of ${area.toLowerCase()}. How do you diagnose and fix it?`,
  ];

  const questions = [opener];
  for (let i = 0; questions.length < count; i += 1) {
    const area = areas[i % areas.length];
    const template = templates[Math.floor(i / areas.length) % templates.length];
    questions.push({
      text: template(area),
      category: area.split(/[:(]/)[0].trim().slice(0, 40),
      difficulty: difficulty.slug,
      expectedPoints: [
        `Correct core concepts of ${area.toLowerCase()}`,
        'A concrete example from real work',
        'Explicit trade-offs or alternatives considered',
        'The outcome or impact of the approach',
      ],
    });
  }

  return questions.slice(0, count);
}

export function heuristicReport({ role, averages, evaluations }) {
  const { communication, technicalDepth, confidence, overall } = averages;
  const grade = overall >= 85 ? 'A+' : overall >= 75 ? 'A' : overall >= 65 ? 'B' : overall >= 55 ? 'C' : 'D';

  const missed = [...new Set(evaluations.flatMap((evaluation) => evaluation.keywordsMissed || []))].slice(0, 4);
  const dimensions = [
    { name: 'Communication', value: communication },
    { name: 'Technical depth', value: technicalDepth },
    { name: 'Confidence', value: confidence },
  ].sort((a, b) => a.value - b.value);

  const tipBank = {
    Communication: {
      tip: 'Your answers need a visible spine. Interviewers stop tracking loose narration after about 30 seconds.',
      action: 'Re-record three of these answers using Situation → Action → Result, 90 seconds each.',
    },
    'Technical depth': {
      tip: 'You state what you would do but rarely why that option beats the alternative. Depth lives in the trade-off.',
      action: `Pick two topics from ${role.label} fundamentals and write a one-page "option A vs option B" comparison for each.`,
    },
    Confidence: {
      tip: 'Hedging language ("I think", "maybe") makes correct answers sound uncertain and costs you scores.',
      action: 'Record yourself answering five questions and count the hedges; do a second take with zero.',
    },
  };

  return {
    scores: { communication, technicalDepth, confidence },
    overall,
    grade,
    readiness:
      overall >= 75
        ? `You're in decent shape for ${role.label} screens — keep sharpening depth.`
        : `Not interview-ready yet for ${role.label}; another two or three focused rounds should move the needle.`,
    summary: `Offline summary: across ${evaluations.length} answers you averaged ${overall}/100. Your strongest dimension was ${
      dimensions[dimensions.length - 1].name.toLowerCase()
    } (${dimensions[dimensions.length - 1].value}) and your weakest was ${dimensions[0].name.toLowerCase()} (${dimensions[0].value}). ${
      missed.length ? `You repeatedly skipped points around: ${missed.slice(0, 2).join('; ')}.` : ''
    }`,
    strengths: [
      `${dimensions[dimensions.length - 1].name} was your most consistent dimension.`,
      ...evaluations.flatMap((evaluation) => evaluation.strengths || []).slice(0, 2),
    ],
    weakAreas: missed.length ? missed : [dimensions[0].name],
    tips: dimensions.slice(0, 2).map((dimension) => ({
      area: dimension.name,
      tip: tipBank[dimension.name].tip,
      action: tipBank[dimension.name].action,
    })),
    nextFocus: (missed.length ? missed : role.focusAreas).slice(0, 3),
    aiPowered: false,
  };
}
