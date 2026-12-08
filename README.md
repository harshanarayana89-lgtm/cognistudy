# CogniStudy v2 — CBSE Class 9 Structured & Gamified Learning Platform

A ground-up rebuild designed to give CBSE Class 9 students a clear **Learn → Recall → Practice → Boss Battle** structure, real gamification (XP, Levels, Streaks, 1v1 Duels, Bosses, Badges), an AI Doubt Solver, and a **Protected Teacher / Admin Panel** backed by Supabase Postgres, Auth & Edge Functions.

## Quick Local Run (Demo Sandbox Mode)

Even before connecting Supabase, the app runs locally in **Demo Sandbox Mode** (persisted in `localStorage`) with seeded CBSE Class 9 chapters, students, and an instant **Student ↔ Admin** role switcher in the sidebar:

```bash
npm install
npm run dev
```

## Connecting Live Supabase (Database, Auth & AI Tutor)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase and run:
   - First: [`supabase/schema.sql`](./supabase/schema.sql) (tables, profile auto-trigger, and Row-Level Security)
   - Second: [`supabase/seed.sql`](./supabase/seed.sql) (starter CBSE Class 9 Maths, Science, SST, English chapters, flashcards, questions & badges)
3. Copy `.env.example` to `.env` and fill in your Project URL and Anon Key:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```
4. Sign up your teacher account in the app, then run this once in Supabase SQL Editor to promote yourself to Admin:
   ```sql
   update public.profiles
   set role = 'admin'
   where username = 'your_username';
   ```
5. **(Optional) Deploy AI Doubt Solver Edge Function**:
   ```bash
   supabase functions deploy ai-tutor
   supabase secrets set GEMINI_API_KEY=your_gemini_key
   ```

## Deploying to GitHub Pages (`cognistudy.app`)

A ready-to-use GitHub Actions workflow is included at [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), and [`public/CNAME`](./public/CNAME) is pre-configured for `cognistudy.app`.

1. Push this project to a GitHub repository (`main` branch).
2. In GitHub **Settings → Secrets and variables → Actions**, add:
   - Secret `VITE_SUPABASE_URL`
   - Secret `VITE_SUPABASE_ANON_KEY`
3. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
4. **Custom Domain (`cognistudy.app`)**:
   - Note: GitHub Pages gives `*.github.io` subdomains for free, while `.app` domains must be registered at a domain registrar (e.g. Porkbun, Cloudflare, Namecheap).
   - Once you own `cognistudy.app`, point its Apex `@` **A records** to GitHub Pages (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and `www` **CNAME** to `<your-github-username>.github.io`, then enable **Enforce HTTPS** in GitHub Pages settings.
   - If you want to preview on `<your-github-username>.github.io/<repo-name>/` first before buying `cognistudy.app`, temporarily delete `public/CNAME` and add Repository Variable `VITE_BASE_PATH=/<repo-name>/` in GitHub Actions variables.
