"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, ArrowDownLeft, ArrowRight, ArrowUpRight,
  Boxes, CalendarClock, CheckCircle2, ClipboardList, Gem, Package,
  Plus, RefreshCw, ShoppingBag, ShoppingCart, TrendingUp, Wallet
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { businessDate } from "@/lib/dates";

type Metrics = {
  activeItemCount:number; totalPieces:number; totalWeightCt:number; stockValueLkr:number;
  marketValuationLkr:number; marketValuationLkrCount:number; marketValuationNonLkrCount:number; marketValuationMissingCount:number;
  salesValueLkr:number; serviceInvoiceValueLkr:number; purchasesValueLkr:number; grossProfitLkr:number;
  productReceivablesLkr:number; serviceReceivablesLkr:number; receivablesLkr:number; payablesLkr:number;
  cashIncomeLkr:number; cashExpenseLkr:number; netCashLkr:number; thirdPartyItemCount:number;
  averageProcessingYield:number; completedProcessingJobCount:number; processingJobCount:number; processingQueueCount:number;
  todaySalesLkr:number; todayServiceInvoicesLkr:number; todayPurchasesLkr:number;
  todayCashInLkr:number; todayCashOutLkr:number; overdueInvoiceCount:number;
  missingCostCount:number; incompleteGemstoneCount:number;
};
type DueItem={kind:string;number:string;dueDate:string;customerName:string;balanceLkr:number;currency:string};
type Movement={id:string;movementType:string;quantityChange:number;weightChangeCt:string;fromLocation:string|null;toLocation:string|null;reference:string|null;notes:string|null;createdAt:string;sku:string;itemName:string;itemType:string};
type RecentSale={invoiceNumber:string;soldAt:string;total:string;currency:string;paymentStatus?:string};
type RecentPurchase={purchaseNumber:string;purchasedAt:string;total:string;currency:string;paymentStatus?:string};
type Month={month:string;salesLkr:number;serviceInvoicesLkr:number;purchasesLkr:number;cashInLkr:number;cashOutLkr:number;netCashLkr:number};
type CashEntry={id:string;entryType:string;category:string;entryDate:string;description:string;amount:string;currency:string;amountLkr:number};
type DashboardPayload={today:string;metrics:Metrics;monthly:Month[];dueItems:DueItem[];recentMovements:Movement[];recentSales:RecentSale[];recentPurchases:RecentPurchase[];recentItems:{id:string;sku:string;name:string;itemType:string;weightCt:string|null;status:string;ownershipType:string}[];recentCashEntries:CashEntry[]};
type Setup={ready:boolean;databaseConfigured:boolean;authConfigured:boolean;ownerCreated:boolean};
type Order={id:string;orderNumber:string;title:string;status:string;dueDate:string|null;customerName:string|null;quotedAmount:string|null;currency:string};
type Job={id:string;jobNumber:string;jobType:string;status:string;startedAt:string|null;serviceLocation:string|null};

const money=(value:number)=>new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR",maximumFractionDigits:0}).format(Number(value||0));
const count=(value:number)=>Number(value||0).toLocaleString("en-LK");
const nice=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const dateLabel=(value:string)=>{const [y,m,d]=value.slice(0,10).split("-");return y&&m&&d?new Date(Number(y),Number(m)-1,Number(d)).toLocaleDateString("en-LK",{day:"numeric",month:"short",year:"numeric"}):"—";};
const timeLabel=(value:string)=>new Date(value).toLocaleString("en-LK",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const monthLabel=(value:string)=>{const [y,m]=value.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("en-LK",{month:"short"});};

function MetricCard({label,value,detail,icon,tone="default",href}:{label:string;value:string;detail:string;icon:React.ReactNode;tone?:string;href?:string}){
 const inner=<><div className="biz-metric-head"><span>{label}</span><i className={"biz-metric-icon "+tone}>{icon}</i></div><strong>{value}</strong><small>{detail}</small></>;
 return href?<Link href={href} className="biz-metric-card">{inner}</Link>:<article className="biz-metric-card">{inner}</article>;
}

export function BusinessDashboard(){
 const {data:session,isPending}=authClient.useSession();
 const [setup,setSetup]=useState<Setup|null>(null);
 const [data,setData]=useState<DashboardPayload|null>(null);
 const [orders,setOrders]=useState<Order[]>([]);
 const [jobs,setJobs]=useState<Job[]>([]);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [error,setError]=useState("");

 useEffect(()=>{
  let active=true;
  fetch("/api/setup/status",{cache:"no-store"}).then(r=>r.json()).then(value=>{if(active)setSetup(value);}).catch(()=>{if(active)setSetup({ready:false,databaseConfigured:false,authConfigured:false,ownerCreated:false});});
  return()=>{active=false;};
 },[]);

 async function refresh(initial=false){
  if(!session?.user)return;
  if(initial)setLoading(true);else setRefreshing(true);
  setError("");
  try{
   const [reportRes,orderRes,jobRes]=await Promise.all([
    fetch("/api/reports/overview",{cache:"no-store"}),
    fetch("/api/customer-orders",{cache:"no-store"}),
    fetch("/api/processing-jobs",{cache:"no-store"})
   ]);
   const [reportBody,orderBody,jobBody]=await Promise.all([reportRes.json(),orderRes.json(),jobRes.json()]);
   if(!reportRes.ok)throw new Error(reportBody.error||"Unable to load the business overview.");
   setData(reportBody);
   setOrders(orderRes.ok?orderBody.orders||[]:[]);
   setJobs(jobRes.ok?jobBody.jobs||[]:[]);
   if(!orderRes.ok||!jobRes.ok)setError("Some operational panels could not be refreshed. Financial and inventory figures are available.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to load the business overview.");}
  finally{setLoading(false);setRefreshing(false);}
 }

 useEffect(()=>{if(session?.user)void refresh(true);},[session?.user?.id]);

 if(isPending||setup===null)return <div className="loading-screen"><span className="loading-mark loading-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span><span>Opening Disanayake Gem Studio…</span></div>;
 if(!setup.ready||!setup.ownerCreated||!session?.user)return <main className="welcome-screen"><div className="welcome-card">
  <div className="brand-lockup"><span className="brand-mark brand-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span><span><strong>DISANAYAKE GEM STUDIO</strong><small>GEM & JEWELLERY BUSINESS</small></span></div>
  <span className="eyebrow">YOUR BUSINESS, IN ORDER</span><h1>One view of<br/><em>your whole business.</em></h1>
  <p>Manage gemstones, jewellery, workshop activity, sales, customers and business finances in one private workspace.</p>
  {!setup.ready&&<div className="setup-inline"><AlertTriangle size={18}/><span>{!setup.databaseConfigured?"Connect the business database and authentication settings to activate Disanayake Gem Studio.":"The workspace database is not ready yet. Check the deployment configuration."}</span></div>}
  <a className="primary-button" href="/sign-in">{setup.ownerCreated?"Sign in to Disanayake Gem Studio":"Configure your workspace"}<ArrowRight size={17}/></a>
  <div className="welcome-meta"><span>Private owner workspace</span><span>·</span><span>Designed for the gem trade</span></div>
 </div></main>;
 if(loading)return <main className="biz-dashboard"><div className="biz-loading"><span className="loader"/>Preparing your business overview…</div></main>;
 if(error&&!data)return <main className="biz-dashboard"><div className="biz-error"><AlertTriangle size={24}/><h2>Dashboard could not be loaded</h2><p>{error}</p><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Try again</button></div></main>;

 const m=data?.metrics;
 const today=data?.today||businessDate();
 const marketValueLabel=m&&m.marketValuationLkrCount>0?money(m.marketValuationLkr):m&&m.marketValuationNonLkrCount>0?"Foreign currency only":"Not recorded";
 const marketValueDetail=m?`${count(m.marketValuationLkrCount)} latest LKR valuations · ${count(m.marketValuationMissingCount)} active items without a market valuation${m.marketValuationNonLkrCount?` · ${count(m.marketValuationNonLkrCount)} foreign-currency valuations excluded`:""}`:"";
 const activeOrders=orders.filter(o=>!["completed","cancelled"].includes(o.status));
 const readyOrders=orders.filter(o=>o.status==="ready_for_collection");
 const overdueOrders=activeOrders.filter(o=>o.dueDate&&o.dueDate<today);
 const activeJobs=jobs.filter(j=>!["completed","cancelled"].includes(j.status));
 const maxBar=Math.max(1,...(data?.monthly||[]).flatMap(row=>[row.salesLkr,row.serviceInvoicesLkr,row.purchasesLkr]));
 const alerts=[
  ...(m&&m.overdueInvoiceCount>0?[{title:"Customer invoices overdue",description:count(m.overdueInvoiceCount)+" invoices have passed their due date.",href:"/billing"}]:[]),
  ...(overdueOrders.length?[{title:"Customer orders overdue",description:overdueOrders.length+" active orders have passed their estimated-ready date.",href:"/orders"}]:[]),
  ...(m&&m.missingCostCount>0?[{title:"Stock missing recorded cost",description:count(m.missingCostCount)+" business-owned stock records have no acquisition cost.",href:"/inventory"}]:[]),
  ...(m&&m.incompleteGemstoneCount>0?[{title:"Gem records need completion",description:count(m.incompleteGemstoneCount)+" gemstone records are missing species, variety or colour details.",href:"/inventory"}]:[])
 ];

 return <main className="biz-dashboard">
  <header className="biz-heading">
   <div><span className="eyebrow">DISANAYAKE GEM STUDIO · CONTROL CENTRE</span><h1>Business overview</h1><p>{dateLabel(today)} · Your inventory, trading, operations and financial position.</p></div>
   <div className="biz-heading-actions">
    <button className="secondary-button" onClick={()=>void refresh()} disabled={refreshing}><RefreshCw size={15} className={refreshing?"biz-spin":""}/> {refreshing?"Refreshing…":"Refresh"}</button>
    <Link className="secondary-button" href="/purchases?new=1"><Plus size={15}/> Record purchase</Link>
    <Link className="primary-button" href="/sales?new=1"><ShoppingCart size={15}/> Quick sale</Link>
   </div>
  </header>

  {error&&<div className="biz-inline-warning"><AlertTriangle size={16}/>{error}</div>}
  <div className="biz-trust-note"><span><CheckCircle2 size={16}/> Owner-only business overview</span><span>Stock values use recorded acquisition costs. Financial summaries reflect transactions entered in Disanayake Gem Studio.</span></div>

  <section className="biz-section">
   <div className="biz-section-heading"><div><span className="eyebrow">ASSETS & OUTSTANDING</span><h2>Business position</h2></div><Link href="/reports" className="biz-text-link">Detailed reports <ArrowRight size={14}/></Link></div>
   <div className="biz-metrics-grid">
    <MetricCard label="Inventory at recorded cost" value={money(m?.stockValueLkr||0)} detail={count(m?.activeItemCount||0)+" active stock records"} icon={<Gem size={18}/>} tone="burgundy" href="/reports"/>
    <MetricCard label="Latest market valuations" value={marketValueLabel} detail={marketValueDetail} icon={<TrendingUp size={18}/>} tone="gold" href="/inventory"/>
    <MetricCard label="Product & service invoices" value={money((m?.salesValueLkr||0)+(m?.serviceInvoiceValueLkr||0))} detail={money(m?.grossProfitLkr||0)+" gross product profit"} icon={<TrendingUp size={18}/>} tone="gold" href="/sales"/>
    <MetricCard label="Customer receivables" value={money(m?.receivablesLkr||0)} detail={money(m?.productReceivablesLkr||0)+" product · "+money(m?.serviceReceivablesLkr||0)+" service"} icon={<ArrowDownLeft size={18}/>} tone="blue" href="/billing"/>
    <MetricCard label="Supplier payables" value={money(m?.payablesLkr||0)} detail="Outstanding purchase balances" icon={<ArrowUpRight size={18}/>} tone="rose" href="/purchases"/>
   </div>
   <div className="biz-secondary-metrics">
    <MetricCard label="Recorded inventory units" value={count(m?.totalPieces||0)} detail={(m?.totalWeightCt||0).toLocaleString("en-LK",{maximumFractionDigits:3})+" ct recorded gemstone weight"} icon={<Boxes size={17}/>} href="/inventory"/>
    <MetricCard label="Third-party holdings" value={count(m?.thirdPartyItemCount||0)} detail="Customer-owned and consignment stock" icon={<Package size={17}/>} href="/inventory"/>
    <MetricCard label="Net cashbook movement" value={money(m?.netCashLkr||0)} detail={money(m?.cashIncomeLkr||0)+" received · "+money(m?.cashExpenseLkr||0)+" paid"} icon={<Wallet size={17}/>} href="/cashbook"/>
    <MetricCard label="Processing yield" value={m&&m.completedProcessingJobCount>0?m.averageProcessingYield.toFixed(2)+"%":"—"} detail={count(m?.completedProcessingJobCount||0)+" completed jobs with weight data"} icon={<Activity size={17}/>} href="/orders"/>
   </div>
   <p className="biz-data-footnote">Inventory cost is not market value. The market figure uses each active, business-owned item’s latest LKR-denominated market valuation; foreign-currency valuations are excluded. Net cashbook movement is not a reconciled cash or bank balance.</p>
  </section>

  <section className="biz-section">
   <div className="biz-section-heading"><div><span className="eyebrow">TODAY'S ACTIVITY</span><h2>Trading today</h2></div><span className="biz-date-chip"><CalendarClock size={14}/>{dateLabel(today)}</span></div>
   <div className="biz-today-grid">
    <article><span>PRODUCT SALES</span><strong>{money(m?.todaySalesLkr||0)}</strong><small>Invoices issued today</small></article>
    <article><span>SERVICE INVOICES</span><strong>{money(m?.todayServiceInvoicesLkr||0)}</strong><small>Workshop and jewellery services</small></article>
    <article><span>STOCK PURCHASES</span><strong>{money(m?.todayPurchasesLkr||0)}</strong><small>Purchases registered today</small></article>
    <article><span>CASHBOOK RECEIPTS</span><strong className="biz-positive">{money(m?.todayCashInLkr||0)}</strong><small>All recorded income today</small></article>
    <article><span>CASHBOOK PAYMENTS</span><strong className="biz-negative">{money(m?.todayCashOutLkr||0)}</strong><small>All recorded expenses today</small></article>
   </div>
  </section>

  <section className="biz-section">
   <div className="biz-section-heading"><div><span className="eyebrow">OPERATIONS</span><h2>What needs attention</h2></div></div>
   <div className="biz-ops-grid">
    <Link href="/orders" className="biz-ops-card"><span className="biz-ops-icon"><ClipboardList size={19}/></span><span><small>ACTIVE CUSTOMER ORDERS</small><strong>{count(activeOrders.length)}</strong><em>{count(readyOrders.length)} ready for collection</em></span><ArrowRight size={16}/></Link>
    <Link href="/orders" className="biz-ops-card"><span className="biz-ops-icon"><Activity size={19}/></span><span><small>PROCESSING QUEUE</small><strong>{count(activeJobs.length)}</strong><em>Cutting, treatment and workshop jobs</em></span><ArrowRight size={16}/></Link>
    <Link href="/orders" className="biz-ops-card"><span className="biz-ops-icon"><CalendarClock size={19}/></span><span><small>OVERDUE CUSTOMER ORDERS</small><strong className={overdueOrders.length?"biz-negative":""}>{count(overdueOrders.length)}</strong><em>Past estimated-ready date</em></span><ArrowRight size={16}/></Link>
   </div>
  </section>

  <div className="biz-main-grid">
   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">PERFORMANCE</span><h2>Six-month trading trend</h2><p>Invoice and purchase values converted to LKR.</p></div><Link href="/reports">Reports <ArrowRight size={13}/></Link></div>
    <div className="biz-chart-legend"><span className="sales">Product sales</span><span className="services">Services</span><span className="purchases">Purchases</span></div>
    <div className="biz-chart">{(data?.monthly||[]).map(row=><div className="biz-chart-month" key={row.month}>
     <div className="biz-chart-bars"><i className="sales" style={{height:row.salesLkr>0?Math.max(2,row.salesLkr/maxBar*100)+"%":"0%"}} title={"Sales "+money(row.salesLkr)}/><i className="services" style={{height:row.serviceInvoicesLkr>0?Math.max(2,row.serviceInvoicesLkr/maxBar*100)+"%":"0%"}} title={"Services "+money(row.serviceInvoicesLkr)}/><i className="purchases" style={{height:row.purchasesLkr>0?Math.max(2,row.purchasesLkr/maxBar*100)+"%":"0%"}} title={"Purchases "+money(row.purchasesLkr)}/></div><small>{monthLabel(row.month)}</small>
    </div>)}</div>
   </section>

   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">COLLECTIONS</span><h2>Due and overdue invoices</h2><p>Outstanding balances due within the next 30 days or already overdue.</p></div><Link href="/billing">Billing <ArrowRight size={13}/></Link></div>
    {(data?.dueItems||[]).length===0?<div className="biz-empty"><CheckCircle2 size={22}/><strong>No dated collections due</strong><span>Invoices with due dates will appear here.</span></div>:<div className="biz-due-list">{data?.dueItems.map(item=><Link href={item.kind==="product_invoice"?"/sales":"/billing"} key={item.kind+item.number} className="biz-due-row"><span className={"biz-due-dot "+(item.dueDate<today?"overdue":"")}/><span className="biz-due-info"><strong>{item.customerName}</strong><small>{item.number} · {item.dueDate<today?"Overdue":"Due "+dateLabel(item.dueDate)}</small></span><b>{money(item.balanceLkr)}</b></Link>)}</div>}
   </section>
  </div>

  <div className="biz-main-grid">
   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">STOCK CONTROL</span><h2>Recent stock movements</h2><p>Latest acquisitions, sales, transfers and custody changes.</p></div><Link href="/stock-movements">All movements <ArrowRight size={13}/></Link></div>
    {(data?.recentMovements||[]).length===0?<div className="biz-empty"><Boxes size={22}/><strong>No stock movements recorded</strong><span>Inventory activity will appear here.</span></div>:<div className="biz-movement-list">{data?.recentMovements.map(item=><div className="biz-movement-row" key={item.id}><span className="biz-movement-icon"><Gem size={15}/></span><span className="biz-movement-info"><strong>{item.itemName}</strong><small>{item.sku} · {nice(item.movementType)}{item.reference?" · "+item.reference:""}</small></span><span className="biz-movement-change">{item.weightChangeCt&&Number(item.weightChangeCt)!==0?Number(item.weightChangeCt).toFixed(3)+" ct":item.quantityChange?((item.quantityChange>0?"+":"")+item.quantityChange+" pcs"):"—"}</span><time>{timeLabel(item.createdAt)}</time></div>)}</div>}
   </section>
   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">DATA QUALITY</span><h2>Business alerts</h2><p>Records that may need your review.</p></div><Link href="/inventory">Inventory <ArrowRight size={13}/></Link></div>
    {alerts.length===0?<div className="biz-empty"><CheckCircle2 size={22}/><strong>No outstanding dashboard alerts</strong><span>Continue keeping stock and transaction records up to date.</span></div>:<div className="biz-alert-list">{alerts.map((alert,index)=><Link href={alert.href} key={index} className="biz-alert-row"><AlertTriangle size={16}/><span><strong>{alert.title}</strong><small>{alert.description}</small></span><ArrowRight size={14}/></Link>)}</div>}
   </section>
  </div>

  <div className="biz-main-grid">
   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">RECENT TRADING</span><h2>Latest sales</h2><p>Most recent product invoices.</p></div><Link href="/sales">Sales register <ArrowRight size={13}/></Link></div>
    {(data?.recentSales||[]).length===0?<div className="biz-empty"><ShoppingCart size={22}/><strong>No sales recorded yet</strong><span>New product invoices will appear here.</span></div>:<div className="biz-transaction-list">{data?.recentSales.map(row=><Link href="/sales" className="biz-transaction-row" key={row.invoiceNumber}><span className="biz-transaction-icon income"><ArrowUpRight size={16}/></span><span><strong>{row.invoiceNumber}</strong><small>{dateLabel(row.soldAt)} · {nice(row.paymentStatus||"issued")}</small></span><b>{new Intl.NumberFormat("en-LK",{style:"currency",currency:row.currency||"LKR",maximumFractionDigits:0}).format(Number(row.total))}</b></Link>)}</div>}
   </section>
   <section className="biz-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">RECENT ACQUISITIONS</span><h2>Latest purchases</h2><p>Most recent stock purchases.</p></div><Link href="/purchases">Purchases <ArrowRight size={13}/></Link></div>
    {(data?.recentPurchases||[]).length===0?<div className="biz-empty"><ShoppingBag size={22}/><strong>No purchases recorded yet</strong><span>New stock acquisitions will appear here.</span></div>:<div className="biz-transaction-list">{data?.recentPurchases.map(row=><Link href="/purchases" className="biz-transaction-row" key={row.purchaseNumber}><span className="biz-transaction-icon expense"><ShoppingBag size={16}/></span><span><strong>{row.purchaseNumber}</strong><small>{dateLabel(row.purchasedAt)} · {nice(row.paymentStatus||"received")}</small></span><b>{new Intl.NumberFormat("en-LK",{style:"currency",currency:row.currency||"LKR",maximumFractionDigits:0}).format(Number(row.total))}</b></Link>)}</div>}
   </section>
  </div>

  <section className="biz-panel biz-cashbook-panel">
    <div className="biz-panel-heading"><div><span className="eyebrow">MONEY MOVEMENT</span><h2>Recent cashbook entries</h2><p>Recorded receipts and expenses, shown at their stored LKR exchange rate.</p></div><Link href="/cashbook">Open cashbook <ArrowRight size={13}/></Link></div>
    {(data?.recentCashEntries||[]).length===0?<div className="biz-empty"><Wallet size={22}/><strong>No cashbook entries recorded</strong><span>Customer receipts and business expenses will appear here.</span></div>:<div className="biz-transaction-list">{data?.recentCashEntries.map(row=><Link href="/cashbook" className="biz-transaction-row" key={row.id}><span className={"biz-transaction-icon "+(row.entryType==="income"?"income":"expense")}>{row.entryType==="income"?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>}</span><span><strong>{row.description}</strong><small>{dateLabel(row.entryDate)} · {nice(row.category)} · {row.currency}</small></span><b className={row.entryType==="income"?"biz-positive":"biz-negative"}>{row.entryType==="income"?"+":"−"}{money(row.amountLkr)}</b></Link>)}</div>}
  </section>

  <footer className="biz-footer"><span>DISANAYAKE GEM STUDIO · BUSINESS OVERVIEW</span><span>Figures are generated from saved business records. Inventory values are cost-based, and cashbook movement is not a bank reconciliation.</span></footer>
 </main>;
}
