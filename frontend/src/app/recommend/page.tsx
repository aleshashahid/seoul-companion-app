"use client";

import { useState, useEffect } from "react";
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

export default function Recommend() {
  const [budget, setBudget] = useState("");
  const [durationMonths, setDurationMonths] = useState("");
  const [interests, setInterests] = useState("");
  const [preferredAreas, setPreferredAreas] = useState("");
  const [results, setResults] = useState<Program[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const savedId = localStorage.getItem("seoulCompanionUserId");
    if (savedId) {
      setUserId(Number(savedId));
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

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
    } catch (err) {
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
      setUserId(data.id);
      localStorage.setItem("seoulCompanionUserId", String(data.id));
    } catch (err) {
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
        <input
          type="number"
          placeholder="Budget (KRW)"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          required
          className="field"
        />
        <input
          type="number"
          placeholder="Duration (months)"
          value={durationMonths}
          onChange={(e) => setDurationMonths(e.target.value)}
          required
          className="field"
        />
        <input
          type="text"
          placeholder="Interests (e.g. stem, business)"
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          className="field"
        />
        <input
          type="text"
          placeholder="Preferred areas (e.g. Sinchon, Gwanak)"
          value={preferredAreas}
          onChange={(e) => setPreferredAreas(e.target.value)}
          className="field"
        />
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
            disabled={saving || !budget || !durationMonths}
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