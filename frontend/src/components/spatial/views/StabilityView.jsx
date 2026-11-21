import React from 'react';
import StabilityControls from '../../stability/StabilityControls';
import RobustnessVerdict from '../../stability/RobustnessVerdict';
import SensitivityChart from '../../stability/SensitivityChart';
import Heatmap2D from '../../stability/Heatmap2D';
import PassesLeaderboard from '../../stability/PassesLeaderboard';

export default function StabilityView({
  runs = [],
  selectedRun = '',
  setSelectedRun,
  target = 3000,
  setTarget,
  buffer = 2500,
  setBuffer,
  onRunAnalysis,
  isAnalyzing = false,
  stabilityData = null,
}) {
  return (
    <div className="space-y-6">
      {/* Controles de Análise */}
      <StabilityControls
        runs={runs}
        selectedRun={selectedRun}
        setSelectedRun={setSelectedRun}
        target={target}
        setTarget={setTarget}
        buffer={buffer}
        setBuffer={setBuffer}
        onRunAnalysis={onRunAnalysis}
        isAnalyzing={isAnalyzing}
      />

      {stabilityData ? (
        <>
          {/* Veredito de Robustez contra Overfitting */}
          <RobustnessVerdict data={stabilityData} />

          {/* Gráficos de Sensibilidade e Heatmap 2D */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SensitivityChart sensitivity={stabilityData.sensitivity} />
            <Heatmap2D
              heatmapData={stabilityData.heatmap}
              paramX={stabilityData.param_x}
              paramY={stabilityData.param_y}
            />
          </div>

          {/* Leaderboard dos Passes de Otimização */}
          <PassesLeaderboard leaderboard={stabilityData.leaderboard} />
        </>
      ) : (
        <div className="p-12 text-center text-white/50 font-mono text-sm">
          Selecione uma pasta de otimização acima e clique em "Analisar Estabilidade" para carregar os platôs e o heatmap.
        </div>
      )}
    </div>
  );
}
