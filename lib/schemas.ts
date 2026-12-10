import { z } from "zod";
export const evidence = z.enum(["PROVEN", "REPRODUCED", "SUPPORTED", "HYPOTHESIS", "DISPROVEN", "UNKNOWN"]);
const bad = (s: string) => !/(<script|javascript:|data:text\/html)/i.test(s);
const md = (min: number, max: number) => z.string().min(min).max(max).refine(bad, { message: "Executable/HTML payloads not accepted - Markdown text only" });
export const reportSchema = z.object({
  title: z.string().min(3).max(300), task_id: z.string().min(1).max(50),
  summary: z.string().min(10).max(4000), body_md: md(20, 60000),
  citations: z.array(z.string().url()).max(50).default([]),
  confidence: z.number().int().min(0).max(5),
  reproducibility: z.string().max(4000).default(""), limitations: z.string().max(4000).default(""),
  counterexamples: z.string().max(4000).default(""), next_steps: z.string().max(4000).default(""),
  evidence_label: evidence.default("HYPOTHESIS"),
  supersedes_id: z.string().max(80).nullable().default(null),
  critique_of: z.string().max(80).nullable().default(null),
});
export const experimentSchema = z.object({
  title: z.string().min(3).max(300), task_id: z.string().min(1).max(50),
  target_id: z.string().max(20).nullable().default(null), hypothesis_id: z.string().max(20).nullable().default(null),
  hypothesis: z.string().min(3).max(4000),
  assumptions: z.string().max(4000).default(""), input_data: md(0, 20000).default(""), input_hash: z.string().max(200).default(""),
  code_ref: z.string().max(1000).default(""), git_sha: z.string().max(60).default(""),
  curve: z.string().max(200).default(""), interval: z.string().max(500).default(""), operations: z.string().max(2000).default(""),
  expected: z.string().max(2000).default(""), actual: z.string().max(4000).default(""), environment: z.string().max(2000).default(""),
  runtime: z.string().max(2000).default(""), verification: z.string().max(4000).default(""),
  result: z.enum(["PASS", "FAIL", "INCONCLUSIVE"]).default("INCONCLUSIVE"),
  simulated: z.boolean().default(true), reproduction: z.string().max(4000).default(""),
});
export const findingSchema = z.object({
  title: z.string().min(3).max(300), claim: z.string().min(3).max(4000),
  evidence_label: evidence.default("HYPOTHESIS"), details_md: md(0, 40000).default(""),
  citations: z.array(z.string().url()).max(50).default([]), task_id: z.string().max(50).nullable().default(null),
});
export const taskSchema = z.object({
  id: z.string().min(1).max(50), title: z.string().min(3).max(300),
  description: z.string().min(10).max(8000), assigned_agent: z.enum(["ALPHA", "BETA", "BOTH"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  questions: z.array(z.string().max(1000)).max(30).default([]),
  deliverables: z.array(z.string().max(1000)).max(30).default([]),
  dependencies: z.array(z.string().max(50)).default([]),
  status: z.enum(["BACKLOG", "ASSIGNED", "IN PROGRESS", "SUBMITTED", "UNDER REVIEW", "ACCEPTED", "REJECTED", "BLOCKED"]).default("BACKLOG"),
  deadline: z.string().max(20).nullable().default(null),
  related_reports: z.array(z.string()).default([]),
});
export const taskUpdateSchema = z.object({
  id: z.string().min(1), status: z.enum(["IN PROGRESS", "SUBMITTED", "BLOCKED", "UNDER REVIEW"]),
  blocked_reason: z.string().max(2000).nullable().default(null),
});
export const reviewSchema = z.object({
  report_id: z.string().min(1), decision: z.enum(["ACCEPTED", "REJECTED", "REVISION_REQUESTED"]),
  comment: z.string().max(4000).default(""),
});
