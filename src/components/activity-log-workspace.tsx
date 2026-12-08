"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ClipboardList,RefreshCw,Search,ShieldCheck} from "lucide-react";

type Event={id:string;entityType:string;entityId:string;action:string;details:Record<string,unknown>|null;createdAt:string};
const label=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const dateLabel=(v:string)=>new Date(v).toLocaleString("en-LK",{dateStyle:"medium",timeStyle:"short"});
export function ActivityLogWorkspace(){
 const [events,setEvents]=useState<Event[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [query,setQuery]=useState(""),[entityType,setEntityType]=useState("all");
 async function refresh(){setLoading(true);setError("");try{const params=new URLSearchParams({limit:"500",entityType});if(query)params.set("q",query);const r=await fetch("/api/audit-events?"+params.toString(),{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to load activity log.");setEvents(b.events||[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load activity log.");}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[entityType]);
 const shown=useMemo(()=>events.filter(e=>!query||[e.entityType,e.entityId,e.action,JSON.stringify(e.details||{})].some(v=>v.toLowerCase().includes(query.toLowerCase()))),[events,query]);
 return <main className="activity-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Owner audit trail</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><ClipboardList size={23}/></div><div><span className="eyebrow">ACCOUNTABILITY & HISTORY</span><h1>Activity log</h1><p>A chronological record of inventory, gemology, processing and financial changes.</p></div><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button></header>
  <section className="commerce-panel"><div className="commerce-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search action, record or event details…"/></div><select className="cashbook-filter" value={entityType} onChange={e=>setEntityType(e.target.value)}><option value="all">All activity</option>{["inventory_item","gem_test","item_valuation","processing_job","purchase","sale","cash_entry","contact","location","stock_movement","item_attachment"].map(t=><option key={t} value={t}>{label(t)}</option>)}</select><span className="record-count">{shown.length} EVENTS</span></div>
  {error&&<div className="form-error">{error}</div>}
  {loading?<div className="table-state">Loading activity…</div>:shown.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>No activity records found</h3><p>New record creation and financial/stock changes will appear here automatically.</p></div>:<div className="activity-list">{shown.map(e=><article className="activity-record" key={e.id}><div className="activity-mark"><ClipboardList size={15}/></div><div className="activity-main"><div className="activity-record-head"><strong>{label(e.action)} · {label(e.entityType)}</strong><time>{dateLabel(e.createdAt)}</time></div><small>Record ID: {e.entityId}</small>{e.details&&<pre>{JSON.stringify(e.details,null,2)}</pre>}{e.entityType==="inventory_item"&&<Link href={"/inventory/"+e.entityId} className="activity-link">Open gem dossier</Link>}</div></article>)}</div>}
  </section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · AUDIT HISTORY</span><span>Events are attributed to your owner account</span></footer>
 </main>;
}
