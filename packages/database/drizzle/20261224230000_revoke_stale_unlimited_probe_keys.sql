-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 吊销早期一次性核验/探针留下的无限额度 API 密钥，避免长期闲置凭证被滥用造成无上限成本。
-- 仅处理名称明确为一次性验证、且最后使用在 2026-11-18 之前的管理员测试密钥；在用的自用/评测密钥不动。
UPDATE developer_api_keys
SET status = 'revoked',
    updated_at = now()
WHERE status = 'active'
  AND token_balance = -1
  AND cost_balance_cents = -1
  AND name IN (
    '开卖前核验-临时key',
    '开卖终验',
    'sale-check4',
    'e2e-billing-pricing-0913',
    'probe-1789312467358',
    'codex-reverse-probe'
  );