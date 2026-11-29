import type { Metadata } from 'next';
import React from 'react';
import { HabitTrackerView } from '@/components/tracker/HabitTrackerView';

export const metadata: Metadata = {
  title: 'Impact & Habit Tracker',
};

export default function TrackerPage(): React.ReactElement {
  return <HabitTrackerView />;
}
