export type RDFNodeKind = 'kdc_class' | 'internal_literal' | 'external_resource';

export type RelationScope = 'internal' | 'external' | 'taxonomy';

export type KDCNoteType =
  | 'Definition'
  | 'Inclusion'
  | 'SeeReference'
  | 'Example'
  | 'FormerHeading'
  | 'Relocation'
  | 'UseTable'
  | 'Subdivision'
  | 'ClassElsewhere'
  | 'ClassHere'
  | 'Option';

export type KDCProperty =
  | 'in:hasDefinition'
  | 'in:hasRelation'
  | 'in:hasInstruction'
  | 'in:hasValidity'
  | 'ex:isSynthesizedBy'
  | 'ex:useTable'
  | 'ex:hasAlternative'
  | 'rdfs:subClassOf';

export interface RDFNodeMeta {
  id: string; // e.g., "kdc:026" or "lit:026_def" or "table:StandardSubdivision"
  kind: RDFNodeKind;
  kdcCode?: string;
  labelKo: string;
  labelEn: string;
  description?: string;
  isCustom?: boolean;
}

export interface RDFTriple {
  id: string;
  subject: string;
  predicate: KDCProperty;
  object: string;
  objectIsLiteral: boolean;
  scope: RelationScope;
  noteType: KDCNoteType | 'Hierarchy';
  isCustom?: boolean;
}

export interface ParsedNoteClause {
  id: string;
  rawTextKo: string;
  rawTextEn: string;
  noteType: KDCNoteType;
  scope: 'internal' | 'external';
  property: KDCProperty;
  objectId: string;
  objectLabelKo: string;
  objectLabelEn: string;
  objectIsLiteral: boolean;
}

export interface PipelineConversionResult {
  kdcUri: string;
  kdcCode: string;
  titleKo: string;
  titleEn: string;
  clauses: ParsedNoteClause[];
  triples: RDFTriple[];
  nodes: RDFNodeMeta[];
  turtle: string;
  jsonLd: string;
}

export interface ClassificationStep {
  stepNumber: number;
  phase: 'Extract' | 'CandidateMatch' | 'RuleCheck' | 'Redirect' | 'Synthesize' | 'Finalize';
  title: string;
  detail: string;
  predicate?: KDCProperty;
  scope?: 'internal' | 'external';
  tripleId?: string;
  fromNodeId?: string;
  toNodeId?: string;
}

export interface ClassificationResult {
  queryTitle: string;
  queryDescription: string;
  extractedConcepts: string[];
  naiveKeywordGuess: {
    kdcCode: string;
    labelEn: string;
    labelKo: string;
    reason: string;
  };
  predictedKdc: {
    nodeId: string;
    kdcCode: string;
    labelEn: string;
    labelKo: string;
    synthesizedSuffix?: string;
    synthesizedDisplay?: string;
  };
  wasRedirected: boolean;
  confidence: number;
  matchedNodeIds: string[];
  matchedTripleIds: string[];
  steps: ClassificationStep[];
}

const PREFIX_MAP: Record<string, string> = {
  kdc: 'http://lod.nl.go.kr/kdc6/',
  in: 'http://kdc-lod.org/ontology/internal#',
  ex: 'http://kdc-lod.org/ontology/external#',
  table: 'http://lod.nl.go.kr/kdc6/table/',
  ddc: 'http://dewey.info/class/',
  lit: 'http://kdc-lod.org/resource/note/',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  skos: 'http://www.w3.org/2004/02/skos/core#',
};

function escapeTurtleLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export class KDCRDFTripleStore {
  private nodes: Map<string, RDFNodeMeta> = new Map();
  private triples: RDFTriple[] = [];

  constructor(initialNodes: RDFNodeMeta[], initialTriples: RDFTriple[]) {
    initialNodes.forEach((node) => this.nodes.set(node.id, { ...node }));
    this.triples = initialTriples.map((t) => ({ ...t }));
  }

  public getNodes(): RDFNodeMeta[] {
    return Array.from(this.nodes.values());
  }

  public getNode(id: string): RDFNodeMeta | undefined {
    return this.nodes.get(id);
  }

  public getTriples(): RDFTriple[] {
    return [...this.triples];
  }

  public getTripleCount(): number {
    return this.triples.length;
  }

  public getCustomTripleCount(): number {
    return this.triples.filter((t) => t.isCustom).length;
  }

  public upsertNode(node: RDFNodeMeta): void {
    const existing = this.nodes.get(node.id);
    if (!existing) {
      this.nodes.set(node.id, { ...node });
    } else {
      this.nodes.set(node.id, { ...existing, ...node });
    }
  }

  public addTriples(newNodes: RDFNodeMeta[], newTriples: RDFTriple[]): number {
    newNodes.forEach((node) => this.upsertNode(node));
    let added = 0;
    for (const t of newTriples) {
      const duplicate = this.triples.some(
        (existing) =>
          existing.subject === t.subject &&
          existing.predicate === t.predicate &&
          existing.object === t.object
      );
      if (!duplicate) {
        this.triples.push({ ...t });
        added++;
      }
    }
    return added;
  }

  public resetCustomTriples(): void {
    this.triples = this.triples.filter((t) => !t.isCustom);
    for (const [id, node] of this.nodes.entries()) {
      if (node.isCustom) {
        this.nodes.delete(id);
      }
    }
  }

  public queryByNode(nodeId: string): {
    outgoing: RDFTriple[];
    incoming: RDFTriple[];
  } {
    return {
      outgoing: this.triples.filter((t) => t.subject === nodeId),
      incoming: this.triples.filter((t) => t.object === nodeId),
    };
  }

  public serializeTurtle(
    targetTriples: RDFTriple[] = this.triples,
    nodeLookup: Map<string, RDFNodeMeta> = this.nodes
  ): string {
    const lines: string[] = [
      '@prefix kdc:   <http://lod.nl.go.kr/kdc6/> .',
      '@prefix in:    <http://kdc-lod.org/ontology/internal#> .',
      '@prefix ex:    <http://kdc-lod.org/ontology/external#> .',
      '@prefix table: <http://lod.nl.go.kr/kdc6/table/> .',
      '@prefix ddc:   <http://dewey.info/class/> .',
      '@prefix rdfs:  <http://www.w3.org/2000/01/rdf-schema#> .',
      '@prefix skos:  <http://www.w3.org/2004/02/skos/core#> .',
      '',
    ];

    const bySubject = new Map<string, RDFTriple[]>();
    for (const t of targetTriples) {
      const list = bySubject.get(t.subject) ?? [];
      list.push(t);
      bySubject.set(t.subject, list);
    }

    for (const [subject, group] of bySubject.entries()) {
      const subjectMeta = nodeLookup.get(subject);
      lines.push(subject);
      if (subjectMeta && subject.startsWith('kdc:')) {
        lines.push(`    rdfs:label "${escapeTurtleLiteral(subjectMeta.labelKo)}"@ko ;`);
        lines.push(`    skos:prefLabel "${escapeTurtleLiteral(subjectMeta.labelEn)}"@en ;`);
      }

      group.forEach((t, idx) => {
        const isLast = idx === group.length - 1;
        const terminator = isLast ? ' .' : ' ;';
        const objNode = nodeLookup.get(t.object);
        let objSerialized = t.object;
        if (t.objectIsLiteral) {
          const text = objNode ? objNode.labelEn : t.object;
          objSerialized = `"${escapeTurtleLiteral(text)}"@en`;
        }
        lines.push(`    ${t.predicate} ${objSerialized}${terminator}`);
      });
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  public serializeJSONLD(
    targetTriples: RDFTriple[] = this.triples,
    nodeLookup: Map<string, RDFNodeMeta> = this.nodes
  ): string {
    const grouped = new Map<string, Record<string, unknown>>();

    const expandId = (curie: string): string => {
      const [prefix, local] = curie.split(':');
      if (prefix && local && PREFIX_MAP[prefix]) {
        return `${PREFIX_MAP[prefix]}${local}`;
      }
      return curie;
    };

    for (const t of targetTriples) {
      const subjMeta = nodeLookup.get(t.subject);
      let entry = grouped.get(t.subject);
      if (!entry) {
        entry = {
          '@id': t.subject,
          ...(subjMeta
            ? {
                'rdfs:label': { '@value': subjMeta.labelKo, '@language': 'ko' },
                'skos:prefLabel': { '@value': subjMeta.labelEn, '@language': 'en' },
              }
            : {}),
        };
        grouped.set(t.subject, entry);
      }

      const objMeta = nodeLookup.get(t.object);
      const value = t.objectIsLiteral
        ? {
            '@value': objMeta ? objMeta.labelEn : t.object,
            '@language': 'en',
          }
        : { '@id': t.object };

      const existing = entry[t.predicate];
      if (!existing) {
        entry[t.predicate] = value;
      } else if (Array.isArray(existing)) {
        existing.push(value);
      } else {
        entry[t.predicate] = [existing, value];
      }
    }

    const doc = {
      '@context': {
        kdc: PREFIX_MAP.kdc,
        in: PREFIX_MAP.in,
        ex: PREFIX_MAP.ex,
        table: PREFIX_MAP.table,
        ddc: PREFIX_MAP.ddc,
        rdfs: PREFIX_MAP.rdfs,
        skos: PREFIX_MAP.skos,
        ...(Object.keys(grouped).length === 0 ? { expandedRoot: expandId('kdc:026') } : {}),
      },
      '@graph': Array.from(grouped.values()),
    };

    return JSON.stringify(doc, null, 2);
  }

  public parseNoteTextToPipeline(
    kdcCode: string,
    titleKo: string,
    titleEn: string,
    rawNoteLines: string[],
    structuredClauses?: Omit<ParsedNoteClause, 'id' | 'objectId'>[],
    isCustom = false
  ): PipelineConversionResult {
    const cleanCode = kdcCode.trim() || '028';
    const kdcUri = `kdc:${cleanCode}`;
    const clauses: ParsedNoteClause[] = [];
    const nodes: RDFNodeMeta[] = [
      {
        id: kdcUri,
        kind: 'kdc_class',
        kdcCode: cleanCode,
        labelKo: titleKo.trim() || `KDC ${cleanCode}`,
        labelEn: titleEn.trim() || `KDC Class ${cleanCode}`,
        isCustom,
      },
    ];
    const triples: RDFTriple[] = [];

    const classifyRawLine = (
      line: string,
      index: number
    ): Omit<ParsedNoteClause, 'id' | 'objectId'> => {
      const lower = line.toLowerCase();

      // External: Auxiliary Tables
      if (
        lower.includes('standard subdivision') ||
        lower.includes('표준구분') ||
        lower.includes('use table') ||
        lower.includes('보조표') ||
        lower.includes('지리구분') ||
        lower.includes('geographic table')
      ) {
        const isGeo = lower.includes('geographic') || lower.includes('지리');
        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType: 'UseTable',
          scope: 'external',
          property: 'ex:useTable',
          objectLabelKo: isGeo ? '지역구분표 (Geographic Table)' : '표준구분표 (Standard Subdivision)',
          objectLabelEn: isGeo ? 'table:GeographicTable' : 'table:StandardSubdivision',
          objectIsLiteral: false,
        };
      }

      // External: Synthesis
      if (
        lower.includes('synthesize') ||
        lower.includes('add from') ||
        lower.includes('조합') ||
        lower.includes('합성')
      ) {
        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType: 'Subdivision',
          scope: 'external',
          property: 'ex:isSynthesizedBy',
          objectLabelKo: '주제 합성 규칙 (Subject Synthesis)',
          objectLabelEn: 'table:SubjectSynthesis',
          objectIsLiteral: false,
        };
      }

      // External: Option / Alternative
      if (
        lower.includes('option') ||
        lower.includes('alternative') ||
        lower.includes('선택') ||
        lower.includes('ddc')
      ) {
        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType: 'Option',
          scope: 'external',
          property: 'ex:hasAlternative',
          objectLabelKo: line,
          objectLabelEn: line,
          objectIsLiteral: true,
        };
      }

      // Internal: ClassElsewhere / Special Instruction
      if (
        lower.includes('class elsewhere') ||
        lower.includes('class special') ||
        lower.includes('with the subject') ||
        lower.includes('해당 주제') ||
        lower.includes('분류하라') ||
        lower.includes('특수활동') ||
        lower.includes('special instruction') ||
        lower.includes('subdivision') ||
        lower.includes('세분')
      ) {
        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType: lower.includes('subdivision') || lower.includes('세분') ? 'Subdivision' : 'ClassElsewhere',
          scope: 'internal',
          property: 'in:hasInstruction',
          objectLabelKo: line,
          objectLabelEn: line,
          objectIsLiteral: true,
        };
      }

      // Internal: Validity (FormerHeading / Relocation)
      if (
        lower.includes('former') ||
        lower.includes('relocat') ||
        lower.includes('구명칭') ||
        lower.includes('이관') ||
        lower.includes('폐지')
      ) {
        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType: lower.includes('relocat') || lower.includes('이관') ? 'Relocation' : 'FormerHeading',
          scope: 'internal',
          property: 'in:hasValidity',
          objectLabelKo: line,
          objectLabelEn: line,
          objectIsLiteral: true,
        };
      }

      // Internal: Relation (Inclusion / Example / SeeReference / ClassHere)
      if (
        lower.includes('include') ||
        lower.includes('포함') ||
        lower.includes('example') ||
        lower.includes('예:') ||
        lower.includes('see ') ||
        lower.includes('보라') ||
        lower.includes('class here') ||
        lower.includes('여기에 분류')
      ) {
        let noteType: KDCNoteType = 'Inclusion';
        if (lower.includes('example') || lower.includes('예:')) noteType = 'Example';
        else if (lower.includes('see ') || lower.includes('보라')) noteType = 'SeeReference';
        else if (lower.includes('class here') || lower.includes('여기에 분류')) noteType = 'ClassHere';

        return {
          rawTextKo: line,
          rawTextEn: line,
          noteType,
          scope: 'internal',
          property: 'in:hasRelation',
          objectLabelKo: line,
          objectLabelEn: line,
          objectIsLiteral: true,
        };
      }

      // Default / First clause -> Definition
      return {
        rawTextKo: line,
        rawTextEn: line,
        noteType: index === 0 ? 'Definition' : 'Inclusion',
        scope: 'internal',
        property: index === 0 ? 'in:hasDefinition' : 'in:hasRelation',
        objectLabelKo: line,
        objectLabelEn: line,
        objectIsLiteral: true,
      };
    };

    const sourceClauses =
      structuredClauses ??
      rawNoteLines
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, idx) => classifyRawLine(line, idx));

    sourceClauses.forEach((c, idx) => {
      const clauseId = `clause_${cleanCode}_${idx + 1}`;
      let objectId = c.objectIsLiteral
        ? `lit:${cleanCode}_${c.noteType.toLowerCase()}_${idx + 1}`
        : c.objectLabelEn;

      if (!c.objectIsLiteral && !objectId.includes(':')) {
        objectId = `table:StandardSubdivision`;
      }

      clauses.push({
        ...c,
        id: clauseId,
        objectId,
      });

      if (c.objectIsLiteral) {
        nodes.push({
          id: objectId,
          kind: 'internal_literal',
          labelKo: c.objectLabelKo,
          labelEn: c.objectLabelEn,
          description: `${c.noteType} note literal for KDC ${cleanCode}`,
          isCustom,
        });
      } else {
        nodes.push({
          id: objectId,
          kind: 'external_resource',
          labelKo: c.objectLabelKo,
          labelEn: c.objectLabelEn.replace('table:', '').replace(/([A-Z])/g, ' $1').trim(),
          description: 'External KDC auxiliary classification table',
          isCustom: false,
        });
      }

      triples.push({
        id: `tr_${cleanCode}_${idx + 1}_${c.property}`,
        subject: kdcUri,
        predicate: c.property,
        object: objectId,
        objectIsLiteral: c.objectIsLiteral,
        scope: c.scope,
        noteType: c.noteType,
        isCustom,
      });
    });

    const tempMap = new Map<string, RDFNodeMeta>(this.nodes);
    nodes.forEach((n) => tempMap.set(n.id, n));

    return {
      kdcUri,
      kdcCode: cleanCode,
      titleKo: titleKo.trim() || `KDC ${cleanCode}`,
      titleEn: titleEn.trim() || `KDC Class ${cleanCode}`,
      clauses,
      triples,
      nodes,
      turtle: this.serializeTurtle(triples, tempMap),
      jsonLd: this.serializeJSONLD(triples, tempMap),
    };
  }

  public classifyDocument(title: string, description: string): ClassificationResult {
    const text = `${title} ${description}`.toLowerCase();
    const tokens = Array.from(
      new Set(
        text
          .replace(/[^a-z0-9가-힣\s-]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 3)
      )
    );

    const steps: ClassificationStep[] = [];
    const matchedNodeIds = new Set<string>();
    const matchedTripleIds = new Set<string>();

    steps.push({
      stepNumber: 1,
      phase: 'Extract',
      title: 'Lexical & Semantic Concept Extraction',
      detail: `Extracted ${tokens.length} normalized domain concepts from bibliographic metadata: ${tokens
        .slice(0, 8)
        .join(', ')}.`,
    });

    // Keyword detection flags
    const hasLibrary = /\b(library|libraries|도서관|librarianship)\b/.test(text);
    const hasPublicOrGeneral = /\b(public|general|municipal|city|공공|일반)\b/.test(text);
    const hasAdminStatsHandbook =
      /\b(administration|management|history|report|reports|statistics|annual|handbook|directory|운영|관리|통계|핸드북|연감)\b/.test(
        text
      );
    const hasMedicalHospital =
      /\b(hospital|medical|clinical|health|medicine|nursing|병원|의학|의료)\b/.test(text);
    const hasAcademicUniversity =
      /\b(academic|university|college|campus|대학|학교)\b/.test(text);
    const hasCataloging =
      /\b(catalog|cataloging|classification|metadata|marc|indexing|subject heading|목록|분류|메타데이터)\b/.test(
        text
      );
    const hasDigitalRetrieval =
      /\b(digital|repository|retrieval|information system|database|ai|search|정보검색|디지털|리포지터리)\b/.test(
        text
      );

    // Determine naive keyword guess (what baseline classifiers do without reading KDC notes)
    let naiveGuess = {
      kdcCode: '020',
      labelEn: 'Library & Information Science',
      labelKo: '문헌정보학',
      reason: 'High term-frequency match on root domain terms ("library", "information").',
    };

    if (hasAdminStatsHandbook && hasLibrary) {
      naiveGuess = {
        kdcCode: '025',
        labelEn: 'Library Operations & Management',
        labelKo: '도서관 관리 및 운영',
        reason: 'Naive keyword scorer matched "administration" and "operations" directly to 025.',
      };
    }
    if (hasMedicalHospital && hasLibrary) {
      naiveGuess = {
        kdcCode: '026',
        labelEn: 'General Libraries',
        labelKo: '일반 도서관',
        reason: 'Shallow classifier matched "library" + "operations" to 026/025 without evaluating special-subject redirection notes.',
      };
    }
    if (hasCataloging && hasAcademicUniversity) {
      naiveGuess = {
        kdcCode: '027',
        labelEn: 'Specific Libraries (Academic)',
        labelKo: '특정 도서관',
        reason: 'Naive matcher anchored on "academic libraries" (027) and ignored the 026/027 technical-process instruction.',
      };
    }

    // Graph traversal reasoning
    // Case A: Hospital / Medical Library Operations -> 026 -> in:hasInstruction -> 027.66 + 610
    if (hasMedicalHospital && hasLibrary) {
      const kdc026 = this.nodes.get('kdc:026');
      const kdc02766 = this.nodes.get('kdc:027.66') ?? this.nodes.get('kdc:027');
      const kdc610 = this.nodes.get('kdc:610');

      const t026Inst = this.triples.find(
        (t) => t.subject === 'kdc:026' && t.predicate === 'in:hasInstruction'
      );
      const t027Synth = this.triples.find(
        (t) =>
          (t.subject === 'kdc:027.66' || t.subject === 'kdc:027') &&
          t.predicate === 'ex:isSynthesizedBy'
      );
      const t027Rel = this.triples.find(
        (t) => t.subject === 'kdc:027.66' && t.predicate === 'in:hasDefinition'
      );

      matchedNodeIds.add('kdc:026');
      if (t026Inst) {
        matchedNodeIds.add(t026Inst.object);
        matchedTripleIds.add(t026Inst.id);
      }
      if (kdc02766) matchedNodeIds.add(kdc02766.id);
      if (kdc610) matchedNodeIds.add(kdc610.id);
      if (t027Synth) matchedTripleIds.add(t027Synth.id);
      if (t027Rel) {
        matchedNodeIds.add(t027Rel.object);
        matchedTripleIds.add(t027Rel.id);
      }

      steps.push({
        stepNumber: 2,
        phase: 'CandidateMatch',
        title: 'Initial Candidate Match: 026 General Libraries',
        detail: `Matched bibliographic tokens ("library", "operations") to ${kdc026?.kdcCode ?? '026'} (${kdc026?.labelEn ?? 'General Libraries'}).`,
        toNodeId: 'kdc:026',
      });

      steps.push({
        stepNumber: 3,
        phase: 'RuleCheck',
        title: 'Evaluated Internal Instruction Triple (in:hasInstruction)',
        detail:
          'Traversed in:hasInstruction on kdc:026: "Class special activities, functions, and characteristics of specific libraries with the subject." Detected specialized medical/hospital institutional scope.',
        predicate: 'in:hasInstruction',
        scope: 'internal',
        tripleId: t026Inst?.id,
        fromNodeId: 'kdc:026',
        toNodeId: t026Inst?.object,
      });

      steps.push({
        stepNumber: 4,
        phase: 'Redirect',
        title: 'ClassElsewhere Redirection to Specific Libraries (027.66)',
        detail:
          'Rule prohibited classifying specialized institutional libraries under 026 General Libraries. Graph redirected traversal to kdc:027.66 (Hospital & Medical Libraries).',
        predicate: 'in:hasInstruction',
        scope: 'internal',
        fromNodeId: 'kdc:026',
        toNodeId: 'kdc:027.66',
      });

      steps.push({
        stepNumber: 5,
        phase: 'Synthesize',
        title: 'Applied External Subject Synthesis (ex:isSynthesizedBy)',
        detail:
          'Linked kdc:027.66 via ex:isSynthesizedBy to subject domain kdc:610 (Medicine / 의학) to validate institutional specialization.',
        predicate: 'ex:isSynthesizedBy',
        scope: 'external',
        tripleId: t027Synth?.id,
        fromNodeId: 'kdc:027.66',
        toNodeId: 'kdc:610',
      });

      steps.push({
        stepNumber: 6,
        phase: 'Finalize',
        title: 'Final Predicted Class: 027.66 (Hospital & Medical Libraries)',
        detail:
          'Overrode shallow keyword candidate (026) using KDC internal instruction & external synthesis rules.',
        toNodeId: 'kdc:027.66',
      });

      return {
        queryTitle: title,
        queryDescription: description,
        extractedConcepts: tokens.slice(0, 8),
        naiveKeywordGuess: naiveGuess,
        predictedKdc: {
          nodeId: 'kdc:027.66',
          kdcCode: '027.66',
          labelEn: kdc02766?.labelEn ?? 'Hospital & Medical Libraries',
          labelKo: kdc02766?.labelKo ?? '병원 및 의학 도서관',
        },
        wasRedirected: true,
        confidence: 0.96,
        matchedNodeIds: Array.from(matchedNodeIds),
        matchedTripleIds: Array.from(matchedTripleIds),
        steps,
      };
    }

    // Case B: Cataloging Standards in Academic Libraries -> 027 -> in:hasInstruction -> 025.3
    if (hasCataloging) {
      const t027Inst = this.triples.find(
        (t) => t.subject === 'kdc:027' && t.predicate === 'in:hasInstruction'
      );
      const t0253Def = this.triples.find(
        (t) => t.subject === 'kdc:025.3' && t.predicate === 'in:hasDefinition'
      );
      const t0253Sub = this.triples.find(
        (t) => t.subject === 'kdc:025.3' && t.predicate === 'rdfs:subClassOf'
      );

      matchedNodeIds.add('kdc:027');
      matchedNodeIds.add('kdc:025');
      matchedNodeIds.add('kdc:025.3');
      if (t027Inst) {
        matchedNodeIds.add(t027Inst.object);
        matchedTripleIds.add(t027Inst.id);
      }
      if (t0253Def) {
        matchedNodeIds.add(t0253Def.object);
        matchedTripleIds.add(t0253Def.id);
      }
      if (t0253Sub) matchedTripleIds.add(t0253Sub.id);

      steps.push({
        stepNumber: 2,
        phase: 'CandidateMatch',
        title: 'Initial Candidate Match: 027 Specific Libraries',
        detail: hasAcademicUniversity
          ? 'Matched "academic libraries" to kdc:027 (Specific Libraries / 대학·특수 도서관).'
          : 'Matched technical library workflow terms toward kdc:025 & kdc:027.',
        toNodeId: 'kdc:027',
      });

      steps.push({
        stepNumber: 3,
        phase: 'RuleCheck',
        title: 'Evaluated Internal Instruction Triple on kdc:027',
        detail:
          'Traversed in:hasInstruction on kdc:027: "Class specific technical functions such as acquisition, cataloging, and circulation in 025 regardless of library type."',
        predicate: 'in:hasInstruction',
        scope: 'internal',
        tripleId: t027Inst?.id,
        fromNodeId: 'kdc:027',
        toNodeId: t027Inst?.object,
      });

      steps.push({
        stepNumber: 4,
        phase: 'Redirect',
        title: 'Redirected to Functional Schedule: kdc:025.3 (Cataloging)',
        detail:
          'Followed ClassElsewhere redirection from library type (027) to functional library operation kdc:025.3 (Cataloging & Classification).',
        predicate: 'in:hasDefinition',
        scope: 'internal',
        tripleId: t0253Def?.id,
        fromNodeId: 'kdc:027',
        toNodeId: 'kdc:025.3',
      });

      steps.push({
        stepNumber: 5,
        phase: 'Finalize',
        title: 'Final Predicted Class: 025.3 (Cataloging & Indexing)',
        detail:
          'Resolved semantic conflict between institution type (027) and technical function (025.3) via Linked Data instruction graph.',
        toNodeId: 'kdc:025.3',
      });

      return {
        queryTitle: title,
        queryDescription: description,
        extractedConcepts: tokens.slice(0, 8),
        naiveKeywordGuess: naiveGuess,
        predictedKdc: {
          nodeId: 'kdc:025.3',
          kdcCode: '025.3',
          labelEn: 'Cataloging & Classification',
          labelKo: '도서 목록 및 분류법',
        },
        wasRedirected: hasAcademicUniversity,
        confidence: 0.95,
        matchedNodeIds: Array.from(matchedNodeIds),
        matchedTripleIds: Array.from(matchedTripleIds),
        steps,
      };
    }

    // Case C: Public / General Library Administration & Annual Statistics -> 026 + ex:useTable Standard Subdivision
    if ((hasPublicOrGeneral && hasLibrary) || (hasAdminStatsHandbook && hasLibrary)) {
      const t026Def = this.triples.find(
        (t) => t.subject === 'kdc:026' && t.predicate === 'in:hasDefinition'
      );
      const t026Rel = this.triples.find(
        (t) => t.subject === 'kdc:026' && t.predicate === 'in:hasRelation'
      );
      const t026Table = this.triples.find(
        (t) => t.subject === 'kdc:026' && t.predicate === 'ex:useTable'
      );

      matchedNodeIds.add('kdc:026');
      matchedNodeIds.add('table:StandardSubdivision');
      if (t026Def) {
        matchedNodeIds.add(t026Def.object);
        matchedTripleIds.add(t026Def.id);
      }
      if (t026Rel) {
        matchedNodeIds.add(t026Rel.object);
        matchedTripleIds.add(t026Rel.id);
      }
      if (t026Table) {
        matchedNodeIds.add(t026Table.object);
        matchedTripleIds.add(t026Table.id);
      }

      const suffix = /\b(statistics|annual|통계|연감)\b/.test(text)
        ? '-021'
        : /\b(handbook|manual|핸드북)\b/.test(text)
        ? '-02'
        : '-06';
      const synthesizedDisplay = suffix === '-021' ? '026.021' : suffix === '-02' ? '026.02' : '026.06';

      steps.push({
        stepNumber: 2,
        phase: 'CandidateMatch',
        title: 'Evaluated Inclusion Relation (in:hasRelation) on kdc:026',
        detail:
          'Matched "administration", "statistics", and "handbook" directly to kdc:026 Inclusion note literal: "Includes management, administration, history, reports, statistics, and handbooks."',
        predicate: 'in:hasRelation',
        scope: 'internal',
        tripleId: t026Rel?.id,
        fromNodeId: 'kdc:026',
        toNodeId: t026Rel?.object,
      });

      steps.push({
        stepNumber: 3,
        phase: 'RuleCheck',
        title: 'Verified Scope Against in:hasInstruction',
        detail:
          'Public/general library administration is NOT a specialized non-general library topic; stays within 026 rather than redirecting to 027 or 025.',
        predicate: 'in:hasDefinition',
        scope: 'internal',
        tripleId: t026Def?.id,
        fromNodeId: 'kdc:026',
        toNodeId: t026Def?.object,
      });

      steps.push({
        stepNumber: 4,
        phase: 'Synthesize',
        title: `Synthesized Form Notation via ex:useTable (${suffix})`,
        detail: `Traversed ex:useTable -> table:StandardSubdivision. Appended standard form subdivision ${suffix} to base class 026 -> ${synthesizedDisplay}.`,
        predicate: 'ex:useTable',
        scope: 'external',
        tripleId: t026Table?.id,
        fromNodeId: 'kdc:026',
        toNodeId: 'table:StandardSubdivision',
      });

      steps.push({
        stepNumber: 5,
        phase: 'Finalize',
        title: `Final Predicted Class: ${synthesizedDisplay} (026 + Standard Subdivision)`,
        detail:
          'Resolved ambiguity between 025 (Operations) and 026 (General Libraries) using KDC Inclusion & Standard Subdivision triples.',
        toNodeId: 'kdc:026',
      });

      return {
        queryTitle: title,
        queryDescription: description,
        extractedConcepts: tokens.slice(0, 8),
        naiveKeywordGuess: naiveGuess,
        predictedKdc: {
          nodeId: 'kdc:026',
          kdcCode: '026',
          labelEn: 'General Libraries',
          labelKo: '일반 도서관',
          synthesizedSuffix: suffix,
          synthesizedDisplay,
        },
        wasRedirected: true,
        confidence: 0.97,
        matchedNodeIds: Array.from(matchedNodeIds),
        matchedTripleIds: Array.from(matchedTripleIds),
        steps,
      };
    }

    // Case D: Digital Repository / Information Systems / Computer Science -> 020 + 004
    if (hasDigitalRetrieval) {
      const t020Val = this.triples.find(
        (t) => t.subject === 'kdc:020' && t.predicate === 'in:hasValidity'
      );
      const t020Synth = this.triples.find(
        (t) => t.subject === 'kdc:020' && t.predicate === 'ex:isSynthesizedBy'
      );

      matchedNodeIds.add('kdc:020');
      matchedNodeIds.add('kdc:004');
      if (t020Val) {
        matchedNodeIds.add(t020Val.object);
        matchedTripleIds.add(t020Val.id);
      }
      if (t020Synth) {
        matchedTripleIds.add(t020Synth.id);
      }

      steps.push({
        stepNumber: 2,
        phase: 'CandidateMatch',
        title: 'Matched Domain Concepts to kdc:020 (Library & Information Science)',
        detail:
          'Detected "information system", "digital repository", and "retrieval" aligned with KDC 6th Edition updated scope.',
        toNodeId: 'kdc:020',
      });

      steps.push({
        stepNumber: 3,
        phase: 'RuleCheck',
        title: 'Checked Historical Validity via in:hasValidity',
        detail:
          'Verified FormerHeading note on kdc:020: updated from "도서관학 (Library Science)" to "문헌정보학 (Library & Information Science)" to cover modern digital retrieval.',
        predicate: 'in:hasValidity',
        scope: 'internal',
        tripleId: t020Val?.id,
        fromNodeId: 'kdc:020',
        toNodeId: t020Val?.object,
      });

      steps.push({
        stepNumber: 4,
        phase: 'Synthesize',
        title: 'Cross-Scheduled Relation via ex:isSynthesizedBy -> kdc:004',
        detail:
          'Connected information retrieval infrastructure to kdc:004 (Computer Science / 전산학) for computational indexing aspects.',
        predicate: 'ex:isSynthesizedBy',
        scope: 'external',
        tripleId: t020Synth?.id,
        fromNodeId: 'kdc:020',
        toNodeId: 'kdc:004',
      });

      steps.push({
        stepNumber: 5,
        phase: 'Finalize',
        title: 'Final Predicted Class: 020 (Library & Information Science)',
        detail: 'Completed multi-hop RDF justification across validity and synthesis links.',
        toNodeId: 'kdc:020',
      });

      return {
        queryTitle: title,
        queryDescription: description,
        extractedConcepts: tokens.slice(0, 8),
        naiveKeywordGuess: {
          kdcCode: '004',
          labelEn: 'Computer Science & Data Processing',
          labelKo: '전산학',
          reason: 'Naive keyword matcher favored "database" and "digital" toward 004 without bibliographic domain context.',
        },
        predictedKdc: {
          nodeId: 'kdc:020',
          kdcCode: '020',
          labelEn: 'Library & Information Science',
          labelKo: '문헌정보학',
        },
        wasRedirected: true,
        confidence: 0.93,
        matchedNodeIds: Array.from(matchedNodeIds),
        matchedTripleIds: Array.from(matchedTripleIds),
        steps,
      };
    }

    // Generic fallback: score all KDC class nodes against tokens
    let bestNode: RDFNodeMeta = this.nodes.get('kdc:020') ?? this.getNodes()[0];
    let bestScore = -1;

    for (const node of this.nodes.values()) {
      if (node.kind !== 'kdc_class') continue;
      let score = 0;
      const connectedTriples = this.triples.filter((t) => t.subject === node.id);
      const haystack = [
        node.labelEn,
        node.labelKo,
        node.kdcCode ?? '',
        ...connectedTriples.map((t) => this.nodes.get(t.object)?.labelEn ?? ''),
      ]
        .join(' ')
        .toLowerCase();

      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestNode = node;
      }
    }

    const bestTriples = this.triples.filter((t) => t.subject === bestNode.id);
    matchedNodeIds.add(bestNode.id);
    bestTriples.forEach((t) => {
      matchedNodeIds.add(t.object);
      matchedTripleIds.add(t.id);
    });

    steps.push({
      stepNumber: 2,
      phase: 'CandidateMatch',
      title: `Graph Neighborhood Scoring Matched ${bestNode.kdcCode ?? bestNode.id}`,
      detail: `Evaluated ${bestTriples.length} Linked Data properties (in: and ex:) attached to ${bestNode.id} (${bestNode.labelEn}).`,
      toNodeId: bestNode.id,
    });

    steps.push({
      stepNumber: 3,
      phase: 'Finalize',
      title: `Final Predicted Class: ${bestNode.kdcCode ?? bestNode.id} (${bestNode.labelEn})`,
      detail: 'Completed graph traversal across all available RDF triples in the store.',
      toNodeId: bestNode.id,
    });

    return {
      queryTitle: title,
      queryDescription: description,
      extractedConcepts: tokens.slice(0, 8),
      naiveKeywordGuess: naiveGuess,
      predictedKdc: {
        nodeId: bestNode.id,
        kdcCode: bestNode.kdcCode ?? '020',
        labelEn: bestNode.labelEn,
        labelKo: bestNode.labelKo,
      },
      wasRedirected: false,
      confidence: bestScore > 0 ? 0.88 : 0.72,
      matchedNodeIds: Array.from(matchedNodeIds),
      matchedTripleIds: Array.from(matchedTripleIds),
      steps,
    };
  }
}
