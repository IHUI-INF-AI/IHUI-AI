/** 按 6 位小数四舍五入(金额/单价精度统一口径)。 */
export function roundCents(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** 最大公约数(正整数宽高比约分等场景)。 */
export function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}
