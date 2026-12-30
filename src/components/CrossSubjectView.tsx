import { useMemo, useState } from 'react';
import {
  Network,
  Table2,
  BookText,
  ArrowRight,
  Plus,
  Play,
  Sparkles,
  X,
  Link2,
} from 'lucide-react';
import {
  RELATION_LABELS,
  SUBJECT_LIST,
  SUBJECT_MAP,
  formatExamBucketLabel,
  type CrossSubjectLink,
  type CrossSummaryStory,
  type RelationType,
  type StudyUnit,
  type SubjectId,
} from '../types/pharma';
import { SubjectBadge } from './SubjectBadge';

interface CrossSubjectViewProps {
  units: StudyUnit[];
  links: CrossSubjectLink[];
  stories: CrossSummaryStory[];
  onAddLink: (link: Omit<CrossSubjectLink, 'id'>) => Promise<void>;
  onStartExamForUnits: (title: string, unitIds: string[], mode: 'comprehensive' | 'unit_drill') => void;
}

type ViewTab = 'graph' | 'matrix' | 'stories';

// 薬学の階層（左: 基礎系 → 中央: 医療薬学系 → 右: 社会・実務系）に自動配置
function computeGraphPositions(units: StudyUnit[]) {
  const columns: Record<'基礎系' | '医療薬学系' | '社会・実務系', StudyUnit[]> = {
    基礎系: [],
    医療薬学系: [],
    '社会・実務系': [],
  };

  for (const u of units) {
    columns[SUBJECT_MAP[u.subject].category].push(u);
  }

  const colX: Record<'基礎系' | '医療薬学系' | '社会・実務系', number> = {
    基礎系: 150,
    医療薬学系: 460,
    '社会・実務系': 770,
  };

  const positions = new Map<string, { x: number; y: number }>();
  const maxRows = Math.max(
    columns['基礎系'].length,
    columns['医療薬学系'].length,
    columns['社会・実務系'].length,
    1
  );
  const svgHeight = Math.max(460, maxRows * 125 + 90);

  (['基礎系', '医療薬学系', '社会・実務系'] as const).forEach((cat) => {
    const list = columns[cat];
    const spacing = svgHeight / (list.length + 1);
    list.forEach((u, idx) => {
      // 中央列が多いときはわずかにジグザグにしてエッジが見やすいようにする
      const jitterX = list.length >= 3 ? (idx % 2 === 0 ? -24 : 24) : 0;
      positions.set(u.id, {
        x: colX[cat] + jitterX,
        y: Math.round(spacing * (idx + 1)),
      });
    });
  });

  return { positions, svgWidth: 920, svgHeight };
}

export function CrossSubjectView({
  units,
  links,
  stories,
  onAddLink,
  onStartExamForUnits,
}: CrossSubjectViewProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('graph');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(units[0]?.id ?? null);
  const [filterRelation, setFilterRelation] = useState<RelationType | 'all'>('all');

  // Add manual link modal
  const [showAddLink, setShowAddLink] = useState(false);
  const [newSourceId, setNewSourceId] = useState(units[0]?.id || '');
  const [newTargetId, setNewTargetId] = useState(units[1]?.id || '');
  const [newRelType, setNewRelType] = useState<RelationType>('mechanism');
  const [newLabel, setNewLabel] = useState('');
  const [newExplanation, setNewExplanation] = useState('');

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const visibleLinks = useMemo(
    () =>
      links.filter(
        (l) =>
          unitMap.has(l.sourceUnitId) &&
          unitMap.has(l.targetUnitId) &&
          (filterRelation === 'all' || l.relationType === filterRelation)
      ),
    [links, unitMap, filterRelation]
  );

  const { positions, svgWidth, svgHeight } = useMemo(() => computeGraphPositions(units), [units]);

  const selectedUnit = selectedUnitId ? unitMap.get(selectedUnitId) || null : null;
  const connectedLinks = useMemo(() => {
    if (!selectedUnitId) return [];
    return visibleLinks.filter(
      (l) => l.sourceUnitId === selectedUnitId || l.targetUnitId === selectedUnitId
    );
  }, [visibleLinks, selectedUnitId]);

  const connectedUnitIds = useMemo(() => {
    const set = new Set<string>();
    if (selectedUnitId) set.add(selectedUnitId);
    for (const l of connectedLinks) {
      set.add(l.sourceUnitId);
      set.add(l.targetUnitId);
    }
    return set;
  }, [connectedLinks, selectedUnitId]);

  // Matrix data: rows = crossThemeTags, cols = subjects present in units
  const matrixData = useMemo(() => {
    const presentSubjects = SUBJECT_LIST.filter((s) => units.some((u) => u.subject === s.id));
    const themeSet = new Set<string>();
    for (const u of units) {
      for (const t of u.crossThemeTags) themeSet.add(t);
    }
    const themes = Array.from(themeSet);

    const rows = themes.map((theme) => {
      const cells: Record<SubjectId, StudyUnit[]> = {} as Record<SubjectId, StudyUnit[]>;
      for (const s of presentSubjects) {
        cells[s.id] = units.filter((u) => u.subject === s.id && u.crossThemeTags.includes(theme));
      }
      const rowUnitIds = units.filter((u) => u.crossThemeTags.includes(theme)).map((u) => u.id);
      return { theme, cells, rowUnitIds };
    });

    return { presentSubjects, rows };
  }, [units]);

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceId || !newTargetId || newSourceId === newTargetId || !newLabel.trim()) return;
    await onAddLink({
      sourceUnitId: newSourceId,
      targetUnitId: newTargetId,
      relationType: newRelType,
      label: newLabel.trim(),
      explanation:
        newExplanation.trim() ||
        `${unitMap.get(newSourceId)?.title}と${unitMap.get(newTargetId)?.title}の教科横断的なつながり。`,
    });
    setNewLabel('');
    setNewExplanation('');
    setShowAddLink(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">教科横断マップ ＆ つながりまとめ</h1>
          <p className="text-sm text-slate-600 mt-1">
            物理・化学・生物から薬理・薬剤・病態・実務まで、読み込んだ単元がどう一本の線で繋がるかを「図・表・言葉」で整理します。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddLink(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50 transition cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          教科横断リンクを手動追加
        </button>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('graph')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'graph'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Network className="h-4 w-4" />
            教科横断マップ（図）
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Table2 className="h-4 w-4" />
            科目対応マトリクス（表）
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === 'stories'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <BookText className="h-4 w-4" />
            ひとこと横断まとめ（言葉）
          </button>
        </div>

        {activeTab === 'graph' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterRelation('all')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                filterRelation === 'all'
                  ? 'bg-slate-800 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              すべて ({links.length})
            </button>
            {(Object.keys(RELATION_LABELS) as RelationType[]).map((rel) => (
              <button
                key={rel}
                type="button"
                onClick={() => setFilterRelation(rel)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  filterRelation === rel
                    ? 'bg-slate-800 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: RELATION_LABELS[rel].color }}
                />
                {RELATION_LABELS[rel].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: Interactive Knowledge Graph */}
      {activeTab === 'graph' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Graph Canvas */}
          <div className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs overflow-x-auto">
            <div className="grid grid-cols-3 text-center text-xs font-bold text-slate-500 mb-2 min-w-[720px]">
              <div className="rounded-lg bg-sky-50/70 py-1.5 text-sky-800">基礎系（物理・化学・生物）</div>
              <div className="rounded-lg bg-amber-50/70 py-1.5 text-amber-800 mx-2">医療薬学系（衛生・薬理・薬剤・病態）</div>
              <div className="rounded-lg bg-teal-50/70 py-1.5 text-teal-800">社会・実務系（法規・実務）</div>
            </div>

            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full min-w-[720px] h-auto select-none"
            >
              <defs>
                {(Object.keys(RELATION_LABELS) as RelationType[]).map((rel) => (
                  <marker
                    key={rel}
                    id={`arrow-${rel}`}
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={RELATION_LABELS[rel].color} />
                  </marker>
                ))}
              </defs>

              {/* Edges */}
              {visibleLinks.map((link) => {
                const p1 = positions.get(link.sourceUnitId);
                const p2 = positions.get(link.targetUnitId);
                if (!p1 || !p2) return null;

                const isHighlighted =
                  !selectedUnitId ||
                  link.sourceUnitId === selectedUnitId ||
                  link.targetUnitId === selectedUnitId;

                const midX = (p1.x + p2.x) / 2;
                const midY = (p1.y + p2.y) / 2 - (p1.x === p2.x ? 0 : 22);
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy) || 1;
                // Offset end slightly so arrow doesn't bury inside node box
                const endX = p2.x - (dx / dist) * 86;
                const endY = p2.y - (dy / dist) * 32;
                const color = RELATION_LABELS[link.relationType].color;

                return (
                  <g key={link.id} opacity={isHighlighted ? 1 : 0.16} className="transition-opacity duration-200">
                    <path
                      d={`M ${p1.x} ${p1.y} Q ${midX} ${midY} ${endX} ${endY}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={isHighlighted && selectedUnitId ? 2.6 : 1.8}
                      strokeDasharray={link.relationType === 'calculation' ? '5 4' : undefined}
                      markerEnd={`url(#arrow-${link.relationType})`}
                    />
                    {isHighlighted && selectedUnitId && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x={-72}
                          y={-12}
                          width={144}
                          height={22}
                          rx={11}
                          fill="white"
                          stroke={color}
                          strokeWidth={1.2}
                        />
                        <text
                          textAnchor="middle"
                          y={3}
                          fontSize="10"
                          fontWeight="700"
                          fill="#1e293b"
                        >
                          {link.label.length > 13 ? `${link.label.slice(0, 12)}…` : link.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {units.map((u) => {
                const pos = positions.get(u.id);
                if (!pos) return null;
                const meta = SUBJECT_MAP[u.subject];
                const isSelected = selectedUnitId === u.id;
                const isRelated = !selectedUnitId || connectedUnitIds.has(u.id);

                return (
                  <g
                    key={u.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedUnitId(u.id)}
                    className="cursor-pointer transition-opacity duration-200"
                    opacity={isRelated ? 1 : 0.3}
                  >
                    <rect
                      x={-98}
                      y={-34}
                      width={196}
                      height={68}
                      rx={14}
                      fill={isSelected ? '#f0fdfa' : '#ffffff'}
                      stroke={isSelected ? '#0d9488' : meta.color}
                      strokeWidth={isSelected ? 3 : 1.6}
                    />
                    {/* Subject pill inside node */}
                    <rect x={-88} y={-25} width={54} height={18} rx={9} fill={meta.color} />
                    <text
                      x={-61}
                      y={-13}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      {meta.shortName}
                    </text>
                    <text x={-26} y={-13} fontSize="9.5" fontWeight="600" fill="#64748b">
                      {u.grade}年{u.semester === 'first' ? '前' : u.semester === 'second' ? '後' : '通'}・
                      {u.examTerm === 'midterm' ? '中間' : u.examTerm === 'final' ? '期末' : '他'}
                    </text>
                    <text x={-88} y={8} fontSize="11.5" fontWeight="700" fill="#0f172a">
                      {u.title.length > 14 ? `${u.title.slice(0, 14)}…` : u.title}
                    </text>
                    <text x={-88} y={24} fontSize="9.5" fill="#475569">
                      {u.keywords.slice(0, 2).join(' / ').slice(0, 20)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-[11px] text-slate-500 text-right mt-1">
              ※単元ノードをクリックすると、その単元の本質と他科目とのつながりが右パネルに表示されます。
            </p>
          </div>

          {/* Right Detail Panel */}
          <div className="xl:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            {selectedUnit ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <SubjectBadge subject={selectedUnit.subject} />
                    <span className="text-xs font-medium text-slate-500">
                      {formatExamBucketLabel(selectedUnit.grade, selectedUnit.semester, selectedUnit.examTerm)}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{selectedUnit.title}</h3>
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                    <div className="text-[11px] font-bold text-teal-800 mb-1">本質（何のために学ぶか）</div>
                    <p className="text-xs leading-relaxed text-slate-800">
                      {selectedUnit.essence.whyWeLearn}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-teal-600" />
                    教科を跨ぐつながり（{connectedLinks.length}件）
                  </h4>
                  {connectedLinks.length === 0 ? (
                    <p className="text-xs text-slate-500 rounded-xl bg-slate-50 p-3">
                      この単元に紐づくリンクがまだありません。右上の「教科横断リンクを手動追加」から追加できます。
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                      {connectedLinks.map((l) => {
                        const isOutgoing = l.sourceUnitId === selectedUnit.id;
                        const otherId = isOutgoing ? l.targetUnitId : l.sourceUnitId;
                        const other = unitMap.get(otherId);
                        if (!other) return null;
                        return (
                          <div
                            key={l.id}
                            onClick={() => setSelectedUnitId(other.id)}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 hover:border-teal-300 hover:bg-teal-50/30 transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <SubjectBadge subject={other.subject} size="xs" />
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: RELATION_LABELS[l.relationType].color }}
                              >
                                {RELATION_LABELS[l.relationType].label}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                              {isOutgoing ? '→ ' : '← '}
                              {other.title}
                            </div>
                            <div className="text-[11px] font-semibold text-teal-700 mt-1">{l.label}</div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{l.explanation}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onStartExamForUnits(
                        `${selectedUnit.title}＋関連単元 横断テスト`,
                        Array.from(connectedUnitIds),
                        'comprehensive'
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    この単元＋関連する他科目で横断テスト（{connectedUnitIds.size}単元）
                  </button>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500 py-8 text-center">
                左のマップから単元を選択してください。
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Cross-Subject Matrix Table */}
      {activeTab === 'matrix' && (
        <div className="space-y-6">
          {/* Theme x Subject Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                共通テーマ × 科目 横断マトリクス表
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                同じ医療テーマがどの科目でどのように扱われているかを一覧で俯瞰できます。行の右端から横断テストも開始できます。
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="p-3.5 w-48">横断テーマ</th>
                    {matrixData.presentSubjects.map((s) => (
                      <th key={s.id} className="p-3 text-center">
                        <SubjectBadge subject={s.id} size="xs" />
                      </th>
                    ))}
                    <th className="p-3 text-center w-28">横断演習</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {matrixData.rows.map((row) => (
                    <tr key={row.theme} className="hover:bg-slate-50/60">
                      <td className="p-3.5 font-bold text-slate-900 align-top">
                        {row.theme}
                        <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                          {row.rowUnitIds.length}単元が連携
                        </div>
                      </td>
                      {matrixData.presentSubjects.map((s) => {
                        const cellUnits = row.cells[s.id] || [];
                        return (
                          <td key={s.id} className="p-2.5 align-top">
                            {cellUnits.length === 0 ? (
                              <div className="text-center text-slate-300 py-2">—</div>
                            ) : (
                              <div className="space-y-1.5">
                                {cellUnits.map((u) => (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedUnitId(u.id);
                                      setActiveTab('graph');
                                    }}
                                    className="w-full text-left rounded-lg border border-slate-200 bg-white p-2 hover:border-teal-400 hover:bg-teal-50/40 transition cursor-pointer"
                                  >
                                    <div className="font-bold text-slate-800 leading-snug">{u.title}</div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      {formatExamBucketLabel(u.grade, u.semester, u.examTerm)}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-3 text-center align-middle">
                        <button
                          type="button"
                          onClick={() =>
                            onStartExamForUnits(`テーマ横断「${row.theme}」`, row.rowUnitIds, 'comprehensive')
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          テスト
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Link Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                教科横断リレーション対応表（全 {visibleLinks.length} 件）
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px] text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="p-3.5">起点となる単元</th>
                    <th className="p-3.5 text-center">関係性</th>
                    <th className="p-3.5">繋がる他科目の単元</th>
                    <th className="p-3.5">どう関連しているか（要点）</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleLinks.map((l) => {
                    const src = unitMap.get(l.sourceUnitId);
                    const tgt = unitMap.get(l.targetUnitId);
                    if (!src || !tgt) return null;
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/60">
                        <td className="p-3.5 align-top">
                          <SubjectBadge subject={src.subject} size="xs" />
                          <div className="font-bold text-slate-900 mt-1">{src.title}</div>
                        </td>
                        <td className="p-3.5 align-top text-center">
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white whitespace-nowrap"
                            style={{ backgroundColor: RELATION_LABELS[l.relationType].color }}
                          >
                            {RELATION_LABELS[l.relationType].label}
                            <ArrowRight className="h-3 w-3" />
                          </span>
                        </td>
                        <td className="p-3.5 align-top">
                          <SubjectBadge subject={tgt.subject} size="xs" />
                          <div className="font-bold text-slate-900 mt-1">{tgt.title}</div>
                        </td>
                        <td className="p-3.5 align-top">
                          <div className="font-bold text-teal-800 text-xs">{l.label}</div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{l.explanation}</p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Narrative Light Summaries */}
      {activeTab === 'stories' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {stories.map((story) => {
            const storyUnits = story.unitIds
              .map((id) => unitMap.get(id))
              .filter((u): u is StudyUnit => Boolean(u));

            return (
              <article
                key={story.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                      横断テーマ：{story.theme}
                    </span>
                    <span className="text-xs text-slate-500">{storyUnits.length}単元を統合</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">{story.title}</h3>

                  {/* Connected unit flow pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {storyUnits.map((u, idx) => (
                      <div key={u.id} className="inline-flex items-center gap-1">
                        <SubjectBadge subject={u.subject} size="xs" short />
                        <span className="text-xs font-medium text-slate-700">
                          {u.title.length > 14 ? `${u.title.slice(0, 13)}…` : u.title}
                        </span>
                        {idx < storyUnits.length - 1 && (
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400 mx-0.5" />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 border border-slate-100">
                    {story.narrative}
                  </div>

                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5">
                    <div className="text-xs font-bold text-amber-900 mb-1">
                      国試9割突破の視点（Exam Tip）
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-amber-950/90">
                      {story.examTip}
                    </p>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={storyUnits.length === 0}
                    onClick={() =>
                      onStartExamForUnits(
                        `横断まとめ演習：${story.theme}`,
                        storyUnits.map((u) => u.id),
                        'comprehensive'
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    この横断ストーリーの単元でテストする（本質確認つき）
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Manual Link Modal */}
      {showAddLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">教科横断リンクを手動追加</h3>
              <button
                type="button"
                onClick={() => setShowAddLink(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateLink} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">起点となる単元</label>
                <select
                  value={newSourceId}
                  onChange={(e) => setNewSourceId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      [{SUBJECT_MAP[u.subject].shortName}] {u.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">繋がる先の単元</label>
                <select
                  value={newTargetId}
                  onChange={(e) => setNewTargetId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      [{SUBJECT_MAP[u.subject].shortName}] {u.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">関係タイプ</label>
                <select
                  value={newRelType}
                  onChange={(e) => setNewRelType(e.target.value as RelationType)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {(Object.keys(RELATION_LABELS) as RelationType[]).map((rel) => (
                    <option key={rel} value={rel}>
                      {RELATION_LABELS[rel].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  短いラベル（例：pKaと尿pHが再吸収を支配）
                </label>
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ひとこと横断解説</label>
                <textarea
                  rows={3}
                  value={newExplanation}
                  onChange={(e) => setNewExplanation(e.target.value)}
                  placeholder="例：基礎で学んだ〇〇の法則が、臨床では△△の副作用予測として活きてくる。"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddLink(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
                >
                  リンクを追加
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
