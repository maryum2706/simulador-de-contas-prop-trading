import React from 'react';
import { Layers, Play, RefreshCw, Folder } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function StabilityControls({
  runs,
  selectedRun,
  setSelectedRun,
  target,
  setTarget,
  buffer,
  setBuffer,
  onRunAnalysis,
  isAnalyzing
}) {
  const { isDark } = useTheme();

  return (
    <div className={`p-6 rounded-2xl border transition-all duration-300 shadow-sm ${
      isDark ? 'bg-[#0D111D]/90 border-white/[0.08] backdrop-blur-md' : 'bg-white border-slate-200'
    }`}>
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
          {/* Pasta de Otimização cTrader */}
          <div>
            <label className="text-xs font-mono font-medium text-slate-400 flex items-center space-x-1.5 mb-1.5">
              <Folder className="w-3.5 h-3.5 text-cyan-400" />
              <span>Otimização cTrader (Passes)</span>
            </label>
            <select
              value={selectedRun}
              onChange={(e) => setSelectedRun(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                isDark ? 'bg-black/40 border-white/[0.1] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {runs.map((r) => (
                <option key={r.folder_name} value={r.folder_name}>
                  {r.folder_name} ({r.passes_count} passes)
                </option>
              ))}
            </select>
          </div>

          {/* Profit Target para Pass Rate */}
          <div>
            <label className="text-xs font-mono font-medium text-slate-400 block mb-1.5">
              Profit Target de Avaliação ($)
            </label>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                isDark ? 'bg-black/40 border-white/[0.1] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            />
          </div>

          {/* Drawdown Buffer */}
          <div>
            <label className="text-xs font-mono font-medium text-slate-400 block mb-1.5">
              Drawdown Buffer ($)
            </label>
            <input
              type="number"
              value={buffer}
              onChange={(e) => setBuffer(Number(e.target.value))}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                isDark ? 'bg-black/40 border-white/[0.1] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            />
          </div>
        </div>

        {/* Botão de Análise */}
        <div className="flex items-end">
          <button
            onClick={onRunAnalysis}
            disabled={isAnalyzing || !selectedRun}
            className={`w-full lg:w-auto px-7 py-3 rounded-xl font-mono text-xs font-bold tracking-wide uppercase transition-all duration-200 flex items-center justify-center space-x-2.5 shadow-lg ${
              isAnalyzing
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : isDark
                  ? 'bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-400 hover:to-cyan-400 text-white shadow-purple-500/20 active:scale-95'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/25 active:scale-95'
            }`}
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-slate-300" />
                <span>Processando Passes...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Analisar Estabilidade</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
