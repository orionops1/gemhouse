"use client";
import { useEffect,useState } from "react";
import { ShieldCheck } from "lucide-react";
type TrackingData={order:{orderNumber:string;orderType:string;title:string;status:string;receivedAt:string;dueDate:string|null};updates:{id:string;status:string;title:string;message:string;createdAt:string}[]};
const nice=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const date=(v:string)=>new Date(v).toLocaleDateString("en-LK",{day:"numeric",month:"long",year:"numeric"});
export function CustomerOrderTracking({token}:{token:string}){
 const [data,setData]=useState<TrackingData|null>(null),[loading,setLoading]=useState(true),[missing,setMissing]=useState(false);
 useEffect(()=>{
  let active=true;
  fetch("/api/track/"+encodeURIComponent(token),{cache:"no-store"})
   .then(async r=>{const body=await r.json();if(!r.ok)throw new Error("not_found");return body as TrackingData;})
   .then(body=>{if(active)setData(body);}).catch(()=>{if(active)setMissing(true);})
   .finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[token]);
 return <main className="tracking-page">
  <div className="tracking-brand"><span className="tracking-brand-mark brand-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span><span>DISANAYAKE GEM STUDIO</span></div>
  <section className="tracking-card">
   {loading?<div className="tracking-state"><span className="tracking-eyebrow">SECURE ORDER TRACKING</span><h1>Loading your order…</h1><p>Please wait while we retrieve the latest progress.</p></div>:
   missing||!data?<div className="tracking-state"><ShieldCheck size={27}/><h1>This tracking link is unavailable</h1><p>The link may have expired or been revoked. Please contact the business that received your order for an updated link.</p></div>:
   <>
    <span className="tracking-eyebrow">SECURE CUSTOMER ORDER TRACKING</span><h1>{data.order.title}</h1>
    <div className="tracking-order-number">Order reference · {data.order.orderNumber}</div>
    <div className="tracking-current"><span>CURRENT STATUS</span><strong>{nice(data.order.status)}</strong></div>
    <div className="tracking-meta"><div><span>ORDER TYPE</span><strong>{nice(data.order.orderType)}</strong></div><div><span>RECEIVED</span><strong>{date(data.order.receivedAt)}</strong></div>
     {data.order.dueDate&&<div><span>ESTIMATED READY DATE</span><strong>{date(data.order.dueDate)}</strong></div>}</div>
    <h2 className="tracking-eyebrow">ORDER HISTORY</h2>
    <div className="tracking-timeline">{data.updates.map(u=><article className="tracking-timeline-item" key={u.id}><span className="tracking-dot"/><div><strong>{u.title}</strong>
     <time>{new Date(u.createdAt).toLocaleString("en-LK",{dateStyle:"medium",timeStyle:"short"})}</time><p>{u.message}</p></div></article>)}</div>
   </>}
  </section>
  <footer className="tracking-footer">Read-only order status. Invoices, payments, contact details and private workshop notes are not displayed.</footer>
 </main>;
}
