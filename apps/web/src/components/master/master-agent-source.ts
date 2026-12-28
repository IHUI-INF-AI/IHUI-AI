/** 智能体来源代号 → 界面文案(注册表/工作台/子角色,未知原样返回)。 */
export function masterAgentSourceLabel(source: string, translate: (key: string) => string): string {
  return source === 'registry'
    ? translate('sourceRegistry')
    : source === 'workspace'
      ? translate('sourceWorkspace')
      : source === 'subagent-role'
        ? translate('sourceRole')
        : source
}
