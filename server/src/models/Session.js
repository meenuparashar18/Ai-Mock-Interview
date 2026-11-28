import mongoose from 'mongoose';

const scoreBlock = {
  communication: { type: Number, min: 0, max: 100, default: 0 },
  technicalDepth: { type: Number, min: 0, max: 100, default: 0 },
  confidence: { type: Number, min: 0, max: 100, default: 0 },
};

const evaluationSchema = new mongoose.Schema(
  {
    scores: scoreBlock,
    overall: { type: Number, min: 0, max: 100, default: 0 },
    verdict: { type: String, default: '' },
    feedback: { type: String, default: '' },
    strengths: [{ type: String }],
    improvements: [{ type: String }],
    keywordsHit: [{ type: String }],
    keywordsMissed: [{ type: String }],
    modelAnswer: { type: String, default: '' },
    aiPowered: { type: Boolean, default: false },
    evaluatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    text: { type: String, default: '' },
    inputMode: { type: String, enum: ['typed', 'spoken'], default: 'typed' },
    wordCount: { type: Number, default: 0 },
    timeTakenSec: { type: Number, default: 0 },
    submittedAt: { type: Date, default: Date.now },
    skipped: { type: Boolean, default: false },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    text: { type: String, required: true },
    category: { type: String, default: 'general' },
    difficulty: { type: String, default: 'mid' },
    expectedPoints: [{ type: String }],
    answer: { type: answerSchema, default: null },
    evaluation: { type: evaluationSchema, default: null },
  },
  { _id: false }
);

const tipSchema = new mongoose.Schema(
  {
    area: { type: String, default: 'General' },
    tip: { type: String, required: true },
    action: { type: String, default: '' },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    scores: scoreBlock,
    overall: { type: Number, min: 0, max: 100, default: 0 },
    grade: { type: String, default: '' },
    readiness: { type: String, default: '' },
    summary: { type: String, default: '' },
    strengths: [{ type: String }],
    weakAreas: [{ type: String }],
    tips: [tipSchema],
    nextFocus: [{ type: String }],
    aiPowered: { type: Boolean, default: false },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      slug: { type: String, required: true },
      label: { type: String, required: true },
      icon: { type: String, default: '💼' },
    },
    difficulty: { type: String, enum: ['fresher', 'mid', 'senior'], default: 'mid' },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'in_progress',
      index: true,
    },
    questions: { type: [questionSchema], default: [] },
    report: { type: reportSchema, default: null },
    origin: { type: String, enum: ['fresh', 'practice-again'], default: 'fresh' },
    parentSession: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
    focusAreas: [{ type: String }],
    aiPowered: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    durationSec: { type: Number, default: 0 },
  },
  { timestamps: true }
);

sessionSchema.index({ user: 1, createdAt: -1 });

sessionSchema.virtual('answeredCount').get(function answeredCount() {
  return this.questions.filter((q) => q.answer && q.answer.submittedAt).length;
});

sessionSchema.set('toJSON', { virtuals: true });
sessionSchema.set('toObject', { virtuals: true });

/** Lightweight shape for the history list — no question bodies, no transcripts. */
sessionSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id.toString(),
    role: this.role,
    difficulty: this.difficulty,
    status: this.status,
    origin: this.origin,
    totalQuestions: this.questions.length,
    answeredCount: this.answeredCount,
    overall: this.report?.overall ?? null,
    grade: this.report?.grade ?? null,
    scores: this.report?.scores ?? null,
    durationSec: this.durationSec,
    createdAt: this.createdAt,
    completedAt: this.completedAt,
  };
};

export const Session = mongoose.model('Session', sessionSchema);
