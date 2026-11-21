import React from 'react';
import RulesStudio from '../../rules/RulesStudio';

export default function RulesView({ existingRules = [], onRuleSaved }) {
  return (
    <div className="space-y-6">
      <RulesStudio existingRules={existingRules} onRuleSaved={onRuleSaved} />
    </div>
  );
}
