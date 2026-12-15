import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractPromMetricNames } from '../lib/promql-metric-names.mjs'

test('extractPromMetricNames: 识别 selector、range 与函数首参', () => {
  const text = [
    'sum(rate(http_requests_total{job="api"}[5m]))',
    'histogram_quantile(0.9, rate(latency_bucket[1h]))',
  ].join('\n')
  assert.deepEqual(extractPromMetricNames(text).sort(), [
    'http_requests_total',
    'latency_bucket',
  ])
})

test('extractPromMetricNames: 不把 by 分组标签误判成指标', () => {
  assert.deepEqual(
    extractPromMetricNames('sum by (provider) (rate(ai_calls_total[5m]))'),
    ['ai_calls_total'],
  )
})
