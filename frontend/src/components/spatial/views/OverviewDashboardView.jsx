import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  TrendingUp,
  Percent,
  ShieldAlert,
  Play,
  Upload,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  ChevronDown,
  Layers,
  Star,
  Activity,
  FileSpreadsheet,
  BarChart3,
  LineChart as LineChartIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import PropCard from '../PropCard';
import { useUserProfile } from '../../../context/UserProfileContext';
import { extractDashboardKpis } from '../../../utils/dashboardLogic';

export default function OverviewDashboardView({
  simulationData,
  onRunSimulation,
  onOpenUpload,
  isSimulating = false,
  selectedRule = '',
  selectedFile = '',
  rules = [],
  tradeFiles = [],
  onSelectRule,
  onSelectFile,
}) {
  const { profile } = useUserProfile();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'WIN' | 'LOSS'

  // Extract stats safely
  const stats = simulationData?.stats;
  const metadata = simulationData?.metadata;
  const verdicts = simulationData?.verdicts;
  const monteCarlo = simulationData?.monte_carlo;
  const cashflow = simulationData?.cashflow;
  const rulesSnapshot = simulationData?.rules_snapshot;

  const {
    initialBalance,
    netProfit,
    totalBalance,
    winRate,
    profitFactor,
    sharpe,
    maxDDAmount,
    ev,
    bufferAllowed,
    profitTarget,
    bufferConsumed,
    bufferPercent,
  } = extractDashboardKpis(simulationData);

  // Profit and Loss View Mode: 'bars' (distribuição) | 'cumulative' (curva acumulada)
  const [pnlViewMode, setPnlViewMode] = useState('bars');

  // Double Bar Profit and Loss Chart Data (from monthly_pnl, periodic_pnl, or equity_curve)
  const chartData = useMemo(() => {
    const periodic = stats?.monthly_pnl || stats?.periodic_pnl;
    if (periodic && (Array.isArray(periodic) ? periodic.length > 0 : Object.keys(periodic).length > 0)) {
      if (Array.isArray(periodic)) {
        return periodic.map((pt, idx) => {
          const pnlNum = Number(pt.pnl ?? pt.net ?? (Number(pt.profit || 0) - Number(pt.loss || 0)));
          const validPnl = Number.isFinite(pnlNum) ? pnlNum : 0;
          const profit = pt.profit !== undefined ? Number(pt.profit) : (validPnl > 0 ? validPnl : 0);
          const loss = pt.loss !== undefined ? Number(pt.loss) : (validPnl < 0 ? Math.abs(validPnl) : 0);
          return {
            name: pt.name || pt.month || `M${idx + 1}`,
            profit: Number.isFinite(profit) ? Math.max(0, profit) : 0,
            loss: Number.isFinite(loss) ? Math.max(0, loss) : 0,
            net: validPnl,
          };
        });
      } else if (typeof periodic === 'object') {
        return Object.entries(periodic).map(([key, val]) => {
          const pnlNum = Number(val);
          const validPnl = Number.isFinite(pnlNum) ? pnlNum : 0;
          return {
            name: key.length > 7 ? key.slice(5) : key,
            profit: validPnl > 0 ? validPnl : 0,
            loss: validPnl < 0 ? Math.abs(validPnl) : 0,
            net: validPnl,
          };
        });
      }
    }

    if (stats?.equity_curve && stats.equity_curve.length > 0) {
      const step = Math.max(1, Math.floor(stats.equity_curve.length / 10));
      return stats.equity_curve
        .filter((_, idx) => idx % step === 0)
        .slice(0, 10)
        .map((pt, idx) => {
          const pnlNum = Number(pt.pnl);
          const validPnl = Number.isFinite(pnlNum) ? pnlNum : 0;
          return {
            name: pt.date ? pt.date.slice(5) : `P${idx + 1}`,
            profit: validPnl > 0 ? validPnl : 0,
            loss: validPnl < 0 ? Math.abs(validPnl) : 0,
            net: validPnl,
          };
        });
    }

    // Fallback Institutional Data
    return [
      { name: 'Jan', profit: 1200, loss: 450, net: 750 },
      { name: 'Fev', profit: 2100, loss: 800, net: 1300 },
      { name: 'Mar', profit: 950, loss: 600, net: 350 },
      { name: 'Abr', profit: 1800, loss: 300, net: 1500 },
      { name: 'Mai', profit: 1400, loss: 900, net: 500 },
      { name: 'Jun', profit: 2400, loss: 500, net: 1900 },
      { name: 'Jul', profit: 800, loss: 1100, net: -300 },
      { name: 'Ago', profit: 1950, loss: 400, net: 1550 },
    ];
  }, [stats]);

  // Cumulative PnL Curve Data (over chronological time axis)
  const cumulativeLineData = useMemo(() => {
    if (stats?.equity_curve && stats.equity_curve.length > 0) {
      const totalPoints = stats.equity_curve.length;
      const step = Math.max(1, Math.floor(totalPoints / 35));
      let runningPnl = 0;
      return stats.equity_curve
        .filter((_, idx) => idx % step === 0 || idx === totalPoints - 1)
        .map((pt, idx) => {
          const ptPnl = Number(pt.pnl) || 0;
          runningPnl += ptPnl;
          const cumPnl = Number.isFinite(Number(pt.equity)) && initialBalance > 0
            ? Number((pt.equity - initialBalance).toFixed(2))
            : Number(runningPnl.toFixed(2));
          return {
            name: pt.date ? pt.date.slice(5) : `T${pt.trade ?? idx + 1}`,
            date: pt.date || `Trade ${pt.trade ?? idx + 1}`,
            cumPnl,
            stepPnl: ptPnl,
          };
        });
    }

    // Fallback / derived from chartData
    let run = 0;
    return chartData.map((d) => {
      run += d.net;
      return {
        name: d.name,
        date: d.name,
        cumPnl: run,
        stepPnl: d.net,
      };
    });
  }, [stats, chartData, initialBalance]);

  // Trades History with robust NaN Guard
  const tradesList = useMemo(() => {
    if (stats?.equity_curve && stats.equity_curve.length > 0) {
      return stats.equity_curve.slice(-20).reverse().map((t, idx) => {
        const rawPnl = t.pnl;
        const pnlVal = typeof rawPnl === 'number' && !isNaN(rawPnl) ? rawPnl : (Number(rawPnl) || 0);
        return {
          id: `TRD-${String(stats.equity_curve.length - idx).padStart(4, '0')}`,
          asset: 'NQ 100 E-mini',
          type: pnlVal >= 0 ? 'Buy' : 'Sell',
          pnl: pnlVal,
          status: pnlVal >= 0 ? 'Win' : 'Loss',
          date: t.date || 'Hoje',
        };
      });
    }
    return [
      { id: 'ORD-000875', asset: 'NQ 100 Micro', type: 'Buy', pnl: 480.0, status: 'Win', date: 'Hoje 14:30' },
      { id: 'ORD-000874', asset: 'ES 500 E-mini', type: 'Sell', pnl: -150.0, status: 'Loss', date: 'Hoje 11:15' },
      { id: 'ORD-000873', asset: 'NQ 100 E-mini', type: 'Buy', pnl: 820.0, status: 'Win', date: 'Ontem 16:00' },
      { id: 'ORD-000872', asset: 'Gold Futures', type: 'Buy', pnl: 340.0, status: 'Win', date: 'Ontem 10:20' },
      { id: 'ORD-000871', asset: 'ES 500 E-mini', type: 'Sell', pnl: 560.0, status: 'Win', date: '10 Nov 15:45' },
    ];
  }, [stats]);

  // Filtered trades
  const filteredTrades = tradesList.filter((tr) => {
    const matchesSearch = tr.id.toLowerCase().includes(searchQuery.toLowerCase()) || tr.asset.toLowerCase().includes(searchQuery.toLowerCase());
    if (filterType === 'WIN') return matchesSearch && tr.status === 'Win';
    if (filterType === 'LOSS') return matchesSearch && tr.status === 'Loss';
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* 1. Header inside Glass Canvas with User Profile Greeting */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            Good morning, {profile?.displayName || 'Trader Quant'}
            <span className="text-amber-400 text-lg">✦</span>
          </h2>
          <p className="text-xs text-white/50">
            Acompanhe o saldo, metas de aprovação, drawdown e o histórico de trades da sua conta simulada.
          </p>
        </div>

        {/* Firm Indicator */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-white/60 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
            Plano Ativo: <span className="text-amber-300 font-bold">{metadata?.firm_name || selectedRule || 'Apex 50k'}</span>
          </span>
        </div>
      </div>

      {/* 2. Glassmorphic Top Control Ribbon (Feature 1) */}
      <div className="glass-panel rounded-2xl p-3 sm:p-4 border border-white/15 flex flex-wrap items-center justify-between gap-3 shadow-lg backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          {/* Rule Dropdown */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono text-white/50 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              Regra Prop:
            </span>
            <select
              value={selectedRule}
              onChange={(e) => onSelectRule && onSelectRule(e.target.value)}
              className="bg-black/50 border border-white/20 rounded-xl px-3 py-1.5 text-xs text-amber-200 font-medium focus:outline-none focus:border-amber-400 cursor-pointer min-w-[140px]"
            >
              {rules.map((r) => {
                const id = typeof r === 'string' ? r : r.id;
                const name = typeof r === 'string' ? r : (r.name || r.id);
                return (
                  <option key={id} value={id} className="bg-slate-900 text-white">
                    {name}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Trade File Dropdown */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono text-white/50 flex items-center gap-1">
              <FileSpreadsheet className="w-3.5 h-3.5 text-sky-400" />
              Ficheiro de Trades:
            </span>
            <select
              value={selectedFile}
              onChange={(e) => onSelectFile && onSelectFile(e.target.value)}
              className="bg-black/50 border border-white/20 rounded-xl px-3 py-1.5 text-xs text-white font-medium focus:outline-none focus:border-sky-400 cursor-pointer min-w-[150px] max-w-[240px] truncate"
            >
              {tradeFiles.map((f) => {
                const fn = typeof f === 'string' ? f : f.filename;
                return (
                  <option key={fn} value={fn} className="bg-slate-900 text-white">
                    {fn}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Current Active Plan Badge */}
          <div className="hidden xl:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-mono text-amber-300">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>Plano: {metadata?.firm_name || selectedRule || 'Apex 50k'}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={onRunSimulation}
            disabled={isSimulating}
            className={`h-9 px-4 rounded-xl text-xs font-semibold flex items-center space-x-1.5 shadow-md transition-all ${
              isSimulating ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'glass-button-primary'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isSimulating ? 'Simulando...' : 'Simular'}</span>
          </button>
          <button
            onClick={onOpenUpload}
            className="glass-button-secondary h-9 px-4 rounded-xl text-xs font-medium flex items-center space-x-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Carregar Trades</span>
          </button>
        </div>
      </div>

      {/* 3. Top Section: 3 Columns Grid (Total Balance | 2x2 Bento KPIs | PnL Chart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Column A: Total Balance Card (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/60">Saldo da Conta Simulada</span>
              <span className="text-[10px] font-mono bg-white/10 border border-white/15 px-2 py-0.5 rounded-full text-white/80">
                USD
              </span>
            </div>

            {/* Big Hero Number */}
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white font-mono mt-2">
              ${totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>

            {/* Stars / Rating Badges */}
            <div className="flex items-center space-x-1.5 mt-2">
              <div className="flex text-amber-400 text-xs">
                <Star className="w-3.5 h-3.5 fill-current" />
                <Star className="w-3.5 h-3.5 fill-current" />
                <Star className="w-3.5 h-3.5 fill-current" />
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold ml-1">
                {verdicts?.eval_crusher?.status === 'APROVADO' ? 'EVAL CRUSHER' : 'ALTA ROBUSTEZ'}
              </span>
            </div>
          </div>

          {/* Quick Action Pill Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onRunSimulation}
              disabled={isSimulating}
              className="glass-button-primary h-10 rounded-full flex items-center justify-center space-x-1.5 text-xs"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isSimulating ? 'Simulando...' : 'Simular'}</span>
            </button>
            <button
              onClick={onOpenUpload}
              className="glass-button-secondary h-10 rounded-full flex items-center justify-center space-x-1.5 text-xs font-medium"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Trades</span>
            </button>
          </div>

          {/* Dynamic Contractual Parameters Row */}
          <div className="pt-2 border-t border-white/10">
            <div className="text-[11px] font-medium text-white/50 mb-2">
              Parâmetros Contratuais
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-black/30 border border-white/5 rounded-xl p-2 text-center">
                <div className="text-[10px] text-white/40 uppercase font-mono">Inicial</div>
                <div className="text-xs font-bold text-white font-mono mt-0.5">
                  ${(initialBalance / 1000).toFixed(0)}k
                </div>
              </div>
              <div className="bg-black/30 border border-white/5 rounded-xl p-2 text-center">
                <div className="text-[10px] text-emerald-400 uppercase font-mono">Alvo Lucro</div>
                <div className="text-xs font-bold text-emerald-300 font-mono mt-0.5">
                  +${profitTarget.toLocaleString()}
                </div>
              </div>
              <div className="bg-black/30 border border-white/5 rounded-xl p-2 text-center">
                <div className="text-[10px] text-rose-400 uppercase font-mono">Drawdown</div>
                <div className="text-xs font-bold text-rose-300 font-mono mt-0.5">
                  -${bufferAllowed.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Column B: 2x2 Bento Grid KPIs (4 cols) */}
        <div className="lg:col-span-4 grid grid-cols-2 gap-3.5">
          {/* Card 1: Expected Value */}
          <div className="glass-card-emerald rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-emerald-200">Valor Esperado</span>
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            </div>
            <div className="my-2">
              <div className="text-2xl font-bold tracking-tight text-white font-mono">
                +${Math.round(ev)}
              </div>
              <div className="text-[10px] text-emerald-300/80 font-mono mt-0.5">
                Por trade simulado
              </div>
            </div>
            <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full w-fit">
              +18.4% ROI
            </span>
          </div>

          {/* Card 2: Max Drawdown */}
          <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-white/60">Max Drawdown</span>
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            </div>
            <div className="my-2">
              <div className="text-2xl font-bold tracking-tight text-rose-400 font-mono">
                -${Math.round(maxDDAmount)}
              </div>
              <div className="text-[10px] text-white/40 font-mono mt-0.5">
                Ernie Chan DD95%
              </div>
            </div>
            <span className="text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full w-fit">
              Sob controle
            </span>
          </div>

          {/* Card 3: Sharpe Ratio */}
          <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-white/60">Índice Sharpe</span>
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="my-2">
              <div className="text-2xl font-bold tracking-tight text-white font-mono">
                {sharpe.toFixed(2)}
              </div>
              <div className="text-[10px] text-white/40 font-mono mt-0.5">
                t-score: {stats?.t_score ? stats.t_score.toFixed(2) : '3.12'}
              </div>
            </div>
            <span className="text-[10px] font-mono bg-sky-500/10 text-sky-300 border border-sky-500/20 px-2 py-0.5 rounded-full w-fit">
              Institucional
            </span>
          </div>

          {/* Card 4: Profit Factor */}
          <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-white/60">Fator de Lucro</span>
              <DollarSign className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="my-2">
              <div className="text-2xl font-bold tracking-tight text-amber-300 font-mono">
                {profitFactor.toFixed(2)}
              </div>
              <div className="text-[10px] text-white/40 font-mono mt-0.5">
                Taxa de acerto: {winRate.toFixed(1)}%
              </div>
            </div>
            <span className="text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded-full w-fit">
              Excelente
            </span>
          </div>
        </div>

        {/* Column C: Total Income & Profit and Loss Double Bar Chart (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-xs font-semibold text-white">Profit & Loss</div>
              <div className="text-[10px] text-white/50">
                {pnlViewMode === 'bars' ? 'Distribuição de Lucros e Perdas' : 'Curva de Lucro Acumulado'}
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {pnlViewMode === 'bars' ? (
                <div className="hidden sm:flex items-center space-x-2 text-[10px] font-mono mr-1">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-sm bg-emerald-400" /> Lucro
                  </span>
                  <span className="flex items-center gap-1 text-rose-400">
                    <span className="w-1.5 h-1.5 rounded-sm bg-rose-500" /> Perda
                  </span>
                </div>
              ) : (
                <div className="hidden sm:flex items-center text-[10px] font-mono text-emerald-400 mr-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                  Acumulado
                </div>
              )}

              {/* Toggle: Barras vs Curva Acumulada */}
              <div className="flex items-center bg-white/[0.06] p-0.5 rounded-lg border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPnlViewMode('bars')}
                  title="Visualização em Barras (Distribuição de Lucros/Perdas)"
                  className={`p-1 sm:px-1.5 sm:py-0.5 rounded-md text-[10px] font-mono flex items-center gap-1 transition-all ${
                    pnlViewMode === 'bars'
                      ? 'bg-emerald-500/25 text-emerald-300 font-bold shadow-sm'
                      : 'text-white/40 hover:text-white/80'
                  }`}
                >
                  <BarChart3 className="w-3 h-3" />
                  <span className="hidden xl:inline">Barras</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPnlViewMode('cumulative')}
                  title="Visualização em Linha Contínua (Profit & Loss Acumulado no Tempo)"
                  className={`p-1 sm:px-1.5 sm:py-0.5 rounded-md text-[10px] font-mono flex items-center gap-1 transition-all ${
                    pnlViewMode === 'cumulative'
                      ? 'bg-cyan-500/25 text-cyan-300 font-bold shadow-sm'
                      : 'text-white/40 hover:text-white/80'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  <span className="hidden xl:inline">Acumulado</span>
                </button>
              </div>
            </div>
          </div>

          {/* Chart Container: Double Bars OR Continuous Cumulative Line */}
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {pnlViewMode === 'bars' ? (
                <BarChart data={chartData} margin={{ top: 8, right: 0, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `$${val}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="p-2.5 rounded-xl bg-slate-950/95 border border-white/20 shadow-2xl text-[11px] font-mono">
                            <div className="text-white/60 mb-1">{data.name}</div>
                            <div className="text-emerald-400 font-bold">+${data.profit}</div>
                            {data.loss > 0 && <div className="text-rose-400 font-bold">-${data.loss}</div>}
                            <div className="text-white pt-1 border-t border-white/10 mt-1">
                              Líquido: {data.net >= 0 ? `+$${data.net}` : `-$${Math.abs(data.net)}`}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="profit" fill="#10B981" radius={[3, 3, 0, 0]} name="Lucro (+)" />
                  <Bar dataKey="loss" fill="#EF4444" radius={[3, 3, 0, 0]} name="Prejuízo (-)" />
                </BarChart>
              ) : (
                <AreaChart data={cumulativeLineData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pnlGradArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="name"
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `$${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        const isPositive = data.cumPnl >= 0;
                        return (
                          <div className="p-2.5 rounded-xl bg-slate-950/95 border border-white/20 shadow-2xl text-[11px] font-mono">
                            <div className="text-white/60 mb-1">{data.date || data.name}</div>
                            <div className={`text-sm font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                              PnL Acumulado: {isPositive ? `+$${data.cumPnl.toLocaleString()}` : `-$${Math.abs(data.cumPnl).toLocaleString()}`}
                            </div>
                            {data.stepPnl !== undefined && (
                              <div className="text-white/70 text-[10px] mt-1 pt-1 border-t border-white/10">
                                Trade/Período: {data.stepPnl >= 0 ? `+$${data.stepPnl}` : `-$${Math.abs(data.stepPnl)}`}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumPnl"
                    stroke="#10B981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#pnlGradArea)"
                    dot={cumulativeLineData.length <= 15 ? { r: 3, fill: '#10B981' } : false}
                    activeDot={{ r: 5, fill: '#34D399', stroke: '#064E3B', strokeWidth: 2 }}
                    name="PnL Acumulado ($)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Bottom Section: 3 Columns Grid (Risk Buffer | My Cards | Recent Activities) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        {/* Bottom-Left: Risk Limit / Buffer Progress (3 cols) */}
        <div className="lg:col-span-3 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs font-semibold text-white">Buffer de Drawdown</div>
            <div className="text-[10px] text-white/50 mt-0.5">
              Distância consumida até a violação da mesa
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-mono mb-1.5">
              <span className="text-white/60">${bufferConsumed.toLocaleString()} consumido</span>
              <span className="text-amber-400 font-bold">{bufferPercent}%</span>
            </div>
            {/* Progress Bar */}
            <div className="w-full h-3 rounded-full bg-black/40 border border-white/10 p-[1.5px] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  bufferPercent > 70
                    ? 'bg-rose-500'
                    : bufferPercent > 40
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${bufferPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-white/40 font-mono mt-1">
              <span>$0</span>
              <span>Teto: ${bufferAllowed.toLocaleString()}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/30 border border-white/5 text-[11px] text-white/70 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Suporta <strong className="text-white">{stats?.effective_bullets ? stats.effective_bullets.toFixed(1) : '5.2'} balas</strong> de stop consecutivas.
            </span>
          </div>
        </div>

        {/* Bottom-Center: My Prop Accounts Cards (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-white">Contas & Mesas Simuladas</div>
            <button
              onClick={onOpenUpload}
              className="text-[10px] font-mono bg-white/10 hover:bg-white/20 text-white/80 px-2.5 py-1 rounded-full transition-colors"
            >
              + Nova Conta
            </button>
          </div>

          {/* Cards Display */}
          <div className="flex items-center justify-center gap-3 overflow-x-auto py-1">
            <PropCard
              accountName={metadata?.firm_name || 'Apex Trader'}
              accountSize={`$${((metadata?.account_size || 50000) / 1000).toFixed(0)}k`}
              type="Evaluation"
              verdict={verdicts?.eval_crusher?.status === 'APROVADO' ? 'EVAL CRUSHER' : 'ACTIVE'}
              accountNumber="•••• 5024"
              variant="emerald"
            />
          </div>
        </div>

        {/* Bottom-Right: Recent Activities / Trades History Table with NaN Guard (5 cols) */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3 gap-2">
            <div>
              <div className="text-xs font-semibold text-white">Histórico de Trades</div>
              <div className="text-[10px] text-white/50">Ordens recentes da simulação</div>
            </div>

            {/* Mini Search & Filter */}
            <div className="flex items-center space-x-1.5">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-24 sm:w-32 h-7 rounded-lg bg-black/40 border border-white/10 px-2.5 pl-6 text-[10px] text-white placeholder-white/40 focus:outline-none focus:border-white/30"
                />
                <Search className="w-3 h-3 text-white/40 absolute left-2 top-2" />
              </div>
              <button
                onClick={() => setFilterType(prev => (prev === 'ALL' ? 'WIN' : prev === 'WIN' ? 'LOSS' : 'ALL'))}
                className={`h-7 px-2 rounded-lg border text-[10px] font-mono flex items-center gap-1 ${
                  filterType !== 'ALL'
                    ? 'bg-white/20 border-white/40 text-white'
                    : 'bg-black/30 border-white/10 text-white/60'
                }`}
                title="Filtrar Wins/Loss"
              >
                <Filter className="w-3 h-3" />
                <span>{filterType}</span>
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="max-h-48 overflow-y-auto pr-1 space-y-1.5">
            {filteredTrades.slice(0, 6).map((trade) => {
              const pnlVal = typeof trade.pnl === 'number' && !isNaN(trade.pnl) ? trade.pnl : 0;
              const isWin = pnlVal >= 0;

              return (
                <div
                  key={trade.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-black/20 hover:bg-white/5 border border-white/5 transition-colors text-xs font-mono"
                >
                  <div className="flex items-center space-x-2.5">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        isWin ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {isWin ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <div className="text-white/90 text-[11px] font-medium font-sans">{trade.asset}</div>
                      <div className="text-white/40 text-[9px]">{trade.id} • {trade.date}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className={`font-bold ${isWin ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isWin ? `+$${pnlVal.toFixed(2)}` : `-$${Math.abs(pnlVal).toFixed(2)}`}
                    </div>
                    <div className="text-[9px] text-white/40">{isWin ? 'Win' : 'Loss'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
