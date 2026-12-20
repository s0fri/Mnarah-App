# iOS / Android (Capacitor)
1. Edit `capacitor.config.json`: set a real `appId` (e.g. `com.yourname.mnarah`).
2. `npm install`, then `npm run cap:sync` (builds data, copies the web app to `www/`, syncs).
3. `npx cap add android` and `npx cap add ios` (iOS needs a Mac with Xcode and CocoaPods).
4. Adhan sound: copy `native-assets/adhan_short.wav` to `android/app/src/main/res/raw/` and add it to the Xcode target (Copy Bundle Resources). iOS plays notification sounds up to 30 s, so the clip is 28 s; tapping the notification opens the app.
5. Android: permissions `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM` (Android 12+: user must allow exact alarms), `ACCESS_COARSE_LOCATION`; add a notification icon `ic_stat_icon`.
6. iOS: Info.plist `NSLocationWhenInUseUsageDescription` ("To calculate prayer times for your location").
7. Test on real devices with the app closed: Adhan at each time, after reboot, after a time-zone change, in battery-saver mode. Some Android brands (Xiaomi, Huawei, Samsung) kill background apps; tell users to disable battery optimization for Mnarah.

The OS holds a limited number of pending notifications (iOS: 64), so the app re-fills the next days each time it opens. A user who does not open the app for about a week stops receiving them; say so in the store description.
