import { KDCNoteType, KDCProperty, ParsedNoteClause, RDFNodeMeta, RDFTriple } from '../engine/rdfEngine';

export interface Table1NoteRow {
  noteType: KDCNoteType | 'Other';
  koreanLabel: string;
  percentage: number;
  estimatedCount: number;
  mappedProperty: KDCProperty | 'Mixed';
  scope: 'internal' | 'external';
  summary: string;
}

export const TABLE_1_NOTE_DISTRIBUTION: Table1NoteRow[] = [
  {
    noteType: 'Inclusion',
    koreanLabel: '포함주 (Inclusion)',
    percentage: 41.05,
    estimatedCount: 4128,
    mappedProperty: 'in:hasRelation',
    scope: 'internal',
    summary: 'Lists subordinate topics or emerging subjects included within a KDC class without standalone numbers.',
  },
  {
    noteType: 'SeeReference',
    koreanLabel: '참조주 (See / See Also)',
    percentage: 24.22,
    estimatedCount: 2436,
    mappedProperty: 'in:hasRelation',
    scope: 'internal',
    summary: 'Cross-references related classes across the main 000–999 classification schedules.',
  },
  {
    noteType: 'Example',
    koreanLabel: '예시주 (Example)',
    percentage: 8.13,
    estimatedCount: 818,
    mappedProperty: 'in:hasRelation',
    scope: 'internal',
    summary: 'Provides concrete representative topics or sample works belonging to the class.',
  },
  {
    noteType: 'FormerHeading',
    koreanLabel: '구명칭주 (Former Heading)',
    percentage: 7.26,
    estimatedCount: 730,
    mappedProperty: 'in:hasValidity',
    scope: 'internal',
    summary: 'Records legacy class headings from prior KDC editions to preserve historical continuity.',
  },
  {
    noteType: 'Relocation',
    koreanLabel: '이관주 (Relocation)',
    percentage: 4.0,
    estimatedCount: 402,
    mappedProperty: 'in:hasValidity',
    scope: 'internal',
    summary: 'Documents subjects moved to or from another KDC number in the 6th edition.',
  },
  {
    noteType: 'UseTable',
    koreanLabel: '보조표 사용주 (Use Table)',
    percentage: 3.2,
    estimatedCount: 322,
    mappedProperty: 'ex:useTable',
    scope: 'external',
    summary: 'Instructs classifiers to append notation from Standard Subdivision, Geographic, or Language tables.',
  },
  {
    noteType: 'Definition',
    koreanLabel: '정의주 (Definition)',
    percentage: 2.75,
    estimatedCount: 277,
    mappedProperty: 'in:hasDefinition',
    scope: 'internal',
    summary: 'Establishes the formal conceptual boundary and meaning of a KDC class.',
  },
  {
    noteType: 'Subdivision',
    koreanLabel: '세분주 (Subdivision)',
    percentage: 2.44,
    estimatedCount: 245,
    mappedProperty: 'in:hasInstruction',
    scope: 'internal',
    summary: 'Specifies structural subdivision rules and facet ordering within a class.',
  },
  {
    noteType: 'ClassElsewhere',
    koreanLabel: '타분류처주 (Class Elsewhere)',
    percentage: 2.41,
    estimatedCount: 242,
    mappedProperty: 'in:hasInstruction',
    scope: 'internal',
    summary: 'Redirects special aspects or overlapping subjects away from the current class to another schedule.',
  },
  {
    noteType: 'ClassHere',
    koreanLabel: '분류지정주 (Class Here)',
    percentage: 2.16,
    estimatedCount: 217,
    mappedProperty: 'in:hasRelation',
    scope: 'internal',
    summary: 'Explicitly anchors interdisciplinary or comprehensive works in the specified class.',
  },
  {
    noteType: 'Option',
    koreanLabel: '선택주 (Option)',
    percentage: 1.7,
    estimatedCount: 171,
    mappedProperty: 'ex:hasAlternative',
    scope: 'external',
    summary: 'Offers institutional classification alternatives or external schedule alignment (e.g., DDC).',
  },
  {
    noteType: 'Other',
    koreanLabel: '기타 주기 (Discontinued / General)',
    percentage: 0.68,
    estimatedCount: 68,
    mappedProperty: 'in:hasValidity',
    scope: 'internal',
    summary: 'Remaining editorial annotations including discontinued numbers and general scope notes.',
  },
];

export interface Table2PropertySpec {
  property: KDCProperty;
  scope: 'internal' | 'external';
  domain: string;
  range: string;
  mappedNoteTypes: string[];
  description: string;
  exampleTriple: string;
}

export const TABLE_2_PROPERTIES: Table2PropertySpec[] = [
  {
    property: 'in:hasDefinition',
    scope: 'internal',
    domain: 'kdc:Class',
    range: 'xsd:string / rdfs:Literal',
    mappedNoteTypes: ['Definition', 'Scope Note'],
    description: 'Captures the formal semantic definition and conceptual boundary of a KDC schedule class.',
    exampleTriple: 'kdc:026 in:hasDefinition "General libraries"@en .',
  },
  {
    property: 'in:hasRelation',
    scope: 'internal',
    domain: 'kdc:Class',
    range: 'kdc:Class | rdfs:Literal',
    mappedNoteTypes: ['Inclusion', 'ClassHere', 'Example', 'SeeReference'],
    description: 'Links included subtopics, representative examples, and internal cross-references across 000–999.',
    exampleTriple: 'kdc:026 in:hasRelation "Includes management, administration, history, reports, statistics, and handbooks"@en .',
  },
  {
    property: 'in:hasInstruction',
    scope: 'internal',
    domain: 'kdc:Class',
    range: 'rdfs:Literal | kdc:Class',
    mappedNoteTypes: ['ClassElsewhere', 'Subdivision', 'Special Instruction'],
    description: 'Encodes operational classification directives that override naive keyword matching (e.g., ClassElsewhere).',
    exampleTriple: 'kdc:026 in:hasInstruction "Class special activities, functions, and characteristics of specific libraries with the subject"@en .',
  },
  {
    property: 'in:hasValidity',
    scope: 'internal',
    domain: 'kdc:Class',
    range: 'rdfs:Literal | kdc:Class',
    mappedNoteTypes: ['FormerHeading', 'Relocation', 'Discontinued'],
    description: 'Tracks edition-level lifecycle changes, relocated topics, and historical class headings.',
    exampleTriple: 'kdc:020 in:hasValidity "Former heading: Library Science (도서관학) prior to KDC 5th/6th ed."@en .',
  },
  {
    property: 'ex:isSynthesizedBy',
    scope: 'external',
    domain: 'kdc:Class',
    range: 'kdc:Class | table:SynthesisRule',
    mappedNoteTypes: ['Number Building', 'Add-to Instructions'],
    description: 'Represents faceted number synthesis combining a base KDC number with another schedule domain.',
    exampleTriple: 'kdc:027.66 ex:isSynthesizedBy kdc:610 .',
  },
  {
    property: 'ex:useTable',
    scope: 'external',
    domain: 'kdc:Class',
    range: 'table:AuxiliaryTable',
    mappedNoteTypes: ['UseTable', 'Standard Subdivision'],
    description: 'Connects a main schedule class to external KDC auxiliary tables (Standard Subdivision, Geographic, Language).',
    exampleTriple: 'kdc:026 ex:useTable table:StandardSubdivision .',
  },
  {
    property: 'ex:hasAlternative',
    scope: 'external',
    domain: 'kdc:Class',
    range: 'ddc:Class | rdfs:Literal',
    mappedNoteTypes: ['Option', 'External Mapping'],
    description: 'Links optional local library arrangements or external classification standards such as DDC.',
    exampleTriple: 'kdc:027 ex:hasAlternative ddc:027 .',
  },
];

export interface PipelinePreset {
  id: string;
  kdcCode: string;
  titleKo: string;
  titleEn: string;
  badgeNote: string;
  rawTextBlock: string;
  clauses: Omit<ParsedNoteClause, 'id' | 'objectId'>[];
}

export const PIPELINE_PRESETS: PipelinePreset[] = [
  {
    id: 'preset-026',
    kdcCode: '026',
    titleKo: '일반 도서관',
    titleEn: 'General Libraries',
    badgeNote: 'Paper Figure 2 Canonical Example',
    rawTextBlock: `026 일반 도서관 (General Libraries)
[정의] 일반 도서관 — 특정 주제나 이용자층에 국한되지 않는 일반 도서관.
[포함] 관리, 행정, 역사, 보고서, 통계, 핸드북 포함.
[특수지시/타분류처] 특정도서관의 특수활동, 기능, 특성은 해당 주제와 함께 분류하라.
[보조표] 표준구분표 사용 (026.01–026.09).`,
    clauses: [
      {
        rawTextKo: '일반 도서관 (특정 주제나 계층에 국한되지 않는 종합 도서관)',
        rawTextEn: 'General libraries (comprehensive libraries not limited to a single subject)',
        noteType: 'Definition',
        scope: 'internal',
        property: 'in:hasDefinition',
        objectLabelKo: '일반 도서관 정의',
        objectLabelEn: 'General libraries not limited to a specific subject or user group',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '관리, 행정, 역사, 보고서, 통계, 핸드북 포함',
        rawTextEn: 'Includes management, administration, history, reports, statistics, and handbooks',
        noteType: 'Inclusion',
        scope: 'internal',
        property: 'in:hasRelation',
        objectLabelKo: '포함: 관리, 행정, 역사, 보고서, 통계, 핸드북',
        objectLabelEn: 'Includes management, administration, history, reports, statistics, and handbooks',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '특정도서관의 특수활동, 기능, 특성은 해당 주제와 함께 분류',
        rawTextEn: 'Class special activities, functions, and characteristics of specific libraries with the subject',
        noteType: 'ClassElsewhere',
        scope: 'internal',
        property: 'in:hasInstruction',
        objectLabelKo: '지시: 특정도서관 특수활동·기능은 해당 주제와 분류',
        objectLabelEn: 'Class special activities, functions, and characteristics of specific libraries with the subject',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '표준구분표 사용 (Standard Subdivision)',
        rawTextEn: 'Use Standard Subdivision Table',
        noteType: 'UseTable',
        scope: 'external',
        property: 'ex:useTable',
        objectLabelKo: '표준구분표 (Standard Subdivision)',
        objectLabelEn: 'table:StandardSubdivision',
        objectIsLiteral: false,
      },
    ],
  },
  {
    id: 'preset-020',
    kdcCode: '020',
    titleKo: '문헌정보학',
    titleEn: 'Library & Information Science',
    badgeNote: 'Schedule Root Class',
    rawTextBlock: `020 문헌정보학 (Library & Information Science)
[정의] 도서관학 및 정보의 수집·조직·축적·검색·유통에 관한 학문.
[구명칭] 구명칭: 도서관학 (KDC 4판 이전).
[포함] 정보 검색 시스템, 디지털 리포지터리, 문헌정보학 이론 포함.
[조합] 전산학(004) 및 지역구분표와 연계 합성 가능.`,
    clauses: [
      {
        rawTextKo: '도서관학 및 정보의 조직·검색·유통에 관한 학문',
        rawTextEn: 'Science of libraries and organization, retrieval, and dissemination of information',
        noteType: 'Definition',
        scope: 'internal',
        property: 'in:hasDefinition',
        objectLabelKo: '문헌정보학 정의',
        objectLabelEn: 'Science of libraries and organization, retrieval, and dissemination of information',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '구명칭: 도서관학 (Library Science)',
        rawTextEn: 'Former heading: Library Science (prior to KDC 5th edition)',
        noteType: 'FormerHeading',
        scope: 'internal',
        property: 'in:hasValidity',
        objectLabelKo: '구명칭: 도서관학',
        objectLabelEn: 'Former heading: Library Science (prior to KDC 5th edition)',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '정보 검색 시스템, 디지털 리포지터리, 정보이론 포함',
        rawTextEn: 'Includes information retrieval systems, digital repositories, and information theory',
        noteType: 'Inclusion',
        scope: 'internal',
        property: 'in:hasRelation',
        objectLabelKo: '포함: 정보검색·디지털 리포지터리',
        objectLabelEn: 'Includes information retrieval systems, digital repositories, and information theory',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '지역구분표 적용 가능',
        rawTextEn: 'Use Geographic Table for regional library surveys',
        noteType: 'UseTable',
        scope: 'external',
        property: 'ex:useTable',
        objectLabelKo: '지역구분표 (Geographic Table)',
        objectLabelEn: 'table:GeographicTable',
        objectIsLiteral: false,
      },
    ],
  },
  {
    id: 'preset-025',
    kdcCode: '025',
    titleKo: '도서관 관리 및 운영',
    titleEn: 'Library Operations & Management',
    badgeNote: 'Functional Operations Schedule',
    rawTextBlock: `025 도서관 관리 및 운영 (Library Operations & Management)
[정의] 도서관 자료의 수서, 목록, 분류, 열람, 보존 등 실무 운영 전반.
[포함] 수서, 목록법(025.3), 분류법, 참고봉사, 장서관리 포함.
[지시] 특정 도서관 유형이더라도 기술적 목록·분류 업무는 025에 분류하라.
[보조표] 표준구분표 사용.`,
    clauses: [
      {
        rawTextKo: '도서관 자료의 수서, 목록, 분류, 열람 등 실무 운영',
        rawTextEn: 'Technical and operational processes of libraries including acquisition, cataloging, and circulation',
        noteType: 'Definition',
        scope: 'internal',
        property: 'in:hasDefinition',
        objectLabelKo: '도서관 실무 운영 정의',
        objectLabelEn: 'Technical and operational processes including acquisition, cataloging, and circulation',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '수서, 목록법(025.3), 분류법, 참고봉사, 장서개발 포함',
        rawTextEn: 'Includes acquisitions, cataloging (025.3), classification, and reference services',
        noteType: 'Inclusion',
        scope: 'internal',
        property: 'in:hasRelation',
        objectLabelKo: '포함: 수서·목록·분류·참고봉사',
        objectLabelEn: 'Includes acquisitions, cataloging (025.3), classification, and reference services',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '도서관 유형과 무관하게 목록·분류 기술업무는 025에 분류',
        rawTextEn: 'Class technical cataloging and classification workflows here regardless of library type',
        noteType: 'ClassHere',
        scope: 'internal',
        property: 'in:hasInstruction',
        objectLabelKo: '지시: 목록·분류 기술업무는 025에 우선 분류',
        objectLabelEn: 'Class technical cataloging and classification workflows here regardless of library type',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '표준구분표 사용',
        rawTextEn: 'Use Standard Subdivision Table',
        noteType: 'UseTable',
        scope: 'external',
        property: 'ex:useTable',
        objectLabelKo: '표준구분표 (Standard Subdivision)',
        objectLabelEn: 'table:StandardSubdivision',
        objectIsLiteral: false,
      },
    ],
  },
  {
    id: 'preset-027',
    kdcCode: '027',
    titleKo: '특정 도서관',
    titleEn: 'Specific Libraries',
    badgeNote: 'Institutional Schedule',
    rawTextBlock: `027 특정 도서관 (Specific Libraries)
[정의] 특정 주제, 기관, 이용자 집단을 위해 설립된 도서관 (대학, 학교, 병원, 전문 도서관).
[포함] 국립도서관, 대학도서관, 학교도서관, 전문·병원도서관(027.66) 포함.
[타분류처] 도서관 목록·분류 등 기술적 실무는 025로 분류하라.
[선택] DDC 027과 대조 참조 가능.`,
    clauses: [
      {
        rawTextKo: '특정 기관, 주제, 이용자 집단을 위해 설립된 도서관',
        rawTextEn: 'Libraries established for specific institutions, subjects, or user groups',
        noteType: 'Definition',
        scope: 'internal',
        property: 'in:hasDefinition',
        objectLabelKo: '특정 도서관 정의',
        objectLabelEn: 'Libraries established for specific institutions, subjects, or user groups',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '대학도서관, 학교도서관, 정부도서관, 병원·의학도서관(027.66) 포함',
        rawTextEn: 'Includes academic libraries, school libraries, government, and hospital libraries (027.66)',
        noteType: 'Inclusion',
        scope: 'internal',
        property: 'in:hasRelation',
        objectLabelKo: '포함: 대학·학교·병원도서관',
        objectLabelEn: 'Includes academic, school, government, and hospital libraries (027.66)',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '수서·목록·열람 등 도서관 기술업무는 025에 분류하라',
        rawTextEn: 'Class specific technical functions such as acquisition, cataloging, and circulation in 025 regardless of library type',
        noteType: 'ClassElsewhere',
        scope: 'internal',
        property: 'in:hasInstruction',
        objectLabelKo: '타분류처: 기술업무는 025로 분류',
        objectLabelEn: 'Class specific technical functions such as cataloging and circulation in 025 regardless of library type',
        objectIsLiteral: true,
      },
      {
        rawTextKo: '선택: DDC 027 일반도서관 배열과 비교 참조',
        rawTextEn: 'Alternative cross-mapping to DDC 027 General Libraries',
        noteType: 'Option',
        scope: 'external',
        property: 'ex:hasAlternative',
        objectLabelKo: 'DDC 027 대조 참조',
        objectLabelEn: 'ddc:027',
        objectIsLiteral: false,
      },
    ],
  },
];

export const INITIAL_KDC_NODES: RDFNodeMeta[] = [
  // KDC Classes (Amber)
  {
    id: 'kdc:020',
    kind: 'kdc_class',
    kdcCode: '020',
    labelKo: '문헌정보학',
    labelEn: 'Library & Information Science',
    description: 'Root class for library science, information retrieval, and bibliographic organization.',
  },
  {
    id: 'kdc:025',
    kind: 'kdc_class',
    kdcCode: '025',
    labelKo: '도서관 관리 및 운영',
    labelEn: 'Library Operations & Management',
    description: 'Functional library workflows: acquisitions, cataloging, classification, and circulation.',
  },
  {
    id: 'kdc:025.3',
    kind: 'kdc_class',
    kdcCode: '025.3',
    labelKo: '도서 목록 및 분류법',
    labelEn: 'Cataloging & Classification',
    description: 'Bibliographic standards, MARC metadata, cataloging rules, and subject indexing.',
  },
  {
    id: 'kdc:026',
    kind: 'kdc_class',
    kdcCode: '026',
    labelKo: '일반 도서관',
    labelEn: 'General Libraries',
    description: 'Paper Figure 2 core class: general & public libraries, administration, reports, and statistics.',
  },
  {
    id: 'kdc:027',
    kind: 'kdc_class',
    kdcCode: '027',
    labelKo: '특정 도서관',
    labelEn: 'Specific Libraries',
    description: 'Specialized, academic, school, government, and institutional libraries.',
  },
  {
    id: 'kdc:027.66',
    kind: 'kdc_class',
    kdcCode: '027.66',
    labelKo: '병원 및 의학 도서관',
    labelEn: 'Hospital & Medical Libraries',
    description: 'Specialized medical and hospital library operations synthesized with Medicine (610).',
  },
  {
    id: 'kdc:004',
    kind: 'kdc_class',
    kdcCode: '004',
    labelKo: '전산학',
    labelEn: 'Computer Science',
    description: 'Computing infrastructure, databases, and automated indexing systems.',
  },
  {
    id: 'kdc:610',
    kind: 'kdc_class',
    kdcCode: '610',
    labelKo: '의학',
    labelEn: 'Medicine',
    description: 'Medical and clinical sciences schedule used in institutional library synthesis.',
  },

  // Internal Rule Literals (Emerald)
  {
    id: 'lit:026_def',
    kind: 'internal_literal',
    labelKo: '일반 도서관 정의',
    labelEn: 'General libraries not limited to a specific subject or user group',
    description: 'in:hasDefinition for 026',
  },
  {
    id: 'lit:026_inc',
    kind: 'internal_literal',
    labelKo: '포함: 관리, 행정, 역사, 보고서, 통계, 핸드북',
    labelEn: 'Includes management, administration, history, reports, statistics, and handbooks',
    description: 'in:hasRelation (Inclusion) for 026',
  },
  {
    id: 'lit:026_inst',
    kind: 'internal_literal',
    labelKo: '지시: 특정도서관 특수활동은 해당 주제와 분류',
    labelEn: 'Class special activities, functions, and characteristics of specific libraries with the subject',
    description: 'in:hasInstruction (ClassElsewhere) for 026',
  },
  {
    id: 'lit:020_val',
    kind: 'internal_literal',
    labelKo: '구명칭: 도서관학 (KDC 4판 이전)',
    labelEn: 'Former heading: Library Science (prior to KDC 5th edition)',
    description: 'in:hasValidity (FormerHeading) for 020',
  },
  {
    id: 'lit:025_inc',
    kind: 'internal_literal',
    labelKo: '포함: 수서, 목록, 분류, 참고봉사',
    labelEn: 'Includes acquisitions, cataloging, classification, and reference services',
    description: 'in:hasRelation for 025',
  },
  {
    id: 'lit:0253_def',
    kind: 'internal_literal',
    labelKo: '목록법·분류기준 정의',
    labelEn: 'Descriptive cataloging, bibliographic metadata standards, and classification rules',
    description: 'in:hasDefinition for 025.3',
  },
  {
    id: 'lit:027_inst',
    kind: 'internal_literal',
    labelKo: '타분류처: 기술업무는 025로 분류',
    labelEn: 'Class specific technical functions such as cataloging and circulation in 025 regardless of library type',
    description: 'in:hasInstruction (ClassElsewhere) for 027',
  },
  {
    id: 'lit:02766_def',
    kind: 'internal_literal',
    labelKo: '병원·의료기관 부속 도서관',
    labelEn: 'Libraries serving hospitals, clinical staff, and medical research institutions',
    description: 'in:hasDefinition for 027.66',
  },

  // External Auxiliary Tables & Standards (Indigo)
  {
    id: 'table:StandardSubdivision',
    kind: 'external_resource',
    labelKo: '표준구분표',
    labelEn: 'Standard Subdivision Table',
    description: 'KDC Auxiliary Table 1 (-01 Philosophy, -02 Handbooks, -021 Statistics, -06 Organizations)',
  },
  {
    id: 'table:GeographicTable',
    kind: 'external_resource',
    labelKo: '지역구분표',
    labelEn: 'Geographic Table',
    description: 'KDC Auxiliary Table 2 for regional/national divisions',
  },
  {
    id: 'ddc:027',
    kind: 'external_resource',
    labelKo: 'DDC 027 대조',
    labelEn: 'DDC 027 General Libraries',
    description: 'Dewey Decimal Classification external alignment node',
  },
];

export const INITIAL_KDC_TRIPLES: RDFTriple[] = [
  // Taxonomy hierarchy
  {
    id: 't1',
    subject: 'kdc:025',
    predicate: 'rdfs:subClassOf',
    object: 'kdc:020',
    objectIsLiteral: false,
    scope: 'taxonomy',
    noteType: 'Hierarchy',
  },
  {
    id: 't2',
    subject: 'kdc:025.3',
    predicate: 'rdfs:subClassOf',
    object: 'kdc:025',
    objectIsLiteral: false,
    scope: 'taxonomy',
    noteType: 'Hierarchy',
  },
  {
    id: 't3',
    subject: 'kdc:026',
    predicate: 'rdfs:subClassOf',
    object: 'kdc:020',
    objectIsLiteral: false,
    scope: 'taxonomy',
    noteType: 'Hierarchy',
  },
  {
    id: 't4',
    subject: 'kdc:027',
    predicate: 'rdfs:subClassOf',
    object: 'kdc:020',
    objectIsLiteral: false,
    scope: 'taxonomy',
    noteType: 'Hierarchy',
  },
  {
    id: 't5',
    subject: 'kdc:027.66',
    predicate: 'rdfs:subClassOf',
    object: 'kdc:027',
    objectIsLiteral: false,
    scope: 'taxonomy',
    noteType: 'Hierarchy',
  },

  // 026 일반 도서관 (Figure 2 Core)
  {
    id: 't6',
    subject: 'kdc:026',
    predicate: 'in:hasDefinition',
    object: 'lit:026_def',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'Definition',
  },
  {
    id: 't7',
    subject: 'kdc:026',
    predicate: 'in:hasRelation',
    object: 'lit:026_inc',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'Inclusion',
  },
  {
    id: 't8',
    subject: 'kdc:026',
    predicate: 'in:hasInstruction',
    object: 'lit:026_inst',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'ClassElsewhere',
  },
  {
    id: 't9',
    subject: 'kdc:026',
    predicate: 'ex:useTable',
    object: 'table:StandardSubdivision',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'UseTable',
  },
  {
    id: 't10',
    subject: 'kdc:026',
    predicate: 'ex:useTable',
    object: 'table:GeographicTable',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'UseTable',
  },

  // 020 문헌정보학
  {
    id: 't11',
    subject: 'kdc:020',
    predicate: 'in:hasValidity',
    object: 'lit:020_val',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'FormerHeading',
  },
  {
    id: 't12',
    subject: 'kdc:020',
    predicate: 'ex:isSynthesizedBy',
    object: 'kdc:004',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'Subdivision',
  },
  {
    id: 't13',
    subject: 'kdc:020',
    predicate: 'ex:useTable',
    object: 'table:GeographicTable',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'UseTable',
  },

  // 025 & 025.3
  {
    id: 't14',
    subject: 'kdc:025',
    predicate: 'in:hasRelation',
    object: 'lit:025_inc',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'Inclusion',
  },
  {
    id: 't15',
    subject: 'kdc:025',
    predicate: 'ex:useTable',
    object: 'table:StandardSubdivision',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'UseTable',
  },
  {
    id: 't16',
    subject: 'kdc:025.3',
    predicate: 'in:hasDefinition',
    object: 'lit:0253_def',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'Definition',
  },

  // 027 & 027.66
  {
    id: 't17',
    subject: 'kdc:027',
    predicate: 'in:hasInstruction',
    object: 'lit:027_inst',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'ClassElsewhere',
  },
  {
    id: 't18',
    subject: 'kdc:027',
    predicate: 'ex:hasAlternative',
    object: 'ddc:027',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'Option',
  },
  {
    id: 't19',
    subject: 'kdc:027.66',
    predicate: 'in:hasDefinition',
    object: 'lit:02766_def',
    objectIsLiteral: true,
    scope: 'internal',
    noteType: 'Definition',
  },
  {
    id: 't20',
    subject: 'kdc:027.66',
    predicate: 'ex:isSynthesizedBy',
    object: 'kdc:610',
    objectIsLiteral: false,
    scope: 'external',
    noteType: 'Subdivision',
  },
];

export interface ClassifierPreset {
  id: string;
  label: string;
  title: string;
  description: string;
  highlightNote: string;
}

export const CLASSIFIER_PRESETS: ClassifierPreset[] = [
  {
    id: 'clf-public-handbook',
    label: 'Public Library Handbook & Statistics',
    title: 'Handbook of Public Library Administration & Annual Statistics',
    description:
      'Comprehensive operational guide covering municipal general library administration, organizational reports, annual statistical tables, and staff governance.',
    highlightNote: 'Tests Inclusion note + Standard Subdivision (-021 / -02) synthesis on 026.',
  },
  {
    id: 'clf-hospital-ops',
    label: 'Hospital & Medical Library Operations',
    title: 'Hospital & Medical Library Operations',
    description:
      'Clinical information service workflows, special activities, and institutional characteristics for hospital medical libraries supporting physicians and nursing staff.',
    highlightNote: 'Tests in:hasInstruction ClassElsewhere redirection from 026 -> 027.66 + 610.',
  },
  {
    id: 'clf-cataloging-academic',
    label: 'Cataloging Standards in Academic Libraries',
    title: 'Cataloging Standards in Academic Libraries',
    description:
      'MARC21 bibliographic cataloging rules, descriptive metadata encoding, and subject classification procedures practiced in university and college libraries.',
    highlightNote: 'Tests in:hasInstruction redirection from 027 (library type) -> 025.3 (cataloging).',
  },
  {
    id: 'clf-digital-repo',
    label: 'Digital Repository & Retrieval Systems',
    title: 'Digital Repository Metadata & Information Retrieval Systems',
    description:
      'Architecture of semantic search engines, digital library repositories, and automated bibliographic indexing across academic collections.',
    highlightNote: 'Tests in:hasValidity (FormerHeading evolution) + ex:isSynthesizedBy (020 + 004).',
  },
];
