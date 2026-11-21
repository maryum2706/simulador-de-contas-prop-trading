import React from 'react';
import { Play, Sparkles, Activity, Layers, FileSpreadsheet, CheckCircle2, RefreshCw, Plus } from 'lucide-react';
import { useSpatialTheme } from '../../context/SpatialThemeContext';
import { useUserProfile } from '../../context/UserProfileContext';

export default function FloatingTopBar({
  selectedRule = '',
  selectedFile = '',
  rules = [],
  tradeFiles = [],
  onSelectRule,
  onSelectFile,
  onRunSimulation,
  isSimulating = false,
  simulationData = null,
  onOpenUpload,
}) {
  const { activeTheme } = useSpatialTheme();
  const { profile, setIsEditModalOpen } = useUserProfile();

  const getInitials = (name) => {
    if (!name) return 'XR';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="fixed top-3 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] md:w-[calc(100%-48px)] max-w-[1640px] z-40 transition-all duration-300">
      <div className="glass-capsule h-14 px-4 md:px-6 rounded-full flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Trader Profile Capsule (Interactive, opens modal) */}
        <div
          onClick={() => setIsEditModalOpen(true)}
          className="flex items-center space-x-2.5 sm:space-x-3 shrink-0 cursor-pointer group hover:opacity-90 transition-opacity"
          title="Clique para editar o seu perfil de trader"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-emerald-400 p-[1.5px] shadow-sm">
              <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                ) : (
                  <span>{getInitials(profile.displayName)}</span>
                )}
              </div>
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-900" />
          </div>

          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-white tracking-tight group-hover:text-amber-200 transition-colors">
              Welcome, {profile.displayName}
            </span>
            <span className="text-[10px] text-white/50 font-mono">
              {profile.roleTitle}
            </span>
          </div>
        </div>

        {/* Center: Interactive Selectors & Smart Status Pill */}
        <div className="flex-1 max-w-2xl mx-auto flex items-center justify-center">
          <div className="relative group w-full">
            <div className="w-full h-9 sm:h-10 rounded-full bg-black/50 border border-white/15 px-2.5 sm:px-3.5 flex items-center justify-between gap-1.5 sm:gap-2.5 text-xs backdrop-blur-md hover:border-white/25 transition-all shadow-inner">
              {/* Glowing Ambient Engine Indicator */}
              <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-medium hidden xl:inline">
                  FastAPI Engine
                </span>
              </div>

              {/* Interactive Rule and Trade File Dropdowns */}
              <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] truncate">
                <span className="text-white/30 hidden md:inline">|</span>

                {/* Rule Dropdown */}
                <div className="flex items-center space-x-1 shrink-0">
                  <Layers className="w-3 h-3 text-amber-400 hidden lg:inline" />
                  <select
                    value={selectedRule}
                    onChange={(e) => onSelectRule && onSelectRule(e.target.value)}
                    className="bg-black/60 border border-white/20 rounded-md px-1.5 py-0.5 text-amber-200 font-medium text-[11px] focus:outline-none focus:border-amber-400 cursor-pointer max-w-[110px] sm:max-w-[150px] truncate"
                    title="Selecione o Perfil de Regra Prop"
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

                <span className="text-white/30">•</span>

                {/* Trade File Dropdown */}
                <div className="flex items-center space-x-1 shrink-0">
                  <FileSpreadsheet className="w-3 h-3 text-sky-400 hidden lg:inline" />
                  <select
                    value={selectedFile}
                    onChange={(e) => onSelectFile && onSelectFile(e.target.value)}
                    className="bg-black/60 border border-white/20 rounded-md px-1.5 py-0.5 text-white/90 text-[11px] focus:outline-none focus:border-sky-400 cursor-pointer max-w-[110px] sm:max-w-[150px] truncate"
                    title="Selecione o Ficheiro de Trades (.xlsx/.csv)"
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
              </div>

              {/* Status Verdict */}
              <div className="shrink-0 flex items-center text-[10px] font-mono">
                {simulationData?.verdicts?.eval_status ? (
                  <span className="text-emerald-400 font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                    {simulationData.verdicts.eval_status}
                  </span>
                ) : (
                  <span className="text-white/40 hidden sm:inline">Pronto</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center space-x-2 shrink-0">
          {onOpenUpload && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="h-9 px-3 rounded-full flex items-center space-x-1.5 text-xs font-semibold border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-all shadow-sm active:scale-95"
              title="Carregar novo ficheiro de trades (.xlsx / .csv)"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Adicionar Ficheiro</span>
            </button>
          )}

          <button
            onClick={onRunSimulation}
            disabled={isSimulating}
            className={`h-9 px-3 sm:px-4 rounded-full flex items-center space-x-1.5 text-xs font-semibold shadow-md transition-all ${
              isSimulating
                ? 'bg-white/10 text-white/50 cursor-not-allowed'
                : 'glass-button-primary'
            }`}
          >
            {isSimulating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden sm:inline">Calculando...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Simular</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
