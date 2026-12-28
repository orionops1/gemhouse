"use client";
import { FormEvent,useEffect,useMemo,useState } from "react";
import Link from "next/link";
import { ArrowLeft,ClipboardList,Copy,ExternalLink,Gem,MessageCircle,Plus,RefreshCw,ShieldCheck } from "lucide-react";
import {CustomerQuickAdd} from "@/components/customer-quick-add";

type Contact={id:string;name:string;phone:string|null;contactType:string};
type Item={id:string;sku:string;name:string;itemType:string;weightCt:string|null};
type Update={id:string;status:string;title:string;message:string;customerVisible:boolean;createdAt:string};
type Order={
 id:string;orderNumber:string;orderType:string;title:string;status:string;receivedAt:string;dueDate:string|null;
 currency:string;exchangeRateToLkr:string;quotedAmount:string|null;depositPaid:string;whatsappConsent:boolean;trackingEnabled:boolean;
 trackingExpiresAt:string|null;customerName:string|null;customerPhone:string|null;itemName:string|null;itemSku:string|null;
 internalNotes:string|null;updates:Update[];
};
type LinkData={url:string;expiresAt:string};
const types:[string,string][]=[["gemstone","Gemstone order"],["gemstone_sourcing","Gemstone sourcing"],["gem_cutting","Cutting"],["preforming","Preforming"],["faceting","Faceting"],["heat_treatment","Heat treatment"],["jewellery","Jewellery order"],["bespoke_jewellery","Bespoke jewellery"],["repair","Repair"],["resizing","Resizing"],["appraisal","Appraisal / valuation"],["other","Other service"]];
const statuses:[string,string][]=[["received","Received"],["assessment","Assessment"],["sourcing","Sourcing gemstone"],["awaiting_approval","Awaiting approval"],["awaiting_payment","Awaiting payment"],["in_progress","In progress"],["with_cutter","With gem cutter"],["heat_treatment","Heat treatment"],["quality_check","Quality check"],["ready_for_collection","Ready for collection"],["dispatched","Dispatched"],["completed","Completed"],["on_hold","On hold"],["cancelled","Cancelled"]];
const nice=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
function normalizeWhatsAppNumber(value:string){const digits=value.replace(/\D/g,"");if(value.trim().startsWith("+"))return digits;if(digits.startsWith("00"))return digits.slice(2);if(digits.startsWith("0"))return "94"+digits.slice(1);if(digits.length===9)return "94"+digits;return digits;}
const money=(amount:string|null,currency:string)=>amount===null?"Not quoted":new Intl.NumberFormat("en-LK",{style:"currency",currency,maximumFractionDigits:2}).format(Number(amount));
import {businessDate} from "@/lib/dates";
const today=()=>businessDate();
const suggested=()=>"AUTO";
const freshForm=()=>({orderNumber:suggested(),contactId:"",itemId:"",orderType:"gemstone",title:"",receivedAt:today(),dueDate:"",currency:"LKR",exchangeRateToLkr:"1",quotedAmount:"",depositPaid:"0",paymentMethod:"cash",whatsappConsent:false,internalNotes:""});

export function CustomerOrdersWorkspace(){
 const [orders,setOrders]=useState<Order[]>([]),[contacts,setContacts]=useState<Contact[]>([]),[items,setItems]=useState<Item[]>([]);
 const [whatsappConfigured,setWhatsappConfigured]=useState(false),[whatsappTemplate,setWhatsappTemplate]=useState("gemhouse_order_update");
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[showCreate,setShowCreate]=useState(false),[selectedId,setSelectedId]=useState("");
 const [trackingLink,setTrackingLink]=useState<LinkData|null>(null),[createdLink,setCreatedLink]=useState(""),[manualWhatsAppUrl,setManualWhatsAppUrl]=useState("");
 const [sendWhatsApp,setSendWhatsApp]=useState(false);
 const [form,setForm]=useState(freshForm);
 const [showCustomerAdd,setShowCustomerAdd]=useState(false);
 const [updateForm,setUpdateForm]=useState({status:"in_progress",message:"",internalNote:"",customerVisible:true});

 async function refresh(){
  setLoading(true);setError("");
  try{
   const [o,c,i]=await Promise.all([fetch("/api/customer-orders",{cache:"no-store"}),fetch("/api/contacts?type=customer",{cache:"no-store"}),fetch("/api/inventory?limit=1000",{cache:"no-store"})]);
   const [ob,cb,ib]=await Promise.all([o.json(),c.json(),i.json()]);
   if(!o.ok||!c.ok||!i.ok)throw new Error(ob.error||cb.error||ib.error||"Unable to load orders.");
   setOrders(ob.orders||[]);setContacts(cb.contacts||[]);setItems(ib.items||[]);
   setWhatsappConfigured(Boolean(ob.whatsappConfigured));setWhatsappTemplate(ob.whatsappTemplate||"gemhouse_order_update");
  }catch(e){setError(e instanceof Error?e.message:"Unable to load orders.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 const shown=useMemo(()=>orders.filter(o=>(filter==="all"||o.status===filter)&&(!query||[o.orderNumber,o.title,o.customerName||"",o.customerPhone||"",o.itemName||""].some(s=>s.toLowerCase().includes(query.toLowerCase())))),[orders,filter,query]);
 const active=orders.filter(o=>!["completed","cancelled"].includes(o.status)).length;
 const ready=orders.filter(o=>o.status==="ready_for_collection").length;
 const selected=orders.find(o=>o.id===selectedId)||null;

 async function createOrder(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setSaving(true);setError("");setNotice("");setCreatedLink("");
  try{
   const response=await fetch("/api/customer-orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    ...form,itemId:form.itemId||undefined,dueDate:form.dueDate||undefined,
    quotedAmount:form.quotedAmount?Number(form.quotedAmount):undefined,exchangeRateToLkr:Number(form.exchangeRateToLkr),
     depositPaid:Number(form.depositPaid),paymentMethod:form.paymentMethod
   })});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error==="duplicate_order_number"?"That order number already exists.":body.error==="whatsapp_phone_required"?"Add the customer's phone number before recording WhatsApp consent.":body.error||"Unable to create order.");
   setCreatedLink(body.trackingUrl||"");setManualWhatsAppUrl("");setSelectedId(body.order.id);setShowCreate(false);setForm(freshForm());await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to create order.");}
  finally{setSaving(false);}
 }
 async function updateOrder(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!selected)return;setSaving(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/customer-orders/"+selected.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(updateForm)});
   const body=await response.json();if(!response.ok)throw new Error(body.error||"Unable to update order.");
   let result="Order status and timeline updated.";
   setManualWhatsAppUrl("");
   if(sendWhatsApp&&updateForm.customerVisible){
    const publicMessage=body.update?.message||updateForm.message.trim()||"There is an update to your order.";
    const prepareDraft=async()=>{
     const phone=normalizeWhatsAppNumber(selected.customerPhone||"");
     if(phone.length<8||phone.length>15)throw new Error("The customer's WhatsApp number is not valid.");
     const statusUrl=await getLink(selected);
     const text=["Hello "+(selected.customerName||"there")+",","Update for order "+selected.orderNumber+" — "+selected.title+".","Current stage: "+nice(updateForm.status)+".",publicMessage,"Track your order: "+statusUrl].join("\n");
     setManualWhatsAppUrl("https://wa.me/"+phone+"?text="+encodeURIComponent(text));
    };
    if(whatsappConfigured){
     const sent=await fetch("/api/customer-orders/"+selected.id+"/messages",{method:"POST"});
     const msg=await sent.json();
     if(sent.ok)result="WhatsApp accepted the order update. Delivery confirmation is recorded separately by WhatsApp.";
     else{await prepareDraft();result="The order update was saved. Cloud sending failed, so a WhatsApp draft is ready for you to review and send.";}
    }else{await prepareDraft();result="The order update was saved. Review the prepared WhatsApp message and press Send in WhatsApp.";}
   }
   setNotice(result);setSendWhatsApp(false);await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to update order.");}
  finally{setSaving(false);}
 }
 async function getLink(order:Order,rotate=false){
  const response=await fetch("/api/customer-orders/"+order.id+"/tracking",{method:rotate?"POST":"GET",cache:"no-store"});
  const body=await response.json();if(!response.ok)throw new Error(body.error||"Tracking link unavailable.");
  setTrackingLink({url:body.url,expiresAt:body.expiresAt});return body.url as string;
 }
 async function copyLink(order:Order){
  try{const url=await getLink(order);await navigator.clipboard.writeText(url);setNotice("Customer tracking link copied.");setError("");}
  catch(e){setError(e instanceof Error?e.message:"Unable to copy tracking link.");}
 }
 async function rotateLink(order:Order){
  try{const url=await getLink(order,true);await navigator.clipboard.writeText(url);setNotice("New tracking link copied. The previous link is invalid.");setError("");}
  catch(e){setError(e instanceof Error?e.message:"Unable to replace tracking link.");}
  await refresh();
 }
 async function revokeLink(order:Order){
  if(!window.confirm("Revoke this customer's tracking link?"))return;
  const response=await fetch("/api/customer-orders/"+order.id+"/tracking",{method:"DELETE"}),body=await response.json();
  if(!response.ok){setError(body.error||"Unable to revoke link.");return;}
  setTrackingLink(null);setNotice("Customer tracking link revoked.");await refresh();
 }
 async function copyText(value:string){try{await navigator.clipboard.writeText(value);setNotice("Copied to clipboard.");}catch{setError("Clipboard access was blocked by the browser.");}}

 return <main className="orders-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Owner-only operations</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><ClipboardList size={23}/></div><div><span className="eyebrow">CUSTOMER SERVICE & WORKSHOP</span><h1>Orders & services</h1><p>Track stones sent for cutting, heat treatment, repairs and jewellery work from receipt to handover.</p></div>
   <div className="commerce-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>setShowCreate(true)}><Plus size={16}/> New order</button></div>
  </header>
  <div className="orders-summary"><div><span>ACTIVE ORDERS</span><strong>{active}</strong></div><div><span>READY FOR COLLECTION</span><strong>{ready}</strong></div><div><span>TOTAL ORDERS</span><strong>{orders.length}</strong></div><div><span>WHATSAPP CONNECTION</span><strong>{whatsappConfigured?"Connected":"Not configured"}</strong></div></div>
  {!whatsappConfigured?<div className="orders-notice warning"><MessageCircle size={17}/><div><strong>WhatsApp Cloud API is not connected.</strong> You can still prepare a pre-filled WhatsApp message, review it and send it yourself. Read-only tracking links work independently. Configure Meta Cloud API and approve the <code>{whatsappTemplate}</code> utility template for automatic sends.</div></div>:
   <div className="orders-notice"><MessageCircle size={17}/><div><strong>WhatsApp is configured.</strong> Messages use an approved utility template. Only send updates where the customer has agreed to receive them.</div></div>}
  {manualWhatsAppUrl&&<div className="order-created-link"><MessageCircle size={16}/><strong>WhatsApp message ready:</strong><a className="order-action primary" href={manualWhatsAppUrl} target="_blank" rel="noreferrer">Open WhatsApp to review and send</a><span>Review the message, then press Send in WhatsApp.</span></div>}
  {createdLink&&<div className="order-created-link"><ShieldCheck size={16}/><strong>Order created — share this tracking link:</strong><code>{createdLink}</code><button className="order-action" onClick={()=>void copyText(createdLink)}><Copy size={13}/> Copy</button><a className="order-action" href={createdLink} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Open</a></div>}
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error commerce-error">{error}</div>}
  <section className="orders-panel">
   <div className="orders-toolbar"><div className="search-box"><Gem size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search order, customer, item or phone…"/></div>
    <select className="cashbook-filter" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter orders"><option value="all">All statuses</option>{statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><span className="record-count">{shown.length} ORDERS</span>
   </div>
   {loading?<div className="table-state">Loading customer orders…</div>:shown.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>{orders.length?"No matching orders":"Your order register is ready"}</h3><p>{orders.length?"Try another filter.":"Create a record when a customer leaves a stone for cutting, requests heat treatment, or places a jewellery order."}</p><button className="primary-button" onClick={()=>setShowCreate(true)}><Plus size={15}/> Create first order</button></div>:
    <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>SERVICE</th><th>DATE / DUE</th><th>VALUE</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
     <tbody>{shown.map(order=><tr key={order.id} className="commerce-clickable-row" onClick={()=>{setSelectedId(order.id);setTrackingLink(null);setUpdateForm({status:order.status,message:"",internalNote:"",customerVisible:true});}}>
      <td><strong>{order.orderNumber}</strong><small>{order.title}</small></td><td><strong>{order.customerName||"Customer"}</strong><small>{order.customerPhone||"No phone recorded"}</small></td>
      <td>{nice(order.orderType)}<small>{order.itemName||"No inventory item linked"}</small></td>
      <td>{new Date(order.receivedAt).toLocaleDateString("en-LK")}<small>{order.dueDate?"Due "+new Date(order.dueDate).toLocaleDateString("en-LK"):"No due date"}</small></td>
      <td>{money(order.quotedAmount,order.currency)}<small>Paid to date {money(order.depositPaid,order.currency)}</small></td>
      <td><span className={"order-status "+order.status}>{nice(order.status)}</span></td>
      <td><div className="order-actions"><button className="order-action" onClick={e=>{e.stopPropagation();void copyLink(order);}}>Status link</button><button className="order-action primary" onClick={e=>{e.stopPropagation();setSelectedId(order.id);setUpdateForm({status:order.status,message:"",internalNote:"",customerVisible:true});}}>Update</button></div></td>
     </tr>)}</tbody></table></div>}
  </section>
  {selected&&<section className="order-detail">
   <article className="order-detail-card">
    <div className="panel-heading"><div><h2>{selected.orderNumber} · {selected.customerName}</h2><p>{selected.title}</p></div><button className="icon-button" onClick={()=>setSelectedId("")} aria-label="Close order details">×</button></div>
    <div className="order-detail-grid">
     <div><span>TYPE</span><strong>{nice(selected.orderType)}</strong></div><div><span>STATUS</span><strong>{nice(selected.status)}</strong></div>
     <div><span>PHONE</span><strong>{selected.customerPhone||"Not provided"}</strong></div><div><span>WHATSAPP CONSENT</span><strong>{selected.whatsappConsent?"Recorded for this order":"Not recorded"}</strong></div>
     <div><span>QUOTED VALUE</span><strong>{money(selected.quotedAmount,selected.currency)}</strong></div><div><span>PAID TO DATE</span><strong>{money(selected.depositPaid,selected.currency)}</strong></div>
    </div>
    <div className="order-tracking-url" style={{marginTop:12}}>
     <code>{trackingLink?.url||"Tracking URL is hidden until you retrieve it."}</code><button className="order-action" onClick={()=>void copyLink(selected)}><Copy size={13}/> Copy link</button>
     <button className="order-action" onClick={()=>void rotateLink(selected)}>Replace</button><button className="order-action" onClick={()=>void revokeLink(selected)}>Revoke</button>
    </div>
    {trackingLink&&<small>Link expires {new Date(trackingLink.expiresAt).toLocaleDateString("en-LK")}</small>}
    <h3 style={{marginTop:18}}>Order timeline</h3>
    <div className="order-update-list">{selected.updates.map(u=><article className={"order-update "+(!u.customerVisible?"internal":"")} key={u.id}>
     <strong>{u.title}{!u.customerVisible?" · Internal only":""}</strong><time>{new Date(u.createdAt).toLocaleString("en-LK")}</time><p>{u.message}</p>
    </article>)}</div>
   </article>
   <article className="order-detail-card"><h2>Post an update</h2><form className="order-status-form" onSubmit={updateOrder}>
    <label>Order stage<select value={updateForm.status} onChange={e=>setUpdateForm({...updateForm,status:e.target.value})}>{statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Message for customer<textarea value={updateForm.message} onChange={e=>setUpdateForm({...updateForm,message:e.target.value})} placeholder="e.g. Your sapphire has been received by the cutter. We will update you when the cutting is complete."/></label>
    <label>Private note — only visible to you<textarea value={updateForm.internalNote} onChange={e=>setUpdateForm({...updateForm,internalNote:e.target.value})} placeholder="Workshop discussion, service costing, internal details…"/></label>
    <label className="order-form-check"><input type="checkbox" checked={updateForm.customerVisible} onChange={e=>{setUpdateForm({...updateForm,customerVisible:e.target.checked});if(!e.target.checked)setSendWhatsApp(false);}}/> Display this update on the customer's tracking page</label>
    <label className="order-form-check"><input type="checkbox" checked={sendWhatsApp} disabled={!selected.whatsappConsent||!selected.customerPhone||!updateForm.customerVisible} onChange={e=>setSendWhatsApp(e.target.checked)}/> {whatsappConfigured?"Send this update via WhatsApp Cloud API":"Prepare a WhatsApp message for manual sending"}</label>
    {sendWhatsApp&&<small>{whatsappConfigured?<>Uses the approved <code>{whatsappTemplate}</code> utility template and the customer tracking link.</>:<>Opens a pre-filled WhatsApp message. You review it and press Send; customer consent is still required.</>}</small>}
    <button className="primary-button" disabled={saving}>{saving?"Saving…":"Save order update"}</button>
   </form></article>
  </section>}
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · CUSTOMER ORDERS</span><span>Customer links expose only customer-visible progress</span></footer>

  {showCreate&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowCreate(false);}}>
   <section className="item-modal order-modal" role="dialog" aria-modal="true">
    <div className="modal-heading"><div><span className="eyebrow">CUSTOMER WORKFLOW</span><h2>Create a customer order</h2><p>Record a stone service or jewellery job, then share its read-only status link.</p></div><button className="icon-button" onClick={()=>setShowCreate(false)}>×</button></div>
    <form className="item-form" onSubmit={createOrder}><div className="form-grid">
     <label>Order number *<input required value={form.orderNumber} onChange={e=>setForm({...form,orderNumber:e.target.value})}/></label>
     <label>Customer *<select required value={form.contactId} onChange={e=>setForm({...form,contactId:e.target.value})}><option value="">Select customer contact</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.name}{c.phone?" · "+c.phone:""}</option>)}</select></label>
      <div className="full-field customer-add-toggle"><button type="button" className="secondary-button" onClick={()=>setShowCustomerAdd(value=>!value)}><Plus size={14}/> {showCustomerAdd?"Close new customer form":"Add a new customer"}</button></div>
     {showCustomerAdd&&<div className="full-field"><CustomerQuickAdd onCancel={()=>setShowCustomerAdd(false)} onCreated={customer=>{
      setContacts(current=>[customer,...current.filter(contact=>contact.id!==customer.id)]);
      setForm(current=>({...current,contactId:customer.id}));setShowCustomerAdd(false);
     }}/></div>}
     <label>Service type<select value={form.orderType} onChange={e=>setForm({...form,orderType:e.target.value})}>{types.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
     <label>Order / item description *<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Blue sapphire cutting"/></label>
     <label className="full-field">Link to inventory item (optional)<select value={form.itemId} onChange={e=>setForm({...form,itemId:e.target.value})}><option value="">No linked inventory record</option>{items.map(i=><option key={i.id} value={i.id}>{i.name} · {i.sku}{i.weightCt?" · "+i.weightCt+" ct":""}</option>)}</select></label>
     <label>Date received<input type="date" required value={form.receivedAt} onChange={e=>setForm({...form,receivedAt:e.target.value})}/></label>
     <label>Estimated ready date<input type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})}/></label>
     <label>Currency<select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value,exchangeRateToLkr:e.target.value==="LKR"?"1":form.exchangeRateToLkr})}>{["LKR","USD","EUR","GBP","AED"].map(c=><option key={c}>{c}</option>)}</select></label>
     <label>Exchange rate to LKR<input type="number" min="0.000001" step="0.000001" required value={form.exchangeRateToLkr} onChange={e=>setForm({...form,exchangeRateToLkr:e.target.value})}/></label>
     <label>Quoted amount<input type="number" min="0" step="0.01" value={form.quotedAmount} onChange={e=>setForm({...form,quotedAmount:e.target.value})}/></label>
     <label>Advance / deposit<input type="number" min="0" step="0.01" max={form.quotedAmount||undefined} value={form.depositPaid} onChange={e=>setForm({...form,depositPaid:e.target.value})}/></label>
     <label>Advance payment method<select value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value})}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
     <label className="full-field">Private notes<textarea rows={2} value={form.internalNotes} onChange={e=>setForm({...form,internalNotes:e.target.value})}/></label>
     <label className="order-consent"><input type="checkbox" checked={form.whatsappConsent} onChange={e=>setForm({...form,whatsappConsent:e.target.checked})}/><span><strong>Customer WhatsApp consent received:</strong> tick only after the customer has agreed to receive order-related WhatsApp status updates.</span></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowCreate(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Creating…":"Create order & tracking link"}</button></div></form>
   </section>
  </div>}
 </main>;
}
