"use client";

import { useState, useSyncExternalStore } from "react";
import { MatchRing } from "@/components/MatchRing";

type Program = {
  id: number;
  name: string;
  university: string;
  cost: number;
  duration_months: number;
  location: string;
  tags: string[];
  score: number;
};

const USER_ID_KEY = "seoulCompanionUserId";

// lets React re-read the saved profile ID if another tab changes it
function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export default function Recommend() {
  const [budget, setBudget] = useState("");
  const [durationMonths, setDurationMonths] = useState("");
  const [interests, setInterests] = useState("");
  const [preferredAreas, setPreferredAreas] = useState("");
  const [results, setResults] = useState<Program[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [newUserId, setNewUserId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // the server has no localStorage, so it renders as if nothing is saved
  const savedId = useSyncExternalStore(
    subscribeToStorage,
    () => localStorage.getItem(USER_ID_KEY),
    () => null
  );
  const userId = newUserId ?? (savedId ? Number(savedId) : null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResults([]);

    try {
      const params = new URLSearchParams({
        budget,
        duration_months: durationMonths,
        interests,
        preferred_areas: preferredAreas,
      });

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/recommend?${params}`);

      if (!res.ok) {
        throw new Error("Failed to fetch recommendations");
      }

      const data = await res.json();
      setResults(data);
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile() {
    setSaving(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget: Number(budget),
          duration_months: Number(durationMonths),
          preferences: `interests: ${interests}; areas: ${preferredAreas}`,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save profile");
      }

      const data = await res.json();
      setNewUserId(data.id);
      localStorage.setItem(USER_ID_KEY, String(data.id));
    } catch {
      setError("Couldn't save your profile. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page max-w-2xl">
      <header className="mb-10">
        <h1 className="heading-page mb-3">Find your program</h1>
        <p className="muted text-lg">
          Tell us what matters to you, and we&apos;ll rank every program by fit.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 mb-6">
        <div>
          <label htmlFor="budget" className="field-label">
            Budget (KRW)
          </label>
          <input
            id="budget"
            type="number"
            min="1"
            placeholder="e.g. 15000000"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            required
            className="field"
          />
        </div>
        <div>
          <label htmlFor="duration" className="field-label">
            Duration (months)
          </label>
          <input
            id="duration"
            type="number"
            min="1"
            placeholder="e.g. 6"
            value={durationMonths}
            onChange={(e) => setDurationMonths(e.target.value)}
            required
            className="field"
          />
        </div>
        <div>
          <label htmlFor="interests" className="field-label">
            Interests (optional)
          </label>
          <input
            id="interests"
            type="text"
            placeholder="e.g. stem, business"
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="areas" className="field-label">
            Preferred areas (optional)
          </label>
          <input
            id="areas"
            type="text"
            placeholder="e.g. Sinchon, Gwanak"
            value={preferredAreas}
            onChange={(e) => setPreferredAreas(e.target.value)}
            className="field"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary disabled:opacity-50"
        >
          {loading ? "Finding matches..." : "Get recommendations"}
        </button>
      </form>

      <div className="mb-10">
        {userId ? (
          <p className="text-sm text-[var(--color-accent-match)]">
            Profile saved (ID: {userId})
          </p>
        ) : (
          <button
            onClick={handleSaveProfile}
            disabled={saving || Number(budget) < 1 || Number(durationMonths) < 1}
            className="inline-flex items-center min-h-11 text-sm underline muted hover:text-[var(--color-text)] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save this as my profile"}
          </button>
        )}
      </div>

      {error && <p className="text-[var(--color-accent-cost)] mb-6">{error}</p>}

      <div className="flex flex-col gap-4">
        {results.map((program) => (
          <div key={program.id} className="card flex items-center gap-5">
            <MatchRing score={program.score} size={64} />
            <div className="flex-1 min-w-0">
              <p className="muted text-sm mb-1">{program.university}</p>
              <h2 className="heading-card mb-1">{program.name}</h2>
              <p className="muted text-sm">
                {program.location} · {program.duration_months} months
              </p>
              <p className="price mt-1">₩{program.cost.toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}