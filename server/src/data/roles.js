/**
 * Interview role catalogue. Kept as static data (not a collection) because roles are
 * product config, not user data — this keeps seeding out of the deployment story.
 * `focusAreas` is fed to Gemini so generated questions stay on-role.
 */
export const ROLES = [
  {
    slug: 'frontend-developer',
    label: 'Frontend Developer',
    icon: '🎨',
    blurb: 'React, browser internals, state management, performance and accessibility.',
    focusAreas: [
      'JavaScript fundamentals (closures, event loop, async)',
      'React component design, hooks and re-render behaviour',
      'State management and data fetching patterns',
      'CSS layout, responsive design and accessibility',
      'Web performance (bundle size, Core Web Vitals, rendering)',
      'Browser storage, security (XSS/CORS) and testing',
    ],
  },
  {
    slug: 'backend-developer',
    label: 'Backend Developer',
    icon: '🛠️',
    blurb: 'APIs, databases, caching, concurrency and system reliability.',
    focusAreas: [
      'REST/GraphQL API design and versioning',
      'Databases: schema design, indexing, transactions',
      'Caching, queues and asynchronous processing',
      'Authentication, authorisation and API security',
      'Scalability, load handling and failure modes',
      'Testing, observability and debugging production issues',
    ],
  },
  {
    slug: 'fullstack-developer',
    label: 'Full Stack Developer',
    icon: '🧩',
    blurb: 'End-to-end feature ownership across UI, API and data layers.',
    focusAreas: [
      'Designing a feature end to end (UI → API → DB)',
      'Client/server data contracts and error handling',
      'Auth flows across frontend and backend',
      'Deployment, environments and CI/CD basics',
      'Trade-off reasoning between client and server work',
      'Debugging across the stack',
    ],
  },
  {
    slug: 'data-analyst',
    label: 'Data Analyst',
    icon: '📊',
    blurb: 'SQL, statistics, dashboards and turning numbers into decisions.',
    focusAreas: [
      'SQL: joins, window functions, aggregation, query tuning',
      'Descriptive and inferential statistics, A/B testing',
      'Data cleaning, validation and handling missing data',
      'Dashboarding and metric definition (KPIs, north-star)',
      'Excel/Python/Pandas analysis workflows',
      'Communicating insights to non-technical stakeholders',
    ],
  },
  {
    slug: 'data-scientist',
    label: 'Data Scientist',
    icon: '🧠',
    blurb: 'Modelling, feature engineering, evaluation and ML in production.',
    focusAreas: [
      'Supervised/unsupervised modelling choices and trade-offs',
      'Feature engineering and data leakage',
      'Model evaluation metrics and validation strategy',
      'Overfitting, regularisation and bias-variance',
      'Experiment design and statistical significance',
      'Deploying, monitoring and retraining models',
    ],
  },
  {
    slug: 'product-manager',
    label: 'Product Manager',
    icon: '🚀',
    blurb: 'Discovery, prioritisation, metrics, stakeholders and product sense.',
    focusAreas: [
      'Product sense: user problems, segmentation, solution design',
      'Prioritisation frameworks and roadmap trade-offs',
      'Success metrics, funnels and experimentation',
      'Stakeholder management and cross-functional conflict',
      'Execution: scoping an MVP, handling slipping deadlines',
      'Strategy: competition, market and go-to-market',
    ],
  },
  {
    slug: 'devops-engineer',
    label: 'DevOps / SRE',
    icon: '⚙️',
    blurb: 'CI/CD, containers, infrastructure as code, monitoring and incidents.',
    focusAreas: [
      'CI/CD pipeline design and release strategies',
      'Docker/Kubernetes fundamentals and troubleshooting',
      'Infrastructure as code and environment parity',
      'Monitoring, alerting, SLOs and on-call practice',
      'Incident response and post-mortems',
      'Cloud networking, secrets and cost control',
    ],
  },
  {
    slug: 'ui-ux-designer',
    label: 'UI/UX Designer',
    icon: '✏️',
    blurb: 'User research, interaction design, design systems and critique.',
    focusAreas: [
      'User research methods and synthesising findings',
      'Information architecture and interaction design',
      'Design systems, components and consistency',
      'Accessibility and inclusive design',
      'Usability testing and iterating on feedback',
      'Defending design decisions to engineers and PMs',
    ],
  },
  {
    slug: 'qa-engineer',
    label: 'QA / Test Engineer',
    icon: '🔍',
    blurb: 'Test strategy, automation, edge cases and quality gates.',
    focusAreas: [
      'Test strategy: unit, integration, E2E pyramid',
      'Writing test cases and finding edge cases',
      'Automation frameworks and flaky test handling',
      'Bug reporting, triage and severity judgement',
      'Performance, security and regression testing',
      'Quality in CI/CD and release sign-off',
    ],
  },
  {
    slug: 'business-analyst',
    label: 'Business Analyst',
    icon: '📈',
    blurb: 'Requirements, process mapping, stakeholders and business impact.',
    focusAreas: [
      'Requirement elicitation and documentation (BRD/FRD)',
      'Process mapping and gap analysis',
      'Stakeholder communication and conflict resolution',
      'Data-backed business cases and ROI',
      'Agile ceremonies, user stories and acceptance criteria',
      'Translating business needs into technical specs',
    ],
  },
];

export const DIFFICULTIES = [
  {
    slug: 'fresher',
    label: 'Fresher',
    hint: '0–1 years · fundamentals and clarity of thinking',
  },
  {
    slug: 'mid',
    label: 'Mid-level',
    hint: '2–5 years · depth, trade-offs and real project experience',
  },
  {
    slug: 'senior',
    label: 'Senior',
    hint: '5+ years · architecture, leadership and ambiguity',
  },
];

export const getRole = (slug) => ROLES.find((role) => role.slug === slug);
export const getDifficulty = (slug) => DIFFICULTIES.find((d) => d.slug === slug);
