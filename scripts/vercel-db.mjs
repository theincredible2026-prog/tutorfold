import {neon} from '@neondatabase/serverless'

if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required')
const sql=neon(process.env.DATABASE_URL)
await sql`CREATE TABLE IF NOT EXISTS accounts (
  username TEXT PRIMARY KEY,
  digest TEXT NOT NULL,
  temporary BOOLEAN NOT NULL DEFAULT TRUE,
  failures INTEGER NOT NULL DEFAULT 0,
  until_time BIGINT NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  data JSONB NOT NULL
)`
await sql`CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT REFERENCES accounts(username) ON DELETE CASCADE,
  admin BOOLEAN NOT NULL DEFAULT FALSE,
  expires BIGINT NOT NULL
)`
await sql`CREATE INDEX IF NOT EXISTS sessions_username_idx ON sessions(username)`
console.log('Classfold database tables are ready')
await sql`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS self_registered BOOLEAN NOT NULL DEFAULT FALSE`
await sql`ALTER TABLE accounts ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`
await sql`CREATE TABLE IF NOT EXISTS signup_limits (client TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires TIMESTAMPTZ NOT NULL)`
await sql`CREATE TABLE IF NOT EXISTS funnel (
 visit uuid PRIMARY KEY, started timestamptz NOT NULL DEFAULT now(),
 source text NOT NULL, entry text NOT NULL, events text[] NOT NULL)`
await sql`CREATE INDEX IF NOT EXISTS funnel_started ON funnel(started)`
await sql`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS signup_visit uuid`
