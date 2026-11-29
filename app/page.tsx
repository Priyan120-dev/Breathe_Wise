import type { Metadata } from 'next';
import React from 'react';
import { DashboardView } from '@/components/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Urban Air Quality Dashboard',
};

export default function HomePage(): React.ReactElement {
  return <DashboardView />;
}
