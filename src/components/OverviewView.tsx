import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  Layers,
  Network,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Database,
} from 'lucide-react';
import {
  TABLE_1_NOTE_DISTRIBUTION,
  TABLE_2_PROPERTIES,
  Table1NoteRow,
  Table2PropertySpec,
} from '../data/kdcDataset';

export type AppView = 'overview' | 'pipeline' | 'graph3d' | 'classifier';

interface OverviewViewProps {
  onNavigate: (view: AppView) => void;
  totalTriples: number;
  totalNodes: number;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  onNavigate,
  totalTriples,
  totalNodes,
}) => {
  const [table1Filter, setTable1Filter] = useState<'all' | 'internal' | 'external'>('all');
  const [selectedNoteRow, setSelectedNoteRow] = useState<Table1NoteRow>(
    TABLE_1_NOTE_DISTRIBUTION[0]
  );
  const [selectedProp, setSelectedProp] = useState<Table2PropertySpec>(TABLE_2_PROPERTIES[2]); // highlight in:hasInstruction

  const filteredTable1 = useMemo(() => {
    if (table1Filter === 'all') return TABLE_1_NOTE_DISTRIBUTION;
    return TABLE_1_NOTE_DISTRIBUTION.filter((row) => row.scope === table1Filter);
  }, [table1Filter]);

  const internalShare = useMemo(
    () =>
      TABLE_1_NOTE_DISTRIBUTION.filter((r) => r.scope === 'internal')
        .reduce((sum, r) => sum + r.percentage, 0)
        .toFixed(2),
    []
  );

  const externalShare = useMemo(
    () =>
      TABLE_1_NOTE_DISTRIBUTION.filter((r) => r.scope === 'external')
        .reduce((sum, r) => sum + r.percentage, 0)
        .toFixed(2),
    []
  );

  return (
    <div className="space-y-10 pb-12">
      {/* Paper Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>DCMI 2026 Research Workbench</span>
              <span aria-hidden="true">·</span>
              <span>Haeryung Park &amp; Seungmin Lee</span>
              <span aria-hidden="true">·</span>
              <span>Korean Decimal Classification (KDC 6th Ed.)</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              From Notes to Knowledge Management: Representing KDC Classification Notes as Linked Data
            </h1>

            <p className="text-slate-600 text-base leading-relaxed">
              Unstructured editorial notes in library classification schedules encode vital semantic definitions,
              exclusion rules, and auxiliary table instructions. This interactive workbench transforms raw KDC notes
              into machine-processable RDF triples separated into{' '}
              <span className="font-semibold text-emerald-700">Internal Relations (in:)</span> and{' '}
              <span className="font-semibold text-indigo-700">External Relations (ex:)</span> for explainable
              automated classification.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate('pipeline')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <GitBranch className="w-4 h-4" />
                <span>Run Note-to-RDF Pipeline</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('graph3d')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Network className="w-4 h-4 text-indigo-600" />
                <span>Explore 3D Knowledge Graph</span>
              </button>
              <button
                onClick={() => onNavigate('classifier')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Test Automated Classifier</span>
              </button>
            </div>
          </div>

          {/* Live Triple Store Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-72">
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-4">
              <div className="text-xs font-medium text-amber-800">KDC Classes</div>
              <div className="mt-1 text-2xl font-semibold font-mono text-amber-900 tabular-nums">
                000–999
              </div>
              <div className="mt-0.5 text-xs text-amber-700">6th Edition</div>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-4">
              <div className="text-xs font-medium text-emerald-800">Internal Share</div>
              <div className="mt-1 text-2xl font-semibold font-mono text-emerald-900 tabular-nums">
                {internalShare}%
              </div>
              <div className="mt-0.5 text-xs text-emerald-700">4 in: properties</div>
            </div>
            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4">
              <div className="text-xs font-medium text-indigo-800">External Share</div>
              <div className="mt-1 text-2xl font-semibold font-mono text-indigo-900 tabular-nums">
                {externalShare}%
              </div>
              <div className="mt-0.5 text-xs text-indigo-700">3 ex: properties</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-600">Live Graph</div>
              <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                {totalTriples}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{totalNodes} RDF nodes</div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem vs Solution Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Problem Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-md">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>The Problem: Shallow Keyword Matching</span>
              </div>
              <span className="text-xs font-mono text-slate-400">Legacy Automated Classifiers</span>
            </div>

            <h2 className="text-lg font-semibold text-slate-900">
              Unstructured Classification Notes Remain Invisible to Keyword Models
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Standard statistical or keyword classifiers inspect only class headings (e.g., <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">026 일반 도서관</code>).
              They fail to parse plain-text editorial notes containing exclusion rules (<span className="font-medium text-slate-800">ClassElsewhere</span>),
              historical relocations, or auxiliary table synthesis instructions—causing false-positive assignments.
            </p>
          </div>

          {/* Problem Diagram SVG */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <svg viewBox="0 0 540 138" className="w-full h-auto" role="img" aria-label="Problem diagram showing keyword matcher failing on KDC note">
              <rect x="8" y="20" width="160" height="92" rx="8" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
              <text x="20" y="42" fontSize="11" fontWeight="600" fill="#0F172A">Book Metadata</text>
              <text x="20" y="62" fontSize="10" fill="#475569">"Hospital &amp; Medical</text>
              <text x="20" y="77" fontSize="10" fill="#475569">Library Operations"</text>
              <text x="20" y="98" fontSize="9.5" fill="#94A3B8">Keywords: library, ops</text>

              <line x1="172" y1="66" x2="218" y2="66" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="4 3" />
              <polygon points="218,62 226,66 218,70" fill="#94A3B8" />

              <rect x="230" y="20" width="134" height="92" rx="8" fill="#FFF1F2" stroke="#FECDD3" strokeWidth="1.5" />
              <text x="242" y="42" fontSize="11" fontWeight="600" fill="#9F1239">Keyword Matcher</text>
              <text x="242" y="62" fontSize="10" fill="#881337">Ignores KDC notes</text>
              <text x="242" y="78" fontSize="10" fill="#881337">No rule traversal</text>
              <text x="242" y="98" fontSize="9.5" fill="#BE123C">Misclassifies → 026</text>

              <line x1="368" y1="66" x2="404" y2="66" stroke="#E11D48" strokeWidth="1.5" />
              <polygon points="404,62 412,66 404,70" fill="#E11D48" />

              <rect x="416" y="26" width="116" height="80" rx="8" fill="#FFFFFF" stroke="#FDA4AF" strokeWidth="1.5" />
              <text x="428" y="52" fontSize="11" fontWeight="700" fill="#BE123C">Wrong: 026</text>
              <text x="428" y="70" fontSize="9.5" fill="#475569">General Libraries</text>
              <text x="428" y="90" fontSize="9" fill="#9F1239">Missed ClassElsewhere</text>
            </svg>
          </div>
        </div>

        {/* Solution Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>The Solution: Linked Data Knowledge Graph</span>
              </div>
              <span className="text-xs font-mono text-slate-400">Park &amp; Lee (DCMI 2026)</span>
            </div>

            <h2 className="text-lg font-semibold text-slate-900">
              Dual-Layer RDF Representation: Internal (in:) &amp; External (ex:) Triples
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every note clause is parsed into explicit <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">Subject → Predicate → Object</code> triples.
              <span className="font-medium text-emerald-700"> Internal properties</span> model definitions, inclusions, and redirection rules within schedules <code className="font-mono text-xs">000–999</code>,
              while <span className="font-medium text-indigo-700">External properties</span> connect auxiliary tables and external vocabularies.
            </p>
          </div>

          {/* Solution Diagram SVG */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <svg viewBox="0 0 540 138" className="w-full h-auto" role="img" aria-label="Solution diagram showing RDF traversal redirecting 026 to 027.66">
              <rect x="8" y="34" width="110" height="64" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
              <text x="20" y="58" fontSize="11" fontWeight="700" fill="#92400E">kdc:026</text>
              <text x="20" y="75" fontSize="9.5" fill="#78350F">General Libraries</text>

              <line x1="120" y1="54" x2="184" y2="38" stroke="#059669" strokeWidth="1.8" />
              <polygon points="182,34 191,36 184,42" fill="#059669" />
              <text x="124" y="35" fontSize="9" fontWeight="600" fill="#059669">in:hasInstruction</text>

              <rect x="194" y="14" width="154" height="48" rx="8" fill="#D1FAE5" stroke="#059669" strokeWidth="1.5" />
              <text x="204" y="34" fontSize="10" fontWeight="600" fill="#065F46">ClassElsewhere Rule</text>
              <text x="204" y="50" fontSize="9" fill="#047857">Redirect special libs → subj.</text>

              <line x1="120" y1="80" x2="184" y2="96" stroke="#4F46E5" strokeWidth="1.8" />
              <polygon points="184,92 191,98 182,100" fill="#4F46E5" />
              <text x="128" y="108" fontSize="9" fontWeight="600" fill="#4F46E5">ex:useTable</text>

              <rect x="194" y="76" width="154" height="46" rx="8" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="1.5" />
              <text x="204" y="96" fontSize="10" fontWeight="600" fill="#3730A3">table:StandardSubdiv</text>
              <text x="204" y="111" fontSize="9" fill="#4338CA">Auxiliary Notation (-02/-06)</text>

              <line x1="352" y1="38" x2="404" y2="62" stroke="#059669" strokeWidth="1.8" />
              <polygon points="404,58 412,66 400,66" fill="#059669" />

              <rect x="416" y="28" width="116" height="76" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
              <text x="428" y="53" fontSize="11" fontWeight="700" fill="#92400E">Valid: 027.66</text>
              <text x="428" y="70" fontSize="9.5" fill="#78350F">Hospital &amp; Medical</text>
              <text x="428" y="85" fontSize="9" fill="#059669">Verified + Explained</text>
            </svg>
          </div>
        </div>
      </section>

      {/* Table 1: KDC 6th Edition Note Distribution */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <BookOpen className="w-3.5 h-3.5 text-amber-600" />
              <span>Table 1 · Empirical Corpus Analysis of KDC 6th Edition</span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Distribution of KDC Classification Note Types
            </h2>
            <p className="text-sm text-slate-600">
              Click any note category bar to inspect its empirical share and how it maps to an RDF Linked Data property.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
            {(['all', 'internal', 'external'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTable1Filter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  table1Filter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all'
                  ? 'All Types (12)'
                  : tab === 'internal'
                  ? 'Internal (in:)'
                  : 'External (ex:)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Bar Chart List */}
          <div className="lg:col-span-8 space-y-2.5">
            {filteredTable1.map((row) => {
              const isSelected = selectedNoteRow.noteType === row.noteType;
              const isInternal = row.scope === 'internal';
              const barWidth = Math.max((row.percentage / 45) * 100, 3);

              return (
                <button
                  key={row.noteType}
                  onClick={() => setSelectedNoteRow(row)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-50 border-slate-300 shadow-xs'
                      : 'bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {row.noteType}
                      </span>
                      <span className="text-xs text-slate-500 truncate hidden sm:inline">
                        {row.koreanLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-mono font-medium px-2 py-0.5 rounded ${
                          isInternal
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {row.mappedProperty}
                      </span>
                      <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums w-14 text-right">
                        {row.percentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isInternal ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Row Detail Inspector */}
          <div className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Selected Note Category</div>
              <div className="text-lg font-semibold text-slate-900">
                {selectedNoteRow.noteType}
              </div>
              <div className="text-xs text-slate-600">{selectedNoteRow.koreanLabel}</div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <div className="text-xs text-slate-500">Corpus Share</div>
                <div className="mt-1 text-xl font-mono font-semibold text-slate-900 tabular-nums">
                  {selectedNoteRow.percentage.toFixed(2)}%
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <div className="text-xs text-slate-500">Relation Scope</div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    selectedNoteRow.scope === 'internal'
                      ? 'text-emerald-700'
                      : 'text-indigo-700'
                  }`}
                >
                  {selectedNoteRow.scope === 'internal' ? 'Internal (in:)' : 'External (ex:)'}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Target RDF Predicate</div>
              <code className="block font-mono text-sm font-semibold text-slate-900">
                {selectedNoteRow.mappedProperty}
              </code>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {selectedNoteRow.summary}
            </p>
          </div>
        </div>
      </section>

      {/* Table 2: Linked Data Relationship Properties */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>Table 2 · KDC Linked Data Ontology Schema (7 Properties)</span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900">
            Internal (in:) &amp; External (ex:) Relationship Properties
          </h2>
          <p className="text-sm text-slate-600">
            Select any ontology property to inspect its RDF domain/range specification, mapped KDC notes, and Turtle triple syntax.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Property Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TABLE_2_PROPERTIES.map((prop) => {
              const isSelected = selectedProp.property === prop.property;
              const isInternal = prop.scope === 'internal';
              return (
                <button
                  key={prop.property}
                  onClick={() => setSelectedProp(prop)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? isInternal
                        ? 'bg-emerald-50/70 border-emerald-400 shadow-xs'
                        : 'bg-indigo-50/70 border-indigo-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <code
                      className={`font-mono text-sm font-semibold ${
                        isInternal ? 'text-emerald-700' : 'text-indigo-700'
                      }`}
                    >
                      {prop.property}
                    </code>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded ${
                        isInternal
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {isInternal ? 'Internal' : 'External'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {prop.description}
                  </p>
                  <div className="text-xs text-slate-500 pt-1">
                    Notes: <span className="font-medium text-slate-700">{prop.mappedNoteTypes.join(', ')}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Schema Inspector */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database
                  className={`w-4 h-4 ${
                    selectedProp.scope === 'internal' ? 'text-emerald-600' : 'text-indigo-600'
                  }`}
                />
                <code className="font-mono text-base font-semibold text-slate-900">
                  {selectedProp.property}
                </code>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                  selectedProp.scope === 'internal'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                {selectedProp.scope === 'internal'
                  ? 'Internal Schedule (000–999)'
                  : 'External / Auxiliary'}
              </span>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{selectedProp.description}</p>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <div className="text-slate-500">rdfs:domain</div>
                <code className="mt-1 block font-mono font-medium text-amber-700">
                  {selectedProp.domain}
                </code>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <div className="text-slate-500">rdfs:range</div>
                <code className="mt-1 block font-mono font-medium text-slate-800">
                  {selectedProp.range}
                </code>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Mapped KDC Note Types</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedProp.mappedNoteTypes.map((nt) => (
                  <span
                    key={nt}
                    className="text-xs font-medium bg-white border border-slate-200 text-slate-700 px-2.5 py-1 rounded-md"
                  >
                    {nt}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">W3C Turtle Example</div>
              <pre className="bg-white border border-slate-200 rounded-lg p-3 font-mono text-xs text-slate-800 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {selectedProp.exampleTriple}
              </pre>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
