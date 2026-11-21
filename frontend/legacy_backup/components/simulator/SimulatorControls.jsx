import React, { useRef } from 'react';
import { Play, UploadCloud, FileSpreadsheet, Sliders, RefreshCw, CornerDownLeft } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import StageWindow from '../stageshow/StageWindow';
import { ShinyButton, SpotlightCard } from '../react-bits';

export default function SimulatorControls({
  tradeFiles,
  rules,
  selectedFile,
  setSelectedFile,
  selectedRule,
  setSelectedRule,
  iterations,
  setIterations,
  onRunSimulation,
  isSimulating,
  onUploadFile
}) {
  const { isDark } = useTheme();
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
  };

  return (
    <SpotlightCard
      spotlightColor={isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(59, 130, 246, 0.08)'}
      className="rounded-2xl"
    >
      <StageWindow
        title="Terminal de Controle"
        subtitle="Ingestão de Dados & Parâmetros de Simulação"
        icon={Sliders}
        badge={{
          label: `${iterations.toLocaleString()} iterações`,
          className: isDark ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'bg-blue-50 text-blue-800 border-blue-200'
        }}
        className="border-0 shadow-none bg-transparent"
      >
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5">
          {/* Controls Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
            {/* 1. Ficheiro de Trades */}
            <div>
              <div className="flex items-center justify-between mb-1.5 font-mono text-[11px]">
                <span className="text-slate-400 flex items-center space-x-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Histórico de Trades</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 transition-colors"
                >
                  <UploadCloud className="w-3 h-3" />
                  <span>Upload</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
              <select
                value={selectedFile}
                onChange={(e) => setSelectedFile(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                  isDark
                    ? 'bg-black/40 border-white/[0.1] text-white hover:border-white/[0.2]'
                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                }`}
              >
                {tradeFiles.map((tf) => (
                  <option key={tf.filename} value={tf.filename}>
                    {tf.filename} ({tf.size_kb} KB)
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Regras de Prop */}
            <div>
              <div className="flex items-center justify-between mb-1.5 font-mono text-[11px]">
                <span className="text-slate-400 flex items-center space-x-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Regra Contratual da Mesa</span>
                </span>
              </div>
              <select
                value={selectedRule}
                onChange={(e) => setSelectedRule(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
                  isDark
                    ? 'bg-black/40 border-white/[0.1] text-white hover:border-white/[0.2]'
                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                }`}
              >
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.firm_name} (${r.account_size.toLocaleString()}) - {r.trailing_mode.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Slider de Iterações */}
            <div>
              <div className="flex items-center justify-between mb-1.5 font-mono text-[11px]">
                <span className="text-slate-400">Amostragem Estocástica</span>
                <span className="font-semibold text-cyan-400">
                  {iterations.toLocaleString()} runs
                </span>
              </div>
              <div className="pt-2">
                <input
                  type="range"
                  min="300"
                  max="3000"
                  step="100"
                  value={iterations}
                  onChange={(e) => setIterations(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-700/40 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Action Button: ShinyButton with Motion Sheen */}
          <div className="flex items-end">
            <ShinyButton
              onClick={onRunSimulation}
              disabled={isSimulating || !selectedFile || !selectedRule}
              variant="primary"
              className="w-full lg:w-auto py-3 px-8 text-xs font-mono tracking-wider"
              icon={isSimulating ? RefreshCw : Play}
            >
              {isSimulating ? 'Simulando Monte Carlo...' : 'Executar Simulação'}
            </ShinyButton>
          </div>
        </div>
      </StageWindow>
    </SpotlightCard>
  );
}
