'use client';

import React, { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { AlertBanner, Button, Card } from '@/components/ui';
import type { ChatMessage, ChatResponse } from '@/types';

const SUGGESTION_CHIPS = [
  'Should I open windows right now?',
  'Is it safe for my child to walk to school?',
  'How do I reduce indoor cooking smog?',
  'What mask works best for winter PM2.5?',
] as const;

interface DisplayMessage extends ChatMessage {
  isFallback?: boolean;
  fallbackMessage?: string;
  badgeLabel?: string;
  actionBullets?: string[];
  medicalNotice?: string;
}

export function ChatAssistantView(): React.ReactElement {
  const { aqiData, location, profile, stationConfigured, stationComparison } = useBreatheWise();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: DisplayMessage = {
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const priorHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
    }));
    setMessages((prev) => [...prev, userMsg].slice(-12));
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
          context: {
            locationName: aqiData?.location.name ?? location.name,
            usAqi: aqiData?.current.usAqi ?? null,
            categoryLabel: aqiData?.current.categoryLabel ?? 'Unknown',
            dominantPollutant: aqiData?.rules.dominantPollutant ?? 'PM2.5',
            suitability: aqiData?.rules.nowSuitability ?? 'caution',
            ventilationAdvice:
              aqiData?.rules.ventilation.detail ??
              'Live readings unavailable; check local air quality before ventilating.',
            dataAsOf: aqiData?.dataAsOf ?? new Date().toISOString(),
            isDemo: aqiData?.isDemo ?? false,
            liveAvailable: aqiData !== null && !aqiData.isDemo,
            sensitivities: profile.sensitivities,
            bestWindow: aqiData?.rules.bestOutdoorWindow
              ? `${aqiData.rules.bestOutdoorWindow.startHour}–${aqiData.rules.bestOutdoorWindow.endHour} (avg AQI ${aqiData.rules.bestOutdoorWindow.avgUsAqi})`
              : null,
            worstWindow: aqiData?.rules.worstOutdoorWindow
              ? `${aqiData.rules.worstOutdoorWindow.startHour}–${aqiData.rules.worstOutdoorWindow.endHour} (avg AQI ${aqiData.rules.worstOutdoorWindow.avgUsAqi})`
              : null,
            commuteMode: profile.commuteMode,
            budget: profile.budget,
            hasPurifier: profile.hasPurifier,
            hasMask: profile.hasMask,
            ...(stationConfigured && stationComparison ? { stationComparison } : {}),
          },
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(errJson?.error?.message ?? 'Assistant request failed.');
      }

      const data = (await res.json()) as ChatResponse;
      const assistantMsg: DisplayMessage = {
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
        isFallback: data.isFallback,
        fallbackMessage: data.fallbackMessage,
        badgeLabel: data.badgeLabel,
        actionBullets: data.actionBullets,
        medicalNotice: data.medicalNotice,
      };
      setMessages((prev) => [...prev, assistantMsg].slice(-12));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Lifestyle Assistant</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Ask about today’s air quality, routines, or indoor hacks. Grounded in your verified
          readings—never medical advice.
        </p>
      </div>

      {(!aqiData || aqiData.isDemo) && (
        <AlertBanner
          tone="warning"
          title="Live data unavailable"
          message={
            aqiData?.isDemo
              ? 'Assistant is currently grounded in the Demo winter-smog dataset, not live readings.'
              : 'Waiting for air-quality readings; answers will note that live data is unavailable.'
          }
        />
      )}

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
        {SUGGESTION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(chip)}
            className="min-h-[38px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)] disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Chat Log */}
      <Card className="space-y-4">
        <div
          role="log"
          aria-live="polite"
          aria-label="Conversation history"
          className="min-h-[240px] max-h-[460px] space-y-3 overflow-y-auto pr-1"
        >
          {messages.length === 0 && (
            <p className="py-12 text-center text-sm text-[var(--text-muted)]">
              Pick a suggestion above or ask a question about navigating today’s air quality.
            </p>
          )}
          {messages.map((msg, idx) => (
            <div
              key={`${msg.timestamp}-${idx}`}
              className={`rounded-xl p-3.5 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-[var(--accent)] text-white dark:text-slate-950'
                  : 'mr-auto max-w-[92%] border border-[var(--border)] bg-[var(--surface-muted)]'
              }`}
            >
              {msg.badgeLabel && (
                <div className="mb-1.5 space-y-1">
                  <p
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      msg.isFallback
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-[var(--accent)]'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {msg.badgeLabel}
                  </p>
                  {msg.isFallback && msg.fallbackMessage && (
                    <p
                      role="status"
                      className="rounded border border-amber-600/30 bg-amber-50 px-2 py-1 text-[11px] text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
                    >
                      {msg.fallbackMessage}
                    </p>
                  )}
                </div>
              )}
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.actionBullets && msg.actionBullets.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                  {msg.actionBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
              {msg.medicalNotice && (
                <p className="mt-2 rounded-lg border border-amber-600/30 bg-amber-50 p-2 text-xs text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                  {msg.medicalNotice}
                </p>
              )}
            </div>
          ))}
          {loading && (
            <p className="text-xs text-[var(--text-muted)]">Thinking with verified context...</p>
          )}
        </div>

        {error && <AlertBanner tone="error" title="Chat error" message={error} />}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex gap-2 border-t border-[var(--border)] pt-3"
        >
          <label htmlFor="chat-input" className="sr-only">
            Ask BreatheWise assistant
          </label>
          <input
            id="chat-input"
            type="text"
            maxLength={500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about ventilation, school commute, or indoor air..."
            className="min-h-[44px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          />
          <Button type="submit" disabled={loading || input.trim().length === 0}>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
