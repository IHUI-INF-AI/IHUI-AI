import 'dotenv/config'
import { syncRankings, syncTrendingMetrics } from '../src/jobs/ai-world-sync.js'

process.env.SYNC_PROXY_URL = process.env.SYNC_PROXY_URL || 'http://127.0.0.1:7897'
process.env.HTTP_PROXY = process.env.HTTP_PROXY || 'http://127.0.0.1:7897'
process.env.HTTPS_PROXY = process.env.HTTPS_PROXY || 'http://127.0.0.1:7897'

const rank = await syncRankings()
const okRank = rank.filter((r) => r.status === 'success').length
const failRank = rank.filter((r) => r.status === 'failed').length
console.log('RANK', JSON.stringify({ ok: okRank, fail: failRank, items: rank.reduce((s, r) => s + r.itemCount, 0), results: rank.map((r) => ({ source: r.source, status: r.status, items: r.itemCount, error: r.error })) }))

const trend = await syncTrendingMetrics()
const okTrend = trend.filter((r) => r.status === 'success').length
const failTrend = trend.filter((r) => r.status === 'failed').length
console.log('TREND', JSON.stringify({ ok: okTrend, fail: failTrend, items: trend.reduce((s, r) => s + r.itemCount, 0) }))
process.exit(failRank + failTrend === 0 ? 0 : 1)
