import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from './context/ThemeContext';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import SimulatorControls from './components/simulator/SimulatorControls';
import VerdictBanner from './components/simulator/VerdictBanner';
import KPIGrid from './components/simulator/KPIGrid';
import SimulationMasterCanvas from './components/simulator/SimulationMasterCanvas';
import AronsonPermutationChart from './components/simulator/AronsonPermutationChart';
import CTraderSuiteCards from './components/simulator/CTraderSuiteCards';
import DeRiskMatrixTable from './components/simulator/DeRiskMatrixTable';
import JJSizingCalculator from './components/simulator/JJSizingCalculator';

import StabilityControls from './components/stability/StabilityControls';
import RobustnessVerdict from './components/stability/RobustnessVerdict';
import SensitivityChart from './components/stability/SensitivityChart';
import Heatmap2D from './components/stability/Heatmap2D';
import PassesLeaderboard from './components/stability/PassesLeaderboard';

import RulesStudio from './components/rules/RulesStudio';
import InstitutionalReport from './components/report/InstitutionalReport';

import {
  GridPattern,
  SmoothScroll,
  useGSAPStagger
} from './components/react-bits';

import {
  fetchTradeFiles,
  fetchRules,
  fetchOptimizationRuns,
  runSimulation,
  runStabilityAnalysis,
  uploadTradeFile
} from './services/api';

export default function App() {
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState('simulator');
  const [tradeFiles, setTradeFiles] = useState([]);
  const [rules, setRules] = useState([]);
  const [optimizationRuns, setOptimizationRuns] = useState([]);

  // Simulator State
  const [selectedFile, setSelectedFile] = useState('');
  const [selectedRule, setSelectedRule] = useState('');
  const [iterations, setIterations] = useState(1500);
  const [simulationData, setSimulationData] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Stability State
  const [selectedRun, setSelectedRun] = useState('');
  const [stabilityTarget, setStabilityTarget] = useState(3000);
  const [stabilityBuffer, setStabilityBuffer] = useState(2500);
  const [stabilityData, setStabilityData] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Sidebar Collapsed State (Default: true / Recolhida para máximo respiro visual)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('prop_sim_sidebar_collapsed');
    return saved !== null ? saved === 'true' : true;
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('prop_sim_sidebar_collapsed', String(next));
      return next;
    });
  };

  const [errorMessage, setErrorMessage] = useState('');

  // Main container ref for GSAP staggered entrance animations
  const mainRef = useRef(null);
  useGSAPStagger(mainRef, [activeTab, Boolean(simulationData), Boolean(stabilityData)], '.gsap-card', 0.06);

  // 1. Carga Inicial de Dados e Arquivos
  useEffect(() => {
    async function init() {
      try {
        const [files, rulesData, optRuns] = await Promise.all([
          fetchTradeFiles(),
          fetchRules(),
          fetchOptimizationRuns()
        ]);

        setTradeFiles(files);
        setRules(rulesData);
        setOptimizationRuns(optRuns);

        // Pre-seleção inteligente
        const defaultFile = files.find(f => f.filename.includes('ORB15M_5MBreak')) || files[0];
        const defaultRule = rulesData.find(r => r.id.includes('apex_25k')) || rulesData[0];
        const defaultRun = optRuns[0];

        if (defaultFile) setSelectedFile(defaultFile.filename);
        if (defaultRule) setSelectedRule(defaultRule.id);
        if (defaultRun) setSelectedRun(defaultRun.folder_name);

        // Disparo automático da simulação inicial para apresentação imediata
        if (defaultFile && defaultRule) {
          handleExecuteSimulation(defaultFile.filename, defaultRule.id, 1200);
        }

        // Disparo da análise de estabilidade em background
        if (defaultRun) {
          runStabilityAnalysis(defaultRun.folder_name, 3000, 2500)
            .then(data => setStabilityData(data))
            .catch(() => {});
        }
      } catch (err) {
        setErrorMessage('Erro ao inicializar arquivos: ' + err.message);
      }
    }
    init();
  }, []);

  // Executar Simulação de Avaliação & Funded
  const handleExecuteSimulation = async (
    file = selectedFile,
    rule = selectedRule,
    iter = iterations
  ) => {
    if (!file || !rule) return;
    setIsSimulating(true);
    setErrorMessage('');
    try {
      const data = await runSimulation(file, rule, null, iter);
      setSimulationData(data);
    } catch (err) {
      setErrorMessage(err.message || 'Erro ao executar simulação.');
    } finally {
      setIsSimulating(false);
    }
  };

  // Upload de Novo Ficheiro de Trades (.xlsx / .csv)
  const handleUploadFile = async (file) => {
    setIsSimulating(true);
    try {
      const res = await uploadTradeFile(file);
      const updatedFiles = await fetchTradeFiles();
      setTradeFiles(updatedFiles);
      setSelectedFile(res.filename);
      // Simula imediatamente com o novo ficheiro
      await handleExecuteSimulation(res.filename, selectedRule, iterations);
    } catch (err) {
      setErrorMessage(err.message || 'Erro no upload do ficheiro.');
    } finally {
      setIsSimulating(false);
    }
  };

  // Executar Análise de Estabilidade de Parâmetros
  const handleExecuteStability = async () => {
    if (!selectedRun) return;
    setIsAnalyzing(true);
    setErrorMessage('');
    try {
      const data = await runStabilityAnalysis(selectedRun, stabilityTarget, stabilityBuffer);
      setStabilityData(data);
    } catch (err) {
      setErrorMessage(err.message || 'Erro na análise de estabilidade.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Callback quando uma nova regra for salva no estúdio
  const handleRuleSaved = async () => {
    const updatedRules = await fetchRules();
    setRules(updatedRules);
  };

  return (
    <div className={`relative min-h-screen flex ${isDark ? 'bg-[#070A11] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'}`}>
      {/* Background Quantitative Pattern */}
      <GridPattern className="fixed inset-0 z-0 opacity-60" />

      {/* Sidebar de Navegação & Seletor de Tema Dual */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebar}
      />

      {/* SmoothScroll Powered by Lenis for buttery-smooth scrolling */}
      <SmoothScroll className="flex-1 flex flex-col min-w-0 z-10 h-screen">
        <Header
          activeTab={activeTab}
          simulationData={simulationData}
          isSimulating={isSimulating}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={toggleSidebar}
        />

        <main
          ref={mainRef}
          className="p-6 md:p-8 space-y-6 max-w-[1720px] mx-auto w-full transition-all duration-300 pb-16"
        >
          {/* Mensagem de Erro / Alerta caso ocorra */}
          {errorMessage && (
            <div className={`p-4 rounded-xl border text-xs font-mono flex items-center justify-between ${
              isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <span>{errorMessage}</span>
              <button onClick={() => setErrorMessage('')} className="underline">Fechar</button>
            </div>
          )}

          {/* TAB 1: SIMULADOR & MONTE CARLO */}
          {activeTab === 'simulator' && (
            <div className="space-y-6">
              {/* 1. Terminal de Controle (Ribbon) */}
              <div className="gsap-card">
                <SimulatorControls
                  tradeFiles={tradeFiles}
                  rules={rules}
                  selectedFile={selectedFile}
                  setSelectedFile={setSelectedFile}
                  selectedRule={selectedRule}
                  setSelectedRule={setSelectedRule}
                  iterations={iterations}
                  setIterations={setIterations}
                  onRunSimulation={() => handleExecuteSimulation()}
                  isSimulating={isSimulating}
                  onUploadFile={handleUploadFile}
                />
              </div>

              {simulationData && (
                <>
                  {/* 2. Vereditos Contratuais Institucionais (Satélites) */}
                  <div className="gsap-card">
                    <VerdictBanner
                      verdicts={simulationData.verdicts}
                      metadata={simulationData.metadata}
                      stats={simulationData.stats}
                      monteCarlo={simulationData.monte_carlo}
                      cashflow={simulationData.cashflow}
                    />
                  </div>

                  {/* 3. Grid de KPIs em Bento Cards com GSAP CountUp */}
                  <div>
                    <KPIGrid
                      stats={simulationData.stats}
                      monteCarlo={simulationData.monte_carlo}
                      aronson={simulationData.aronson}
                      cashflow={simulationData.cashflow}
                    />
                  </div>

                  {/* 4. Canvas Mestre de Simulação (Hero Window) */}
                  <div className="gsap-card">
                    <SimulationMasterCanvas
                      stats={simulationData.stats}
                      monteCarlo={simulationData.monte_carlo}
                      cashflow={simulationData.cashflow}
                      rulesSnapshot={simulationData.rules_snapshot}
                    />
                  </div>

                  {/* 5. Satélites Quantitativos: Aronson MCP + Suite cTrader */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gsap-card">
                    <AronsonPermutationChart aronson={simulationData.aronson} />
                    <CTraderSuiteCards suite={simulationData.ctrader_suite} />
                  </div>

                  {/* 6. Matriz de De-Risk & Calculadora JJ Simon */}
                  <div className="grid grid-cols-1 gap-6 gsap-card">
                    <DeRiskMatrixTable matrix={simulationData.derisk_matrix} />
                    <JJSizingCalculator
                      evBase={simulationData.monte_carlo.expected_value_base}
                      costBase={(simulationData.rules_snapshot.challenge_fee || 0) + (simulationData.rules_snapshot.activation_fee || 0)}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: ANÁLISE DE ESTABILIDADE & ANTI-OVERFITTING */}
          {activeTab === 'stability' && (
            <div className="space-y-6">
              <div className="gsap-card">
                <StabilityControls
                  runs={optimizationRuns}
                  selectedRun={selectedRun}
                  setSelectedRun={setSelectedRun}
                  target={stabilityTarget}
                  setTarget={setStabilityTarget}
                  buffer={stabilityBuffer}
                  setBuffer={setStabilityBuffer}
                  onRunAnalysis={handleExecuteStability}
                  isAnalyzing={isAnalyzing}
                />
              </div>

              {stabilityData && (
                <>
                  <div className="gsap-card">
                    <RobustnessVerdict data={stabilityData} />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gsap-card">
                    <SensitivityChart sensitivity={stabilityData.sensitivity} />
                    <Heatmap2D
                      heatmapData={stabilityData.heatmap}
                      paramX={stabilityData.param_x}
                      paramY={stabilityData.param_y}
                    />
                  </div>

                  <div className="gsap-card">
                    <PassesLeaderboard leaderboard={stabilityData.leaderboard} />
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: ESTÚDIO DE REGRAS */}
          {activeTab === 'rules' && (
            <div className="gsap-card">
              <RulesStudio
                existingRules={rules}
                onRuleSaved={handleRuleSaved}
              />
            </div>
          )}

          {/* TAB 4: DOSSIER INSTITUCIONAL / EXPORTAÇÃO PDF */}
          {activeTab === 'report' && (
            <div className="gsap-card">
              <InstitutionalReport simulationData={simulationData} />
            </div>
          )}
        </main>
      </SmoothScroll>
    </div>
  );
}
