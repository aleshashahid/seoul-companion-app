"use client";

import { useState } from "react";
import Link from "next/link";
import { MatchRing } from "@/components/MatchRing";

type Neighborhood = {
  id: number;
  name: string;
  average_monthly_cost: number;
  nightlife_score: number;
  shopping_score: number;
  safety_score: number;
  transit_score: number;
  study_environment_score: number;
  tags: string[];
  match_score: number;
};

// each priority is a 0-1 slider — how much the user cares about that dimension
const PRIORITIES = [
  { key: "nightlife", label: "Nightlife" },
  { key: "shopping", label: "Shopping" },
  { key: "safety", label: "Safety" },
  { key: "transit", label: "Transit" },
  { key: "study", label: "Study environment" },
] as const;

export default function Neighborhoods() {
  // one state value per priority, all starting at 0.5 (neutral)
  const [priorities, setPriorities] = useState<Record<string, number>>({
    nightlife: 0.5,
    shopping: 0.5,
    safety: 0.5,
    transit: 0.5,
    study: 0.5,
  });
  const [results, setResults] = useState<Neighborhood[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updatePriority(key: string, value: number) {
    // spread the existing object, override just the one key that changed —
    // never mutate state directly, always create a new object
    setPriorities((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSearch() {
    setLoading(true);
    setError("");
    setResults([]);
    try {
      const params = new URLSearchParams(
        Object.fromEntries(
          Object.entries(priorities).map(([k, v]) => [k, String(v)])
        )
      );
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/neighborhoods/match?${params}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setResults(data);
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page max-w-2xl">
      <header className="mb-10">
        <h1 className="heading-page mb-3">Which neighborhood fits you?</h1>
        <p className="muted text-lg">
          Tell us what matters most, and we&apos;ll rank Seoul&apos;s neighborhoods for you.
        </p>
      </header>

      <div className="card mb-10">
        {PRIORITIES.map(({ key, label }) => (
          <div key={key} className="mb-5 last:mb-0">
            <div className="flex justify-between mb-2">
              <label htmlFor={key} className="text-sm font-medium">
                {label}
              </label>
              <span className="muted text-sm tabular-nums">
                {Math.round(priorities[key] * 100)}%
              </span>
            </div>
            <input
              id={key}
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={priorities[key]}
              onChange={(e) => updatePriority(key, Number(e.target.value))}
              className="w-full accent-[var(--color-accent-match)]"
            />
          </div>
        ))}

        <button
          onClick={handleSearch}
          disabled={loading}
          className="btn btn-primary w-full mt-6 disabled:opacity-50"
        >
          {loading ? "Ranking neighborhoods..." : "Show my matches"}
        </button>
      </div>

      {error && <p className="text-[var(--color-accent-cost)] mb-6">{error}</p>}

      <div className="flex flex-col gap-4">
        {results.map((n) => (
          <Link
            key={n.id}
            href={`/neighborhoods/${n.id}`}
            className="card card-link flex items-center gap-5"
          >
            <MatchRing score={n.match_score} size={64} />
            <div className="flex-1 min-w-0">
              <h2 className="heading-card mb-1">{n.name}</h2>
              <p className="muted text-sm mb-2">
                ₩{n.average_monthly_cost.toLocaleString()}/month avg
              </p>
              {n.tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
                  {n.tags.map((tag) => (
                    <li key={tag} className="tag">
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}