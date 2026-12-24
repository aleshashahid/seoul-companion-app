"use client";

import { useState } from "react";
import { MatchRing } from "@/components/MatchRing";

type OptimizeResult = {
  program: {
    name: string;
    university: string;
    cost: number;
    duration_months: number;
    location: string;
  };
  housing: {
    type: string;
    monthly_cost: number;
    location: string;
  };
  total_cost: number;
  remaining_budget: number;
  score: number;
};



export default function Optimizer() {
  const [budget, setBudget] = useState("");
  const [durationMonths, setDurationMonths] = useState("");
  const [interests, setInterests] = useState("");
  const [preferredAreas, setPreferredAreas] = useState("");
  const [results, setResults] = useState<OptimizeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResults([]);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          total_budget: Number(budget),
          duration_months: Number(durationMonths),
          interests: interests ? interests.split(",").map((s) => s.trim()) : [],
          preferred_areas: preferredAreas
            ? preferredAreas.split(",").map((s) => s.trim())
            : [],
        }),
      });

      if (res.status === 404) {
        setError("No affordable combination found. Try a higher budget.");
        return;
      }

      if (!res.ok) {
        throw new Error("Optimization failed");
      }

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
        <h1 className="heading-page mb-3">Find your best fits</h1>
        <p className="muted text-lg">
          One budget, up to three program and housing combinations that fit.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 mb-12">
        <div>
          <label htmlFor="budget" className="field-label">
            Total budget (KRW)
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
          className="btn btn-primary mt-2 disabled:opacity-50"
        >
          {loading ? "Searching combinations..." : "Find my matches"}
        </button>
      </form>

      {error && (
        <p className="text-[var(--color-accent-cost)] mb-6">{error}</p>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-6">
          {results.map((result, index) => (
            <div
              key={index}
              className="card p-0"
            >
              {index === 0 && (
                <div className="bg-[var(--color-accent-match)] text-[var(--color-surface)] text-xs font-medium px-6 py-1.5 rounded-t-[calc(var(--radius-card)-1px)]">
                  Best match
                </div>
              )}
              <div className="p-6 flex flex-col-reverse items-start gap-4 sm:flex-row sm:justify-between">
                <div className="min-w-0">
                  <p className="muted text-sm mb-1">
                    {result.program.university}
                  </p>
                  <h2 className="heading-card text-2xl mb-1">
                    {result.program.name}
                  </h2>
                  <p className="muted text-sm">
                    {result.program.location} · {result.program.duration_months} months
                  </p>
                </div>
                <MatchRing score={result.score} />
              </div>

              {/* the notched divider — two half-circles cut into the edges,
                  mimicking a real ticket's tear-line */}
              <div className="relative flex items-center px-6">
                <span
                  aria-hidden="true"
                  className="absolute -left-px h-6 w-3 rounded-r-full border border-l-0 border-[var(--color-border)] bg-[var(--color-bg)]"
                />
                <div className="flex-1 border-t border-dashed border-[var(--color-border-strong)]" />
                <span
                  aria-hidden="true"
                  className="absolute -right-px h-6 w-3 rounded-l-full border border-r-0 border-[var(--color-border)] bg-[var(--color-bg)]"
                />
              </div>

              <div className="p-6">
                <p className="muted text-sm mb-1">Housing</p>
                <p className="font-medium mb-1">
                  {result.housing.type} in {result.housing.location}
                </p>
                <p className="muted text-sm">
                  ₩{result.housing.monthly_cost.toLocaleString()}/month
                </p>

                <div className="flex flex-wrap gap-x-6 gap-y-4 mt-6 pt-6 border-t border-[var(--color-border)]">
                  <div>
                    <p className="muted text-xs mb-1">
                      Total cost
                    </p>
                    <p className="price text-lg">
                      ₩{result.total_cost.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="muted text-xs mb-1">
                      Remaining
                    </p>
                    <p className="text-lg font-semibold tabular-nums">
                      ₩{result.remaining_budget.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}