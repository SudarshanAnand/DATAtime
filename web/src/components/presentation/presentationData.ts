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
    metric: 'Hotmart columns & privacy',
    before: '4 cols (no geo/product)',
    after: '19 zero-PII cols (k>=5 masks)',
    delta: 'Geo + Product + Pay',
  },
  {
    metric: 'API endpoints',
    before: '3 read-only endpoints',
    after: '31 typed FastAPI endpoints',
    delta: 'Auth, Geo, ML, MCP',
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
  { label: 'Python unit tests', result: '16 / 16 passed', detail: 'Auth, rate limit, quarantine, timestamps, geo/USD unit safety, ML suite, FastAPI' },
  { label: 'TypeScript check', result: '0 errors', detail: 'Strict tsc --noEmit across all pages and components' },
  { label: 'Production build', result: 'Next.js 16 OK', detail: 'All 10 static routes compiled cleanly with Turbopack' },
  { label: 'Browser E2E check', result: '0 errors', detail: '1440x900 and 390x844 headless Chrome, zero console or HTTP errors' },
  { label: 'Privacy & safety', result: 'Zero PII + k>=5', detail: '2,352 rare neighborhoods masked; CSV exports neutralize formulas' },
  { label: 'Dash & copy audit', result: 'Clean human copy', detail: 'Zero bigger dashes across UI code, Python outputs, and 13 slides' },
];

export const DEMO_SCRIPT = [
  { time: '0:00', route: '/', label: 'Overview Filters & SQL X-Ray', action: 'Show Hotmart Slice Filters (Producer vs Est. Coproducer, Product, Affiliate, Status) and click Inspect SQL lineage.' },
  { time: '0:40', route: '/geography', label: 'Brazil Map & Product Lift', action: 'Click SP or DF on the offline Brazil map, inspect k>=5 neighborhoods, chi-square affinity lift (80.4, p<0.001), and Installment friction.' },
  { time: '1:25', route: '/insights', label: 'Checkout Leakage & Heatmap', action: 'Walk through the R$608k non-completed pool, Core Offer 75% revenue share, and Monday 10:00 peak.' },
  { time: '2:00', route: '/activity', label: '365-Day EKG & Geo Cleaning', action: 'Toggle Raw vs Cleaned city normalization (931 to 888 variants) and show 190 quarantined Instagram rows.' },
  { time: '2:35', route: '/advisors', label: 'Local ML Lab & Grounded Chat', action: 'Show Holt 14-day forecast fan, K-Means PCA, and ask the analyst: Which product sells best in DF vs RJ?' },
];

export const VIVA_QA = [
  {
    q: 'Why label column L "Estimated Coproducer Residual" instead of audited payout?',
    a: 'We audited every formula in the 41-column workbook: BRL rows follow (H*0.918)-2-K exactly (yielding 20 negative values on R$1.00 bumps), and FX rows follow (R*0.918)-2-P which outputs BRL even when K is USD. We isolate USD K ($2,959.07) from BRL L (R$9,824.90) and flag the estimate clearly.',
  },
  {
    q: 'Does the Geography AI prove that Meta Ads perform better in RJ or DF?',
    a: 'No, because the Meta Ads CSV has no state, city, or product columns. Across the top 8 states and 4 products (n=4,346), Chi-square is 80.4 (df=21, p < 0.001), confirming real Hotmart demand differences (DF Course B 1.51x, RJ Upgrade 1.53x, BA Course B 1.75x). We frame those strictly as testable regional ad hypotheses.',
  },
  {
    q: 'Why mask 81.3% of neighborhoods with fewer than 5 orders?',
    a: '2,352 of 2,892 neighborhood buckets contain fewer than 5 transactions. Masking them into "Other (<5 orders)" enforces k-anonymity alongside stripping all names, emails, phones, documents, postal codes, and street addresses.',
  },
  {
    q: 'Why is the Adstock Ridge in-sample R squared only 0.187?',
    a: 'Because we only have daily aggregate ad spend and link clicks, with no email campaign calendar or launch-date markers. Planned launches like June 9 jump to R$107,450.48 in one day, so daily spend alone cannot explain them. We chose to show the real walk-forward score honestly rather than overfit a curve.',
  },
  {
    q: 'Why not merge Meta attributed revenue with Hotmart bank revenue?',
    a: 'There are no shared customer IDs between the two exports, and they measure different things. Meta reports pixel-attributed BRL order value (R$899,829.07), while Hotmart reports net settled producer receipts in BRL (R$1,479,525.56) and USD ($2,959.07). Adding them together would double-count sales and mix currencies.',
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
    kicker: 'Revenue, Payment & Timing',
    title: 'R$608k non-completed checkouts and 50.6% installment overdue rate',
    duration: '1:00',
    speaker: 'Victor',
    notes: [
      'Earlier, non-completed Hotmart rows were thrown out. Now we track all 9,815 BRL checkout attempts across statuses and payment types without mixing them into settled cash.',
      'Hotmart Installments carry 50.6% overdue (1,075 unpaid orders, R$36,142.86). Bank Slip takes 5,299 minutes (~3.7 days) median to confirm, while Credit Card confirms in 0.02 min and fails mainly via 867 cancellations.',
      'Core Offer (R$200 to R$399) drives 75.0% of BRL revenue, and top same-day co-purchase pair Course A + Reading Club 02 hit 591 buyer-days.',
    ],
    vivaTip: 'Remind the panel that overdue and canceled orders are excluded from settled totals and only surfaced for recovery planning.',
  },
  {
    id: 'geography-lift',
    number: 8,
    kicker: 'Geographic & Product Intelligence',
    title: 'MapLibre Positron map, IBGE per-capita index, and product lifts',
    duration: '1:15',
    speaker: 'Victor',
    notes: [
      'Our upgraded /geography view uses MapLibre GL JS with free OpenFreeMap Positron vector tiles (zero API key) plus an automatic offline IBGE + Natural Earth GeoJSON fallback if Wi-Fi drops in the exam room.',
      'We matched 9,511 of 9,815 Brazilian rows (96.9%) directly to 789 official IBGE municipalities from kelvins/municipios-brasileiros (MIT), plus 3 fuzzy typo recoveries like Caixas do Sul to Caxias do Sul.',
      'Normalizing by IBGE 2022 Census population reveals DF leads at 104.4 sales per 1M residents (3.33x Brazil average of 31.4), ahead of RS (50.1) and SP (44.2). Chi-square state x product lift is 80.4 (df=21, p < 0.001).',
    ],
    vivaTip: 'Click the Heatmap toggle on /geography, then fly to DF and SP to show per-capita penetration vs raw volume.',
  },
  {
    id: 'data-hygiene',
    number: 9,
    kicker: 'Audit & Observability',
    title: 'Field-level quarantine and raw-to-cleaned city normalization',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'Activity shows our 365-day completeness EKG, 190 field-quarantined Instagram rows, and the new Raw vs. Cleaned Geography Audit showcase.',
      'City normalization collapses 931 raw city variants down to 888 (205 case/whitespace fixes, 66 neighborhoods typed into City, 11 typos like Blumenaus, and 2 corrupt international rows like City=801 and Brussels/California).',
      'We also flag the 20 negative values produced by column L flat-fee formula on R$1.00 bumps.',
    ],
    vivaTip: 'Toggle Side-by-Side on /activity so the professor sees raw messy strings right next to normalized buckets.',
  },
  {
    id: 'local-ml',
    number: 10,
    kicker: 'Local AI & ML Lab',
    title: 'Explainable Python models and Chi-square regional affinity',
    duration: '1:15',
    speaker: 'Sudarshan',
    notes: [
      'Every model runs in pure Python with zero paid APIs: Multiplicative Weekday-Seasonal Holt forecast (MAE R$11,021.94, 9.8% better than naive), K-Means (k=4) + 2D PCA (Silhouette 0.486, 86.3% variance), 3-fold Adstock Ridge (R squared 0.187), and MAD anomaly detection plus Beta-Binomial recovery.',
      'On /geography, we pair Chi-square state x product lift (80.4, p < 0.001) with Empirical Bayes refund smoothing across cities and states.',
    ],
    vivaTip: 'Explain why MAD (Median Absolute Deviation) beats mean/std Z-scores here: June 9 is so huge it distorts standard deviation.',
  },
  {
    id: 'ux-security',
    number: 11,
    kicker: 'Security, Cloud & Viva Features',
    title: 'Team auth, SQL provenance, and live Cloudflare Workers + D1',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'Clicking the top-right avatar switches active teammates, rotates the shared passphrase, or signs out. Examiners enter read-only mode (HTTP 403 on mutations).',
      'Hosted live on Cloudflare Free Workers + D1 at https://app.datatime.workers.dev using WebCrypto PBKDF2-SHA256 (100k iterations) and chunked D1 caches.',
      'All CSV exports neutralize formula injection, and Ctrl+K opens the 5-stop Viva Tour.',
    ],
    vivaTip: 'Press Ctrl+K during the live demo to jump directly between Overview, Geography, Activity, and Advisors.',
  },
  {
    id: 'verification',
    number: 12,
    kicker: 'Quality & Honesty',
    title: 'What we tested, what this data cannot prove, and next steps',
    duration: '0:45',
    speaker: 'Sruti',
    notes: [
      'Python unit tests, strict TypeScript checking, Next.js 16 production build, and headless Chrome desktop (1440x900) and mobile (390x844) QA all pass with zero console or HTTP errors.',
      'Honest limits: no cross-platform buyer IDs, no regional/product columns in Meta Ads, column L is an estimated residual formula (not bank settlement), Affiliate_0001 accounts for 99.84% of orders, and 81.3% of rare neighborhoods are suppressed for privacy.',
    ],
    vivaTip: 'Naming real data limits up front shows research maturity and prevents tough follow-up traps.',
  },
  {
    id: 'demo-qa',
    number: 13,
    kicker: 'Live Walkthrough & Q&A',
    title: 'Three-minute live demo route and expected viva questions',
    duration: '3:00',
    speaker: 'Full Team',
    notes: [
      'Use the jump buttons on the left to walk the live app in three minutes, covering Overview filters, Geography map and lift, Insights, Activity cleaning showcase, and Advisors.',
      'The right-hand cards hold concise answers to the five most likely viva questions.',
      'Thank you Prof. Vamsi Bandi for guiding this capstone. We are ready for questions.',
    ],
    vivaTip: 'Click any jump button to open the live app page in the same browser session.',
  },
];
