import type { Metadata } from 'next';
import React from 'react';
import { IndoorToolkitView } from '@/components/toolkit/IndoorToolkitView';

export const metadata: Metadata = {
  title: 'Indoor Air Toolkit',
};

export default function ToolkitPage(): React.ReactElement {
  return <IndoorToolkitView />;
}
