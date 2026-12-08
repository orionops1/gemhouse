"use client";
import {FormEvent,useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Building2,Save,ShieldCheck} from "lucide-react";

type Settings={
 businessName:string;registeredName:string|null;businessRegistrationNumber:string|null;
 taxRegistrationNumber:string|null;address:string|null;phone:string|null;email:string|null;
 website:string|null;invoiceFooter:string|null;
};
const empty:Settings={
 businessName:"Disanayake Gem Studio",registeredName:"",businessRegistrationNumber:"",taxRegistrationNumber:"",
 address:"",phone:"",email:"",website:"",invoiceFooter:"Thank you for your business."
};

export function SettingsWorkspace(){
 const [form,setForm]=useState<Settings>(empty);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{
  let active=true;
  fetch("/api/settings",{cache:"no-store"}).then(async response=>{
   const body=await response.json();
   if(!response.ok)throw new Error(body.error||"Unable to load business settings.");
   if(active&&body.settings)setForm({...empty,...body.settings});
  }).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load business settings.");})
    .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[]);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setSaving(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/settings",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error==="invalid_input"?"Check the business details and email or website address.":body.error||"Unable to save settings.");
   setForm({...empty,...body.settings});setNotice("Business profile saved. New printed invoices will use these details.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to save business settings.");}
  finally{setSaving(false);}
 }
 const update=(key:keyof Settings,value:string)=>setForm(current=>({...current,[key]:value}));
 return <main className="settings-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Owner-only configuration</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><Building2 size={23}/></div><div><span className="eyebrow">BUSINESS IDENTITY</span><h1>Business settings</h1><p>Manage the business details printed on customer invoices and receipts.</p></div></header>
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}
  {error&&<div className="form-error commerce-error">{error}</div>}
  <section className="settings-panel">
   <div className="settings-panel-heading"><div><h2>Business profile</h2><p>These details appear on new customer-facing documents.</p></div><span className="settings-private"><ShieldCheck size={14}/> PRIVATE</span></div>
   {loading?<div className="table-state">Loading business settings…</div>:<form className="item-form" onSubmit={save}>
    <div className="form-grid">
     <label>Trading / shop name *<input required minLength={2} maxLength={160} value={form.businessName} onChange={e=>update("businessName",e.target.value)}/></label>
     <label>Registered legal name<input maxLength={200} value={form.registeredName||""} onChange={e=>update("registeredName",e.target.value)}/></label>
     <label>Business registration number<input maxLength={100} value={form.businessRegistrationNumber||""} onChange={e=>update("businessRegistrationNumber",e.target.value)}/></label>
     <label>Tax registration number<input maxLength={100} value={form.taxRegistrationNumber||""} onChange={e=>update("taxRegistrationNumber",e.target.value)}/></label>
     <label>Business phone<input maxLength={60} value={form.phone||""} onChange={e=>update("phone",e.target.value)}/></label>
     <label>Business email<input type="email" maxLength={200} value={form.email||""} onChange={e=>update("email",e.target.value)}/></label>
     <label>Website<input type="url" maxLength={240} value={form.website||""} onChange={e=>update("website",e.target.value)}/></label>
     <label className="full-field">Business / invoice address<textarea rows={3} maxLength={1000} value={form.address||""} onChange={e=>update("address",e.target.value)}/></label>
     <label className="full-field">Invoice footer message<textarea rows={2} maxLength={500} value={form.invoiceFooter||""} onChange={e=>update("invoiceFooter",e.target.value)} placeholder="Thank you for your business."/></label>
    </div>
    <div className="modal-actions"><button type="submit" className="primary-button" disabled={saving}>{saving?"Saving…":"Save business profile"}<Save size={15}/></button></div>
   </form>}
  </section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · BUSINESS SETTINGS</span><span>These details are private and appear only on your documents.</span></footer>
 </main>;
}
