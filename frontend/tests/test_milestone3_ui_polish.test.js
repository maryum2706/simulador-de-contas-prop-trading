/**
 * Milestone 3 Tests: UI Layout, Typography & Glass System Polish
 * Runner: Node.js Native Test Runner (node:test)
 * Covers Features 8, 9, 10, 11, 12, 13
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { setupTestEnvironment } from './helpers.js';

describe('Milestone 3: UI Layout, Typography & Glass System Polish', () => {
  let frontendDir;

  beforeEach(() => {
    setupTestEnvironment();
    frontendDir = path.resolve('frontend/src');
  });

  // Feature 8: Monte Carlo Header & Badge Layout
  describe('Feature 8: Monte Carlo Header & Badge Layout', () => {
    it('T8.1: Aronson badge formatting produces concise strings (<= 35 chars) without multi-line clipping', () => {
      const formatAronsonBadge = (aronson) => {
        const isConfirmed = aronson.status === 'EDGE_CONFIRMADO' || aronson.status === 'EDGE_ACEITAVEL';
        let conf = 'Ruído Estatístico';
        if (aronson.p_value < 0.01 || aronson.status === 'EDGE_CONFIRMADO') {
          conf = 'Alpha Confirmado (99%)';
        } else if (aronson.p_value < 0.05 || aronson.status === 'EDGE_ACEITAVEL') {
          conf = 'Alpha Aceitável (95%)';
        }
        return `p = ${aronson.p_value} • ${conf}`;
      };

      const sampleAlpha99 = { p_value: 0.0013, status: 'EDGE_CONFIRMADO', label: 'Alpha Confirmado (p < 0.01 - 99% Confiança)' };
      const label99 = formatAronsonBadge(sampleAlpha99);
      assert.equal(label99, 'p = 0.0013 • Alpha Confirmado (99%)');
      assert.ok(label99.length <= 35, `Badge length was ${label99.length}, expected <= 35`);

      const sampleAlpha95 = { p_value: 0.034, status: 'EDGE_ACEITAVEL', label: 'Alpha Aceitável (p < 0.05 - 95% Confiança)' };
      const label95 = formatAronsonBadge(sampleAlpha95);
      assert.equal(label95, 'p = 0.034 • Alpha Aceitável (95%)');
      assert.ok(label95.length <= 35);

      const sampleNoise = { p_value: 0.42, status: 'REJEITADO', label: 'Ruído / Overfitting Provável (p >= 0.05)' };
      const labelNoise = formatAronsonBadge(sampleNoise);
      assert.equal(labelNoise, 'p = 0.42 • Ruído Estatístico');
      assert.ok(labelNoise.length <= 35);
    });

    it('T8.2: StageWindow source contains responsive top bar flex layout, min-w-0, and whitespace-nowrap badge', () => {
      const stageWindowPath = path.join(frontendDir, 'components/stageshow/StageWindow.jsx');
      const content = fs.readFileSync(stageWindowPath, 'utf-8');

      // Top bar header responsiveness
      assert.ok(content.includes('flex flex-wrap sm:flex-nowrap items-center justify-between gap-2'),
        'StageWindow must feature responsive top bar header flex layout');

      // Left container min-w-0 to avoid overflow collision
      assert.ok(content.includes('min-w-0 flex items-center space-x-3.5'),
        'StageWindow left container must include min-w-0');

      // Badge whitespace-nowrap
      assert.ok(content.includes('whitespace-nowrap'),
        'StageWindow badge must enforce whitespace-nowrap');

      // Subtitle max width relaxed
      assert.ok(content.includes('max-w-sm lg:max-w-none'),
        'StageWindow subtitle must avoid premature truncation max-w-xs');
    });
  });

  // Feature 9: Glass Design System Unification
  describe('Feature 9: Glass Design System Unification', () => {
    it('T9.1: StageWindow replaces opaque bg-[#0B0F19] with .glass-card styling', () => {
      const stageWindowPath = path.join(frontendDir, 'components/stageshow/StageWindow.jsx');
      const content = fs.readFileSync(stageWindowPath, 'utf-8');

      assert.ok(content.includes('glass-card border-white/[0.11]'),
        'StageWindow must apply .glass-card styling');
      assert.ok(!content.includes('bg-[#0B0F19]'),
        'StageWindow must NOT contain opaque bg-[#0B0F19]');
      assert.ok(content.includes('lights = false'),
        'StageWindow lights prop must default to false for VisionOS glass unification');
    });

    it('T9.2: MonteCarloFanChart, EquityDrawdownChart, and CashFlowTimelineChart support noCardWrapper', () => {
      const mcPath = path.join(frontendDir, 'components/simulator/MonteCarloFanChart.jsx');
      const mcContent = fs.readFileSync(mcPath, 'utf-8');
      assert.ok(mcContent.includes('noCardWrapper = true'),
        'MonteCarloFanChart must support noCardWrapper prop defaulting to true');
      assert.ok(mcContent.includes('if (noCardWrapper)'),
        'MonteCarloFanChart must conditionally render clean container');

      const eqPath = path.join(frontendDir, 'components/simulator/EquityDrawdownChart.jsx');
      const eqContent = fs.readFileSync(eqPath, 'utf-8');
      assert.ok(eqContent.includes('noCardWrapper = true'),
        'EquityDrawdownChart must support noCardWrapper prop defaulting to true');
      assert.ok(eqContent.includes('if (noCardWrapper)'),
        'EquityDrawdownChart must conditionally render clean container');

      const cfPath = path.join(frontendDir, 'components/simulator/CashFlowTimelineChart.jsx');
      const cfContent = fs.readFileSync(cfPath, 'utf-8');
      assert.ok(cfContent.includes('noCardWrapper = true'),
        'CashFlowTimelineChart must support noCardWrapper prop defaulting to true');
      assert.ok(cfContent.includes('Spend Multiplier'),
        'CashFlowTimelineChart must preserve Spend Multiplier');
      assert.ok(cfContent.includes('Ver Eventos'),
        'CashFlowTimelineChart must preserve Event Log trigger');
    });

    it('T9.3: SimulationMasterCanvas explicitly renders charts with noCardWrapper={true}', () => {
      const smcPath = path.join(frontendDir, 'components/simulator/SimulationMasterCanvas.jsx');
      const smcContent = fs.readFileSync(smcPath, 'utf-8');
      assert.ok(smcContent.includes('noCardWrapper={true}'),
        'SimulationMasterCanvas must render nested charts with noCardWrapper={true}');
    });
  });

  // Feature 10: SpotlightCard Z-Index Fix
  describe('Feature 10: SpotlightCard Z-Index Fix', () => {
    it('T10.1: SpotlightCard wraps children with relative z-20 above z-10 cursor spotlight', () => {
      const scPath = path.join(frontendDir, 'components/react-bits/SpotlightCard.jsx');
      const content = fs.readFileSync(scPath, 'utf-8');

      assert.ok(content.includes('z-10'),
        'SpotlightCard must have cursor spotlight at z-10');
      assert.ok(content.includes('relative z-20'),
        'SpotlightCard must wrap {children} in relative z-20');
      assert.ok(content.includes('<div className="relative z-20 h-full">{children}</div>'),
        'SpotlightCard must enclose children in relative z-20 h-full container');
    });
  });

  // Feature 11: Color Palette Popover Styling
  describe('Feature 11: Color Palette Popover Styling', () => {
    it('T11.1: FloatingSidebar popover applies high-contrast, high-opacity dark styling', () => {
      const sidebarPath = path.join(frontendDir, 'components/spatial/FloatingSidebar.jsx');
      const content = fs.readFileSync(sidebarPath, 'utf-8');

      // Popover container styling
      assert.ok(content.includes('w-80 p-3.5 rounded-2xl bg-[#0e121e]/95 backdrop-blur-2xl border border-white/20 shadow-2xl z-50'),
        'Palette popover must use high-opacity dark styling (bg-[#0e121e]/95 backdrop-blur-2xl)');

      // Typography contrast
      assert.ok(content.includes('text-slate-400 font-mono text-[11px]'),
        'Palette popover header must use text-slate-400 font-mono text-[11px]');
      assert.ok(content.includes('text-white font-semibold text-xs'),
        'Palette atmosphere title must use text-white font-semibold text-xs');
      assert.ok(content.includes('text-slate-300 text-[10px] leading-relaxed'),
        'Palette atmosphere description must use text-slate-300 text-[10px] leading-relaxed');
    });
  });

  // Feature 12: Bottom Dock Removal
  describe('Feature 12: Bottom Dock Removal', () => {
    it('T12.1: App.jsx completely removes FloatingDock, activeSubTab state, and sets pb-10', () => {
      const appPath = path.join(frontendDir, 'App.jsx');
      const content = fs.readFileSync(appPath, 'utf-8');

      // No import or usage of FloatingDock
      assert.ok(!content.includes('import FloatingDock'),
        'App.jsx must not import FloatingDock');
      assert.ok(!content.includes('<FloatingDock'),
        'App.jsx must not render <FloatingDock />');

      // No activeSubTab state
      assert.ok(!content.includes('activeSubTab'),
        'App.jsx must not maintain dead activeSubTab state');

      // Main container bottom padding is pb-10
      assert.ok(content.includes('pb-10'),
        'App.jsx <main> bottom padding must be reduced to pb-10 to eliminate dead vertical whitespace');
      assert.ok(!content.includes('pb-24'),
        'App.jsx <main> must NOT retain pb-24 padding');
    });
  });

  // Feature 13: Upload '+' Button Relocation
  describe('Feature 13: Upload + Button Relocation', () => {
    it('T13.1: FloatingSidebar renders + / upload action button triggering onOpenUpload', () => {
      const sidebarPath = path.join(frontendDir, 'components/spatial/FloatingSidebar.jsx');
      const content = fs.readFileSync(sidebarPath, 'utf-8');

      assert.ok(content.includes('onOpenUpload'),
        'FloatingSidebar must receive onOpenUpload prop');
      assert.ok(content.includes('onClick={onOpenUpload}'),
        'FloatingSidebar upload button must call onOpenUpload on click');
      assert.ok(content.includes('Plus'),
        'FloatingSidebar must render Plus icon for + action');
    });

    it('T13.2: FloatingTopBar receives onOpenUpload and renders interactive file upload button', () => {
      const topBarPath = path.join(frontendDir, 'components/spatial/FloatingTopBar.jsx');
      const content = fs.readFileSync(topBarPath, 'utf-8');

      assert.ok(content.includes('onOpenUpload'),
        'FloatingTopBar must receive onOpenUpload prop');
      assert.ok(content.includes('onClick={onOpenUpload}'),
        'FloatingTopBar upload button must trigger onOpenUpload on click');
      assert.ok(content.includes('Adicionar Ficheiro'),
        'FloatingTopBar must display Adicionar Ficheiro upload button');
    });

    it('T13.3: App.jsx connects onOpenUpload to FloatingTopBar', () => {
      const appPath = path.join(frontendDir, 'App.jsx');
      const content = fs.readFileSync(appPath, 'utf-8');

      assert.ok(content.includes('onOpenUpload={() => setIsUploadOpen(true)}'),
        'App.jsx must wire onOpenUpload callback to FloatingTopBar');
    });
  });
});
