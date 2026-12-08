"use client";
import {ReactNode,useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRight,BarChart3,Boxes,CalendarDays,ChartNoAxesCombined,Coins,FileDown,Mail,RefreshCw,ShieldCheck,TrendingUp} from "lucide-react";

type Metrics={activeItemCount:number;totalPieces:number;totalWeightCt:number;stockValueLkr:number;salesValueLkr:number;serviceInvoiceValueLkr:number;purchasesValueLkr:number;grossProfitLkr:number;productReceivablesLkr:number;serviceReceivablesLkr:number;receivablesLkr:number;payablesLkr:number;cashIncomeLkr:number;cashExpenseLkr:number;netCashLkr:number;thirdPartyItemCount:number;averageProcessingYield:number;processingJobCount:number};
type Payload={metrics:Metrics;inventoryByType:{type:string;count:number}[];ownership:{type:string;count:number}[];monthly:{month:string;salesLkr:number;serviceInvoicesLkr:number;purchasesLkr:number;cashInLkr:number;cashOutLkr:number;netCashLkr:number}[];recentItems:{id:string;sku:string;name:string;itemType:string;weightCt:string|null;status:string;ownershipType:string}[];recentSales:{invoiceNumber:string;soldAt:string;total:string;currency:string}[];recentPurchases:{purchaseNumber:string;purchasedAt:string;total:string;currency:string}[]};
const fmt=(v:number)=>new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR",maximumFractionDigits:0}).format(v||0);
const cap=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const monthLabel=(v:string)=>new Date(v+"-01T00:00:00").toLocaleDateString("en-LK",{month:"short",year:"2-digit"});
function Metric({label,value,icon,sub}:{label:string;value:string;icon:ReactNode;sub?:string}){return <article className="report-metric"><div className="report-metric-icon">{icon}</div><span>{label}</span><strong>{value}</strong>{sub&&<small>{sub}</small>}</article>;}

export function ReportsWorkspace(){
 const [data,setData]=useState<Payload|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [emailNotice,setEmailNotice]=useState(""),[sendingEmail,setSendingEmail]=useState(false);
 async function sendDailyEmail(){
  setSendingEmail(true);setEmailNotice("");setError("");
  try{
   const r=await fetch("/api/reports/daily-pdf",{method:"POST"});
   const b=await r.json();
   if(!r.ok)throw new Error(b.message||b.error||"Unable to send daily PDF email.");
   setEmailNotice(`Daily PDF report sent to ${b.to}.`);
  }catch(e){setError(e instanceof Error?e.message:"Unable to send daily PDF email.");}
  finally{setSendingEmail(false);}
 }
 async function refresh(){setLoading(true);setError("");try{const r=await fetch("/api/reports/overview",{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to load reports.");setData(b);}catch(e){setError(e instanceof Error?e.message:"Unable to load reports.");}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[]);
 if(loading)return <main className="reports-page"><div className="table-state">Preparing your business overview…</div></main>;
 if(error||!data)return <main className="reports-page"><div className="dossier-error"><BarChart3 size={24}/><h2>Reports are unavailable</h2><p>{error||"No report data could be loaded."}</p><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Try again</button></div></main>;
 const m=data.metrics;
 const peak=Math.max(1,...data.monthly.flatMap(x=>[x.salesLkr,x.serviceInvoicesLkr,x.purchasesLkr]));
 return <main className="reports-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Owner financial overview</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><ChartNoAxesCombined size={23}/></div><div><span className="eyebrow">BUSINESS INTELLIGENCE</span><h1>Reports & overview</h1><p>Inventory position, cash performance, outstanding balances and processing results.</p></div><div className="reports-header-actions"><a className="secondary-button" href="/api/reports/daily-pdf"><FileDown size={15}/> Daily PDF</a><button className="secondary-button" disabled={sendingEmail} onClick={()=>void sendDailyEmail()}><Mail size={15}/> {sendingEmail?"Sending…":"Email PDF now"}</button><a className="secondary-button" href="/api/exports/inventory">Inventory CSV</a><button className="secondary-button" onClick={()=>window.location.assign("/api/exports/backup")}>Download full backup</button><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button></div></header>
  {emailNotice&&<div className="dossier-notice"><ShieldCheck size={15}/>{emailNotice}</div>}
  <div className="report-section-title"><h2>Inventory position</h2><span>Current active records</span></div>
  <div className="report-metrics-grid">
   <Metric label="ACTIVE STOCK RECORDS" value={m.activeItemCount.toLocaleString("en-LK")} icon={<Boxes size={17}/>} sub={m.totalPieces+" pieces / units"}/>
   <Metric label="TOTAL RECORDED WEIGHT" value={m.totalWeightCt.toLocaleString("en-LK",{maximumFractionDigits:3})+" ct"} icon={<TrendingUp size={17}/>} sub="Sum of entered carat weights"/>
   <Metric label="INVENTORY AT COST" value={fmt(m.stockValueLkr)} icon={<Coins size={17}/>} sub="Recorded acquisition basis"/>
   <Metric label="THIRD-PARTY HOLDINGS" value={m.thirdPartyItemCount.toLocaleString("en-LK")} icon={<ShieldCheck size={17}/>} sub="Customer and consignment records"/>
  </div>
  <div className="report-section-title"><h2>Trading performance</h2><span>All currencies converted using recorded exchange rates</span></div>
  <div className="report-metrics-grid">
   <Metric label="PRODUCT SALES" value={fmt(m.salesValueLkr)} icon={<TrendingUp size={17}/>}/>
   <Metric label="SERVICE INVOICES" value={fmt(m.serviceInvoiceValueLkr)} icon={<Coins size={17}/>} sub="Cutting, treatment and jewellery work"/>
   <Metric label="STOCK PURCHASES" value={fmt(m.purchasesValueLkr)} icon={<Boxes size={17}/>}/>
   <Metric label="GROSS PRODUCT PROFIT" value={fmt(m.grossProfitLkr)} icon={<Coins size={17}/>} sub="After sales discounts; excludes tax"/>
  </div>
  <div className="report-split">
   <section className="report-card"><div className="report-card-heading"><div><h3>Receivables & payables</h3><p>Outstanding balances across recorded documents</p></div></div><div className="report-balance-row"><span>Customer receivables · total</span><strong>{fmt(m.receivablesLkr)}</strong></div><div className="report-balance-row"><span>Product invoices</span><strong>{fmt(m.productReceivablesLkr)}</strong></div><div className="report-balance-row"><span>Service invoices</span><strong>{fmt(m.serviceReceivablesLkr)}</strong></div><div className="report-balance-row"><span>Supplier payables</span><strong>{fmt(m.payablesLkr)}</strong></div></section>
   <section className="report-card"><div className="report-card-heading"><div><h3>Cash flow position</h3><p>From cashbook entries, including sale and purchase payments</p></div></div><div className="report-balance-row"><span>Total cash in</span><strong className="positive-value">{fmt(m.cashIncomeLkr)}</strong></div><div className="report-balance-row"><span>Total cash out</span><strong className="negative-value">{fmt(m.cashExpenseLkr)}</strong></div><div className="report-balance-total"><span>Net cash movement</span><strong>{fmt(m.netCashLkr)}</strong></div></section>
  </div>
  <section className="report-card report-monthly"><div className="report-card-heading"><div><h3>Monthly trading activity</h3><p>Last six calendar months · values normalised to LKR</p></div><CalendarDays size={17}/></div>
   <div className="report-legend"><span className="legend-sales">Product sales</span><span className="legend-service">Service invoices</span><span className="legend-purchases">Purchases</span></div>
   <div className="report-month-chart">{data.monthly.map(row=><div className="report-month-column" key={row.month}><div className="report-month-bars"><div className="report-bar report-bar-sales" style={{height:Math.max(2,row.salesLkr/peak*100)+"%"}} title={"Product sales "+fmt(row.salesLkr)}/><div className="report-bar report-bar-service" style={{height:Math.max(2,row.serviceInvoicesLkr/peak*100)+"%"}} title={"Service invoices "+fmt(row.serviceInvoicesLkr)}/><div className="report-bar report-bar-purchase" style={{height:Math.max(2,row.purchasesLkr/peak*100)+"%"}} title={"Purchases "+fmt(row.purchasesLkr)}/></div><span>{monthLabel(row.month)}</span></div>)}</div>
  </section>
  <div className="report-split">
   <section className="report-card"><div className="report-card-heading"><div><h3>Stock by record type</h3><p>Count of active inventory records</p></div></div>{data.inventoryByType.length===0?<p className="report-empty">No active stock records.</p>:data.inventoryByType.map(row=><div className="report-share-row" key={row.type}><span>{cap(row.type)}</span><strong>{row.count}</strong></div>)}</section>
   <section className="report-card"><div className="report-card-heading"><div><h3>Ownership profile</h3><p>Business-owned and third-party items</p></div></div>{data.ownership.length===0?<p className="report-empty">No active stock records.</p>:data.ownership.map(row=><div className="report-share-row" key={row.type}><span>{cap(row.type)}</span><strong>{row.count}</strong></div>)}</section>
  </div>
  <section className="report-card"><div className="report-card-heading"><div><h3>Recently updated specimens</h3><p>Open a record to view its full gem dossier</p></div><Link href="/inventory" className="report-text-link">View inventory <ArrowRight size={13}/></Link></div>
   {data.recentItems.length===0?<p className="report-empty">Your inventory is waiting for its first record.</p>:<div className="report-recent-list">{data.recentItems.map(item=><Link href={"/inventory/"+item.id} key={item.id} className="report-recent-item"><span className="report-recent-stone"><Boxes size={15}/></span><span><strong>{item.name}</strong><small>{item.sku} · {cap(item.itemType)} · {cap(item.ownershipType)}</small></span><span className="report-recent-weight">{item.weightCt?item.weightCt+" ct":cap(item.status)}</span><ArrowRight size={14}/></Link>)}</div>}
  </section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · OWNER REPORTS</span><span>Report values are calculated from records you have entered; they are not independent appraisals.</span></footer>
 </main>;
}
