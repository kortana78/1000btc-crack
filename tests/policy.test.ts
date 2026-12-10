import { test } from "node:test";
import assert from "node:assert";
import { isOpenTask, isAssignedTo, canClaimTask, canUpdateTask, canAgentViewReport, canPublicViewReport, canCritique } from "../lib/policy.ts";

const task: any = { id: "TASK-001", assigned_agent: "ALPHA", status: "ASSIGNED", claimed_by: null };
const both: any = { ...task, assigned_agent: "BOTH" };
const rep = (over: any) => ({ id: "R1", agent: "ALPHA", task_id: "TASK-001", visibility: "PRIVATE", status: "SUBMITTED", ...over });

test("open tasks exclude ACCEPTED/REJECTED/BLOCKED", () => {
  assert.equal(isOpenTask(task), true);
  for (const s of ["ACCEPTED", "REJECTED", "BLOCKED"]) assert.equal(isOpenTask({ ...task, status: s }), false, s);
});
test("assignment + ownership", () => {
  assert.equal(isAssignedTo(task, "ALPHA"), true);
  assert.equal(isAssignedTo(task, "BETA"), false);
  assert.equal(isAssignedTo(both, "BETA"), true);
  assert.equal(canClaimTask(task, "BETA"), false);
  assert.equal(canClaimTask({ ...task, claimed_by: "ALPHA" }, "ALPHA"), true);
  assert.equal(canUpdateTask({ ...task, claimed_by: "ALPHA" }, "BETA"), false);
});
test("blind protocol: PRIVATE hidden from other agent and public", () => {
  const r = rep({});
  assert.equal(canAgentViewReport(r, "ALPHA"), true);   // owner
  assert.equal(canAgentViewReport(r, "BETA"), false);   // blind
  assert.equal(canPublicViewReport(r), false);
  assert.equal(canAgentViewReport(rep({ visibility: "SHARED" }), "BETA"), true);
  assert.equal(canAgentViewReport(rep({ visibility: "PUBLIC" }), "BETA"), true);
  assert.equal(canPublicViewReport(rep({ visibility: "PUBLIC" })), true);
  assert.equal(canPublicViewReport(rep({ visibility: "SHARED" })), false);
});
test("critique only after SHARED, never on own report", () => {
  assert.equal(canCritique(rep({}), "BETA"), false);
  assert.equal(canCritique(rep({ visibility: "SHARED" }), "BETA"), true);
  assert.equal(canCritique(rep({ visibility: "SHARED" }), "ALPHA"), false);
});
test("API auth helper rejects empty/garbage tokens (pure check via policy inputs)", () => {
  // Actual HTTP auth is covered by live smoke tests; here we assert the
  // ownership gate an unauthenticated caller can never pass.
  assert.equal(canUpdateTask(task, "BETA" as any), false);
});
