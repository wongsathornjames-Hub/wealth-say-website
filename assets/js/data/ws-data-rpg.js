/**
 * Wealth Say — Salary-to-Freedom RPG Data
 * 3 Archetypes, 3 Horizons, 4 Quarterly Actions & 16 Realistic Events (สถานการณ์สมมติ)
 */

export const RPG_ARCHETYPES = [
  {
    id: 'arch-18k-debt',
    title: 'มนุษย์เงินเดือน 18,000 บาท · ปลดหนี้ตั้งตัว',
    shortLabel: 'เงินเดือน 18,000 · มีหนี้',
    summary:
      'ตั้งต้นด้วยเงินเดือนประจำ 18,000 บาท มีหนี้บัตรและภาระรายเดือน ต้องบาลานซ์การปลดหนี้ เงินสำรองฉุกเฉิน และการสร้างทักษะเพิ่มรายได้',
    initial: {
      income: 18000,
      expenses: 13200,
      cash: 12000,
      debt: 65000,
      portfolio: 5000,
      stress: 38,
    },
    defaultSku: 'pb-cashflow-os',
  },
  {
    id: 'arch-0-restart',
    title: 'นับหนึ่งใหม่จาก 0 บาท · สร้างระบบชีวิต',
    shortLabel: 'นับหนึ่งใหม่จาก 0 บาท',
    summary:
      'ผ่านช่วงสะดุดทางการเงินมาและนับหนึ่งใหม่จากเงินสำรองศูนย์บาท ภารกิจคือฟื้นกระแสเงินสด ความเชื่อมั่น และวินัยระยะยาว',
    initial: {
      income: 20000,
      expenses: 14000,
      cash: 0,
      debt: 30000,
      portfolio: 0,
      stress: 52,
    },
    defaultSku: 'pb-crisis-journal',
  },
  {
    id: 'arch-25k-freelance',
    title: 'ฟรีแลนซ์ 25,000 บาท · รายได้ผันผวน',
    shortLabel: 'ฟรีแลนซ์ 25,000 บาท',
    summary:
      'มีรายได้เฉลี่ย 25,000 บาทต่อเดือนแต่แกว่งตามโปรเจกต์ ต้องกันเงินสำรองสูงกว่าพนักงานประจำและจัดสัดส่วน Global-6 อย่างมีวินัย',
    initial: {
      income: 25000,
      expenses: 16500,
      cash: 25000,
      debt: 15000,
      portfolio: 20000,
      stress: 34,
    },
    defaultSku: 'pb-global-risk',
  },
];

export const RPG_HORIZONS = [
  { years: 3, quarters: 12, label: '3 ปี' },
  { years: 5, quarters: 20, label: '5 ปี' },
  { years: 10, quarters: 40, label: '10 ปี' },
];

export const RPG_ACTIONS = [
  {
    id: 'build-reserve',
    title: 'กันเงินสำรอง & คุมรายจ่าย',
    desc: 'เพิ่มเงินสดสำรองฉุกเฉินและลดภาระความตึงมือในบ้าน (ลดความเครียด)',
  },
  {
    id: 'pay-debt',
    title: 'เร่งปิดหนี้ดอกเบี้ยสูง',
    desc: 'นำกระแสเงินสดส่วนเกินไปลดหนี้ต้นทุนสูง ช่วยลดดอกเบี้ยจ่ายระยะยาว',
  },
  {
    id: 'upskill-income',
    title: 'อัปสกิล & สร้างรายได้เสริม',
    desc: 'ลงทุนพัฒนาทักษะยุค AI เพื่อขยับฐานรายได้ต่อเดือน (เพิ่มความเครียดเล็กน้อย)',
  },
  {
    id: 'invest-global6',
    title: 'สะสมพอร์ตกระจาย Global-6',
    desc: 'ทยอยลงทุนระยะยาวในดัชนีสหรัฐฯ จีน ทองคำ และสินทรัพย์โลกอย่างมีวินัย',
  },
];

export const RPG_EVENTS = [
  { id: 'ev1', title: 'ค่าครองชีพและค่าเดินทางขยับขึ้น', detail: 'ค่าใช้จ่ายจำเป็นเพิ่มชั่วคราว ฿2,400 ในไตรมาสนี้', cashDelta: -2400, incomeDelta: 0, portFactor: 1.015, stressDelta: 6 },
  { id: 'ev2', title: 'กระแส AI ช่วยลดเวลางานประจำ', detail: 'มีเวลารับงานเสริมเล็กๆ เพิ่มเงินสด +฿4,500', cashDelta: 4500, incomeDelta: 800, portFactor: 1.02, stressDelta: -4 },
  { id: 'ev3', title: 'ตลาดหุ้นสหรัฐฯ ปรับฐานแรงชั่วคราว', detail: 'ข่าวเศรษฐกิจโลกกดดันพอร์ตสะสม -9% ในไตรมาสนี้', cashDelta: 0, incomeDelta: 0, portFactor: 0.91, stressDelta: 10 },
  { id: 'ev4', title: 'ค่ารักษาพยาบาลฉุกเฉินในครอบครัว', detail: 'ต้องใช้เงินสดสำรองจ่ายด่วน ฿7,500', cashDelta: -7500, incomeDelta: 0, portFactor: 1.01, stressDelta: 12 },
  { id: 'ev5', title: 'ได้รับโปรเจกต์เสริมช่วงปลายไตรมาส', detail: 'สร้างกระแสเงินสดพิเศษเข้ามา +฿8,000', cashDelta: 8000, incomeDelta: 600, portFactor: 1.025, stressDelta: 4 },
  { id: 'ev6', title: 'ราคาทองคำโลกและทองแท่งไทยช่วยพยุงพอร์ต', detail: 'สินทรัพย์ปลอดภัยช่วยลดแรงกระแทก พอร์ตขยับ +5%', cashDelta: 0, incomeDelta: 0, portFactor: 1.05, stressDelta: -5 },
  { id: 'ev7', title: 'เครื่องใช้ทำงานสำคัญชำรุดต้องซ่อม', detail: 'จ่ายค่าซ่อมอุปกรณ์ ฿4,200 เพื่อทำงานต่อได้', cashDelta: -4200, incomeDelta: 0, portFactor: 1.01, stressDelta: 6 },
  { id: 'ev8', title: 'ได้ปรับฐานรายได้ประจำจากการประเมินผลงาน', detail: 'รายได้ประจำต่อเดือนเพิ่มขึ้น +฿1,500', cashDelta: 3000, incomeDelta: 1500, portFactor: 1.02, stressDelta: -6 },
  { id: 'ev9', title: 'ความผันผวนพลังงานโลกดันเงินเฟ้อขึ้น', detail: 'ราคาน้ำมันโลกพุ่ง ค่าใช้จ่ายเพิ่ม ฿2,000 พอร์ตแกว่ง -4%', cashDelta: -2000, incomeDelta: 0, portFactor: 0.96, stressDelta: 7 },
  { id: 'ev10', title: 'ลูกค้าชะลอการจ่ายงานช่วงเทศกาล', detail: 'กระแสเงินสดรับช้าลง ฿3,500 ในไตรมาสนี้', cashDelta: -3500, incomeDelta: 0, portFactor: 1.015, stressDelta: 8 },
  { id: 'ev11', title: 'คืนเงินภาษีและเงินโบนัสก้อนเล็ก', detail: 'ได้เงินก้อนเสริมสภาพคล่อง +฿6,500', cashDelta: 6500, incomeDelta: 0, portFactor: 1.03, stressDelta: -7 },
  { id: 'ev12', title: 'ตลาดโลกฟื้นตัวรอบใหม่จากกลุ่มเทคโนโลยี AI', detail: 'พอร์ตกระจาย Global-6 ฟื้นตัว +7% ในไตรมาสนี้', cashDelta: 0, incomeDelta: 0, portFactor: 1.07, stressDelta: -6 },
  { id: 'ev13', title: 'ภาระดอกเบี้ยบัตรเครดิตสะสมสูงขึ้น', detail: 'ต้องบริหารเงินสดรอบคอบขึ้นหากยังมีหนี้คงค้าง', cashDelta: -1800, incomeDelta: 0, portFactor: 1.01, stressDelta: 5 },
  { id: 'ev14', title: 'ได้เครือข่ายรุ่นพี่แนะนำคอร์สและงานใหม่', detail: 'เพิ่มรายได้ต่อเดือน +฿1,200 และลดความเครียด', cashDelta: 2500, incomeDelta: 1200, portFactor: 1.025, stressDelta: -5 },
  { id: 'ev15', title: 'ตลาดคริปโตและหุ้นเติบโตเหวี่ยงตัวหนัก', detail: 'พอร์ตรวมย่อตัวชั่วคราว -7% ทดสอบวินัยไม่ตื่นตระหนก', cashDelta: 0, incomeDelta: 0, portFactor: 0.93, stressDelta: 9 },
  { id: 'ev16', title: 'จัดระเบียบค่าสมัครบริการที่ไม่จำเป็นได้สำเร็จ', detail: 'ประหยัดเงินสดรายไตรมาสได้ +฿3,000', cashDelta: 3000, incomeDelta: 0, portFactor: 1.02, stressDelta: -4 },
];
