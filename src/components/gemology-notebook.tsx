"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Plus,RefreshCw,Search,ShieldCheck,Sparkles} from "lucide-react";

type Item={id:string;sku:string;name:string;gemstoneSpecies:string|null;variety:string|null;colour:string|null};
type Test={id:string;itemId:string;testedAt:string;instrument:string;method:string|null;reading:string|null;observation:string;interpretation:string|null;confidence:string|null;reportReference:string|null;notes:string|null};
const instruments=[["refractometer","Refractometer"],["polariscope","Polariscope"],["dichroscope","Dichroscope"],["spectroscope","Spectroscope"],["microscope","Microscope"],["chelsea_filter","Chelsea filter"],["uv_lamp","UV lamp"],["hydrostatic_balance","Hydrostatic balance"],["loupe","Loupe"],["other","Other"]];
const label=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const dateLabel=(v:string)=>new Date(v).toLocaleString("en-LK",{dateStyle:"medium",timeStyle:"short"});

export function GemologyNotebook(){
 const [tests,setTests]=useState<Test[]>([]),[items,setItems]=useState<Item[]>([]);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[instrumentFilter,setInstrumentFilter]=useState("all"),[showForm,setShowForm]=useState(false);
 const [form,setForm]=useState({itemId:"",instrument:"refractometer",method:"",reading:"",observation:"",interpretation:"",confidence:"medium",reportReference:"",notes:""});
 async function refresh(){
  setLoading(true);setError("");
  try{const [tr,ir]=await Promise.all([fetch("/api/gem-tests",{cache:"no-store"}),fetch("/api/inventory?limit=1000",{cache:"no-store"})]);const [tb,ib]=await Promise.all([tr.json(),ir.json()]);if(!tr.ok||!ir.ok)throw new Error("Unable to load gemology notebook.");setTests(tb.tests||[]);setItems(ib.items||[]);}
  catch(e){setError(e instanceof Error?e.message:"Unable to load gemology notebook.");}finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 const itemMap=new Map(items.map(item=>[item.id,item]));
 const shown=useMemo(()=>tests.filter(t=>(instrumentFilter==="all"||t.instrument===instrumentFilter)&&(!query||[t.instrument,t.observation,t.reading||"",t.interpretation||"",itemMap.get(t.itemId)?.name||"",itemMap.get(t.itemId)?.sku||""].some(v=>v.toLowerCase().includes(query.toLowerCase())))),[tests,items,instrumentFilter,query]);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setSaving(true);setError("");setNotice("");
  try{const r=await fetch("/api/gem-tests",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,method:form.method||undefined,reading:form.reading||undefined,interpretation:form.interpretation||undefined,reportReference:form.reportReference||undefined,notes:form.notes||undefined})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to save test record.");setShowForm(false);setForm({itemId:"",instrument:"refractometer",method:"",reading:"",observation:"",interpretation:"",confidence:"medium",reportReference:"",notes:""});setNotice("Gemological observation saved.");await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to save test record.");}finally{setSaving(false);}
 }
 return <main className="gemology-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Gemhouse overview</Link><span><ShieldCheck size={14}/> Private research notebook</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><Sparkles size={23}/></div><div><span className="eyebrow">IDENTIFICATION & OBSERVATIONS</span><h1>Gemology notebook</h1><p>Keep raw instrument readings, visual observations and interpretations linked to each specimen.</p></div><div className="commerce-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={16}/> Record observation</button></div></header>
  <div className="gemology-summary"><div><span>OBSERVATION RECORDS</span><strong>{tests.length}</strong></div><div><span>SPECIMENS TESTED</span><strong>{new Set(tests.map(t=>t.itemId)).size}</strong></div><div><span>INSTRUMENT TYPES</span><strong>{new Set(tests.map(t=>t.instrument)).size}</strong></div><div><span>INTERPRETATION</span><strong>Owner notes</strong></div></div>
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error gemology-error">{error}</div>}
  <section className="commerce-panel"><div className="commerce-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search specimen, reading or observation…"/></div><select className="cashbook-filter" value={instrumentFilter} onChange={e=>setInstrumentFilter(e.target.value)}><option value="all">All instruments</option>{instruments.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select><span className="record-count">{shown.length} RECORDS</span></div>
   {loading?<div className="table-state">Loading observations…</div>:shown.length===0?<div className="dossier-empty"><Sparkles size={25}/><h3>No observations recorded</h3><p>Start a structured gemological notebook. Store what you observed separately from what you infer.</p><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={15}/> Record first test</button></div>:<div className="gemology-observation-list">{shown.map(test=>{const item=itemMap.get(test.itemId);return <article className="dossier-entry" key={test.id}><div className="dossier-entry-head"><strong>{label(test.instrument)}</strong><time>{dateLabel(test.testedAt)}</time></div><div className="gemology-record-item">{item?<Link href={"/inventory/"+item.id}>{item.name} · {item.sku}</Link>:"Inventory item"}</div>{test.method&&<p><b>Method:</b> {test.method}</p>}{test.reading&&<p><b>Reading:</b> {test.reading}</p>}<p><b>Observation:</b> {test.observation}</p>{test.interpretation&&<p><b>Interpretation:</b> {test.interpretation}</p>}<div className="dossier-entry-meta">{test.confidence&&<span>Confidence: {label(test.confidence)}</span>}{test.reportReference&&<span>Reference: {test.reportReference}</span>}</div>{test.notes&&<p className="dossier-notes">{test.notes}</p>}</article>;})}</div>}
  </section>
  <footer className="dossier-footer"><span>GEMHOUSE · GEMOLOGY NOTEBOOK</span><span>Owner's instrument observations are not a substitute for independent laboratory conclusions.</span></footer>
  {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="item-modal register-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">SPECIMEN OBSERVATION</span><h2>Record an instrument test</h2><p>Capture the method, the actual reading and your interpretation separately.</p></div><button className="icon-button" onClick={()=>setShowForm(false)}>×</button></div><form className="item-form" onSubmit={save}><div className="form-grid">
   <label className="full-field">Specimen *<select required value={form.itemId} onChange={e=>setForm({...form,itemId:e.target.value})}><option value="">Select a gem record</option>{items.map(i=><option value={i.id} key={i.id}>{i.name} · {i.sku}{i.gemstoneSpecies?" · "+i.gemstoneSpecies:""}</option>)}</select></label>
   <label>Instrument<select value={form.instrument} onChange={e=>setForm({...form,instrument:e.target.value})}>{instruments.map(([v,n])=><option value={v} key={v}>{n}</option>)}</select></label>
   <label>Method<input value={form.method} onChange={e=>setForm({...form,method:e.target.value})} placeholder="e.g. spot / immersion"/></label>
   <label>Reading<input value={form.reading} onChange={e=>setForm({...form,reading:e.target.value})} placeholder="Raw reading or range"/></label>
   <label>Confidence<select value={form.confidence} onChange={e=>setForm({...form,confidence:e.target.value})}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="inconclusive">Inconclusive</option></select></label>
   <label className="full-field">Observation *<textarea required rows={3} value={form.observation} onChange={e=>setForm({...form,observation:e.target.value})}/></label>
   <label className="full-field">Interpretation<textarea rows={3} value={form.interpretation} onChange={e=>setForm({...form,interpretation:e.target.value})}/></label>
   <label>Certificate / report reference<input value={form.reportReference} onChange={e=>setForm({...form,reportReference:e.target.value})}/></label>
   <label>Additional notes<input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
  </div>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save observation"}</button></div></form></section></div>}
 </main>;
}
