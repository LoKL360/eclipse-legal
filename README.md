# Eclipse Stream — Supabase build

A static version of Eclipse Stream. No server, no hosting bill, no sleeping app.
The page is plain HTML, CSS and JS on GitHub Pages. Supabase stores the shared
library. TMDB, AniList and MangaDex are called straight from the browser.

## What changed from the app version

- No Node server. `server.ts` is gone.
- TMDB, AniList and MangaDex are called from the browser. All three allow it.
- Sync and the leaderboard use Supabase tables, not local files.
- The live source health check is gone. A browser cannot read another site's
  headers. All players are listed and you pick one.
- Mangapill and Atsumaru are gone. Those sites block browser requests. MangaDex
  still gives chapters and pages.
- Downloads and in-app updates are gone. The hosted page is always current, and
  video files are not saved.
- People can create an account. A signed-in library is saved to the account.
- Each visitor can set their own free TMDB key. The app stores it in the browser.
  Without one it uses a shared public key.

## Local run

```bash
npm install
cp .env.example .env.local   # then fill the values
npm run dev
```

## Supabase setup (10 minutes, free)

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. Paste `supabase/auth.sql` and run it. This makes the per-account library
   table. You can also do step 2 and 3 as one paste.
4. Optional: **Authentication → Sign In / Providers → Email** and turn off
   **Confirm email**. Then a new account works at once. If it stays on, the
   person must click the link in the email before the first login.
5. Open **Settings → API** and copy the Project URL and the `anon public` key.
6. Put them in `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
7. Deploy the MangaDex function. MangaDex blocks browser calls, so Manga and
   Manhwa need this one small function:

   ```bash
   npx supabase login
   npx supabase functions deploy mangadex --no-verify-jwt --project-ref YOUR_PROJECT_REF
   ```

   Then set `VITE_MANGADEX_PROXY` in `.env.local` to
   `https://YOUR_PROJECT.supabase.co/functions/v1/mangadex`.

   Without it, movies, series, Asian drama, India and anime still work. Manga
   and Manhwa show an empty list.

The anon key is public by design. Never use the service role key in this app.

A sync code is the only secret. Anyone with a code can read and write that one
library. Do not put private data in it.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository: **Settings → Secrets and variables → Actions**. Add
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MANGADEX_PROXY`, and
   optionally `VITE_TMDB_KEY`.
3. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds and
   publishes the site.

The same build works under `name.github.io/repo/` because asset paths are
relative.

## Free limits

- GitHub Pages: free for public repositories.
- Supabase free: 500 MB database, 5 GB out, 500,000 function calls. This build
  calls no functions, so only database reads and small JSON writes count.
- TMDB, AniList and MangaDex: free, with rate limits. Each visitor with their own
  TMDB key has their own limit.
