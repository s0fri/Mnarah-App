
/**
 * i18n.js
 * Interface language (Arabic / English / Français).
 *
 * This file translates ONLY the app interface.
 * Quran, hadith and adhkar text must come from verified data files.
 *
 * Keys marked in tests as "needs native review" are UI wording
 * and should be reviewed by native French/English speakers before release.
 */

const MnarahI18n = (() => {
  'use strict';

  const LANGS = {
    ar: { name: 'العربية', dir: 'rtl' },
    en: { name: 'English', dir: 'ltr' },
    fr: { name: 'Français', dir: 'ltr' }
  };

  const STR = {
    ar: {
      "login.tagline": "رفيقك اليومي لذكر الله",
      "login.desc": "سجّل الدخول لحفظ تقدمك، أو تابع كضيف مباشرة. بياناتك تبقى محفوظة على جهازك ما لم تفعّل المزامنة.",
      "login.google": "الدخول عبر Google",
      "login.guest": "المتابعة كضيف",
      "login.note": "بلا إعلانات وبلا تتبّع.",
      "period.morning": "أذكار الصباح",
      "period.evening": "أذكار المساء",
      "period.afterPrayer": "أذكار بعد الصلاة",
      "content.unavailable": "لا يتوفر محتوى موثّق لهذا القسم بعد",
      "badge.morning": "صباح",
      "badge.evening": "مساء",
      "badge.afterPrayer": "صلاة",
      "tag.quran": "قرآن",
      "tag.prophetic": "حديث",
      "tag.dhikr": "ذِكر",
      "card.tapCount": "اضغط للعدّ",
      "card.tapCountAria": "اضغط للعد",
      "card.flip": "قلب البطاقة",
      "card.flipAria": "اضغط لقلب البطاقة",
      "card.translationBy": "الترجمة: {translator} — {source}",
      "stat.today": "اليوم",
      "stat.streak": "أيام متتالية",
      "stat.lifetime": "إجمالي التكرارات",
      "nav.card": "البطاقة",
      "nav.search": "بحث",
      "nav.stats": "الإحصائيات",
      "nav.settings": "الإعدادات",
      "search.title": "البحث في الأذكار",
      "search.placeholder": "ابحث عن ذكر…",
      "search.empty": "لا توجد نتائج مطابقة",
      "filter.all": "الكل",
      "filter.favorites": "المفضلة",
      "filter.completed": "مكتمل",
      "filter.incomplete": "غير مكتمل",
      "filter.short": "قصير",
      "filter.long": "طويل",
      "aria.prev": "الذكر السابق",
      "aria.next": "الذكر التالي",
      "aria.searchAdhkar": "بحث في الأذكار",
      "aria.close": "إغلاق",
      "act.fav": "المفضلة",
      "act.share": "مشاركة",
      "act.copy": "نسخ",
      "act.font": "حجم الخط",
      "act.listen": "استماع",
      "act.account": "حسابي",
      "stats.title": "إحصائياتي",
      "stats.todayAdhkar": "أذكار اليوم",
      "stats.streakFire": "أيام متتالية 🔥",
      "stats.week": "هذا الأسبوع",
      "stats.month": "هذا الشهر",
      "stats.last7": "آخر 7 أيام",
      "stats.lifetime": "إجمالي التكرارات مدى الحياة",
      "set.language": "اللغة",
      "set.appearance": "المظهر",
      "set.theme": "الوضع",
      "set.themeHint": "فاتح / داكن / حسب النظام",
      "set.light": "فاتح",
      "set.dark": "داكن",
      "set.system": "النظام",
      "set.textSize": "حجم النص",
      "size.s": "ص",
      "size.m": "م",
      "size.l": "ك",
      "size.xl": "ك+",
      "set.cardSize": "حجم البطاقة",
      "set.small": "صغيرة",
      "set.medium": "متوسطة",
      "set.large": "كبيرة",
      "set.animSpeed": "سرعة الحركة",
      "set.slow": "بطيئة",
      "set.normal": "عادية",
      "set.fast": "سريعة",
      "set.off": "إيقاف",
      "set.reduceMotion": "تقليل الحركة",
      "set.reduceMotionHint": "لأسباب متعلقة بالوصولية",
      "set.contrast": "تباين عالٍ",
      "set.locationTitle": "الموقع وأوقات الصلاة",
      "set.enableLocation": "تفعيل الموقع",
      "set.enableLocationHint": "لحساب أوقات الصلاة تلقائيًا",
      "set.enable": "تفعيل",
      "set.city": "أو اختر مدينة",
      "set.cityNone": "— استخدام الموقع —",
      "set.method": "طريقة الحساب",
      "set.methodAuto": "تلقائي (حسب البلد)",
      "set.methodHint": "طبّق جدول مسجدك أو وزارة الشؤون الدينية في بلدك عند الحاجة.",
      "set.timesSource": "تُحسب الأوقات على جهازك دون إنترنت.",
      "adhan.title": "الأذان",
      "adhan.enable": "تفعيل الأذان التلقائي",
      "adhan.enableHint": "يُشغَّل عند دخول وقت كل صلاة",
      "adhan.volume": "مستوى الصوت",
      "adhan.testLabel": "تجربة الصوت",
      "adhan.testBtn": "تجربة 🔊",
      "adhan.webNote": "في المتصفح قد يمنع النظام الصوت التلقائي. للأذان الموثوق والتطبيق مغلق، استخدم تطبيق الهاتف.",
      "notif.title": "التنبيهات",
      "notif.morning": "تذكير الصباح",
      "notif.evening": "تذكير المساء",
      "notif.prayer": "تذكير بعد الصلاة",
      "notif.request": "طلب إذن التنبيهات",
      "account.title": "الحساب",
      "account.noExternal": "لم يتم تسجيل الدخول عبر حساب خارجي",
      "account.google": "مسجّل عبر Google",
      "account.guest": "يستخدم التطبيق كضيف",
      "account.guestName": "ضيف",
      "account.logout": "تسجيل الخروج",
      "data.title": "البيانات",
      "data.reset": "إعادة تعيين كل التقدم",
      "footer": "منارة | Mnarah — نسأل الله أن يجعل هذا العمل صدقة جارية لصاحبه ولوالديه.",
      "doc.title": "منارة | Mnarah — أذكار الصباح والمساء وبعد الصلاة",
      "toast.done": "أحسنت! تم إكمال الذكر ✨",
      "toast.favOn": "أُضيف إلى المفضلة",
      "toast.favOff": "أُزيل من المفضلة",
      "toast.copied": "تم نسخ الذكر 📋",
      "toast.copyFail": "تعذر النسخ",
      "toast.copiedShare": "تم نسخ الذكر للمشاركة",
      "toast.noSpeech": "القراءة الصوتية غير مدعومة",
      "audio.player": "مشغل الأذكار",
      "audio.download": "تنزيل الصوت للاستماع دون اتصال",
      "audio.saved": "تم حفظ الصوت على هذا الجهاز",
      "audio.error": "تعذر تشغيل الصوت أو تنزيله",
      "toast.fontSize": "حجم الخط: {size}",
      "fs.small": "صغير",
      "fs.medium": "متوسط",
      "fs.large": "كبير",
      "fs.xlarge": "كبير جدًا",
      "toast.locOk": "تم تفعيل الموقع بنجاح 📍",
      "err.secure": "يتطلب الموقع اتصالًا آمنًا (HTTPS أو localhost)",
      "err.loc1": "تم رفض إذن الموقع من المتصفح",
      "err.loc2": "تعذّر تحديد موقعك حاليًا",
      "err.loc3": "انتهت مهلة طلب الموقع",
      "err.locGeneric": "تعذّر الوصول إلى الموقع",
      "toast.notifOk": "تم تفعيل التنبيهات 🔔",
      "err.notifSecure": "تتطلب التنبيهات اتصالًا آمنًا (HTTPS أو localhost)",
      "err.notifUnsupported": "التنبيهات غير مدعومة في هذا المتصفح",
      "err.notifDenied": "لم يتم منح الإذن",
      "confirm.reset": "هل أنت متأكد من إعادة تعيين كل التقدم؟",
      "toast.reset": "تمت إعادة التعيين",
      "confirm.logout": "سيتم تسجيل خروجك، وستحتاج لتسجيل الدخول مجددًا. تقدّمك المحفوظ على الجهاز لن يُحذف.",
      "perm.granted": "مسموح",
      "perm.prompt": "بانتظار الإذن",
      "perm.denied": "مرفوض من المتصفح",
      "perm.unsupported": "غير مدعوم في هذا المتصفح",
      "perm.insecure": "يتطلب HTTPS أو localhost",
      "perm.locationStatus": "حالة إذن الموقع: {state}",
      "perm.notifStatus": "حالة إذن التنبيهات: {state}",
      "toast.goodMorning": "صباح الخير 🌅 حان وقت أذكار الصباح",
      "toast.goodEvening": "مساء الخير 🌙 حان وقت أذكار المساء",
      "toast.prayerNow": "حان الآن وقت صلاة {prayer} 🕌",
      "err.dataLoad": "تعذّر تحميل الأذكار، حاول لاحقًا",
      "err.exactAlarm": "قد تتأخر التنبيهات لأن إذن المنبّه الدقيق غير مفعّل في إعدادات الجهاز.",
      "empty.noData": "لم تُضَف الأذكار المعتمدة بعد.",
      "err.fbConfig": "يلزم ضبط إعدادات Firebase أولًا",
      "err.fbDomain": "أضف عنوان هذا الموقع إلى Authorized domains في Firebase Console",
      "err.fbOp": "يلزم تفعيل تسجيل الدخول عبر Google في Firebase Console",
      "err.popup": "المتصفح منع النافذة المنبثقة، اسمح بها وحاول مجددًا",
      "err.google": "تعذّر الدخول عبر Google، جرّب مجددًا",
      "err.nativeGoogle": "تسجيل Google على الهاتف يحتاج إعداد Firebase الأصلي وملفات Google الخاصة بمنصتي Android وiOS.",
      "prayer.Fajr": "الفجر",
      "prayer.Dhuhr": "الظهر",
      "prayer.Asr": "العصر",
      "prayer.Maghrib": "المغرب",
      "prayer.Isha": "العشاء",
      "prayer.Sunrise": "الشروق",
      "rem.morningTitle": "حان وقت أذكار الصباح 🌅",
      "rem.morningBody": "اذكر الله وابدأ يومك بطمأنينة",
      "rem.eveningTitle": "حان وقت أذكار المساء 🌙",
      "rem.eveningBody": "اختم يومك بذكر الله",
      "rem.afterPrayerTitle": "أذكار ما بعد صلاة {prayer}",
      "rem.afterPrayerBody": "لا تنسَ أذكارك بعد الصلاة",
      "mosque.next": "الصلاة القادمة",
      "mosque.iqama": "الإقامة",
      "mosque.in": "بعد",
      "mosque.noLocation": "حدد المدينة في الرابط، مثال: ?city=algiers",
      "prayer.Jumuah": "الجمعة",
      "mosque.silence": "الرجاء إغلاق الهواتف أو وضعها على الصامت",
      "mosque.prayerInProgress": "الصلاة قائمة",
      "mosque.tapSound": "اضغط لتفعيل صوت الأذان",
      "mosque.sunrise": "الشروق",
      "set.sync": "مزامنة التقدم مع حسابي",
      "set.syncHint": "اختياري. يحفظ التقدم والمفضلة فقط، ولا يحفظ موقعك.",
      "toast.syncOk": "تمت المزامنة ✅",
      "toast.syncFail": "تعذّرت المزامنة، سنحاول لاحقًا"
    },

    en: {
      "login.tagline": "Your daily companion for the remembrance of Allah",
      "login.desc": "Sign in to save your progress, or continue as a guest. Your data stays on your device unless you turn on sync.",
      "login.google": "Continue with Google",
      "login.guest": "Continue as guest",
      "login.note": "No ads. No tracking.",
      "period.morning": "Morning Adhkar",
      "period.evening": "Evening Adhkar",
      "period.afterPrayer": "Adhkar after Prayer",
      "content.unavailable": "Reviewed content is not available for this section yet",
      "badge.morning": "Morning",
      "badge.evening": "Evening",
      "badge.afterPrayer": "Prayer",
      "tag.quran": "Quran",
      "tag.prophetic": "Hadith",
      "tag.dhikr": "Dhikr",
      "card.tapCount": "Tap to count",
      "card.tapCountAria": "Tap to count",
      "card.flip": "Flip card",
      "card.flipAria": "Tap to flip the card",
      "card.translationBy": "Translation: {translator} — {source}",
      "stat.today": "Today",
      "stat.streak": "Day streak",
      "stat.lifetime": "Total repetitions",
      "nav.card": "Card",
      "nav.search": "Search",
      "nav.stats": "Statistics",
      "nav.settings": "Settings",
      "search.title": "Search adhkar",
      "search.placeholder": "Search for a dhikr…",
      "search.empty": "No matching results",
      "filter.all": "All",
      "filter.favorites": "Favorites",
      "filter.completed": "Completed",
      "filter.incomplete": "Incomplete",
      "filter.short": "Short",
      "filter.long": "Long",
      "aria.prev": "Previous dhikr",
      "aria.next": "Next dhikr",
      "aria.searchAdhkar": "Search adhkar",
      "aria.close": "Close",
      "act.fav": "Favorite",
      "act.share": "Share",
      "act.copy": "Copy",
      "act.font": "Font size",
      "act.listen": "Listen",
      "act.account": "My account",
      "stats.title": "My statistics",
      "stats.todayAdhkar": "Today’s adhkar",
      "stats.streakFire": "Day streak 🔥",
      "stats.week": "This week",
      "stats.month": "This month",
      "stats.last7": "Last 7 days",
      "stats.lifetime": "Lifetime repetitions",
      "set.language": "Language",
      "set.appearance": "Appearance",
      "set.theme": "Mode",
      "set.themeHint": "Light / Dark / System",
      "set.light": "Light",
      "set.dark": "Dark",
      "set.system": "System",
      "set.textSize": "Text size",
      "size.s": "S",
      "size.m": "M",
      "size.l": "L",
      "size.xl": "XL",
      "set.cardSize": "Card size",
      "set.small": "Small",
      "set.medium": "Medium",
      "set.large": "Large",
      "set.animSpeed": "Animation speed",
      "set.slow": "Slow",
      "set.normal": "Normal",
      "set.fast": "Fast",
      "set.off": "Off",
      "set.reduceMotion": "Reduce motion",
      "set.reduceMotionHint": "For accessibility",
      "set.contrast": "High contrast",
      "set.locationTitle": "Location & prayer times",
      "set.enableLocation": "Use my location",
      "set.enableLocationHint": "To calculate prayer times automatically",
      "set.enable": "Enable",
      "set.city": "Or choose a city",
      "set.cityNone": "— Use my location —",
      "set.method": "Calculation method",
      "set.methodAuto": "Automatic (by country)",
      "set.methodHint": "Compare with your mosque or national religious authority timetable if needed.",
      "set.timesSource": "Prayer times are calculated on your device, offline.",
      "adhan.title": "Adhan",
      "adhan.enable": "Play Adhan automatically",
      "adhan.enableHint": "Plays when each prayer time begins",
      "adhan.volume": "Volume",
      "adhan.testLabel": "Test sound",
      "adhan.testBtn": "Test 🔊",
      "adhan.webNote": "In a browser, the system may block automatic sound. For a reliable Adhan while the app is closed, use the phone app.",
      "notif.title": "Notifications",
      "notif.morning": "Morning reminder",
      "notif.evening": "Evening reminder",
      "notif.prayer": "After-prayer reminder",
      "notif.request": "Allow notifications",
      "account.title": "Account",
      "account.noExternal": "Not signed in with an external account",
      "account.google": "Signed in with Google",
      "account.guest": "Using the app as a guest",
      "account.guestName": "Guest",
      "account.logout": "Sign out",
      "data.title": "Data",
      "data.reset": "Reset all progress",
      "footer": "Mnarah — We ask Allah to make this work an ongoing charity for its author and his parents.",
      "doc.title": "Mnarah — Morning, Evening & After-Prayer Adhkar",
      "toast.done": "Well done! Dhikr completed ✨",
      "toast.favOn": "Added to favorites",
      "toast.favOff": "Removed from favorites",
      "toast.copied": "Copied 📋",
      "toast.copyFail": "Could not copy",
      "toast.copiedShare": "Copied for sharing",
      "toast.noSpeech": "Read-aloud is not supported",
      "audio.player": "Adhkar audio player",
      "audio.download": "Download audio for offline listening",
      "audio.saved": "Audio saved on this device",
      "audio.error": "Audio could not be played or downloaded",
      "toast.fontSize": "Font size: {size}",
      "fs.small": "Small",
      "fs.medium": "Medium",
      "fs.large": "Large",
      "fs.xlarge": "Extra large",
      "toast.locOk": "Location enabled 📍",
      "err.secure": "Location needs a secure connection (HTTPS or localhost)",
      "err.loc1": "Location permission was denied",
      "err.loc2": "Could not determine your location right now",
      "err.loc3": "Location request timed out",
      "err.locGeneric": "Could not access location",
      "toast.notifOk": "Notifications enabled 🔔",
      "err.notifSecure": "Notifications need a secure connection (HTTPS or localhost)",
      "err.notifUnsupported": "Notifications are not supported in this browser",
      "err.notifDenied": "Permission was not granted",
      "confirm.reset": "Are you sure you want to reset all progress?",
      "toast.reset": "Progress reset",
      "confirm.logout": "You will be signed out and will need to sign in again. Progress saved on this device is kept.",
      "perm.granted": "Allowed",
      "perm.prompt": "Waiting for permission",
      "perm.denied": "Blocked by the browser",
      "perm.unsupported": "Not supported in this browser",
      "perm.insecure": "Requires HTTPS or localhost",
      "perm.locationStatus": "Location permission: {state}",
      "perm.notifStatus": "Notification permission: {state}",
      "toast.goodMorning": "Good morning 🌅 It is time for the morning adhkar",
      "toast.goodEvening": "Good evening 🌙 It is time for the evening adhkar",
      "toast.prayerNow": "It is now time for {prayer} prayer 🕌",
      "err.dataLoad": "Could not load the adhkar. Please try again later.",
      "err.exactAlarm": "Notifications may be delayed because exact-alarm access is disabled in system settings.",
      "empty.noData": "The verified adhkar have not been added yet.",
      "err.fbConfig": "Firebase must be configured first",
      "err.fbDomain": "Add this site to Authorized domains in the Firebase Console",
      "err.fbOp": "Enable Google sign-in in the Firebase Console",
      "err.popup": "The browser blocked the pop-up. Allow it and try again.",
      "err.google": "Google sign-in failed. Please try again.",
      "err.nativeGoogle": "Native Google sign-in needs the Firebase native configuration files and Google provider setup for Android and iOS.",
      "prayer.Fajr": "Fajr",
      "prayer.Dhuhr": "Dhuhr",
      "prayer.Asr": "Asr",
      "prayer.Maghrib": "Maghrib",
      "prayer.Isha": "Isha",
      "prayer.Sunrise": "Sunrise",
      "rem.morningTitle": "Time for the morning adhkar 🌅",
      "rem.morningBody": "Remember Allah and start your day in peace",
      "rem.eveningTitle": "Time for the evening adhkar 🌙",
      "rem.eveningBody": "End your day with the remembrance of Allah",
      "rem.afterPrayerTitle": "Adhkar after {prayer} prayer",
      "rem.afterPrayerBody": "Don’t forget your adhkar after prayer",
      "mosque.next": "Next prayer",
      "mosque.iqama": "Iqama",
      "mosque.in": "in",
      "mosque.noLocation": "Set the city in the URL, e.g. ?city=algiers",
      "prayer.Jumuah": "Jumu’ah",
      "mosque.silence": "Please silence your mobile phones",
      "mosque.prayerInProgress": "Prayer in progress",
      "mosque.tapSound": "Tap to enable the Adhan sound",
      "mosque.sunrise": "Sunrise",
      "set.sync": "Sync progress with my account",
      "set.syncHint": "Optional. Saves progress and favorites only, never your location.",
      "toast.syncOk": "Synced ✅",
      "toast.syncFail": "Sync failed; we will retry later"
    },

    fr: {
      "login.tagline": "Votre compagnon quotidien pour le rappel d’Allah",
      "login.desc": "Connectez-vous pour enregistrer votre progression, ou continuez en invité. Vos données restent sur votre appareil, sauf si vous activez la synchronisation.",
      "login.google": "Continuer avec Google",
      "login.guest": "Continuer en invité",
      "login.note": "Sans publicité. Sans suivi.",
      "period.morning": "Invocations du matin",
      "period.evening": "Invocations du soir",
      "period.afterPrayer": "Invocations après la prière",
      "content.unavailable": "Aucun contenu vérifié n’est encore disponible pour cette section",
      "badge.morning": "Matin",
      "badge.evening": "Soir",
      "badge.afterPrayer": "Prière",
      "tag.quran": "Coran",
      "tag.prophetic": "Hadith",
      "tag.dhikr": "Dhikr",
      "card.tapCount": "Appuyez pour compter",
      "card.tapCountAria": "Appuyez pour compter",
      "card.flip": "Retourner la carte",
      "card.flipAria": "Appuyez pour retourner la carte",
      "card.translationBy": "Traduction : {translator} — {source}",
      "stat.today": "Aujourd’hui",
      "stat.streak": "Jours consécutifs",
      "stat.lifetime": "Total des répétitions",
      "nav.card": "Carte",
      "nav.search": "Recherche",
      "nav.stats": "Statistiques",
      "nav.settings": "Réglages",
      "search.title": "Rechercher dans les adhkar",
      "search.placeholder": "Rechercher une invocation…",
      "search.empty": "Aucun résultat",
      "filter.all": "Tout",
      "filter.favorites": "Favoris",
      "filter.completed": "Terminé",
      "filter.incomplete": "Non terminé",
      "filter.short": "Court",
      "filter.long": "Long",
      "aria.prev": "Invocation précédente",
      "aria.next": "Invocation suivante",
      "aria.searchAdhkar": "Rechercher dans les adhkar",
      "aria.close": "Fermer",
      "act.fav": "Favori",
      "act.share": "Partager",
      "act.copy": "Copier",
      "act.font": "Taille de la police",
      "act.listen": "Écouter",
      "act.account": "Mon compte",
      "stats.title": "Mes statistiques",
      "stats.todayAdhkar": "Adhkar du jour",
      "stats.streakFire": "Jours consécutifs 🔥",
      "stats.week": "Cette semaine",
      "stats.month": "Ce mois-ci",
      "stats.last7": "7 derniers jours",
      "stats.lifetime": "Répétitions au total",
      "set.language": "Langue",
      "set.appearance": "Apparence",
      "set.theme": "Mode",
      "set.themeHint": "Clair / Sombre / Système",
      "set.light": "Clair",
      "set.dark": "Sombre",
      "set.system": "Système",
      "set.textSize": "Taille du texte",
      "size.s": "P",
      "size.m": "M",
      "size.l": "G",
      "size.xl": "TG",
      "set.cardSize": "Taille de la carte",
      "set.small": "Petite",
      "set.medium": "Moyenne",
      "set.large": "Grande",
      "set.animSpeed": "Vitesse d’animation",
      "set.slow": "Lente",
      "set.normal": "Normale",
      "set.fast": "Rapide",
      "set.off": "Désactivée",
      "set.reduceMotion": "Réduire les animations",
      "set.reduceMotionHint": "Pour l’accessibilité",
      "set.contrast": "Contraste élevé",
      "set.locationTitle": "Localisation et heures de prière",
      "set.enableLocation": "Utiliser ma position",
      "set.enableLocationHint": "Pour calculer automatiquement les heures de prière",
      "set.enable": "Activer",
      "set.city": "Ou choisissez une ville",
      "set.cityNone": "— Utiliser ma position —",
      "set.method": "Méthode de calcul",
      "set.methodAuto": "Automatique (selon le pays)",
      "set.methodHint": "Comparez avec le calendrier de votre mosquée ou de l’autorité religieuse de votre pays si besoin.",
      "set.timesSource": "Les heures sont calculées sur votre appareil, sans connexion.",
      "adhan.title": "Adhan",
      "adhan.enable": "Adhan automatique",
      "adhan.enableHint": "Retentit à l’entrée de chaque prière",
      "adhan.volume": "Volume",
      "adhan.testLabel": "Tester le son",
      "adhan.testBtn": "Tester 🔊",
      "adhan.webNote": "Dans un navigateur, le son automatique peut être bloqué. Pour un adhan fiable application fermée, utilisez l’application mobile.",
      "notif.title": "Notifications",
      "notif.morning": "Rappel du matin",
      "notif.evening": "Rappel du soir",
      "notif.prayer": "Rappel après la prière",
      "notif.request": "Autoriser les notifications",
      "account.title": "Compte",
      "account.noExternal": "Non connecté avec un compte externe",
      "account.google": "Connecté avec Google",
      "account.guest": "Utilise l’application en invité",
      "account.guestName": "Invité",
      "account.logout": "Se déconnecter",
      "data.title": "Données",
      "data.reset": "Réinitialiser toute la progression",
      "footer": "Mnarah — Nous demandons à Allah d’en faire une aumône continue pour son auteur et ses parents.",
      "doc.title": "Mnarah — Adhkar du matin, du soir et après la prière",
      "toast.done": "Bravo ! Invocation terminée ✨",
      "toast.favOn": "Ajouté aux favoris",
      "toast.favOff": "Retiré des favoris",
      "toast.copied": "Copié 📋",
      "toast.copyFail": "Copie impossible",
      "toast.copiedShare": "Copié pour le partage",
      "toast.noSpeech": "La lecture à voix haute n’est pas prise en charge",
      "audio.player": "Lecteur audio des adhkar",
      "audio.download": "Télécharger pour écouter hors ligne",
      "audio.saved": "Fichier audio enregistré sur cet appareil",
      "audio.error": "Impossible de lire ou de télécharger le fichier audio",
      "toast.fontSize": "Taille de police : {size}",
      "fs.small": "Petite",
      "fs.medium": "Moyenne",
      "fs.large": "Grande",
      "fs.xlarge": "Très grande",
      "toast.locOk": "Localisation activée 📍",
      "err.secure": "La localisation nécessite une connexion sécurisée (HTTPS ou localhost)",
      "err.loc1": "L’autorisation de localisation a été refusée",
      "err.loc2": "Impossible de déterminer votre position",
      "err.loc3": "Délai de localisation dépassé",
      "err.locGeneric": "Impossible d’accéder à la localisation",
      "toast.notifOk": "Notifications activées 🔔",
      "err.notifSecure": "Les notifications nécessitent une connexion sécurisée (HTTPS ou localhost)",
      "err.notifUnsupported": "Les notifications ne sont pas prises en charge par ce navigateur",
      "err.notifDenied": "Autorisation non accordée",
      "confirm.reset": "Voulez-vous vraiment réinitialiser toute la progression ?",
      "toast.reset": "Progression réinitialisée",
      "confirm.logout": "Vous allez être déconnecté et devrez vous reconnecter. La progression enregistrée sur cet appareil est conservée.",
      "perm.granted": "Autorisé",
      "perm.prompt": "En attente d’autorisation",
      "perm.denied": "Bloqué par le navigateur",
      "perm.unsupported": "Non pris en charge par ce navigateur",
      "perm.insecure": "Nécessite HTTPS ou localhost",
      "perm.locationStatus": "Autorisation de localisation : {state}",
      "perm.notifStatus": "Autorisation des notifications : {state}",
      "toast.goodMorning": "Bonjour 🌅 C’est l’heure des invocations du matin",
      "toast.goodEvening": "Bonsoir 🌙 C’est l’heure des invocations du soir",
      "toast.prayerNow": "C’est l’heure de la prière de {prayer} 🕌",
      "err.dataLoad": "Impossible de charger les adhkar. Réessayez plus tard.",
      "err.exactAlarm": "Les notifications peuvent être retardées car l’accès aux alarmes exactes est désactivé dans les paramètres.",
      "empty.noData": "Les adhkar vérifiés n’ont pas encore été ajoutés.",
      "err.fbConfig": "Firebase doit d’abord être configuré",
      "err.fbDomain": "Ajoutez ce site aux domaines autorisés dans la console Firebase",
      "err.fbOp": "Activez la connexion Google dans la console Firebase",
      "err.popup": "Le navigateur a bloqué la fenêtre. Autorisez-la et réessayez.",
      "err.google": "Échec de la connexion Google. Réessayez.",
      "err.nativeGoogle": "La connexion Google native nécessite les fichiers de configuration Firebase et le fournisseur Google pour Android et iOS.",
      "prayer.Fajr": "Fajr",
      "prayer.Dhuhr": "Dhuhr",
      "prayer.Asr": "Asr",
      "prayer.Maghrib": "Maghrib",
      "prayer.Isha": "Isha",
      "prayer.Sunrise": "Lever du soleil",
      "rem.morningTitle": "C’est l’heure des invocations du matin 🌅",
      "rem.morningBody": "Souvenez-vous d’Allah et commencez la journée dans la sérénité",
      "rem.eveningTitle": "C’est l’heure des invocations du soir 🌙",
      "rem.eveningBody": "Terminez la journée par le rappel d’Allah",
      "rem.afterPrayerTitle": "Invocations après la prière de {prayer}",
      "rem.afterPrayerBody": "N’oubliez pas vos invocations après la prière",
      "mosque.next": "Prochaine prière",
      "mosque.iqama": "Iqama",
      "mosque.in": "dans",
      "mosque.noLocation": "Indiquez la ville dans l’URL, ex. ?city=algiers",
      "prayer.Jumuah": "Joumou’a",
      "mosque.silence": "Merci de mettre vos téléphones en silencieux",
      "mosque.prayerInProgress": "Prière en cours",
      "mosque.tapSound": "Touchez pour activer le son de l’adhan",
      "mosque.sunrise": "Lever du soleil",
      "set.sync": "Synchroniser la progression avec mon compte",
      "set.syncHint": "Facultatif. Enregistre la progression et les favoris, jamais votre position.",
      "toast.syncOk": "Synchronisé ✅",
      "toast.syncFail": "Échec de la synchronisation, nouvel essai plus tard"
    }
  };

  let current = 'ar';

  /**
   * Safely detects the preferred language.
   * Works in browsers, Node.js and test environments.
   */
  function detect() {
    const browserNavigator =
      typeof navigator !== 'undefined' ? navigator : null;

    const languages =
      browserNavigator && Array.isArray(browserNavigator.languages)
        ? browserNavigator.languages
        : browserNavigator && browserNavigator.language
          ? [browserNavigator.language]
          : [];

    for (const language of languages) {
      const code = String(language || '')
        .slice(0, 2)
        .toLowerCase();

      if (Object.prototype.hasOwnProperty.call(LANGS, code)) {
        return code;
      }
    }

    return 'ar';
  }

  /**
   * Returns a translated string.
   * Falls back to Arabic when a translation is missing.
   */
  function t(key, vars) {
    if (typeof key !== 'string' || !key) {
      return '';
    }

    let value = STR[current]?.[key];

    if (value === undefined) {
      value = STR.ar[key];
    }

    if (value === undefined) {
      return key;
    }

    if (!vars || typeof vars !== 'object') {
      return value;
    }

    return value.replace(/\{(\w+)\}/g, (match, name) => {
      const replacement = vars[name];

      return replacement === undefined || replacement === null
        ? match
        : String(replacement);
    });
  }

  /**
   * Applies translations to the document or a supplied root element.
   */
  function apply(root) {
    if (typeof document === 'undefined') {
      return;
    }

    const html = document.documentElement;
    const body = document.body;

    const scope = root || document;

    if (!scope || typeof scope.querySelectorAll !== 'function') {
      return;
    }

    if (html) {
      html.lang = current;
      html.dir = LANGS[current].dir;
    }

    if (body?.classList) {
      body.classList.toggle(
        'lang-en',
        LANGS[current].dir === 'ltr'
      );
    }

    // Translate element text.
    scope.querySelectorAll('[data-i18n]').forEach((element) => {
      const key = element.dataset?.i18n;

      if (key) {
        element.textContent = t(key);
      }
    });

    // Translate HTML attributes.
    scope.querySelectorAll('[data-i18n-attr]').forEach((element) => {
      const definitions = element.dataset?.i18nAttr;

      if (!definitions) {
        return;
      }

      definitions.split(';').forEach((definition) => {
        const separatorIndex = definition.indexOf(':');

        if (separatorIndex === -1) {
          return;
        }

        const attribute = definition
          .slice(0, separatorIndex)
          .trim();

        const key = definition
          .slice(separatorIndex + 1)
          .trim();

        if (!attribute || !key) {
          return;
        }

        element.setAttribute(attribute, t(key));
      });
    });

    if (document.title !== undefined) {
      document.title = t('doc.title');
    }
  }

  /**
   * Changes the active language and updates the interface.
   */
  function setLang(code) {
    const normalizedCode = String(code || '')
      .slice(0, 2)
      .toLowerCase();

    current = Object.prototype.hasOwnProperty.call(
      LANGS,
      normalizedCode
    )
      ? normalizedCode
      : 'ar';

    apply();

    return current;
  }

  /**
   * Returns whether the active language uses RTL layout.
   */
  function isRTL() {
    return LANGS[current].dir === 'rtl';
  }

  return Object.freeze({
    LANGS,
    STR,
    detect,
    t,
    apply,
    setLang,
    getLang: () => current,
    isRTL
  });
})();

// Browser and Node.js compatibility.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MnarahI18n;
}

// Optional browser global.
if (typeof window !== 'undefined') {
  window.MnarahI18n = MnarahI18n;
}
