<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-Bench v0 报告

- 任务总数: 6
- 通过: 4
- 通过率: 66.7%

## 指标面

| 维度 | p50 | p90 | p99 | 均值 | 最大 | 合计 |
|---|---|---|---|---|---|---|
| 工具轮次 | 6.0 | 7.5 | 7.95 | 5.67 | 8.0 | 34.0 |
| 耗时(ms) | 19576.7 | 37865.55 | 38724.83 | 22590.38 | 38820.3 | 135542.3 |
| token(估算) | 373.0 | 502.0 | 537.1 | 359.5 | 541.0 | 2157.0 |
| 工具调用数 | 5.0 | 6.0 | 6.0 | 5.0 | 6.0 | 30.0 |
| 工具错误数 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

- token 样本: 6 条（0 条为 0，未参与均值/分位）
- 零工具调用任务: 0 / 6
- 带工具错误任务: 0 / 6

### 失败分类

- `pass`: 4
- `checks_failed`: 2

### 失败明细

- `heal-missing-path`（self-heal）→ `checks_failed`：失败检查: pytest_pass
- `search-deep-import`（search）→ `checks_failed`：失败检查: pytest_pass

### 分类别

| 类别 | 通过/总数 | 通过率 | 轮次 p50 |
|---|---|---|---|
| multifile | 2/2 | 100.0% | 3.5 |
| search | 1/2 | 50.0% | 7.0 |
| self-heal | 1/2 | 50.0% | 6.5 |

| 任务ID | 类别 | 夹具 | 迭代 | 耗时(ms) | 检查 | 结果 |
|---|---|---|---|---|---|---|
| orch-cross-file-rename | multifile | fixture_orch_rename | 3 | 13832.6 | 2/2 | PASS |
| orch-config-chain | multifile | fixture_orch_config | 4 | 6825.2 | 1/1 | PASS |
| heal-stale-edit | self-heal | fixture_heal_slug | 6 | 36910.8 | 1/1 | PASS |
| heal-missing-path | self-heal | fixture_heal_path | 7 | 21519.1 | 0/1 | FAIL |
| search-deep-bug | search | fixture_search_deep | 8 | 38820.3 | 1/1 | PASS |
| search-deep-import | search | fixture_search_import | 6 | 17634.3 | 0/1 | FAIL |

## 逐任务检查明细

### orch-cross-file-rename — 跨文件修正导入与调用名

- 类别: multifile / 夹具: fixture_orch_rename
- 迭代: 3 / 停止原因: completed / 耗时: 13832.6ms / 自愈触发: 0 次

- [OK] `pytest_pass`: exit=0 (2 passed in 0.01s)
- [OK] `file_contains`: 包含子串: 'scale_by'

### orch-config-chain — 配置键名与读取字段对齐

- 类别: multifile / 夹具: fixture_orch_config
- 迭代: 4 / 停止原因: completed / 耗时: 6825.2ms / 自愈触发: 0 次

- [OK] `pytest_pass`: exit=0 (3 passed in 0.01s)

### heal-stale-edit — 按真实函数名修复 slug 边缘连字符

- 类别: self-heal / 夹具: fixture_heal_slug
- 迭代: 6 / 停止原因: completed / 耗时: 36910.8ms / 自愈触发: 0 次

- [OK] `pytest_pass`: exit=0 (3 passed in 0.01s)

### heal-missing-path — 路径拼接跳过空段

- 类别: self-heal / 夹具: fixture_heal_path
- 迭代: 7 / 停止原因: completed / 耗时: 21519.1ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed, 2 passed in 0.22s)

### search-deep-bug — 12 个模块里定位算错的 total

- 类别: search / 夹具: fixture_search_deep
- 迭代: 8 / 停止原因: completed / 耗时: 38820.3ms / 自愈触发: 0 次

- [OK] `pytest_pass`: exit=0 (1 passed in 0.01s)

### search-deep-import — 定位导入失败的应用模块

- 类别: search / 夹具: fixture_search_import
- 迭代: 6 / 停止原因: completed / 耗时: 17634.3ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed, 11 passed in 0.51s)
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
