import HeroSequence from "./components/HeroSequence";

export default function App() {
  return (
    <main>
      <HeroSequence />
      <section className="page-text">
        <h1>Scrollframe · React</h1>
        <p>This page renders the shared Scrollframe sequence with @scrollframe/react.</p>
        <a href="/">Back to all integrations</a>
      </section>
    </main>
  );
}
