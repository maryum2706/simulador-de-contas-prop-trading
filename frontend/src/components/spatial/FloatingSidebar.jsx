import React, { useState } from 'react';
import {
  Home,
  Target,
  LineChart,
  Flame,
  Sliders,
  FileText,
  Palette,
  Check,
  Upload,
  Plus,
} from 'lucide-react';
import { useSpatialTheme } from '../../context/SpatialThemeContext';
import { useUserProfile } from '../../context/UserProfileContext';
import ProfileEditModal from './ProfileEditModal';

export default function FloatingSidebar({
  activeTab = 'overview',
  setActiveTab,
  onOpenUpload,
}) {
  const { atmosphere, setAtmosphere, ATMOSPHERES } = useSpatialTheme();
  const { profile, setIsEditModalOpen } = useUserProfile();
  const [showPaletteMenu, setShowPaletteMenu] = useState(false);

  const getInitials = (name) => {
    if (!name) return 'XR';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: Home },
    { id: 'goals', label: 'Metas & Barreiras', icon: Target },
    { id: 'monte-carlo', label: 'Monte Carlo & Risco', icon: LineChart },
    { id: 'stability', label: 'Anti-Overfitting (Platôs)', icon: Flame },
    { id: 'rules', label: 'Estúdio de Regras Prop', icon: Sliders },
    { id: 'report', label: 'Dossier Institucional', icon: FileText },
  ];

  return (
    <>
      <aside className="fixed left-3 md:left-5 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center">
        <div className="glass-capsule py-3 px-2 rounded-full flex flex-col items-center space-y-2 relative shadow-2xl">
          {/* User Profile Capsule (Feature 14) */}
          <div className="relative group mb-1">
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-emerald-400 p-[1.5px] shadow-lg hover:scale-110 transition-transform relative focus:outline-none"
              aria-label={`Perfil de ${profile.displayName}`}
            >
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
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-900 shadow-sm" />
            </button>

            {/* Profile Tooltip */}
            <div className="absolute left-14 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-white/20 text-white whitespace-nowrap shadow-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 backdrop-blur-md">
              <div className="text-xs font-bold">{profile.displayName}</div>
              <div className="text-[10px] text-white/50 font-mono">{profile.roleTitle}</div>
              <div className="text-[9px] text-amber-300 font-sans mt-0.5">Clique para editar perfil</div>
            </div>
          </div>

          {/* Quick File Upload Action (+ / Upload) (Feature 13) */}
          {onOpenUpload && (
            <div className="relative group">
              <button
                onClick={onOpenUpload}
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 relative text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15 border border-emerald-500/30 shadow-md group-hover:scale-105"
                aria-label="Adicionar Ficheiro de Trades (+)"
                title="Adicionar / Carregar Ficheiro de Trades (.xlsx/.csv)"
              >
                <Plus className="w-4 h-4" />
              </button>
              <div className="absolute left-14 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/20 text-[11px] font-medium text-emerald-300 whitespace-nowrap shadow-xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 backdrop-blur-md">
                + Carregar Trades (.xlsx/.csv)
              </div>
            </div>
          )}

          {/* Separator */}
          <div className="w-5 h-[1px] bg-white/15 my-1" />

          {/* Navigation Items */}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <div key={item.id} className="relative group">
                <button
                  onClick={() => setActiveTab(item.id)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 relative ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-lg scale-105'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                  }`}
                  aria-label={item.label}
                >
                  <Icon className="w-4 h-4" />
                  {isActive && (
                    <span className="absolute -right-1 top-1 w-2 h-2 rounded-full bg-emerald-400 border border-slate-900 shadow-sm" />
                  )}
                </button>

                {/* Tooltip on Hover */}
                <div className="absolute left-14 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/15 text-[11px] font-medium text-white whitespace-nowrap shadow-xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 backdrop-blur-md">
                  {item.label}
                </div>
              </div>
            );
          })}

          {/* Separator */}
          <div className="w-5 h-[1px] bg-white/15 my-1" />

          {/* Palette / Atmosphere Switcher */}
          <div className="relative group">
            <button
              onClick={() => setShowPaletteMenu(!showPaletteMenu)}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 relative ${
                showPaletteMenu
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
              aria-label="Paleta de Cores e Atmosfera"
            >
              <Palette className="w-4 h-4" />
              <span
                className="absolute bottom-1 right-1 w-2 h-2 rounded-full border border-black"
                style={{ backgroundColor: ATMOSPHERES[atmosphere]?.color || '#F59E0B' }}
              />
            </button>

            {/* Tooltip */}
            <div className="absolute left-14 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/15 text-[11px] font-medium text-white whitespace-nowrap shadow-xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 backdrop-blur-md">
              Paleta de Cores
            </div>

            {/* Palette Popover Menu (Feature 11) */}
            {showPaletteMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowPaletteMenu(false)}
                />
                <div className="absolute left-14 bottom-0 w-80 p-3.5 rounded-2xl bg-[#0e121e]/95 backdrop-blur-2xl border border-white/20 shadow-2xl z-50 flex flex-col space-y-2">
                  <div className="text-slate-400 font-mono text-[11px] px-1 uppercase tracking-wider font-semibold">
                    Atmosfera Espacial
                  </div>
                  {Object.values(ATMOSPHERES).map((atm) => (
                    <button
                      key={atm.id}
                      onClick={() => {
                        setAtmosphere(atm.id);
                        setShowPaletteMenu(false);
                      }}
                      className={`flex items-center justify-between p-2 rounded-xl text-left transition-all ${
                        atmosphere === atm.id
                          ? 'bg-white/15 border border-white/30 text-white shadow-md'
                          : 'hover:bg-white/10 text-white/90'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <div
                          className="w-3.5 h-3.5 rounded-full shadow-sm shrink-0"
                          style={{ backgroundColor: atm.color }}
                        />
                        <div>
                          <div className="text-white font-semibold text-xs">{atm.name}</div>
                          <div className="text-slate-300 text-[10px] leading-relaxed mt-0.5">
                            {atm.description}
                          </div>
                        </div>
                      </div>
                      {atmosphere === atm.id && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 ml-2" />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Global Profile Edit Modal */}
      <ProfileEditModal />
    </>
  );
}
