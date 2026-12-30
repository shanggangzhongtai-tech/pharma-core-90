import {
  SUBJECT_MAP,
  type AppSettings,
  type CrossSubjectLink,
  type CrossSummaryStory,
  type EssenceBrief,
  type ExamTerm,
  type Grade,
  type Question,
  type QuestionDifficulty,
  type QuestionFormat,
  type RelationType,
  type Semester,
  type StudyUnit,
  type SubjectId,
  formatExamBucketLabel,
} from '../types/pharma';

import type { PdfPageImage } from './pdfService';

export interface AnalyzedUnitPayload {
  unit: StudyUnit;
  links: CrossSubjectLink[];
  story?: CrossSummaryStory;
  questions: Question[];
  usedAi: boolean;
  notice?: string;
}

interface AnalyzeInput {
  fileName: string;
  pageCount: number;
  extractedText: string;
  pdfDataUrl?: string;
  pageImages?: PdfPageImage[];
  isLikelyScanned?: boolean;
  subject: SubjectId;
  grade: Grade;
  semester: Semester;
  examTerm: ExamTerm;
  customTitle?: string;
  existingUnits: StudyUnit[];
  settings: AppSettings;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

async function callGeminiJson<T>(
  prompt: string,
  settings: AppSettings,
  pageImages: PdfPageImage[] = []
): Promise<T> {
  const model = settings.geminiModel || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(settings.geminiApiKey.trim())}`;

  const parts: Array<
    | { text: string }
    | { inline_data: { mime_type: string; data: string } }
  > = [{ text: prompt }];

  for (const img of pageImages.slice(0, 10)) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.base64Data,
      },
    });
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini APIエラー (${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini APIから有効なJSON応答が得られませんでした。');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  return JSON.parse(cleaned) as T;
}

interface GeminiUnitResponse {
  title: string;
  summary: string;
  keywords: string[];
  crossThemeTags: string[];
  essence: EssenceBrief;
  links: Array<{
    targetUnitId: string;
    relationType: RelationType;
    label: string;
    explanation: string;
  }>;
  story?: {
    title: string;
    theme: string;
    relatedUnitIds: string[];
    narrative: string;
    examTip: string;
  };
  questions: Array<{
    format: QuestionFormat;
    difficulty: QuestionDifficulty;
    stem: string;
    choices: string[];
    correctIndices: number[];
    explanation: string;
    essenceConnection: string;
  }>;
}

export async function analyzePdfToStudyUnit(input: AnalyzeInput): Promise<AnalyzedUnitPayload> {
  const unitId = uid('unit');
  const now = Date.now();
  const subjectName = SUBJECT_MAP[input.subject].name;
  const examLabel = formatExamBucketLabel(input.grade, input.semester, input.examTerm);

  if (input.settings.geminiApiKey.trim()) {
    try {
      const existingSummary = input.existingUnits.map((u) => ({
        id: u.id,
        title: u.title,
        subject: SUBJECT_MAP[u.subject].name,
        keywords: u.keywords.slice(0, 5),
        crossThemeTags: u.crossThemeTags,
      }));

      const clippedText = input.extractedText.slice(0, 22000);
      const imageNote =
        input.pageImages && input.pageImages.length > 0
          ? `\n【添付画像について】GoodNotesの書き出しスライド・教科書ページ（計${input.pageImages.length}ページ）を画像としても添付しています。テキストだけでなく画像内の手書きメモ・赤線・図表・化学構造式もすべて読み取って反映してください。`
          : '';
      const prompt = `あなたは薬剤師国家試験で9割以上（90%+）の得点を取るための超一流の薬学教育エキスパートです。
以下の授業・教科書PDF（GoodNotesからの書き出しスライド等を含む）の内容を分析し、学習単元データとテスト問題をJSON形式で生成してください。${imageNote}

【最重要要件】
学生は「暗記の前に、その単元が本質的に何のために・なぜ行っているのか」を明確に理解することを最も重視しています。
essence.whyWeLearn / coreMechanism / clinicalAndExamExit は、抽象論ではなく薬学・医療の具体像が頭に浮かぶ圧倒的に分かりやすい日本語で書いてください。

【教材メタデータ】
- ファイル名: ${input.fileName}
- 科目: ${subjectName}
- 試験区分: ${examLabel}
- ユーザー希望タイトル: ${input.customTitle || '（自動推定してください）'}

【すでにアプリに登録されている他単元一覧（教科横断リンクの候補）】
${JSON.stringify(existingSummary, null, 2)}

【抽出テキスト】
${clippedText}

【出力JSONスキーマ（厳守）】
{
  "title": "単元名（簡潔で明確に）",
  "summary": "単元の要点まとめ（100〜160文字）",
  "keywords": ["重要語句1", "重要語句2", "重要語句3", "重要語句4", "重要語句5"],
  "crossThemeTags": ["教科横断テーマタグ1（既存タグに合うものがあれば優先）", "テーマタグ2"],
  "essence": {
    "whyWeLearn": "この単元は本質的に何のために・なぜ学ぶのか（薬学・患者の利益・臨床での意味を明確に）",
    "coreMechanism": "なぜその現象・仕組みになるのか（丸暗記を防ぐ原理・因果関係の核心）",
    "clinicalAndExamExit": "国試9割突破や臨床現場（処方監査・服薬指導・複合問題）でどう活きるか",
    "keyTakeaways": ["本質ポイント1", "本質ポイント2", "本質ポイント3"]
  },
  "links": [
    {
      "targetUnitId": "既存単元のid（関連があるものだけ1〜3件）",
      "relationType": "foundation | mechanism | clinical | calculation",
      "label": "つながりを表す短いラベル（20文字以内）",
      "explanation": "教科を跨いでどう繋がるかの軽い言葉での解説（100文字程度）"
    }
  ],
  "story": {
    "title": "新単元と既存単元を繋ぐ横断まとめタイトル",
    "theme": "共通テーマ名",
    "relatedUnitIds": ["関連する既存単元id"],
    "narrative": "今回読み込んだ単元が他科目と1本の線でどう繋がるか、スッと頭に入る軽い言葉でのまとめ（180〜260文字）",
    "examTip": "国試で9割を狙うための横断的な解き方のコツ"
  },
  "questions": [
    {
      "format": "single_choice | multi_choice | essence_check",
      "difficulty": "essential | theory | practice",
      "stem": "薬剤師国家試験レベルの問題文（定期試験・国試対策として良質なもの）",
      "choices": ["選択肢1", "選択肢2", "選択肢3", "選択肢4", "選択肢5"],
      "correctIndices": [0],
      "explanation": "なぜ正解か・なぜ他が誤りかの丁寧な解説",
      "essenceConnection": "この問題が単元の『本質』とどう結びついているかの一言解説"
    }
  ]
}

注意:
- questions は必ず5問生成してください（single_choice 3問、multi_choice 1問（correctIndicesに2つ）、essence_check 1問（4選択肢でも可））。
- correctIndices は 0始まりの配列インデックスで、choicesの範囲内に収めてください。
- links の targetUnitId は必ず「すでにアプリに登録されている他単元一覧」に存在する id のみを使用してください。関連が薄い場合は空配列で構いません。`;

      const ai = await callGeminiJson<GeminiUnitResponse>(prompt, input.settings, input.pageImages || []);

      const validExistingIds = new Set(input.existingUnits.map((u) => u.id));
      const unit: StudyUnit = {
        id: unitId,
        title: input.customTitle?.trim() || ai.title || input.fileName.replace(/\.pdf$/i, ''),
        subject: input.subject,
        grade: input.grade,
        semester: input.semester,
        examTerm: input.examTerm,
        sourceFileName: input.fileName,
        pageCount: input.pageCount,
        extractedText: input.extractedText,
        pdfDataUrl: input.pdfDataUrl,
        summary: ai.summary || 'PDFから取り込まれた学習単元です。',
        keywords: Array.isArray(ai.keywords) && ai.keywords.length > 0 ? ai.keywords.slice(0, 8) : [subjectName],
        essence: {
          whyWeLearn: ai.essence?.whyWeLearn || 'この単元の本質的な目的を確認しましょう。',
          coreMechanism: ai.essence?.coreMechanism || '原理・因果関係を整理して理解します。',
          clinicalAndExamExit: ai.essence?.clinicalAndExamExit || '国家試験の複合問題および臨床実務での応用力を高めます。',
          keyTakeaways:
            Array.isArray(ai.essence?.keyTakeaways) && ai.essence.keyTakeaways.length > 0
              ? ai.essence.keyTakeaways.slice(0, 4)
              : ['原理から因果関係を導く', '他科目とのつながりを意識する'],
        },
        crossThemeTags:
          Array.isArray(ai.crossThemeTags) && ai.crossThemeTags.length > 0
            ? ai.crossThemeTags.slice(0, 4)
            : [`${subjectName}コアテーマ`],
        createdAt: now,
        updatedAt: now,
      };

      const links: CrossSubjectLink[] = (ai.links || [])
        .filter((l) => validExistingIds.has(l.targetUnitId))
        .map((l) => ({
          id: uid('link'),
          sourceUnitId: unitId,
          targetUnitId: l.targetUnitId,
          relationType: ['foundation', 'mechanism', 'clinical', 'calculation'].includes(l.relationType)
            ? l.relationType
            : 'mechanism',
          label: l.label || '科目横断の関連',
          explanation: l.explanation || '',
        }));

      const story: CrossSummaryStory | undefined =
        ai.story && ai.story.narrative
          ? {
              id: uid('story'),
              title: ai.story.title || `${unit.title}と他科目のつながり`,
              theme: ai.story.theme || unit.crossThemeTags[0] || subjectName,
              unitIds: [
                unitId,
                ...(ai.story.relatedUnitIds || []).filter((id) => validExistingIds.has(id)),
              ],
              narrative: ai.story.narrative,
              examTip: ai.story.examTip || '原理原則を他科目の問題にも横展開して解くことが9割突破の鍵です。',
            }
          : undefined;

      const questions: Question[] = (ai.questions || [])
        .filter((q) => q.stem && Array.isArray(q.choices) && q.choices.length >= 2)
        .map((q) => {
          const validCorrect = (q.correctIndices || [0]).filter(
            (idx) => typeof idx === 'number' && idx >= 0 && idx < q.choices.length
          );
          return {
            id: uid('q'),
            unitId,
            relatedUnitIds: links.map((l) => l.targetUnitId).slice(0, 2),
            format: ['single_choice', 'multi_choice', 'essence_check'].includes(q.format)
              ? q.format
              : validCorrect.length > 1
              ? 'multi_choice'
              : 'single_choice',
            difficulty: ['essential', 'theory', 'practice'].includes(q.difficulty)
              ? q.difficulty
              : 'theory',
            stem: q.stem,
            choices: q.choices,
            correctIndices: validCorrect.length > 0 ? validCorrect : [0],
            explanation: q.explanation || '単元の本質とテキストの記述を確認しましょう。',
            essenceConnection:
              q.essenceConnection || `「${unit.essence.whyWeLearn.slice(0, 50)}…」という本質に直結する問題です。`,
            createdAt: now,
          };
        });

      return { unit, links, story, questions, usedAi: true };
    } catch (err) {
      const fallback = buildLocalAnalyzedUnit(input, unitId, now);
      return {
        ...fallback,
        notice: `Gemini API呼び出しに失敗したため、ローカル解析モードで単元と問題を作成しました（${
          err instanceof Error ? err.message : '通信エラー'
        }）。後から編集も可能です。`,
      };
    }
  }

  return {
    ...buildLocalAnalyzedUnit(input, unitId, now),
    notice:
      'Gemini APIキーが未設定のため、ローカル自動解析モードで本質カード・教科横断リンク・確認問題を作成しました。設定画面でGemini APIキーを登録すると、PDF全文から高精度な国試レベル問題と本質解説を自動生成できます。',
  };
}

// 薬学分野の代表的なキーワード辞書（ローカル解析＆教科横断リンク推定用）
const PHARMA_CONCEPT_RULES: Array<{
  pattern: RegExp;
  keyword: string;
  theme: string;
  essenceHint: string;
}> = [
  {
    pattern: /pKa|酸塩基|解離|pH|緩衝|ヘンダーソン/i,
    keyword: '酸塩基平衡・pH',
    theme: 'pHと解離コントロール',
    essenceHint: '体液pHに応じた薬物のイオン化状態を見抜き、溶解・吸収・排泄を定量予測するため',
  },
  {
    pattern: /生体膜|単純拡散|トランスポーター|P-?糖|P-gp|受動輸送|能動輸送|BBB/i,
    keyword: '膜透過・トランスポーター',
    theme: '薬物の体内動態と膜透過',
    essenceHint: '薬物が細胞膜のバリアを越えて作用部位へ到達する仕組みと薬物間相互作用を理解するため',
  },
  {
    pattern: /CYP|代謝|抱合|グルクロン酸|プロドラッグ|初回通過|バイオアベイラビリティ/i,
    keyword: '薬物代謝・ADME',
    theme: '薬物の体内動態と膜透過',
    essenceHint: '体内に入った薬物がどのように変化・解毒され、有効血中濃度を維持するかを把握するため',
  },
  {
    pattern: /受容体|交感|副交感|アドレナリン|コリン|β遮断|α遮断|シグナル|Gタンパク/i,
    keyword: '受容体・シグナル伝達',
    theme: '受容体・輸送体と相互作用',
    essenceHint: '薬が分子標的（受容体）へ結合した結果生じる薬効と副作用を論理的に予測するため',
  },
  {
    pattern: /高血圧|心不全|不整脈|ARB|ACE|Ca拮抗|利尿|循環/i,
    keyword: '循環器・血圧制御',
    theme: '循環器・血圧コントロール',
    essenceHint: '心血管イベントや臓器障害を防ぎ、患者の合併症に応じた最適薬を選択するため',
  },
  {
    pattern: /腎|糸球体|eGFR|クレアチニン|尿細管|クリアランス|再吸収/i,
    keyword: '腎機能・腎排泄',
    theme: '腎機能と安全投与',
    essenceHint: '腎機能低下による薬物蓄積・中毒を防ぎ、安全な投与設計を行うため',
  },
  {
    pattern: /処方|疑義照会|監査|薬剤師法|禁忌|副作用|添付文書|服薬指導/i,
    keyword: '処方監査・適正使用',
    theme: '腎機能と安全投与',
    essenceHint: '基礎・医療薬学の根拠をもとに、患者の安全を守る最後の砦として判断・介入するため',
  },
  {
    pattern: /抗菌|耐性|β-?ラクタム|感染|ウイルス|免疫|ワクチン/i,
    keyword: '感染症・抗菌薬治療',
    theme: '感染症と生体防御',
    essenceHint: '原因微生物の特性と選択毒性に基づき、耐性菌を抑えながら確実に感染を制圧するため',
  },
];

function extractSentences(text: string): string[] {
  return text
    .replace(/【p\.\d+】/g, '')
    .split(/[。．\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && s.length <= 220);
}

function buildLocalAnalyzedUnit(
  input: AnalyzeInput,
  unitId: string,
  now: number
): AnalyzedUnitPayload {
  const subjectName = SUBJECT_MAP[input.subject].name;
  const cleanFileName = input.fileName.replace(/\.(pdf|txt|md)$/i, '');
  const title = input.customTitle?.trim() || cleanFileName;
  const sentences = extractSentences(input.extractedText);

  const matchedRules = PHARMA_CONCEPT_RULES.filter((r) => r.pattern.test(input.extractedText + ' ' + title));
  const keywords = Array.from(
    new Set([
      ...matchedRules.map((r) => r.keyword),
      subjectName,
      formatExamBucketLabel(input.grade, input.semester, input.examTerm),
    ])
  ).slice(0, 6);

  const crossThemeTags = Array.from(
    new Set(
      matchedRules.length > 0
        ? matchedRules.map((r) => r.theme)
        : [`${subjectName}コア概念`, '薬物の体内動態と膜透過']
    )
  ).slice(0, 3);

  const firstSentence = sentences[0] || `${title}に関する基礎原理と臨床応用を体系的に扱う単元です。`;
  const secondSentence =
    sentences[1] || `${subjectName}の観点だけでなく、他科目のメカニズムや国試の実践問題と結びつけて理解することが重要です。`;

  const essence: EssenceBrief = {
    whyWeLearn:
      matchedRules[0]?.essenceHint
        ? `【${subjectName}の本質】${matchedRules[0].essenceHint}。単なる暗記ではなく「なぜこの知識が患者の薬物治療に必要なのか」を軸に整理します。`
        : `【${subjectName}の本質】「${title}」は、薬が体内で安全かつ確実に効果を発揮するための根拠を与え、国家試験の理論・実践問題を論理的に解く土台を作るために学びます。`,
    coreMechanism: `資料の核心：${firstSentence}。さらに、${secondSentence}`,
    clinicalAndExamExit: `国試9割突破のためには、${subjectName}単独の用語暗記に留めず、「基礎原理（物理・化学・生物）→ 薬理・動態 → 病態・処方監査」という縦と横のつながりで出題意図を見抜く力が求められます。`,
    keyTakeaways: [
      sentences[0] ? `要点①：${sentences[0].slice(0, 75)}` : `${title}の定義と成立条件を原理から説明する`,
      sentences[1] ? `要点②：${sentences[1].slice(0, 75)}` : `例外や禁忌が生じる「理由」をセットで押さえる`,
      `要点③：${crossThemeTags[0]}の視点で他科目と結びつけて復習する`,
    ],
  };

  const unit: StudyUnit = {
    id: unitId,
    title,
    subject: input.subject,
    grade: input.grade,
    semester: input.semester,
    examTerm: input.examTerm,
    sourceFileName: input.fileName,
    pageCount: input.pageCount,
    extractedText: input.extractedText,
    pdfDataUrl: input.pdfDataUrl,
    summary: sentences.slice(0, 2).join('。').slice(0, 180) || `${title}（${subjectName}）の取り込み単元です。`,
    keywords,
    essence,
    crossThemeTags,
    createdAt: now,
    updatedAt: now,
  };

  // 既存単元とのキーワード・テーマ一致で自動的に教科横断リンクを生成
  const links: CrossSubjectLink[] = [];
  for (const existing of input.existingUnits) {
    if (existing.subject === input.subject) continue;
    const sharedTheme = existing.crossThemeTags.find((t) => crossThemeTags.includes(t));
    const keywordOverlap = existing.keywords.find(
      (kw) =>
        input.extractedText.includes(kw) ||
        title.includes(kw) ||
        keywords.some((k) => k.includes(kw) || kw.includes(k))
    );
    if (sharedTheme || keywordOverlap) {
      links.push({
        id: uid('link'),
        sourceUnitId: unitId,
        targetUnitId: existing.id,
        relationType:
          input.subject === 'physics' || input.subject === 'chemistry' || input.subject === 'biology'
            ? 'foundation'
            : input.subject === 'practice' || input.subject === 'pathology'
            ? 'clinical'
            : 'mechanism',
        label: sharedTheme ? `${sharedTheme}で連携` : `${keywordOverlap}が共通`,
        explanation: `「${title}（${subjectName}）」と「${existing.title}（${
          SUBJECT_MAP[existing.subject].name
        }）」は、${sharedTheme || keywordOverlap}を軸に教科を跨いで深く結びついています。`,
      });
    }
    if (links.length >= 3) break;
  }

  const story: CrossSummaryStory | undefined =
    links.length > 0
      ? {
          id: uid('story'),
          title: `「${title}」が他科目と繋がるポイント`,
          theme: crossThemeTags[0],
          unitIds: [unitId, ...links.map((l) => l.targetUnitId)],
          narrative: `新しく読み込んだ「${title}（${subjectName}）」は、${links
            .map((l) => {
              const target = input.existingUnits.find((u) => u.id === l.targetUnitId);
              return target ? `${SUBJECT_MAP[target.subject].name}の「${target.title}」` : '';
            })
            .filter(Boolean)
            .join('や')}と同じ「${crossThemeTags[0]}」の物語の一部です。それぞれの科目で別の名前で登場する現象も、根本の仕組みは1つに繋がっています。`,
          examTip: `定期試験の勉強の段階から「この知識は${SUBJECT_MAP[
            input.existingUnits.find((u) => u.id === links[0].targetUnitId)?.subject || 'practice'
          ].name}ではどう問われるか？」を10秒想像するだけで、国試実践問題の得点力が跳ね上がります。`,
        }
      : undefined;

  // ローカル問題生成（本質理解チェック + 資料内容確認問題）
  const questions: Question[] = [
    {
      id: uid('q'),
      unitId,
      relatedUnitIds: links.map((l) => l.targetUnitId),
      format: 'essence_check',
      difficulty: 'essential',
      stem: `【本質チェック】「${title}（${subjectName}）」を学ぶ最も本質的な目的・位置づけとして適切なのはどれか。`,
      choices: [
        essence.whyWeLearn.replace(/^【.*?】/, ''),
        '用語や数値を臨床的意義と切り離して丸暗記することのみを目的とする',
        '他の薬学科目とは完全に独立しており、国家試験の複合問題には一切関連しない',
        '患者の病態や体内動態を考慮せず、一律の処方を適用するための形式的手続きである',
      ],
      correctIndices: [0],
      explanation: `${essence.whyWeLearn} ${essence.clinicalAndExamExit}`,
      essenceConnection: 'まず「なぜ・何のために学ぶのか」を言語化できることが、9割突破の第一歩です。',
      createdAt: now,
    },
    {
      id: uid('q'),
      unitId,
      format: 'single_choice',
      difficulty: 'theory',
      stem: `「${title}」の資料内容および原理に関する記述として、最も適切なのはどれか。`,
      choices: [
        firstSentence,
        `「${title}」では生理的条件やpH・濃度などの環境因子による影響は一切無視できる`,
        '薬物の作用や動態はすべて偶然に決まるため、基礎原理からの予測は不可能である',
        '臨床現場での安全性確認や禁忌判断には本単元の知識は不要である',
        '国試の必須問題でのみ問われ、理論・実践問題では出題されない',
      ],
      correctIndices: [0],
      explanation: `資料の重要ポイント：「${firstSentence}」\n※設定画面でGemini APIキーを登録すると、PDF全文から本番さながらの5肢択一・5肢択二問題を自動生成できます。`,
      essenceConnection: essence.coreMechanism.slice(0, 120),
      createdAt: now,
    },
    {
      id: uid('q'),
      unitId,
      relatedUnitIds: links.map((l) => l.targetUnitId),
      format: 'single_choice',
      difficulty: 'practice',
      stem: `「${title}（${subjectName}）」の知識を国家試験の9割突破および臨床現場で活かす考え方として最も適切なのはどれか。`,
      choices: [
        '単元の原理を押さえた上で、関連する他科目（基礎・薬理・動態・病態・実務）と結びつけて因果関係で判断する',
        '過去問の選択肢番号の配置パターンだけを記憶して本番に臨む',
        '計算式やメカニズムの背景は省略し、結果の単語のみを抜き出して覚える',
        '定期試験が終わった範囲は国家試験直前まで復習しない',
        '副作用や禁忌は実務の直前にだけ確認すれば十分である',
      ],
      correctIndices: [0],
      explanation: essence.clinicalAndExamExit,
      essenceConnection: `関連テーマ「${crossThemeTags[0]}」を通じて他科目と横断的に理解することが9割達成の王道です。`,
      createdAt: now,
    },
  ];

  return { unit, links, story, questions, usedAi: false };
}

/**
 * 選択された複数単元（総まとめ範囲や定期試験範囲）に対して、AIで横断複合問題を追加生成する
 */
export async function generateCrossExamQuestions(
  units: StudyUnit[],
  count: number,
  settings: AppSettings
): Promise<{ questions: Question[]; usedAi: boolean; message?: string }> {
  const now = Date.now();
  if (!settings.geminiApiKey.trim()) {
    return {
      questions: [],
      usedAi: false,
      message:
        'AIによる新規複合問題の自動生成には、設定画面でのGemini APIキー登録が必要です。登録済みの問題バンクから総まとめテストを作成できます。',
    };
  }

  const unitSummaries = units.map((u) => ({
    id: u.id,
    title: u.title,
    subject: SUBJECT_MAP[u.subject].name,
    exam: formatExamBucketLabel(u.grade, u.semester, u.examTerm),
    essenceWhy: u.essence.whyWeLearn,
    essenceMech: u.essence.coreMechanism,
    keywords: u.keywords,
    excerpt: u.extractedText.slice(0, 1200),
  }));

  const prompt = `あなたは薬剤師国家試験（9割合格目標）の作問委員です。
以下の複数単元を横断する、質の高い薬剤師国家試験レベルの総まとめ問題（複合・実践問題を含む）を ${count} 問作成し、JSON配列で返してください。

【対象単元リスト】
${JSON.stringify(unitSummaries, null, 2)}

【出力JSONスキーマ】
{
  "questions": [
    {
      "unitId": "主となる単元のid（必ず上記リストのidを使用）",
      "relatedUnitIds": ["横断する他単元のid"],
      "format": "single_choice | multi_choice | essence_check",
      "difficulty": "essential | theory | practice",
      "stem": "問題文（複数科目の知識を繋げて考える良問。症例・処方・数値を適宜活用）",
      "choices": ["選択肢1", "選択肢2", "選択肢3", "選択肢4", "選択肢5"],
      "correctIndices": [0],
      "explanation": "丁寧で論理的な解説",
      "essenceConnection": "この問題が各単元の『本質（なぜ学ぶか）』とどう繋がっているかの明快な解説"
    }
  ]
}`;

  const result = await callGeminiJson<{
    questions: Array<
      GeminiUnitResponse['questions'][number] & { unitId: string; relatedUnitIds?: string[] }
    >;
  }>(prompt, settings);

  const validUnitIds = new Set(units.map((u) => u.id));
  const fallbackUnitId = units[0]?.id || '';

  const generated: Question[] = (result.questions || [])
    .filter((q) => q.stem && Array.isArray(q.choices) && q.choices.length >= 2)
    .map((q) => {
      const targetUnitId = validUnitIds.has(q.unitId) ? q.unitId : fallbackUnitId;
      const validCorrect = (q.correctIndices || [0]).filter(
        (idx) => typeof idx === 'number' && idx >= 0 && idx < q.choices.length
      );
      return {
        id: uid('q-ai'),
        unitId: targetUnitId,
        relatedUnitIds: (q.relatedUnitIds || []).filter((id) => validUnitIds.has(id) && id !== targetUnitId),
        format: ['single_choice', 'multi_choice', 'essence_check'].includes(q.format)
          ? q.format
          : validCorrect.length > 1
          ? 'multi_choice'
          : 'single_choice',
        difficulty: ['essential', 'theory', 'practice'].includes(q.difficulty) ? q.difficulty : 'practice',
        stem: q.stem,
        choices: q.choices,
        correctIndices: validCorrect.length > 0 ? validCorrect : [0],
        explanation: q.explanation || '',
        essenceConnection: q.essenceConnection || '',
        createdAt: now,
      };
    });

  return { questions: generated, usedAi: true };
}
