# Classfold / TutorFold

Mobile tuition centre management with courses, student profiles, monthly or yearly fees, and parent WhatsApp reminders.

## Vercel hosting

This branch runs as a Next.js app on Vercel. It uses Neon Postgres for centre accounts, session records, and saved tuition data. The existing Cloudflare deployment and its database are separate.

Required Vercel environment variables are `DATABASE_URL` from the Neon integration and `CLASSFOLD_ADMIN_KEY`, a randomly generated operator key of at least 32 characters. Keep both secret. The browser receives only an HTTP-only session cookie.

After connecting Neon, run `npm run db:migrate` once with `DATABASE_URL` available. Then deploy the Vercel project. Open `/admin` and sign in as `admin` with the operator password to create centre accounts. Each centre receives a temporary password and must replace it on first sign in. Visitors must sign in to access the centre dashboard.

## Local development

Use Node.js 22.13 or newer. Copy `.env.example` to `.env.local`, supply a development database URL and operator key, run `npm ci`, `npm run db:migrate`, then `npm run dev`.

The sample data is local to each browser. It is never copied into a real centre account. WhatsApp reminders open a draft message for review and are not sent automatically.
