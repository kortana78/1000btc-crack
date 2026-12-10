import { createClient } from "@supabase/supabase-js";
import { seedTargets, seedTasks, seedReports, seedExperiments, seedFindings, seedSources, seedHypotheses } from "./seed";
import type { Target, Task, Report, Experiment, Finding, Source, Hypothesis } from "./types";

/**
 * Persistence strategy:
 * - If SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set (production), data is read/written
 *   via Supabase/Postgres using the schema in supabase/migration.sql.
 * - Otherwise an in-memory seeded store is used so the app runs locally / on Vercel
 *   before a database is provisioned. In-memory writes survive only for the life of
 *   the serverless instance — documented in README as the pre-database fallback.
 *   NEVER rely on this for irreplaceable research records without a database.
 */
export const dbEnabled = !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
export function supabase(){ return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!); }

// ---- in-memory fallback store (seeded) ----
export const mem = {
  targets: [...seedTargets] as Target[],
  tasks: [...seedTasks] as Task[],
  reports: [...seedReports] as Report[],
  experiments: [...seedExperiments] as Experiment[],
  findings: [...seedFindings] as Finding[],
  sources: [...seedSources] as Source[],
  hypotheses: [...seedHypotheses] as Hypothesis[],
};

async function table<T>(name:string, fallback:T[]):Promise<T[]>{
  if(!dbEnabled) return fallback;
  try{ const {data,error}=await supabase().from(name).select("*").order("id",{ascending:true});
    if(error) throw error; return (data && data.length? data : fallback) as T[];
  }catch{ return fallback; }
}
export const getTargets=()=>table<Target>("targets",mem.targets);
export const getTasks=()=>table<Task>("tasks",mem.tasks);
export const getReports=()=>table<Report>("reports",mem.reports);
export const getExperiments=()=>table<Experiment>("experiments",mem.experiments);
export const getFindings=()=>table<Finding>("findings",mem.findings);
export const getSources=()=>table<Source>("sources",mem.sources);
export const getHypotheses=()=>table<Hypothesis>("hypotheses",mem.hypotheses);

export async function insertRow(tableName:string, row:Record<string,unknown>){
  if(dbEnabled){
    const {error}=await supabase().from(tableName).insert(row);
    if(error) throw new Error(error.message);
  }
}
const rateMap=new Map<string,number[]>();
export function rateLimited(key:string, limit=20, windowMs=60_000):boolean{
  const now=Date.now(); const arr=(rateMap.get(key)||[]).filter(t=>now-t<windowMs);
  if(arr.length>=limit) return true; arr.push(now); rateMap.set(key,arr); return false;
}
