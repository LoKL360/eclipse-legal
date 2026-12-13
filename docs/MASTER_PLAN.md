# Eclipse — master plan (v3)

Model: **phone to phone over data, plus a tiny store for the hours when one of
them is asleep.** No wifi needed. No relay of your own.

Last updated: 13 December 2026

---

## 1. Three honest facts

1. **A phone can call out. It cannot be called.** Mobile carriers put phones
   behind NAT, so a phone cannot accept a connection from the internet.
2. **Two phones can still meet.** They both call a small introducer, learn each
   other's address, and then talk directly. This is WebRTC. It works on data,
   on wifi, anywhere.
3. **A closed app receives nothing.** Not Android, not iOS, not a browser. So
   anything that must arrive while the app is closed has to wait on a server.

That is the whole design. Direct when both are awake, a small row when not.

---

## 2. The connector: a session code

This is your idea, written down as a spec. Phone A makes a session code in the
browser. You send it to the other phone once. The code is the meeting point and
the key. The server only passes two short encrypted texts.

```
 phone A                 introducer                phone B
 (awake)                 (Supabase, free)          (awake)
    │                         │                       │
    │ makes code 4K7Q-9XZ2-8M │                       │
    │──────────── you share it once ────────────────▶│
    │                         │◀── join room ─────────│
    │── offer, encrypted ────▶│── offer, encrypted ──▶│
    │◀── answer, encrypted ───│◀── answer, encrypted ─│
    │                         │                       │
    └──────── WebRTC data channel, direct ───────────▶│
              (no server in the middle)
```

### Code

- 12 characters from an unambiguous alphabet (no O/0, no I/1), shown as
  `4K7Q-9XZ2-8M`. About 60 bits of randomness.
- Easy to read aloud or type. Guessing it in the few minutes it lives is not
  possible: at 1,000 tries a second for 10 minutes, that is 0.0000000005% of the
  space.

### Derivation

```
room = "ecl-" + hex(sha256("eclipse-room:" + code)).slice(0, 32)
key  = PBKDF2-SHA256(code, salt = room, 100_000)   → AES-GCM 256
```

- The server only sees `room`, a hash. It cannot learn the code, so it cannot
  read the offer or the answer.
- Every message carries a 16-byte random tag and an AES-GCM tag. A wrong code
  fails at once, with no partial read.
- Payloads are the SDP and the ICE candidates, about 2 KB total. The Realtime
  message limit is 256 KB, so there is plenty of room.

### What the session does not do

- The room holds no data. It stops existing when both phones close. No row, no
  log, nothing to leak.
- A stranger who somehow learns the code still cannot write to your library:
  every record is signed with the sender's device key, and you only accept keys
  you paired with.
- Both phones show four words made from the two SDP fingerprints. If the words
  differ, someone is in the middle and the user taps Cancel.

### The rest

- About 1 in 5 connections cannot go direct, more on mobile carriers. Those need
  a relay (TURN). Free tiers exist: Turnix 10 GB/month, Open Relay 20 GB, Xirsys
  and Metered 500 MB. Add one only when users complain.
- A page cannot accept connections, and a phone on data cannot be reached from
  outside. So the page is the *connector*, never the *server*. The session code
  fits that role exactly.

---

## 3. When the other app is closed

The only way is store-and-forward:

| Moment | Who writes | Where |
| --- | --- | --- |
| A is online, B is asleep | A writes A's own snapshot | A's row |
| B opens the app | B pulls A's row and merges | on B's phone |
| Both online | direct channel, no row needed | nothing stored |

One rule to say out loud: **A cannot update B's numbers for him.** A has no way
to know what B watched. The server holds each person's own last snapshot, and the
other side reads it later. That is how every chat app works, and it is the only
model that survives a closed app.

Cost of that store: one small row per user, a few hundred bytes per title. The
code already saves only counts, so 500 MB is not a worry.

If you want the "ping" feeling — a nudge when a friend's data is ready — use Web
Push or FCM. Both are free, and neither needs a server of yours.

---

## 4. Security

- **Keys on the phone.** Each install makes a P-256 key pair on first launch.
  The public key is the user's node card, shown as a QR code. No account, no
  email.
- **Vault.** The library and profile are encrypted with AES-GCM. The key comes
  from the user's passphrase, stretched with PBKDF2. Only the ciphertext is
  written to disk.
- **Pairing.** Share a session code once. Both phones show the same four words.
  After that, every message is signed, and each side checks the other's
  signature before it reads a byte.
- **The introducer and the store see only ciphertext** if we encrypt before
  upload. Do that: the row holds an encrypted blob.

---

## 5. Phases

### Phase 0 — keys, vault, passphrase (2 days, web + APK)
- Key pair on first launch, node card with a QR.
- Encrypted vault, one-time migration of the current library.
- This is the base every other phase needs.

### Phase 1 — the connector (3–4 days, web + APK)
- Session code screen: Make a code, or Join with a code. Copy, share or QR.
- Supabase Realtime channel as the introducer: 2 million messages a month free,
  200 live connections. The handshake writes nothing to the database.
- WebRTC data channel between the two phones, then the pull sync.
- The code is also how you add a friend: once paired, the other side's device key
  is remembered, so the next sync needs no code.
- Works on mobile data. No wifi, no hotspot, no local network permission.

### Phase 2 — store and forward (1–2 days)
- Push an encrypted snapshot to `user_libraries` when the app closes or after a
  change, at most once a minute.
- On open, pull if the peer is not reachable.
- Result: sync is never lost, only delayed. No server process to run.

### Phase 3 — relay for the hard networks (1 day, only if needed)
- Add a free TURN service so the 1-in-5 cases still connect.
- Keep it behind a flag, so a broken relay never blocks the direct path.

### Phase 4 — the APK (4–5 days)
- WebView shell, update popup, back button.
- Native vault with keys in the Android Keystore.
- Optional: local wifi sync as a bonus, since it is free once the protocol exists.

### Phase 5 — friend stats
- Only the numbers a friend may see, over the same channel.
- No live presence.

---

## 6. What still breaks, and what to tell users

| Case | What happens | Answer |
| --- | --- | --- |
| Both online, normal networks | direct, instant | nothing |
| One of them on a strict carrier | no direct path | relay, or wait for the store |
| One app closed | no message can arrive | store and forward, next open |
| Phone in airplane mode | nothing | next open |
| Both closed | data sits in the store | next open |

Promise: **your data syncs within a minute of you both being online. Never
instantly while one is closed.** No app can break that rule.

---

## 7. Cost

| Item | Free limit | Our use |
| --- | --- | --- |
| Supabase database | 500 MB, pauses after 7 idle days | tiny |
| Supabase Realtime | 2M messages/month, 200 connections | a few per sync |
| Web Push / FCM | free | optional nudges |
| TURN | 10–20 GB/month free | only the hard cases |
| GitHub Pages + Releases | free | site and APK |

Risk: the free Supabase project pauses after 7 days with no use. Then both the
introducer and the store are down until you unpause it. A daily request fixes it.

---

## 8. Where to put a big file, if we ever need one

Numbers checked 13 December 2026.

| Provider | One file up to | Kept how long | Downloads | Verdict |
| --- | --- | --- | --- | --- |
| **Cloudflare R2** | 5 TB (S3 multipart) | while the account lives | **free, no quota** | the best fit |
| GitHub Releases | 2 GB | while the repo lives | free, no quota | good for updates only |
| Supabase Storage | 50 MB | while the project lives, pauses when idle | 5 GB/month | not for sharing |
| Firebase Storage | 10 MB per file on the free "Spark" plan | while the project lives | 1 GB/day | tight |
| Direct phone to phone (WebRTC) | no limit | the session | no limit | free, both must be awake |

**Pick R2** if you want one place that holds a 10 MB file forever and lets
anyone download it any number of times. Free:

- 10 GB stored, so about 1,000 files of 10 MB.
- 1 million writes and 10 million reads a month.
- Egress to the internet costs nothing. No quota, no surprise bill.

That is the only mainstream free tier where downloading is not metered. Every
other one caps downloads or pauses the project.

But note what the app actually needs: the handshake is 2 KB, and a whole
library with counts is about 25 KB. A 10 MB blob is only needed for something
like a photo backup. Do not build on R2 until a real feature needs it.

### The introducer, if Supabase gets in the way

Cloudflare Workers free: 100,000 requests a day, and Durable Objects give a
WebSocket room with hibernation. Incoming WebSocket messages are billed at 20 to
1, so the daily request budget goes far. No monthly message quota like Supabase
Realtime has. This is the clean upgrade path, not the first step.

---

## 9. What users will complain about

Written from the code as it stands today. Worst first. This is the list to
answer before launch, not after.

### A. Lose my data (the ones that end trust)

| # | Complaint | Cause | Guard |
| --- | --- | --- | --- |
| A1 | "I opened it after a week and my whole list is gone" | Safari deletes site storage after 7 days of no use. Private mode and a full disk also drop writes, and `setStoredWatchlist` swallows the error | Tell the user to install to Home Screen. Show a real error when a save fails. Offer the export file |
| A2 | "I cleared my browser and lost 2 years" | No login means local only, and nothing warns | Ask for the passphrase/login once at the start, and offer export before any clearing |
| A3 | "I forgot my password, the account is gone" | Names are fake emails, so there is no reset mail | Make a recovery code at signup, shown once. Allow a password change while signed in |
| A4 | "My stuff is gone from my new phone's library page" | The cloud holds counts only. The story text comes from a second fetch, and if that fails the title looks empty | Show the poster and name (already in the stub). Retry the fetch. Never show a blank card |
| A5 | "It said saved, but it was not" | A push after the 1.2 s debounce can be cut by closing the tab | Push on `visibilitychange` to hidden. Show a "Not saved" chip until the push returns |

### B. Login and account

| # | Complaint | Cause | Guard |
| --- | --- | --- | --- |
| B1 | "It logged me out for no reason" | `getCurrentAccount` calls `getUser()` and signs out on **any** error, including offline | Only sign out on 401/403. On a network error, keep the saved session |
| B2 | "Login is broken today" | The free Supabase project pauses after 7 idle days, and the raw error is shown | Map the error to "Service is waking up, try again in a minute". Keep a daily ping |
| B3 | "Wrong password" with a right password | Name printed with a capital or a space maps to a different fake email | Lowercase and trim on both sides. Show the exact name that was tried |
| B4 | "My friend cannot find me" | Handle search is case and dash sensitive | Normalise before the query, and allow a copy button |

### C. Sync between phones

| # | Complaint | Cause | Guard |
| --- | --- | --- | --- |
| C1 | "The old copy won" | `lastWatched` is the device clock. A phone with a wrong clock breaks the merge | Use a server stamp for the cloud copy. Use the higher counter when clocks are far apart |
| C2 | "It never connects" | About 1 in 5 networks need a relay | Say why, offer the code again, fall back to the store |
| C3 | "The code does not work" | Case, spaces, or the room died after both phones closed | Accept the code with or without dashes, any case. Say "code expired, make a new one" |
| C4 | "My friend sees my whole list" | Sharing default too wide | Off by default. Only numbers, never titles |

### D. Loading

| # | Complaint | Cause | Guard |
| --- | --- | --- | --- |
| D1 | "The app is empty" | A catalog source is down, rate limited, or has no key | Say which part failed, keep the last page on screen, offer a retry |
| D2 | "Covers are blank" | The image proxy or the poster host fails | Fall back to the first letter block that already exists |
| D3 | "Stuck on a spinner" | A fetch that never settles | Time out after 15 s and show the error |
| D4 | "I still see the old version" | The browser served a cached bundle | A version chip in the corner. The update popup already covers the APK |

### E. Small but loud

- Back button closes the site instead of closing the drawer. Add history state.
- Streak resets at the wrong hour. Use the local date, not UTC.
- The counter goes past the total. It is clamped, but show "done" instead of nothing.
- Two taps on + count twice on a slow phone. Disable for 300 ms.

### What to fix before launch

1. B1: do not sign out on a network error. It is the cheapest real bug and looks
   like data loss to the user.
2. A1 and A2: a storage error must never be silent.
3. A3: a recovery code, or people will lose accounts.
4. A5: push on hide, and show the save state.
5. D1: never show an empty screen without a reason and a retry.

---

## 10. The circle model (your idea, made safe)

Your seed: *share the key, let the last online user hold everyone's data, load
changes back and forth.* The goal is right. One key for all is the only part
that has to change, and the fix is small.

### 10.1 One key per person, one locked box per friend

- Every install makes its own key pair. The private half never leaves the phone.
- A backup for a friend is encrypted **to that friend's public key** (ECDH P-256,
  then HKDF, then AES-GCM). Only he can open it, and only on the phone that holds
  his private key.
- So a phone that carries copies can hold ten locked boxes and open none of them.
  That is the safe version of "the last online user holds everyone's data".
- Each box is signed by its owner. A carrier cannot invent or edit a box.

### 10.2 Three rules, and they settle everything

1. **Only the owner writes the owner's data.** A friend can carry your numbers,
   never make them. This kills the "A updates B's stats" problem for good.
2. **A carrier cannot read what it carries.** One key per person, not one key for
   all. Your shared-key idea, but locked per friend instead of per app.
3. **A copy is never the truth.** The truth is the copy with the owner's newest
   signature. A phone that holds an older copy offers it and loses.

### 10.3 The flow a user sees

```
1. Install, pick a name and a password.  App makes a recovery code, shown once.
2. The app makes a key pair. Nothing to set up.
3. Search a friend by ID, add him. His phone gets a locked box of your library.
4. He adds you. Now both phones hold a box for the other, plus the app's own row.
5. Both use the app. On open, sync. On close, save.
6. New phone? Log in, tap "Restore". Any friend's phone hands the box back,
   or the row restores your counts if no friend is awake.
```

No screen says "encryption", "key" or "node". One screen says "Restore from a
friend", one says "Keep a backup with 2 friends".

### 10.4 Where the copies live

| Copy | Who holds it | Can it be read by the holder? | Survives |
| --- | --- | --- | --- |
| Your phone | you | yes | until the phone dies |
| Friend's phone | each paired friend | **no** | while that friend uses the app |
| Your row | Supabase | no (encrypted to you) | the project lives |
| Export file | you choose | yes | forever |

Ask for 2 backup friends, not 1. One friend who stops using the app is a lost
backup. Two friends plus the row is enough.

### 10.5 Sizes and cost

- One box is about 25 KB for a 100-title library. Ten friends is 250 KB.
- A carrier needs no extra server, no account and no permission.
- The row stays tiny, so the free Supabase plan holds tens of thousands of users.
- Total cost for the whole scheme: $0.

### 10.6 What happens when things go wrong

| Case | Result | What the user sees |
| --- | --- | --- |
| One friend stops using the app | the other friend and the row still hold you | nothing |
| All friends gone | the row restores counts, titles come from the catalog | "Restored from backup" |
| Friend's phone is stolen | a locked box is taken, but it cannot be opened | nothing |
| Someone claims to be you | his box fails your signature | "This backup is not valid" |
| No network at all | local copy only | offline chip |
| Forgotten password | recovery code | "Use your recovery code" |

### 10.7 What to build, in order

1. Key pair per install, vault key from the passphrase. (Phase 0, needed for all.)
2. Recovery code at signup. Cheap, and it removes the worst complaint.
3. Locked box create, sign, store. One friend, one box, on the same screen that
   already adds a friend.
4. Restore from a friend. One button, one list of friends, one pick.
5. Backups on open and on close, best effort, never blocking the UI.
6. Then the live connect (session code + WebRTC), if you still want it. It adds
   speed, not safety.

Items 1–5 give the whole promise: your data lives on phones, not on a paid
server, and it comes back after a new phone or a cleared browser.

---

## 11. Percentile and achievements, no board

No list of names. No ranks. The user only ever sees two things: **how he compares
as a percentage**, and **what he has earned**. A board makes 99 people feel small.
A percentage gives everyone a number to beat.

### 11.1 What the user sees

```
  Top 8% this week · 214 people
  Top 12%  hours        Top 31%  finished
  Top 4%   streak
```

- Never "you are 47th". Never a list. Only a bucket: top 1, 5, 10, 25, 50.
- Round to the kinder bucket, and never show "bottom". Under 50% the line just
  says "Halfway there".
- If fewer than 50 people have opted in, hide the numbers: "Not enough people
  yet." A percentage of 12 people is noise.
- Your circle gets one small line, because friends already know each other:
  "2nd of your 6 friends this week". No list, no board.

### 11.2 How it is computed

One function on the server, one number back:

```sql
select count(*) filter (where hours_week > me) as above,
       count(*)                              as pool
from profiles where share_stats;   -- opt in only
```

`percent = ceil(100 - above / pool * 100)`, then snapped to a bucket. Nothing
else is returned, so a percentile cannot be scraped into a list of names.

The weekly number needs one snapshot per user per week: about 250 bytes.
500 MB holds tens of thousands of user-years of history.

### 11.3 Achievements

The app already has 8 badges with progress bars in `ProfilePage.tsx`. Keep those
as the base, then add two kinds that hit harder.

**A. Numbers** (already there): First Step, Finisher x10, Marathon 24h, Streak 7d,
Collector 50, Explorer 4 lanes, Binge 100, Chapters 50.

**B. Order and completion** — your "chronological" idea, made concrete:

| Badge | Test | Why it feels good |
| --- | --- | --- |
| **In Order** | every season of one show finished, in season order | proves a real run, not a pile |
| **No Skips** | all known episodes of a show counted, none missing | completionism |
| **Release Order** | a franchise finished by release year, not watch order | the nerd badge |
| **Clean Run** | 3 titles finished with zero dropped | tidy streak |
| **Back to Back** | 7 straight days, at least one episode each | daily hook |
| **One Sitting** | 5 episodes in one day | the shareable one |

**C. Percentile badges**, weekly, they expire: **Top 10% this week**, **Top 1%
this week**. Last week's stays in the shelf, grey, with the date. They cost
nothing to store and they reset the race every Monday.

### 11.4 Rarity and level

- Under every badge: **"3% of people have this"**. One nightly `badge_counts`
  table, a count per badge, no names. This single line is what makes a badge feel
  like something.
- A **level ladder** replaces the single rank word: Newcomer, Rising Fan, Regular,
  Binge Master, Marathoner, Archivist, Eclipse Legend. The current `rank()` map in
  `ProfilePage.tsx` already does this; add a progress bar to the next step.
- **Secret badges**: shown as a silhouette with a hint ("Finish something at 3 am").
  Never reveal the test until it is earned. Curiosity beats a checklist.

### 11.5 Rules for the dopamine

- One toast per badge, never a wall of them. Queue the rest for the shelf.
- Confetti at most once per session (`canvas-confetti` is already installed).
- No push notification that shames. In-app only.
- No red arrows and no "you fell behind". A missed week is silent.
- Everything is computed from local data, so the shelf opens offline.

### 11.6 Cheating, told straight

Every tracker trusts the person typing. So numbers can be faked, and a percentile
can be gamed by one person. Keep it honest in these ways:

- Cap the impossible: 24 hours per day, and 8,760 hours per year of account age.
- Mark a single save that jumps above 8 hours; show it as a rate, not an insult.
- Percentiles are opt in, numbers only, no names.
- Circle numbers come from signed cards, so nobody can edit a friend's line.

---

## 12. First run, step by step

New user, from the first tap to inspecting a friend's profile. Each step says
what the user does, what the app does, and what happens when it fails.

**1. He opens the link.** Hero screen, one button: Enter. A small line under it:
"Add to Home Screen to keep your list safe."

**2. The notice.** "This is your tracker." Three lines, one tick box: *I will use
official sources for the titles I track.* Button: Enter Eclipse. Disabled until
the tick.

**3. The tour.** Five steps that point at real buttons: tabs, first card, Library,
login, Friends. Skip is always visible.

**4. Pick three.** "Start with three titles you are watching now." 12 popular
posters with a + on each. A count shows 0 of 3. Skip is allowed. Anything he
picks is saved to the phone at once, and the badge **First Step** lights up.

**5. The save line.** A small toast: *Saved on this phone.* This is the moment he
learns the app keeps his list.

**6. Keep it safe.** A plain sheet: *Your list lives on this phone. A name and a
password make it come back on a new phone.* Two fields, then Create, or Not now.
No email, no confirm mail, no jargon.

**7. The recovery code.** After signup: a 16-letter code, shown once. Copy button
and a tick: *I saved it.* A line: *This is the only way back if you forget the
password.* Not skippable without the tick.

**8. Home, with something on it.** The profile card already shows a real number:
hours, one title in progress, streak 1. Confetti once. The next goal is visible:
*Finisher 0/10*.

**9. He opens Friends.** His own card first: `ECL-7K2M9Q` and a Copy button. One
line: *Send this to a friend, or paste his.* A field, then Add.

**10. He pastes a friend's ID.** The app looks it up and shows the card before he
commits: name, hours, finished, streak. Button: Add. If the ID is wrong:
*No user with that ID.* If the person hides his numbers: *This person keeps his
numbers private.*

**11. The friend appears in the list.** One row: avatar letter, name,
`hours · finished · streak`, a small badges count, and a green dot if the card is
fresh. The list works offline, because cards live on the phone.

**12. He taps the friend.** A profile view, read only: avatar and level, an hours
ring, six small tiles, the friend's top four badges with rarity lines, recently
finished posters, and a footer: *Last seen 2 days ago*.

**13. He offers a backup.** One button: *Keep a backup with him.* A short line
says why: *He cannot open it. Only you can.* After the swap, a shield icon sits on
both rows. This is the circle model, and it is the only "server" the user sees.

**14. The percentage appears.** After 10 titles or 3 days: *Top 38% this week ·
214 people.* No names, no list. He taps it and sees the three small buckets.

**15. Next open.** One "New" dot on Achievements, the weekly percentage card, and
"2nd of your 6 friends this week". That is the loop: count, compare, collect.

### The rule behind all 15 steps

Nothing asks him to understand keys, servers or sync. Three things are always
true: his list is saved, his backup is somewhere else, and his progress is
visible. Every other idea in this plan exists to keep those three true.

---

## 13. Build order

1. Keys + vault + recovery code.
2. Signed card + locked box on the Friends screen.
3. Restore from a friend, plus the tiny row as the always-awake copy.
4. Percentile card and the order badges.
5. Rarity counts and the level ladder.
6. Session code and WebRTC for a live connect.
7. Relay only if real users hit the wall.
8. APK shell.

Items 1–4 carry the whole promise: the list is safe, it comes back, and the user
sees where he stands without seeing a board. Build those first.
---

## 14. Cloudflare: what it is for, and when to move

We planned Cloudflare for three jobs. Only one of them is a data store.

| Job | Service | Free numbers (checked 13 Dec 2026) | Status |
| --- | --- | --- | --- |
| Big files, unlimited downloads | R2 | 10 GB stored, 1M writes, 10M reads a month, **egress free** | later, if a feature needs it |
| The connector (session code) | Workers + Durable Objects | 100k requests a day, 5 GB SQLite, WebSockets | later, when Supabase Realtime gets tight |
| Relay for the 1-in-5 networks | TURN (Cloudflare or Turnix) | Cloudflare TURN is paid per GB outside the SFU, Turnix gives 10 GB | later |

### The part people miss

D1 is not a bigger database. The free plan is **500 MB per database**, and
500 MB is exactly the Supabase number, plus a 5 GB account total across 10
databases. What you gain is no pause and 5 GB of shared storage, not one huge
table.

Auth is the real cost. Supabase gives username and password, sessions, hashed
passwords and row rules for $0. On Cloudflare you write all of that yourself:
password hashing, session tokens, reset, rate limits. That is the riskiest code
in any app, and it is the code we would be writing from scratch.

### So: keep both, in this order

1. **Now:** Supabase. It holds three small tables and the login, it is tested,
   and it costs nothing. The 7-day pause is handled by the daily ping workflow.
2. **When the data approaches 500 MB:** keep the login on Supabase, move the
   library rows to D1 behind a Worker, and shard users across the 10 free
   databases. The app talks to one Worker URL, so the client barely changes.
3. **When live sync becomes the main feature:** put the session-code introducer
   on Durable Objects. They do WebSockets and hibernate for free, so a room
   costs nothing while nobody is in it.
4. **When a big file feature appears:** R2, because downloads there are free.

There is no reason to migrate today. There is a reason to keep the data layer
behind `src/services/cloud.ts`: it is the only file that would change.
---

## 15. Background use and notifications

Two separate things people mix together. One cannot be done in this build. The
other can, but only when there is something worth sending.

### Background use

| Build | Can it work while closed? | What is needed |
| --- | --- | --- |
| Web app / PWA | **No** | Browsers stop the page when it is closed or hidden for a while. There is no permission to ask for. |
| Android APK | Yes, with limits | A foreground service with a visible notification, the notification permission (Android 13+), and often a battery exemption the Play Store dislikes |

So there is nothing to ask the user for in the web app. Any "allow background
sync" switch there would be a lie. Sync happens when the app is open, and the
save-on-close code already covers the last second.

The honest promise stays: **open the app and it syncs.** Not "it syncs while
you sleep".

### Notifications

- No notification is sent today, so there is nothing to switch off yet.
- A browser can ask for permission, but the prompt should come **after** a switch
  inside the app, when the user turns something on, never at first launch.
- Sending a push needs one small sender: a Worker or an Edge Function that holds
  the push key. That is the only new server piece, and it waits for a feature.
- The first feature that deserves a notification is "your friend's backup is
  ready", or the weekly percentage. Nothing before that.
- Every switch starts **off**. One screen in Profile: "Nudges", with one toggle.

### What to build, and when

1. Nothing now. There is no feature to notify about.
2. When the APK exists: ask for the notification permission with one plain
   screen, and add the "Serve while open" switch that runs the local server.
3. When a badge or backup needs a nudge: add the sender, then the toggle.
