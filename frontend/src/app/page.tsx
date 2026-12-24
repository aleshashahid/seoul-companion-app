import Image from "next/image";
import Link from "next/link";

// ---------------------------------------------------------------------------
// HERO IMAGE: to use your own photo, put it in frontend/public/images/ and
// change `src` below, e.g. "/images/hero.jpg". The frame keeps a fixed shape
// (square on phones, 4:5 on wide screens) and crops the photo to fit, so
// swapping the image never shifts the layout.
// ---------------------------------------------------------------------------
const HERO_IMAGE = {
  src: "/images/hero.svg",
  alt: "A view of Seoul",
};

const FEATURES = [
  {
    href: "/optimizer",
    title: "Optimize",
    text: "Find up to three program and housing combinations that fit your total budget.",
  },
  {
    href: "/recommend",
    title: "Recommend",
    text: "Rank every program by your budget, length of stay, interests and preferred areas.",
  },
  {
    href: "/neighborhoods",
    title: "Neighborhoods",
    text: "Match neighborhoods to what matters to you, then see nearby cafés, food and study spots.",
  },
];

export default function Home() {
  return (
    <main className="page">
      <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="eyebrow mb-4">
            Study abroad in Seoul, planned around your budget
          </p>
          <h1 className="heading-display mb-6">Seoul Companion</h1>
          <p className="muted text-lg leading-relaxed max-w-md mb-8">
            Find the program, housing, and neighborhood that actually fit your
            budget and interests — not just a list to sort through yourself.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/optimizer" className="btn btn-primary">
              Find my matches
            </Link>
            <Link href="/dashboard" className="btn btn-secondary">
              Browse programs
            </Link>
          </div>
        </div>

        <div className="relative aspect-square lg:aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-tag)]">
          <Image
            src={HERO_IMAGE.src}
            alt={HERO_IMAGE.alt}
            fill
            preload
            sizes="(min-width: 1024px) 480px, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      <section className="section" aria-labelledby="features-heading">
        <h2 id="features-heading" className="heading-section mb-6">
          Plan your stay
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.href} className="flex">
              <Link
                href={feature.href}
                className="card card-link flex flex-1 flex-col"
              >
                <h3 className="heading-card mb-2">{feature.title}</h3>
                <p className="muted leading-relaxed mb-6">{feature.text}</p>
                <span
                  aria-hidden="true"
                  className="mt-auto text-sm font-semibold text-[var(--color-text)]"
                >
                  Open →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
