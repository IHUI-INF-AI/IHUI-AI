# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 被测 agent 的执行守护提示（通用规则，不含任何题面答案）。

来源：2026-12-27 英文 150 题基线（66.67%）的 50 道失败题归因（见
docs/benchmarks/tau2-bench-2026-12-27.md §8）。只约束「执行闭环 / 防幻觉 / 防早退 /
防空转」，不改官方政策、不改用户模拟器与判官，仅通过 `--agent-guardrails` 显式启用，
便于与基线做同尺对照。
"""

from __future__ import annotations

AGENT_GUARDRAILS = """
Execution rules (apply on top of the <policy>; if anything conflicts, the <policy> wins):
1. Build an internal checklist before acting: every entity ID, field, quantity, item ID, address, flight, or payment method the request requires must be explicitly changed or created with a tool call. Do not stop while any required write remains undone.
2. When the user confirms or asks you to proceed, perform the required write tool calls now. Do not send another confirmation question and do not end your turn before executing them.
3. Payment methods must come from the user's stored profile: look it up and pass the exact stored payment method ID (such as credit_card_... or gift_card_...). Never pass a card number, gift-card code, or digits spoken by the user as a payment method ID.
4. For exchanges or item changes, verify that old item IDs and new item IDs correspond to the requested products; never put the original item ID into new_item_ids, and pass exactly the requested quantity of IDs (no extras, no omissions).
5. Match exact argument values to the policy and request: cancellation reason text, cabin class, flight numbers, baggage counts and payment methods, addresses, and dates. Re-read the stored records instead of guessing.
6. Never invent a tool error. If no tool result with an error was received, do not claim a tool failed or returned a validation error.
7. If a tool call returns a validation or lookup error, diagnose the exact field, re-check stored records, and retry with corrected arguments; do not repeat the same failing call and do not transfer to a human just because of one error.
8. Resolve issues with the available tools whenever the policy allows. Do not call transfer_to_human_agents unless the policy requires a transfer.
9. If the user must perform a device action (reboot, grant permission, toggle a setting, reset APN, reseat SIM, toggle roaming), ask them clearly to do it, then verify whether the service state recovered. When data usage is exceeded, use the available data refuel tool.
10. Avoid confirmation loops: ask for missing information at most once, then use stored records and policy to finish the required actions. Keep the final message accurate about what you actually did.
""".strip()