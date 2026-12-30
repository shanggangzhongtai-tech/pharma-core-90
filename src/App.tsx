import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  Network,
  ClipboardCheck,
  Settings,
  Menu,
  X,
  Loader2,
} from 'lucide-react';
import {
  db,
  ensureDatabaseSeeded,
  loadSettings,
  saveSettings,
} from './db/database';
import type {
  AppSettings,
  CrossSubjectLink,
  CrossSummaryStory,
  EssenceBrief,
  Question,
  StudyUnit,
  TestAttempt,
} from './types/pharma';
import type { AnalyzedUnitPayload } from './services/aiGeneratorService';
import { DashboardView } from './components/DashboardView';
import { LibraryView } from './components/LibraryView';
import { CrossSubjectView } from './components/CrossSubjectView';
import { ExamBuilderView, type StartExamConfig } from './components/ExamBuilderView';
import { ExamSessionView, type ActiveExamSession } from './components/ExamSessionView';
import { SettingsView } from './components/SettingsView';

type NavTab = 'dashboard' | 'library' | 'cross' | 'exams' | 'settings';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('import')) return 'library';
    }
    return 'dashboard';
  });
  const [incomingImportMode, setIncomingImportMode] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('import');
    }
    return null;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [units, setUnits] = useState<StudyUnit[]>([]);
  const [links, setLinks] = useState<CrossSubjectLink[]>([]);
  const [stories, setStories] = useState<CrossSummaryStory[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);

  const reloadAll = useCallback(async () => {
    await ensureDatabaseSeeded();
    const [u, l, s, q, a] = await Promise.all([
      db.units.orderBy('createdAt').reverse().toArray(),
      db.links.toArray(),
      db.stories.toArray(),
      db.questions.orderBy('createdAt').reverse().toArray(),
      db.attempts.orderBy('completedAt').reverse().toArray(),
    ]);
    setUnits(u);
    setLinks(l);
    setStories(s);
    setQuestions(q);
    setAttempts(a);
  }, []);

  useEffect(() => {
    reloadAll().finally(() => setLoading(false));
  }, [reloadAll]);

  const handleUpdateSettings = (next: AppSettings) => {
    saveSettings(next);
    setSettings(next);
  };

  const handleUnitAdded = async (payload: AnalyzedUnitPayload) => {
    await db.transaction('rw', [db.units, db.links, db.stories, db.questions], async () => {
      await db.units.put(payload.unit);
      if (payload.links.length > 0) await db.links.bulkPut(payload.links);
      if (payload.story) await db.stories.put(payload.story);
      if (payload.questions.length > 0) await db.questions.bulkPut(payload.questions);
    });
    await reloadAll();
  };

  const handleUnitDeleted = async (unitId: string) => {
    await db.transaction('rw', [db.units, db.links, db.questions], async () => {
      await db.units.delete(unitId);
      const relatedLinks = await db.links
        .filter((l) => l.sourceUnitId === unitId || l.targetUnitId === unitId)
        .primaryKeys();
      await db.links.bulkDelete(relatedLinks);
      const unitQuestions = await db.questions.where('unitId').equals(unitId).primaryKeys();
      await db.questions.bulkDelete(unitQuestions);
    });
    await reloadAll();
  };

  const handleUpdateEssence = async (unitId: string, updated: EssenceBrief) => {
    await db.units.update(unitId, { essence: updated, updatedAt: Date.now() });
    await reloadAll();
  };

  const handleAddLink = async (link: Omit<CrossSubjectLink, 'id'>) => {
    const id = `link-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await db.links.put({ ...link, id });
    await reloadAll();
  };

  const handleQuestionsGenerated = async (newQuestions: Question[]) => {
    await db.questions.bulkPut(newQuestions);
    await reloadAll();
  };

  const handleCompleteAttempt = async (attempt: TestAttempt) => {
    await db.attempts.put(attempt);
    await reloadAll();
  };

  const launchExam = (config: StartExamConfig) => {
    const unitSet = new Set(config.unitIds);
    const targetUnits = units.filter((u) => unitSet.has(u.id));

    let pool = questions.filter((q) => {
      if (config.questionIds && config.questionIds.length > 0) {
        return config.questionIds.includes(q.id);
      }
      if (!unitSet.has(q.unitId)) return false;
      if (config.formatFilter && config.formatFilter !== 'all' && q.format !== config.formatFilter) {
        return false;
      }
      return true;
    });

    if (config.shuffle) {
      pool = shuffleArray(pool);
    }
    if (config.maxQuestions && pool.length > config.maxQuestions) {
      pool = pool.slice(0, config.maxQuestions);
    }

    if (pool.length === 0 || targetUnits.length === 0) {
      window.alert('選択された範囲に出題可能な問題がありません。教材ライブラリから問題を追加してください。');
      return;
    }

    // Keep only units that actually appear in the selected questions
    const activeUnitIds = new Set(pool.map((q) => q.unitId));
    const activeUnits = targetUnits.filter((u) => activeUnitIds.has(u.id));

    setActiveExam({
      title: config.title,
      mode: config.mode,
      units: activeUnits.length > 0 ? activeUnits : targetUnits,
      questions: pool,
      quizStyle: config.quizStyle,
      requireEssenceBeforeTest: settings.requireEssenceBeforeTest,
      targetScore: settings.targetScore,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: NavTab; label: string; sub: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: '9割ダッシュボード', sub: '達成率・弱点分析', icon: LayoutDashboard },
    { id: 'library', label: '教材PDF・定期試験', sub: 'GoodNotes / 学年・中間期末', icon: FileText },
    { id: 'cross', label: '教科横断マップ', sub: '図・表・ひとことまとめ', icon: Network },
    { id: 'exams', label: 'テスト・国試総まとめ', sub: '範囲自由選択テスト', icon: ClipboardCheck },
    { id: 'settings', label: '設定・AI連携・初期化', sub: 'Gemini API・初期化・復元', icon: Settings },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3 text-slate-600">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        <p className="text-sm font-semibold">PharmaCore 90 を読み込んでいます...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white z-30">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100">
          <img
            src="./app-icon.png"
            alt="PharmaCore 90"
            className="h-10 w-10 rounded-2xl object-cover shadow-sm ring-1 ring-slate-900/10"
          />
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900">PharmaCore 90</div>
            <div className="text-[11px] font-semibold text-teal-700">本質理解 × 国試9割合格</div>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !activeExam && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveExam(null);
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-900 border border-teal-200/80 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-teal-600' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="rounded-xl bg-gradient-to-br from-teal-50 to-sky-50 border border-teal-100 p-3.5 text-xs space-y-1">
            <div className="font-bold text-teal-900">学習鉄則：本質ファースト</div>
            <p className="text-[11px] text-teal-800/80 leading-relaxed">
              「なぜ・何のために学ぶのか」を言語化してから解くことで、丸暗記を防ぎ9割突破へ直結させます。
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 py-3">
        <div className="flex items-center gap-2.5">
          <img
            src="./app-icon.png"
            alt="PharmaCore 90"
            className="h-8 w-8 rounded-xl object-cover shadow-xs ring-1 ring-slate-900/10"
          />
          <span className="text-sm font-extrabold text-slate-900">PharmaCore 90</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-200 bg-white p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !activeExam && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveExam(null);
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold ${
                  active ? 'bg-teal-50 text-teal-900' : 'text-slate-600'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-68">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeExam ? (
            <ExamSessionView
              key={`${activeExam.title}-${activeExam.questions.length}-${activeExam.questions[0]?.id}`}
              session={activeExam}
              onCompleteAttempt={handleCompleteAttempt}
              onExit={() => setActiveExam(null)}
              onStartRevenge={(wrongQuestions, wrongUnits) => {
                setActiveExam({
                  title: `${activeExam.title}（誤答リベンジ）`,
                  mode: 'weakness_revenge',
                  units: wrongUnits,
                  questions: wrongQuestions,
                  quizStyle: 'study',
                  requireEssenceBeforeTest: settings.requireEssenceBeforeTest,
                  targetScore: settings.targetScore,
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activeTab === 'dashboard' ? (
            <DashboardView
              units={units}
              links={links}
              questions={questions}
              attempts={attempts}
              settings={settings}
              onNavigate={(tab) => setActiveTab(tab)}
              onStartQuickExam={(title, unitIds, mode) =>
                launchExam({ title, unitIds, mode, quizStyle: 'study', shuffle: true })
              }
            />
          ) : activeTab === 'library' ? (
            <LibraryView
              units={units}
              questions={questions}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              incomingImportMode={incomingImportMode}
              onClearIncomingImport={() => {
                setIncomingImportMode(null);
                if (typeof window !== 'undefined' && window.location.search) {
                  window.history.replaceState({}, '', window.location.pathname);
                }
              }}
              onUnitAdded={handleUnitAdded}
              onUnitDeleted={handleUnitDeleted}
              onUpdateEssence={handleUpdateEssence}
              onStartExamForUnits={(title, unitIds, mode) =>
                launchExam({ title, unitIds, mode, quizStyle: 'study', shuffle: false })
              }
            />
          ) : activeTab === 'cross' ? (
            <CrossSubjectView
              units={units}
              links={links}
              stories={stories}
              onAddLink={handleAddLink}
              onStartExamForUnits={(title, unitIds, mode) =>
                launchExam({ title, unitIds, mode, quizStyle: 'study', shuffle: true })
              }
            />
          ) : activeTab === 'exams' ? (
            <ExamBuilderView
              units={units}
              questions={questions}
              attempts={attempts}
              settings={settings}
              onStartExam={launchExam}
              onQuestionsGenerated={handleQuestionsGenerated}
            />
          ) : (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onDataReloaded={reloadAll}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
