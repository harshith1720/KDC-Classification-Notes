import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, FileCode, Terminal, X } from 'lucide-react';
import rdfEngineSource from '../engine/rdfEngine.ts?raw';
import kdcDatasetSource from '../data/kdcDataset.ts?raw';
import graph3DSource from './Graph3DView.tsx?raw';
import {
  BackendCodeFile,
  PYTHON_CLASSIFIER_PY,
  PYTHON_MAIN_PY,
  PYTHON_ONTOLOGY_PY,
  PYTHON_PARSER_PY,
} from '../data/pythonReferenceFiles';

interface BackendCodeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  liveTurtleOutput: string;
  tripleCount: number;
}

export const BackendCodeDrawer: React.FC<BackendCodeDrawerProps> = ({
  isOpen,
  onClose,
  liveTurtleOutput,
  tripleCount,
}) => {
  const files: BackendCodeFile[] = useMemo(
    () => [
      {
        id: 'rdfEngine',
        filename: 'rdfEngine.ts',
        language: 'typescript',
        runtimeLabel: 'Live In-Browser Engine',
        judgeCallout:
          'Powers the real-time in-memory RDF Triple Store, rule-based Korean/English note parser, W3C Turtle & JSON-LD serializer, and multi-hop graph traversal classifier.',
        content: rdfEngineSource,
      },
      {
        id: 'kdcDataset',
        filename: 'kdcDataset.ts',
        language: 'typescript',
        runtimeLabel: 'Live In-Browser Dataset',
        judgeCallout:
          'Encodes Table 1 (KDC 6th Edition note distribution), Table 2 (7 ontology properties), Figure 2 presets (026 일반 도서관), and benchmark test records.',
        content: kdcDatasetSource,
      },
      {
        id: 'graph3d',
        filename: 'Graph3DView.tsx',
        language: 'typescript',
        runtimeLabel: 'Live Three.js WebGL',
        judgeCallout:
          'Renders the light-mode 3D force-directed knowledge graph with composite node geometries, directional edge particles, raycasting, and projected DOM labels.',
        content: graph3DSource,
      },
      {
        id: 'py_ontology',
        filename: 'python_rdflib/ontology.py',
        language: 'python',
        runtimeLabel: 'Python rdflib Reference',
        judgeCallout:
          'Defines formal rdflib.Namespace bindings (kdc:, in:, ex:, table:, ddc:) and OWL object properties separating Internal vs. External KDC relations.',
        content: PYTHON_ONTOLOGY_PY,
      },
      {
        id: 'py_parser',
        filename: 'python_rdflib/parser.py',
        language: 'python',
        runtimeLabel: 'Python rdflib Reference',
        judgeCallout:
          'Parses unstructured Korean/English KDC 6th Edition note blocks into rdflib.Graph triples using deterministic clause classification patterns.',
        content: PYTHON_PARSER_PY,
      },
      {
        id: 'py_classifier',
        filename: 'python_rdflib/classifier.py',
        language: 'python',
        runtimeLabel: 'Python SPARQL Classifier',
        judgeCallout:
          'Executes SPARQL queries over parsed KDC triples to enforce in:hasInstruction redirections (ClassElsewhere) and ex:useTable notation synthesis.',
        content: PYTHON_CLASSIFIER_PY,
      },
      {
        id: 'py_main',
        filename: 'python_rdflib/main.py',
        language: 'python',
        runtimeLabel: 'FastAPI Reference',
        judgeCallout:
          'Production REST microservice exposing /api/parse-note, /api/graph/turtle, and /api/classify endpoints matching the browser engine.',
        content: PYTHON_MAIN_PY,
      },
      {
        id: 'live_ttl',
        filename: 'generated_graph.ttl',
        language: 'turtle',
        runtimeLabel: `Live Output (${tripleCount} triples)`,
        judgeCallout:
          'Dynamically serialized W3C Turtle output reflecting all triples currently loaded in the live Knowledge Graph (including any custom notes pushed from the Pipeline view).',
        content: liveTurtleOutput,
      },
    ],
    [liveTurtleOutput, tripleCount]
  );

  const [activeFileId, setActiveFileId] = useState<string>('rdfEngine');
  const [copied, setCopied] = useState<boolean>(false);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) ?? files[0],
    [files, activeFileId]
  );

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Backend RDF Engine & Python Reference Code"
    >
      <div className="w-full max-w-5xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Top Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5 text-amber-700" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                RDF Engine &amp; Backend Architecture Inspector
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Live TypeScript Browser Engine · Python rdflib + FastAPI Reference · Dynamic Turtle Serialization
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-medium hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy File'}</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close code drawer"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* File Tabs */}
        <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
          {files.map((file) => {
            const isActive = file.id === activeFile.id;
            const isPython = file.language === 'python';
            const isTurtle = file.language === 'turtle';
            return (
              <button
                key={file.id}
                onClick={() => setActiveFileId(file.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-white border-slate-300 text-slate-900 font-semibold shadow-xs'
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                {isPython ? (
                  <Terminal className="w-3.5 h-3.5 text-indigo-600" />
                ) : isTurtle ? (
                  <FileCode className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <FileCode className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>{file.filename}</span>
              </button>
            );
          })}
        </div>

        {/* Judge Architecture Callout */}
        <div className="px-6 py-3 bg-amber-50/60 border-b border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900">Architecture Note:</strong> {activeFile.judgeCallout}
          </p>
          <span className="text-[11px] font-mono font-semibold text-amber-900 bg-white border border-amber-200 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto">
            {activeFile.runtimeLabel}
          </span>
        </div>

        {/* Light-Mode Code Viewport */}
        <div className="flex-1 overflow-auto bg-[#F8FAFC] p-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{activeFile.filename}</span>
              <span className="tabular-nums">
                {activeFile.content.split('\n').length} lines
              </span>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-800 leading-relaxed overflow-x-auto">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
