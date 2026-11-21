import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Activity, ShieldCheck, Layers, FileText, PanelLeftOpen, PanelLeftClose } from 'lucide-react';

export default function Header({ activeTab, simulationData, isSimulating, isCollapsed, onToggleCollapse }) {
  const { isDark } = useTheme();

  const tabConfig = {
    simulator: {
      badge: 'SIMULATOR',
      title: 'Simulador Monte Carlo & Barreiras Absorventes',
      subtitle: 'Avaliação de regras de mesas proprietárias com testes estocásticos e de-risk',
      icon: Activity,
    },
    stability: {
      badge: 'LAB ANTI-OVERFITTING',
      title: 'Análise de Estabilidade de Parâmetros',
      subtitle: 'Detecção de platôs estáveis vs picos de curve-fitting a partir de passes cTrader',
      icon: Layers,
    },
    rules: {
      badge: 'RULES STUDIO',
      title: 'Estúdio de Regras Contratuais',
      subtitle: 'Configurador e editor visual de regras JSON para Apex, Topstep, E8 e personalizadas',
      icon: ShieldCheck,
    },
    report: {
      badge: 'EXECUTIVE DOSSIER',
      title: 'Dossier Institucional de Auditoria',
      subtitle: 'Relatório formal de performance quantitativa formatado para exportação em PDF',
      icon: FileText,
    },
  };

  const current = tabConfig[activeTab] || tabConfig.simulator;
  const TabIcon = current.icon;

  return (
    <header
      className={`px-6 py-3.5 border-b transition-colors duration-300 flex items-center justify-between no-print ${
        isDark
          ? 'bg-[#0B0F19]/90 border-white/[0.08] backdrop-blur-md'
          : 'bg-white/90 border-slate-200 backdrop-blur-md shadow-sm'
      }`}
    >
      {/* Left: Sidebar Toggle + Breadcrumbs & Module Title */}
      <div className="flex items-center space-x-3.5">
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
            className={`p-2 rounded-xl border transition-all flex items-center justify-center ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.08]'
                : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-cyan-400" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}

        <div
          className={`p-2 rounded-xl flex items-center justify-center ${
            isDark ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-blue-50 text-blue-700 border border-blue-200'
          }`}
        >
          <TabIcon className="w-4 h-4" />
        </div>

        <div>
          <div className="flex items-center space-x-2">
            <span
              className={`text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.2 rounded border ${
                isDark
                  ? 'bg-white/[0.04] border-white/[0.1] text-cyan-400'
                  : 'bg-slate-100 border-slate-300 text-blue-800'
              }`}
            >
              {current.badge}
            </span>
            <span className="text-slate-500 text-xs font-mono">•</span>
            <span className={`text-xs font-mono font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {current.title}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate max-w-xl">
            {current.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Active Firm / Account Spec & Engine Status */}
      <div className="flex items-center space-x-3">
        {simulationData?.metadata && (
          <div
            className={`hidden md:flex items-center space-x-2.5 px-3 py-1.5 rounded-xl border text-xs font-mono ${
              isDark
                ? 'bg-black/30 border-white/[0.08] text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <span className="text-slate-400">Ativo:</span>
            <span className="font-bold text-cyan-400">{simulationData.metadata.firm_name}</span>
            <span className="text-slate-500 font-mono">/</span>
            <span className="font-semibold text-emerald-400">${simulationData.metadata.account_size.toLocaleString()}</span>
            <span className="text-[10px] text-slate-400 uppercase">({simulationData.metadata.trailing_mode})</span>
          </div>
        )}

        <div
          className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl border text-xs font-mono font-medium transition-all ${
            isSimulating
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse'
              : isDark
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isSimulating ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
            }`}
          />
          <span>{isSimulating ? 'Simulando Monte Carlo...' : 'Motor Pronto'}</span>
        </div>
      </div>
    </header>
  );
}
