import type { Metadata } from 'next';
import React from 'react';
import { DailyPlannerView } from '@/components/planner/DailyPlannerView';

export const metadata: Metadata = {
  title: 'AI Daily Planner',
};

export default function PlannerPage(): React.ReactElement {
  return <DailyPlannerView />;
}
