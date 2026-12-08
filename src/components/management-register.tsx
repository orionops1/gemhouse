"use client";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Building2, MapPin, Pencil, Plus, RefreshCw, Search, ShieldCheck, UserRound, Vault } from "lucide-react";

type Kind="contacts"|"locations";
type Contact={id:string;contactType:string;name:string;company:string|null;phone:string|null;email:string|null;address:string|null;notes:string|null};
type Location={id:string;code:string;name:string;locationType:string;isSecure:boolean;notes:string|null};
const contactTypes=[["customer","Customer"],["supplier","Supplier"],["consignor","Consignor"],["cutter","Gem cutter"],["heat_treatment","Heat-treatment service"],["laboratory","Gem laboratory"],["valuer","Valuer"],["other","Other"]];
const locationTypes=[["safe","Safe"],["vault","Vault"],["cabinet","Cabinet"],["drawer","Drawer"],["tray","Tray"],["box","Box"],["display","Display"],["workshop","Workshop"],["offsite","Offsite"],["other","Other"]];
const cap=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export function ManagementRegister({kind}:{kind:Kind}) {
  const isContacts=kind==="contacts";
  const [contacts,setContacts]=useState<Contact[]>([]);
  const [locations,setLocations]=useState<Location[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("all");
  const [showForm,setShowForm]=useState(false);
  const [editingContactId,setEditingContactId]=useState("");
  const [contact,setContact]=useState({contactType:"supplier",name:"",company:"",phone:"",email:"",address:"",notes:""});
  const [location,setLocation]=useState({code:"",name:"",locationType:"safe",isSecure:true,notes:""});

  async function refresh() {
    setLoading(true);setError("");
    try {
      const response=await fetch(isContacts?"/api/contacts":"/api/locations",{cache:"no-store"});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error==="unauthorized"?"Sign in to access this private register.":body.error||"Unable to load register.");
      if(isContacts)setContacts(body.contacts||[]);else setLocations(body.locations||[]);
    } catch(e) {setError(e instanceof Error?e.message:"Unable to load register.");}
    finally {setLoading(false);}
  }
  useEffect(()=>{void refresh();},[kind]);
  const shownContacts=useMemo(()=>contacts.filter(c=>(filter==="all"||c.contactType===filter)&&(!query||[c.name,c.company,c.phone,c.email].some(v=>v?.toLowerCase().includes(query.toLowerCase())))),[contacts,filter,query]);
  const shownLocations=useMemo(()=>locations.filter(l=>(filter==="all"||l.locationType===filter)&&(!query||[l.code,l.name,l.notes].some(v=>v?.toLowerCase().includes(query.toLowerCase())))),[locations,filter,query]);
  function editContact(value:Contact){
    setEditingContactId(value.id);
    setContact({contactType:value.contactType,name:value.name,company:value.company||"",phone:value.phone||"",email:value.email||"",address:value.address||"",notes:value.notes||""});
    setError("");setShowForm(true);
  }

  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      const editing=isContacts&&Boolean(editingContactId);
      const response=await fetch(editing?"/api/contacts/"+editingContactId:isContacts?"/api/contacts":"/api/locations",{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(isContacts?contact:location)});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error==="duplicate_location_code"?"That location code is already in use.":body.error||"Unable to save record.");
      setShowForm(false);setNotice(isContacts?(editing?"Contact details updated.":"Contact added to your private register."):"Storage location added.");
      setEditingContactId("");
      setContact({contactType:"supplier",name:"",company:"",phone:"",email:"",address:"",notes:""});
      setLocation({code:"",name:"",locationType:"safe",isSecure:true,notes:""});
      await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to save record.");}
    finally {setSaving(false);}
  }

  const count=isContacts?contacts.length:locations.length;
  return <main className="register-page">
    <div className="register-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Private owner register</span></div>
    <header className="register-heading"><div className="register-icon">{isContacts?<UserRound size={23}/>:<Vault size={23}/>}</div><div><span className="eyebrow">{isContacts?"BUSINESS REFERENCE":"STOCK CONTROL"}</span><h1>{isContacts?"Trade contacts":"Storage locations"}</h1><p>{isContacts?"Keep suppliers, customers, consignors, cutters and laboratories in one place.":"Map your safes, vaults, cabinets, trays and off-site holdings."}</p></div><div className="register-heading-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>{setEditingContactId("");setContact({contactType:"supplier",name:"",company:"",phone:"",email:"",address:"",notes:""});setShowForm(true);}}><Plus size={16}/> {isContacts?"Add contact":"Add location"}</button></div></header>
    <div className="register-summary"><div><span>REGISTERED {isContacts?"CONTACTS":"LOCATIONS"}</span><strong>{count.toLocaleString("en-LK")}</strong></div><div><span>ACCESS</span><strong>Owner only</strong></div><div><span>WORKSPACE</span><strong>Disanayake Gem Studio · Sri Lanka</strong></div></div>
    {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error register-error">{error}</div>}
    <section className="register-panel"><div className="register-tools"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={isContacts?"Search name, company, phone…":"Search code, location, notes…"}/></div><div className="filter-control"><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter register"><option value="all">All types</option>{(isContacts?contactTypes:locationTypes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div><span className="record-count">{count} RECORDS</span></div>
      {loading?<div className="table-state"><span className="loader"/> Loading private register…</div>:isContacts?shownContacts.length===0?<div className="dossier-empty"><UserRound size={25}/><h3>{count===0?"Your contact register is empty":"No matching contacts"}</h3><p>Add the people and businesses you work with across the gem trade.</p><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={15}/> Add contact</button></div>:
      <div className="register-list">{shownContacts.map(c=><article key={c.id} className="register-record"><div className="register-record-icon"><Building2 size={18}/></div><div className="register-record-main"><strong><Link href={`/contacts/${c.id}`}>{c.name}</Link></strong><span>{c.company||cap(c.contactType)}</span>{c.address&&<small>{c.address}</small>}</div><div className="register-record-contact">{c.phone&&<span>{c.phone}</span>}{c.email&&<span>{c.email}</span>}</div><span className="register-type-pill">{cap(c.contactType)}</span><Link href={`/contacts/${c.id}`} className="order-action"><BookOpen size={13}/> Ledger</Link><button type="button" className="order-action" onClick={()=>editContact(c)} aria-label={"Edit "+c.name}><Pencil size={13}/> Edit</button></article>)}</div>:
      shownLocations.length===0?<div className="dossier-empty"><MapPin size={25}/><h3>{count===0?"No storage locations yet":"No matching locations"}</h3><p>Set up the storage hierarchy you use for gemstones and jewellery.</p><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={15}/> Add location</button></div>:
      <div className="register-location-grid">{shownLocations.map(l=><article className="register-location-card" key={l.id}><div className="register-location-icon">{l.isSecure?<Vault size={18}/>:<MapPin size={18}/>}</div><div className="register-location-main"><span>{l.code}</span><strong>{l.name}</strong><small>{cap(l.locationType)}</small></div>{l.isSecure&&<span className="register-secure-pill"><ShieldCheck size={12}/> Secure</span>}{l.notes&&<p>{l.notes}</p>}</article>)}</div>}
    </section>
    <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · {isContacts?"CONTACT REGISTER":"LOCATION REGISTER"}</span><span>Only available in your owner workspace</span></footer>
    {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="item-modal register-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">{isContacts?"BUSINESS REFERENCE":"STOCK CONTROL"}</span><h2>{isContacts?(editingContactId?"Edit trade contact":"Add a trade contact"):"Add a storage location"}</h2><p>{isContacts?(editingContactId?"Update contact details used by purchases, sales and customer orders.":"Store a supplier, customer, cutter, lab or other trade contact."):"Create a labelled location for your stones and jewellery."}</p></div><button className="icon-button" onClick={()=>setShowForm(false)}>×</button></div>
      <form className="item-form" onSubmit={save}><div className="form-grid">
        {isContacts?<>
          <label>Contact type<select value={contact.contactType} onChange={e=>setContact({...contact,contactType:e.target.value})}>{contactTypes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label>Name *<input required value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label>
          <label>Company<input value={contact.company} onChange={e=>setContact({...contact,company:e.target.value})}/></label>
          <label>Phone<input value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})}/></label>
          <label>Email<input type="email" value={contact.email} onChange={e=>setContact({...contact,email:e.target.value})}/></label>
          <label className="full-field">Address<input value={contact.address} onChange={e=>setContact({...contact,address:e.target.value})}/></label>
          <label className="full-field">Notes<textarea rows={3} value={contact.notes} onChange={e=>setContact({...contact,notes:e.target.value})}/></label>
        </>:<>
          <label>Location code *<input required value={location.code} onChange={e=>setLocation({...location,code:e.target.value})} placeholder="e.g. SAFE-A"/></label>
          <label>Location name *<input required value={location.name} onChange={e=>setLocation({...location,name:e.target.value})} placeholder="e.g. Main safe"/></label>
          <label>Location type<select value={location.locationType} onChange={e=>setLocation({...location,locationType:e.target.value})}>{locationTypes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label className="register-secure-check"><input type="checkbox" checked={location.isSecure} onChange={e=>setLocation({...location,isSecure:e.target.checked})}/> Secure storage location</label>
          <label className="full-field">Notes<textarea rows={3} value={location.notes} onChange={e=>setLocation({...location,notes:e.target.value})}/></label>
        </>}
      </div>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":isContacts&&editingContactId?"Save contact changes":"Save record"}</button></div></form>
    </section></div>}
  </main>;
}
