import React from 'react';
import { Plus } from 'lucide-react';

export default function FloatingDock({
  activeTab = 'overview',
  activeSubTab = 'all',
  setActiveSubTab,
  onQuickAction,
}) {
  const subTabsByModule = {
    overview: [
      { id: 'all', label: 'Overview' },
      { id: 'balance', label: 'Carteiras' },
      { id: 'cards', label: 'Cartões' },
      { id: 'history', label: 'Trades Recentes' },
    ],
    goals: [
      { id: 'all', label: 'Todas as Metas' },
      { id: 'targets', label: 'Profit Targets' },
      { id: 'safeguards', label: 'Travas Contratuais' },
      { id: 'buffer', label: 'Buffer de Saque' },
    ],
    'monte-carlo': [
      { id: 'all', label: 'Visão Completa' },
      { id: 'fan', label: 'Fan Chart' },
      { id: 'aronson', label: 'Teste Aronson' },
      { id: 'ctrader', label: 'Suite cTrader' },
      { id: 'derisk', label: 'Matriz De-Risk' },
    ],
    stability: [
      { id: 'all', label: 'Visão Completa' },
      { id: 'heatmap', label: 'Heatmap 2D' },
      { id: 'sensitivity', label: 'Sensibilidade' },
      { id: 'leaderboard', label: 'Passes Top' },
    ],
    rules: [
      { id: 'all', label: 'Estúdio de Regras' },
      { id: 'new', label: 'Nova Regra' },
    ],
    report: [
      { id: 'all', label: 'Dossier Executivo' },
      { id: 'print', label: 'Imprimir / PDF' },
    ],
  };

  const tabs = subTabsByModule[activeTab] || subTabsByModule.overview;

  return (
    <nav className="fixed bottom-3 md:bottom-4 left-1/2 -translate-x-1/2 z-40 transition-all duration-300">
      <div className="glass-capsule h-12 px-2.5 rounded-full flex items-center space-x-1 shadow-2xl">
        {tabs.map((tab) => {
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 select-none ${
                isActive
                  ? 'bg-white text-slate-950 font-semibold shadow-md scale-[1.02]'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          );
        })}

        {/* Plus Action Button */}
        {onQuickAction && (
          <button
            onClick={onQuickAction}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all ml-1 border border-white/10 hover:border-white/25 shadow-sm"
            aria-label="Ação Rápida"
            title="Carregar Ficheiro de Trades (.xlsx)"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>
    </nav>
  );
}

