import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Play,
  Sparkles,
  Layers,
  CalendarDays,
  Target,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  FORMAT_LABELS,
  formatExamBucketKey,
  formatExamBucketLabel,
  type AppSettings,
  type ExamTerm,
  type Grade,
  type Question,
  type QuestionFormat,
  type Semester,
  type StudyUnit,
  type TestAttempt,
} from '../types/pharma';
import { generateCrossExamQuestions } from '../services/aiGeneratorService';
import { SubjectBadge } from './SubjectBadge';

export interface StartExamConfig {
  title: string;
  mode: 'regular_exam' | 'comprehensive' | 'weakness_revenge' | 'unit_drill';
  unitIds: string[];
  questionIds?: string[];
  quizStyle: 'study' | 'mock';
  maxQuestions?: number;
  formatFilter?: QuestionFormat | 'all';
  shuffle?: boolean;
}

interface ExamBuilderViewProps {
  units: StudyUnit[];
  questions: Question[];
  attempts: TestAttempt[];
  settings: AppSettings;
  onStartExam: (config: StartExamConfig) => void;
  onQuestionsGenerated: (newQuestions: Question[]) => Promise<void>;
}

export function ExamBuilderView({
  units,
  questions,
  attempts,
  settings,
  onStartExam,
  onQuestionsGenerated,
}: ExamBuilderViewProps) {
  const [builderTab, setBuilderTab] = useState<'comprehensive' | 'regular'>('comprehensive');

  // Comprehensive custom selector state (default: select all)
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>(() => units.map((u) => u.id));
  const [quizStyle, setQuizStyle] = useState<'study' | 'mock'>('study');
  const [formatFilter, setFormatFilter] = useState<QuestionFormat | 'all'>('all');
  const [maxQuestions, setMaxQuestions] = useState<number>(20);
  const [shuffle, setShuffle] = useState<boolean>(true);
  const [customTitle, setCustomTitle] = useState('');

  // AI cross-question generator state
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Compute accuracy per unit from attempts
  const unitAccuracyMap = useMemo(() => {
    const stats = new Map<string, { correct: number; total: number }>();
    for (const att of attempts) {
      for (const ans of att.answers) {
        const cur = stats.get(ans.unitId) || { correct: 0, total: 0 };
        cur.total += 1;
        if (ans.isCorrect) cur.correct += 1;
        stats.set(ans.unitId, cur);
      }
    }
    const result = new Map<string, number | null>();
    for (const u of units) {
      const s = stats.get(u.id);
      result.set(u.id, s && s.total > 0 ? Math.round((s.correct / s.total) * 100) : null);
    }
    return result;
  }, [attempts, units]);

  const questionCountByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      map.set(q.unitId, (map.get(q.unitId) || 0) + 1);
    }
    return map;
  }, [questions]);

  // Group units by exam bucket
  const examBuckets = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        grade: Grade;
        semester: Semester;
        examTerm: ExamTerm;
        label: string;
        units: StudyUnit[];
      }
    >();

    for (const u of units) {
      const key = formatExamBucketKey(u.grade, u.semester, u.examTerm);
      if (!map.has(key)) {
        map.set(key, {
          key,
          grade: u.grade,
          semester: u.semester,
          examTerm: u.examTerm,
          label: formatExamBucketLabel(u.grade, u.semester, u.examTerm),
          units: [],
        });
      }
      map.get(key)!.units.push(u);
    }

    const semOrder: Record<Semester, number> = { first: 1, second: 2, full: 3 };
    const termOrder: Record<ExamTerm, number> = { midterm: 1, final: 2, other: 3 };

    return Array.from(map.values()).sort((a, b) => {
      if (a.grade !== b.grade) return a.grade - b.grade;
      if (a.semester !== b.semester) return semOrder[a.semester] - semOrder[b.semester];
      return termOrder[a.examTerm] - termOrder[b.examTerm];
    });
  }, [units]);

  // Best score per regular exam bucket
  const bucketBestScore = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of examBuckets) {
      const unitSet = new Set(b.units.map((u) => u.id));
      let best = -1;
      for (const att of attempts) {
        const overlaps = att.unitIds.some((id) => unitSet.has(id));
        if (att.mode === 'regular_exam' && overlaps && att.title.includes(b.label)) {
          best = Math.max(best, att.score);
        }
      }
      if (best >= 0) map.set(b.key, best);
    }
    return map;
  }, [examBuckets, attempts]);

  // Valid selected units (in case units were deleted)
  const validSelectedSet = useMemo(() => {
    const existing = new Set(units.map((u) => u.id));
    return new Set(selectedUnitIds.filter((id) => existing.has(id)));
  }, [selectedUnitIds, units]);

  const matchingQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (!validSelectedSet.has(q.unitId)) return false;
      if (formatFilter !== 'all' && q.format !== formatFilter) return false;
      return true;
    });
  }, [questions, validSelectedSet, formatFilter]);

  const toggleUnit = (unitId: string) => {
    setSelectedUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const toggleBucket = (bucketUnitIds: string[]) => {
    const allSelected = bucketUnitIds.every((id) => validSelectedSet.has(id));
    if (allSelected) {
      setSelectedUnitIds((prev) => prev.filter((id) => !bucketUnitIds.includes(id)));
    } else {
      setSelectedUnitIds((prev) => Array.from(new Set([...prev, ...bucketUnitIds])));
    }
  };

  const selectWeakUnits = () => {
    const weakIds = units
      .filter((u) => {
        const acc = unitAccuracyMap.get(u.id);
        return acc == null || acc < settings.targetScore;
      })
      .map((u) => u.id);
    setSelectedUnitIds(weakIds.length > 0 ? weakIds : units.map((u) => u.id));
  };

  const handleGenerateAiQuestions = async () => {
    const chosenUnits = units.filter((u) => validSelectedSet.has(u.id));
    if (chosenUnits.length === 0) return;
    setGeneratingAi(true);
    setAiNotice(null);
    try {
      const res = await generateCrossExamQuestions(chosenUnits, 5, settings);
      if (res.questions.length > 0) {
        await onQuestionsGenerated(res.questions);
        setAiNotice(`選択範囲を横断する国試複合問題を ${res.questions.length}問 新規生成し、問題バンクに追加しました！`);
      } else {
        setAiNotice(res.message || '問題を追加生成できませんでした。');
      }
    } catch (err) {
      setAiNotice(err instanceof Error ? err.message : 'AI生成中にエラーが発生しました。');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleStartComprehensive = () => {
    const chosenIds = Array.from(validSelectedSet);
    if (chosenIds.length === 0 || matchingQuestions.length === 0) return;
    const title =
      customTitle.trim() ||
      `国試総まとめテスト（${chosenIds.length}単元・目標${settings.targetScore}%）`;
    onStartExam({
      title,
      mode: 'comprehensive',
      unitIds: chosenIds,
      quizStyle,
      formatFilter,
      maxQuestions: Math.min(maxQuestions, matchingQuestions.length),
      shuffle,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">定期試験対策 ＆ 国試総まとめテスト</h1>
          <p className="text-sm text-slate-600 mt-1">
            学年・学期・中間/期末別の定期テストはもちろん、今までの試験範囲を自由に組み合わせて国家試験向けの総まとめテストを作成できます。
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-bold text-teal-800">
          <Target className="h-4 w-4 text-teal-600" />
          本質確認 → 演習（目標 {settings.targetScore}%）
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setBuilderTab('comprehensive')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            builderTab === 'comprehensive'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Layers className="h-4 w-4" />
          国試 総まとめテスト（範囲を自由選択）
        </button>
        <button
          type="button"
          onClick={() => setBuilderTab('regular')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
            builderTab === 'regular'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          定期試験別テスト（学年・中間/期末）
        </button>
      </div>

      {/* TAB A: Comprehensive Custom Range Builder */}
      {builderTab === 'comprehensive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Checkboxes grouped by Regular Exam */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
              <div className="text-xs sm:text-sm font-bold text-slate-800">
                出題に含める定期試験範囲・単元を選択（現在 {validSelectedSet.size} / {units.length} 単元）
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedUnitIds(units.map((u) => u.id))}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  すべて選択
                </button>
                <button
                  type="button"
                  onClick={selectWeakUnits}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  {settings.targetScore}%未満・未受験のみ
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUnitIds([])}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50 cursor-pointer"
                >
                  選択解除
                </button>
              </div>
            </div>

            {examBuckets.map((bucket) => {
              const bucketIds = bucket.units.map((u) => u.id);
              const selectedInBucket = bucketIds.filter((id) => validSelectedSet.has(id)).length;
              const allChecked = selectedInBucket === bucketIds.length && bucketIds.length > 0;

              return (
                <div
                  key={bucket.key}
                  className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleBucket(bucketIds)}
                    className="w-full flex items-center justify-between gap-3 bg-slate-50/80 px-4 py-3 border-b border-slate-100 hover:bg-teal-50/40 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {allChecked ? (
                        <CheckSquare className="h-5 w-5 text-teal-600 shrink-0" />
                      ) : (
                        <Square className="h-5 w-5 text-slate-400 shrink-0" />
                      )}
                      <div>
                        <div className="text-sm font-bold text-slate-900">{bucket.label}</div>
                        <div className="text-xs text-slate-500">
                          {selectedInBucket} / {bucket.units.length} 単元を選択中
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-teal-700">
                      {allChecked ? 'この試験範囲を解除' : 'この試験範囲をまるごと選択'}
                    </span>
                  </button>

                  <div className="divide-y divide-slate-100">
                    {bucket.units.map((u) => {
                      const checked = validSelectedSet.has(u.id);
                      const qCount = questionCountByUnit.get(u.id) || 0;
                      const acc = unitAccuracyMap.get(u.id);

                      return (
                        <label
                          key={u.id}
                          className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition ${
                            checked ? 'bg-teal-50/25' : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUnit(u.id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <SubjectBadge subject={u.subject} size="xs" />
                              <span className="text-sm font-bold text-slate-900">{u.title}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                              本質：{u.essence.whyWeLearn}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="text-[11px] font-semibold text-slate-500">{qCount}問</span>
                            {acc == null ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                未受験
                              </span>
                            ) : acc >= settings.targetScore ? (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {acc}% 達成
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                {acc}% 要強化
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Test Configuration Sticky Card */}
          <div className="lg:col-span-4">
            <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <SlidersHorizontal className="h-5 w-5 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900">総まとめテスト設定</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3">
                  <div className="text-[11px] font-bold text-teal-700">選択単元</div>
                  <div className="text-2xl font-extrabold text-teal-900 mt-0.5">
                    {validSelectedSet.size}
                    <span className="text-xs font-medium ml-0.5">単元</span>
                  </div>
                </div>
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3">
                  <div className="text-[11px] font-bold text-indigo-700">対象問題数</div>
                  <div className="text-2xl font-extrabold text-indigo-900 mt-0.5">
                    {matchingQuestions.length}
                    <span className="text-xs font-medium ml-0.5">問</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">テスト名（任意）</label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="例：1〜3年 循環器×動態 国試総まとめ"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">受験スタイル</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setQuizStyle('study')}
                      className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        quizStyle === 'study'
                          ? 'border-teal-600 bg-teal-50/70 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">1問ずつ本質確認</div>
                      <div className="text-[10px] opacity-80 mt-0.5">解くたびに解説＋本質</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizStyle('mock')}
                      className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        quizStyle === 'mock'
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">本番模試モード</div>
                      <div className="text-[10px] opacity-80 mt-0.5">最後に一括採点・9割判定</div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">出題形式</label>
                    <select
                      value={formatFilter}
                      onChange={(e) => setFormatFilter(e.target.value as QuestionFormat | 'all')}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                    >
                      <option value="all">すべてミックス</option>
                      {(Object.keys(FORMAT_LABELS) as QuestionFormat[]).map((f) => (
                        <option key={f} value={f}>
                          {FORMAT_LABELS[f]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">最大出題数</label>
                    <select
                      value={maxQuestions}
                      onChange={(e) => setMaxQuestions(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                    >
                      <option value={5}>5問（クイック）</option>
                      <option value={10}>10問（標準）</option>
                      <option value={20}>20問（本格総まとめ）</option>
                      <option value={100}>選択範囲の全問</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffle}
                    onChange={(e) => setShuffle(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  科目を横断してランダム順で出題する
                </label>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={validSelectedSet.size === 0 || matchingQuestions.length === 0}
                  onClick={handleStartComprehensive}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:from-teal-700 hover:to-sky-700 disabled:opacity-40 transition cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  本質確認 → 総まとめテスト開始
                </button>

                <button
                  type="button"
                  disabled={validSelectedSet.size === 0 || generatingAi}
                  onClick={handleGenerateAiQuestions}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100/70 disabled:opacity-50 transition cursor-pointer"
                >
                  {generatingAi ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      選択範囲の横断複合問題をAI生成中...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                      選択範囲の横断複合問題をAIで5問追加
                    </>
                  )}
                </button>
              </div>

              {aiNotice && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 leading-relaxed">
                  {aiNotice}
                </div>
              )}

              {matchingQuestions.length === 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>選択された条件に一致する問題がありません。単元または出題形式を見直してください。</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB B: Regular Exam Cards */}
      {builderTab === 'regular' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {examBuckets.map((bucket) => {
            const unitIds = bucket.units.map((u) => u.id);
            const bucketQCount = unitIds.reduce((acc, id) => acc + (questionCountByUnit.get(id) || 0), 0);
            const best = bucketBestScore.get(bucket.key);
            const passed90 = best !== undefined && best >= settings.targetScore;

            return (
              <div
                key={bucket.key}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-indigo-300 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                        {bucket.grade}年生 定期試験対策
                      </span>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{bucket.label}</h3>
                    </div>
                    {best !== undefined ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold border ${
                          passed90
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {passed90 && <CheckCircle2 className="h-3.5 w-3.5" />}
                        最高 {best}%
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                        未受験
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {bucket.units.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <SubjectBadge subject={u.subject} size="xs" short />
                            <span className="text-xs font-bold text-slate-800 truncate">{u.title}</span>
                          </div>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {questionCountByUnit.get(u.id) || 0}問
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-1">
                          本質：{u.essence.whyWeLearn}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={bucketQCount === 0}
                    onClick={() =>
                      onStartExam({
                        title: `${bucket.label} 対策テスト`,
                        mode: 'regular_exam',
                        unitIds,
                        quizStyle: 'study',
                        shuffle: false,
                      })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    本質確認 → 対策テスト ({bucketQCount}問)
                  </button>
                  <button
                    type="button"
                    disabled={bucketQCount === 0}
                    onClick={() =>
                      onStartExam({
                        title: `${bucket.label} 本番模試`,
                        mode: 'regular_exam',
                        unitIds,
                        quizStyle: 'mock',
                        shuffle: true,
                      })
                    }
                    className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 transition cursor-pointer"
                  >
                    模試形式
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
