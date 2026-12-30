import { useMemo } from 'react';
import {
  Target,
  FileUp,
  Network,
  Layers,
  Play,
  Trophy,
  AlertCircle,
  BookOpen,
  Compass,
  TrendingUp,
} from 'lucide-react';
import {
  SUBJECT_LIST,
  formatExamBucketLabel,
  type AppSettings,
  type CrossSubjectLink,
  type Question,
  type StudyUnit,
  type SubjectId,
  type TestAttempt,
} from '../types/pharma';
import { SubjectBadge } from './SubjectBadge';

interface DashboardViewProps {
  units: StudyUnit[];
  links: CrossSubjectLink[];
  questions: Question[];
  attempts: TestAttempt[];
  settings: AppSettings;
  onNavigate: (tab: 'dashboard' | 'library' | 'cross' | 'exams' | 'settings') => void;
  onStartQuickExam: (title: string, unitIds: string[], mode: 'weakness_revenge' | 'comprehensive' | 'unit_drill') => void;
}

export function DashboardView({
  units,
  links,
  questions,
  attempts,
  settings,
  onNavigate,
  onStartQuickExam,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    let totalAnswers = 0;
    let totalCorrect = 0;

    const subjectStats = new Map<SubjectId, { correct: number; total: number }>();
    const unitStats = new Map<string, { correct: number; total: number }>();

    for (const att of attempts) {
      for (const ans of att.answers) {
        totalAnswers += 1;
        if (ans.isCorrect) totalCorrect += 1;

        const s = subjectStats.get(ans.subject) || { correct: 0, total: 0 };
        s.total += 1;
        if (ans.isCorrect) s.correct += 1;
        subjectStats.set(ans.subject, s);

        const u = unitStats.get(ans.unitId) || { correct: 0, total: 0 };
        u.total += 1;
        if (ans.isCorrect) u.correct += 1;
        unitStats.set(ans.unitId, u);
      }
    }

    const overallRate = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

    const unitStatusList = units.map((u) => {
      const st = unitStats.get(u.id);
      const rate = st && st.total > 0 ? Math.round((st.correct / st.total) * 100) : null;
      return { unit: u, rate, answered: st?.total || 0 };
    });

    const masteredUnitsCount = unitStatusList.filter(
      (item) => item.rate !== null && item.rate >= settings.targetScore
    ).length;

    const priorityUnits = unitStatusList
      .filter((item) => item.rate === null || item.rate < settings.targetScore)
      .sort((a, b) => {
        if (a.rate === null && b.rate === null) return 0;
        if (a.rate === null) return 1; // 受験済みで9割未満を最優先
        if (b.rate === null) return -1;
        return a.rate - b.rate;
      });

    return {
      totalAnswers,
      overallRate,
      subjectStats,
      masteredUnitsCount,
      priorityUnits,
    };
  }, [units, attempts, settings.targetScore]);

  const gapToTarget = Math.max(0, settings.targetScore - stats.overallRate);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero 90% Goal Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-sky-950 p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/20 border border-teal-400/30 px-3 py-1 text-xs font-bold text-teal-200">
              <Compass className="h-3.5 w-3.5" />
              本質理解ファースト × 薬剤師国家試験 {settings.targetScore}% 突破プログラム
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              「なぜ学ぶのか」から繋げる、国試9割への最短ルート
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              授業PDFを学年・中間/期末ごとに蓄積し、物理・化学・生物から薬理・薬剤・病態・実務まで一本の線で理解。
              問題の前に必ず単元の本質を確認する学習サイクルで、初見の複合問題にも揺るがない実力を築きます。
            </p>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-teal-400 transition cursor-pointer"
              >
                <FileUp className="h-4 w-4" />
                教科書・授業PDFを取り込む
              </button>
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-white/25 transition cursor-pointer"
              >
                <Layers className="h-4 w-4" />
                国試総まとめテストを作る
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cross')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-white/10 transition cursor-pointer"
              >
                <Network className="h-4 w-4" />
                教科横断マップを見る
              </button>
            </div>
          </div>

          {/* 90% Target Gauge Card */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-5 backdrop-blur-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-200">
                <span>現在の総合正答率</span>
                <span className="inline-flex items-center gap-1">
                  <Target className="h-3.5 w-3.5" />
                  目標 {settings.targetScore}%
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-5xl font-black tracking-tight">
                  {stats.totalAnswers > 0 ? `${stats.overallRate}%` : '--%'}
                </span>
                {stats.totalAnswers > 0 && (
                  <span className="text-xs font-bold text-amber-300">
                    {gapToTarget === 0 ? '目標達成圏！' : `目標まであと +${gapToTarget}%`}
                  </span>
                )}
              </div>
              {/* Target progress bar */}
              <div className="relative mt-4 h-3 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${stats.overallRate}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                  style={{ left: `${settings.targetScore}%` }}
                  title={`目標 ${settings.targetScore}%`}
                />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-300">
                <div className="rounded-lg bg-white/5 py-1.5">
                  <div className="font-extrabold text-white text-sm">{units.length}</div>
                  <div>登録単元</div>
                </div>
                <div className="rounded-lg bg-white/5 py-1.5">
                  <div className="font-extrabold text-white text-sm">{links.length}</div>
                  <div>横断リンク</div>
                </div>
                <div className="rounded-lg bg-white/5 py-1.5">
                  <div className="font-extrabold text-emerald-300 text-sm">
                    {stats.masteredUnitsCount}/{units.length}
                  </div>
                  <div>9割達成</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid: Subject Progress & Priority Units */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 9-Subject 90% Progress */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-teal-600" />
                国試9科目別 9割達成レーダー
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                黒の縦線が目標ライン（{settings.targetScore}%）です。全科目90%超えを目指します。
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">問題バンク {questions.length}問</span>
          </div>

          <div className="space-y-3">
            {SUBJECT_LIST.map((s) => {
              const sUnits = units.filter((u) => u.subject === s.id);
              const st = stats.subjectStats.get(s.id);
              const rate = st && st.total > 0 ? Math.round((st.correct / st.total) * 100) : null;

              return (
                <div key={s.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <SubjectBadge subject={s.id} size="xs" />
                      <span className="text-slate-500">{sUnits.length}単元</span>
                    </div>
                    <span
                      className={`font-bold ${
                        rate === null
                          ? 'text-slate-400'
                          : rate >= settings.targetScore
                          ? 'text-emerald-600'
                          : 'text-amber-700'
                      }`}
                    >
                      {rate === null ? '未演習' : `${rate}%（${st?.correct}/${st?.total}問）`}
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${rate ?? 0}%`,
                        backgroundColor: rate !== null && rate >= settings.targetScore ? '#10b981' : s.color,
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900/50"
                      style={{ left: `${settings.targetScore}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Priority Weak / Unstudied Units */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                9割未達・優先リベンジ単元
              </h2>
              {stats.priorityUnits.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onStartQuickExam(
                      `9割未達単元 集中リベンジ（${Math.min(4, stats.priorityUnits.length)}単元）`,
                      stats.priorityUnits.slice(0, 4).map((p) => p.unit.id),
                      'weakness_revenge'
                    )
                  }
                  className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  まとめて克服 →
                </button>
              )}
            </div>

            {units.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-2.5">
                <Compass className="h-8 w-8 text-teal-600 mx-auto" />
                <div className="text-sm font-bold text-slate-900">
                  まだ単元が登録されていません（初期化済み）
                </div>
                <p className="text-xs text-slate-600">
                  GoodNotesから書き出した教科書・授業スライドPDFを取り込んで、自分専用の9割突破データベースを始めましょう。
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  最初のPDFを取り込む
                </button>
              </div>
            ) : stats.priorityUnits.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                <Trophy className="h-8 w-8 text-emerald-600 mx-auto" />
                <div className="text-sm font-bold text-emerald-900">
                  すべての登録単元で目標 {settings.targetScore}% 以上を達成中！
                </div>
                <p className="text-xs text-emerald-700">
                  新しいPDFを取り込むか、総まとめテストで複合問題に挑戦しましょう。
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {stats.priorityUnits.slice(0, 6).map(({ unit, rate }) => (
                  <div
                    key={unit.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 hover:border-teal-300 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SubjectBadge subject={unit.subject} size="xs" short />
                          <span className="text-[11px] text-slate-500">
                            {formatExamBucketLabel(unit.grade, unit.semester, unit.examTerm)}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {unit.title}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          rate === null
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {rate === null ? '未演習' : `${rate}%`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-2">
                      <strong className="text-teal-800">本質：</strong>
                      {unit.essence.whyWeLearn}
                    </p>
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          onStartQuickExam(`${unit.title} 本質リベンジ`, [unit.id], 'unit_drill')
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        本質確認 → 演習
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Attempts History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          最近のテスト受験履歴
        </h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            まだテスト履歴がありません。定期試験対策や総まとめテストに挑戦してみましょう。
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px] text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="pb-2.5">実施日時</th>
                  <th className="pb-2.5">テスト名</th>
                  <th className="pb-2.5 text-center">本質確認</th>
                  <th className="pb-2.5 text-right">スコア</th>
                  <th className="pb-2.5 text-right">9割判定</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.slice(0, 8).map((att) => {
                  const passed = att.score >= settings.targetScore;
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3 text-xs text-slate-500">
                        {new Date(att.completedAt).toLocaleString('ja-JP', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 font-bold text-slate-900">{att.title}</td>
                      <td className="py-3 text-center">
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                          {att.essenceReviewed ? '確認済' : '—'}
                        </span>
                      </td>
                      <td className="py-3 text-right font-extrabold text-slate-900">
                        {att.score}%{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({att.correctCount}/{att.totalCount})
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            passed
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {passed ? '9割達成' : `あと${settings.targetScore - att.score}%`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
