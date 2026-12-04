# ELGO — haqiqiy ilova (1–2-bosqich)

Next.js + TypeScript + Tailwind + Supabase (baza va kirish) + Yandex Xarita.

## Hozir ishlaydi
- Kirish: Google va telefon raqam (SMS kod). Kirmasdan ilovaga oʻtib boʻlmaydi.
- Mijoz: restoranlar, menyu, savat, manzil (xaritada yoki matn), buyurtma (naqd), buyurtmalar tarixi, yangi buyurtmani bekor qilish.
- Restoran: admin bergan KOD bilan faollashadi; menyu (qoʻshish/narx/oʻchirish), buyurtmalar (jonli), holat, savdo hisoboti.
- Admin: restoran qoʻshish va kod olish, bloklash, buyurtmalar, statistika, ELGO foizi, haydovchi arizalarini tasdiqlash.
- Xavfsizlik: barcha ruxsatlar bazada (RLS), narxlar serverda hisoblanadi, restoran kodi mijozlarga koʻrinmaydi.

## 2-bosqich (qoʻshildi)
- **Taksi chaqirish:** xaritada «Qayerdan» va «Qayerga» nuqtalari, tarif (Econom/Komfort/Biznes), narx serverda hisoblanadi, holat jonli yangilanadi, haydovchi maʼlumoti, bekor qilish.
- **Taksichi boʻlish:** ariza → admin tasdiqlaydi → haydovchi paneli: onlayn/oflayn (joylashuv bilan), **7 km ichidagi eng yaqin** buyurtmalar, qabul qilish, «Yetib keldim», «Yakunlash», daromad va ELGO ulushi.
- **Bildirishnomalar:** yangi buyurtma (restoranga), buyurtma/taksi holati (mijozga), haydovchi arizasi natijasi. Ilova ichida jonli keladi.
- **Admin → Taksi:** safarlar va taksidan daromad.

## Hali yoʻq
Kuryer ilovasi, onlayn toʻlov (Click/Payme), telefonga push-bildirishnoma (ilova yopiq boʻlganda), hamyon, rus tili, restoran kodi uchun urinishlar chegarasi, yoʻl boʻyicha aniq narx (hozir toʻgʻri chiziq masofasi × 1.3).

## Ishga tushirish (Windows)
1. Node.js LTS oʻrnating (nodejs.org).
2. **Supabase**: supabase.com → New project. Keyin **SQL Editor** → `supabase/schema.sql` ichidagini toʻliq qoʻyib **Run**, undan keyin `supabase/stage2.sql` ni ham **Run** qiling (taksi va bildirishnomalar).
3. Supabase → Project Settings → API: `Project URL` va `anon public` kalitni oling. `.env.example` ni `.env.local` qilib nusxalang va toʻldiring.
4. **Google kirish**: Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web). "Authorized redirect URI" ga Supabase → Authentication → Providers → Google sahifasidagi Callback URL ni qoʻying. Client ID va Secret ni oʻsha sahifaga kiriting. Authentication → URL Configuration: Site URL = `http://localhost:3000`, Redirect URLs ga `http://localhost:3000/**` va keyin oʻz domeningizni qoʻshing.
5. **Telefon kodi**: Supabase → Authentication → Providers → Phone. SMS yuborish uchun SMS provayder kerak (Supabase qoʻllaydigan provayderlar yoki oʻzbekistonlik provayder uchun "Send SMS hook"). Supabase hujjatlarida tekshiring. Bunga qadar Google bilan kirasiz.
6. **Yandex Xarita**: Yandex developer kabinetidan JavaScript API kaliti oling, `.env.local` dagi `NEXT_PUBLIC_YANDEX_MAPS_KEY` ga yozing. Tarif va shartlarini oʻsha saytdan tekshiring.
7. Terminal (papkada): `npm install` va `npm run dev` → http://localhost:3000
8. **Oʻzingizni admin qiling**: avval ilovaga bir marta kiring, keyin Supabase SQL Editor da:
   `update profiles set role = 'admin' where id = (select id from auth.users where email = 'sizning@gmail.com');`
9. Ilovada Admin → Restoranlar → nom yozib kod oling → kodni restoranga bering → u Restoran paneli → kodni kiritadi.

## Joylash (Netlify yoki Vercel)
GitHub'ga yuklab, Netlify/Vercel'da ulang. Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_YANDEX_MAPS_KEY`. Keyin Supabase URL Configuration ga haqiqiy domeningizni qoʻshing.

## Muhim
- Haydovchi joylashuvi uchun sayt HTTPS da ochilishi kerak (localhost va Netlify/Vercel — mos).
- `service_role` kalitini hech qachon frontendga yoki GitHub'ga qoʻymang. `anon` kalit ochiq boʻlishi mumkin, chunki ruxsatlarni baza (RLS) nazorat qiladi.
- Admin rolini faqat SQL orqali berasiz, ilova ichidan hech kim oʻzini admin qila olmaydi.
