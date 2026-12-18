export type SlideMeta = {
  id: string;
  number: number;
  kicker: string;
  title: string;
  duration: string;
  speaker: string;
  notes: string[];
  vivaTip: string;
};

export const TEAM_MEMBERS = [
  {
    name: 'Victor Goncalves De Antoni',
    id: '2023EB03277',
    role: 'Data & Pipeline Lead',
    initials: 'VD',
    focus: 'CSV schemas, Hotmart minute timestamps, and Instagram field quarantine',
  },
  {
    name: 'Sruti Ranjan Samanta Roy',
    id: '2023EB03024',
    role: 'Backend & QA Lead',
    initials: 'SR',
    focus: 'FastAPI contract, SQLite integrity, salted scrypt auth, and 14 unit tests',
  },
  {
    name: 'Sudarshan',
    id: '2023EBCS094',
    role: 'Frontend, AI & Architecture Lead',
    initials: 'SU',
    focus: 'Next.js UI, local ML suite, BM25 analyst, Lineage X-Ray, and Viva Tour',
  },
];

export const BEFORE_AFTER_ROWS = [
  {
    metric: 'Hotmart completed rows',
    before: '3,555 (2,878 dropped)',
    after: '6,433 (0 dropped)',
    delta: '+2,878 recovered',
  },
  {
    metric: 'Instagram accepted days',
    before: '175 (190 days lost)',
    after: '365 (190 field-quarantined)',
    delta: '+190 days saved',
  },
  {
    metric: 'Team login & security',
    before: 'None (static DA circle)',
    after: 'scrypt login + Examiner mode',
    delta: 'Role-gated writes',
  },
  {
    metric: 'Analytics & local AI',
    before: 'Static concept screen',
    after: '4 ML models + BM25 + 5 MCP tools',
    delta: 'Zero paid APIs',
  },
  {
    metric: 'Automated test suite',
    before: '7 Python tests',
    after: '14 unit tests + Chrome E2E',
    delta: '2x test coverage',
  },
  {
    metric: 'API endpoints',
    before: '3 read-only endpoints',
    after: '24 typed FastAPI endpoints',
    delta: 'Auth, ML, lineage, staging',
  },
];

export const HOTMART_BRL_STATUSES = [
  { label: 'Completed (settled)', count: 6373, amount: 1479525.56, share: 64.9, color: '#10B981' },
  { label: 'Canceled', count: 1044, amount: 336946.67, share: 10.6, color: '#64748B' },
  { label: 'Expired (Pix/Boleto)', count: 464, amount: 111096.84, share: 4.7, color: '#F59E0B' },
  { label: 'Overdue (recoverable)', count: 1718, amount: 91919.39, share: 17.5, color: '#F36A35' },
  { label: 'Refunded', count: 211, amount: 66664.78, share: 2.1, color: '#EF4444' },
  { label: 'Chargeback', count: 5, amount: 1464.18, share: 0.1, color: '#7C3AED' },
];

export const HOTMART_BRL_TIERS = [
  { label: 'Core Offer (R$200 to R$399)', count: 3191, amount: 1110187.35, volumePct: 50.1, revPct: 75.0 },
  { label: 'Premium / Bundle (R$400+)', count: 471, amount: 223841.90, volumePct: 7.4, revPct: 15.1 },
  { label: 'Entry (R$50 to R$199)', count: 1040, amount: 113295.28, volumePct: 16.3, revPct: 7.7 },
  { label: 'Micro / Bump (< R$50)', count: 1671, amount: 32201.03, volumePct: 26.2, revPct: 2.2 },
];

export const MONTHLY_FALLBACK = [
  { month: '2025-01', metaSpend: 28708.50, metaRev: 138387.38, metaPurchases: 412, hmBrl: 183674.84, hmOrders: 660 },
  { month: '2025-02', metaSpend: 7251.27, metaRev: 17957.48, metaPurchases: 43, hmBrl: 36261.63, hmOrders: 138 },
  { month: '2025-03', metaSpend: 474.49, metaRev: 0.0, metaPurchases: 0, hmBrl: 5462.01, hmOrders: 54 },
  { month: '2025-04', metaSpend: 28905.41, metaRev: 96404.25, metaPurchases: 308, hmBrl: 162781.82, hmOrders: 627 },
  { month: '2025-05', metaSpend: 80430.60, metaRev: 0.0, metaPurchases: 0, hmBrl: 5663.73, hmOrders: 75 },
  { month: '2025-06', metaSpend: 42675.15, metaRev: 139679.91, metaPurchases: 485, hmBrl: 244860.72, hmOrders: 1211 },
  { month: '2025-07', metaSpend: 2363.54, metaRev: 11701.08, metaPurchases: 27, hmBrl: 43455.15, hmOrders: 229 },
  { month: '2025-08', metaSpend: 21122.19, metaRev: 62054.77, metaPurchases: 148, hmBrl: 82453.58, hmOrders: 314 },
  { month: '2025-09', metaSpend: 37081.27, metaRev: 107934.62, metaPurchases: 324, hmBrl: 211469.44, hmOrders: 883 },
  { month: '2025-10', metaSpend: 28654.53, metaRev: 70912.29, metaPurchases: 222, hmBrl: 119840.71, hmOrders: 588 },
  { month: '2025-11', metaSpend: 70509.65, metaRev: 177156.11, metaPurchases: 567, hmBrl: 261842.07, hmOrders: 1058 },
  { month: '2025-12', metaSpend: 24766.33, metaRev: 77641.18, metaPurchases: 218, hmBrl: 121759.86, hmOrders: 536 },
];

export const VERIFICATION_CHECKS = [
  { label: 'Python unit tests', result: '14 / 14 passed', detail: 'Auth, rate limit, quarantine, timestamps, ML suite, FastAPI, CSRF' },
  { label: 'TypeScript check', result: '0 errors', detail: 'Strict tsc --noEmit across all pages and components' },
  { label: 'Production build', result: 'Next.js 16 OK', detail: 'All 7 static routes compiled cleanly with Turbopack' },
  { label: 'Browser E2E check', result: '0 errors', detail: '1440x900 and 390x844 headless Chrome, zero console or HTTP errors' },
  { label: 'Privacy & safety', result: 'No PII in SQLite', detail: 'Aggregates only; CSV export neutralizes spreadsheet formula injection' },
  { label: 'Dash & copy audit', result: 'Clean human copy', detail: 'Zero bigger dashes across UI code, Python outputs, and slide deck' },
];

export const DEMO_SCRIPT = [
  { time: '0:00', route: '/', label: 'Overview & SQL X-Ray', action: 'Point at separate Hotmart BRL and USD cards, then click Inspect SQL lineage on Hotmart BRL.' },
  { time: '0:45', route: '/insights', label: 'Checkout Leakage & Heatmap', action: 'Walk through the R$608k non-completed pool, Core Offer 75% revenue share, and Monday 10:00 peak.' },
  { time: '1:30', route: '/activity', label: '365-Day EKG & Quarantine', action: 'Show the 190 field-quarantined Instagram rows and SHA-256 import stamps with team attribution.' },
  { time: '2:00', route: '/advisors', label: 'Local ML Lab & MCP Sandbox', action: 'Show the 14-day Holt forecast fan, K-Means PCA clusters, open one Model Card, and run get_funnel_dropoffs.' },
  { time: '2:45', route: '/', label: 'Grounded Analyst Prompt', action: 'Open the bottom-right analyst and ask: Why are Meta conversions 0 in May?' },
];

export const VIVA_QA = [
  {
    q: 'Why is the Adstock Ridge in-sample R squared only 0.187?',
    a: 'Because we only have daily aggregate ad spend and link clicks, with no email campaign calendar or launch-date markers. Planned launches like June 9 jump to R$107,450.48 in one day, so daily spend alone cannot explain them. We chose to show the real walk-forward score honestly rather than overfit a curve.',
  },
  {
    q: 'Why did you not merge Meta attributed revenue with Hotmart bank revenue?',
    a: 'There are no shared customer IDs between the two exports, and they measure different things. Meta reports pixel-attributed BRL order value (R$899,829.07), while Hotmart reports net settled producer receipts in BRL (R$1,479,525.56) and USD ($2,959.07). Adding them together would double-count sales and mix two currencies.',
  },
  {
    q: 'Why use a pure-Python ML engine instead of calling an external AI API?',
    a: 'Three reasons: zero recurring API cost for a student project, full privacy because the exports never leave the local machine, and complete math transparency so every team member can explain each equation and backtest score directly in the viva.',
  },
  {
    q: 'How does one shared passphrase still know which teammate performed an import?',
    a: 'Each team member selects their own name card (Victor, Sruti, or Sudarshan) when signing in with the shared scrypt-hashed passphrase. The session stores their username, full name, and BITS roll number inside an HttpOnly cookie, and every confirmed CSV import writes that actor into SQLite. Examiners use a separate read-only session that gets HTTP 403 on write routes.',
  },
];

export const SLIDES: SlideMeta[] = [
  {
    id: 'cover',
    number: 1,
    kicker: 'Final Capstone Review',
    title: 'DATAtime: Validated Marketing and Revenue Analytics',
    duration: '0:30',
    speaker: 'Sudarshan',
    notes: [
      'Good morning Professor. We are Victor, Sruti, and Sudarshan from the BSc Computer Science and AI program.',
      'This is DATAtime, a local analytics workspace that takes raw Meta Ads, Instagram, and Hotmart CSV exports and turns them into audited metrics, team-attributed imports, and explainable local ML models.',
      'Every number you see on these slides comes straight from the live SQLite database we imported from the packaged 2025 files.',
    ],
    vivaTip: 'Mention early that no paid cloud AI APIs are used anywhere in the project.',
  },
  {
    id: 'problem',
    number: 2,
    kicker: 'The Problem',
    title: 'Why spreadsheets silently break marketing reports',
    duration: '1:00',
    speaker: 'Victor',
    notes: [
      'A digital education business runs paid ads on Meta, organic content on Instagram, and processes checkouts through Hotmart.',
      'If someone pastes those three exports into a spreadsheet, three classic bugs happen immediately: Meta attributed value gets added to Hotmart bank revenue, BRL and USD get summed in one column, and daily Instagram reach gets added across 365 days.',
      'DATAtime treats those rules as hard constraints in Python and SQLite before a single chart ever renders.',
    ],
    vivaTip: 'Point to the three red boxes on the left as exact accounting errors our code blocks by design.',
  },
  {
    id: 'evolution',
    number: 3,
    kicker: 'Progress Since September',
    title: 'What changed from our first prototype to final submission',
    duration: '1:00',
    speaker: 'Victor',
    notes: [
      'In our September status report, two big data bugs were still hurting our numbers. Hotmart rejected 2,878 real completed sales just because their timestamps lacked seconds. Instagram dropped 190 entire days just because Content Interactions was negative.',
      'We fixed both at the root: Hotmart now parses both second and minute timestamps, recovering all 2,878 rows (6,433 completed total, 0 rejected). Instagram now nulls only the bad Content Interactions cell while keeping all 365 days of valid visits, views, reach, and clicks.',
      'We also moved from 7 to 14 unit tests, from 3 to 24 API endpoints, and replaced the static AI Advisors mockup with working local Python models and team authentication.',
    ],
    vivaTip: 'Professors love clear before-and-after numbers showing real debugging instead of just rewriting UI.',
  },
  {
    id: 'architecture',
    number: 4,
    kicker: 'System Architecture',
    title: 'Privacy-first local stack with separated analytics and auth',
    duration: '1:00',
    speaker: 'Sruti',
    notes: [
      'The pipeline flows left to right: three CSV exports go through Python schema validation, get aggregated by day with zero buyer names or emails, and land in dashboard.sqlite.',
      'Team credentials live in a second SQLite file, account.sqlite, using salted scrypt digests and HttpOnly session cookies. FastAPI stays bound to localhost port 8787 while Next.js proxies /api requests from port 3000 so the browser sees one clean origin.',
      'Uploads are staged with SHA-256 verification and shrink warnings before replacing a single source atomically.',
    ],
    vivaTip: 'Highlight why two SQLite files matter: resetting analytics never wipes team accounts or session tokens.',
  },
  {
    id: 'overview-shot',
    number: 5,
    kicker: 'Live Interface',
    title: 'Overview screen with strict currency and attribution walls',
    duration: '0:45',
    speaker: 'Sudarshan',
    notes: [
      'Here is the actual Overview page. Notice the top three cards keep Hotmart BRL (R$1,479,525.56), Hotmart USD ($2,959.07), and Instagram visits (780,003) completely apart.',
      'Meta Ads ROAS is 2.41x using only Meta attributed value divided by Meta spend. Right below it, Macro MER (3.97x) divides Hotmart BRL by Meta spend and labels itself strictly as a period ratio.',
      'Click any X-Ray link to inspect the exact CSV columns, validation rule, and SQL query behind that number. You can click the screenshot to zoom full-screen.',
    ],
    vivaTip: 'Click the zoom button on the screenshot if the professor sits far from the projector.',
  },
  {
    id: 'may-june-story',
    number: 6,
    kicker: 'Key Data Finding',
    title: 'The May warm-up spend drove a massive June launch',
    duration: '1:15',
    speaker: 'Victor',
    notes: [
      'This chart tells the most important business story in the entire 2025 dataset.',
      'In May 2025, the team spent R$80,430.60 on Meta Ads, the highest spend month of the year, generating 78,187 paid clicks and 145,344 Instagram visits. Yet Meta reported zero attributed purchases in May, and Hotmart settled only R$5,663.73.',
      'Then in June, Hotmart exploded to R$244,860.72 across 1,211 orders, with R$107,450.48 landing on June 9 alone. Judging May on same-day ROAS would have completely misread a classic launch warm-up phase.',
    ],
    vivaTip: 'Hover across May, June, and November on the chart to read out exact monthly figures.',
  },
  {
    id: 'hotmart-deep',
    number: 7,
    kicker: 'Revenue & Timing',
    title: 'R$608k in non-completed checkouts and a 75% core price tier',
    duration: '1:00',
    speaker: 'Victor',
    notes: [
      'Earlier, non-completed Hotmart rows were simply thrown out. Now we track all 9,815 BRL checkout attempts in a separate waterfall without ever mixing them into settled cash.',
      'Completed sales represent 64.9% of BRL attempts. Another R$608,091.86 across 3,442 rows sits in canceled, expired, overdue, refunded, and chargeback states. Overdue alone holds 1,718 unpaid orders worth R$91,919.39.',
      'On price bands, the Core Offer (R$200 to R$399) makes up half of order volume (50.1%) but drives 75.0% of BRL revenue. Peak buyer activity happens Monday at 10:00 (111 sales) and Tuesday at 19:00 (R$24,372.50).',
    ],
    vivaTip: 'Remind the panel that overdue and canceled orders are excluded from settled totals and only surfaced for recovery planning.',
  },
  {
    id: 'data-hygiene',
    number: 8,
    kicker: 'Audit & Observability',
    title: 'Field-level quarantine keeps 365 days of clean coverage',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'The Activity screen shows our 365-day completeness strip across Meta Ads, Instagram, and Hotmart, plus validation yield rings and sanitized audit logs.',
      'Notice the yellow band in Instagram: 190 days had negative Content Interactions. Instead of deleting those 190 days, our validator quarantined just that one field as NULL. That saved 780,003 visits, 29.4 million views, and 182,752 link clicks.',
      'Instagram reach is shown for the latest single day only (92,613 on Dec 31) because adding reach across days would double-count returning people.',
    ],
    vivaTip: 'Zoom into 03-activity.webp if the professor asks about the exact SHA-256 fingerprint format.',
  },
  {
    id: 'local-ml',
    number: 9,
    kicker: 'Local AI & ML Lab',
    title: 'Four explainable Python models with zero external APIs',
    duration: '1:30',
    speaker: 'Sudarshan',
    notes: [
      'Every model in the Advisors lab runs in pure Python using SQLite daily aggregates and caches results per database modification timestamp.',
      'First, a damped Multiplicative Weekday-Seasonal Holt forecaster projects 14 days ahead with 80% and 95% empirical error bands. Its 28-day walk-forward MAE is R$11,021.94, beating the 7-day naive baseline by 9.8%.',
      'Second, K-Means (k=4) with 2D PCA groups all 365 days into four operational regimes with Silhouette 0.486 and 86.3% explained variance. Third, 3-fold walk-forward Adstock Ridge checks diminishing returns and honestly reports R squared 0.187. Fourth, MAD anomaly detection flags 10 outlier days, and Empirical Bayes estimates R$16,709.55 expected recovery from the overdue pool.',
    ],
    vivaTip: 'Explain why MAD (Median Absolute Deviation) beats mean/std Z-scores here: June 9 is so huge it distorts standard deviation.',
  },
  {
    id: 'ux-security',
    number: 10,
    kicker: 'Security & Viva Features',
    title: 'Team auth, SQL provenance, and keyboard-first navigation',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'Clicking the top-right avatar opens a real session menu where teammates can switch identity, rotate the shared passphrase, or revoke their session cookie.',
      'Examiners enter read-only mode, which disables uploads and returns HTTP 403 on write endpoints so demo reviewers cannot accidentally change imported data.',
      'Data Lineage X-Ray lets anyone verify a KPI down to raw CSV columns and SQL, while Ctrl+K opens the Command Palette and our 4-step Viva Tour.',
    ],
    vivaTip: 'Press Ctrl+K during the live demo to jump directly between the four key screens smoothly.',
  },
  {
    id: 'verification',
    number: 11,
    kicker: 'Quality & Honesty',
    title: 'What we tested, what this data cannot prove, and next steps',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'All 14 Python unit tests pass in under 5 seconds. TypeScript strict checking and the Next.js 16 production build pass with zero errors. Headless Chrome verified all routes at desktop (1440x900) and mobile (390x844) sizes with zero console errors, zero HTTP errors, and zero horizontal overflow.',
      'Just as important are our clear limits: these exports have no cross-platform customer IDs, so we do not claim 1:1 attribution. We do not have ActiveCampaign email exports yet, which is why daily spend alone only explains part of launch spikes. And for multi-team cloud use, local SQLite would move to Postgres with proper SSO.',
    ],
    vivaTip: 'Naming real limitations before the professor asks usually prevents tough follow-up traps.',
  },
  {
    id: 'demo-qa',
    number: 12,
    kicker: 'Live Walkthrough & Q&A',
    title: 'Three-minute live demo route and expected viva questions',
    duration: '3:00',
    speaker: 'Full Team',
    notes: [
      'Use the jump buttons on the left to walk the live app in under three minutes, starting from Overview and finishing with the Grounded Analyst May prompt.',
      'The cards on the right hold short plain-English answers to the four hardest questions a reviewer is likely to ask.',
      'Thank you Prof. Vamsi Bandi for guiding this capstone. We are ready for questions.',
    ],
    vivaTip: 'Click any jump button to open the live app page in the same browser session.',
  },
];
