import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  GitBranch,
  Play,
  Sparkles,
} from 'lucide-react';
import { CLASSIFIER_PRESETS, ClassifierPreset } from '../data/kdcDataset';
import {
  ClassificationResult,
  KDCRDFTripleStore,
  RDFNodeMeta,
  RDFTriple,
} from '../engine/rdfEngine';
import { Graph3DView } from './Graph3DView';

interface ClassifierViewProps {
  store: KDCRDFTripleStore;
  nodes: RDFNodeMeta[];
  triples: RDFTriple[];
}

export const ClassifierView: React.FC<ClassifierViewProps> = ({
  store,
  nodes,
  triples,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(CLASSIFIER_PRESETS[1].id);
  const [title, setTitle] = useState<string>(CLASSIFIER_PRESETS[1].title);
  const [description, setDescription] = useState<string>(CLASSIFIER_PRESETS[1].description);
  const [result, setResult] = useState<ClassificationResult>(() =>
    store.classifyDocument(CLASSIFIER_PRESETS[1].title, CLASSIFIER_PRESETS[1].description)
  );

  const handleSelectPreset = (preset: ClassifierPreset) => {
    setSelectedPresetId(preset.id);
    setTitle(preset.title);
    setDescription(preset.description);
    setResult(store.classifyDocument(preset.title, preset.description));
  };

  const handleRunClassifier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !description.trim()) return;
    setResult(store.classifyDocument(title, description));
  };

  const phaseBadgeClass = (phase: string) => {
    switch (phase) {
      case 'Redirect':
        return 'bg-amber-50 border-amber-300 text-amber-900';
      case 'RuleCheck':
        return 'bg-emerald-50 border-emerald-300 text-emerald-900';
      case 'Synthesize':
        return 'bg-indigo-50 border-indigo-300 text-indigo-900';
      case 'Finalize':
        return 'bg-slate-900 border-slate-900 text-white';
      default:
        return 'bg-slate-100 border-slate-200 text-slate-700';
    }
  };

  const confidencePct = useMemo(
    () => `${Math.round(result.confidence * 100)}%`,
    [result.confidence]
  );

  return (
    <div className="space-y-8 pb-12">
      {/* Input Playground Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Multi-Hop RDF Graph Traversal · Automated Classification Playground
            </div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Linked Data Automated KDC Classifier
            </h1>
            <p className="text-sm text-slate-600">
              Test how <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">in:hasInstruction</code> and{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">ex:useTable</code> rules resolve semantic traps where keyword matching fails.
            </p>
          </div>
        </div>

        {/* 1-Click Presets */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-500">
            1-Click Benchmark Bibliographic Records
          </div>
          <div className="flex flex-wrap gap-2">
            {CLASSIFIER_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id && title === preset.title;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Title & Description Form */}
        <form onSubmit={handleRunClassifier} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Book / Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter book title..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Abstract / Subject Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter topical description..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>Classify</span>
            </button>
          </div>
        </form>
      </section>

      {/* Classification Outcome Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Naive Baseline */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                <span>Naive Keyword Baseline (No Notes)</span>
              </div>
              {result.wasRedirected ? (
                <span className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                  Misclassified
                </span>
              ) : (
                <span className="text-xs font-medium text-slate-500">Baseline Match</span>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-mono font-bold text-slate-700 tabular-nums">
                  {result.naiveKeywordGuess.kdcCode}
                </span>
                <span className="text-base font-semibold text-slate-800">
                  {result.naiveKeywordGuess.labelKo}
                </span>
              </div>
              <div className="text-sm text-slate-600">{result.naiveKeywordGuess.labelEn}</div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {result.naiveKeywordGuess.reason}
            </p>
          </div>

          <div className="text-xs text-slate-500 pt-3 border-t border-slate-100">
            Extracted concepts:{' '}
            <span className="font-mono text-slate-700">
              {result.extractedConcepts.join(', ') || 'none'}
            </span>
          </div>
        </div>

        {/* Linked Data Graph Result */}
        <div className="lg:col-span-7 bg-white border border-emerald-300 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Linked Data Graph Traversal Prediction</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {result.wasRedirected && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
                    <GitBranch className="w-3 h-3" />
                    <span>Rule-Redirected from {result.naiveKeywordGuess.kdcCode}</span>
                  </span>
                )}
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  Confidence: {confidencePct}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-mono font-bold text-amber-900 tabular-nums">
                    {result.predictedKdc.synthesizedDisplay ?? result.predictedKdc.kdcCode}
                  </span>
                  <span className="text-lg font-semibold text-slate-900">
                    {result.predictedKdc.labelKo}
                  </span>
                </div>
                <div className="text-sm font-medium text-slate-700">
                  {result.predictedKdc.labelEn}
                </div>
              </div>

              {result.predictedKdc.synthesizedSuffix && (
                <div className="bg-white border border-indigo-200 rounded-lg px-3 py-2 text-xs shrink-0">
                  <div className="text-indigo-700 font-semibold">Synthesized Form Notation</div>
                  <div className="font-mono text-slate-800 mt-0.5">
                    {result.predictedKdc.kdcCode} + {result.predictedKdc.synthesizedSuffix} →{' '}
                    <span className="font-bold">{result.predictedKdc.synthesizedDisplay}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <BookMarked className="w-3.5 h-3.5 text-amber-600" />
              <span>Matched Nodes: <strong className="tabular-nums">{result.matchedNodeIds.length}</strong></span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Traversed Triples: <strong className="tabular-nums">{result.matchedTripleIds.length}</strong></span>
            </span>
          </div>
        </div>
      </section>

      {/* Trace + Live 3D Highlighted Reasoning Path */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Logical Justification Trace */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Explainable AI Audit Trail</div>
            <h2 className="text-lg font-semibold text-slate-900">
              Logical Justification Trace
            </h2>
          </div>

          <div className="space-y-3">
            {result.steps.map((step) => (
              <div
                key={step.stepNumber}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-white border border-slate-300 text-xs font-mono font-semibold text-slate-800 inline-flex items-center justify-center tabular-nums">
                      {step.stepNumber}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{step.title}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${phaseBadgeClass(
                      step.phase
                    )}`}
                  >
                    {step.phase}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-8">
                  {step.detail}
                </p>

                {(step.predicate || (step.fromNodeId && step.toNodeId)) && (
                  <div className="pl-8 flex flex-wrap items-center gap-2 text-xs font-mono">
                    {step.fromNodeId && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                        {step.fromNodeId}
                      </span>
                    )}
                    {step.predicate && (
                      <>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span
                          className={`px-2 py-0.5 rounded border font-semibold ${
                            step.scope === 'external'
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          }`}
                        >
                          {step.predicate}
                        </span>
                      </>
                    )}
                    {step.toNodeId && (
                      <>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                          {step.toNodeId}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 3D Highlighted Reasoning Preview */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Live 3D Subgraph Spotlight</div>
              <h2 className="text-lg font-semibold text-slate-900">
                Matched &amp; Redirected Triple Path
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {result.matchedNodeIds.length} active nodes
            </span>
          </div>

          <Graph3DView
            nodes={nodes}
            triples={triples}
            highlightNodeIds={result.matchedNodeIds}
            highlightTripleIds={result.matchedTripleIds}
            compact
          />
        </div>
      </section>
    </div>
  );
};
