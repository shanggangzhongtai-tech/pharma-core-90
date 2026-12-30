import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Clock,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  FORMAT_LABELS,
  SUBJECT_MAP,
  type AnswerRecord,
  type Question,
  type StudyUnit,
  type TestAttempt,
} from '../types/pharma';
import { SubjectBadge } from './SubjectBadge';
import { EssenceCard } from './EssenceCard';

export interface ActiveExamSession {
  title: string;
  mode: 'regular_exam' | 'comprehensive' | 'weakness_revenge' | 'unit_drill';
  units: StudyUnit[];
  questions: Question[];
  quizStyle: 'study' | 'mock';
  requireEssenceBeforeTest: boolean;
  targetScore: number;
}

interface ExamSessionViewProps {
  session: ActiveExamSession;
  onCompleteAttempt: (attempt: TestAttempt) => Promise<void>;
  onExit: () => void;
  onStartRevenge: (wrongQuestions: Question[], relatedUnits: StudyUnit[]) => void;
}

type Phase = 'essence_briefing' | 'quiz' | 'result';

function arraysEqualSorted(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((v, i) => v === sb[i]);
}

export function ExamSessionView({
  session,
  onCompleteAttempt,
  onExit,
  onStartRevenge,
}: ExamSessionViewProps) {
  const [phase, setPhase] = useState<Phase>('essence_briefing');
  const [briefingIndex, setBriefingIndex] = useState(0);
  const [acknowledgedUnitIds, setAcknowledgedUnitIds] = useState<string[]>([]);

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, number[]>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showInlineEssence, setShowInlineEssence] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedAttempt, setSavedAttempt] = useState<TestAttempt | null>(null);

  const unitMap = useMemo(() => new Map(session.units.map((u) => [u.id, u])), [session.units]);

  // Timer during quiz phase
  useEffect(() => {
    if (phase !== 'quiz') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const currentQuestion = session.questions[currentIdx];
  const currentUnit = currentQuestion ? unitMap.get(currentQuestion.unitId) : undefined;
  const requiredSelectCount = currentQuestion?.correctIndices.length || 1;
  const currentSelection = currentQuestion ? selectedMap[currentQuestion.id] || [] : [];
  const isCurrentRevealed = currentQuestion ? Boolean(revealedIds[currentQuestion.id]) : false;

  const allEssenceAcknowledged = session.units.every((u) => acknowledgedUnitIds.includes(u.id));

  const toggleAcknowledge = (unitId: string) => {
    setAcknowledgedUnitIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  const handleAcknowledgeAndNextBriefing = () => {
    const curUnit = session.units[briefingIndex];
    if (curUnit && !acknowledgedUnitIds.includes(curUnit.id)) {
      setAcknowledgedUnitIds((prev) => [...prev, curUnit.id]);
    }
    if (briefingIndex < session.units.length - 1) {
      setBriefingIndex((prev) => prev + 1);
    }
  };

  const handleStartQuiz = () => {
    setPhase('quiz');
    setCurrentIdx(0);
    setShowInlineEssence(false);
  };

  const handleToggleChoice = (choiceIdx: number) => {
    if (!currentQuestion) return;
    if (session.quizStyle === 'study' && isCurrentRevealed) return;

    setSelectedMap((prev) => {
      const existing = prev[currentQuestion.id] || [];
      if (requiredSelectCount === 1) {
        return { ...prev, [currentQuestion.id]: [choiceIdx] };
      }
      if (existing.includes(choiceIdx)) {
        return { ...prev, [currentQuestion.id]: existing.filter((i) => i !== choiceIdx) };
      }
      if (existing.length >= requiredSelectCount) {
        // Replace oldest choice
        return { ...prev, [currentQuestion.id]: [...existing.slice(1), choiceIdx] };
      }
      return { ...prev, [currentQuestion.id]: [...existing, choiceIdx] };
    });
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion) return;
    setRevealedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleFinishQuiz = async () => {
    const answers: AnswerRecord[] = session.questions.map((q) => {
      const selected = selectedMap[q.id] || [];
      const u = unitMap.get(q.unitId);
      return {
        questionId: q.id,
        unitId: q.unitId,
        subject: u ? u.subject : 'practice',
        selectedIndices: selected,
        isCorrect: arraysEqualSorted(selected, q.correctIndices),
      };
    });

    const correctCount = answers.filter((a) => a.isCorrect).length;
    const totalCount = answers.length;
    const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    const attempt: TestAttempt = {
      id: `att-${Date.now().toString(36)}`,
      mode: session.mode,
      title: session.title,
      unitIds: session.units.map((u) => u.id),
      answers,
      score,
      correctCount,
      totalCount,
      essenceReviewed: allEssenceAcknowledged || acknowledgedUnitIds.length > 0,
      durationSec: elapsedSec,
      completedAt: Date.now(),
    };

    await onCompleteAttempt(attempt);
    setSavedAttempt(attempt);
    setPhase('result');
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // =========================================================================
  // PHASE 1: ESSENCE BRIEFING GATE (Core user requirement!)
  // =========================================================================
  if (phase === 'essence_briefing') {
    const briefingUnit = session.units[briefingIndex];

    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            テスト一覧に戻る
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-900">
            <Compass className="h-4 w-4 text-teal-700" />
            STEP 1 / 2：出題前の本質ブリーフィング（必須）
          </span>
        </div>

        {/* Intro banner */}
        <div className="rounded-2xl bg-gradient-to-r from-teal-700 via-teal-600 to-sky-600 p-5 sm:p-6 text-white shadow-sm">
          <div className="text-xs font-semibold text-teal-100 mb-1">{session.title}</div>
          <h1 className="text-xl sm:text-2xl font-bold">
            問題を解く前に、「何のために・なぜ学ぶのか」を確認しよう
          </h1>
          <p className="text-xs sm:text-sm text-teal-50/95 mt-1.5 leading-relaxed">
            丸暗記では国試9割の壁を越えられません。これから出題される {session.units.length}単元（全 {session.questions.length}問）の
            <strong>本質・原理・臨床での出口</strong>を先に頭に入れてから演習に入ります。
          </p>
        </div>

        {/* Unit selector pills if multiple units */}
        {session.units.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {session.units.map((u, idx) => {
              const ack = acknowledgedUnitIds.includes(u.id);
              const active = idx === briefingIndex;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setBriefingIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20'
                      : ack
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300'
                  }`}
                >
                  {ack ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] text-slate-700">
                      {idx + 1}
                    </span>
                  )}
                  <span className="truncate max-w-[180px]">{u.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Essence Card */}
        {briefingUnit && <EssenceCard unit={briefingUnit} />}

        {/* Acknowledge & Navigation footer */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2">
            {briefingUnit && (
              <button
                type="button"
                onClick={() => toggleAcknowledge(briefingUnit.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                  acknowledgedUnitIds.includes(briefingUnit.id)
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                }`}
              >
                <CheckCircle2
                  className={`h-4 w-4 ${
                    acknowledgedUnitIds.includes(briefingUnit.id) ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                {acknowledgedUnitIds.includes(briefingUnit.id)
                  ? 'この単元の本質を確認済み'
                  : 'この単元の本質を理解した'}
              </button>
            )}
            <span className="text-xs text-slate-500">
              確認済み {acknowledgedUnitIds.length} / {session.units.length}
            </span>
          </div>

          <div className="flex items-center gap-2 justify-end">
            {briefingIndex < session.units.length - 1 ? (
              <button
                type="button"
                onClick={handleAcknowledgeAndNextBriefing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                理解して次の単元の本質へ
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}

            <button
              type="button"
              disabled={session.requireEssenceBeforeTest && !allEssenceAcknowledged && session.units.length > 1}
              onClick={() => {
                if (briefingUnit && !acknowledgedUnitIds.includes(briefingUnit.id)) {
                  setAcknowledgedUnitIds((prev) => [...prev, briefingUnit.id]);
                }
                handleStartQuiz();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-teal-700 hover:to-sky-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              本質を押さえて問題演習スタート（全{session.questions.length}問）
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: QUIZ ARENA
  // =========================================================================
  if (phase === 'quiz' && currentQuestion) {
    const isCorrectNow = arraysEqualSorted(currentSelection, currentQuestion.correctIndices);
    const progressPct = Math.round(((currentIdx + 1) / session.questions.length) * 100);
    const answeredCount = Object.keys(selectedMap).filter((id) => (selectedMap[id]?.length || 0) > 0).length;

    return (
      <div className="max-w-4xl mx-auto space-y-4 animate-fade-in">
        {/* Top status bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('演習を中断してテスト一覧に戻りますか？')) onExit();
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              中断
            </button>
            <div>
              <div className="text-xs font-bold text-slate-900">{session.title}</div>
              <div className="text-[11px] text-slate-500">
                第 {currentIdx + 1} 問 / 全 {session.questions.length} 問（目標 {session.targetScore}%）
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {formatClock(elapsedSec)}
            </span>
            <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-teal-800">
              解答済 {answeredCount}/{session.questions.length}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 to-sky-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Always-accessible Essence Reminder Bar */}
        {currentUnit && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowInlineEssence((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-teal-50 transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="h-4 w-4 text-teal-600 shrink-0" />
                <span className="text-xs font-bold text-teal-900 shrink-0">この単元の本質：</span>
                <span className="text-xs text-teal-950 truncate">{currentUnit.essence.whyWeLearn}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 shrink-0">
                {showInlineEssence ? '閉じる' : '原理を見る'}
                {showInlineEssence ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </span>
            </button>
            {showInlineEssence && (
              <div className="border-t border-teal-200/70 bg-white/90 px-4 py-3 text-xs space-y-2">
                <p className="text-slate-800">
                  <strong className="text-teal-800">なぜ学ぶのか：</strong>
                  {currentUnit.essence.whyWeLearn}
                </p>
                <p className="text-slate-700">
                  <strong className="text-sky-800">原理の核心：</strong>
                  {currentUnit.essence.coreMechanism}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Question Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm space-y-5">
          {/* Meta badges */}
          <div className="flex flex-wrap items-center gap-2">
            {currentUnit && <SubjectBadge subject={currentUnit.subject} size="xs" />}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                DIFFICULTY_LABELS[currentQuestion.difficulty].badgeClass
              }`}
            >
              {DIFFICULTY_LABELS[currentQuestion.difficulty].label}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              {FORMAT_LABELS[currentQuestion.format]}
              {requiredSelectCount > 1 ? `（${requiredSelectCount}つ選択）` : ''}
            </span>
            {currentQuestion.relatedUnitIds && currentQuestion.relatedUnitIds.length > 0 && (
              <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-bold text-purple-700">
                科目横断・複合問題
              </span>
            )}
          </div>

          {/* Stem */}
          <div className="text-base sm:text-lg font-bold leading-relaxed text-slate-900">
            <span className="text-teal-700 mr-2">Q{currentIdx + 1}.</span>
            {currentQuestion.stem}
          </div>

          {/* Choices */}
          <div className="space-y-2.5">
            {currentQuestion.choices.map((choice, idx) => {
              const isSelected = currentSelection.includes(idx);
              const isCorrectChoice = currentQuestion.correctIndices.includes(idx);
              const showJudge = session.quizStyle === 'study' && isCurrentRevealed;

              let styleClass =
                'border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50/30 text-slate-800';
              if (showJudge) {
                if (isCorrectChoice) {
                  styleClass = 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/30';
                } else if (isSelected && !isCorrectChoice) {
                  styleClass = 'border-red-400 bg-red-50 text-red-950';
                } else {
                  styleClass = 'border-slate-200 bg-slate-50/60 text-slate-500';
                }
              } else if (isSelected) {
                styleClass = 'border-teal-600 bg-teal-50/70 text-teal-950 ring-2 ring-teal-500/20';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleToggleChoice(idx)}
                  className={`w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${styleClass}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold mt-0.5 ${
                      showJudge && isCorrectChoice
                        ? 'bg-emerald-600 text-white'
                        : showJudge && isSelected && !isCorrectChoice
                        ? 'bg-red-500 text-white'
                        : isSelected
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm leading-relaxed flex-1">{choice}</span>
                  {showJudge && isCorrectChoice && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {showJudge && isSelected && !isCorrectChoice && (
                    <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Study Mode Feedback */}
          {session.quizStyle === 'study' && isCurrentRevealed && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 animate-fade-in ${
                isCorrectNow ? 'border-emerald-200 bg-emerald-50/60' : 'border-rose-200 bg-rose-50/60'
              }`}
            >
              <div className="flex items-center gap-2">
                {isCorrectNow ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span className="text-sm font-extrabold text-emerald-800">
                      正解！原理からしっかり導けています
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-rose-600" />
                    <span className="text-sm font-extrabold text-rose-800">
                      不正解（正解：{currentQuestion.correctIndices.map((i) => i + 1).join('・')}番）
                    </span>
                  </>
                )}
              </div>

              <div className="text-xs sm:text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                {currentQuestion.explanation}
              </div>

              <div className="rounded-xl border border-teal-200 bg-white/90 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 mb-1">
                  <Compass className="h-4 w-4 text-teal-600" />
                  単元の「本質」とのつながり
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {currentQuestion.essenceConnection}
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => {
                setCurrentIdx((i) => Math.max(0, i - 1));
                setShowInlineEssence(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              前の問題
            </button>

            <div className="flex items-center gap-2">
              {session.quizStyle === 'study' && !isCurrentRevealed ? (
                <button
                  type="button"
                  disabled={currentSelection.length < requiredSelectCount}
                  onClick={handleCheckAnswer}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-40 transition cursor-pointer"
                >
                  解答を確定して本質解説を見る
                </button>
              ) : currentIdx < session.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentIdx((i) => i + 1);
                    setShowInlineEssence(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  次の問題へ
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishQuiz}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-teal-700 hover:to-indigo-700 transition cursor-pointer"
                >
                  <Trophy className="h-4 w-4" />
                  採点して9割達成判定を見る
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 3: RESULT & 90% TARGET ANALYSIS
  // =========================================================================
  if (phase === 'result' && savedAttempt) {
    const passed = savedAttempt.score >= session.targetScore;
    const neededCorrect = Math.ceil((session.targetScore / 100) * savedAttempt.totalCount);
    const shortBy = Math.max(0, neededCorrect - savedAttempt.correctCount);

    const wrongQuestions = session.questions.filter((q) => {
      const rec = savedAttempt.answers.find((a) => a.questionId === q.id);
      return rec && !rec.isCorrect;
    });

    const wrongUnits = Array.from(
      new Set(wrongQuestions.map((q) => q.unitId))
    )
      .map((id) => unitMap.get(id))
      .filter((u): u is StudyUnit => Boolean(u));

    // Per-unit breakdown
    const unitBreakdown = session.units.map((u) => {
      const ans = savedAttempt.answers.filter((a) => a.unitId === u.id);
      const ok = ans.filter((a) => a.isCorrect).length;
      return {
        unit: u,
        correct: ok,
        total: ans.length,
        pct: ans.length > 0 ? Math.round((ok / ans.length) * 100) : 0,
      };
    });

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Score Hero */}
        <div
          className={`rounded-3xl p-6 sm:p-8 text-white shadow-md ${
            passed
              ? 'bg-gradient-to-br from-emerald-600 via-teal-600 to-sky-600'
              : 'bg-gradient-to-br from-slate-800 via-indigo-900 to-slate-900'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                {passed ? <Trophy className="h-4 w-4 text-amber-300" /> : <AlertTriangle className="h-4 w-4 text-amber-300" />}
                {passed
                  ? `目標 ${session.targetScore}% 突破！国試9割合格圏の理解度です`
                  : `目標 ${session.targetScore}% まであと ${shortBy} 問！本質に立ち返ってリベンジしよう`}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold">{savedAttempt.title}</h1>
              <p className="text-xs sm:text-sm text-white/85">
                正答 {savedAttempt.correctCount} / {savedAttempt.totalCount} 問 ・ 所要時間 {formatClock(savedAttempt.durationSec)}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-white/15 px-7 py-4 backdrop-blur-xs shrink-0">
              <span className="text-xs font-semibold text-white/80">正答率</span>
              <span className="text-5xl font-black tracking-tight">{savedAttempt.score}%</span>
              <span className="text-[11px] font-bold text-amber-200 mt-0.5">
                目標ライン：{session.targetScore}%
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => onStartRevenge(wrongQuestions, wrongUnits)}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                間違えた {wrongQuestions.length} 問だけ本質確認からリベンジ
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-white/25 transition cursor-pointer"
            >
              テスト画面・ダッシュボードへ戻る
            </button>
          </div>
        </div>

        {/* Per-Unit Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-slate-900">単元別の達成度（9割ライン比較）</h2>
          <div className="space-y-3">
            {unitBreakdown.map(({ unit, correct, total, pct }) => (
              <div key={unit.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="flex items-center gap-2">
                    <SubjectBadge subject={unit.subject} size="xs" />
                    <span className="font-bold text-slate-800">{unit.title}</span>
                  </div>
                  <span
                    className={`font-extrabold ${
                      pct >= session.targetScore ? 'text-emerald-600' : 'text-amber-700'
                    }`}
                  >
                    {pct}%（{correct}/{total}問）
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct >= session.targetScore ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                  {/* 90% target marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-900/60"
                    style={{ left: `${session.targetScore}%` }}
                    title={`目標 ${session.targetScore}%`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Question Review */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-teal-600" />
            全問レビュー ＆ 本質への立ち返り
          </h2>
          <div className="space-y-3">
            {session.questions.map((q, idx) => {
              const rec = savedAttempt.answers.find((a) => a.questionId === q.id);
              const ok = rec?.isCorrect ?? false;
              const u = unitMap.get(q.unitId);

              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 space-y-2 ${
                    ok ? 'border-emerald-200 bg-emerald-50/30' : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {ok ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      <span className="text-xs font-extrabold text-slate-900">Q{idx + 1}</span>
                      {u && <SubjectBadge subject={u.subject} size="xs" short />}
                      <span className="text-xs text-slate-600">{u?.title}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-600">
                      あなたの解答：{(rec?.selectedIndices || []).map((i) => i + 1).join('・') || '未回答'} / 正解：
                      {q.correctIndices.map((i) => i + 1).join('・')}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{q.stem}</p>
                  <p className="text-xs text-slate-700 leading-relaxed">{q.explanation}</p>
                  <div className="rounded-lg bg-white/80 border border-teal-200/70 px-3 py-2 text-xs text-teal-900">
                    <strong>本質リンク（{u ? SUBJECT_MAP[u.subject].shortName : ''}）：</strong>
                    {q.essenceConnection}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
