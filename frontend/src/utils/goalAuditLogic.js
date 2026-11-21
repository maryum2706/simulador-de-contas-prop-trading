/**
 * Goal Audit & Inspection Logic Utility
 * Computes audit metrics for Metas & Barreiras modal views.
 */

export const GOAL_TYPES = ['target', 'buffer', 'days', 'payout', 'consistency'];

export const ACTION_BUTTON_MAP = Object.freeze({
  'Detalhes': 'target',
  'Auditar': 'buffer',
  'Verificar': 'days',
  'Projeção': 'payout',
  'Relatório': 'consistency',
});

export function resolveModalTypeFromAction(actionText) {
  const clean = String(actionText || '').replace(/^\+\s*/, '').trim();
  return ACTION_BUTTON_MAP[clean] || 'unknown';
}

function safeNumber(val, fallback = 0) {
  if (val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function computeGoalAuditMetrics(type, simulationData) {
  const stats = simulationData?.stats || {};
  const rules = simulationData?.rules_snapshot || {};
  const metadata = simulationData?.metadata || {};

  switch (type) {
    case 'target': {
      const profitTarget = safeNumber(rules.profit_target, 3000);
      const netProfit = safeNumber(stats.net_profit, 0);
      const progressPercent = profitTarget > 0
        ? Math.max(0, Math.min(100, Math.round((Math.max(netProfit, 0) / profitTarget) * 100)))
        : 0;
      const remaining = Math.max(0, profitTarget - netProfit);
      const isAchieved = profitTarget > 0 && netProfit >= profitTarget;
      return {
        type: 'target',
        title: 'Meta de Lucro (Target)',
        target: profitTarget,
        current: netProfit,
        percent: progressPercent,
        remaining,
        isAchieved,
        statusLabel: isAchieved ? 'ALCANÇADO' : 'EM PROGRESSO',
      };
    }
    case 'buffer': {
      const bufferAllowed = safeNumber(rules.max_drawdown, safeNumber(stats.buffer_amount, 2500));
      const maxDD = safeNumber(stats.max_drawdown_amount, 0);
      const marginRemaining = Math.max(0, bufferAllowed - maxDD);
      const marginPercent = bufferAllowed > 0
        ? Math.max(0, Math.min(100, Math.round((marginRemaining / bufferAllowed) * 100)))
        : 0;
      const bullets = safeNumber(
        stats.effective_bullets,
        bufferAllowed > 0 ? (marginRemaining / 500) : 0
      );
      const isViolated = bufferAllowed <= 0 || maxDD >= bufferAllowed;
      return {
        type: 'buffer',
        title: 'Margem do Drawdown',
        bufferAllowed,
        maxDD,
        marginRemaining,
        marginPercent,
        effectiveBullets: Number(bullets.toFixed(1)),
        isViolated,
        statusLabel: isViolated ? 'VIOLADO' : 'SEGURO',
      };
    }
    case 'days': {
      const minDaysRequired = safeNumber(rules.min_trading_days, 5);
      const simulatedDays = safeNumber(
        stats.trading_days,
        Array.isArray(stats.equity_curve) ? stats.equity_curve.length : 4
      );
      const isCompliant = simulatedDays >= minDaysRequired;
      return {
        type: 'days',
        title: 'Dias Mínimos de Operação',
        required: minDaysRequired,
        current: simulatedDays,
        isCompliant,
        statusLabel: isCompliant ? 'CONFORME' : 'DIAS INSUFICIENTES',
      };
    }
    case 'payout': {
      const netProfit = safeNumber(stats.net_profit, 0);
      const payoutThreshold = 2500;
      const eligibleAmount = Math.max(0, netProfit * 0.7);
      const canWithdraw = netProfit >= payoutThreshold;
      return {
        type: 'payout',
        title: 'Buffer Primeiro Saque',
        threshold: payoutThreshold,
        eligibleAmount,
        canWithdraw,
        statusLabel: canWithdraw ? 'ELEGÍVEL' : 'ABAIXO DO TETO',
      };
    }
    case 'consistency': {
      const maxConcentrationAllowed = 0.30; // 30% max/day
      const netProfit = safeNumber(stats.net_profit, 0);
      const largestDayProfit = safeNumber(
        stats.largest_profit_day,
        netProfit > 0 ? netProfit * 0.18 : 0
      );
      const ratio = netProfit > 0 ? Math.max(0, largestDayProfit / netProfit) : 0;
      const isCompliant = ratio <= maxConcentrationAllowed;
      return {
        type: 'consistency',
        title: 'Regra de Consistência',
        ratio: Math.round(ratio * 100),
        allowedRatio: 30,
        isCompliant,
        statusLabel: isCompliant ? 'CONFORME' : 'CONCENTRAÇÃO EXCESSIVA',
      };
    }
    default:
      return {
        type: 'unknown',
        title: 'Auditoria Geral',
        statusLabel: 'DADOS INDISPONÍVEIS',
      };
  }
}
