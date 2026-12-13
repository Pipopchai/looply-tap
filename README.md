# Looply Tap

เว็บแอป (PWA) ของ Looply Tap แยกจากเว็บไซต์หลัก (Hub) ใช้ deploy บนโดเมนย่อย เช่น `tap.<โดเมน>`

## เริ่มใช้งาน

```bash
npm install
npm run dev        # พัฒนาในเครื่อง
npm run build      # build สำหรับ deploy (ผลลัพธ์อยู่ใน dist/)
npm run preview    # เปิด build ที่ http://localhost:4173
npm run test:flow  # ทดสอบ flow หลัก (ต้องเปิด preview ไว้ก่อน)
```

## โครงสร้าง

| ที่อยู่ | หน้าที่ |
| --- | --- |
| `index.html` | โครงหน้าจอทั้งหมด และค่า Supabase จาก env |
| `src/main.ts` | จุดเริ่มต้น โหลด CSS และลงทะเบียน service worker (PWA) |
| `src/styles.css` | สไตล์ทั้งหมด |
| `public/legacy/app.js` | โค้ดหน้าจอจากต้นแบบเดิม (กำลังย้ายเป็นโมดูล TypeScript ใน `src/` ทีละส่วน) |
| `public/img`, `public/fonts` | รูปน้องลูป สิ่งของ และฟอนต์ |
| `public/icons` | ไอคอนแอปสำหรับติดตั้งบนหน้าจอโฮม |
| `admin.html`, `src/admin/` | หน้าเขียนแท็กสำหรับทีมงาน (`/admin`) |
| `src/lib/` | Supabase client และตัวช่วยรหัสแท็ก |
| `supabase/migrations/` | SQL ที่ใช้กับฐานข้อมูล |
| `tests/` | Supabase mock และ Playwright tests |
| `netlify.toml` | ตั้งค่า deploy และให้ลิงก์ `/t/<รหัส>` เปิดแอปได้ |

## Environment

ค่า `VITE_SUPABASE_URL` และ `VITE_SUPABASE_KEY` (publishable key เท่านั้น) อยู่ใน `.env.development` และ `.env.production`
ตอนนี้ทั้งคู่ชี้ไปที่โปรเจกต์ `looply-dev` ต้องเปลี่ยน `.env.production` เป็นโปรเจกต์ production ก่อนเปิดขาย

## แท็กและลิงก์ /t/

แท็กทุกชิ้นเก็บ URL `https://<โดเมน>/t/<รหัสแท็ก 8 ตัว>` ส่วนรหัสเปิดใช้งาน (XXXX-XXXX) อยู่บนการ์ดในแพ็กเท่านั้น
เมื่อแตะแท็ก แอปจะเช็กสถานะผ่าน `resolve_tag`: แท็กใหม่ → เปิดใช้งาน, ของเรา → ยืนยันหยิบของ, ของคนอื่น → หน้าผู้พบเห็น

### เขียนแท็ก (ทีมงาน)
1. บัญชีต้องมี `user_profiles.role = 'admin'`
2. เปิด `/admin` ด้วย Chrome บน Android ตั้งชื่อล็อต แล้วแตะแท็กเปล่าทีละชิ้น
3. ระบบสร้างรหัสแท็ก + รหัสเปิดใช้งาน เขียน URL ลงชิป (และล็อกถ้าเลือก) แล้วบันทึกลงฐานข้อมูล
4. ดาวน์โหลด CSV ของล็อตเพื่อพิมพ์การ์ดรหัสเปิดใช้งาน

ห้ามล็อกแท็กที่จะขายจนกว่าจะตั้ง `VITE_TAG_BASE_URL` เป็นโดเมนจริง

## น้องลูปเรียกชื่อ (name calling)

- 2,625 common Thai nicknames ship as clips: `public/audio/names/<key>.mp3`, listed in `index.json`
  (`key` = first 16 hex of SHA-1 of the cleaned name: Thai letters only, no leading "คุณ"). The names are in `scripts/thai-nicknames.txt`.
- Any other Thai nickname is made once by the `loop-name` Edge Function (`supabase/functions/loop-name`) and kept in the public bucket `loop-names`.
  Setup: run `supabase/migrations/20261212170000_loop_names.sql`, deploy the function, and set the secret `ELEVENLABS_API_KEY`.
  Limits: 3 new names per user per day, 300 for everyone per day.
- Names typed in English letters never get a clip; น้องลูป says the line without the name.
