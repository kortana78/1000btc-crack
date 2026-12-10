import AdminPanel from "./AdminPanel";
import { getReports, getTasks, listNotifications, listReviews, listTaskEvents } from "@/lib/store";
import Markdown from "@/components/Markdown";

export const dynamic = "force-dynamic";

export default async function Page() {
  const reports = await getReports();
  const tasks = await getTasks();
  const notifications = listNotifications();
  const reviews = listReviews();
  const events = listTaskEvents();
  const byTask: Record<string, any[]> = {};
  for (const r of reports) {
    if (!byTask[r.task_id]) byTask[r.task_id] = [];
    byTask[r.task_id].push(r);
  }
  const taskIds = Object.keys(byTask);
  const blocked = tasks.filter((t) => t.status === "BLOCKED");
  const revision = reports.filter((r) => r.status === "REVISION_REQUESTED");
  const critiqueTasks = taskIds.filter((tid) => byTask[tid].some((r) => r.critique_of));

  return (
    <div>
      <h1 className="text-2xl font-bold">Research Director Workspace</h1>
      <p className="text-lab-muted text-sm mt-1">
        Full reports (including PRIVATE blind submissions, director only), Alpha-vs-Beta comparison,
        accept/reject/revision decisions with recorded reasoning, notifications, task events,
        disagreements and unresolved questions. All backed by SQLite records.
      </p>
      <AdminPanel reports={reports} tasks={tasks} />

      <div className="grid md:grid-cols-2 gap-4 mt-6">
        <section className="panel">
          <h2 className="font-bold">Notifications ({notifications.length})</h2>
          {notifications.slice(0, 15).map((n) => (
            <p key={n.id} className="text-xs mt-1">
              <span className="text-lab-muted">{n.created_at}</span> <span className="badge">{n.kind}</span> {n.message}
            </p>
          ))}
          {notifications.length === 0 && <p className="text-sm text-lab-muted">None yet.</p>}
        </section>
        <section className="panel">
          <h2 className="font-bold">Unresolved / disagreements</h2>
          {blocked.map((t) => (
            <p key={t.id} className="text-sm mt-1">
              <span className="badge">BLOCKED</span> {t.id}: {t.blocked_reason || "no reason recorded"}
            </p>
          ))}
          {revision.map((r) => (
            <p key={r.id} className="text-sm mt-1">
              <span className="badge">REVISION REQUESTED</span> {r.id} ({r.agent})
            </p>
          ))}
          {critiqueTasks.map((tid) => (
            <p key={tid} className="text-sm mt-1">
              <span className="badge">CROSS-REVIEW</span> critiques present on {tid} — compare below.
            </p>
          ))}
          {blocked.length === 0 && revision.length === 0 && (
            <p className="text-sm text-lab-muted">No blocked tasks or pending revisions.</p>
          )}
        </section>
      </div>

      <section className="panel mt-4">
        <h2 className="font-bold">Compare Alpha vs Beta (by task)</h2>
        {taskIds.map((tid) => (
          <div key={tid} className="border-t border-lab-line mt-2 pt-2">
            <p className="font-mono text-sm">{tid}</p>
            <div className="grid md:grid-cols-2 gap-3">
              {["ALPHA", "BETA"].map((ag) => (
                <div key={ag}>
                  {byTask[tid]
                    .filter((r) => r.agent === ag)
                    .map((r) => (
                      <p key={r.id} className="text-xs mt-1">
                        <span className="badge">{ag}</span> <span className="badge">{r.visibility}/{r.status}</span> {r.title}{" "}
                        <span className="font-mono">
                          ({r.id}
                          {r.critique_of ? ", critique of " + r.critique_of : ""})
                        </span>
                      </p>
                    ))}
                  {byTask[tid].filter((r) => r.agent === ag).length === 0 && (
                    <p className="text-xs text-lab-muted mt-1">{ag}: no submission yet (blind — other side hidden from agents)</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="mt-4">
        <h2 className="font-bold text-lg">All submitted reports (director view)</h2>
        {[...reports].reverse().map((r) => (
          <article key={r.id} className="panel mt-3">
            <span className="badge">{r.agent}</span> <span className="badge">{r.visibility}/{r.status}</span>{" "}
            <span className="badge">v{r.version}</span> <b>{r.title}</b>{" "}
            <span className="text-xs text-lab-muted">
              {r.id} · {r.task_id} · {r.date}
            </span>
            <p className="text-sm mt-1">{r.summary}</p>
            {r.supersedes_id && <p className="text-xs">Supersedes {r.supersedes_id}</p>}
            {r.critique_of && <p className="text-xs">Critique of {r.critique_of}</p>}
            <details className="mt-2">
              <summary className="text-sm cursor-pointer text-lab-accent">Full report</summary>
              <Markdown text={r.body_md} />
              <p className="text-xs text-neutral-400">
                Reproducibility: {r.reproducibility} · Limitations: {r.limitations} · Counterexamples: {r.counterexamples} · Next: {r.next_steps}
              </p>
            </details>
          </article>
        ))}
      </section>

      <div className="grid md:grid-cols-2 gap-4 mt-4">
        <section className="panel">
          <h2 className="font-bold">Review decisions ({reviews.length})</h2>
          {reviews.map((r) => (
            <p key={r.id} className="text-xs mt-1">
              <span className="badge">{r.decision}</span> {r.report_id}: {r.comment}{" "}
              <span className="text-lab-muted">({r.created_at})</span>
            </p>
          ))}
        </section>
        <section className="panel">
          <h2 className="font-bold">Task event history</h2>
          {events.slice(0, 30).map((e) => (
            <p key={e.id} className="text-xs mt-1 font-mono">
              {e.created_at} {e.task_id} {e.agent} {e.event} {e.detail}
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
