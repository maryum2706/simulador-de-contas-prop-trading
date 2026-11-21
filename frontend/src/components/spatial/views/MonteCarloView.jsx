import React from 'react';
import SimulationMasterCanvas from '../../simulator/SimulationMasterCanvas';
import AronsonPermutationChart from '../../simulator/AronsonPermutationChart';
import CTraderSuiteCards from '../../simulator/CTraderSuiteCards';
import DeRiskMatrixTable from '../../simulator/DeRiskMatrixTable';
import JJSizingCalculator from '../../simulator/JJSizingCalculator';
import VerdictBanner from '../../simulator/VerdictBanner';

export default function MonteCarloView({ simulationData }) {
  if (!simulationData) {
    return (
      <div className="p-12 text-center text-white/50 font-mono text-sm">
        Nenhuma simulação ativa. Clique em "Simular" para gerar o cone de probabilidades.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Veredito Executivo Institucional */}
      <VerdictBanner
        verdicts={simulationData.verdicts}
        metadata={simulationData.metadata}
        stats={simulationData.stats}
        monteCarlo={simulationData.monte_carlo}
        cashflow={simulationData.cashflow}
      />

      {/* Canvas Mestre de Simulação (Fan Chart / Curva / Fluxo de Caixa) */}
      <SimulationMasterCanvas
        stats={simulationData.stats}
        monteCarlo={simulationData.monte_carlo}
        cashflow={simulationData.cashflow}
        rulesSnapshot={simulationData.rules_snapshot}
      />

      {/* Satélites Quantitativos: Aronson Permutation + cTrader Suite */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AronsonPermutationChart aronson={simulationData.aronson} />
        <CTraderSuiteCards suite={simulationData.ctrader_suite} />
      </div>

      {/* Matriz de De-Risk & Calculadora JJ Simon */}
      <div className="grid grid-cols-1 gap-6">
        <DeRiskMatrixTable matrix={simulationData.derisk_matrix} />
        <JJSizingCalculator
          evBase={simulationData.monte_carlo.expected_value_base}
          costBase={
            (simulationData.rules_snapshot?.challenge_fee || 0) +
            (simulationData.rules_snapshot?.activation_fee || 0)
          }
        />
      </div>
    </div>
  );
}
