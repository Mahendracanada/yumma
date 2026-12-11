/* Standard promises a person can choose from, in English and Arabic, plus their own. Shared by the phone app and the tests.
   Each promise is the person's own commitment; the trigger words only decide when Yumma brings it back.
   Recall never authorises anything: the person always decides. */
(function (root) {
  'use strict';

  const STANDARD_PROMISES = [
    { id: 'otp-pressure', title: 'OTP codes and pressure', titleAr: 'رمز التحقق والضغط', textAr: 'لن أشارك رمز التحقق أبداً، ولن أحوّل المال تحت الضغط.',
      text: 'I will never share an OTP or transfer money under pressure.',
      triggers: ['otp', 'transfer', 'pressure', 'send money', 'aed', 'رمز التحقق', 'تحويل', 'درهم'] },
    { id: 'bank-code', title: 'Bank codes and passwords', titleAr: 'الرموز البنكية وكلمات المرور', textAr: 'لن أشارك أبداً رمزاً بنكياً أو رقماً سرياً أو كلمة مرور، حتى مع من يقول إنه من بنكي.',
      text: 'I will never share a bank code, PIN or password, even with someone who says they are from my bank.',
      triggers: ['otp', 'verification code', 'pin code', 'password', 'your code', 'bank code', 'رمز', 'كلمة المرور'] },
    { id: 'new-number', title: 'A relative on a new number', titleAr: 'قريب برقم جديد', textAr: 'لن أرسل المال أبداً إلى رقم جديد قبل أن أتصل بعائلتي على الرقم الذي أعرفه.',
      text: 'I will never send money to a new number until I have called my family on the number I already know.',
      triggers: ['new number', 'my new number', 'lost my phone', 'changed my number', 'رقمي الجديد', 'رقم جديد'] },
    { id: 'safe-account', title: 'A “safe account”', titleAr: '«الحساب الآمن»', textAr: 'لن أنقل أموالي أبداً إلى ما يُسمّى «حساباً آمناً»، مهما كان من يطلب ذلك.',
      text: 'I will never move my money to a ‘safe account’, whoever tells me to.',
      triggers: ['safe account', 'secure account', 'move your money', 'protect your money', 'حساب آمن'] },
    { id: 'fine-link', title: 'Fines and fees from a link', titleAr: 'المخالفات والرسوم عبر رابط', textAr: 'لن أدفع أبداً مخالفة أو رسوماً أو أجرة طرد من رابط. سأتحقق في التطبيق الرسمي أولاً.',
      text: 'I will never pay a fine, fee or parcel charge from a link. I will check in the official app first.',
      triggers: ['traffic fine', 'unpaid fine', 'pay the fine', 'delivery fee', 'customs fee', 'parcel', 'مخالفة', 'غرامة', 'رسوم'] },
    { id: 'invest', title: 'Investment offers', titleAr: 'عروض الاستثمار', textAr: 'لن أستثمر أبداً بسبب مكالمة أو رسالة أو إعلان على وسائل التواصل.',
      text: 'I will never invest because of a call, a message or a social media advert.',
      triggers: ['invest', 'guaranteed return', 'guaranteed profit', 'trading', 'crypto', 'double your money', 'استثمار', 'أرباح مضمونة'] },
    { id: 'remote-app', title: 'Remote-access apps', titleAr: 'تطبيقات التحكم عن بُعد', textAr: 'لن أثبّت أبداً تطبيقاً، ولن أشارك شاشتي لأن أحداً طلب مني ذلك.',
      text: 'I will never install an app or share my screen because someone asks me to.',
      triggers: ['anydesk', 'teamviewer', 'install this', 'install the app', 'download the app', 'share your screen', 'screen share', 'remote access', '.apk', 'أني ديسك', 'مشاركة الشاشة', 'شاشتك'] },
    { id: 'id-card', title: 'Emirates ID, UAE Pass and cards', titleAr: 'الهوية والهوية الرقمية والبطاقات', textAr: 'لن أشارك أبداً الهوية الإماراتية أو الهوية الرقمية أو بيانات بطاقتي برسالة أو هاتف.',
      text: 'I will never share my Emirates ID, UAE Pass or card details by message or phone.',
      triggers: ['emirates id', 'uae pass', 'card number', 'card details', 'cvv', 'expiry date', 'passport', 'الهوية', 'رقم البطاقة', 'بيانات البطاقة'] },
    { id: 'approve-request', title: 'Approve requests and eSIM', titleAr: 'طلبات الموافقة والشريحة', textAr: 'لن أوافق أبداً على إشعار في تطبيق البنك أو على تغيير شريحتي لأن أحداً طلب مني ذلك.',
      text: 'I will never approve a bank-app notification or an eSIM change because someone asks me to.',
      triggers: ['approve', 'approve it', 'accept the request', 'press approve', 'tap approve', 'notification', 'esim', 'وافق', 'موافقة', 'الإشعار', 'الشريحة'] },
    { id: 'met-online', title: 'Someone met only online', titleAr: 'شخص عرفته عبر الإنترنت فقط', textAr: 'لن أرسل أبداً مالاً أو بطاقات هدايا لشخص لم أقابله إلا عبر الإنترنت.',
      text: 'I will never send money or gift cards to someone I have only met online.',
      triggers: ['gift card', 'met online', 'itunes card', 'google play card', 'steam card', 'بطاقة هدايا', 'بطاقات هدايا'] }
  ];

  // Words that say nothing about the situation, so they never become reminder words on their own.
  const STOP = new Set(('i me my mine we our you your he she they them their it its a an the and or but if then so to of in on at by for from with '
    + 'without into onto about as is are was were be been being am do does did done have has had will would shall should can could may might must '
    + 'never always ever not no nor only even just until unless before after when while because since than that this these those there here '
    + 'someone anyone anybody somebody everyone people person who whom whose which what why how all any each every some more most other another '
    + 'asks ask asked tells tell told says say said wants want first again also very really please make made let get got give gave keep kept '
    + 'call calls called first one two three thing things way time times day days '
    // Arabic: the same kind of words (never, not, to, from, who, whoever, anyone …).
    + 'لن لا لم ما أبدا أبداً ابدا أن إن إلى الى على من في عن مع حتى قبل بعد عند الذي التي الذين هذا هذه ذلك تلك لأن لان أو او ثم كل أي اي '
    + 'أحد أحدا أحداً مهما كان يكون يطلب طلب يقول قال مني لي نفسي سوف سأ أنا انا هو هي نحن أنت انت ذلك فقط دائما دائماً الأمر الامر شيء شيئا شيئاً').split(/\s+/));

  /** Suggest reminder words from a promise the person wrote: distinctive words, then two-word phrases. */
  function suggestTriggers(text, max = 8) {
    const words = String(text || '').toLowerCase().replace(/[“”"'’‹›«».,;:!?()\[\]،؛؟]/g, ' ').split(/\s+/).filter(Boolean);
    const keep = words.filter(w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
    const out = [];
    for (const w of keep) if (!out.includes(w)) out.push(w);
    return out.slice(0, max);
  }

  /** Turn a comma-separated list typed by the person into clean reminder words. */
  function parseTriggers(value) {
    return [...new Set(String(value || '').split(/[,،\n]/).map(x => x.trim().toLowerCase()).filter(x => x.length >= 2))].slice(0, 12);
  }

  /** The promise wording to show and save in the app's language. */
  const textIn = (p, lang) => (lang === 'ar' && p.textAr) ? p.textAr : p.text;

  const api = { STANDARD_PROMISES, suggestTriggers, parseTriggers, textIn };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YummaPromises = api;
})(typeof window !== 'undefined' ? window : globalThis);
