import Link from "next/link";
const steps = ["Enter your data", "Assess brand affinity", "Get your commercial"];
export default function Home() {
  return (
    <div className="space-y-14">
      <section className="max-w-2xl">
        <h1 className="text-4xl font-semibold leading-tight text-green-deep md:text-5xl">Know your reach. Know your worth.</h1>
        <p className="mt-4 text-lg text-mute">Get a commercial estimate based on your Instagram performance and the brand approaching you.</p>
        <Link href="/calculate" className="btn mt-7">Calculate My Commercial</Link>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s} className={`card ${i === 1 ? "bg-pink-soft" : i === 2 ? "bg-green-soft" : ""}`}>
            <p className="text-sm text-mute">Step {i + 1}</p><p className="mt-1 font-medium">{s}</p>
          </div>
        ))}
      </section>
      <section className="card max-w-3xl space-y-3">
        <h2 className="text-xl font-semibold">How the number is built</h2>
        <p className="text-sm text-mute">We take the median views of your last 3 organic reels, then price them using a CPM (₹ per 1,000 views) from your own completed paid deals or from comparable market deals. We never invent a CPM: if there isn't enough comparable data, we tell you instead of guessing.</p>
        <Link href="/how-pricing-works" className="text-sm font-medium text-green underline">Read the full methodology</Link>
      </section>
    </div>
  );
}
