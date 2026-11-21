import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  // 'dark-quant' (default) ou 'corporate-pastel'
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('prop_sim_theme') || 'dark-quant';
  });

  useEffect(() => {
    localStorage.setItem('prop_sim_theme', theme);
    const root = document.documentElement;
    if (theme === 'dark-quant') {
      root.classList.add('dark');
      root.classList.remove('corporate-pastel');
      document.body.style.backgroundColor = '#070A11';
      document.body.style.color = '#F1F5F9';
    } else {
      root.classList.remove('dark');
      root.classList.add('corporate-pastel');
      document.body.style.backgroundColor = '#F8FAFC';
      document.body.style.color = '#0F172A';
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark-quant' ? 'corporate-pastel' : 'dark-quant'));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark-quant' }}>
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
