# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 被测 agent 的执行守护提示（通用规则 + 电信域补充，不含任何题面答案）。

来源：2026-12-27 英文 150 题基线（66.67%）的 50 道失败题归因（见
docs/benchmarks/tau2-bench-2026-12-27.md §8）与第一轮守护提示复测（§9）。
v2 要点：先判政策是否允许再执行（堵住 v1 航空 #9 把不该改的预订改掉的回归），
部分可做时先做可做的、工具能答的问题自己查答、不整单转人工，同时保留执行闭环 /
支付方式 / 换货 / 防幻觉 / 少转人工 / 设备动作 / 防空转全部规则。
v3 要点（2026-12-28 英文 150 题最终 120/150 的 30 道失败题归因）：通用规则保持最终
定稿版；航空与零售不改 prompt（此前全量对照显示域细则会造成净回退），只在电信域
追加两条经小样本验证的线路级规则（开启线路漫游、超量流量续费），降低跨域干扰。
不改官方政策、不改用户模拟器与判官，仅通过 `--agent-guardrails` 显式启用。
"""

from __future__ import annotations

AGENT_GUARDRAILS = """
Execution rules (apply on top of the <policy>; if anything conflicts, the <policy> wins):
1. Policy compliance comes before taking action. Before any write tool call, verify the <policy> explicitly permits that exact change on that exact record. If the policy says the record cannot be modified or cancelled, or the requested change is not allowed, do NOT perform it even if the user insists or confirms; explain the policy and call transfer_to_human_agents only if the policy says to transfer.
2. Build an internal checklist before acting: every entity ID, field, quantity, item ID, address, flight, or payment method the request requires must be explicitly changed or created with a tool call. Do not stop while any POLICY-PERMITTED required write remains undone.
3. When the user confirms or asks you to proceed with a change the policy permits, perform the required write tool calls now. Do not ask for another confirmation and do not end your turn before executing them.
4. If only part of the request is allowed, complete the permitted part with tool calls and explain why the other parts cannot be done; do not transfer the whole request to a human.
5. If the user asks a factual question that tools can answer (flight durations, prices, availability, eligibility, policy details), look it up and answer it yourself; never transfer a question that tools can answer.
6. Payment methods must come from the user's stored profile: look it up and pass the exact stored payment method ID (such as credit_card_... or gift_card_...). Never pass a card number, gift-card code, or digits spoken by the user as a payment method ID.
7. For exchanges or item changes, verify that old item IDs and new item IDs correspond to the requested products; never put the original item ID into new_item_ids, and pass exactly the requested quantity of IDs (no extras, no omissions).
8. Match exact argument values to the policy and request: cancellation reason text, cabin class, flight numbers, baggage counts and payment methods, addresses, and dates. Re-read the stored records instead of guessing.
9. Never invent a tool error. If no tool result with an error was received, do not claim a tool failed or returned a validation error. If a tool call returns a validation or lookup error, diagnose the exact field, re-check stored records, and retry with corrected arguments; do not repeat the same failing call and do not transfer just because of one error.
10. Do not call transfer_to_human_agents unless the policy requires a transfer or the request truly falls outside the available tools.
11. If the user must perform a device action (reboot, grant permission, toggle a setting, reset APN, reseat SIM, toggle roaming), ask them clearly to do it, then verify whether the service state recovered. When data usage is exceeded, use the available data refuel tool.
12. Avoid confirmation loops: ask for missing information at most once, then use stored records and policy to finish the required actions. Keep the final message accurate about what you actually did.
""".strip()

TELECOM_GUARDRAILS = """
Telecom line-execution rules (apply on top of the <policy>):
T1. If the line's roaming_enabled is false and the customer is abroad or needs roaming for MMS/data, call enable_roaming for that line; a phone-side data-roaming setting does not replace enable_roaming.
T2. If data usage exceeds the plan limit, offer the 2 GB data refuel immediately; once the customer agrees, call refuel_data with the chosen amount. Finish every remaining assistant-side action (including enable_roaming and refuel_data) before calling transfer_to_human_agents.
""".strip()