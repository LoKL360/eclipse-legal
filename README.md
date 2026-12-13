# Eclipse

A tracker for the movies, series, anime and dramas you watch. One screen shows
what you finished, what is ongoing, and how many hours that is.

**[Open in the browser →](https://lokl360.github.io/eclipse-legal/)**

**[Download the Android app (1.1 MB) →](https://github.com/LoKL360/eclipse-legal/releases/latest/download/Eclipse-1.1.0.apk)**

## Android

1. Tap the download link on the phone.
2. If Android asks, allow installs from this source.
3. Open the downloaded file and install.
4. Start with the 30-second tour.

The app needs Android 8.0 or newer. It keeps its own copy of the site, so it
opens without a network. A new version comes as a new APK on
[Releases](https://github.com/LoKL360/eclipse-legal/releases).

## What it does

- **Your list.** Movies, series, anime, Asian drama and Indian titles. Search,
  add, then set the episode or the run time you finished.
- **Real numbers.** Titles, covers, cast, seasons, reviews and run times come
  from TMDB and AniList. The app adds nothing it did not read.
- **Hours, streaks and badges.** Watch time is counted from real run times.
  Badges mark totals, streaks and a full series finished.
- **Where to watch.** Each title links to its official pages.
- **A friend list.** You can follow a few people and see their totals.
- **A lock.** Profile → **Lock this phone** seals the list on the phone with a
  passphrase. You get a recovery code once. Write it down.

There is no video playback and no player checker in this build.

## Sync and cost

The site is static files on GitHub Pages. Supabase holds the account and one
small row per person with the counts. The phone calls TMDB and AniList itself.
There is no server to pay for and nothing to keep awake.

The cloud row holds counts, not titles or history. The lock on the phone
protects the list on that phone, not that row.

## Local run

```bash
npm install
npm run dev
```

## Android build

```bash
npm run build
rm -rf android/app/src/main/assets/www/*
cp -r dist/* android/app/src/main/assets/www/
cd android
./gradlew assembleRelease
```

The APK is at `android/app/build/outputs/apk/release/app-release.apk`.
The signing key is `android/eclipse.jks`, which is not in git. Keep it safe:
without it, an update cannot install over the old app.

## Layout

```
src/       the web app (React, Vite, Tailwind)
android/   the Android shell (Kotlin WebView over the bundled build)
docs/      the plan
supabase/  the table definitions
```

## Keys

The Supabase anon key and the fallback TMDB key are public by design. Never put
a Supabase service role key in this app.
