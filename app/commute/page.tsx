import type { Metadata } from 'next';
import React from 'react';
import { CommuteView } from '@/components/commute/CommuteView';

export const metadata: Metadata = {
  title: 'Smart Commute & Sustainable Choices',
};

export default function CommutePage(): React.ReactElement {
  return <CommuteView />;
}
