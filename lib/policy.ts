import type { AgentId, Report, Task } from "./types";

/** Pure access/lifecycle policy — shared by HTTP API, internal runner and tests. */

export function isOpenTask(t: Task): boolean {
  return !["ACCEPTED", "REJECTED", "BLOCKED"].includes(t.status);
}
export function isAssignedTo(t: Task, agent: AgentId): boolean {
  return t.assigned_agent === agent || t.assigned_agent === "BOTH";
}
export function canClaimTask(t: Task, agent: AgentId): boolean {
  return isAssignedTo(t, agent) && isOpenTask(t) && (!t.claimed_by || t.claimed_by === agent);
}
export function canUpdateTask(t: Task, agent: AgentId): boolean {
  return isAssignedTo(t, agent) && isOpenTask(t) && (!t.claimed_by || t.claimed_by === agent);
}
/** Blind protocol: owner always; other agent only when SHARED (both submitted) or PUBLIC (director accepted). */
export function canAgentViewReport(r: Report, viewer: AgentId): boolean {
  if (r.agent === viewer) return true;
  return r.visibility === "SHARED" || r.visibility === "PUBLIC";
}
export function canPublicViewReport(r: Report): boolean {
  return r.visibility === "PUBLIC";
}
/** After a submission, if the other agent already submitted for same task, both become SHARED. */
export function shouldSharePair(submitterReports: Report[], otherAgentReports: Report[], taskId: string): boolean {
  const mine = submitterReports.some(r => r.task_id === taskId);
  const theirs = otherAgentReports.some(r => r.task_id === taskId);
  return mine && theirs;
}
export function canCritique(target: Report, critic: AgentId): boolean {
  return target.agent !== critic && (target.visibility === "SHARED" || target.visibility === "PUBLIC");
}
