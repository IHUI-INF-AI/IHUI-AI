import fs from 'node:fs'
import postgres from 'postgres'

const rows = JSON.parse(fs.readFileSync(new URL('./_ai-world-copy.json', import.meta.url), 'utf8'))
const sql = postgres(process.env.DATABASE_URL, { max: 2 })
let updated = 0
for (const r of rows) {
  const res = await sql`
    UPDATE ai_world_items
    SET summary = ${r.summary}, content = ${r.content}, status = 1, updated_at = now()
    WHERE kind = ${r.kind} AND source = ${r.source}
    RETURNING id
  `
  updated += res.length
}
const [stats] = await sql`
  SELECT count(*) FILTER (WHERE kind='app' AND status=1) AS apps,
         count(*) FILTER (WHERE kind='tool' AND status=1) AS tools,
         count(*) FILTER (WHERE kind IN ('app','tool') AND status=1 AND (content IS NULL OR btrim(content)='')) AS empty_content
  FROM ai_world_items
`
console.log('COPY_UPDATE ' + JSON.stringify({ updated, ...stats }))
await sql.end()
process.exit(0)
