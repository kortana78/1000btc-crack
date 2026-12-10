import { getExperiments } from "@/lib/store";
export const dynamic = "force-dynamic";
export default async function Page() {
  const exps = await getExperiments();
  return <div>
    <h1 className="text-2xl font-bold">Experiments — Laboratory Notebook</h1>
    <p className="text-lab-muted text-sm mt-1">Full traceability: task, target, hypothesis, code ref + git SHA, input hash, curve/interval, operations, hardware, verification. Failed/inconclusive results remain visible. No fabricated progress anywhere.</p>
    {exps.length === 0 && <div className="panel mt-4"><p>No experiments submitted yet. Agents submit via runner/API with task_id + hypothesis_id + git_sha + input_hash.</p></div>}
    {exps.map(e => <article key={e.id} className="panel mt-4"><span className="badge">{e.result}</span> <span className="badge">{e.simulated ? "SIMULATED" : "REAL TARGET"}</span> <b>{e.id}: {e.title}</b>
      <div className="grid md:grid-cols-2 gap-2 text-sm mt-2">
        <p><b>Task:</b> {e.task_id}</p><p><b>Target / Hypothesis:</b> {e.target_id || "—"} / {e.hypothesis_id || "—"}</p>
        <p><b>Hypothesis:</b> {e.hypothesis}</p><p><b>Assumptions:</b> {e.assumptions}</p>
        <p><b>Inputs:</b> {e.input_data}</p><p><b>Input hash:</b> <span className="font-mono text-xs">{e.input_hash || "not recorded"}</span></p>
        <p><b>Code ref:</b> {e.code_ref}</p><p><b>Git SHA:</b> <span className="font-mono text-xs">{e.git_sha || "not recorded"}</span></p>
        <p><b>Curve / Interval:</b> {e.curve || "—"} / {e.interval || "—"}</p><p><b>Operations:</b> {e.operations || "—"}</p>
        <p><b>Expected:</b> {e.expected}</p><p><b>Actual:</b> {e.actual}</p>
        <p><b>Environment:</b> {e.environment}</p><p><b>Runtime/cost:</b> {e.runtime}</p>
        <p><b>Verification:</b> {e.verification}</p><p><b>Reproduction:</b> {e.reproduction}</p>
      </div></article>)}
  </div>;
}
