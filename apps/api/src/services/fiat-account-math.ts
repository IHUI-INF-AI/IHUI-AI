// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 真钱账户纯计算：充值单可退金额与兑换本金 FIFO 分摊（2026-12-19）

/** 可原路退回金额 = 充值金额 - 已申请/已退 - 已兑换占用本金（不为负）。 */
export function computeRechargeRefundable(
  orderAmountCents: number,
  withdrawnCents: number,
  exchangedPrincipalCents: number,
): number {
  return Math.max(0, orderAmountCents - withdrawnCents - exchangedPrincipalCents)
}

/** 按最早充值单 FIFO 规划兑换本金占用，返回每笔充值单占用金额。 */
export function planPrincipalAllocation(
  paidOrders: Array<{ orderNo: string; amountCents: number }>,
  withdrawnMap: Map<string, number>,
  usageMap: Map<string, number>,
  principalUsedCents: number,
): Array<{ orderNo: string; amountCents: number }> {
  let remain = Math.max(0, principalUsedCents)
  const rows: Array<{ orderNo: string; amountCents: number }> = []
  for (const order of paidOrders) {
    if (remain <= 0) break
    const occupied = (withdrawnMap.get(order.orderNo) ?? 0) + (usageMap.get(order.orderNo) ?? 0)
    const available = Math.max(0, order.amountCents - occupied)
    if (available <= 0) continue
    const take = Math.min(available, remain)
    rows.push({ orderNo: order.orderNo, amountCents: take })
    remain -= take
  }
  return rows
}