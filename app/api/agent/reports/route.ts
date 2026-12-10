import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getReports, mem, insertRow, rateLimited, dbEnabled } from "@/lib/store"; import { reportSchema } from "@/lib/schemas";
export const dynamic="force-dynamic";
export async function GET(req:Request){ const a=agentFromRequest(req); if(!a) return unauthorized();
 return Response.json({agent:a,reports:(await getReports()).filter(r=>r.agent===a)}); }
export async function POST(req:Request){ const a=agentFromRequest(req); if(!a) return unauthorized();
 if(rateLimited("rep:"+a)) return Response.json({error:"Rate limited (20/min). Retry shortly."},{status:429});
 const parsed=reportSchema.safeParse(await req.json().catch(()=>null));
 if(!parsed.success) return Response.json({error:"Validation failed",details:parsed.error.flatten()},{status:422});
 const row={id:`RPT-${a}-${Date.now()}`,agent:a,...parsed.data,date:new Date().toISOString().slice(0,10),status:"SUBMITTED"};
 try{ await insertRow("reports",row as any); }catch(e:any){ return Response.json({error:e.message},{status:500}); }
 if(!dbEnabled) mem.reports.push(row as any);
 console.log(`[report] agent=${a} id=${row.id} task=${row.task_id} evidence=${row.evidence_label}`);
 return Response.json({ok:true,report:row,note:dbEnabled?"Persisted to database.":"Persisted to in-memory fallback (configure Supabase for durable storage). Reports are never deletable via API."},{status:201}); }
