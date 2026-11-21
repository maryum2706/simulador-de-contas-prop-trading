import React from 'react';
import { 
  Activity, 
  Layers, 
  ShieldCheck, 
  FileText, 
  Sun, 
  Moon, 
  TrendingUp, 
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ShinyText } from '../react-bits';

export default function Sidebar({ activeTab, setActiveTab, isCollapsed, onToggleCollapse }) {
  const { theme, toggleTheme, isDark } = useTheme();

  const navItems = [
    {
      id: 'simulator',
      label: 'Simulador & Monte Carlo',
      subtitle: 'Avaliação, Funded & Risco',
      icon: Activity,
    },
    {
      id: 'stability',
      label: 'Anti-Overfitting & Platôs',
      subtitle: 'Otimizações cTrader',
      icon: Layers,
    },
    {
      id: 'rules',
      label: 'Estúdio de Regras',
      subtitle: 'Apex, E8, Custom',
      icon: ShieldCheck,
    },
    {
      id: 'report',
      label: 'Dossier Institucional',
      subtitle: 'Exportação PDF / Portfólio',
      icon: FileText,
    },
  ];

  return (
    <aside
      className={`flex-shrink-0 flex flex-col justify-between border-r transition-all duration-300 ease-in-out no-print select-none ${
        isCollapsed ? 'w-20' : 'w-72'
      } ${
        isDark 
          ? 'bg-[#0B0F19] border-white/[0.08] text-slate-300' 
          : 'bg-[#FFFFFF] border-slate-200 text-slate-700 shadow-sm'
      }`}
    >
      {/* Top Header / Branding */}
      <div>
        <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-white/[0.08]' : 'border-slate-100'} ${isCollapsed ? 'px-3 justify-center' : 'px-5'}`}>
          <div className="flex items-center space-x-3 overflow-hidden">
            {/* Logo Mark */}
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shadow-md flex-shrink-0 ${
                isDark 
                  ? 'bg-gradient-to-br from-emerald-500 to-cyan-600 text-black shadow-emerald-500/20' 
                  : 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-blue-500/20'
              }`}
            >
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>

            {/* Brand Title (when expanded) */}
            {!isCollapsed && (
              <div className="min-w-0 transition-opacity duration-200">
                <div className="flex items-center space-x-1.5">
                  <span className={`font-mono text-xs font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    QUANT PROP
                  </span>
                  <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded font-bold font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                    <ShinyText text="PRO" speed={3.5} />
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-mono truncate">
                  Simulation & Overfitting
                </p>
              </div>
            )}
          </div>

          {/* Collapse Toggle Button */}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
            className={`p-1.5 rounded-lg border transition-colors flex items-center justify-center ${
              isCollapsed ? 'mt-2 w-8 h-8' : 'w-7 h-7'
            } ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.08]'
                : 'bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className={`p-3 space-y-1.5 ${isCollapsed ? 'px-2' : 'px-4'}`}>
          {!isCollapsed && (
            <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-400/80">
              Módulos Quantitativos
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={isCollapsed ? `${item.label} (${item.subtitle})` : undefined}
                className={`w-full flex items-center rounded-xl transition-all duration-200 group relative ${
                  isCollapsed ? 'justify-center p-2.5' : 'space-x-3.5 px-3.5 py-3 text-left'
                } ${
                  isActive
                    ? isDark
                      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-glow-cyan'
                      : 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold shadow-sm'
                    : isDark
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`p-2 rounded-lg transition-colors flex-shrink-0 ${
                    isActive 
                      ? isDark ? 'bg-cyan-500/20 text-cyan-300' : 'bg-blue-600 text-white shadow-sm'
                      : isDark ? 'bg-white/[0.03] text-slate-400 group-hover:text-slate-200' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {!isCollapsed && (
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-medium tracking-tight truncate ${
                      isActive ? (isDark ? 'text-white font-semibold' : 'text-blue-900 font-semibold') : ''
                    }`}>
                      {item.label}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Dual Theme Switcher & System Spec */}
      <div className={`p-3 border-t ${isDark ? 'border-white/[0.08]' : 'border-slate-100'} space-y-2`}>
        {/* Dual Theme Switcher Button */}
        {isCollapsed ? (
          <button
            onClick={toggleTheme}
            title={isDark ? "Alternar para Modo Corporate" : "Alternar para Modo Dark Quant"}
            className={`w-full py-2.5 rounded-xl border flex items-center justify-center transition-all ${
              isDark ? 'bg-black/30 border-white/[0.08] text-cyan-400 hover:bg-white/10' : 'bg-slate-100 border-slate-200 text-amber-500 hover:bg-slate-200'
            }`}
          >
            {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        ) : (
          <div className={`p-1.5 rounded-xl border flex items-center justify-between ${
            isDark ? 'bg-black/30 border-white/[0.08]' : 'bg-slate-100 border-slate-200'
          }`}>
            <div className="flex items-center space-x-2 px-2">
              {isDark ? (
                <Moon className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span className={`text-[11px] font-mono font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {isDark ? 'Dark Quant' : 'Corporate'}
              </span>
            </div>
            <button
              onClick={toggleTheme}
              className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all flex items-center space-x-1 ${
                isDark
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-white text-slate-800 shadow-sm hover:bg-slate-50'
              }`}
            >
              <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
              <span>Mudar</span>
            </button>
          </div>
        )}

        {/* Engine Badge */}
        {isCollapsed ? (
          <div
            title="Motor NumPy / Pandas v2.0 Online"
            className={`py-2 rounded-xl flex items-center justify-center border text-[10px] font-mono ${
              isDark ? 'bg-white/[0.02] border-white/[0.04] text-slate-400' : 'bg-slate-50 border-slate-100 text-slate-500'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          </div>
        ) : (
          <div className={`px-3 py-1.5 rounded-xl text-[10px] font-mono flex items-center justify-between ${
            isDark ? 'bg-white/[0.02] text-slate-400 border border-white/[0.04]' : 'bg-slate-50 text-slate-500 border border-slate-100'
          }`}>
            <div className="flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Motor NumPy / Pandas</span>
            </div>
            <span className="font-semibold text-slate-400">v2.0</span>
          </div>
        )}
      </div>
    </aside>
  );
}
