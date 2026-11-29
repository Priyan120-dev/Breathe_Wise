'use client';

import React, { useEffect, useState } from 'react';
import { Button, Modal } from '@/components/ui';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import type {
  BudgetLevel,
  CommuteMode,
  HomeType,
  HouseholdProfile,
  SensitivityGroup,
} from '@/types';

const SENSITIVITY_OPTIONS: Array<{ id: SensitivityGroup; label: string }> = [
  { id: 'child', label: 'Children in household' },
  { id: 'older_adult', label: 'Older adults (65+)' },
  { id: 'respiratory', label: 'Asthma / respiratory / heart condition' },
  { id: 'pregnancy', label: 'Pregnancy' },
];

export function ProfileModal(): React.ReactElement | null {
  const { profile, updateProfile, profileModalOpen, setProfileModalOpen } = useBreatheWise();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<HouseholdProfile>(profile);

  useEffect(() => {
    if (profileModalOpen) {
      setDraft(profile);
      setStep(1);
    }
  }, [profileModalOpen, profile]);

  const toggleSensitivity = (id: SensitivityGroup) => {
    setDraft((prev) => ({
      ...prev,
      sensitivities: prev.sensitivities.includes(id)
        ? prev.sensitivities.filter((s) => s !== id)
        : [...prev.sensitivities, id],
    }));
  };

  const handleSave = () => {
    updateProfile(draft);
    setProfileModalOpen(false);
    setStep(1);
  };

  return (
    <Modal
      open={profileModalOpen}
      onClose={() => {
        setProfileModalOpen(false);
        setStep(1);
      }}
      title={`Household Profile (Step ${step} of 3)`}
    >
      <div className="space-y-4">
        {step === 1 && (
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-[var(--text-muted)]">
              Who is in your household? Selecting any group applies more protective AQI thresholds.
            </legend>
            <div className="space-y-2">
              {SENSITIVITY_OPTIONS.map((opt) => {
                const checked = draft.sensitivities.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--border)] px-3 py-2 hover:bg-[var(--surface-muted)]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSensitivity(opt.id)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span className="text-sm">{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="commute-mode" className="block text-sm font-medium">
                Usual commute mode
              </label>
              <select
                id="commute-mode"
                value={draft.commuteMode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, commuteMode: e.target.value as CommuteMode }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="transit">Public transit (bus / metro / rail)</option>
                <option value="drive_solo">Drive solo</option>
                <option value="carpool">Carpool / shared ride</option>
                <option value="walk">Walk</option>
                <option value="cycle">Cycle</option>
                <option value="wfh">Work / study from home</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="commute-hour" className="block text-sm font-medium">
                  Morning commute hour
                </label>
                <input
                  id="commute-hour"
                  type="number"
                  min={0}
                  max={23}
                  value={draft.commuteHour}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      commuteHour: Math.max(0, Math.min(23, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="school-hour" className="block text-sm font-medium">
                  School run hour (optional)
                </label>
                <input
                  id="school-hour"
                  type="number"
                  min={0}
                  max={23}
                  placeholder="None"
                  value={draft.schoolRunHour ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      schoolRunHour:
                        e.target.value === ''
                          ? null
                          : Math.max(0, Math.min(23, Number(e.target.value) || 0)),
                    }))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="home-type" className="block text-sm font-medium">
                  Home type
                </label>
                <select
                  id="home-type"
                  value={draft.homeType}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, homeType: e.target.value as HomeType }))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  <option value="apartment">Apartment</option>
                  <option value="house">House</option>
                </select>
              </div>

              <div>
                <label htmlFor="budget-level" className="block text-sm font-medium">
                  Indoor air budget
                </label>
                <select
                  id="budget-level"
                  value={draft.budget}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, budget: e.target.value as BudgetLevel }))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  <option value="free">Free (zero-cost habits)</option>
                  <option value="low">Low (masks / DIY box-fan)</option>
                  <option value="medium">Medium (HEPA purifier)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--border)] px-3 py-2">
                <input
                  type="checkbox"
                  checked={draft.hasPurifier}
                  onChange={(e) => setDraft((prev) => ({ ...prev, hasPurifier: e.target.checked }))}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span className="text-sm">We already have a HEPA air purifier</span>
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--border)] px-3 py-2">
                <input
                  type="checkbox"
                  checked={draft.hasMask}
                  onChange={(e) => setDraft((prev) => ({ ...prev, hasMask: e.target.checked }))}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span className="text-sm">We have well-fitting N95 / KN95 / FFP2 masks</span>
              </label>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setProfileModalOpen(false);
              setStep(1);
            }}
          >
            Skip for now
          </Button>
          <div className="flex gap-2">
            {step > 1 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                Back
              </Button>
            )}
            {step < 3 ? (
              <Button size="sm" onClick={() => setStep((s) => (s === 1 ? 2 : 3))}>
                Next
              </Button>
            ) : (
              <Button size="sm" onClick={handleSave}>
                Save Profile
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
