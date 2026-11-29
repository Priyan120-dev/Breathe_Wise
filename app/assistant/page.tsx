import type { Metadata } from 'next';
import React from 'react';
import { ChatAssistantView } from '@/components/assistant/ChatAssistantView';

export const metadata: Metadata = {
  title: 'AI Lifestyle Assistant',
};

export default function AssistantPage(): React.ReactElement {
  return <ChatAssistantView />;
}
