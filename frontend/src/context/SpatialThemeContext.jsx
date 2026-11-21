import React, { createContext, useContext, useState, useEffect } from 'react';

export const ATMOSPHERES = {
  midnight: {
    id: 'midnight',
    name: 'Midnight Obsidian',
    description: 'Ambiente escuro espacial com iluminação quente âmbar e reflexos dourados.',
    color: '#F59E0B',
    accent: '#10B981',
    bgBase: '#08090C',
    ambientGlow: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(245, 158, 11, 0.18), transparent 70%)',
    ambientGlow2: 'radial-gradient(ellipse 60% 40% at 85% 90%, rgba(16, 185, 129, 0.12), transparent 60%)',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    cardBg: 'rgba(22, 23, 29, 0.65)',
    pillBg: 'rgba(30, 32, 40, 0.75)',
  },
  emerald: {
    id: 'emerald',
    name: 'Deep Emerald Prop',
    description: 'Estética quantitativa de alta fidelidade com esmeralda e ciano.',
    color: '#10B981',
    accent: '#06B6D4',
    bgBase: '#050D0A',
    ambientGlow: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16, 185, 129, 0.20), transparent 70%)',
    ambientGlow2: 'radial-gradient(ellipse 60% 40% at 20% 90%, rgba(6, 182, 212, 0.15), transparent 60%)',
    cardBorder: 'rgba(16, 185, 129, 0.16)',
    cardBg: 'rgba(8, 24, 18, 0.65)',
    pillBg: 'rgba(12, 36, 26, 0.75)',
  },
  indigo: {
    id: 'indigo',
    name: 'Cosmic Royal Indigo',
    description: 'Azul noturno cinematográfico com iluminação safira e violeta.',
    color: '#6366F1',
    accent: '#38BDF8',
    bgBase: '#070A18',
    ambientGlow: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(99, 102, 241, 0.22), transparent 70%)',
    ambientGlow2: 'radial-gradient(ellipse 60% 40% at 90% 80%, rgba(56, 189, 248, 0.15), transparent 60%)',
    cardBorder: 'rgba(129, 140, 248, 0.18)',
    cardBg: 'rgba(13, 19, 44, 0.65)',
    pillBg: 'rgba(20, 28, 62, 0.75)',
  },
  titanium: {
    id: 'titanium',
    name: 'Architectural Titanium',
    description: 'Estúdio monocromático de luxo com vidro fosco e reflexos de titânio.',
    color: '#94A3B8',
    accent: '#F1F5F9',
    bgBase: '#0B0D11',
    ambientGlow: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(241, 245, 249, 0.12), transparent 70%)',
    ambientGlow2: 'radial-gradient(ellipse 60% 40% at 50% 100%, rgba(148, 163, 184, 0.08), transparent 60%)',
    cardBorder: 'rgba(255, 255, 255, 0.15)',
    cardBg: 'rgba(26, 29, 36, 0.65)',
    pillBg: 'rgba(38, 42, 52, 0.75)',
  },
};

const SpatialThemeContext = createContext();

export function SpatialThemeProvider({ children }) {
  const [atmosphere, setAtmosphere] = useState(() => {
    return localStorage.getItem('prop_sim_atmosphere') || 'midnight';
  });

  const activeTheme = ATMOSPHERES[atmosphere] || ATMOSPHERES.midnight;

  useEffect(() => {
    localStorage.setItem('prop_sim_atmosphere', atmosphere);
    const root = document.documentElement;
    root.classList.add('dark');
    document.body.style.backgroundColor = activeTheme.bgBase;
    document.body.style.color = '#F8FAFC';
  }, [atmosphere, activeTheme]);

  return (
    <SpatialThemeContext.Provider
      value={{
        atmosphere,
        setAtmosphere,
        activeTheme,
        ATMOSPHERES,
        isDark: true,
      }}
    >
      {children}
    </SpatialThemeContext.Provider>
  );
}

export function useSpatialTheme() {
  const context = useContext(SpatialThemeContext);
  if (!context) {
    throw new Error('useSpatialTheme deve ser usado dentro de SpatialThemeProvider');
  }
  return context;
}

