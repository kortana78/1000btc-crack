import { dbEnabled } from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(){ return Response.json({ok:true,service:"1000BTC CRACK",db:dbEnabled?"supabase":"seeded-fallback",time:new Date().toISOString()}); }
