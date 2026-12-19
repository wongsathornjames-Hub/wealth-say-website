/**
 * Wealth Say — Monetization Data (Playbook Curriculum, Regulated Global-6 Affiliates,
 * Corporate Sponsor Packages & Branded Content Previews)
 */

export const PLAYBOOK_CURRICULUM = {
  'pb-cashflow-os': [
    'บทที่ 1: ผ่าตัดกระแสเงินสดมนุษย์เงินเดือน 15,000–35,000 บาท',
    'บทที่ 2: สร้างเงินสำรองฉุกเฉิน (Runway) 3–6 เดือนแบบอัตโนมัติ',
    'บทที่ 3: กลยุทธ์ปิดหนี้ดอกเบี้ยสูงโดยไม่ลดคุณภาพชีวิตจนพัง',
    'เทมเพลตพร้อมใช้: Notion Cashflow Dashboard + Google Sheets Tracker',
  ],
  'pb-global-risk': [
    'บทที่ 1: โครงสร้างสินทรัพย์ Global-6 (สหรัฐฯ · จีน · ทองคำ · AI · น้ำมัน · คริปโต)',
    'บทที่ 2: คำนวณขนาดความเสี่ยงตามความผันผวน ATR (N) และจุดหยุด 2N',
    'บทที่ 3: ออกแบบเพดาน Drawdown สูงสุดที่ใจและกระเป๋าเงินรับไหว',
    'เทมเพลตพร้อมใช้: Position Sizing Sheet + Portfolio Cap Matrix',
  ],
  'pb-crisis-journal': [
    'บทที่ 1: ถอดบทเรียนวิกฤตปี 2000–2002, 2007–2009, 2020 และ 2022',
    'บทที่ 2: เช็กลิสต์รับมืออารมณ์ FOMO และ Panic ก่อนกดคำสั่ง',
    'บทที่ 3: วิธีบันทึก Decision Journal เพื่อทบทวนเหตุผลย้อนหลัง',
    'เทมเพลตพร้อมใช้: Printable Crisis Checklist PDF + Notion Journal',
  ],
  'pb-a1-macro': [
    'บทที่ 1: อ่านสัญญาณ DXY, US10Y, VIX ภายใน 3 นาทีต่อวัน',
    'บทที่ 2: เชื่อมราคาทองคำโลก XAUUSD กับราคาทองคำแท่งไทย 96.5%',
    'บทที่ 3: จังหวะเวลา 3 รอบตลาด (08:00 / 16:00 / 20:00 น.) อย่างไม่เครียด',
    'เทมเพลตพร้อมใช้: Daily Macro Checklist & Reading Card',
  ],
  'pb-all-access': [
    'รวมครบทั้ง 4 Playbook: Cashflow OS + Global-6 Risk + Crisis Journal + A1 Macro',
    'ประหยัดกว่าซื้อแยก พร้อมสิทธิ์รับเทมเพลตอัปเดตรอบใหม่',
    'เหมาะสำหรับผู้เริ่มต้นสร้างระบบการเงินครบวงจรจากศูนย์สู่ความสม่ำเสมอ',
  ],
};

// STRICT GLOBAL-6 ONLY — Zero SET / Zero Forex references anywhere inside affiliate data
export const AFFILIATE_PLATFORMS = [
  {
    id: 'aff-global-etf',
    category: 'หุ้นสหรัฐฯ & จีน/ฮ่องกง',
    name: 'แพลตฟอร์มลงทุนหุ้นต่างประเทศ & ETF ที่อยู่ภายใต้การกำกับดูแล',
    summary: 'ใช้ศึกษาการเข้าถึงดัชนี S&P 500, Nasdaq-100 และกองทุนดัชนีเทคโนโลยีจีนอย่างโปร่งใสพร้อมค่าธรรมเนียมชัดเจน',
    regulation: 'ตรวจสอบใบอนุญาตผู้ประกอบธุรกิจหลักทรัพย์ก่อนใช้งานเสมอ',
    ctaLabel: 'ศึกษารายละเอียดพาร์ทเนอร์',
    href: './partner.html#ws-lead-section',
  },
  {
    id: 'aff-gold-965',
    category: 'ทองคำแท่งไทย 96.5% & ทองคำโลก',
    name: 'แอปออมทองคำแท่ง 96.5% มาตรฐานสมาคมค้าทองคำ',
    summary: 'เปรียบเทียบส่วนต่างราคาซื้อขาย (Spread) และระบบออมสะสมทองคำรายเดือนอ้างอิงราคาตลาดจริง',
    regulation: 'ผู้ให้บริการจดทะเบียนในประเทศไทยตามกฎหมายที่เกี่ยวข้อง',
    ctaLabel: 'ดูแนวทางการเปรียบเทียบ',
    href: './newsroom.html?slug=gold-regime-real-yields#ws-article-reader',
  },
  {
    id: 'aff-quant-chart',
    category: 'AI & เครื่องมืออ่านกราฟเชิงระบบ',
    name: 'ซอฟต์แวร์วิเคราะห์กราฟและสถิติตลาดโลก (Global Charting Tool)',
    summary: 'เครื่องมือดูกราฟ S&P 500, XAUUSD, Brent, WTI และดัชนีความผันผวน VIX พร้อมตัวชี้วัด ATR',
    regulation: 'ซอฟต์แวร์การศึกษาและวิเคราะห์ข้อมูล (ไม่มีบริการรับฝากเงิน)',
    ctaLabel: 'เรียนรู้วิธีใช้งานร่วมกับ A1',
    href: './newsroom.html',
  },
  {
    id: 'aff-crypto-sec',
    category: 'คริปโตเคอร์เรนซี (BTC / ETH)',
    name: 'ศูนย์ซื้อขายสินทรัพย์ดิจิทัลที่ได้รับใบอนุญาตในประเทศ',
    summary: 'เน้นการคัดเลือกกระดานที่อยู่ภายใต้การกำกับดูแล ระบบยืนยันตัวตนชัดเจน และการแยกเก็บเงินสำรองอย่างโปร่งใส',
    regulation: 'ควรตรวจสอบรายชื่อผู้ได้รับใบอนุญาตจากหน่วยงานกำกับก่อนเปิดบัญชี',
    ctaLabel: 'ทบทวนความเสี่ยงใน Arena',
    href: './crisis.html',
  },
];

export const SPONSOR_TIERS = [
  { id: 'tier-insight', label: 'Sponsored Insight (บทความ + อินโฟกราฟิก)', basePrice: 45000, baseReach: 85000 },
  { id: 'tier-drop', label: 'Full Content Drop (Short Video 9:16 + Carousel + บทความ)', basePrice: 95000, baseReach: 240000 },
  { id: 'tier-game', label: 'Branded Game Challenge (Salary RPG / Crisis Arena)', basePrice: 140000, baseReach: 380000 },
];

export const SPONSORED_INSIGHT_PREVIEW = {
  badge: 'Sponsored Insight',
  clientLabel: 'ตัวอย่างรูปแบบความร่วมมือองค์กร (Corporate Partner Preview)',
  title: 'กรณีศึกษา: สร้างวินัยออมทองและดัชนีโลกสำหรับมนุษย์เงินเดือนอย่างไรให้อยู่ได้นาน 10 ปี',
  summary:
    'เนื้อหาให้ความรู้เชิงลึกที่เขียนด้วยมาตรฐานข้อเท็จจริงและภาษาเรียบง่ายสไตล์ Wealth Say ติดป้าย “Sponsored Insight” ชัดเจน แยกขาดจากบทวิเคราะห์อิสระของกองบรรณาธิการ',
  metrics: 'เวลาอ่านเฉลี่ย 4.2 นาที · คลิกเข้าทดลอง Simulator 38%',
};

export const BRANDED_CHALLENGE_PREVIEW = {
  kicker: 'BRANDED GAME CHALLENGE · WEALTH LAB',
  title: 'ภารกิจประจำสัปดาห์: รอดพ้นวิกฤตดอกเบี้ยสูงโดยคุม Max Drawdown ไม่เกิน 15%',
  summary:
    'ให้แบรนด์ของคุณเป็นผู้สนับสนุนรอบการแข่งขันจำลองใน Market Crisis Arena หรือ Salary-to-Freedom RPG พร้อมโลโก้อย่างสุภาพบนการ์ดสรุปผลแชร์ 1080×1350 PNG',
  metrics: 'เวลาอยู่บนหน้าเฉลี่ย 11–16 นาที · อัตรากดแชร์การ์ด 18%',
};
