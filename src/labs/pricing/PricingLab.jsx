import React, { useState } from 'react';
import { Choices } from '../../components/ui';
import OptimizerView from './OptimizerView';
import RulesView from './RulesView';

const VIEWS = [
  { value: 'optimizer', label: 'Price optimizer' },
  { value: 'rules', label: 'Pricing rules and shadow mode' },
];

export default function PricingLab() {
  const [view, setView] = useState('optimizer');
  return (
    <>
      <div className="mb-6"><Choices label="View" options={VIEWS} value={view} onChange={setView} /></div>
      {view === 'optimizer' ? <OptimizerView /> : <RulesView />}
    </>
  );
}
