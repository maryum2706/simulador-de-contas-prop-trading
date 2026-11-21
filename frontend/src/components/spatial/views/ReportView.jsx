import React from 'react';
import InstitutionalReport from '../../report/InstitutionalReport';

export default function ReportView({ simulationData }) {
  return (
    <div className="space-y-6">
      <InstitutionalReport simulationData={simulationData} />
    </div>
  );
}
