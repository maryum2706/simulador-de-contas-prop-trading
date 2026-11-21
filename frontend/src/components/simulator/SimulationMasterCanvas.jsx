import React, { useState, useRef, useEffect } from 'react';
import gsap from 'gsap';
import { useTheme } from '../../context/ThemeContext';
import { Cpu, TrendingUp, DollarSign, Columns2, Square } from 'lucide-react';
import StageWindow from '../stageshow/StageWindow';
import SegmentedPills from '../stageshow/SegmentedPills';

import MonteCarloFanChart from './MonteCarloFanChart';
import EquityDrawdownChart from './EquityDrawdownChart';
import CashFlowTimelineChart from './CashFlowTimelineChart';

export default function SimulationMasterCanvas({ stats, monteCarlo, cashflow, rulesSnapshot }) {
  const { isDark } = useTheme();
  const [activeView, setActiveView] = useState('fan_chart');
  const [isSplitView, setIsSplitView] = useState(false);
  const chartContainerRef = useRef(null);

  const viewOptions = [
    { id: 'fan_chart', label: 'Cone Monte Carlo', icon: Cpu },
    { id: 'equity', label: 'Curva Histórica & DD', icon: TrendingUp },
    { id: 'cashflow', label: 'Fluxo de Caixa Real', icon: DollarSign },
  ];

  const target = rulesSnapshot?.eval?.profit_target || 3000;
  const floor = -(rulesSnapshot?.eval?.drawdown_buffer || 2500);

  // GSAP Smooth Transition between views
  useEffect(() => {
    if (!chartContainerRef.current) return;
    gsap.fromTo(
      chartContainerRef.current,
      { opacity: 0.2, y: 10 },
      { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }
    );
  }, [activeView, isSplitView]);

  return (
    <StageWindow
      title="Motor Quantitativo & Visualização Estocástica"
      subtitle={
        activeView === 'fan_chart'
          ? 'Cone de Probabilidade com Barreiras Absorventes'
          : activeView === 'equity'
            ? 'Histórico de Capital Acumulado & Drawdown Subaquático'
            : 'Linha do Tempo Cronológica de Saques & Taxas (JJ Simon)'
      }
      icon={activeView === 'fan_chart' ? Cpu : (activeView === 'equity' ? TrendingUp : DollarSign)}
      actions={
        <div className="flex items-center space-x-2">
          <SegmentedPills
            options={viewOptions}
            value={activeView}
            onChange={(val) => {
              setActiveView(val);
              if (isSplitView) setIsSplitView(false);
            }}
          />

          <button
            type="button"
            onClick={() => setIsSplitView(!isSplitView)}
            title={isSplitView ? 'Ver tela única' : 'Ver lado a lado'}
            className={`p-1.5 rounded-lg border text-xs font-mono transition-colors flex items-center space-x-1 ${
              isSplitView
                ? isDark ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-blue-100 text-blue-800 border-blue-300'
                : isDark ? 'bg-white/[0.04] text-slate-400 border-white/[0.08] hover:text-white' : 'bg-slate-100 text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            {isSplitView ? <Square className="w-3.5 h-3.5" /> : <Columns2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isSplitView ? 'Unificado' : 'Lado a Lado'}</span>
          </button>
        </div>
      }
      noPadding={false}
    >
      <div ref={chartContainerRef}>
        {isSplitView ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={`rounded-xl border p-3 ${isDark ? 'border-white/[0.08] bg-white/[0.02]' : 'border-slate-200 bg-slate-50/50'}`}>
              <div className="text-xs font-mono font-semibold text-cyan-400 mb-2 flex items-center space-x-1.5">
                <Cpu className="w-3.5 h-3.5" />
                <span>Cone Monte Carlo</span>
              </div>
              <MonteCarloFanChart
                data={monteCarlo.fan_chart}
                target={target}
                floor={floor}
                noCardWrapper={true}
              />
            </div>
            <div className={`rounded-xl border p-3 ${isDark ? 'border-white/[0.08] bg-white/[0.02]' : 'border-slate-200 bg-slate-50/50'}`}>
              <div className="text-xs font-mono font-semibold text-emerald-400 mb-2 flex items-center space-x-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Curva Histórica & DD</span>
              </div>
              <EquityDrawdownChart data={stats.equity_curve} noCardWrapper={true} />
            </div>
          </div>
        ) : (
          <div>
            {activeView === 'fan_chart' && (
              <MonteCarloFanChart
                data={monteCarlo.fan_chart}
                target={target}
                floor={floor}
                noCardWrapper={true}
              />
            )}

            {activeView === 'equity' && (
              <EquityDrawdownChart data={stats.equity_curve} noCardWrapper={true} />
            )}

            {activeView === 'cashflow' && (
              <CashFlowTimelineChart cashflow={cashflow} noCardWrapper={true} />
            )}
          </div>
        )}
      </div>

      {/* Footer Info / Quantitative Engine Status (placed at bottom-left to free top header completely) */}
      <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono">
        <div className="flex items-center space-x-2 text-cyan-400">
          <span className="p-1 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 inline-flex items-center justify-center">
            {activeView === 'fan_chart' ? (
              <Cpu className="w-3.5 h-3.5" />
            ) : activeView === 'equity' ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <DollarSign className="w-3.5 h-3.5" />
            )}
          </span>
          <span className="font-semibold text-slate-200">
            {isSplitView
              ? 'Modo Dual Estocástico'
              : viewOptions.find((o) => o.value === activeView)?.label || activeView.toUpperCase()}
          </span>
          <span className="text-slate-500 hidden sm:inline">•</span>
          <span className="text-slate-400 hidden sm:inline">
            {isSplitView
              ? 'Comparativo Simultâneo: Cone Monte Carlo + Curva Histórica'
              : activeView === 'fan_chart'
              ? 'Simulação Estocástica de Trajetórias (1000 iterações)'
              : activeView === 'equity'
              ? 'Mapeamento Contínuo de Equity & Drawdown'
              : 'Fluxo Real de Capital Líquido & Regras de Retirada'}
          </span>
        </div>

        <div className="text-[10px] text-slate-500 font-mono hidden md:block">
          FastAPI Quant Engine • Ativo
        </div>
      </div>
    </StageWindow>
  );
}
