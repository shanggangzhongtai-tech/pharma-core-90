import { useState } from 'react';
import { Compass, Lightbulb, Stethoscope, CheckCircle2, Edit3, Save, X } from 'lucide-react';
import type { EssenceBrief, StudyUnit } from '../types/pharma';
import { formatExamBucketLabel } from '../types/pharma';
import { SubjectBadge } from './SubjectBadge';

interface EssenceCardProps {
  unit: StudyUnit;
  compact?: boolean;
  editable?: boolean;
  onSaveEssence?: (unitId: string, updated: EssenceBrief) => Promise<void>;
}

export function EssenceCard({ unit, compact = false, editable = false, onSaveEssence }: EssenceCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<EssenceBrief>(unit.essence);
  const [saving, setSaving] = useState(false);

  const handleStartEdit = () => {
    setDraft({
      ...unit.essence,
      keyTakeaways: [...unit.essence.keyTakeaways],
    });
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!onSaveEssence) return;
    setSaving(true);
    try {
      await onSaveEssence(unit.id, {
        ...draft,
        keyTakeaways: draft.keyTakeaways.map((t) => t.trim()).filter(Boolean),
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white via-teal-50/30 to-sky-50/40 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100 bg-white/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
            <Compass className="h-3.5 w-3.5" />
            本質ブリーフィング
          </span>
          <SubjectBadge subject={unit.subject} size="xs" />
          <span className="text-xs font-medium text-slate-500">
            {formatExamBucketLabel(unit.grade, unit.semester, unit.examTerm)}
          </span>
        </div>
        {editable && onSaveEssence && !isEditing && (
          <button
            type="button"
            onClick={handleStartEdit}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition"
          >
            <Edit3 className="h-3.5 w-3.5" />
            本質を編集
          </button>
        )}
      </div>

      <div className={compact ? 'p-4 space-y-3' : 'p-5 space-y-4'}>
        <h3 className="text-base sm:text-lg font-bold text-slate-900">{unit.title}</h3>

        {isEditing ? (
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-teal-800 mb-1">
                1. 本質：何のために・なぜこの単元を学ぶのか
              </label>
              <textarea
                rows={3}
                value={draft.whyWeLearn}
                onChange={(e) => setDraft({ ...draft, whyWeLearn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-sky-800 mb-1">
                2. 原理の核心：なぜその仕組み・現象になるのか
              </label>
              <textarea
                rows={3}
                value={draft.coreMechanism}
                onChange={(e) => setDraft({ ...draft, coreMechanism: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-indigo-800 mb-1">
                3. 臨床・国試での出口（どう使われるか）
              </label>
              <textarea
                rows={3}
                value={draft.clinicalAndExamExit}
                onChange={(e) => setDraft({ ...draft, clinicalAndExamExit: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                暗記を防ぐ重要ポイント（改行区切り）
              </label>
              <textarea
                rows={3}
                value={draft.keyTakeaways.join('\n')}
                onChange={(e) => setDraft({ ...draft, keyTakeaways: e.target.value.split('\n') })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                キャンセル
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? '保存中...' : '本質を保存'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Why we learn - Hero callout */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 mb-1">
                <Compass className="h-4 w-4 text-teal-600 shrink-0" />
                何のために・なぜ学ぶのか（この単元の本質）
              </div>
              <p className="text-sm font-medium leading-relaxed text-slate-800">
                {unit.essence.whyWeLearn}
              </p>
            </div>

            <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              <div className="rounded-xl border border-sky-100 bg-white/90 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800 mb-1">
                  <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                  なぜそうなるのか（原理・因果の核心）
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                  {unit.essence.coreMechanism}
                </p>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-white/90 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-800 mb-1">
                  <Stethoscope className="h-4 w-4 text-indigo-600 shrink-0" />
                  国試9割・臨床現場での出口
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                  {unit.essence.clinicalAndExamExit}
                </p>
              </div>
            </div>

            {unit.essence.keyTakeaways.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                <div className="text-xs font-bold text-slate-700 mb-2">
                  暗記に頼らず解くための3つの軸
                </div>
                <ul className="space-y-1.5">
                  {unit.essence.keyTakeaways.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
