import { SECP256K1, mathTopics } from "@/lib/labdata"; import { getHypotheses } from "@/lib/store";
export const dynamic = "force-dynamic";
export default async function Page() {
  const hyps = await getHypotheses();
  return <div>
    <h1 className="text-2xl font-bold">Mathematical Attack Lab</h1>
    <p className="text-lab-muted text-sm mt-1">Agent Beta's workstream. Theoretical claims are labelled THEORY; performance claims require EMPIRICAL benchmarks recorded as experiments.</p>
    <section className="panel mt-4"><h2 className="font-bold">secp256k1 parameters (SEC 2 — PROVEN reference values)</h2>
      <p className="font-mono text-sm mt-2">{SECP256K1.equation}</p>
      <div className="overflow-x-auto mt-2"><table><tbody>
        <tr><td className="font-mono">p</td><td className="font-mono text-xs break-all">{SECP256K1.p}</td></tr>
        <tr><td className="font-mono">n (group order)</td><td className="font-mono text-xs break-all">{SECP256K1.n}</td></tr>
        <tr><td className="font-mono">G.x</td><td className="font-mono text-xs break-all">{SECP256K1.Gx}</td></tr>
        <tr><td className="font-mono">G.y</td><td className="font-mono text-xs break-all">{SECP256K1.Gy}</td></tr>
      </tbody></table></div>
      <p className="text-xs text-lab-muted mt-2">Bounded DLP: given Q=kG with k in [a,b], standard kangaroo cost is O(sqrt(b-a)) group operations. Any GLV/negation improvement must survive TASK-004 independent recalculation + benchmarking.</p>
    </section>
    <section className="panel mt-4"><h2 className="font-bold">Attack methods register</h2>
      {mathTopics.map(m => <div key={m.name} className="border-t border-lab-line py-3 mt-1"><span className="badge">{m.kind}</span> <b>{m.name}</b><p className="text-sm text-neutral-400 mt-1">{m.detail}</p></div>)}
    </section>
    <section className="panel mt-4"><h2 className="font-bold">Charter hypotheses E–F</h2>{hyps.filter(h => ["H-E", "H-F"].includes(h.id)).map(h => <p key={h.id} className="text-sm mt-2"><span className="badge">{h.status}</span> <b>{h.id}</b> — {h.statement}</p>)}</section>
  </div>;
}
