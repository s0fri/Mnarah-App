# Store release checklist and listing text
## Listing (my wording: review it)
- ar: منارة: أذكار الصباح والمساء وبعد الصلاة، مع الأذان وأوقات الصلاة بحسب موقعك. بلا إعلانات وبلا تتبّع.
- en: Mnarah: morning, evening and after-prayer adhkar with Adhan and prayer times for your location. No ads, no tracking.
- fr: Mnarah : invocations du matin, du soir et après la prière, avec adhan et heures de prière selon votre position. Sans publicité ni suivi.
Do not claim "verified" or name a source/translator in the listing until the data is actually reviewed.

## Before submitting
- [ ] Verified data built with `npm run build:data` (no `--dev`)
- [ ] Icons (512 + maskable), screenshots (phone, tablet), Play feature graphic
- [ ] Privacy policy at a public URL; Play "Data safety" and Apple "App Privacy" answers match docs/PRIVACY.md
- [ ] Real appId; signing keys backed up safely
- [ ] Device tests from docs/NATIVE.md; Arabic/French/English screenshots checked for layout
- [ ] Firebase: key restricted, App Check, rules deployed, Authorized domains
- [ ] Apple: Sign in with Apple is required if the iOS app offers other third-party sign-in such as Google; otherwise offer guest only on iOS. Apple rejects thin web wrappers: native Adhan notifications and offline use are your answer.

## Money
The app promises "no ads". Options that keep the promise: free app with an optional one-time supporter purchase, or donations (on iOS, digital purchases must use Apple's IAP). If you choose ads, update app text, privacy policy and store forms together and block categories you do not accept.
