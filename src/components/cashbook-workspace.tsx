"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowDownLeft,ArrowUpRight,Plus,RefreshCw,Search,ShieldCheck,Wallet} from "lucide-react";
import {businessDate} from "@/lib/dates";

type Entry={id:string;entryType:string;category:string;entryDate:string;description:string;amount:string;currency:string;exchangeRateToLkr:string;paymentMethod:string|null;reference:string|null;notes:string|null};
const categories=["operating_income","gem_purchase","gem_sale","cutting","preforming","faceting","heat_treatment","rent","utilities","transport","travel","laboratory","certification","marketing","equipment","supplies","bank_charges","tax","other"];
const label=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const today=()=>businessDate();
const fmt=(v:string|number,currency="LKR")=>new Intl.NumberFormat("en-LK",{style:"currency",currency,maximumFractionDigits:2}).format(Number(v||0));

export function CashbookWorkspace(){
 const [entries,setEntries]=useState<Entry[]>([]);
 const [totalEntries,setTotalEntries]=useState(0);
 const [summary,setSummary]=useState({incomeLkr:0,expenseLkr:0,netLkr:0});
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[showForm,setShowForm]=useState(false);
 const [entryType,setEntryType]=useState("expense"),[category,setCategory]=useState("gem_purchase"),[entryDate,setEntryDate]=useState(today());
 const [description,setDescription]=useState(""),[amount,setAmount]=useState(""),[currency,setCurrency]=useState("LKR"),[fx,setFx]=useState("1");
 const [paymentMethod,setPaymentMethod]=useState("cash"),[reference,setReference]=useState(""),[notes,setNotes]=useState("");
 async function refresh(){
  setLoading(true);setError("");
  try{const r=await fetch("/api/cash-entries",{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to load cashbook.");setEntries(b.entries||[]);setTotalEntries(Number(b.totalEntries??(b.entries||[]).length));setSummary(b.summary||{incomeLkr:0,expenseLkr:0,netLkr:0});}
  catch(e){setError(e instanceof Error?e.message:"Unable to load cashbook.");}finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 const shown=useMemo(()=>entries.filter(e=>(filter==="all"||e.entryType===filter)&&(!query||[e.description,e.category,e.reference||""].some(v=>v.toLowerCase().includes(query.toLowerCase())))),[entries,filter,query]);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setSaving(true);setError("");setNotice("");
  try{const r=await fetch("/api/cash-entries",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({entryType,category,entryDate,description,amount:Number(amount),currency,exchangeRateToLkr:Number(fx),paymentMethod,reference:reference||undefined,notes:notes||undefined})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to save entry.");setShowForm(false);setDescription("");setAmount("");setReference("");setNotes("");setNotice("Cashbook entry saved.");await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to save entry.");}finally{setSaving(false);}
 }
 return <main className="cashbook-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Private financial records</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><Wallet size={23}/></div><div><span className="eyebrow">FINANCE & CASH FLOW</span><h1>Cashbook</h1><p>Track owner-entered income and expenses, with linked purchase and sale payments.</p></div><div className="commerce-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={16}/> Add entry</button></div></header>
  <div className="cashbook-summary"><div><span>TOTAL INCOME · LKR</span><strong>{fmt(summary.incomeLkr)}</strong></div><div><span>TOTAL EXPENSE · LKR</span><strong>{fmt(summary.expenseLkr)}</strong></div><div><span>NET CASH FLOW · LKR</span><strong className={summary.netLkr>=0?"positive-value":"negative-value"}>{fmt(summary.netLkr)}</strong></div><div><span>ENTRIES</span><strong>{totalEntries.toLocaleString("en-LK")}</strong></div></div>
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error cashbook-error">{error}</div>}
  <section className="commerce-panel"><div className="commerce-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search description, category or reference…"/></div><select className="cashbook-filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All entries</option><option value="income">Income</option><option value="expense">Expenses</option></select><span className="record-count">{shown.length} SHOWN · {totalEntries.toLocaleString("en-LK")} TOTAL</span></div>
  {loading?<div className="table-state">Loading cashbook…</div>:<>{totalEntries>entries.length&&<div className="billing-scope-note">Showing the latest 1,000 entries for this filter. The Cashbook summary above always includes all saved income and expenses.</div>}{shown.length===0?<div className="dossier-empty"><Wallet size={25}/><h3>No entries found</h3><p>Purchase and sales payments will appear here automatically. You can record other income and expenses separately.</p><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={15}/> Add cash entry</button></div>:<div className="commerce-table-wrap"><table className="commerce-table"><thead><tr><th>DATE</th><th>TYPE</th><th>CATEGORY</th><th>DESCRIPTION</th><th>METHOD</th><th>AMOUNT</th><th>LKR VALUE</th></tr></thead><tbody>{shown.map(e=><tr key={e.id}><td>{new Date(e.entryDate+"T00:00:00").toLocaleDateString("en-LK")}</td><td><span className={"cashbook-type "+e.entryType}>{e.entryType==="income"?<ArrowDownLeft size={13}/>:<ArrowUpRight size={13}/>}{label(e.entryType)}</span></td><td>{label(e.category)}</td><td><strong>{e.description}</strong><small>{e.reference||e.notes||"—"}</small></td><td>{label(e.paymentMethod||"—")}</td><td>{fmt(e.amount,e.currency)}</td><td className={e.entryType==="income"?"positive-value":"negative-value"}>{e.entryType==="income"?"+":"−"}{fmt(Number(e.amount)*Number(e.exchangeRateToLkr))}</td></tr>)}</tbody></table></div>}</>}</section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · CASHBOOK</span><span>Linked purchase and sale payments are generated automatically</span></footer>
  {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="item-modal register-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">MANUAL CASH ENTRY</span><h2>Add an income or expense</h2><p>Use this for operating costs, service payments and other movements not linked to an invoice.</p></div><button className="icon-button" onClick={()=>setShowForm(false)}>×</button></div><form className="item-form" onSubmit={save}><div className="form-grid">
   <label>Type<select value={entryType} onChange={e=>{setEntryType(e.target.value);setCategory(e.target.value==="income"?"operating_income":"other");}}><option value="expense">Expense</option><option value="income">Income</option></select></label>
   <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.filter(c=>entryType==="income"?["operating_income","gem_sale","other"].includes(c):c!=="gem_sale").map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label>
   <label>Date<input required type="date" value={entryDate} onChange={e=>setEntryDate(e.target.value)}/></label>
   <label>Description<input required value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. gem cutting service"/></label>
   <label>Amount<input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}>{["LKR","USD","EUR","GBP","AED"].map(c=><option key={c}>{c}</option>)}</select></label>
   <label>Rate to LKR<input required type="number" min="0.000001" step="0.000001" value={fx} onChange={e=>setFx(e.target.value)}/></label>
   <label>Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
   <label className="full-field">Reference<input value={reference} onChange={e=>setReference(e.target.value)}/></label>
   <label className="full-field">Notes<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
  </div>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save cash entry"}</button></div></form></section></div>}
 </main>;
}
