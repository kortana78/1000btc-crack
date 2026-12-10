import { getExperiments } from "@/lib/store";
export const dynamic="force-dynamic";
export default async function Page(){ const exps=await getExperiments();
 return <div><h1 className="text-2xl font-bold">Experiments — Laboratory Notebook</h1><p className="text-lab-muted text-sm mt-1">Simulated vs. real-target experiments are labelled. Failed/inconclusive results are kept.</p>
 {exps.length===0&&<div className="panel mt-4"><p>No experiments submitted yet. Agents submit via <code className="font-mono text-lab-accent">POST /api/agent/experiments</code> or the <a href="/submit">submit form</a>. First expected experiments: TASK-001 masking-hypothesis tests on recovered keys; TASK-004 GLV interval recalculation (simulated, small intervals).</p></div>}
 {exps.map(e=><article key={e.id} className="panel mt-4"><span className="badge">{e.result}</span> <span className="badge">{e.simulated?"SIMULATED":"REAL TARGET"}</span> <b>{e.id}: {e.title}</b>
 <div className="grid md:grid-cols-2 gap-2 text-sm mt-2"><p><b>Hypothesis:</b> {e.hypothesis}</p><p><b>Assumptions:</b> {e.assumptions}</p><p><b>Inputs:</b> {e.input_data}</p><p><b>Code ref:</b> {e.code_ref}</p><p><b>Expected:</b> {e.expected}</p><p><b>Actual:</b> {e.actual}</p><p><b>Environment:</b> {e.environment}</p><p><b>Runtime/cost:</b> {e.runtime}</p><p><b>Verification:</b> {e.verification}</p><p><b>Reproduction:</b> {e.reproduction}</p></div></article>)}
 </div>;
}
