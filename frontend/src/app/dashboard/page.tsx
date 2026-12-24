type Program = {
  id: number;
  name: string;
  university: string;
  cost: number;
  duration_months: number;
  location: string;
  tags: string[];
};

async function getPrograms(): Promise<Program[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/programs`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch programs");
  }

  return res.json();
}

export default async function Dashboard() {
  const programs = await getPrograms();

  return (
    <main className="page">
      <header className="mb-10 max-w-2xl">
        <h1 className="heading-page mb-3">Programs in Seoul</h1>
        <p className="muted text-lg">
          Every program in one place, with cost and length at a glance.
        </p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {programs.map((program) => (
          <li key={program.id} className="card card-hover flex flex-col">
            <p className="muted text-sm mb-1">{program.university}</p>
            <h2 className="heading-card mb-2">{program.name}</h2>
            <p className="muted text-sm mb-4">
              {program.location} · {program.duration_months} months
            </p>

            {program.tags.length > 0 && (
              <ul className="flex flex-wrap gap-1.5 mb-6" aria-label="Tags">
                {program.tags.map((tag) => (
                  <li key={tag} className="tag">
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-auto pt-4 border-t border-[var(--color-border)]">
              <p className="muted text-xs mb-0.5">Program cost</p>
              <p className="price text-2xl">₩{program.cost.toLocaleString()}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
