/**
 * AI 生涯指导 — 孩子学业问卷题目数据。
 * 展示文案走 aiCareerQuestions.* 五语词条；option.value 是提交给后端的原值（内容数据，非展示文案），保持中文不变。
 */
import type { AiCareerFieldKey, AiCareerQuestion } from '../../types'

export const AI_CAREER_QUESTIONS: AiCareerQuestion[] = [
  {
    key: 'school',
    titleKey: 'aiCareerQuestions.school.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.school.opt0', value: "普通公办学校" },
      { labelKey: 'aiCareerQuestions.school.opt1', value: "普通民办学校" },
      { labelKey: 'aiCareerQuestions.school.opt2', value: "市重点学校" },
    ],
  },
  {
    key: 'classLevel',
    titleKey: 'aiCareerQuestions.classLevel.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.classLevel.opt0', value: "普通班" },
      { labelKey: 'aiCareerQuestions.classLevel.opt1', value: "尖子班" },
    ],
  },
  {
    key: 'scoreRange',
    titleKey: 'aiCareerQuestions.scoreRange.title',
    required: true,
    type: 'input',
    section: 'basic',
    placeholderKey: 'aiCareerQuestions.scoreRange.placeholder',
    maxLength: 100,
  },
  {
    key: 'languageDifficulty',
    titleKey: 'aiCareerQuestions.languageDifficulty.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.languageDifficulty.opt0', value: "阅读速度" },
      { labelKey: 'aiCareerQuestions.languageDifficulty.opt1', value: "理解能力" },
      { labelKey: 'aiCareerQuestions.languageDifficulty.opt2', value: "词汇量" },
      { labelKey: 'aiCareerQuestions.languageDifficulty.opt3', value: "作文表达" },
    ],
  },
  {
    key: 'scienceCharacteristics',
    titleKey: 'aiCareerQuestions.scienceCharacteristics.title',
    required: false,
    type: 'textarea',
    section: 'basic',
    placeholderKey: 'aiCareerQuestions.scienceCharacteristics.placeholder',
    maxLength: 500,
  },
  {
    key: 'learningObstacle',
    titleKey: 'aiCareerQuestions.learningObstacle.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.learningObstacle.opt0', value: "孩子痴迷游戏" },
      { labelKey: 'aiCareerQuestions.learningObstacle.opt1', value: "学习时溜号发呆" },
      { labelKey: 'aiCareerQuestions.learningObstacle.opt2', value: "拖延症" },
      { labelKey: 'aiCareerQuestions.learningObstacle.opt3', value: "学习效率低" },
    ],
  },
  {
    key: 'hobbies',
    titleKey: 'aiCareerQuestions.hobbies.title',
    required: false,
    type: 'textarea',
    section: 'basic',
    placeholderKey: 'aiCareerQuestions.hobbies.placeholder',
    maxLength: 500,
  },
  {
    key: 'personality',
    titleKey: 'aiCareerQuestions.personality.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.personality.opt0', value: "性格内向" },
      { labelKey: 'aiCareerQuestions.personality.opt1', value: "性格外向" },
      { labelKey: 'aiCareerQuestions.personality.opt2', value: "擅长解决问题" },
      { labelKey: 'aiCareerQuestions.personality.opt3', value: "不擅长面对挫折" },
    ],
  },
  {
    key: 'extraTime',
    titleKey: 'aiCareerQuestions.extraTime.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.extraTime.opt0', value: "孩子学校学习任务很重" },
      { labelKey: 'aiCareerQuestions.extraTime.opt1', value: "孩子有充足的空余时间" },
    ],
  },
  {
    key: 'pressureTolerance',
    titleKey: 'aiCareerQuestions.pressureTolerance.title',
    required: true,
    type: 'choice',
    section: 'basic',
    options: [
      { labelKey: 'aiCareerQuestions.pressureTolerance.opt0', value: "适合轻松的训练" },
      { labelKey: 'aiCareerQuestions.pressureTolerance.opt1', value: "适合有挑战性的训练" },
      { labelKey: 'aiCareerQuestions.pressureTolerance.opt2', value: "适中的训练" },
    ],
  },
  {
    key: 'learningGoal',
    titleKey: 'aiCareerQuestions.learningGoal.title',
    required: true,
    type: 'score',
    section: 'basic',
    options: [
      { label: '1', value: '1' },
      { label: '2', value: '2' },
      { label: '3', value: '3' },
      { label: '4', value: '4' },
      { label: '5', value: '5' },
    ],
  },
  {
    key: 'personalityTest1',
    titleKey: 'aiCareerQuestions.personalityTest1.title',
    required: true,
    type: 'choice',
    section: 'personality',
    options: [
      { labelKey: 'aiCareerQuestions.personalityTest1.opt0', value: "容易主动融入群体，与多个同龄人互动，经常成为话题中心" },
      { labelKey: 'aiCareerQuestions.personalityTest1.opt1', value: "倾向于和一两个熟悉的朋友一起，或更喜欢自己安静活动" },
    ],
  },
  {
    key: 'personalityTest2',
    titleKey: 'aiCareerQuestions.personalityTest2.title',
    required: true,
    type: 'choice',
    section: 'personality',
    options: [
      { labelKey: 'aiCareerQuestions.personalityTest2.opt0', value: "注重事实、步骤、老师的明确要求；喜欢\"具体的东西\"" },
      { labelKey: 'aiCareerQuestions.personalityTest2.opt1', value: "会提出超出课本的问题、跳跃联想、喜欢探索\"概念\"和可能性" },
    ],
  },
  {
    key: 'personalityTest3',
    titleKey: 'aiCareerQuestions.personalityTest3.title',
    required: true,
    type: 'choice',
    section: 'personality',
    options: [
      { labelKey: 'aiCareerQuestions.personalityTest3.opt0', value: "注重逻辑、公平原则，会表达\"理由\"和\"根据\"" },
      { labelKey: 'aiCareerQuestions.personalityTest3.opt1', value: "更看重自己或别人的感受，容易因为情绪影响决定" },
    ],
  },
  {
    key: 'personalityTest4',
    titleKey: 'aiCareerQuestions.personalityTest4.title',
    required: true,
    type: 'choice',
    section: 'personality',
    options: [
      { labelKey: 'aiCareerQuestions.personalityTest4.opt0', value: "喜欢提前规划（如整理书桌、写学习计划），按顺序完成任务" },
      { labelKey: 'aiCareerQuestions.personalityTest4.opt1', value: "常常挺随性，需要提醒才开始行动，对突发变化不太抗拒" },
    ],
  },
  {
    key: 'personalityTest5',
    titleKey: 'aiCareerQuestions.personalityTest5.title',
    required: true,
    type: 'choice',
    section: 'personality',
    options: [
      { labelKey: 'aiCareerQuestions.personalityTest5.opt0', value: "找朋友聊天、出去活动、参与社交来放松" },
      { labelKey: 'aiCareerQuestions.personalityTest5.opt1', value: "想把自己安静下来，例如听音乐、独处、做个人兴趣爱好" },
    ],
  },
]

/** 必填字段校验清单（对齐原项目 submitForm 的 requiredFields）；提示名走 aiCareerQuestions.required.* 词条。 */
export const AI_CAREER_REQUIRED_FIELDS: Array<{ field: AiCareerFieldKey; nameKey: string }> = [
  { field: 'school', nameKey: 'aiCareerQuestions.required.school' },
  { field: 'classLevel', nameKey: 'aiCareerQuestions.required.classLevel' },
  { field: 'scoreRange', nameKey: 'aiCareerQuestions.required.scoreRange' },
  { field: 'languageDifficulty', nameKey: 'aiCareerQuestions.required.languageDifficulty' },
  { field: 'learningObstacle', nameKey: 'aiCareerQuestions.required.learningObstacle' },
  { field: 'personality', nameKey: 'aiCareerQuestions.required.personality' },
  { field: 'extraTime', nameKey: 'aiCareerQuestions.required.extraTime' },
  { field: 'pressureTolerance', nameKey: 'aiCareerQuestions.required.pressureTolerance' },
  { field: 'learningGoal', nameKey: 'aiCareerQuestions.required.learningGoal' },
  { field: 'personalityTest1', nameKey: 'aiCareerQuestions.required.personalityTest1' },
  { field: 'personalityTest2', nameKey: 'aiCareerQuestions.required.personalityTest2' },
  { field: 'personalityTest3', nameKey: 'aiCareerQuestions.required.personalityTest3' },
  { field: 'personalityTest4', nameKey: 'aiCareerQuestions.required.personalityTest4' },
  { field: 'personalityTest5', nameKey: 'aiCareerQuestions.required.personalityTest5' },
]
