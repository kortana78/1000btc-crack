import Link from "next/link"; import { getTargets } from "@/lib/store";
export const dynamic = "force-dynamic";
/** Difficulty proxy: log2(expected kangaroo ops) ≈ (bits-1)/2 for interval width 2^(bits-1).
 *  Exposure bonus only reflects information availability (exposed pubkey vs hash-only), both currently UNVERIFIED for most rows. */
export default async function Page() {
  const targets = await getTargets();
  const scored = targets.map(t => ({ t, logOps: (t.bits - 1) / 2, exposureRank: t.exposure === "EXPOSED" ? 0 : t.exposure === "HASH_ONLY" ? 2 : 1 }))
    .sort((a, b) => a.logOps - b.logOps || a.exposureRank - b.exposureRank || a.t.puzzle - b.t.puzzle);
  return <div>
    <h1 className="text-2xl font-bold">Target Prioritization (algorithmic)</h1>
    <p className="text-lab-muted text-sm mt-1">Ranking by mathematical difficulty only: interval width (bits) → expected bounded-DLP work ≈ 2<sup>(bits−1)/2</sup>, then public-key exposure (exposed &lt; unknown &lt; hash-only, since hash-only also needs pubkey recovery). <b>All exposure values are currently UNVERIFIED</b> — this is a difficulty ordering of the index, not a claim any target is solved/solvable today. <Link href="/targets">Back to database</Link></p>
    <div className="overflow-x-auto mt-4"><table><thead><tr><th>Rank</th><th>Puzzle</th><th>Bits</th><th>≈ log₂(expected ops)</th><th>Exposure (unverified)</th><th>Verified?</th></tr></thead>
    <tbody>{scored.slice(0, 25).map((s, i) => <tr key={s.t.id}><td>{i + 1}</td><td>#{s.t.puzzle}</td><td>{s.t.bits}</td><td>~2<sup>{s.logOps.toFixed(1)}</sup></td><td>{s.t.exposure}</td><td>{s.t.verified ? "YES" : "NO"}</td></tr>)}</tbody></table></div>
    <p className="text-xs text-lab-muted mt-3">Full 160-row database: <Link href="/targets">/targets</Link> (search/sort). Field-level provenance is stored per target and shown on hover in the database notes / TASK-003 audit output.</p>
  </div>;
}
