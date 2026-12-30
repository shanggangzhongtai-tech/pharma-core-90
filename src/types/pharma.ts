export type SubjectId =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'hygiene'
  | 'pharmacology'
  | 'pharmaceutics'
  | 'pathology'
  | 'law'
  | 'practice';

export type Grade = 1 | 2 | 3 | 4 | 5 | 6;
export type Semester = 'first' | 'second' | 'full';
export type ExamTerm = 'midterm' | 'final' | 'other';

export type RelationType = 'foundation' | 'mechanism' | 'clinical' | 'calculation';
export type QuestionFormat = 'single_choice' | 'multi_choice' | 'essence_check';
export type QuestionDifficulty = 'essential' | 'theory' | 'practice';

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  color: string; // Hex color for SVG/charts
  bgClass: string;
  textClass: string;
  borderClass: string;
  category: '基礎系' | '医療薬学系' | '社会・実務系';
}

export const SUBJECT_LIST: SubjectMeta[] = [
  {
    id: 'physics',
    name: '物理',
    shortName: '物理',
    color: '#0284c7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    category: '基礎系',
  },
  {
    id: 'chemistry',
    name: '化学',
    shortName: '化学',
    color: '#7c3aed',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-700',
    borderClass: 'border-violet-200',
    category: '基礎系',
  },
  {
    id: 'biology',
    name: '生物',
    shortName: '生物',
    color: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    category: '基礎系',
  },
  {
    id: 'hygiene',
    name: '衛生',
    shortName: '衛生',
    color: '#0d9488',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-700',
    borderClass: 'border-teal-200',
    category: '医療薬学系',
  },
  {
    id: 'pharmacology',
    name: '薬理',
    shortName: '薬理',
    color: '#e11d48',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    category: '医療薬学系',
  },
  {
    id: 'pharmaceutics',
    name: '薬剤',
    shortName: '薬剤',
    color: '#d97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
    category: '医療薬学系',
  },
  {
    id: 'pathology',
    name: '病態・薬物治療',
    shortName: '病態',
    color: '#dc2626',
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    borderClass: 'border-red-200',
    category: '医療薬学系',
  },
  {
    id: 'law',
    name: '法規・制度・倫理',
    shortName: '法規',
    color: '#4f46e5',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    category: '社会・実務系',
  },
  {
    id: 'practice',
    name: '実務',
    shortName: '実務',
    color: '#0f766e',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    borderClass: 'border-cyan-200',
    category: '社会・実務系',
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectMeta> = SUBJECT_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SubjectId, SubjectMeta>
);

export const SEMESTER_LABELS: Record<Semester, string> = {
  first: '前期',
  second: '後期',
  full: '通年',
};

export const EXAM_TERM_LABELS: Record<ExamTerm, string> = {
  midterm: '中間試験',
  final: '期末試験',
  other: 'その他・模試',
};

export const RELATION_LABELS: Record<RelationType, { label: string; color: string }> = {
  foundation: { label: '基礎原理 → 応用', color: '#0284c7' },
  mechanism: { label: '共通メカニズム', color: '#7c3aed' },
  clinical: { label: '臨床・治療連携', color: '#e11d48' },
  calculation: { label: '定量・計算連携', color: '#d97706' },
};

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, { label: string; badgeClass: string }> = {
  essential: { label: '必須問題', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  theory: { label: '理論問題', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  practice: { label: '実践・複合', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
};

export const FORMAT_LABELS: Record<QuestionFormat, string> = {
  single_choice: '5肢択一',
  multi_choice: '5肢択二',
  essence_check: '本質・因果チェック',
};

export interface EssenceBrief {
  whyWeLearn: string;
  coreMechanism: string;
  clinicalAndExamExit: string;
  keyTakeaways: string[];
}

export interface StudyUnit {
  id: string;
  title: string;
  subject: SubjectId;
  grade: Grade;
  semester: Semester;
  examTerm: ExamTerm;
  sourceFileName: string;
  pageCount: number;
  extractedText: string;
  pdfDataUrl?: string;
  summary: string;
  keywords: string[];
  essence: EssenceBrief;
  crossThemeTags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CrossSubjectLink {
  id: string;
  sourceUnitId: string;
  targetUnitId: string;
  relationType: RelationType;
  label: string;
  explanation: string;
}

export interface CrossSummaryStory {
  id: string;
  title: string;
  theme: string;
  unitIds: string[];
  narrative: string;
  examTip: string;
}

export interface Question {
  id: string;
  unitId: string;
  relatedUnitIds?: string[];
  format: QuestionFormat;
  difficulty: QuestionDifficulty;
  stem: string;
  choices: string[];
  correctIndices: number[];
  explanation: string;
  essenceConnection: string;
  createdAt: number;
}

export interface AnswerRecord {
  questionId: string;
  unitId: string;
  subject: SubjectId;
  selectedIndices: number[];
  isCorrect: boolean;
}

export interface TestAttempt {
  id: string;
  mode: 'regular_exam' | 'comprehensive' | 'weakness_revenge' | 'unit_drill';
  title: string;
  unitIds: string[];
  answers: AnswerRecord[];
  score: number;
  correctCount: number;
  totalCount: number;
  essenceReviewed: boolean;
  durationSec: number;
  completedAt: number;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: string;
  googleClientId: string;
  targetScore: number;
  requireEssenceBeforeTest: boolean;
}

export function formatExamBucketKey(grade: Grade, semester: Semester, examTerm: ExamTerm): string {
  return `${grade}-${semester}-${examTerm}`;
}

export function formatExamBucketLabel(grade: Grade, semester: Semester, examTerm: ExamTerm): string {
  return `${grade}年生 ${SEMESTER_LABELS[semester]} ${EXAM_TERM_LABELS[examTerm]}`;
}
