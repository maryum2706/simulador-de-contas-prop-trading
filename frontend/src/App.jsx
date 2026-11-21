import React, { useState, useEffect, useRef } from 'react';
import { SpatialThemeProvider, useSpatialTheme } from './context/SpatialThemeContext';
import { UserProfileProvider } from './context/UserProfileContext';
import SpatialBackground from './components/spatial/SpatialBackground';
import FloatingTopBar from './components/spatial/FloatingTopBar';
import FloatingSidebar from './components/spatial/FloatingSidebar';
import GlassCanvas from './components/spatial/GlassCanvas';
import UploadModal from './components/spatial/UploadModal';

import OverviewDashboardView from './components/spatial/views/OverviewDashboardView';
import GoalsAndRulesView from './components/spatial/views/GoalsAndRulesView';
import MonteCarloView from './components/spatial/views/MonteCarloView';
import StabilityView from './components/spatial/views/StabilityView';
import RulesView from './components/spatial/views/RulesView';
import ReportView from './components/spatial/views/ReportView';

import {
  fetchTradeFiles,
  fetchRules,
  fetchOptimizationRuns,
  runSimulation,
  runStabilityAnalysis,
  uploadTradeFile,
} from './services/api';

import { loadSafeguards, toggleSafeguardKey } from './utils/safeguardsStorage';

function MainSpatialApp() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'goals' | 'monte-carlo' | 'stability' | 'rules' | 'report'

  // Datasets State
  const [tradeFiles, setTradeFiles] = useState([]);
  const [rules, setRules] = useState([]);
  const [optimizationRuns, setOptimizationRuns] = useState([]);

  // Simulator Parameters
  const [selectedFile, setSelectedFile] = useState('');
  const [selectedRule, setSelectedRule] = useState('');
  const [iterations, setIterations] = useState(1500);
  const [simulationData, setSimulationData] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Safeguards (Travas de Segurança) State with localStorage Persistence
  const [safeguards, setSafeguards] = useState(() => loadSafeguards());

  const handleToggleSafeguard = (key) => {
    const updated = toggleSafeguardKey(key, safeguards);
    setSafeguards(updated);
  };

  // Stability Parameters
  const [selectedRun, setSelectedRun] = useState('');
  const [stabilityTarget, setStabilityTarget] = useState(3000);
  const [stabilityBuffer, setStabilityBuffer] = useState(2500);
  const [stabilityData, setStabilityData] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Modals & UI States
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // 1. Carga Inicial de Dados e Pré-seleção Inteligente
  useEffect(() => {
    async function init() {
      try {
        const [files, rulesData, optRuns] = await Promise.all([
          fetchTradeFiles(),
          fetchRules(),
          fetchOptimizationRuns(),
        ]);

        setTradeFiles(files);
        setRules(rulesData);
        setOptimizationRuns(optRuns);

        const defaultFile = files.find((f) => f.filename.includes('ORB15M_5MBreak')) || files[0];
        const defaultRule = rulesData.find((r) => r.id.includes('apex_50k') || r.id.includes('apex_25k')) || rulesData[0];
        const defaultRun = optRuns[0];

        if (defaultFile) setSelectedFile(defaultFile.filename);
        if (defaultRule) setSelectedRule(defaultRule.id);
        if (defaultRun) setSelectedRun(defaultRun.folder_name);

        // Disparo automático da simulação inicial
        if (defaultFile && defaultRule) {
          executeSimulation(defaultFile.filename, defaultRule.id, 1200);
        }

        // Carga da análise de estabilidade em segundo plano
        if (defaultRun) {
          runStabilityAnalysis(defaultRun.folder_name, 3000, 2500)
            .then((data) => setStabilityData(data))
            .catch(() => {});
        }
      } catch (err) {
        setErrorMessage('Erro ao carregar dados iniciais: ' + err.message);
      }
    }
    init();
  }, []);

  // Executar Simulação de Avaliação & Funded
  const executeSimulation = async (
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
      await executeSimulation(res.filename, selectedRule, iterations);
    } catch (err) {
      setErrorMessage(err.message || 'Erro no upload do ficheiro.');
      throw err;
    } finally {
      setIsSimulating(false);
    }
  };

  // Executar Análise de Estabilidade Anti-Overfitting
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

  const handleRuleSaved = async () => {
    const updatedRules = await fetchRules();
    setRules(updatedRules);
  };

  return (
    <div className="relative min-h-screen text-slate-100 select-none antialiased">
      {/* 1. Procedural Spatial Cinematic Background with Atmospheric Lighting */}
      <SpatialBackground />

      {/* 2. Floating Top Bar Capsule (Trader Info, Smart Status Pill & Simulation Action) */}
      <FloatingTopBar
        selectedRule={selectedRule}
        selectedFile={selectedFile}
        rules={rules}
        tradeFiles={tradeFiles}
        onSelectRule={(r) => {
          setSelectedRule(r);
          executeSimulation(selectedFile, r, iterations);
        }}
        onSelectFile={(f) => {
          setSelectedFile(f);
          executeSimulation(f, selectedRule, iterations);
        }}
        onRunSimulation={() => executeSimulation()}
        isSimulating={isSimulating}
        simulationData={simulationData}
        onOpenUpload={() => setIsUploadOpen(true)}
      />

      {/* 3. Floating Vertical Capsule Sidebar (Modules Navigation, Profile Capsule & Palette Picker) */}
      <FloatingSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenUpload={() => setIsUploadOpen(true)}
      />

      {/* 4. Central Spatial Viewport: Master Glass Canvas */}
      <main className="relative z-10 pt-24 pb-10 px-4 sm:px-8 md:pl-24 md:pr-10 max-w-[1640px] mx-auto w-full transition-all duration-300">
        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="mb-4 p-4 rounded-2xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-center justify-between backdrop-blur-md">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage('')}
              className="text-white hover:underline ml-4"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Master Frosted Glass Window */}
        <GlassCanvas>
          {activeTab === 'overview' && (
            <OverviewDashboardView
              simulationData={simulationData}
              onRunSimulation={() => executeSimulation()}
              onOpenUpload={() => setIsUploadOpen(true)}
              isSimulating={isSimulating}
              selectedRule={selectedRule}
              selectedFile={selectedFile}
              rules={rules}
              tradeFiles={tradeFiles}
              onSelectRule={(r) => {
                setSelectedRule(r);
                executeSimulation(selectedFile, r, iterations);
              }}
              onSelectFile={(f) => {
                setSelectedFile(f);
                executeSimulation(f, selectedRule, iterations);
              }}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsAndRulesView
              simulationData={simulationData}
              onOpenRulesStudio={() => setActiveTab('rules')}
              safeguards={safeguards}
              onToggleSafeguard={handleToggleSafeguard}
            />
          )}

          {activeTab === 'monte-carlo' && (
            <MonteCarloView simulationData={simulationData} />
          )}

          {activeTab === 'stability' && (
            <StabilityView
              runs={optimizationRuns}
              selectedRun={selectedRun}
              setSelectedRun={setSelectedRun}
              target={stabilityTarget}
              setTarget={setStabilityTarget}
              buffer={stabilityBuffer}
              setBuffer={setStabilityBuffer}
              onRunAnalysis={handleExecuteStability}
              isAnalyzing={isAnalyzing}
              stabilityData={stabilityData}
            />
          )}

          {activeTab === 'rules' && (
            <RulesView
              existingRules={rules}
              onRuleSaved={handleRuleSaved}
            />
          )}

          {activeTab === 'report' && (
            <ReportView simulationData={simulationData} />
          )}
        </GlassCanvas>
      </main>

      {/* 5. Upload Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadFile={handleUploadFile}
        tradeFiles={tradeFiles}
        selectedFile={selectedFile}
        onSelectFile={(f) => {
          setSelectedFile(f);
          executeSimulation(f, selectedRule, iterations);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <SpatialThemeProvider>
      <UserProfileProvider>
        <MainSpatialApp />
      </UserProfileProvider>
    </SpatialThemeProvider>
  );
}
