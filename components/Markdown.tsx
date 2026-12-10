import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm"; import remarkMath from "remark-math"; import rehypeKatex from "rehype-katex";
export default function Markdown({text}:{text:string}){ return <div className="prose-report"><ReactMarkdown remarkPlugins={[remarkGfm,remarkMath]} rehypePlugins={[rehypeKatex]}>{text}</ReactMarkdown></div>; }
