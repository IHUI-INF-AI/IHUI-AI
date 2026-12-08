<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI SLO 基线(2026-11-30,Q1-D1)

本文件是 `monitoring/prometheus/slo.yml` 的口径说明。规则已经由 Prometheus 热加载,不是纸面指标。

## 一、目标

| 维度          | SLO(30 天)   | 预算        | 判据                                               |
| ------------- | ------------ | ----------- | -------------------------------------------------- |
| API 成功率    | 99.9%        | 错误率 0.1% | `http_requests_by_status{job="api",status=~"5.."}` |
| API 延迟      | 99% ≤ 1000ms | 慢请求 1%   | `http_response_time_ms_bucket{le="1000.0"}`        |
| API 可用性    | 99.9%        | 不可用 0.1% | `up{job="api",role="router"}`                      |
| AI 服务可用性 | 99.5%        | 不可用 0.5% | `up{job="ai-service"}`                             |

> 延迟桶的 `le` 必须写 `1000.0`。端点原样输出 `1000`,Prometheus 解析成 float 后会统一重写成 `1000.0`;写 `1000` 会静默匹配不到序列。

## 二、告警

- `SloApiErrorBudgetFastBurn`(critical):5m 与 1h 错误率燃烧率都 > 14.4 倍,持续 5 分钟。
- `SloApiErrorBudgetSlowBurn`(warning):1h 与 6h 都 > 6 倍,持续 30 分钟。
- `SloApiLatencyBudgetFastBurn`(critical):5m 与 1h 慢请求燃烧率都 > 10 倍,持续 5 分钟。
- `SloApiLatencyBudgetSlowBurn`(warning):1h 与 6h 都 > 6 倍,持续 30 分钟。
- 30 天可用率 `ihui:slo_api_availability:30d` / `ihui:slo_ai_availability:30d`:**只记账、不发信**(2026-12-03 根治:历史账一次宕机后会在服务已恢复的情况下连续挂 30 天,每天一封 = 假警报)。当前宕机由 `ApiDown` / `AiServiceDown` 负责。

即时宕机仍由 `ApiDown` / `AiServiceDown` 负责;SLO 组只回答「预算是否在烧」,避免同一故障两封邮件。

## 三、出口

Prometheus → Alertmanager(`127.0.0.1:9093`)→ `alert-webhook-bridge`(`127.0.0.1:9096`)→ 品牌邮件。SLO 组没有新增任何通知通道。

## 四、验收命令

```powershell
promtool check rules monitoring/prometheus/slo.yml
promtool check config monitoring/prometheus/prometheus.yml
# 热加载后确认两组规则都在
Invoke-RestMethod 'http://127.0.0.1:8815/api/v1/rules?type=record' |
  Select-Object -Expand data | Select-Object -Expand groups |
  Where-Object name -like 'ihui-slo*'
```

2026-11-30 实测:18 条规则(12 条记录 + 6 条告警)加载成功;`ihui:slo_api_error_budget_burn:rate5m` 与 `ihui:slo_api_latency_budget_burn:rate5m` 均有数值。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
