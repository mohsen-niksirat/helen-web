# تحلیل REA از Article.com

تاریخ: ۱۴۰۵/۰۹/۱۸ · ابزار: `rea analyze-web-bundle` روی مرورگر CDP
مرجع شواهد: `ev_5193eb08d061e9d351a6507d8b020141603e4fa1503eaf9b4037e6d288ba7668`

## چه چیزی بررسی شد
صفحه‌ی اصلی `https://www.article.com/` باز شد و باندل جاوااسکریپت آن به‌صورت ایستا تحلیل شد: **۴۹ اسکریپت** مشاهده و تحلیل شد.

## یافته‌های فنی (از خود تحلیل)
- **فرانت‌اند:** Vue (اثر انگشت vendor با اطمینان متوسط) + Vite-style assets (`/assets/index.ced465ac.js` حدود ۱.۳ مگابایت).
- **مدیریت محتوا:** Contentful به‌عنوان headless CMS؛ کامپوننت‌هایی مثل `ContentfulRenderer`, `ContentfulField`, `ContentfulRichText`, `useContentfulLivePreview` و کدهای route: `/contentful-preview/:entryId`.
- **فروشگاه:** API گراف‌کیو با عملیات‌هایی مثل `STORE_CART_GET`, `STORE_MINI_CART`, `USER_LOGIN`, `SUBSCRIBE_EMAIL`, `GET_CONTENTFUL_NAVIGATION`.
- **پیشنهاد محصول:** Bloomreach (`getBloomreachRecommendationsConfig`, `useBloomreachRecommendedProducts`).
- **نظرات مشتری:** Bazaarvoice (`BazaarvoiceGallery`).
- **پرداخت:** Stripe (iframeهای js.stripe.com در صفحه).
- **مسیرهای اصلی:** `/`, `/browse`, `/browse/:id/:slug`, `/product/:id/:slug`, `/search`, `/search/:slug.html`, `/c/:slug`, `/page/:slug`, `/sale`, `/shop`, `/cart`, `/checkout/...`.
- **ابزار اندازه‌گیری/تحلیل:** کوکی‌های `_fbp`, `_fbc`, `_br_uid_2`, `cookieyes-consent`, Exponea.

## الگوهای طراحی دیده‌شده (اسکرین‌شات صفحه)
- هدر مینیمال: لوگوی متنی (ARTICLE.) + جستجوی مرکزی + سبد خرید، بدون منوی پرحجم.
- هرو تمام‌عرض با عکس بزرگ، تیتر کوتاه و دکمه‌ی pill سفید با متن uppercase.
- فضای سفید زیاد و تأکید کامل روی عکاسی محصول.

## چه چیزی برای سایت مبل هلن الهام می‌گیریم
1. **مدل محتوا جدا از قالب:** Article محصول و صفحه‌ها را از یک CMS می‌گیرد. در پروژه‌ی ما ربات تلگرام نقش همان CMS را دارد و `catalog.json` همان لایه‌ی داده است (تصمیم D7).
2. **مسیرهای تخت و قابل پیش‌بینی:** `/products/<id>/` که ما داریم، هم‌معنی همان `/product/:id/:slug` است.
3. **هدر ساده و هرو تصویری:** هدر ما همین حالا ساده است؛ در هرو باید عکس واقعی محصول جای SVG بیاید.
4. **پرداخت آنلاین نه:** Article Stripe دارد؛ ما در مرحله‌ی اول «تماس برای سفارش» و پرداخت در محل داریم (همان چیزی که فروشگاه خودشان هم اعلام می‌کند).
5. **نظرات و پیشنهاددهی هوشمند:** فعلاً لازم نیست؛ بعد از راه‌اندازی می‌شود «محصولات مشابه» را با دسته‌بندی ساده نگه داشت.

## محدودیت‌ها
- تحلیل فقط سمت کلاینت است؛ کد سرور دیده نمی‌شود.
- اسکرین‌شات با REA به خاطر تایم‌اوت CDP گرفته نشد و با مرورگر معمولی گرفته شد.
- West Elm در این مرورگر با ۴۰۳ (Restricted Access) باز نشد.
