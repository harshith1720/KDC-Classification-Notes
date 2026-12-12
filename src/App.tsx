import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import { INITIAL_KDC_NODES, INITIAL_KDC_TRIPLES } from './data/kdcDataset';
import {
  KDCRDFTripleStore,
  PipelineConversionResult,
  RDFNodeMeta,
  RDFTriple,
} from './engine/rdfEngine';
import { AppView, OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { Graph3DView } from './components/Graph3DView';
import { ClassifierView } from './components/ClassifierView';
import { BackendCodeDrawer } from './components/BackendCodeDrawer';

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pipeline', label: 'Note Pipeline' },
  { id: 'graph3d', label: '3D Knowledge Graph' },
  { id: 'classifier', label: 'Classifier' },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [isCodeDrawerOpen, setIsCodeDrawerOpen] = useState<boolean>(false);

  // Persistent in-memory RDF Triple Store instance
  const store = useMemo(
    () => new KDCRDFTripleStore(INITIAL_KDC_NODES, INITIAL_KDC_TRIPLES),
    []
  );

  const [nodes, setNodes] = useState<RDFNodeMeta[]>(() => store.getNodes());
  const [triples, setTriples] = useState<RDFTriple[]>(() => store.getTriples());

  const syncGraphState = () => {
    setNodes(store.getNodes());
    setTriples(store.getTriples());
  };

  const handlePushToGraph = (result: PipelineConversionResult): number => {
    const added = store.addTriples(result.nodes, result.triples);
    syncGraphState();
    return added;
  };

  const handleResetCustomTriples = () => {
    store.resetCustomTriples();
    syncGraphState();
  };

  const customTripleCount = useMemo(
    () => triples.filter((t) => t.isCustom).length,
    [triples]
  );

  const liveTurtleOutput = useMemo(
    () => store.serializeTurtle(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [triples, nodes]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Sticky Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Title */}
          <button
            onClick={() => setActiveView('overview')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-amber-700 transition-colors"
          >
            KDC Linked Data
          </button>

          {/* Zone 2: 4 Concise Single-Line Navigation Links */}
          <nav
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
            aria-label="Primary sections"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={`relative py-5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-slate-950 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            <button
              onClick={() => setIsCodeDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Code2 className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">View Backend Code</span>
              <span className="sm:hidden">Code</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {activeView === 'overview' && (
          <OverviewView
            onNavigate={setActiveView}
            totalTriples={triples.length}
            totalNodes={nodes.length}
          />
        )}

        {activeView === 'pipeline' && (
          <PipelineView
            store={store}
            onPushToGraph={handlePushToGraph}
            onGoTo3DGraph={() => setActiveView('graph3d')}
          />
        )}

        {activeView === 'graph3d' && (
          <Graph3DView
            nodes={nodes}
            triples={triples}
            onResetCustomTriples={handleResetCustomTriples}
            customTripleCount={customTripleCount}
          />
        )}

        {activeView === 'classifier' && (
          <ClassifierView store={store} nodes={nodes} triples={triples} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            KDC Linked Data Explorer · Based on Park &amp; Lee (DCMI 2026)
          </div>
          <div className="flex items-center gap-3 tabular-nums">
            <span>{triples.length} RDF triples in memory</span>
            <span aria-hidden="true">·</span>
            <span>{nodes.length} graph nodes</span>
          </div>
        </div>
      </footer>

      {/* Backend Code Drawer */}
      <BackendCodeDrawer
        isOpen={isCodeDrawerOpen}
        onClose={() => setIsCodeDrawerOpen(false)}
        liveTurtleOutput={liveTurtleOutput}
        tripleCount={triples.length}
      />
    </div>
  );
}
