# Native assets

`adhan_short.wav` is the short notification sound used by Capacitor Local Notifications.
`ic_stat_icon.png` is a monochrome Android status-bar icon generated from the Mnarah app mark.

Run `npm run cap:sync:dev` after adding a native platform to copy these files and add Android permissions. For iOS, add `ios/App/App/Resources/adhan_short.wav` to the App target in Xcode under **Build Phases → Copy Bundle Resources**.

**Release check:** the bundled full Adhan recording and its derived short clip contain source metadata naming Ivan Wanda / the Madinah Adhan recording. Confirm and retain the necessary recording/derivative-use permissions before public distribution. A bundled file is not proof of a redistribution licence.
