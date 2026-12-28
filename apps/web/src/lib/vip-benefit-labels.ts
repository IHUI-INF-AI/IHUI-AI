// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VIP 权益文案的历史遗留英文 key（catalog/DB 里的权益现在直接存中文成品文案，
 * 只有旧数据还是英文 key）。
 *
 * 这份表存在的唯一目的：让 `t()` 拿到的是静态可判的键，而不是 `t(\`benefitList.\${b}\`)`
 * 这种模板拼接——拼接键在 i18n 占位符一致性门里属于"渲染处就是裸键，静态判不到可达性"，
 * 一旦新增就会挡住全端提交（门 2i-arity）。
 */
const BENEFIT_KEY_SUFFIXES = [
  'accountDiagnosisOnce',
  'agentBeta',
  'aiCourses',
  'allVipRights',
  'annual360Scripts',
  'annualPoints24000',
  'batchExport',
  'covers100Monthly',
  'covers1200Yearly',
  'creatorCommunity',
  'customAgentDiscount',
  'customAgents20',
  'customAgents50',
  'deepDiagnosis2',
  'distributionQualification',
  'exclusiveModel',
  'founderBadge',
  'founderBuildGroup',
  'founderQa',
  'founderRights3y',
  'lifetime',
  'matrix3Accounts',
  'monthly6000Points',
  'monthlyPoints2000',
  'multiAccountMatrix',
  'offlineLearning',
  'prioritySupport',
  'referral',
  'renewalPriceLock',
  'scripts30Monthly',
  'secondaryDistribution',
  'templateLibrary',
  'templateLibraryUpdates',
  'testPaymentFlow',
  'unlimitedChat',
  'verticalAccountIncubation',
  'vipMaxDiscount',
  'watermarkFreeExport',
] as const;

const BENEFIT_KEY_SET: ReadonlySet<string> = new Set(BENEFIT_KEY_SUFFIXES);

const CJK_RE = /[\u4e00-\u9fa5]/;

/**
 * 权益文案渲染：中文成品文案原样显示；历史遗留的英文 key 且确实有词条时走翻译；
 * 其余（未知 key）原样显示，不渲染成「文案暂不可用」。
 */
export function translateBenefitLabel(raw: string, t: (key: string) => string): string {
  if (CJK_RE.test(raw)) return raw;
  if (!BENEFIT_KEY_SET.has(raw)) return raw;
  return t('benefitList.' + raw);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
