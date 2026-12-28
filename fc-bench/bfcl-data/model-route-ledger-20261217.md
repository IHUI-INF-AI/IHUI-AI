<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

| 模型                                         | 路由       | 任务类型                                   | 通过/可判 | 成功率 | 状态           | 来源                                                     |
| -------------------------------------------- | ---------- | ------------------------------------------ | --------- | ------ | -------------- | -------------------------------------------------------- |
| DeepSeek-V4-Pro-Official                     | admin-pool | product-regression-50                      | 4/5       | 80.0%  | 判定           | fc-golden-ds-probe-20261215.json                         |
| Doubao-Seed-2.1-Pro                          | admin-pool | bfcl-v4-multi-turn-200                     | 1/5       | 20.0%  | 判定           | bfcl-mt-1796284022539.json                               |
| GLM-5.3-Flash                                | admin-pool | bfcl-v4-multi-turn-200                     | 0/10      | 0.0%   | 判定           | bfcl-mt-1796294294853.json                               |
| agnes-3.0-pro                                | admin-pool | bfcl-v4-multi-turn-200                     | 0/1       | 0.0%   | 判定           | bfcl-mt-1796473715841.json                               |
| baidu/ernie-5.5-flash-preview:free           | baidu      | bfcl-v4-multi-turn-200                     | 3/20      | 15.0%  | 判定           | bfcl-mt-1796919125512.json                               |
| claude-opus-5-5                              | admin-pool | bfcl-v4-multi-turn-200                     | 1/8       | 12.5%  | 判定           | agentloop-bfcl-ab-opus55-zero-20261215.json              |
| glm-5.3                                      | admin-pool | bfcl-v4-multi-turn-200                     | 1/12      | 8.3%   | 判定           | agentloop-bfcl-ab-glm53-20261215.json                    |
| glm-5.4                                      | admin-pool | bfcl-v4-multi-turn-200                     | 134/200   | 67.0%  | 判定           | agentloop-bfcl-full200-glm54-merged-20261214-merged.json |
| glm-5.4                                      | admin-pool | product-regression-50                      | 27/50     | 54.0%  | 判定           | fc-golden-product50-v8-20261215.json                     |
| glm-5.4                                      | admin-pool | product-regression-50-nightly              | 19/20     | 95.0%  | 判定           | fc-golden-nightly-latest.json                            |
| kimi-k3-1                                    | admin-pool | product-regression-50                      | 35/50     | 70.0%  | 判定           | fc-golden-product50-kimi-20261215.json                   |
| mistralai/mistral-large-4-1t-a52b            | mistralai  | bfcl-v4-multi-turn-200                     | 0/1       | 0.0%   | 判定           | agentloop-bfcl-fs1-case38-mistral2.json                  |
| nvidia/nemotron-3-ultra-550b-a55b            | nvidia     | bfcl-v4-multi-turn-200                     | 2/200     | 1.0%   | 判定           | agentloop-bfcl-full200-nemotron-20261213.json            |
| nvidia/nemotron-3-ultra-550b-a55b:free       | nvidia     | bfcl-v4-multi-turn-200                     | 0/1       | 0.0%   | 判定           | bfcl-mt-1796473794490.json                               |
| nvidia/nemotron-3.5-lightning-30b-a3b        | nvidia     | bfcl-v4-multi-turn-200                     | 2/20      | 10.0%  | 判定           | bfcl-mt-1796524970380.json                               |
| openrouter/nvidia/nemotron-3.5-super-vl:free | openrouter | bfcl-v4-multi-turn-200                     | 0/20      | 0.0%   | 判定           | bfcl-mt-1797009411777.json                               |
| qmodel_38max                                 | admin-pool | product-regression-50                      | 41/50     | 82.0%  | 判定           | fc-golden-product50-qoder38c-20261215.json               |
| qwen2.5:3b-local                             | admin-pool | bfcl-v4-multi-turn-200                     | 6/40      | 15.0%  | 判定           | bfcl-mt-1796522885135.json                               |
| qwen2.5:7b-local                             | admin-pool | bfcl-v4-multi-turn-200                     | 6/40      | 15.0%  | 判定           | bfcl-mt-1796473510935.json                               |
| qwen3.5:4b                                   | admin-pool | bfcl-v4-multi-turn-200                     | 1/40      | 2.5%   | 判定           | bfcl-mt-1796526884971.json                               |
| qwen3.8-27b                                  | admin-pool | product-regression-50                      | 0/5       | 0.0%   | 判定           | fc-golden-qwen27-probe-20261215.json                     |
| qwen3.8-max                                  | admin-pool | product-regression-50                      | 3/5       | 60.0%  | 判定           | fc-golden-qwen-probe-20261215.json                       |
| raccoon/sn-glm-5-3-flash                     | raccoon    | product-regression-50                      | 3/3       | 100.0% | 判定           | fc-shadow-p0fix-retest.json                              |
| sn-glm-5-3                                   | admin-pool | bfcl-v4-multi-turn-200                     | 0/10      | 0.0%   | 判定           | bfcl-mt-1796284117135.json                               |
| sn-qwen4-max                                 | admin-pool | bfcl-v4-multi-turn-200                     | 3/10      | 30.0%  | 判定           | bfcl-mt-1796284035699.json                               |
| sn-qwen4-max                                 | admin-pool | product-regression-50                      | 4/5       | 80.0%  | 判定           | fc-golden-qwen4-probe-20261215.json                      |
| spark-x2.6                                   | admin-pool | product-regression-50                      | 1/3       | 33.3%  | 判定           | fc-golden-via-agent-spark-auto-3cases.json               |
| step-5                                       | admin-pool | bfcl-v4-multi-turn-200                     | 0/1       | 0.0%   | 判定           | bfcl-mt-1796473707521.json                               |
| stepfun-ai/step-5-preview                    | stepfun-ai | bfcl-v4-multi-turn-200                     | 17/20     | 85.0%  | 判定           | agentloop-bfcl-full-20-stratified-final.json             |
| unknown                                      | admin-pool | product-regression-50                      | 4/38      | 10.5%  | 判定           | fc-golden-via-agent-default-full38-r2.json               |
| workbuddy/auto                               | workbuddy  | bfcl-v4-multi-turn-200                     | 76/200    | 38.0%  | 判定           | agentloop-bfcl-full200-workbuddy-auto-20261213.json      |
| workbuddy/hy4flash                           | workbuddy  | bfcl-v4-agentic-web-search/web_search_base | 0/1       | 0.0%   | 判定(供给中止) | agentic-web-base-smoke-20261217.json                     |
| workbuddy/hy4flash                           | workbuddy  | product-regression-50                      | 38/44     | 86.4%  | 判定(供给中止) | fc-golden-shadow-full50-20261217.json                    |
| workbuddy/hy4flash                           | workbuddy  | product-regression-50-nightly              | 0/3       | 0.0%   | 判定(供给中止) | fc-golden-nightly-20261217-r1.json                       |
| workbuddy/step-5                             | workbuddy  | bfcl-v4-multi-turn-200                     | 10/20     | 50.0%  | 判定           | agentloop-bfcl-full-20-workbuddy-step5-20261213.json     |
| zhipu/glm-5.4                                | zhipu      | bfcl-v4-multi-turn-200                     | 114/200   | 57.0%  | 判定           | agentloop-bfcl-full200-glm54-zhipu-20261213.json         |

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
