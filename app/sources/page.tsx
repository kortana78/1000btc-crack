import { getSources } from "@/lib/store";
export const dynamic="force-dynamic";
export default async function Page(){ const sources=await getSources();
 return <div><h1 className="text-2xl font-bold">Sources — Bibliography &amp; Evidence Database</h1><p className="text-lab-muted text-sm mt-1">PRIMARY (original records/code/papers) distinguished from SECONDARY interpretation. Priority: puzzle records, transactions, forum posts, original wallet software, papers, repos.</p>
 <div className="overflow-x-auto mt-4"><table><thead><tr><th>Title</th><th>Author / Date</th><th>Type</th><th>Category</th><th>Claims supported</th><th>Assessment</th></tr></thead><tbody>
 {sources.map(s=><tr key={s.id}><td><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><br/><span className="text-xs text-lab-muted font-mono">{s.url}</span><br/><span className="text-xs">{s.excerpt}</span></td><td>{s.author}<br/>{s.published||"—"}<br/><span className="text-xs">accessed {s.accessed}</span></td><td><span className="badge">{s.reliability}</span></td><td>{s.category}</td><td>{s.claims_supported}</td><td>{s.assessment}</td></tr>)}
 </tbody></table></div></div>;
}
