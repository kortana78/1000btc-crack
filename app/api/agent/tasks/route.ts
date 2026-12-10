import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getTasks } from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(req:Request){ const a=agentFromRequest(req); if(!a) return unauthorized();
 const tasks=(await getTasks()).filter(t=>t.assigned_agent===a||t.assigned_agent==="BOTH");
 return Response.json({agent:a,tasks}); }
