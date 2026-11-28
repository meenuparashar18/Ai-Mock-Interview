/** Fixed slot order — colour follows the dimension, never its rank. */
export const DIMENSIONS = [
  {
    key: 'communication',
    label: 'Communication',
    color: 'var(--series-1)',
    help: 'Structure, clarity and concrete examples',
  },
  {
    key: 'technicalDepth',
    label: 'Technical depth',
    color: 'var(--series-2)',
    help: 'Correctness, coverage and trade-off reasoning',
  },
  {
    key: 'confidence',
    label: 'Confidence',
    color: 'var(--series-3)',
    help: 'Decisiveness and ownership, minimal hedging',
  },
];

export const scoreTone = (score) => (score >= 75 ? 'good' : score >= 55 ? 'warn' : 'bad');

export const toneClass = (score) => `badge badge-${scoreTone(score)}`;

export const gradeFor = (overall) =>
  overall >= 85 ? 'A+' : overall >= 75 ? 'A' : overall >= 65 ? 'B' : overall >= 55 ? 'C' : 'D';

export const formatDuration = (seconds = 0) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return mins ? `${mins}m ${secs}s` : `${secs}s`;
};

export const formatClock = (seconds = 0) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
