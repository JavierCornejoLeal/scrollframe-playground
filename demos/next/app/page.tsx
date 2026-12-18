import HeroSequence from "../components/HeroSequence";

export default function Home() {
  return (
    <main>
      <HeroSequence />
      <section className="page-text">
        <h1>Scrollframe · Next.js</h1>
        <p>This page renders the shared Scrollframe sequence with @scrollframe/react.</p>
        <a href="/">Back to all integrations</a>
      </section>
    </main>
  );
}
