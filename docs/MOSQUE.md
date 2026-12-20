# Mosque / big-screen display
Open `display.html` full-screen on a TV or mini-PC (Chrome kiosk: `chrome --kiosk --autoplay-policy=no-user-gesture-required URL`).

    display.html?city=algiers&lang=ar&name=My%20Mosque&iqama=Fajr:25,Isha:10&silence=10

| Parameter | Meaning |
|---|---|
| `city` or `lat`+`lon` | Place (city ids in `js/cities.js`) |
| `lang` | `ar`, `en`, `fr` |
| `name` | Mosque name in the header |
| `method` | `auto` (default) or `algeria`, `mwl`, `egypt`, `ummalqura`... |
| `adjust` | Minutes per prayer, e.g. `Fajr:2,Isha:-1` (match your official timetable) |
| `iqama` | Minutes after adhan per prayer. Defaults are only examples: set your mosque's own |
| `silence` | Minutes of the "please silence phones" screen after iqama (0 = off) |
| `adhan=1`, `volume` | Play the Adhan at each time (touch the screen once after loading) |
| `rotate` | Seconds per adhkar (default 25); panel stays hidden until verified data exists |
| `hijri` | Hijri date offset in days, e.g. `-1` |
| `h12=1` | 12-hour clock |

Keeps the screen awake, works offline after first load, reloads itself at midnight, drifts slowly to prevent burn-in. Friday Dhuhr is labelled Jumu'ah.
