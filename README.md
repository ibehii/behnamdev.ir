# بهنام | وب‌سایت شخصی و نمونه‌کارها

کد منبع وب‌سایت شخصی بهنام در دامنه `behnamdev.ir`، ساخته شده با Astro، React و Tailwind CSS v4 به صورت خروجی استاتیک راست‌به‌چپ (فارسی).

## دستورات اجرا و ساخت

پیش‌نیاز: Node.js نسخه ۲۴ به بالا و Python 3.

```bash
# نصب وابستگی‌ها
npm install

# اجرای سرور توسعه محلی روی پورت 4321
npm run dev

# بررسی تایپ‌ها در فایل‌های Astro و TypeScript
npm run check

# ساخت نسخه نهایی استاتیک در پوشه dist/
npm run build

# پیش‌نمایش خروجی ساخته شده
npm run preview
```

در محیط‌هایی که اتصال IPv6 به مخزن npm دچار توقف می‌شود، دستورات Node را با متغیر زیر اجرا کنید:

```bash
NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first" npm run build
```

بررسی کیفیت کد و صحت خروجی امنیتی و سئو پیش از انتشار:

```bash
python3 scripts/anti_ai_linter.py src scripts
node scripts/verify_build.mjs
```

## افزودن کارت پروژه جدید در ۳ گام

۱. تصویر کاور پروژه (ترجیحا با نسبت `16:10` و فرمت `.webp` یا `.png`) را در مسیر `src/assets/work/` قرار دهید.

۲. یکی از فایل‌های موجود در `src/content/work/` (مانند `01-rubybeans.md`) را کپی کنید، نام فایل جدید را به شکل `05-project-slug.md` بگذارید و مقادیر frontmatter را مطابق اسکیمای `src/content.config.ts` ویرایش کنید:

```markdown
---
title: "نام فارسی پروژه"
titleEn: "English Project Name"
summary: "توضیح کوتاه یک‌جمله‌ای درباره مسئله‌ای که پروژه حل می‌کند."
outcome: "نتیجه فنی یا دستاورد مشخص پروژه بر اساس واقعیت."
details:
  - "جزئیات معماری یا پیاده‌سازی اول"
  - "جزئیات معماری یا پیاده‌سازی دوم"
status: "live" # یکی از مقادیر: live | upcoming | open-source
statusLabel: "آنلاین"
liveUrl: "https://example.com" # اختیاری، فقط با پیشوند https://
repoUrl: "https://github.com/ibehii/repo" # اختیاری، فقط با پیشوند https://
stack:
  - "Django"
  - "Tailwind CSS v4"
cover: "../../assets/work/project-cover.webp"
coverAlt: "توضیح دقیق تصویر کاور برای صفحه‌خوان‌ها"
order: 5
year: "۱۴۰۵"
---
```

۳. دستور `npm run build && node scripts/verify_build.mjs` را اجرا کنید تا صحت اسکیمای محتوا، بهینه‌سازی تصاویر و داده‌های ساختاریافته JSON-LD تایید شود.

## افزودن لینک لینکدین و تلگرام

فایل `src/data/site.ts` را باز کنید و نشانی کامل `https://` را در بخش `socials` قرار دهید:

```ts
socials: {
  github: 'https://github.com/ibehii',
  linkedin: 'https://www.linkedin.com/in/your-handle',
  telegram: 'https://t.me/your-handle',
},
```

به محض پر شدن هر کدام از این مقادیر با آدرس معتبر `https://`، دکمه متناظر در بخش تماس نمایش داده می‌شود و آدرس آن به آرایه `sameAs` در داده‌های Schema.org اضافه خواهد شد. تا زمانی که رشته خالی `''` باشد، لینکی برای آن رندر نمی‌شود.

## اتصال دامنه behnamdev.ir به GitHub Pages و فعال‌سازی HTTPS

۱. در تنظیمات مخزن گیت‌هاب به بخش **Settings > Pages** بروید و در قسمت **Build and deployment**، گزینه **Source** را روی **GitHub Actions** قرار دهید.

۲. در پنل DNS دامنه `behnamdev.ir` رکوردهای زیر را ثبت کنید:

- چهار رکورد `A` روی ریشه دامنه (`@`) به مقصد آی‌پی‌های GitHub Pages:
  - `185.199.108.153`
  - `185.199.109.153`
  - `185.199.110.153`
  - `185.199.111.153`
- چهار رکورد `AAAA` روی ریشه دامنه (`@`) برای IPv6:
  - `2606:50c0:8000::153`
  - `2606:50c0:8001::153`
  - `2606:50c0:8002::153`
  - `2606:50c0:8003::153`
- یک رکورد `CNAME` برای زیرشاخه `www` به مقصد `ibehii.github.io.` تا ترافیک `www` نیز به دامنه اصلی هدایت شود.

۳. فایل `public/CNAME` با مقدار `behnamdev.ir` در مخزن قرار دارد و در هر بیلد داخل `dist/CNAME` منتشر می‌شود. در صفحه **Settings > Pages**، دامنه `behnamdev.ir` را در فیلد **Custom domain** ذخیره کنید، منتظر تایید بررسی DNS و صدور گواهی Let's Encrypt بمانید و گزینه **Enforce HTTPS** را فعال کنید.
