/** E2E 脚本共用断言：失败抛出中文断言错误，成功打印带对勾的通过项。 */
export function assertE2e(cond, msg) {
  if (!cond) throw new Error('断言失败: ' + msg)
  console.log('  ✓ ' + msg)
}
