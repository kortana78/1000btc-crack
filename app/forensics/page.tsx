import { constructionHypotheses } from "@/lib/labdata"; import { getHypotheses } from "@/lib/store";
export const dynamic = "force-dynamic";
export default async function Page() {
  const hyps = await getHypotheses();
  return <div>
    <h1 className="text-2xl font-bold">Construction Forensics Lab</h1>
    <p className="text-lab-muted text-sm mt-1">Agent Alpha's workstream. Competing generation hypotheses — every formula must be testable against <b>multiple</b> recovered keys. The low-bit masking formula is <b>not</b> assumed correct.</p>
    <section className="panel mt-4"><h2 className="font-bold">Competing construction hypotheses</h2>
      <div className="overflow-x-auto mt-2"><table><thead><tr><th>ID</th><th>Construction</th><th>Formula</th><th>Status</th><th>Falsification test</th><th>Evidence note</th></tr></thead>
      <tbody>{constructionHypotheses.map(h => <tr key={h.id}><td className="font-mono">{h.id}</td><td>{h.name}</td><td className="font-mono text-xs">$ {h.formula} $</td><td><span className="badge">{h.status}</span></td><td className="text-xs">{h.test}</td><td className="text-xs">{h.evidence}</td></tr>)}</tbody></table></div>
    </section>
    <div className="grid md:grid-cols-2 gap-4 mt-4">
      <section className="panel"><h2 className="font-bold">Investigation areas</h2><ul className="list-disc ml-5 text-sm mt-2 space-y-1"><li>Original deterministic-wallet construction (primary sources first)</li><li>Historical wallet software + versions available at the time</li><li>PRNG / entropy quality and seed derivation</li><li>Masking &amp; truncation variants (endian, bit-order, hash choice)</li><li>Cross-puzzle relationships in recovered keys</li><li>Recovered private-key dataset (TASK-003 — verified, per-field provenance)</li></ul></section>
      <section className="panel"><h2 className="font-bold">Charter hypotheses A–D</h2>{hyps.filter(h => ["H-A", "H-B", "H-C", "H-D"].includes(h.id)).map(h => <p key={h.id} className="text-sm mt-2"><span className="badge">{h.status}</span> <b>{h.id}</b> — {h.statement}</p>)}</section>
    </div>
  </div>;
}
