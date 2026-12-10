export type AgentId = "ALPHA" | "BETA";
export type EvidenceLabel = "PROVEN"|"REPRODUCED"|"SUPPORTED"|"HYPOTHESIS"|"DISPROVEN"|"UNKNOWN";
export type HypothesisStatus = "UNTESTED"|"UNDER INVESTIGATION"|"SUPPORTED"|"VERIFIED"|"DISPROVEN";
export type TaskStatus = "BACKLOG"|"ASSIGNED"|"IN PROGRESS"|"SUBMITTED"|"UNDER REVIEW"|"ACCEPTED"|"REJECTED"|"BLOCKED";
export interface Target { id:number; puzzle:number; reward_btc:number; address:string; public_key:string|null; interval_lo:string; interval_hi:string; bits:number; pubkey_exposed:boolean; balance_btc:number|null; status:"CLAIMED"|"UNCLAIMED"|"UNKNOWN"; verified:boolean; verification_date:string|null; source_refs:string[]; notes:string; }
export interface Task { id:string; title:string; description:string; assigned_agent:AgentId|"BOTH"; priority:"LOW"|"MEDIUM"|"HIGH"|"CRITICAL"; questions:string[]; deliverables:string[]; dependencies:string[]; status:TaskStatus; deadline:string|null; related_reports:string[]; created_at:string; }
export interface Report { id:string; agent:AgentId; title:string; task_id:string; date:string; summary:string; body_md:string; citations:string[]; confidence:number; reproducibility:string; limitations:string; counterexamples:string; next_steps:string; evidence_label:EvidenceLabel; version:number; status:string; }
export interface Experiment { id:string; title:string; hypothesis:string; assumptions:string; input_data:string; code_ref:string; expected:string; actual:string; environment:string; runtime:string; verification:string; result:"PASS"|"FAIL"|"INCONCLUSIVE"; simulated:boolean; agent:AgentId; date:string; reproduction:string; }
export interface Finding { id:string; agent:AgentId; title:string; claim:string; evidence_label:EvidenceLabel; details_md:string; citations:string[]; created_at:string; }
export interface Source { id:number; title:string; author:string; published:string|null; url:string; category:string; accessed:string; excerpt:string; claims_supported:string; reliability:"PRIMARY"|"SECONDARY"; assessment:string; }
export interface Hypothesis { id:string; title:string; workstream:string; status:HypothesisStatus; evidence_label:EvidenceLabel; statement:string; }
