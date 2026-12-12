import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  GitMerge,
  Network,
  Play,
  PlusCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { PIPELINE_PRESETS, PipelinePreset } from '../data/kdcDataset';
import {
  KDCRDFTripleStore,
  PipelineConversionResult,
} from '../engine/rdfEngine';

interface PipelineViewProps {
  store: KDCRDFTripleStore;
  onPushToGraph: (result: PipelineConversionResult) => number;
  onGoTo3DGraph: () => void;
}

const STAGES = [
  { id: 1, title: 'Raw Human KDC Note', short: 'Stage 1 · Raw Note' },
  { id: 2, title: 'Note Type Classification', short: 'Stage 2 · Note Types' },
  { id: 3, title: 'Internal vs. External Mapping', short: 'Stage 3 · in: / ex:' },
  { id: 4, title: 'Machine-Readable RDF Triples', short: 'Stage 4 · Turtle / JSON-LD' },
];

export const PipelineView: React.FC<PipelineViewProps> = ({
  store,
  onPushToGraph,
  onGoTo3DGraph,
}) => {
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPreset, setSelectedPreset] = useState<PipelinePreset>(PIPELINE_PRESETS[0]);
  const [activeStage, setActiveStage] = useState<number>(4);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [rdfFormat, setRdfFormat] = useState<'turtle' | 'jsonld'>('turtle');
  const [copied, setCopied] = useState<boolean>(false);
  const [pushedCount, setPushedCount] = useState<number | null>(null);

  // Custom note inputs
  const [customCode, setCustomCode] = useState<string>('028');
  const [customTitleKo, setCustomTitleKo] = useState<string>('독서 및 정보매체 이용');
  const [customTitleEn, setCustomTitleEn] = useState<string>('Reading & Use of Other Information Media');
  const [customRawText, setCustomRawText] = useState<string>(
    `일반인의 독서법, 독서지도 및 정보매체 활용에 관한 학문.\n독서흥미, 독서습관, 도서선택, 독후감 포함.\n특정 주제의 문헌 안내는 해당 주제와 함께 분류하라.\n표준구분표 사용.`
  );

  // Compute live pipeline result from engine
  const pipelineResult: PipelineConversionResult = useMemo(() => {
    if (mode === 'preset') {
      return store.parseNoteTextToPipeline(
        selectedPreset.kdcCode,
        selectedPreset.titleKo,
        selectedPreset.titleEn,
        selectedPreset.rawTextBlock.split('\n'),
        selectedPreset.clauses,
        false
      );
    }
    return store.parseNoteTextToPipeline(
      customCode,
      customTitleKo,
      customTitleEn,
      customRawText.split('\n'),
      undefined,
      true
    );
  }, [mode, selectedPreset, customCode, customTitleKo, customTitleEn, customRawText, store]);

  // Animated stage playback
  useEffect(() => {
    if (!isPlaying) return;
    if (activeStage >= 4) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveStage((prev) => Math.min(prev + 1, 4));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeStage]);

  const handlePlayAnimation = () => {
    setPushedCount(null);
    setActiveStage(1);
    setIsPlaying(true);
  };

  const handleSelectPreset = (preset: PipelinePreset) => {
    setMode('preset');
    setSelectedPreset(preset);
    setPushedCount(null);
    setActiveStage(4);
    setIsPlaying(false);
  };

  const handleCopyRdf = async () => {
    const content = rdfFormat === 'turtle' ? pipelineResult.turtle : pipelineResult.jsonLd;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in restricted clipboard environments
    }
  };

  const handlePush = () => {
    const added = onPushToGraph(pipelineResult);
    setPushedCount(added);
  };

  const getNoteBadgeStyle = (noteType: string) => {
    switch (noteType) {
      case 'Definition':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Inclusion':
      case 'Example':
      case 'SeeReference':
      case 'ClassHere':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'ClassElsewhere':
      case 'Subdivision':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'UseTable':
      case 'Option':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header + Controls */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              4-Stage Semantic Transformation · Paper Figure 2 Architecture
            </div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Note-to-Triple Linked Data Converter
            </h1>
            <p className="text-sm text-slate-600">
              Convert plain-text KDC 6th Edition classification notes into structured RDF triples and push them live into the 3D Knowledge Graph.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handlePlayAnimation}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>{isPlaying ? 'Animating Pipeline...' : 'Animate 4 Stages'}</span>
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setActiveStage(4);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Show All</span>
            </button>
          </div>
        </div>

        {/* Preset & Custom Selector */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {PIPELINE_PRESETS.map((preset) => {
            const active = mode === 'preset' && selectedPreset.id === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="font-mono font-semibold mr-1.5">{preset.kdcCode}</span>
                <span>{preset.titleEn}</span>
              </button>
            );
          })}
          <button
            onClick={() => {
              setMode('custom');
              setPushedCount(null);
              setActiveStage(4);
              setIsPlaying(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'custom'
                ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Custom KDC Note Input</span>
          </button>
        </div>

        {/* Interactive Stage Stepper */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {STAGES.map((stage) => {
            const unlocked = activeStage >= stage.id;
            const current = activeStage === stage.id;
            return (
              <button
                key={stage.id}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStage(stage.id);
                }}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  current
                    ? 'bg-slate-900 text-white border-slate-900'
                    : unlocked
                    ? 'bg-slate-50 text-slate-900 border-slate-200 hover:border-slate-300'
                    : 'bg-white text-slate-400 border-slate-100'
                }`}
              >
                <div className="text-xs font-mono opacity-80">{stage.short}</div>
                <div className="text-sm font-semibold mt-0.5 truncate">{stage.title}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Input Editor when in Custom Mode */}
      {mode === 'custom' && (
        <section className="bg-white border border-indigo-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Custom KDC Classification Note Authoring
            </h2>
            <span className="text-xs text-slate-500">
              Live rule-based parser detects Definition, Inclusion, ClassElsewhere, FormerHeading, and UseTable clauses
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                KDC Class Number
              </label>
              <input
                type="text"
                value={customCode}
                onChange={(e) => {
                  setCustomCode(e.target.value);
                  setPushedCount(null);
                }}
                placeholder="e.g., 028"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Korean Class Title
              </label>
              <input
                type="text"
                value={customTitleKo}
                onChange={(e) => {
                  setCustomTitleKo(e.target.value);
                  setPushedCount(null);
                }}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                English Class Title
              </label>
              <input
                type="text"
                value={customTitleEn}
                onChange={(e) => {
                  setCustomTitleEn(e.target.value);
                  setPushedCount(null);
                }}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Unstructured Classification Note Lines (one clause per line)
            </label>
            <textarea
              rows={4}
              value={customRawText}
              onChange={(e) => {
                setCustomRawText(e.target.value);
                setPushedCount(null);
              }}
              className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 leading-relaxed"
            />
          </div>
        </section>
      )}

      {/* Stage 1 & Stage 2 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stage 1: Raw Human Note */}
        <section
          className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm transition-opacity duration-300 ${
            activeStage >= 1 ? 'opacity-100' : 'opacity-40'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs font-mono font-medium text-amber-700">Stage 1</div>
              <h2 className="text-lg font-semibold text-slate-900">
                Raw Human KDC Note
              </h2>
            </div>
            <div className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 font-mono text-xs font-semibold text-amber-900">
              {pipelineResult.kdcCode} · {pipelineResult.titleKo}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <span className="font-mono text-base font-bold text-amber-700 mr-2">
                  {pipelineResult.kdcCode}
                </span>
                <span className="font-semibold text-slate-900">{pipelineResult.titleKo}</span>
                <span className="text-slate-500 text-sm ml-2">({pipelineResult.titleEn})</span>
              </div>
              {mode === 'preset' && (
                <span className="text-xs text-slate-500 hidden sm:inline">
                  {selectedPreset.badgeNote}
                </span>
              )}
            </div>

            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              {pipelineResult.clauses.map((clause, i) => (
                <div key={clause.id} className="p-2.5 bg-white border border-slate-200/80 rounded-lg">
                  <div className="text-xs text-slate-400 font-mono mb-0.5">Clause {i + 1}</div>
                  <div className="font-medium text-slate-900">{clause.rawTextKo}</div>
                  {clause.rawTextEn !== clause.rawTextKo && (
                    <div className="text-xs text-slate-600 mt-0.5">{clause.rawTextEn}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stage 2: Note Type Classification */}
        <section
          className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm transition-opacity duration-300 ${
            activeStage >= 2 ? 'opacity-100' : 'opacity-40'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs font-mono font-medium text-emerald-700">Stage 2</div>
              <h2 className="text-lg font-semibold text-slate-900">
                KDC Note Type Classification
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {pipelineResult.clauses.length} clauses tagged
            </span>
          </div>

          <div className="space-y-3">
            {pipelineResult.clauses.map((clause) => (
              <div
                key={clause.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium text-slate-900">
                    {clause.rawTextEn}
                  </div>
                  <div className="text-xs text-slate-500">{clause.rawTextKo}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${getNoteBadgeStyle(
                      clause.noteType
                    )}`}
                  >
                    {clause.noteType}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Stage 3: Internal vs External Property Mapping */}
      <section
        className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm transition-opacity duration-300 ${
          activeStage >= 3 ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="text-xs font-mono font-medium text-indigo-700">Stage 3</div>
            <h2 className="text-lg font-semibold text-slate-900">
              Internal (in:) vs. External (ex:) RDF Property Mapping
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              KDC Subject
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
              Internal (in:)
            </span>
            <span className="inline-flex items-center gap-1.5 text-indigo-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
              External (ex:)
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {pipelineResult.clauses.map((clause) => {
            const isInternal = clause.scope === 'internal';
            return (
              <div
                key={clause.id}
                className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50"
              >
                {/* Subject */}
                <div className="md:col-span-3 flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <span className="font-mono text-xs font-bold text-amber-800">
                    {pipelineResult.kdcUri}
                  </span>
                  <span className="text-xs text-amber-900 truncate">
                    {pipelineResult.titleKo}
                  </span>
                </div>

                {/* Arrow + Predicate */}
                <div className="md:col-span-4 flex items-center justify-center gap-2">
                  <ArrowRight className="w-4 h-4 text-slate-400 hidden md:block shrink-0" />
                  <div
                    className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold flex items-center gap-2 ${
                      isInternal
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-indigo-50 border-indigo-300 text-indigo-800'
                    }`}
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>{clause.property}</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 hidden md:block shrink-0" />
                </div>

                {/* Object */}
                <div
                  className={`md:col-span-5 rounded-lg px-3 py-2 border ${
                    isInternal
                      ? 'bg-white border-emerald-200 text-slate-800'
                      : 'bg-indigo-50/60 border-indigo-200 text-indigo-950'
                  }`}
                >
                  <div className="text-xs font-mono font-medium">
                    {clause.objectIsLiteral ? `"${clause.objectLabelEn}"@en` : clause.objectId}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage 4: Serialized RDF Output + Push to 3D Graph */}
      <section
        className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm transition-opacity duration-300 ${
          activeStage >= 4 ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="text-xs font-mono font-medium text-slate-600">Stage 4</div>
            <h2 className="text-lg font-semibold text-slate-900">
              Machine-Readable RDF Serialization ({pipelineResult.triples.length} Triples)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setRdfFormat('turtle')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  rdfFormat === 'turtle'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Turtle (.ttl)
              </button>
              <button
                onClick={() => setRdfFormat('jsonld')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  rdfFormat === 'jsonld'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                JSON-LD
              </button>
            </div>

            <button
              onClick={handleCopyRdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy RDF'}</span>
            </button>

            <button
              onClick={handlePush}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Push to 3D Knowledge Graph</span>
            </button>
          </div>
        </div>

        {pushedCount !== null && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {pushedCount > 0
                  ? `Added ${pushedCount} new RDF triple${pushedCount === 1 ? '' : 's'} for ${pipelineResult.kdcUri} into the live in-memory triple store.`
                  : `All triples for ${pipelineResult.kdcUri} are already synchronized in the live 3D Knowledge Graph.`}
              </span>
            </div>
            <button
              onClick={onGoTo3DGraph}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/60 transition-colors cursor-pointer shrink-0"
            >
              <Network className="w-3.5 h-3.5" />
              <span>Open 3D Graph</span>
            </button>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 overflow-x-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2 font-mono">
            <FileCode2 className="w-3.5 h-3.5" />
            <span>
              {rdfFormat === 'turtle'
                ? `kdc_${pipelineResult.kdcCode}.ttl`
                : `kdc_${pipelineResult.kdcCode}.jsonld`}
            </span>
          </div>
          <pre className="font-mono text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre">
            {rdfFormat === 'turtle' ? pipelineResult.turtle : pipelineResult.jsonLd}
          </pre>
        </div>
      </section>
    </div>
  );
};
