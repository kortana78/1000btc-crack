import { getTargets } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Page(props: { searchParams: { q?: string; sort?: string } }) {
  const searchParams = props.searchParams;
  let targets = await getTargets();
  const q = (searchParams.q || "").toLowerCase();
  if (q)
    targets = targets.filter(
      (t) =>
        String(t.puzzle).includes(q) ||
        t.address.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  if (searchParams.sort === "puzzle") targets = [...targets].sort((a, b) => a.puzzle - b.puzzle);
  if (searchParams.sort === "bits") targets = [...targets].sort((a, b) => a.bits - b.bits);
  if (searchParams.sort === "reward") targets = [...targets].sort((a, b) => (b.reward_btc ?? -1) - (a.reward_btc ?? -1));

  return (
    <div>
      <h1 className="text-2xl font-bold">Targets</h1>
      <p className="text-lab-muted text-sm mt-1">
        All 160 puzzle indices. No field invented — each carries per-field provenance (value/source/
        verification status/date) stored on the record. A field is only labelled VERIFIED after
        independent blockchain/primary-source checking (TASK-003). Difficulty ranking: <a href="/targets/prioritized">/targets/prioritized</a>
      </p>
      <form className="flex gap-2 my-4 max-w-xl">
        <input name="q" placeholder="Search puzzle, address, status" defaultValue={searchParams.q || ""} />
        <select name="sort" defaultValue={searchParams.sort || ""}>
          <option value="">Sort</option>
          <option value="puzzle">Puzzle</option>
          <option value="bits">Bits</option>
          <option value="reward">Reward</option>
        </select>
        <button className="primary">Filter</button>
      </form>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Reward</th><th>Address</th><th>Public key</th><th>Interval</th>
              <th>Bits</th><th>Pubkey exposed</th><th>Balance</th><th>Status</th><th>Verified</th><th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {targets.map((t) => (
              <tr key={t.id}>
                <td>{t.puzzle}</td>
                <td>{t.reward_btc ?? "— unverified"}</td>
                <td className="font-mono break-all">{t.address || "UNVERIFIED - not yet entered"}</td>
                <td className="font-mono text-xs">{t.public_key || "unknown/unverified"}</td>
                <td className="font-mono text-[10px] break-all max-w-xs">[{t.interval_lo}, {t.interval_hi}]</td>
                <td>{t.bits}</td>
                <td>{t.pubkey_exposed ? "Yes" : "No / unknown"}</td>
                <td>{t.balance_btc ?? "-"}</td>
                <td><span className="badge">{t.status}</span></td>
                <td>{t.verified ? "VERIFIED" : "NO"}</td>
                <td className="max-w-sm text-xs">{t.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
