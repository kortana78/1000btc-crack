import { createHmac, timingSafeEqual } from "crypto";
import type { AgentId } from "./types";

function eq(a:string,b:string){ const x=createHmac("sha256","k").update(a).digest(); const y=createHmac("sha256","k").update(b).digest(); return timingSafeEqual(x,y); }
export function agentFromRequest(req:Request): AgentId|null {
  const h=req.headers.get("authorization")||""; const tok=h.replace(/^Bearer\s+/i,"").trim(); if(!tok) return null;
  const a=process.env.AGENT_ALPHA_TOKEN, b=process.env.AGENT_BETA_TOKEN;
  if(a && eq(tok,a)) return "ALPHA";
  if(b && eq(tok,b)) return "BETA";
  return null;
}
export function isAdmin(req:Request):boolean{
  const h=req.headers.get("authorization")||""; const tok=h.replace(/^Bearer\s+/i,"").trim();
  const admin=process.env.ADMIN_TOKEN; return !!admin && !!tok && eq(tok,admin);
}
export const unauthorized = () => Response.json({error:"Unauthorized. Provide a valid Bearer token (server-side only — never in browser JS)."}, {status:401});
