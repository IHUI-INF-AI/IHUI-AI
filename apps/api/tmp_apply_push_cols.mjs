import fs from 'node:fs'
import postgres from 'postgres'

const envPath = 'C:/IHUI-AI/.worktrees/sync-429b/apps/api/.env'
const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
let dbUrl = ''
for (const line of lines) {
  if (line.startsWith('DATABASE_URL=')) dbUrl = line.slice('DATABASE_URL='.length).trim()
}
if (!dbUrl) throw new Error('DATABASE_URL missing')
const sql = postgres(dbUrl, { max: 1 })
try {
  await sql.unsafe(`
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_claimed_at timestamp with time zone;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_sent_at timestamp with time zone;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_attempts integer DEFAULT 0 NOT NULL;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_error text;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_next_retry_at timestamp with time zone;
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_delivered_at timestamp with time zone;
    CREATE INDEX IF NOT EXISTS notifications_push_retry_idx ON notifications (push_next_retry_at, push_sent_at);
    ALTER TABLE device_tokens ADD COLUMN IF NOT EXISTS manufacturer varchar(50);
    ALTER TABLE device_tokens ADD COLUMN IF NOT EXISTS device_model varchar(100);
    ALTER TABLE device_tokens ADD COLUMN IF NOT EXISTS os_version varchar(50);
  `)
  const cols = await sql`
    select column_name from information_schema.columns
    where table_name = 'notifications'
      and column_name in ('push_claimed_at','push_sent_at','push_attempts','push_error','push_next_retry_at','push_delivered_at')
    order by column_name
  `
  console.log(JSON.stringify({ ok: true, columns: cols.map((c) => c.column_name) }))
} finally {
  await sql.end({ timeout: 5 })
}
