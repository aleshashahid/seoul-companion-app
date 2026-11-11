import Link from "next/link";
import { notFound } from "next/navigation";

type Place = { name: string; lat: number; lon: number };
type PlacesResponse = { neighborhood: string; places: Record<string, Place[]> };

const SECTIONS = [
  { key: "cafe", label: "Cafés" },
  { key: "food", label: "Food" },
  { key: "study", label: "Study spots" },
] as const;

async function getPlaces(id: string): Promise<PlacesResponse> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/neighborhoods/${id}/places`,
    { cache: "no-store" }
  );
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error("Failed to fetch places");
  return res.json();
}

export default async function NeighborhoodDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPlaces(id);

  return (
    <main className="min-h-screen px-6 py-16 max-w-2xl mx-auto">
      <Link
        href="/neighborhoods"
        className="text-sm text-[var(--color-text)]/60 hover:text-[var(--color-text)]"
      >
        ← Back to neighborhoods
      </Link>

      <h1 className="font-[family-name:var(--font-display)] text-4xl mt-4 mb-10 text-[var(--color-text)]">
        {data.neighborhood}
      </h1>

      <div className="flex flex-col gap-8">
        {SECTIONS.map(({ key, label }) => {
          const places = data.places[key] ?? [];
          return (
            <section key={key}>
              <h2 className="font-[family-name:var(--font-display)] text-2xl mb-3">
                {label}
              </h2>
              {places.length === 0 ? (
                <p className="text-sm text-[var(--color-text)]/50">Nothing listed yet.</p>
              ) : (
                <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
                  {places.map((p, i) => (
                    <div key={i} className="flex justify-between items-center px-5 py-3">
                      <span>{p.name}</span>
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-[var(--color-accent-match)] hover:underline"
                      >
                        Map
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <p className="text-xs text-[var(--color-text)]/50 mt-12">
        Place data ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          OpenStreetMap contributors
        </a>
      </p>
    </main>
  );
}
