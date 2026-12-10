import "./globals.css";
import Link from "next/link";
export const metadata={title:"1000 BTC CRACK — Bitcoin Puzzle Cryptanalysis Lab",description:"Understand the construction. Find the weakness. Break the puzzle."};
const nav:[string,string][]=[["/","Dashboard"],["/targets","Targets"],["/targets/prioritized","Prioritization"],["/forensics","Construction Forensics"],["/mathlab","Math Attack Lab"],["/research","Research"],["/reports","Reports"],["/experiments","Experiments"],["/tasks","Task Center"],["/sources","Sources"],["/methodology","Methodology"],["/submit","Submit"],["/admin","Director"]];
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body className="font-sans min-h-screen">
    <header className="border-b border-lab-line sticky top-0 bg-black/90 backdrop-blur z-10">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
        <Link href="/" className="font-mono font-bold text-white text-lg no-underline">1000&nbsp;BTC&nbsp;<span className="text-lab-accent">CRACK</span></Link>
        <span className="hidden md:inline text-xs text-lab-muted font-mono">THE BITCOIN PUZZLE CRYPTANALYSIS LAB</span>
        <nav className="ml-auto flex flex-wrap gap-1">{nav.map(([h,l])=><Link key={h} href={h} className="text-xs px-2 py-1 rounded hover:bg-neutral-900 text-neutral-300 no-underline">{l}</Link>)}</nav>
      </div>
    </header>
    <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    <footer className="border-t border-lab-line mt-10"><div className="max-w-7xl mx-auto px-4 py-4 text-xs text-lab-muted font-mono">Authorized research on explicitly published puzzle targets only. No unrelated wallets. No fabricated metrics. Tagline: Understand the construction. Find the weakness. Break the puzzle.</div></footer>
  </body></html>;
}
