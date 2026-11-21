import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  // Sempre fixado em 'dark-quant' para manter a identidade visual espacial glassy
  const [theme, setTheme] = useState('dark-quant');

  useEffect(() => {
    localStorage.setItem('prop_sim_theme', 'dark-quant');
    const root = document.documentElement;
    root.classList.add('dark');
    root.classList.remove('corporate-pastel');
    document.body.style.backgroundColor = '#070A11';
    document.body.style.color = '#F1F5F9';
  }, []);

  const toggleTheme = () => {
    // Mantém dark-quant institucional
    setTheme('dark-quant');
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: true }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider');
  }
  return context;
}

