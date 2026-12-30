import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  CrossSubjectLink,
  CrossSummaryStory,
  Question,
  StudyUnit,
  TestAttempt,
} from '../types/pharma';
import {
  SEED_ATTEMPTS,
  SEED_LINKS,
  SEED_QUESTIONS,
  SEED_STORIES,
  SEED_UNITS,
} from '../data/seedData';

const SETTINGS_STORAGE_KEY = 'pharmacore90_settings_v1';
const SKIP_AUTO_SEED_KEY = 'pharmacore90_skip_auto_seed_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  googleClientId: '',
  targetScore: 90,
  requireEssenceBeforeTest: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

class PharmaDatabase extends Dexie {
  units!: Table<StudyUnit, string>;
  links!: Table<CrossSubjectLink, string>;
  stories!: Table<CrossSummaryStory, string>;
  questions!: Table<Question, string>;
  attempts!: Table<TestAttempt, string>;

  constructor() {
    super('PharmaCore90DB');
    this.version(1).stores({
      units: 'id, subject, grade, semester, examTerm, createdAt',
      links: 'id, sourceUnitId, targetUnitId, relationType',
      stories: 'id, theme',
      questions: 'id, unitId, format, difficulty, createdAt',
      attempts: 'id, mode, completedAt',
    });
  }
}

export const db = new PharmaDatabase();

let initialized = false;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (initialized) return;
  const skipAutoSeed = localStorage.getItem(SKIP_AUTO_SEED_KEY) === 'true';
  if (skipAutoSeed) {
    initialized = true;
    return;
  }

  const count = await db.units.count();
  if (count === 0) {
    await db.transaction('rw', [db.units, db.links, db.stories, db.questions, db.attempts], async () => {
      await db.units.bulkPut(SEED_UNITS);
      await db.links.bulkPut(SEED_LINKS);
      await db.stories.bulkPut(SEED_STORIES);
      await db.questions.bulkPut(SEED_QUESTIONS);
      await db.attempts.bulkPut(SEED_ATTEMPTS);
    });
  }
  initialized = true;
}

/**
 * 完全初期化：すべての単元・問題・リンク・履歴を消去し、真っさらな状態（0件）から開始する
 */
export async function clearAllDataCompletely(alsoResetSettings = false): Promise<void> {
  localStorage.setItem(SKIP_AUTO_SEED_KEY, 'true');
  initialized = true;
  await db.transaction('rw', [db.units, db.links, db.stories, db.questions, db.attempts], async () => {
    await db.units.clear();
    await db.links.clear();
    await db.stories.clear();
    await db.questions.clear();
    await db.attempts.clear();
  });
  if (alsoResetSettings) {
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
  }
}

/**
 * 成績・テスト履歴のみ初期化：登録したPDF・単元・本質・問題はそのままでスコアだけリセットする
 */
export async function clearAttemptsOnly(): Promise<void> {
  await db.attempts.clear();
}

/**
 * 初期サンプルデータへリセット：薬学サンプル8単元・16問を再投入する
 */
export async function resetToSampleData(): Promise<void> {
  localStorage.removeItem(SKIP_AUTO_SEED_KEY);
  initialized = true;
  await db.transaction('rw', [db.units, db.links, db.stories, db.questions, db.attempts], async () => {
    await db.units.clear();
    await db.links.clear();
    await db.stories.clear();
    await db.questions.clear();
    await db.attempts.clear();

    await db.units.bulkPut(SEED_UNITS);
    await db.links.bulkPut(SEED_LINKS);
    await db.stories.bulkPut(SEED_STORIES);
    await db.questions.bulkPut(SEED_QUESTIONS);
    await db.attempts.bulkPut(SEED_ATTEMPTS);
  });
}

export async function exportAllData(): Promise<string> {
  const [units, links, stories, questions, attempts] = await Promise.all([
    db.units.toArray(),
    db.links.toArray(),
    db.stories.toArray(),
    db.questions.toArray(),
    db.attempts.toArray(),
  ]);
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      units,
      links,
      stories,
      questions,
      attempts,
    },
    null,
    2
  );
}

export async function importAllData(jsonString: string): Promise<{ unitCount: number; questionCount: number }> {
  const parsed = JSON.parse(jsonString);
  if (!Array.isArray(parsed.units) || !Array.isArray(parsed.questions)) {
    throw new Error('バックアップJSONの形式が正しくありません。');
  }
  localStorage.setItem(SKIP_AUTO_SEED_KEY, 'true');
  initialized = true;
  await db.transaction('rw', [db.units, db.links, db.stories, db.questions, db.attempts], async () => {
    await db.units.clear();
    await db.links.clear();
    await db.stories.clear();
    await db.questions.clear();
    await db.attempts.clear();

    await db.units.bulkPut(parsed.units);
    if (Array.isArray(parsed.links)) await db.links.bulkPut(parsed.links);
    if (Array.isArray(parsed.stories)) await db.stories.bulkPut(parsed.stories);
    await db.questions.bulkPut(parsed.questions);
    if (Array.isArray(parsed.attempts)) await db.attempts.bulkPut(parsed.attempts);
  });
  return { unitCount: parsed.units.length, questionCount: parsed.questions.length };
}
