"use client";
import {FormEvent,useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRightLeft,ClipboardList,MapPin,Plus,RefreshCw,Search,ShieldCheck,SlidersHorizontal} from "lucide-react";

type Item={id:string;sku:string;name:string;itemType:string;weightCt:string|null;quantity:number;unit:string;location:string|null;status:string};
type Place={id:string;code:string;name:string;locationType:string;isSecure:boolean};
type Movement={id:string;itemId:string;movementType:string;quantityChange:number;weightChangeCt:string;fromLocation:string|null;toLocation:string|null;reference:string|null;notes:string|null;createdAt:string};
const label=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
export function StockMovementsWorkspace(){
 const [items,setItems]=useState<Item[]>([]),[places,setPlaces]=useState<Place[]>([]),[movements,setMovements]=useState<Movement[]>([]);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[showForm,setShowForm]=useState(false),[movementFilter,setMovementFilter]=useState("all");
 const [action,setAction]=useState("transfer"),[itemId,setItemId]=useState(""),[toLocationId,setToLocationId]=useState("");
 const [quantityChange,setQuantityChange]=useState("0"),[weightChangeCt,setWeightChangeCt]=useState("0"),[reference,setReference]=useState(""),[notes,setNotes]=useState("");
 async function refresh(){
  setLoading(true);setError("");
  try{const [i,l,m]=await Promise.all([fetch("/api/inventory?limit=1000",{cache:"no-store"}),fetch("/api/locations",{cache:"no-store"}),fetch("/api/stock-movements",{cache:"no-store"})]);const [ib,lb,mb]=await Promise.all([i.json(),l.json(),m.json()]);if(!i.ok||!l.ok||!m.ok)throw new Error("Unable to load stock-control records.");setItems(ib.items||[]);setPlaces(lb.locations||[]);setMovements(mb.movements||[]);}
  catch(e){setError(e instanceof Error?e.message:"Unable to load stock-control records.");}finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[]);
 const available=items.filter(i=>["in_stock","reserved","out_of_stock"].includes(i.status));
 const selected=items.find(i=>i.id===itemId);
 const eligibleItems=items.filter(i=>action==="reserve"?i.status==="in_stock":action==="release"?i.status==="reserved":["in_stock","reserved","out_of_stock"].includes(i.status));
 const searchTerm=query.trim().toLowerCase();
 const shown=movements.filter(movement=>{
  const matchesFilter=movementFilter==="all"||movement.movementType===movementFilter;
  if(!matchesFilter)return false;
  if(!searchTerm)return true;
  const movementMatches=[movement.movementType,movement.reference||"",movement.fromLocation||"",movement.toLocation||"",movement.notes||""]
   .some(value=>value.toLowerCase().includes(searchTerm));
  const itemMatches=items.some(item=>item.id===movement.itemId&&[item.name,item.sku]
   .some(value=>value.toLowerCase().includes(searchTerm)));
  return movementMatches||itemMatches;
 });
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setSaving(true);setError("");setNotice("");
  try{const payload=action==="transfer"?{action,itemId,toLocationId,reference:reference||undefined,notes:notes||undefined}:action==="adjustment"?{action,itemId,quantityChange:Number(quantityChange),weightChangeCt:Number(weightChangeCt),reference:reference||undefined,notes}:{action,itemId,reference:reference||undefined,notes:notes||undefined};const r=await fetch("/api/stock-movements",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const b=await r.json();if(!r.ok){const map:Record<string,string>={adjustment_below_zero:"That adjustment would make stock negative.",parcel_weight_must_remain_positive:"A parcel must retain a positive weight. Record a sale to close it out.",destination_location_not_found:"Choose a valid storage location.",same_storage_location:"Choose a different destination location.",weight_adjustment_requires_parcel:"Carat adjustments are only valid for gem parcels.",item_not_adjustable:"Sold or archived items cannot be adjusted.",item_not_reservable:"Only available stock can be reserved.",item_not_reserved:"This item does not have an active reservation."};throw new Error(map[b.error]||b.error||"Unable to save stock movement.");}setShowForm(false);setNotice(action==="transfer"?"Stock location updated.":action==="adjustment"?"Stock adjustment recorded.":action==="reserve"?"Stock reserved.":"Reservation released.");setItemId("");setNotes("");setReference("");await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to save stock movement.");}finally{setSaving(false);}
 }
 return <main className="stock-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Private stock control</span></div>
  <header className="commerce-heading"><div className="commerce-icon"><ArrowRightLeft size={23}/></div><div><span className="eyebrow">CUSTODY & MOVEMENTS</span><h1>Stock movements</h1><p>Track every custody change, stock reservation, location transfer and physical adjustment.</p></div><div className="commerce-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={16}/> New movement</button></div></header>
  <div className="stock-summary"><div><span>ACTIVE ITEM RECORDS</span><strong>{available.length}</strong></div><div><span>STORAGE LOCATIONS</span><strong>{places.length}</strong></div><div><span>MOVEMENT RECORDS</span><strong>{movements.length}</strong></div></div>
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error stock-error">{error}</div>}
  <section className="commerce-panel"><div className="commerce-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search item, location, movement or reference…"/></div><select className="cashbook-filter" value={movementFilter} onChange={e=>setMovementFilter(e.target.value)} aria-label="Filter stock movements"><option value="all">All movement types</option>{["opening_balance","purchase","sale","transfer","ownership_change","archive","adjustment","reserve","release","processing_out","processing_return","processing_completed","processing_output"].map(v=><option key={v} value={v}>{label(v)}</option>)}</select><span className="record-count">{shown.length} MOVEMENTS</span></div>
  {loading?<div className="table-state">Loading movements…</div>:shown.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>No stock movements yet</h3><p>Opening balances, purchase receipts, sales and storage transfers will appear here.</p><button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={15}/> Record a movement</button></div>:<div className="commerce-table-wrap"><table className="commerce-table"><thead><tr><th>DATE</th><th>ITEM</th><th>MOVEMENT</th><th>QUANTITY</th><th>WEIGHT CHANGE</th><th>FROM</th><th>TO</th><th>REFERENCE</th></tr></thead><tbody>{shown.map(m=>{const item=items.find(i=>i.id===m.itemId);return <tr key={m.id}><td>{new Date(m.createdAt).toLocaleDateString("en-LK")}</td><td><strong>{item?.name||"Inventory item"}</strong><small>{item?.sku||m.itemId.slice(0,8)}</small></td><td>{label(m.movementType)}</td><td>{m.quantityChange>0?"+":""}{m.quantityChange}</td><td>{Number(m.weightChangeCt||0)>0?"+":""}{Number(m.weightChangeCt||0).toFixed(3)} ct</td><td>{m.fromLocation||"—"}</td><td>{m.toLocation||"—"}</td><td>{m.reference||"—"}</td></tr>;})}</tbody></table></div>}</section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · STOCK MOVEMENTS</span><span>Every movement is owner-attributed and audit logged</span></footer>
  {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="item-modal register-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">STOCK CONTROL</span><h2>Record a movement</h2><p>Transfers change the current location; adjustments change the recorded stock balance.</p></div><button className="icon-button" onClick={()=>setShowForm(false)}>×</button></div><form className="item-form" onSubmit={save}><div className="form-grid">
   <label>Movement type<select value={action} onChange={e=>{setAction(e.target.value);setItemId("");}}><option value="transfer">Storage transfer</option><option value="reserve">Reserve stock</option><option value="release">Release reservation</option><option value="adjustment">Stock adjustment</option></select></label>
   <label className="full-field">Inventory item<select required value={itemId} onChange={e=>setItemId(e.target.value)}><option value="">Choose a stock record</option>{eligibleItems.map(i=><option key={i.id} value={i.id}>{i.name} · {i.sku} · {i.weightCt?i.weightCt+" ct":i.quantity+" "+i.unit}</option>)}</select></label>
   {action==="transfer"?<label className="full-field">Destination location<select required value={toLocationId} onChange={e=>setToLocationId(e.target.value)}><option value="">Choose a defined location</option>{places.map(p=><option key={p.id} value={p.id}>{p.code} · {p.name}{p.isSecure?" · Secure":""}</option>)}</select></label>:action==="reserve"||action==="release"?<p className="full-field">This changes availability status without changing the gemstone quantity or carat weight.</p>:
   selected?.itemType==="gem_parcel"?<label>Carat weight change (+/-)<input type="number" step="0.001" required value={weightChangeCt} onChange={e=>setWeightChangeCt(e.target.value)}/><small>Use negative for loss or positive for a verified correction.</small></label>:
   <label>Quantity change (+/-)<input type="number" step="1" required value={quantityChange} onChange={e=>setQuantityChange(e.target.value)}/></label>}
   <label>External reference<input value={reference} onChange={e=>setReference(e.target.value)}/></label>
   <label className="full-field">Reason / notes<textarea required={action==="adjustment"} rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder={action==="transfer"?"Optional transfer notes":action==="adjustment"?"Required reason for stock adjustment":"Optional reservation note"}/></label>
  </div>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save movement"}</button></div></form></section></div>}
 </main>;
}
