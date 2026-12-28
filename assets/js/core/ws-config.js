/**
 * Wealth Say — Canonical Brand, Routes, Global-6 Fact Pack D & Formatting Registry
 */

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val && typeof val === 'object' && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

export const WS_CONFIG = deepFreeze({
  brand: {
    name: 'Wealth Say',
    lockup: 'WEALTH SAY · Investment & Insights',
    disclaimer: 'ไม่ใช่คำแนะนำการลงทุน',
    hypotheticalTag: 'สถานการณ์สมมติ',
    illustrationTag: 'ภาพการ์ตูนประกอบ',
    sponsoredTag: 'Sponsored Insight',
    dataDateLabel: 'ข้อมูล ณ 28 ธ.ค. 2026 · 16:45 น.',
    dataDateIso: '2026-12-28',
    scopeNote:
      'ครอบคลุมสินทรัพย์ Global-6: หุ้นสหรัฐฯ · หุ้นจีน/ฮ่องกง · ทองคำโลกและทองแท่งไทย 96.5% · AI & Tech · น้ำมันโลก · คริปโต',
  },

  contact: {
    lineOaHandle: '@wealthsay',
    email: 'partner@wealthsay.example',
    channelLabel: 'Wealth Say Official',
  },

  routes: {
    home: './index.html',
    newsroom: './newsroom.html',
    rpg: './rpg.html',
    crisis: './crisis.html',
    store: './store.html',
    partner: './partner.html',
  },

  nav: [
    { id: 'home', label: 'หน้าหลัก', href: './index.html' },
    { id: 'newsroom', label: 'A1 Newsroom', href: './newsroom.html' },
    { id: 'rpg', label: 'Salary RPG', href: './rpg.html' },
    { id: 'crisis', label: 'Crisis Arena', href: './crisis.html' },
    { id: 'store', label: 'Playbook Store', href: './store.html' },
    { id: 'partner', label: 'Sponsor & Partner', href: './partner.html' },
  ],

  global6Categories: ['us', 'china', 'gold', 'ai', 'oil', 'crypto'],

  global6Meta: {
    us: { id: 'us', labelTh: 'หุ้นสหรัฐฯ', labelEn: 'US Equities', shortEn: 'US' },
    china: { id: 'china', labelTh: 'หุ้นจีน/ฮ่องกง', labelEn: 'China & HK', shortEn: 'CN/HK' },
    gold: { id: 'gold', labelTh: 'ทองคำโลก & ทองแท่งไทย', labelEn: 'Gold', shortEn: 'GOLD' },
    ai: { id: 'ai', labelTh: 'AI & Tech', labelEn: 'AI & Tech', shortEn: 'AI' },
    oil: { id: 'oil', labelTh: 'น้ำมันโลก', labelEn: 'World Oil', shortEn: 'OIL' },
    crypto: { id: 'crypto', labelTh: 'คริปโตเคอร์เรนซี', labelEn: 'Crypto', shortEn: 'CRYPTO' },
  },

  tickers: [
    {
      id: 'sp500',
      cat: 'us',
      symbol: 'S&P 500',
      valueText: '7,430.93',
      changePct: 0.71,
      changeText: '+0.71%',
      tone: 'up',
      note: 'ปิด 24 ธ.ค. 2026 (เปิดคืนนี้ 28 ธ.ค.)',
    },
    {
      id: 'ndx',
      cat: 'us',
      symbol: 'Nasdaq-100',
      valueText: '28,003.51',
      changePct: 0.5,
      changeText: '+0.50%',
      tone: 'up',
      note: 'ปิด 24 ธ.ค. 2026 (เปิดคืนนี้ 28 ธ.ค.)',
    },
    {
      id: 'dow',
      cat: 'us',
      symbol: 'Dow Jones',
      valueText: '50,539.15',
      changePct: 0.86,
      changeText: '+0.86%',
      tone: 'up',
      note: 'ปิด 24 ธ.ค. 2026 (เปิดคืนนี้ 28 ธ.ค.)',
    },
    {
      id: 'nvda',
      cat: 'ai',
      symbol: 'NVDA',
      valueText: '$141.83',
      changePct: 0.72,
      changeText: '+0.72%',
      tone: 'up',
      note: 'ปิด 24 ธ.ค. 2026 · จับตากฎคุมชิป AI จีน',
    },
    {
      id: 'hsi',
      cat: 'china',
      symbol: 'Hang Seng',
      valueText: '22,383.55',
      changePct: -1.38,
      changeText: '-1.38%',
      tone: 'down',
      note: 'ปิด 28 ธ.ค. 2026 · กังวลคุมชิป AI',
    },
    {
      id: 'ssec',
      cat: 'china',
      symbol: 'Shanghai',
      valueText: '3,553.67',
      changePct: -0.11,
      changeText: '-0.11%',
      tone: 'down',
      note: 'ปิด 28 ธ.ค. 2026',
    },
    {
      id: 'xauusd',
      cat: 'gold',
      symbol: 'XAUUSD',
      valueText: '$3,601.00/oz',
      changePct: -0.5,
      changeText: '-0.50%',
      thGoldBar: 'ทองแท่ง 96.5% 58,000 / 58,200 บาท (-300 บาท)',
      tone: 'down',
      note: '28 ธ.ค. 2026 · US10Y 5.02% กดดัน',
    },
    {
      id: 'thgold',
      cat: 'gold',
      symbol: 'ทองแท่ง 96.5%',
      valueText: '58,000 / 58,200 บาท',
      changePct: null,
      changeText: '(-300 บาท)',
      tone: 'down',
      note: '28 ธ.ค. 2026 · สมาคมค้าทองคำ',
    },
    {
      id: 'brent',
      cat: 'oil',
      symbol: 'Brent',
      valueText: '$90.77/bbl',
      changePct: 0.3,
      changeText: '+0.30%',
      tone: 'up',
      note: '28 ธ.ค. 2026 · เสี่ยงอุปทานตะวันออกกลาง',
    },
    {
      id: 'wti',
      cat: 'oil',
      symbol: 'WTI',
      valueText: '$81.14/bbl',
      changePct: 0.3,
      changeText: '+0.30%',
      tone: 'up',
      note: '28 ธ.ค. 2026',
    },
    {
      id: 'btc',
      cat: 'crypto',
      symbol: 'BTC',
      valueText: '$48,579',
      changePct: -2.31,
      changeText: '-2.31%',
      tone: 'down',
      note: '28 ธ.ค. 2026 · หลุดแนว $50,000',
    },
    {
      id: 'eth',
      cat: 'crypto',
      symbol: 'ETH',
      valueText: '$1,536.86',
      changePct: -3.8,
      changeText: '-3.80%',
      tone: 'down',
      note: '28 ธ.ค. 2026',
    },
  ],

  macroSnapshot: {
    asOf: '28 ธ.ค. 2026 · 16:45 น.',
    fedRate: 'จับตา FOMC Minutes 30 ธ.ค.',
    bojRate: '1.50%',
    ecbRate: '2.75%',
    us10y: '5.02%',
    dxy: '106.11',
    vix: '14.82',
    derivativesPendingLabel: 'รออัปเดตข้อมูลอนุพันธ์',
  },

  ranks: [
    { id: 'r1', minIq: 0, title: 'มือใหม่ตั้งไข่', badge: 'Seedling' },
    { id: 'r2', minIq: 100, title: 'นักวางแผนเงินเดือน', badge: 'Builder' },
    { id: 'r3', minIq: 250, title: 'ผู้คุมวินัยความเสี่ยง', badge: 'Risk Guardian' },
    { id: 'r4', minIq: 500, title: 'นักคิดเชิงระบบ', badge: 'Systematic' },
    { id: 'r5', minIq: 850, title: 'Quant Strategist', badge: 'Grandmaster' },
  ],

  playbookSkus: [
    {
      id: 'pb-cashflow-os',
      title: 'Cashflow & Debt Exit OS',
      tag: 'Cashflow & Restart',
      priceThb: 299,
      originalThb: 490,
      summary:
        'ระบบจัดการกระแสเงินสดรายเดือน สูตรแบ่งเงินสำรองฉุกเฉิน 6 เดือน และแผนปลดหนี้ดอกเบี้ยสูงแบบเห็นภาพชัดเจน',
      targetAudience: 'มนุษย์เงินเดือน 15,000–35,000 บาท และผู้เริ่มต้นวางระบบการเงินใหม่',
      format: 'Notion + Google Sheets + PDF Guide (42 หน้า)',
    },
    {
      id: 'pb-global-risk',
      title: 'Global-6 Risk & Position Sizing Playbook',
      tag: 'Risk Discipline',
      priceThb: 490,
      originalThb: 790,
      summary:
        'คู่มือคำนวณขนาดสถานะด้วยความผันผวน (ATR/N) การคุม Drawdown และการจัดสัดส่วนสินทรัพย์ Global-6 อย่างเป็นระบบ',
      targetAudience: 'นักลงทุนและผู้ศึกษาการเทรดเชิงระบบที่ต้องการกรอบคุมความเสี่ยง',
      format: 'Playbook PDF (68 หน้า) + Position Sizing Calculator Sheet',
    },
    {
      id: 'pb-crisis-journal',
      title: 'Crisis Survival & Decision Journal',
      tag: 'Behavioral Quant',
      priceThb: 390,
      originalThb: 590,
      summary:
        'สมุดบันทึกการตัดสินใจยามตลาดผันผวน ถอดบทเรียนวิกฤตปี 2000–2022 พร้อมเช็กลิสต์กันอารมณ์ FOMO และ Panic',
      targetAudience: 'ผู้ที่ต้องการลดความผิดพลาดจากอารมณ์ในช่วงตลาดผันผวนแรง',
      format: 'Interactive Notion Journal + Printable Crisis Checklist PDF',
    },
    {
      id: 'pb-a1-macro',
      title: 'A1 Macro Brief Reading Framework',
      tag: 'Macro Radar',
      priceThb: 199,
      originalThb: 350,
      summary:
        'คู่มืออ่านสัญญาณเศรษฐกิจโลก 3 รอบตลาด (US10Y, DXY, VIX, ทองคำโลก, น้ำมัน และ AI) ภายใน 5 นาทีต่อวัน',
      targetAudience: 'ผู้อ่านข่าวเศรษฐกิจที่อยากเชื่อมตัวเลขมหภาคให้เป็นภาพรวมเดียว',
      format: 'Visual Field Guide PDF (36 หน้า) + Daily Macro Checklist',
    },
    {
      id: 'pb-all-access',
      title: 'Wealth Say All-Access Toolkit Bundle',
      tag: 'Complete Bundle',
      priceThb: 990,
      originalThb: 1590,
      summary:
        'รวมครบทั้ง 4 Playbook & Template หลัก พร้อมอัปเดตเวอร์ชันใหม่และแบบฝึกหัดวางระบบการเงินระยะยาว',
      targetAudience: 'ผู้ที่ต้องการระบบครบชุดทั้ง Cashflow, Macro Radar และ Risk Discipline',
      format: 'Complete 4-Pack Digital Bundle (Notion + Sheets + PDF)',
    },
  ],
});

/**
 * Format a numeric value as Thai Baht (e.g. 18000 -> '฿18,000', -1500 -> '-฿1,500').
 * Guards NaN, null, undefined, Infinity, and tiny negative zero values.
 */
export function fmtTHB(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '฿0';
  const rounded = Math.round(num);
  if (rounded === 0) return '฿0';
  const absFormatted = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-฿${absFormatted}` : `฿${absFormatted}`;
}

/**
 * Format a percentage delta with explicit sign for positive values.
 */
export function fmtPct(n, decimals = 1) {
  const d = Number.isFinite(Number(decimals))
    ? Math.min(6, Math.max(0, Math.trunc(Number(decimals))))
    : 1;
  const num = Number(n);
  if (!Number.isFinite(num)) return `${(0).toFixed(d)}%`;
  const factor = 10 ** d;
  const rounded = Math.round(num * factor) / factor;
  if (rounded === 0) return `${(0).toFixed(d)}%`;
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${Math.abs(rounded).toFixed(d)}%`;
}

/**
 * Format a number with US grouping and clamped decimal places.
 */
export function fmtNum(n, decimals = 0) {
  const d = Number.isFinite(Number(decimals))
    ? Math.min(6, Math.max(0, Math.trunc(Number(decimals))))
    : 0;
  const num = Number(n);
  if (!Number.isFinite(num)) return (0).toFixed(d);
  const factor = 10 ** d;
  const rounded = Math.round(num * factor) / factor;
  const safeVal = rounded === 0 ? 0 : rounded;
  return safeVal.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

/**
 * Return YYYY-MM-DD calendar date strictly in Asia/Bangkok (UTC+7).
 */
export function getTodayBkk(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(validDate);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Fallback to explicit UTC+7 offset calculation
  }
  const shifted = new Date(validDate.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}
