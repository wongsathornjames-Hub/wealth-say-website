# WEALTH SAY · Investment & Insights

เว็บไซต์ Interactive Newsroom & Playable Wealth Lab สำหรับช่อง **WEALTH SAY** (`@wealthsay.th`) แบบ Static-First ไม่มี dependency ภายนอก (Zero CDN, ฟอนต์ `.woff2` และเอฟเฟกต์เสียง `.mp3` เก็บภายในโปรเจกต์ทั้งหมด)

## โครงสร้างหน้า (6 หน้าหลัก)

- `index.html` — หน้าแรก 50/50 (Interactive Newsroom + Playable Wealth Lab), Content Drop Showcase และแถบช่องทางสร้างรายได้
- `newsroom.html` — A1 Market Radar 3 รอบ (`08:00` / `16:00` / `20:00 TH`), Quant Strip 1-Click Glossary, Daily 3-Question Quiz, คลังเคสศึกษา 5 เรื่อง และ Inline Article Lab (`30s` / `Deep`)
- `rpg.html` — เกม **Salary-to-Freedom RPG** (จำลองการตัดสินใจรายไตรมาส 3/5/10 ปี พร้อม SVG Net Worth Curve, วิเคราะห์จุดอ่อน และการ์ดแชร์ `1080×1350`)
- `crisis.html` — เกม **Market Crisis & Quant Discipline Arena** (4 สถานการณ์ประวัติศาสตร์แบบ Blinded, ตัววัด Quant Discipline และเปรียบเทียบกับ Systemic Benchmarks)
- `store.html` — ร้าน **Playbook & Template Store** (5 SKUs พร้อมตะกร้าและรหัสคำสั่งซื้อ `WS-2026-XXXX`) และ `#affiliates` ศูนย์เปรียบเทียบแพลตฟอร์มที่มีใบอนุญาต
- `partner.html` — **Corporate Sponsor & Media Kit** (ตัวคำนวณงบประมาณ, ตัวอย่าง Sponsored Insight / Branded Game Challenge, ฟอร์มติดต่อ) และ `#lead` สำหรับรับ A1 Daily Brief

## ขอบเขตเนื้อหาและข้อกำหนด

- โฟกัส 6 ตลาดโลกเท่านั้น: หุ้นสหรัฐฯ, หุ้นจีน/ฮ่องกง, ทองคำโลก (`XAUUSD` แนบราคาทองแท่งไทย 96.5% สั้น ๆ), AI & Tech, น้ำมันโลก และคริปโตเคอร์เรนซี
- จัดทำเพื่อการศึกษาและการวิเคราะห์เชิงระบบเท่านั้น ไม่ใช่คำแนะนำการลงทุน
- ทุกเส้นทางไฟล์ใช้ Relative Path (`./...`) เพื่อให้รันได้ทั้งที่ Root และใต้ Subpath บน **GitHub Pages**

## วิธีเปิดทดสอบบนเครื่อง (Local Preview)

รัน HTTP Server ที่พอร์ต `8090` จากภายในโฟลเดอร์ `wealth-say-website`:

```bash
python3 -m http.server 8090 --directory .
```

จากนั้นเปิด `http://localhost:8090/index.html` ในเบราว์เซอร์

## วิธี Deploy ขึ้น GitHub Pages

1. สร้าง Repository บน GitHub ชื่อ `wealth-say-website` (หรือใช้ชื่ออื่นได้ทันทีเพราะทุก path เป็น Relative `./...`)
2. Push ไฟล์ทั้งหมดในโฟลเดอร์นี้ (รวม `.nojekyll` เพื่อปิดการประมวลผล Jekyll) ขึ้น branch `main`
3. ไปที่ **Settings → Pages → Build and deployment**
   - เลือก **Source:** `Deploy from a branch`
   - เลือก **Branch:** `main` และโฟลเดอร์ `/ (root)`
4. เมื่อ Build เสร็จ เว็บไซต์จะออนไลน์ที่ URL รูปแบบ `https://<username>.github.io/wealth-say-website/`
   (รองรับการโฮสต์ใต้ subpath `/wealth-say-website/` โดยไม่ต้องแก้ไขลิงก์หรือ asset path ใด ๆ)
