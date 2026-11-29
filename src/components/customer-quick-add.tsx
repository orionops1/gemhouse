"use client";
import {useState} from "react";
import {ArrowRight,Plus,X} from "lucide-react";

export type QuickCustomer={
 id:string;name:string;company:string|null;phone:string|null;email:string|null;address:string|null;contactType:string;
};

export function CustomerQuickAdd({onCreated,onCancel}:{onCreated:(customer:QuickCustomer)=>void;onCancel:()=>void}){
 const [name,setName]=useState("");
 const [company,setCompany]=useState("");
 const [phone,setPhone]=useState("");
 const [email,setEmail]=useState("");
 const [address,setAddress]=useState("");
 const [notes,setNotes]=useState("");
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 async function submit(){
  if(name.trim().length<2){setError("Enter a customer name with at least two characters.");return;}
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError("Enter a valid email address or leave it blank.");return;}
  setSaving(true);setError("");
  try{
   const response=await fetch("/api/contacts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    contactType:"customer",name,company:company||undefined,phone:phone||undefined,email:email||undefined,
    address:address||undefined,notes:notes||undefined
   })});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error==="invalid_input"?"Check the customer details and email address.":body.error||"Unable to add this customer.");
   if(!body.contact)throw new Error("Customer was not returned by the server.");
   onCreated(body.contact as QuickCustomer);
  }catch(e){setError(e instanceof Error?e.message:"Unable to add this customer.");}
  finally{setSaving(false);}
 }
 return <section className="customer-quick-add-panel" aria-label="Add customer" onKeyDown={event=>{if(event.key==="Enter"&&(event.target as HTMLElement).tagName==="INPUT"){event.preventDefault();void submit();}}}>
  <div className="customer-quick-add-heading"><div><strong>New customer</strong><p>Save their details and select them for this sale or service document.</p></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close customer form"><X size={17}/></button></div>
  <div className="form-grid">
    <label>Customer name *<input required minLength={2} maxLength={160} value={name} onChange={event=>setName(event.target.value)} placeholder="Full name"/></label>
    <label>Company<input maxLength={160} value={company} onChange={event=>setCompany(event.target.value)} placeholder="Company (optional)"/></label>
    <label>Phone<input maxLength={50} value={phone} onChange={event=>setPhone(event.target.value)} placeholder="+94…"/></label>
    <label>Email<input type="email" maxLength={200} value={email} onChange={event=>setEmail(event.target.value)} placeholder="name@example.com"/></label>
    <label className="full-field">Address<textarea rows={2} maxLength={1000} value={address} onChange={event=>setAddress(event.target.value)} placeholder="Billing address"/></label>
    <label className="full-field">Customer notes<textarea rows={2} maxLength={3000} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Optional notes"/></label>
   </div>
   {error&&<div className="form-error" role="alert">{error}</div>}
   <div className="modal-actions"><button type="button" className="secondary-button" onClick={onCancel}>Cancel</button><button type="button" className="primary-button" disabled={saving} onClick={()=>void submit()}>{saving?"Saving…":"Add customer"}<Plus size={15}/><ArrowRight size={14}/></button></div>
 </section>;
}
