import type {
  CrossSubjectLink,
  CrossSummaryStory,
  Question,
  StudyUnit,
  TestAttempt,
} from '../types/pharma';

const now = Date.now();
const day = 86_400_000;

export const SEED_UNITS: StudyUnit[] = [
  {
    id: 'unit-phys-acidbase',
    title: '酸塩基平衡とヘンダーソン・ハッセルバルヒ式',
    subject: 'physics',
    grade: 1,
    semester: 'second',
    examTerm: 'final',
    sourceFileName: '物理薬剤学_第4回_酸塩基平衡と解離.pdf',
    pageCount: 24,
    extractedText:
      '弱酸性薬物HAの解離平衡 HA ⇌ H+ + A- において、pH = pKa + log([A-]/[HA]) が成り立つ。弱塩基性薬物BH+では pH = pKa + log([B]/[BH+]) となる。pH = pKa のとき分子形とイオン形は1:1で存在する。',
    summary:
      '薬物のpKaと周囲のpHの差から、分子形（非イオン形）とイオン形の存在比率を定量的に求める基礎理論。',
    keywords: ['pKa', 'ヘンダーソン・ハッセルバルヒ式', '分子形', 'イオン形', '解離平衡'],
    essence: {
      whyWeLearn:
        '薬が「体内でどれだけ水に溶け、どれだけ生体膜を通り抜け、どれだけ尿から排泄されるか」を暗記なしで数値予測するための共通言語を手に入れるため。',
      coreMechanism:
        '弱酸性薬物は酸性環境（pH < pKa）でプロトンを受け取り電荷のない「分子形」が増え、弱塩基性薬物は塩基性環境（pH > pKa）で「分子形」が増える。pHとpKaの差が1変わると比率は10倍変わる。',
      clinicalAndExamExit:
        '国試では物理単独の計算だけでなく、薬剤の「消化管吸収（pH分配仮説）」「尿pHによる薬物中毒治療（アルカリ化でサリチル酸排泄促進）」、実務の「配合変化・溶解度」まで横断して問われる最重要ツール。',
      keyTakeaways: [
        '「同じ環境（酸に酸、塩基に塩基）では分子形（膜を通りやすい）が増える」とイメージする',
        'pH = pKa で分子形：イオン形 = 1：1、差が1なら10倍、差が2なら100倍',
        '溶解度（イオン形が有利）と膜透過性（分子形が有利）のトレードオフを意識する',
      ],
    },
    crossThemeTags: ['薬物の体内動態と膜透過', 'pHと解離コントロール'],
    createdAt: now - 14 * day,
    updatedAt: now - 14 * day,
  },
  {
    id: 'unit-bio-membrane',
    title: '生体膜の構造と物質輸送（単純拡散・トランスポーター）',
    subject: 'biology',
    grade: 1,
    semester: 'second',
    examTerm: 'final',
    sourceFileName: '機能形態学_第6回_生体膜と輸送機構.pdf',
    pageCount: 19,
    extractedText:
      '生体膜は両親媒性リン脂質による脂質二重層（流動モザイクモデル）から成る。脂溶性で非イオン形の低分子は濃度勾配に従う単純拡散（Fickの法則）で透過する。水溶性物質や特定の薬物は促進拡散・能動輸送（P-糖タンパク質など）を介する。',
    summary:
      '細胞膜がどのような性質の分子を通し、どのような分子を弾くかという生理学的バリア機構と輸送担体の仕組み。',
    keywords: ['リン脂質二重層', '単純拡散', '能動輸送', 'P-糖タンパク質', 'タイトジャンクション'],
    essence: {
      whyWeLearn:
        '薬が口から飲まれて血液に入り、脳や標的細胞へ届くまでには何枚もの「細胞膜の関所」を越える必要がある。関所のルールを知らなければ、薬が届かない原因も相互作用も理解できないため。',
      coreMechanism:
        '細胞膜の内部は疎水性（油の層）であるため、電荷を持たない脂溶性の分子形だけが単純拡散で通過できる。一方、P-糖タンパク質（排出トランスポーター）は異物をATPエネルギーで細胞外へ押し戻す防衛装置として働く。',
      clinicalAndExamExit:
        '血液脳関門（BBB）での薬物移行（第1世代・第2世代抗ヒスタミン薬の眠気の差）や、P-糖タンパク質阻害薬（ベラパミル等）によるジゴキシン血中濃度上昇など、国試の実践・相互作用問題の根幹を成す。',
      keyTakeaways: [
        '細胞膜の中心は「油」：だから電荷のあるイオン形はそのまま通り抜けにくい',
        '受動輸送（エネルギー不要・飽和なし）と能動輸送（ATP必要・飽和や競合あり）を区別する',
        'P-gpは「小腸・脳・腎臓で薬を外へ追い出すポンプ」と捉える',
      ],
    },
    crossThemeTags: ['薬物の体内動態と膜透過', '受容体・輸送体と相互作用'],
    createdAt: now - 13 * day,
    updatedAt: now - 13 * day,
  },
  {
    id: 'unit-chem-functional',
    title: '医薬品官能基の酸・塩基性と薬物代謝（第I相・第II相）',
    subject: 'chemistry',
    grade: 2,
    semester: 'first',
    examTerm: 'midterm',
    sourceFileName: '有機薬化学_第3回_官能基のpKaと代謝反応.pdf',
    pageCount: 31,
    extractedText:
      'カルボン酸（pKa≒4-5）やスルホンアミドは弱酸性、脂肪族アミン（pKa≒9-10）は弱塩基性を示す。脂溶性薬物は肝臓のCYPによる酸化（第I相反応）で極性官能基が導入され、さらにグルクロン酸抱合（第II相反応）により水溶性が高まり体外排泄される。',
    summary:
      '化学構造式から薬物の酸性・塩基性・脂溶性を読み解き、肝臓でどのように水溶性化（解毒）されるかを学ぶ単元。',
    keywords: ['カルボン酸', '脂肪族アミン', 'CYP酸化', 'グルクロン酸抱合', 'プロドラッグ'],
    essence: {
      whyWeLearn:
        '構造式を「記号の暗記」ではなく「体内での振る舞いの設計図」として読めるようにするため。構造が分かれば吸収部位・代謝経路・相互作用・副作用まで芋づる式に予測できる。',
      coreMechanism:
        '脂溶性の高い薬物は膜を通れて吸収されやすいが、そのままでは腎臓で再吸収され体内に蓄積し続ける。そこで体は第I相（CYPで水酸基などの取っ手をつける）→第II相（グルクロン酸などの巨大な水溶性タグを付ける）の2段階で尿や胆汁へ捨てやすくする。',
      clinicalAndExamExit:
        '国試の必須・理論では構造式を見て「弱酸性か弱塩基性か」「どの部位がCYPで代謝されるか」「抱合反応にUDP-グルクロン酸を使うか」を問う問題が毎年必出。衛生の毒性発現（活性代謝物）とも直結する。',
      keyTakeaways: [
        'COOHがあれば弱酸性（アスピリン等）、脂肪族アミンがあれば弱塩基性（多くの向精神薬・β遮断薬）',
        '代謝の本質は「油っぽい薬を水っぽく変えて体外へ捨てること」',
        'ただし活性代謝物（プロドラッグやアセトアミノフェンNAPQI）のように例外が臨床上重要になる',
      ],
    },
    crossThemeTags: ['薬物の体内動態と膜透過', 'pHと解離コントロール'],
    createdAt: now - 11 * day,
    updatedAt: now - 11 * day,
  },
  {
    id: 'unit-pharm-absorption',
    title: '消化管吸収とバイオアベイラビリティ（pH分配仮説）',
    subject: 'pharmaceutics',
    grade: 2,
    semester: 'first',
    examTerm: 'midterm',
    sourceFileName: '生物薬剤学_第2回_消化管吸収と初回通過効果.pdf',
    pageCount: 28,
    extractedText:
      '経口投与された薬物は胃（pH 1-2）および小腸（pH 5-7）から吸収される。pH分配仮説によれば非イオン形のみが単純拡散で吸収されるが、実際には小腸は表面積が圧倒的に広いため、弱酸性薬物でも主に小腸から吸収される。門脈を経て肝初回通過効果を受ける。',
    summary:
      '物理の酸塩基平衡と生物の膜輸送を統合し、経口薬が血液中へ到達する割合（F）を決定する要因を体系化する単元。',
    keywords: ['pH分配仮説', 'バイオアベイラビリティ', '初回通過効果', '胃内容排出速度(GER)', '吸収率'],
    essence: {
      whyWeLearn:
        '「なぜこの薬は食後に飲むのか」「なぜニトログリセリンは飲み込まず舌下に入れるのか」といった服薬指導と剤形設計の根拠を科学的に説明できるようになるため。',
      coreMechanism:
        '消化管吸収は「pHによる分子形比率」だけでなく「小腸の圧倒的な表面積（微絨毛）」と「胃内容排出速度（GER）」に強く支配される。吸収された薬物は門脈を通ってまず肝臓で一部代謝（初回通過効果）されるため、全身循環に届く割合 F = Fa × Fg × Fh で決まる。',
      clinicalAndExamExit:
        '「弱酸性薬物は胃で分子形が多いが、主吸収部位は小腸である」というひっかけは国試超頻出。また、メトクロプラミド（GER促進）やプロパンテリン（GER遅延）が併用薬のTmax・Cmaxをどう変えるかも必出。',
      keyTakeaways: [
        '胃は「通過待ち」、小腸は「圧倒的面積のメイン吸収工場」と理解する',
        'F = Fa（消化管膜透過）× Fg（小腸壁代謝回避）× Fh（肝初回通過回避）',
        '初回通過効果が大きい薬は舌下・貼付・坐剤など肝臓をバイパスするルートを選ぶ',
      ],
    },
    crossThemeTags: ['薬物の体内動態と膜透過', 'pHと解離コントロール'],
    createdAt: now - 10 * day,
    updatedAt: now - 10 * day,
  },
  {
    id: 'unit-pharma-autonomic',
    title: '自律神経系作用薬（アドレナリン受容体と選択性）',
    subject: 'pharmacology',
    grade: 2,
    semester: 'first',
    examTerm: 'final',
    sourceFileName: '薬理学I_第5回_アドレナリン作動薬と遮断薬.pdf',
    pageCount: 34,
    extractedText:
      'アドレナリン受容体はα1(Gq:血管平滑筋収縮)、α2(Gi:NA遊離抑制)、β1(Gs:心機能亢進・レニン分泌促進)、β2(Gs:気管支平滑筋弛緩・骨格筋血管拡張)に分類される。非選択的β遮断薬プロプラノロールは気管支収縮を起こすため気管支喘息患者に禁忌である。',
    summary:
      '交感神経の受容体サブタイプごとの細胞内シグナル（Gs/Gi/Gq）と臓器応答、受容体選択性による薬効と副作用の分離を学ぶ。',
    keywords: ['α1受容体', 'β1選択的遮断薬', 'β2刺激薬', 'Gタンパク質共役受容体', 'プロプラノロール'],
    essence: {
      whyWeLearn:
        '薬理学全体の約3割を支える「受容体とシグナル伝達」の王道モデル。ここを本質理解すれば、循環器・呼吸器・泌尿器・眼科の膨大な薬の作用と副作用を丸暗記せず論理的に導き出せるため。',
      coreMechanism:
        '交感神経は「戦う・逃げる」状態を作るシステム。心臓を強く動かし（β1: Gs→cAMP↑）、空気を多く吸うため気管支を広げ（β2: Gs→cAMP↑）、皮膚や内臓の血管を締める（α1: Gq→Ca2+↑）。受容体を「遮断」すればこれらと真逆の現象が起きる。',
      clinicalAndExamExit:
        '非選択的β遮断薬（プロプラノロール等）が気管支β2を遮断して喘息発作を誘発する機序や、β1選択的遮断薬（ビソプロロール等）の使い分け、さらに低血糖症状（動悸・振戦）のマスキング効果は国試実践問題で鉄板。',
      keyTakeaways: [
        '「戦う・逃げる」生理イメージ＋Gタンパク質（α1=Gq, α2=Gi, β1/β2=Gs）のセットで導く',
        '心筋はβ1、気管支と子宮はβ2（心臓は1つ、肺は2つと覚えるのも補助として有効）',
        '受容体選択性が低いほど「狙っていない臓器の副作用」が出やすい',
      ],
    },
    crossThemeTags: ['受容体・輸送体と相互作用', '循環器・血圧コントロール'],
    createdAt: now - 7 * day,
    updatedAt: now - 7 * day,
  },
  {
    id: 'unit-patho-hypertension',
    title: '高血圧・心不全の病態と合併症別薬物治療',
    subject: 'pathology',
    grade: 3,
    semester: 'first',
    examTerm: 'midterm',
    sourceFileName: '病態薬物治療学_第2回_高血圧症と心不全治療ガイドライン.pdf',
    pageCount: 38,
    extractedText:
      '高血圧の第一選択薬はCa拮抗薬、ARB/ACE阻害薬、利尿薬。糖尿病や蛋白尿を伴うCKD合併高血圧では輸入・輸出細動脈の拡張バランスから輸出細動脈を優位に拡張し糸球体内圧を下げるARB/ACE阻害薬が第一選択。妊婦にはARB/ACE阻害薬は禁忌。',
    summary:
      '血圧決定因子（心拍出量×末梢血管抵抗）とレニン-アンジオテンシン系を軸に、合併症に応じた第一選択薬と禁忌を判断する単元。',
    keywords: ['ARB/ACE阻害薬', 'Ca拮抗薬', '糸球体内圧', '妊婦禁忌', '高カリウム血症'],
    essence: {
      whyWeLearn:
        '血圧の数値だけを下げるのではなく、「脳卒中・心筋梗塞・腎不全という将来の臓器障害を防ぎ、患者の健康寿命を延ばす」ために最適な一剤を選ぶ臨床推論力を養うため。',
      coreMechanism:
        '血圧＝心拍出量×末梢血管抵抗。ARB/ACE阻害薬はアンジオテンシンIIの作用を止め、腎臓の輸出細動脈を広げて糸球体の過剰な圧力を逃がすため腎保護作用を持つが、アルドステロン低下によりK+排泄が減り高K血症のリスクが生まれる。',
      clinicalAndExamExit:
        '国試実践問題では「高血圧＋糖尿病性腎症」「高血圧＋気管支喘息」「高血圧＋妊娠希望」「高血圧＋痛風」など、合併症と検査値（eGFR, K+）から禁忌薬を除外し第一選択薬を選ぶ複合問題が頻出。',
      keyTakeaways: [
        '「どの合併症に何が効くか」だけでなく「なぜそれが腎臓や心臓を守るか」の機序で選ぶ',
        'RA系阻害薬の3大注意点：妊婦禁忌、高K血症、空咳（ACE阻害薬のブラジキニン蓄積）',
        'β遮断薬は喘息・徐脈に注意、サイアザイド利尿薬は高尿酸血症・低K血症に注意',
      ],
    },
    crossThemeTags: ['循環器・血圧コントロール', '腎機能と安全投与'],
    createdAt: now - 5 * day,
    updatedAt: now - 5 * day,
  },
  {
    id: 'unit-pharm-renal',
    title: '腎排泄機構と尿pHによる再吸収コントロール',
    subject: 'pharmaceutics',
    grade: 3,
    semester: 'first',
    examTerm: 'midterm',
    sourceFileName: '臨床薬物動態学_第4回_腎クリアランスと尿細管再吸収.pdf',
    pageCount: 26,
    extractedText:
      '腎排泄速度 = 糸球体ろ過速度(GFR × fu × Cp) + 尿細管分泌速度 - 尿細管再吸収速度。尿細管再吸収は主に受動拡散によるため、尿pHを変化させると弱酸性・弱塩基性薬物のイオン形比率が変わり排泄速度が変動する。',
    summary:
      '腎臓におけるろ過・分泌・再吸収の3過程を定量的に把握し、尿pH変化や腎機能低下（eGFR低下）時の薬物蓄積を防ぐ単元。',
    keywords: ['糸球体ろ過(GFR)', '血漿タンパク非結合率(fu)', '尿細管再吸収', '炭酸水素ナトリウム', 'クレアチニンクリアランス'],
    essence: {
      whyWeLearn:
        '腎排泄型薬物は高齢化・腎機能低下で容易に中毒域へ達する。また中毒時に「尿のpHを変えるだけで排泄を加速できる」という物理×薬剤×臨床の直結した救命ロジックを使いこなすため。',
      coreMechanism:
        '糸球体でろ過されるのは「タンパクに結合していない薬（fu）」だけ。その後、尿細管で「分子形」の薬は再び血液中へ引き戻される（再吸収）。だから尿をアルカリ性にすれば弱酸性薬物（サリチル酸・フェノバルビタール）はイオン形になって再吸収できず、一気に尿中へ排泄される。',
      clinicalAndExamExit:
        'サリチル酸中毒に炭酸水素ナトリウムを投与して尿をアルカリ化する問題は、物理（酸塩基平衡）×薬剤（尿細管再吸収）×実務（中毒処置）の王道クロスオーバー問題。',
      keyTakeaways: [
        '「尿中でイオン形にする＝再吸収をブロックして外へ追い出す」',
        '弱酸性薬物の中毒 → 尿をアルカリ化（重曹）、弱塩基性薬物 → 尿を酸性化',
        '腎クリアランス CLr > fu × GFR なら「尿細管分泌が優位」、CLr < fu × GFR なら「再吸収が優位」',
      ],
    },
    crossThemeTags: ['pHと解離コントロール', '腎機能と安全投与'],
    createdAt: now - 4 * day,
    updatedAt: now - 4 * day,
  },
  {
    id: 'unit-practice-audit',
    title: '処方監査・疑義照会と腎機能・相互作用チェック',
    subject: 'practice',
    grade: 3,
    semester: 'second',
    examTerm: 'final',
    sourceFileName: '実務実習事前学習_第8回_処方監査と疑義照会事例集.pdf',
    pageCount: 22,
    extractedText:
      '薬剤師法第24条に基づき、処方箋中に疑わしい点があるときは医師に疑義照会し確かめた後でなければ調剤してはならない。喘息既往患者への非選択的β遮断薬、CKD患者へのNSAIDs・腎排泄型薬物の過量投与、P-gp阻害薬とジゴキシンの併用などは重大な疑義照会対象である。',
    summary:
      '物理・化学・生物・薬理・薬剤・病態・法規のすべての知識を統合し、患者の安全を守るための処方監査と疑義照会プロセス。',
    keywords: ['薬剤師法第24条', '疑義照会', '腎排泄型薬物', '禁忌確認', '処方提案'],
    essence: {
      whyWeLearn:
        '薬剤師が存在する最大の社会的意義＝「薬学的根拠をもって誤った薬物治療や重大な副作用を未然に防ぐ最後の砦」になるため。すべての基礎科目はこの実践のためにある。',
      coreMechanism:
        '処方箋の背後にある「患者の疾患・合併症・検査値（eGFR, K+）・併用薬」を照合し、受容体レベルの禁忌・体内動態レベルの蓄積リスク・法的義務（薬剤師法第24条）の3軸で危険信号を検知し、代替案とともに医師へ提案する。',
      clinicalAndExamExit:
        '国試の複合・実践問題（連問）では、病態・薬理・薬剤の根拠を踏まえた上で「薬剤師として次に取るべき最も適切な対応（疑義照会内容・代替薬提案）」を選ばせる問題が合否を分ける。',
      keyTakeaways: [
        '「ダメです」だけでなく、薬理・動態の根拠に基づいた「代替案」まで添えるのが理想の疑義照会',
        '検査値チェックの鉄則：eGFR/CCr（腎排泄薬）、K+（RA系阻害薬・利尿薬）、AST/ALT（肝代謝薬）',
        '法規（薬剤師法第24条：疑義照会義務）がプロフェッショナルの責任を裏付けている',
      ],
    },
    crossThemeTags: ['受容体・輸送体と相互作用', '循環器・血圧コントロール', '腎機能と安全投与'],
    createdAt: now - 2 * day,
    updatedAt: now - 2 * day,
  },
];

export const SEED_LINKS: CrossSubjectLink[] = [
  {
    id: 'link-1',
    sourceUnitId: 'unit-phys-acidbase',
    targetUnitId: 'unit-pharm-absorption',
    relationType: 'foundation',
    label: 'pKaと消化管pHが分子形比率を決定',
    explanation:
      '物理で学んだヘンダーソン・ハッセルバルヒ式が、薬剤の「胃・小腸で薬がどれだけ分子形になって吸収されるか（pH分配仮説）」の直接の数式根拠になっています。',
  },
  {
    id: 'link-2',
    sourceUnitId: 'unit-bio-membrane',
    targetUnitId: 'unit-pharm-absorption',
    relationType: 'mechanism',
    label: '脂質二重層＝分子形しか通さない関所',
    explanation:
      '生物の「リン脂質二重層は疎水性」という構造理解があるからこそ、薬剤で「分子形が単純拡散で吸収される」理由と「P-gpによる排出」が腑に落ちます。',
  },
  {
    id: 'link-3',
    sourceUnitId: 'unit-chem-functional',
    targetUnitId: 'unit-phys-acidbase',
    relationType: 'foundation',
    label: '官能基の構造からpKa・酸塩基性を判別',
    explanation:
      '化学の構造式（-COOHなら弱酸性、脂肪族アミンなら弱塩基性）を読み解くことで、物理の酸塩基平衡の式を実際の医薬品に適用できます。',
  },
  {
    id: 'link-4',
    sourceUnitId: 'unit-phys-acidbase',
    targetUnitId: 'unit-pharm-renal',
    relationType: 'calculation',
    label: '尿pH操作によるイオン形化→再吸収阻害',
    explanation:
      '物理の酸塩基平衡は吸収だけでなく排泄にも直結。サリチル酸中毒で尿をアルカリ化しイオン形を増やすことで、尿細管からの再吸収を止めて排泄を促進します。',
  },
  {
    id: 'link-5',
    sourceUnitId: 'unit-chem-functional',
    targetUnitId: 'unit-pharm-renal',
    relationType: 'mechanism',
    label: '代謝による極性化→腎排泄促進',
    explanation:
      '化学で学ぶCYP酸化・グルクロン酸抱合は、脂溶性薬物を水溶性（再吸収されにくい形）に変えて腎臓から確実に排泄するための仕組みです。',
  },
  {
    id: 'link-6',
    sourceUnitId: 'unit-pharma-autonomic',
    targetUnitId: 'unit-patho-hypertension',
    relationType: 'clinical',
    label: 'β受容体選択性と合併症別降圧薬選定',
    explanation:
      '薬理のβ1/β2受容体サブタイプ理解が、病態での「喘息合併高血圧患者に非選択的β遮断薬を使わない」という治療選択の根拠になります。',
  },
  {
    id: 'link-7',
    sourceUnitId: 'unit-patho-hypertension',
    targetUnitId: 'unit-practice-audit',
    relationType: 'clinical',
    label: 'ガイドライン禁忌→処方監査での疑義照会',
    explanation:
      '病態で学んだ合併症・妊娠・検査値（K+・eGFR）の禁忌基準を、実務の処方箋チェックと医師への代替薬提案にそのまま活かします。',
  },
  {
    id: 'link-8',
    sourceUnitId: 'unit-pharm-renal',
    targetUnitId: 'unit-practice-audit',
    relationType: 'clinical',
    label: '腎クリアランス低下→減量・中止の処方提案',
    explanation:
      '薬剤の腎排泄動態・eGFR評価が、実務における腎排泄型薬物の過量投与防止（疑義照会）の定量的エビデンスになります。',
  },
  {
    id: 'link-9',
    sourceUnitId: 'unit-bio-membrane',
    targetUnitId: 'unit-practice-audit',
    relationType: 'mechanism',
    label: 'P-gp相互作用→血中濃度上昇の警告',
    explanation:
      '生物の排出トランスポーター（P-gp）の仕組みを知ることで、実務での併用薬チェック（ジゴキシン＋ベラパミル等）の意味が明確になります。',
  },
];

export const SEED_STORIES: CrossSummaryStory[] = [
  {
    id: 'story-adme-chain',
    title: '「1錠の薬が効いて体外へ出るまで」を4科目で一気通貫',
    theme: '薬物の体内動態と膜透過',
    unitIds: [
      'unit-chem-functional',
      'unit-phys-acidbase',
      'unit-bio-membrane',
      'unit-pharm-absorption',
      'unit-pharm-renal',
    ],
    narrative:
      '薬の設計図（化学：官能基）を見れば酸か塩基かが分かり、周囲のpHとの関係（物理：ヘンダーソン・ハッセルバルヒ式）で「電荷のない分子形」の割合が決まります。細胞膜は油の壁（生物：リン脂質二重層）なので分子形だけが小腸から効率よく吸収されます（薬剤：消化管吸収）。そして役目を終えた薬は、肝臓で水溶性のタグを付けられたり（化学：代謝）、尿pHでイオン形にされたりすることで再吸収されずに尿から出ていきます（薬剤：腎排泄）。',
    examTip:
      '国試で「吸収」と「尿細管再吸収」が出たら、どちらも『分子形＝膜を通る、イオン形＝水に留まる』というたった1つの原理の裏返しとして処理できます。',
  },
  {
    id: 'story-clinical-shield',
    title: '基礎薬理から「患者を守る疑義照会」までの臨床ストーリー',
    theme: '循環器・血圧コントロール',
    unitIds: ['unit-pharma-autonomic', 'unit-patho-hypertension', 'unit-pharm-renal', 'unit-practice-audit'],
    narrative:
      '薬理で学んだ「受容体サブタイプ（β1は心臓、β2は気管支）」や、病態で学んだ「ARBの腎保護作用と高K血症・妊婦禁忌」、さらに薬剤の「腎機能低下による薬物蓄積」は、バラバラの暗記事項ではありません。すべて実務の現場で目の前の処方箋を見た瞬間に『この患者さんには危ない！代替案を提案しよう』と気づくための武器として1本に繋がっています。',
    examTip:
      '実践問題の連問（薬理＋病態＋実務）で9割を取るコツは、問題文の「既往歴（喘息・妊娠・CKD）」と「検査値（eGFR・K+）」に丸を付け、受容体と動態の2軸で禁忌を消去することです。',
  },
];

export const SEED_QUESTIONS: Question[] = [
  // Physics
  {
    id: 'q-phys-1',
    unitId: 'unit-phys-acidbase',
    format: 'single_choice',
    difficulty: 'essential',
    stem: 'pKa = 4.0 の弱酸性薬物HAを pH 6.0 の緩衝液に溶解したとき、分子形 [HA] に対するイオン形 [A-] の濃度比（[A-]/[HA]）として正しいのはどれか。',
    choices: ['0.01', '0.1', '1', '10', '100'],
    correctIndices: [4],
    explanation:
      'ヘンダーソン・ハッセルバルヒ式 pH = pKa + log([A-]/[HA]) に代入すると、6.0 = 4.0 + log([A-]/[HA]) より log([A-]/[HA]) = 2.0。したがって [A-]/[HA] = 10^2 = 100 となります。',
    essenceConnection:
      '弱酸性薬物は塩基性側（pH > pKa）では解離が進みイオン形が圧倒的に増える（差が2なら100倍）。これが「尿をアルカリ化すると弱酸性薬物がイオン形になって排泄されやすくなる」原理そのものです。',
    createdAt: now - 14 * day,
  },
  {
    id: 'q-phys-2',
    unitId: 'unit-phys-acidbase',
    format: 'essence_check',
    difficulty: 'theory',
    stem: '【本質チェック】pKa = 8.4 の弱塩基性薬物（脂肪族アミン含有）が、胃内（pH 1.4）と小腸内（pH 6.4）に存在するとき、単純拡散による膜透過に有利な状態とその理由の組合せとして最も適切なのはどれか。',
    choices: [
      '胃内で分子形が圧倒的に多いため、胃から速やかに単純拡散で吸収される',
      '胃内ではほとんどがイオン形（プロトン付加体）となるため、胃粘膜からの単純拡散は極めて起こりにくい',
      '小腸内では pH < pKa であるため、イオン形がゼロになり100%分子形となる',
      '弱塩基性薬物はpHに依存せず常にイオン形で存在し、膜透過性は変化しない',
    ],
    correctIndices: [1],
    explanation:
      '弱塩基性薬物は酸性環境（胃内 pH 1.4 ≪ pKa 8.4）では H+ を受け取ってイオン形（BH+）が99.9999%以上を占めるため、脂溶性の細胞膜を単純拡散で透過しにくくなります。小腸（pH 6.4）へ移動すると分子形比率が胃より10万倍増え、さらに広大な表面積も相まって小腸から吸収されます。',
    essenceConnection:
      '「酸に酸、塩基に塩基で分子形が増える」という本質から、塩基性薬物は酸性の胃ではイオン形に偏り膜を通りにくいことが一発で導けます。',
    createdAt: now - 14 * day,
  },
  // Biology
  {
    id: 'q-bio-1',
    unitId: 'unit-bio-membrane',
    format: 'single_choice',
    difficulty: 'essential',
    stem: '生体膜における物質輸送のうち、ATPの加水分解エネルギーを直接利用して薬物を細胞外へ排出する代表的なトランスポーターはどれか。',
    choices: [
      'アクアポリン（AQP）',
      'P-糖タンパク質（P-gp / MDR1）',
      'GLUT4（グルコース輸送体）',
      'PEPT1（オリゴペプチド輸送体）',
      '電位依存性Na+チャネル',
    ],
    correctIndices: [1],
    explanation:
      'P-糖タンパク質（ABCB1/MDR1）はABCトランスポーターの一種であり、ATP加水分解エネルギーを直接利用して（一次性能動輸送）、小腸上皮や血液脳関門などから薬物を細胞外へ排出します。PEPT1はH+勾配を利用する二次性能動輸送、GLUT4は促進拡散です。',
    essenceConnection:
      '生体膜は単なる壁ではなく、P-gpのような「異物を追い出すポンプ」が配備された防衛関所です。この仕組みが薬物間相互作用（ジゴキシン中毒など）の原因になります。',
    createdAt: now - 13 * day,
  },
  {
    id: 'q-bio-2',
    unitId: 'unit-bio-membrane',
    relatedUnitIds: ['unit-pharm-absorption'],
    format: 'multi_choice',
    difficulty: 'theory',
    stem: '生体膜を介した薬物の単純拡散（受動拡散）の特徴として正しいものを2つ選べ。',
    choices: [
      '輸送速度は濃度勾配に比例し、飽和現象を示さない',
      'ATPなどの代謝エネルギーを直接消費する',
      '類似構造を持つ薬物との間で競合阻害が生じる',
      '一般に脂溶性が高く非イオン形（分子形）の薬物ほど透過しやすい',
      '低濃度側から高濃度側へ向かって輸送される',
    ],
    correctIndices: [0, 3],
    explanation:
      '単純拡散はFickの法則に従い、高濃度側から低濃度側へ濃度勾配に比例して進みます（エネルギー不要・飽和なし・競合阻害なし）。また、脂質二重層の疎水コアを通過するため脂溶性・非イオン形が有利です。',
    essenceConnection:
      '「油の層を濃度差だけで通り抜ける」という物理的イメージを持てば、担体を使わないため飽和も競合も起きないことが自然に理解できます。',
    createdAt: now - 13 * day,
  },
  // Chemistry
  {
    id: 'q-chem-1',
    unitId: 'unit-chem-functional',
    format: 'single_choice',
    difficulty: 'essential',
    stem: '肝臓における薬物代謝の第II相反応（抱合反応）のうち、最も多くの医薬品や代謝物の水溶性向上に関与し、UDP-グルクロン酸を補酵素（供与体）とする反応はどれか。',
    choices: [
      '硫酸抱合',
      'グルクロン酸抱合',
      'グルタチオン抱合',
      'アセチル抱合',
      'メチル抱合',
    ],
    correctIndices: [1],
    explanation:
      'グルクロン酸抱合はUGT（UDP-グルクロン酸転移酵素）により触媒され、水酸基・カルボキシ基・アミノ基などに極性の高いグルクロン酸を付加して水溶性を劇的に高め、尿中・胆汁中排泄を促進します。',
    essenceConnection:
      '代謝の本質は「油っぽい薬に水溶性の荷札を付けて体の外へ捨てること」。グルクロン酸は親水基だらけの最強の水溶性タグです。',
    createdAt: now - 11 * day,
  },
  {
    id: 'q-chem-2',
    unitId: 'unit-chem-functional',
    relatedUnitIds: ['unit-phys-acidbase'],
    format: 'essence_check',
    difficulty: 'theory',
    stem: '【本質チェック】肝臓で薬物代謝が「第I相反応（酸化・還元・加水分解）→ 第II相反応（抱合）」の順で起こることが多い本質的な理由はどれか。',
    choices: [
      '第I相反応で薬物の脂溶性をさらに高め、脳内への移行を促進するため',
      '第I相反応で水酸基などの極性官能基（取っ手）を導入し、第II相反応で抱合体（水溶性タグ）を結合しやすくして体外排泄を促進するため',
      '第I相反応は腎臓でしか起こらず、第II相反応は小腸でしか起こらないため',
      '第II相反応だけで薬物が完全に二酸化炭素と水に分解されるため',
    ],
    correctIndices: [1],
    explanation:
      '脂溶性薬物の多くはそのままでは抱合反応を受ける官能基を持ちません。そこで第I相反応（主にCYPによる水酸化など）で-OHなどの「取っ手」を付け、続いて第II相反応でグルクロン酸や硫酸を結合させて水溶性を高め、腎臓や胆汁から排泄します。',
    essenceConnection:
      '化学反応の名前をバラバラに暗記するのではなく、「排泄のための2段階水溶性化プロセス」として捉えると全代謝経路が整理されます。',
    createdAt: now - 11 * day,
  },
  // Pharmaceutics - Absorption
  {
    id: 'q-pharm-abs-1',
    unitId: 'unit-pharm-absorption',
    relatedUnitIds: ['unit-phys-acidbase', 'unit-bio-membrane'],
    format: 'single_choice',
    difficulty: 'theory',
    stem: '弱酸性薬物（アスピリンなど）を経口投与した際の消化管吸収に関する記述として最も適切なのはどれか。',
    choices: [
      '胃内ではほとんどイオン形となるため、胃からは全く吸収されない',
      '胃内では分子形比率が高いが、小腸は吸収面積が極めて広いため主な吸収部位は小腸である',
      '胃内容排出速度（GER）を遅延させると、小腸への到達が早まり最高血中濃度到達時間（Tmax）が短縮する',
      '小腸から吸収された薬物はリンパ管のみを通って全身循環に入るため、肝初回通過効果を受けない',
      'pH分配仮説によれば、イオン形のみが単純拡散によって消化管上皮細胞膜を透過する',
    ],
    correctIndices: [1],
    explanation:
      '弱酸性薬物は胃（pH 1-2）で分子形比率が高いものの、胃は粘膜面積が狭く滞留時間も限られるため、絨毛・微絨毛により圧倒的な表面積を持つ小腸が主吸収部位となります。したがってGERが遅れると吸収は遅れ（Tmax延長）、門脈経由で肝初回通過効果を受けます。',
    essenceConnection:
      '物理の「分子形比率」だけでなく、生物・解剖の「小腸の圧倒的面積」を掛け合わせて初めて臨床の吸収現象が正しく予測できます。',
    createdAt: now - 10 * day,
  },
  {
    id: 'q-pharm-abs-2',
    unitId: 'unit-pharm-absorption',
    format: 'single_choice',
    difficulty: 'practice',
    stem: '肝初回通過効果が極めて大きいため、経口投与ではなく舌下投与や経皮貼付剤として臨床応用され、門脈を経由せず直接全身循環へ移行させることでバイオアベイラビリティを高める代表的な狭心症治療薬はどれか。',
    choices: [
      'アスピリン',
      'ニトログリセリン',
      'メトホルミン',
      'バンコマイシン',
      'アムロジピン',
    ],
    correctIndices: [1],
    explanation:
      'ニトログリセリンは肝臓での初回通過代謝が極めて高いため、経口投与では有効血中濃度が得られません。舌下錠や貼付剤を用いることで口腔粘膜・皮膚から直接大静脈系へ吸収させ、肝初回通過効果を回避します。',
    essenceConnection:
      '剤形や投与経路の工夫は「F = Fa × Fg × Fh のどこがボトルネックか」を解決するために存在します。',
    createdAt: now - 10 * day,
  },
  // Pharmacology - Autonomic
  {
    id: 'q-pharma-auto-1',
    unitId: 'unit-pharma-autonomic',
    format: 'single_choice',
    difficulty: 'essential',
    stem: 'アドレナリン受容体サブタイプと共役するGタンパク質、および刺激時の主たる生理応答の組合せとして正しいのはどれか。',
    choices: [
      'α1受容体 ― Gsタンパク質 ― 血管平滑筋弛緩',
      'α2受容体 ― Gqタンパク質 ― ノルアドレナリン遊離促進',
      'β1受容体 ― Gsタンパク質 ― 心収縮力増大・レニン分泌促進',
      'β2受容体 ― Giタンパク質 ― 気管支平滑筋収縮',
      'β3受容体 ― Gqタンパク質 ― 排尿筋収縮',
    ],
    correctIndices: [2],
    explanation:
      'α1はGq（血管収縮）、α2はGi（NA遊離抑制）、β1はGs（心機能亢進・レニン分泌促進）、β2はGs（気管支拡張・血管拡張）、β3はGs（膀胱排尿筋弛緩・脂肪分解）です。',
    essenceConnection:
      '交感神経の「戦う・逃げる」システム（心臓を動かしβ1、気管支を広げβ2、血管を締めるα1）を原理として押さえれば、Gタンパク質と応答がすべて1つにまとまります。',
    createdAt: now - 7 * day,
  },
  {
    id: 'q-pharma-auto-2',
    unitId: 'unit-pharma-autonomic',
    relatedUnitIds: ['unit-patho-hypertension'],
    format: 'multi_choice',
    difficulty: 'theory',
    stem: '非選択的β受容体遮断薬であるプロプラノロールの臨床上の注意点・副作用として正しいものを2つ選べ。',
    choices: [
      '気管支平滑筋のβ2受容体を遮断するため、気管支喘息患者には禁忌である',
      '血管平滑筋のα1受容体を直接刺激するため、著明な起立性低血圧を起こす',
      '低血糖時の交感神経症状（動悸・振戦など）をマスクし、さらに糖新生を抑制して低血糖を遷延させることがある',
      '心筋のβ1受容体を刺激するため、頻脈性不整脈を悪化させる',
      'レニン分泌を促進するため、血中アンジオテンシンII濃度が上昇する',
    ],
    correctIndices: [0, 2],
    explanation:
      'プロプラノロールはβ1・β2を非選択的に遮断します。β2遮断により気管支収縮（喘息禁忌）や肝臓でのグリコーゲン分解抑制が起こり、またβ1/β2遮断により低血糖の警告症状（動悸・振戦）が隠蔽（マスク）されます。',
    essenceConnection:
      '「受容体選択性がない＝心臓(β1)を休めたいのに気管支や肝臓(β2)まで止めてしまう」という本質から、副作用と禁忌が論理的に導けます。',
    createdAt: now - 7 * day,
  },
  // Pathology - Hypertension
  {
    id: 'q-patho-ht-1',
    unitId: 'unit-patho-hypertension',
    relatedUnitIds: ['unit-pharm-renal'],
    format: 'single_choice',
    difficulty: 'practice',
    stem: '62歳男性。2型糖尿病および顕性アルブミン尿（糖尿病性腎症）を合併する高血圧症と診断された。血清カリウム値は 4.2 mEq/L、eGFR 58 mL/min/1.73m2 である。腎保護作用を期待して第一選択として推奨される降圧薬はどれか。',
    choices: [
      'ARB（アンジオテンシンII受容体拮抗薬）',
      '非選択的β遮断薬',
      'α1遮断薬',
      '中枢性α2刺激薬',
      'ループ利尿薬単独',
    ],
    correctIndices: [0],
    explanation:
      'ARBやACE阻害薬は腎糸球体の輸入細動脈より輸出細動脈を優位に拡張させることで糸球体内圧を低下させ、尿蛋白減少・腎機能低下抑制（腎保護作用）を示すため、蛋白尿を伴う糖尿病・CKD合併高血圧の第一選択薬です。',
    essenceConnection:
      '「血圧を下げるだけでなく臓器（腎臓）を守る」という治療の本質から、糸球体内圧を逃がすRA系阻害薬が第一選択になる理由が明確になります。',
    createdAt: now - 5 * day,
  },
  {
    id: 'q-patho-ht-2',
    unitId: 'unit-patho-hypertension',
    format: 'multi_choice',
    difficulty: 'theory',
    stem: 'ACE阻害薬（エナラプリル等）に関する記述として正しいものを2つ選べ。',
    choices: [
      'キニナーゼIIを阻害してブラジキニンが蓄積するため、副作用として空咳が生じやすい',
      '妊婦または妊娠している可能性のある女性に対して安全に投与できる第一選択薬である',
      'アルドステロン分泌を抑制するため、副作用として高カリウム血症に注意が必要である',
      '低カリウム血症の予防よりも高尿酸血症の発症が最も頻度が高い',
      '糸球体の輸入細動脈を強く収縮させることで降圧作用を示す',
    ],
    correctIndices: [0, 2],
    explanation:
      'ACEはブラジキニン分解酵素（キニナーゼII）と同一であるため、ACE阻害薬ではブラジキニン蓄積による空咳が生じます。またアンジオテンシンII減少→アルドステロン分泌低下により高K血症に注意が必要です。胎児腎形成障害等を起こすため妊婦には禁忌です。',
    essenceConnection:
      'RA系（レニン→AII→アルドステロン）の生理的流れを押さえれば、高K血症や妊婦禁忌が単独暗記ではなく因果関係で定着します。',
    createdAt: now - 5 * day,
  },
  // Pharmaceutics - Renal
  {
    id: 'q-pharm-ren-1',
    unitId: 'unit-pharm-renal',
    relatedUnitIds: ['unit-phys-acidbase'],
    format: 'single_choice',
    difficulty: 'practice',
    stem: 'アスピリン（サリチル酸：弱酸性薬物）の急性過量摂取による中毒患者に対して、腎臓からの排泄を促進する目的で炭酸水素ナトリウムを静脈内投与した。その薬物動態学的な機序として正しいのはどれか。',
    choices: [
      '尿が酸性化され、サリチル酸の分子形比率が上昇して尿細管分泌が亢進する',
      '尿がアルカリ化され、サリチル酸のイオン形比率が上昇して尿細管からの再吸収が抑制される',
      '血漿タンパク結合率が低下し、糸球体ろ過速度が10倍に増加する',
      '肝臓のグルクロン酸抱合酵素が急速に誘導される',
      'P-糖タンパク質が阻害され、胆汁排泄が促進される',
    ],
    correctIndices: [1],
    explanation:
      '炭酸水素ナトリウムにより尿をアルカリ化すると、弱酸性薬物であるサリチル酸はヘンダーソン・ハッセルバルヒ式に従いイオン形比率が著しく増大します。イオン形は脂溶性の尿細管上皮膜を単純拡散で再吸収されないため、尿中排泄が大幅に促進されます。',
    essenceConnection:
      '物理（酸塩基平衡）×生物（脂質二重膜）×薬剤（尿細管再吸収）×臨床（中毒治療）が一本につながる、薬学の本質を象徴する問題です。',
    createdAt: now - 4 * day,
  },
  {
    id: 'q-pharm-ren-2',
    unitId: 'unit-pharm-renal',
    format: 'single_choice',
    difficulty: 'theory',
    stem: '血漿タンパク非結合率 fu = 0.5、糸球体ろ過速度 GFR = 100 mL/min の患者において、ある薬物の腎クリアランス CLr が 250 mL/min であった。この薬物の腎排泄機構に関する解釈として正しいのはどれか。',
    choices: [
      '糸球体ろ過のみで排泄され、分泌も再吸収も受けていない',
      '尿細管再吸収が尿細管分泌を大きく上回っている',
      '尿細管分泌が寄与していることが明らかである',
      'この薬物は血漿タンパクと100%結合しているためろ過されない',
      '腎排泄は全く関与せず、すべて肝代謝によって消失している',
    ],
    correctIndices: [2],
    explanation:
      '糸球体ろ過によるクリアランスは fu × GFR = 0.5 × 100 = 50 mL/min です。実測の腎クリアランス CLr = 250 mL/min はこれを大きく上回っているため、糸球体ろ過に加えて能動的な「尿細管分泌」が強く寄与していることが分かります。',
    essenceConnection:
      '「ろ過の上限（fu × GFR）より速く出ていくなら、能動的に押し出している（分泌）」というシンプルな収支計算で判断できます。',
    createdAt: now - 4 * day,
  },
  // Practice - Audit
  {
    id: 'q-prac-1',
    unitId: 'unit-practice-audit',
    relatedUnitIds: ['unit-pharma-autonomic', 'unit-patho-hypertension'],
    format: 'single_choice',
    difficulty: 'practice',
    stem: '【複合実践】55歳女性。気管支喘息で吸入ステロイド薬を使用中。今回、高血圧と本態性振戦に対して新たに「プロプラノロール塩酸塩錠」が処方された。処方監査を行った薬剤師の対応として最も適切なのはどれか。',
    choices: [
      '吸入ステロイド薬を併用しているため問題なく調剤し、喘息発作に注意するよう指導する',
      '気管支喘息患者には非選択的β遮断薬が禁忌であるため、薬剤師法第24条に基づき医師へ疑義照会し処方変更を相談する',
      '自己判断でプロプラノロールを半量に減量して調剤し、事後に医師へ報告する',
      '食後に服用すれば気管支収縮は防げるため、用法を食後に変更して調剤する',
      '患者に喘息の吸入薬を一時中止するよう指導して調剤する',
    ],
    correctIndices: [1],
    explanation:
      'プロプラノロールは非選択的β遮断薬であり、β2受容体遮断により重篤な気管支喘息発作を誘発する恐れがあるため禁忌です。薬剤師法第24条に基づき必ず疑義照会を行い、他系統薬等への変更を医師と協議します。勝手に減量・変更してはいけません。',
    essenceConnection:
      '薬理（β2遮断）×病態（喘息禁忌）×法規（薬剤師法第24条）を統合し、患者の命を守る最後の砦として行動するのが実務の本質です。',
    createdAt: now - 2 * day,
  },
  {
    id: 'q-prac-2',
    unitId: 'unit-practice-audit',
    relatedUnitIds: ['unit-bio-membrane', 'unit-pharm-renal'],
    format: 'essence_check',
    difficulty: 'practice',
    stem: '【本質・複合チェック】腎機能が低下している高齢者（eGFR 28 mL/min/1.73m2）にジゴキシン（腎排泄型・P-gp基質）が継続処方されており、今回新たにベラパミル（P-gp阻害薬）が追加された。最も警戒すべきリスクと根拠の組合せはどれか。',
    choices: [
      'ジゴキシンの吸収が阻害され、心不全が悪化する',
      '腎排泄低下に加え、ベラパミルによるP-gp阻害でジゴキシン排泄低下・吸収増加が起こり、ジゴキシン中毒（不整脈・悪心・黄視症）のリスクが極めて高まる',
      'ベラパミルがCYP3A4を誘導するため、ジゴキシンの血中濃度が急減する',
      'ジゴキシンは肝代謝型のため腎機能低下の影響を受けず、安全性に問題はない',
    ],
    correctIndices: [1],
    explanation:
      'ジゴキシンは安全域が狭い腎排泄型薬物かつP-糖タンパク質の基質です。腎機能低下による蓄積リスクに加え、ベラパミルが小腸や腎尿細管のP-gpを阻害することでジゴキシンの血中濃度が著しく上昇し、致死性不整脈などのジゴキシン中毒を起こす危険があります。',
    essenceConnection:
      '生物（P-gp）＋薬剤（腎排泄・安全域）＋実務（検査値と併用薬の同時監査）が揃って初めて、重大な薬物中毒を未然に防げます。',
    createdAt: now - 2 * day,
  },
];

export const SEED_ATTEMPTS: TestAttempt[] = [
  {
    id: 'attempt-seed-1',
    mode: 'regular_exam',
    title: '1年生 後期 期末試験',
    unitIds: ['unit-phys-acidbase', 'unit-bio-membrane'],
    answers: [
      { questionId: 'q-phys-1', unitId: 'unit-phys-acidbase', subject: 'physics', selectedIndices: [4], isCorrect: true },
      { questionId: 'q-phys-2', unitId: 'unit-phys-acidbase', subject: 'physics', selectedIndices: [1], isCorrect: true },
      { questionId: 'q-bio-1', unitId: 'unit-bio-membrane', subject: 'biology', selectedIndices: [1], isCorrect: true },
      { questionId: 'q-bio-2', unitId: 'unit-bio-membrane', subject: 'biology', selectedIndices: [0, 2], isCorrect: false },
    ],
    score: 75,
    correctCount: 3,
    totalCount: 4,
    essenceReviewed: true,
    durationSec: 215,
    completedAt: now - 3 * day,
  },
  {
    id: 'attempt-seed-2',
    mode: 'regular_exam',
    title: '2年生 前期 中間試験',
    unitIds: ['unit-chem-functional', 'unit-pharm-absorption'],
    answers: [
      { questionId: 'q-chem-1', unitId: 'unit-chem-functional', subject: 'chemistry', selectedIndices: [1], isCorrect: true },
      { questionId: 'q-chem-2', unitId: 'unit-chem-functional', subject: 'chemistry', selectedIndices: [1], isCorrect: true },
      { questionId: 'q-pharm-abs-1', unitId: 'unit-pharm-absorption', subject: 'pharmaceutics', selectedIndices: [1], isCorrect: true },
      { questionId: 'q-pharm-abs-2', unitId: 'unit-pharm-absorption', subject: 'pharmaceutics', selectedIndices: [1], isCorrect: true },
    ],
    score: 100,
    correctCount: 4,
    totalCount: 4,
    essenceReviewed: true,
    durationSec: 188,
    completedAt: now - 1 * day,
  },
];
