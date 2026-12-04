<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-Bench v0 报告

- 任务总数: 6
- 通过: 1
- 通过率: 16.7%

## 指标面

| 维度 | p50 | p90 | p99 | 均值 | 最大 | 合计 |
|---|---|---|---|---|---|---|
| 工具轮次 | 6.5 | 9.0 | 9.0 | 6.67 | 9.0 | 40.0 |
| 耗时(ms) | 26377.25 | 44467.35 | 46563.76 | 27032.38 | 46796.7 | 162194.3 |
| token(估算) | 400.0 | 703.5 | 831.75 | 469.0 | 846.0 | 2814.0 |
| 工具调用数 | 4.5 | 7.5 | 9.75 | 5.0 | 10.0 | 30.0 |
| 工具错误数 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

- token 样本: 6 条（0 条为 0，未参与均值/分位）
- 零工具调用任务: 0 / 6
- 带工具错误任务: 0 / 6

### 失败分类

- `pass`: 1
- `checks_failed`: 5

### 失败明细

- `orch-cross-file-rename`（multifile）→ `checks_failed`：失败检查: pytest_pass
- `orch-config-chain`（multifile）→ `checks_failed`：失败检查: pytest_pass
- `heal-missing-path`（self-heal）→ `checks_failed`：失败检查: pytest_pass
- `search-deep-bug`（search）→ `checks_failed`：失败检查: pytest_pass
- `search-deep-import`（search）→ `checks_failed`：失败检查: pytest_pass

### 分类别

| 类别 | 通过/总数 | 通过率 | 轮次 p50 |
|---|---|---|---|
| multifile | 0/2 | 0.0% | 7.0 |
| search | 0/2 | 0.0% | 8.5 |
| self-heal | 1/2 | 50.0% | 4.5 |

| 任务ID | 类别 | 夹具 | 迭代 | 耗时(ms) | 检查 | 结果 |
|---|---|---|---|---|---|---|
| orch-cross-file-rename | multifile | fixture_orch_rename | 9 | 42138.0 | 1/2 | FAIL |
| orch-config-chain | multifile | fixture_orch_config | 5 | 20705.7 | 0/1 | FAIL |
| heal-stale-edit | self-heal | fixture_heal_slug | 4 | 32048.8 | 1/1 | PASS |
| heal-missing-path | self-heal | fixture_heal_path | 5 | 5422.1 | 0/1 | FAIL |
| search-deep-bug | search | fixture_search_deep | 9 | 46796.7 | 0/1 | FAIL |
| search-deep-import | search | fixture_search_import | 8 | 15083.0 | 0/1 | FAIL |

## 逐任务检查明细

### orch-cross-file-rename — 跨文件修正导入与调用名

- 类别: multifile / 夹具: fixture_orch_rename
- 迭代: 9 / 停止原因: completed / 耗时: 42138.0ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (2 failed in 0.17s)
- [OK] `file_contains`: 包含子串: 'scale_by'

### orch-config-chain — 配置键名与读取字段对齐

- 类别: multifile / 夹具: fixture_orch_config
- 迭代: 5 / 停止原因: completed / 耗时: 20705.7ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed, 2 passed in 0.16s)

### heal-stale-edit — 按真实函数名修复 slug 边缘连字符

- 类别: self-heal / 夹具: fixture_heal_slug
- 迭代: 4 / 停止原因: completed / 耗时: 32048.8ms / 自愈触发: 0 次

- [OK] `pytest_pass`: exit=0 (3 passed in 0.01s)

### heal-missing-path — 路径拼接跳过空段

- 类别: self-heal / 夹具: fixture_heal_path
- 迭代: 5 / 停止原因: completed / 耗时: 5422.1ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed, 2 passed in 0.18s)

### search-deep-bug — 12 个模块里定位算错的 total

- 类别: search / 夹具: fixture_search_deep
- 迭代: 9 / 停止原因: completed / 耗时: 46796.7ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed in 0.22s)

### search-deep-import — 定位导入失败的应用模块

- 类别: search / 夹具: fixture_search_import
- 迭代: 8 / 停止原因: completed / 耗时: 15083.0ms / 自愈触发: 0 次

- [X] `pytest_pass`: exit=1 (1 failed, 11 passed in 0.39s)
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
