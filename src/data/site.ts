export const siteConfig = {
  locale: 'fa-IR',
  ogLocale: 'fa_IR',
  dir: 'rtl' as const,
  url: 'https://behnamdev.ir',
  person: {
    nameFa: 'بهنام',
    nameEn: 'Behnam',
    roleFa: 'مهندس نرم‌افزار',
    roleEn: 'Software Engineer',
    email: 'behii@tutanota.com',
    bioShortFa:
      'توسعه وب‌اپلیکیشن‌های سریع، فروشگاه‌های آنلاین و ابزارهای سیستمی لینوکس با تمرکز بر معماری ساده، امنیت و کدنویسی تمیز.',
  },
  seo: {
    title: 'بهنام | مهندس نرم‌افزار',
    description:
      'نمونه‌کارها و نتایج پروژه‌های بهنام، مهندس نرم‌افزار؛ طراحی و پیاده‌سازی وب‌سایت‌های سریع، پلتفرم‌های فروشگاهی و ابزارهای متن‌باز لینوکس.',
  },
  socials: {
    github: 'https://github.com/ibehii',
    linkedin: 'https://www.linkedin.com/in/behnam-heydarian',
    telegram: 'https://t.me/ibehnam',
  },
} as const;

export type SiteConfig = typeof siteConfig;
