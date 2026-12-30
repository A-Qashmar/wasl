# وَصْل — تشغيل النسخة الحقيقية
بدون إعدادات يشتغل الموقع بالوضع التجريبي (بيانات في المتصفح فقط).

1. **Supabase**: أنشئ مشروعًا، ثم شغّل `supabase/schema.sql` في SQL Editor.
2. من Authentication أوقف **Allow new users to sign up**، وحط رابط الموقع في Site URL.
3. حساب المالك (أنت)، في SQL Editor:
   `insert into invites (email, full_name, role) values ('your@email.com', 'عبدالقادر قشمر', 'owner');`
   ثم Authentication > Users > Invite user بنفس الإيميل. (حساب المؤسسة بدور `charity` وإدارة المنحة بدور `admin` بنفس الطريقة.)
4. انشر دالة الدعوات `invite-member` وأضف السر `SITE_URL`.
5. انسخ Project URL والمفتاح الـ publishable إلى `js/config.js`. لا تضع مفتاح service_role في الموقع أبدًا.
6. **GitHub**: ارفع المجلد إلى مستودع خاص. **Vercel**: استورد المستودع (Framework: Other، بدون build).

ملاحظة: إيميلات Supabase الافتراضية محدودة العدد؛ قبل دعوة الطلاب فعليًا أضف SMTP خاص.
