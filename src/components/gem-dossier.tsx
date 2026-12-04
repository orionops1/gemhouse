"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList, Gem, History, Pencil, Plus, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import {businessDate} from "@/lib/dates";

type Item = {
  id:string;sku:string;name:string;itemType:string;gemstoneSpecies:string|null;variety:string|null;colour:string|null;
  weightCt:string|null;quantity:number;unit:string;ownershipType:string;ownerName:string|null;location:string|null;
  purchaseCostLkr:string|null;askingPriceLkr:string|null;status:string;notes:string|null;form:string|null;
  origin:string|null;originEvidence:string|null;transparency:string|null;clarityGrade:string|null;cutShape:string|null;
  cutStyle:string|null;cutQuality:string|null;lengthMm:string|null;widthMm:string|null;depthMm:string|null;
  refractiveIndex:string|null;specificGravity:string|null;fluorescence:string|null;pleochroism:string|null;
  treatment:string|null;certificateLab:string|null;certificateNumber:string|null;certificateDate:string|null;
  certificateStatus:string|null;microscopeNotes:string|null;spectroscopeNotes:string|null;barcode:string|null;acquiredAt:string|null;
  jewelleryType:string|null;metalType:string|null;metalPurity:string|null;grossWeightG:string|null;metalWeightG:string|null;
  ringSize:string|null;settingStyle:string|null;hallmark:string|null;
};
type MountedStone = {id:string;stoneItemId:string|null;stoneName:string;species:string|null;variety:string|null;colour:string|null;weightCt:string|null;quantity:number;role:string;notes:string|null};
type LinkedCertificate = {id:string;certificateNumber:string;issueDate:string;identification:string;weightCt:string|null;dimensionsMm:string|null;refractiveIndex:string|null};
type Test = {id:string;testedAt:string;instrument:string;method:string|null;reading:string|null;observation:string;interpretation:string|null;confidence:string|null;reportReference:string|null;notes:string|null};
type Valuation = {id:string;valuationDate:string;basis:string;currency:string;amount:string;method:string|null;confidence:string|null;valuer:string|null;notes:string|null};
type Job = {id:string;jobNumber:string;jobType:string;status:string;startedAt:string|null;completedAt:string|null;inputWeightCt:string|null;outputWeightCt:string|null;yieldPercent:string|null;temperatureC:string|null;durationHours:string|null;costLkr:string|null;currency:string;treatmentDetails:string|null;notes:string|null;outputs?:{itemId:string;sku:string;name:string;outputWeightCt:string|null;quantity:number;notes:string|null}[]};
type AvailableItem = {id:string;sku:string;name:string;itemType:string;status:string;weightCt:string|null;quantity:number};
type ServiceContact = {id:string;name:string;company:string|null;contactType:string};
type Movement = {id:string;movementType:string;quantityChange:number;fromLocation:string|null;toLocation:string|null;reference:string|null;notes:string|null;createdAt:string};
type Dossier = {item:Item;tests:Test[];valuations:Valuation[];processingJobs:Job[];attachments:{id:string;fileName:string;fileUrl:string;mimeType:string|null;attachmentType:string;caption:string|null}[];movements:Movement[];mountedStones?:MountedStone[];certificates?:LinkedCertificate[]};
type Tab = "Details" | "Gemology" | "Valuations" | "Processing" | "History" | "Files";
const money = (value:string|number|null|undefined,currency="LKR") => value==null||value===""?"—":new Intl.NumberFormat("en-LK",{style:"currency",currency,maximumFractionDigits:2}).format(Number(value));
const dateLabel = (value:string|null|undefined) => value?new Date(value).toLocaleDateString("en-LK",{year:"numeric",month:"short",day:"numeric"}):"—";
const label = (value:string|null|undefined) => value?.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase()) || "—";

export function GemDossier({id}:{id:string}) {
  const [data,setData]=useState<Dossier|null>(null);
  const [tab,setTab]=useState<Tab>("Details");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [saving,setSaving]=useState(false);
  const [showEdit,setShowEdit]=useState(false);
  const [showTest,setShowTest]=useState(false);
  const [showValuation,setShowValuation]=useState(false);
  const [showJob,setShowJob]=useState(false);
  const [showMountStone,setShowMountStone]=useState(false);
  const [mountForm,setMountForm]=useState({stoneItemId:"",stoneName:"",species:"",variety:"",colour:"",weightCt:"",quantity:"1",role:"center",notes:""});
  const [uploadFile,setUploadFile]=useState<File|null>(null);
  const [availableItems,setAvailableItems]=useState<AvailableItem[]>([]);
  const [serviceContacts,setServiceContacts]=useState<ServiceContact[]>([]);
  const [jobOutputs,setJobOutputs]=useState<{itemId:string;outputWeightCt:string;quantity:string;notes:string}[]>([]);
  const [uploadCaption,setUploadCaption]=useState("");
  const [uploadType,setUploadType]=useState("photo");
  const [edit,setEdit]=useState<Record<string,string>>({});
  const [test,setTest]=useState({instrument:"refractometer",method:"",reading:"",observation:"",interpretation:"",confidence:"medium",reportReference:"",notes:""});
  const [valuation,setValuation]=useState({valuationDate:businessDate(),basis:"market",currency:"LKR",amount:"",method:"",confidence:"medium",notes:""});
  const [job,setJob]=useState({jobNumber:"",jobType:"cutting",serviceContactId:"",status:"planned",startedAt:businessDate(),inputWeightCt:"",outputWeightCt:"",temperatureC:"",durationHours:"",costLkr:"",currency:"LKR",treatmentDetails:"",notes:""});

  async function refresh() {
    setLoading(true);setError("");
    try {
      const response=await fetch(`/api/inventory/${id}`,{cache:"no-store"});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error==="unauthorized"?"Please sign in to view this gem dossier.":body.error||"Unable to load this gem dossier.");
      setData(body);
      const item=body.item as Item;
      setEdit({name:item.name,form:item.form||"",origin:item.origin||"",originEvidence:item.originEvidence||"",transparency:item.transparency||"",
        clarityGrade:item.clarityGrade||"",cutShape:item.cutShape||"",cutStyle:item.cutStyle||"",cutQuality:item.cutQuality||"",
        lengthMm:item.lengthMm||"",widthMm:item.widthMm||"",depthMm:item.depthMm||"",refractiveIndex:item.refractiveIndex||"",
        specificGravity:item.specificGravity||"",fluorescence:item.fluorescence||"",pleochroism:item.pleochroism||"",
        treatment:item.treatment||"",certificateLab:item.certificateLab||"",certificateNumber:item.certificateNumber||"",
        certificateDate:item.certificateDate||"",certificateStatus:item.certificateStatus||"",microscopeNotes:item.microscopeNotes||"",
        spectroscopeNotes:item.spectroscopeNotes||"",location:item.location||"",notes:item.notes||"",
        jewelleryType:item.jewelleryType||"",metalType:item.metalType||"",metalPurity:item.metalPurity||"",
        grossWeightG:item.grossWeightG||"",metalWeightG:item.metalWeightG||"",ringSize:item.ringSize||"",
        settingStyle:item.settingStyle||"",hallmark:item.hallmark||""});
    } catch(e) { setError(e instanceof Error?e.message:"Unable to load this gem dossier."); }
    finally { setLoading(false); }
  }
  useEffect(()=>{void refresh();},[id]);
  useEffect(()=>{let active=true;fetch("/api/contacts",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(body=>{if(active&&body?.contacts)setServiceContacts(body.contacts as ServiceContact[]);}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;fetch("/api/inventory?limit=1000",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(body=>{if(active&&body?.items)setAvailableItems((body.items as AvailableItem[]).filter(item=>item.id!==id&&item.itemType==="gemstone"&&item.status==="in_stock"));}).catch(()=>{});return()=>{active=false;};},[id]);

  async function submit(url:string,body:unknown,close:()=>void) {
    setSaving(true);setNotice("");setError("");
    try {
      const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error==="duplicate_job_number"?"That job number already exists.":result.error==="item_not_found"||result.error==="stone_not_found"?"The linked inventory item could not be found.":result.error==="stone_already_mounted"?"This gemstone is already mounted in another jewellery record.":result.error==="stone_not_available_for_mounting"?"Choose a gemstone that is currently in available stock.":result.error==="not_a_jewellery_item"?"Mounted stones can only be recorded on a jewellery inventory item.":result.error||"Unable to save this record.");
      close();setNotice("Record saved.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to save this record.");}
    finally {setSaving(false);}
  }
  async function uploadAttachment(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!uploadFile)return;
    setSaving(true);setError("");setNotice("");
    try {
      const form=new FormData();form.set("itemId",id);form.set("file",uploadFile);form.set("caption",uploadCaption);form.set("attachmentType",uploadType);
      const response=await fetch("/api/attachments",{method:"POST",body:form});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error==="file_too_large"?"File is larger than the 4 MB upload limit.":result.error==="unsupported_file_type"?"Use a JPG, PNG, WebP, AVIF or PDF file.":result.error||"Unable to upload the file.");
      setUploadFile(null);setUploadCaption("");setNotice("Private file uploaded.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to upload the file.");}
    finally {setSaving(false);}
  }
  async function deleteAttachment(fileId:string) {
    if(!window.confirm("Permanently delete this private file?"))return;
    setError("");setNotice("");
    try {const response=await fetch("/api/attachments/"+fileId,{method:"DELETE"});const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to delete file.");setNotice("File deleted.");await refresh();}
    catch(e){setError(e instanceof Error?e.message:"Unable to delete file.");}
  }
  async function changeJobStatus(jobId:string,status:"in_progress"|"awaiting_return"|"completed"|"cancelled") {
    setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch("/api/processing-jobs/"+jobId,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error==="processing_job_already_closed"?"This processing job is already closed.":result.error||"Unable to update processing status.");
      setNotice("Processing status updated; stock custody was reconciled.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to update processing status.");}
    finally {setSaving(false);}
  }
  async function saveEdit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch(`/api/inventory/${id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(edit)});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Unable to update this gem.");
      setShowEdit(false);setNotice("Gem details updated.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to update this gem.");}
    finally {setSaving(false);}
  }
  async function archiveItem() {
    if(!window.confirm("Archive this inventory record? It will be removed from active stock totals while preserving its history.")) return;
    setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch(`/api/inventory/${id}`,{method:"DELETE"});
      const result=await response.json();
      if(!response.ok) throw new Error(
        result.error==="item_in_processing"?"Complete or cancel the active processing job before archiving this item.":
        result.error==="item_is_mounted_component"?"Unmount this gemstone from its jewellery item before archiving it.":
        result.error==="item_has_mounted_stones"?"Unmount the linked gemstones from this jewellery item before archiving it.":
        result.error||"Unable to archive this item."
      );
      setNotice("Item archived.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to archive this item.");}
    finally {setSaving(false);}
  }
  async function unmountStone(stoneId:string) {
    const mounted=data?.mountedStones?.find(stone=>stone.id===stoneId);
    if(!window.confirm(mounted?.stoneItemId
      ?"Remove this mounted stone and release its linked inventory gemstone back to available stock?"
      :"Remove this manually recorded mounted-stone detail?")) return;
    setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch(`/api/inventory/${id}/stones?stoneId=${stoneId}`,{method:"DELETE"});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Unable to remove stone.");
      setNotice(result.inventoryReleased?"Mounted stone removed and linked gemstone returned to available stock.":"Mounted stone detail removed.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to remove stone.");}
    finally {setSaving(false);}
  }

  if(loading) return <div className="dossier-loading"><span className="loader"/> Loading gem dossier…</div>;
  if(error&&!data) return <main className="dossier-wrap"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Back to Gemhouse</Link><div className="dossier-error"><ShieldCheck size={22}/><h2>Unable to open this record</h2><p>{error}</p><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Try again</button></div></main>;
  if(!data) return null;
  const item=data.item;
  const tabs:Tab[]=["Details","Gemology","Valuations","Processing","History","Files"];
  const updateEdit=(key:string,value:string)=>setEdit(s=>({...s,[key]:value}));
  const field=(title:string,value:string|null|undefined)=> <div className="dossier-field" key={title}><span>{title}</span><strong>{value||"—"}</strong></div>;
  const testName:Record<string,string>={refractometer:"Refractometer",polariscope:"Polariscope",dichroscope:"Dichroscope",spectroscope:"Spectroscope",microscope:"Microscope",chelsea_filter:"Chelsea filter",uv_lamp:"UV lamp",hydrostatic_balance:"Hydrostatic balance",loupe:"Loupe",other:"Other"};

  return <main className="dossier-wrap">
    <div className="dossier-topline"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Gemhouse</Link><span className="dossier-private"><ShieldCheck size={14}/> Private owner record</span></div>
    <header className="dossier-header">
      <div className="dossier-stone-mark"><Gem size={27}/></div>
      <div className="dossier-title"><span className="eyebrow">GEM SPECIMEN DOSSIER · {item.sku}</span><h1>{item.name}</h1><p>{[item.gemstoneSpecies,item.variety,item.colour].filter(Boolean).join(" · ")||"Gemstone record"} <span>·</span> {label(item.form||item.itemType)}</p></div>
      <div className="dossier-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><Link href={`/certificates?itemId=${item.id}`} className="secondary-button"><ClipboardList size={15}/> Issue certificate</Link>{item.status!=="archived"&&item.status!=="in_processing"&&<button className="secondary-button" disabled={saving} onClick={()=>void archiveItem()}>Archive</button>}<button className="primary-button" onClick={()=>setShowEdit(true)}><Pencil size={15}/> Edit details</button></div>
    </header>
    <div className="dossier-summary">
      <div><span>Weight</span><strong>{item.weightCt?Number(item.weightCt).toFixed(3)+" ct":"—"}</strong></div>
      <div><span>Ownership</span><strong>{label(item.ownershipType)}</strong></div>
      <div><span>Storage location</span><strong>{item.location||"Not assigned"}</strong></div>
      <div><span>Current status</span><strong>{label(item.status)}</strong></div>
    </div>
    {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}
    {error&&<div className="form-error dossier-form-error">{error}</div>}
    <nav className="dossier-tabs" aria-label="Gem dossier sections">
      {tabs.map(t=><button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t==="Details"?<Gem size={15}/>:t==="Gemology"?<Sparkles size={15}/>:t==="Valuations"?<ClipboardList size={15}/>:t==="Processing"?<Plus size={15}/>:t==="History"?<History size={15}/>:<ClipboardList size={15}/>} {t}</button>)}
    </nav>

    {tab==="Details"&&<div className="dossier-grid">
      <section className="dossier-card dossier-card-wide"><div className="dossier-card-title"><div><h2>Identification and physical properties</h2><p>Recorded observations and physical characteristics</p></div></div><div className="dossier-fields">
        {field("Species",item.gemstoneSpecies)}{field("Variety",item.variety)}{field("Colour",item.colour)}
        {field("Form",label(item.form))}{field("Transparency",label(item.transparency))}{field("Clarity",item.clarityGrade)}
        {field("Cut shape",item.cutShape)}{field("Cut style",item.cutStyle)}{field("Cut quality",item.cutQuality)}
        {field("Length",item.lengthMm?item.lengthMm+" mm":null)}{field("Width",item.widthMm?item.widthMm+" mm":null)}{field("Depth",item.depthMm?item.depthMm+" mm":null)}
        {field("Refractive index",item.refractiveIndex)}{field("Specific gravity",item.specificGravity)}{field("Fluorescence",item.fluorescence)}
        {field("Pleochroism",item.pleochroism)}{field("Treatment",item.treatment)}{field("Acquired",dateLabel(item.acquiredAt))}
      </div></section>
      <section className="dossier-card"><div className="dossier-card-title"><div><h2>Origin and ownership</h2><p>Provenance notes are not a laboratory conclusion</p></div></div><div className="dossier-stack">
        {field("Recorded origin",item.origin)}{field("Origin evidence",item.originEvidence)}{field("Ownership",label(item.ownershipType))}{field("Owner / consignor",item.ownerName)}{field("Location",item.location)}{field("Quantity",String(item.quantity)+" "+item.unit)}
      </div></section>
      <section className="dossier-card"><div className="dossier-card-title"><div><h2>Certificate reference</h2><p>External report & issued certificates</p></div><Link href={`/certificates?itemId=${item.id}`} className="secondary-button"><Plus size={14}/> Issue</Link></div><div className="dossier-stack">
        {field("Laboratory",item.certificateLab)}{field("Certificate number",item.certificateNumber)}{field("Certificate date",dateLabel(item.certificateDate))}{field("Status",label(item.certificateStatus))}
        {data.certificates&&data.certificates.length>0&&<div className="dossier-linked-outputs"><b>Issued Gemhouse certificates</b>{data.certificates.map(c=><Link key={c.id} href={`/certificates?certId=${c.id}`}>{c.certificateNumber} · {c.identification}{c.weightCt?" · "+c.weightCt+" ct":""}</Link>)}</div>}
      </div></section>
      {item.itemType==="jewellery"&&<section className="dossier-card dossier-card-wide">
        <div className="dossier-card-title"><div><h2>Jewellery specifications & mounted stones</h2><p>Metalwork details and gemstones set into this piece</p></div><button type="button" className="primary-button" onClick={()=>{setMountForm({stoneItemId:"",stoneName:"",species:"",variety:"",colour:"",weightCt:"",quantity:"1",role:"center",notes:""});setShowMountStone(true);}}><Plus size={14}/> Mount stone</button></div>
        <div className="dossier-fields" style={{marginBottom:16}}>
          {field("Jewellery type",label(item.jewelleryType))}{field("Metal",label(item.metalType))}{field("Purity",item.metalPurity)}
          {field("Gross weight",item.grossWeightG?item.grossWeightG+" g":null)}{field("Net metal weight",item.metalWeightG?item.metalWeightG+" g":null)}
          {field("Ring size / length",item.ringSize)}{field("Setting style",item.settingStyle)}{field("Hallmark",item.hallmark)}
        </div>
        {data.mountedStones&&data.mountedStones.length>0?<div className="dossier-table-wrap"><table className="dossier-table"><thead><tr><th>ROLE</th><th>STONE</th><th>SPECIES / VARIETY</th><th>COLOUR</th><th>WEIGHT</th><th>QTY</th><th>ACTION</th></tr></thead><tbody>
          {data.mountedStones.map(s=><tr key={s.id}><td>{label(s.role)}</td><td>{s.stoneItemId?<Link href={`/inventory/${s.stoneItemId}`} className="commerce-document-open">{s.stoneName}</Link>:<strong>{s.stoneName}</strong>}</td><td>{[s.species,s.variety].filter(Boolean).join(" · ")||"—"}</td><td>{s.colour||"—"}</td><td>{s.weightCt?s.weightCt+" ct":"—"}</td><td>{s.quantity}</td><td><button type="button" className="commerce-remove" disabled={saving} onClick={()=>void unmountStone(s.id)}>Remove</button></td></tr>)}
        </tbody></table></div>:<p className="dossier-notes">No mounted gemstones recorded on this jewellery piece yet.</p>}
      </section>}
      <section className="dossier-card"><div className="dossier-card-title"><div><h2>Commercial record</h2><p>Amounts recorded against this item</p></div></div><div className="dossier-stack">
        {field("Acquisition cost",money(item.purchaseCostLkr))}{field("Asking price",money(item.askingPriceLkr))}{field("Barcode",item.barcode)}{field("SKU / reference",item.sku)}
      </div></section>
      <section className="dossier-card"><div className="dossier-card-title"><div><h2>Owner's notes</h2><p>Private working observations</p></div></div><p className="dossier-notes">{item.notes||"No general notes recorded yet."}</p></section>
      <section className="dossier-card"><div className="dossier-card-title"><div><h2>Instrument notes</h2><p>Keep raw observations separate from interpretations</p></div></div><div className="dossier-stack">
        {field("Microscope",item.microscopeNotes)}{field("Spectroscope",item.spectroscopeNotes)}
      </div></section>
    </div>}

    {tab==="Gemology"&&<section className="dossier-card">
      <div className="dossier-card-title"><div><h2>Gemology notebook</h2><p>Record instrument, method, reading and interpretation as separate fields</p></div><button className="primary-button" onClick={()=>setShowTest(true)}><Plus size={15}/> Add test record</button></div>
      {data.tests.length===0?<div className="dossier-empty"><Sparkles size={25}/><h3>No observations recorded</h3><p>Use this notebook for your own tests. Observations here are not a substitute for an independent laboratory report.</p><button className="secondary-button" onClick={()=>setShowTest(true)}>Record first observation</button></div>:
      <div className="dossier-timeline">{data.tests.map(t=><article key={t.id} className="dossier-entry"><div className="dossier-entry-head"><strong>{testName[t.instrument]||label(t.instrument)}</strong><time>{dateLabel(t.testedAt)}</time></div>{t.method&&<p><b>Method:</b> {t.method}</p>}{t.reading&&<p><b>Reading:</b> {t.reading}</p>}<p><b>Observation:</b> {t.observation}</p>{t.interpretation&&<p><b>Interpretation:</b> {t.interpretation}</p>}<div className="dossier-entry-meta">{t.confidence&&<span>Confidence: {label(t.confidence)}</span>}{t.reportReference&&<span>Reference: {t.reportReference}</span>}</div>{t.notes&&<p className="dossier-notes">{t.notes}</p>}</article>)}</div>}
    </section>}

    {tab==="Valuations"&&<section className="dossier-card">
      <div className="dossier-card-title"><div><h2>Valuation history</h2><p>Keep market, resale, wholesale and insurance estimates dated and comparable</p></div><button className="primary-button" onClick={()=>setShowValuation(true)}><Plus size={15}/> Add valuation</button></div>
      {data.valuations.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>No valuations recorded</h3><p>Build a dated value history rather than overwriting one current estimate.</p><button className="secondary-button" onClick={()=>setShowValuation(true)}>Record valuation</button></div>:
      <div className="dossier-table-wrap"><table className="dossier-table"><thead><tr><th>DATE</th><th>BASIS</th><th>VALUE</th><th>METHOD</th><th>CONFIDENCE</th></tr></thead><tbody>{data.valuations.map(v=><tr key={v.id}><td>{dateLabel(v.valuationDate)}</td><td>{label(v.basis)}</td><td className="dossier-money">{money(v.amount,v.currency)}</td><td>{v.method||"—"}</td><td>{label(v.confidence)}</td></tr>)}</tbody></table></div>}
    </section>}

    {tab==="Processing"&&<section className="dossier-card">
      <div className="dossier-card-title"><div><h2>Cutting and treatment history</h2><p>Track rough-to-cut weight, yield, service costs and treatment details</p></div><button className="primary-button" onClick={()=>{setJobOutputs([{itemId:"",outputWeightCt:"",quantity:"1",notes:""}]);setShowJob(true);}}><Plus size={15}/> Add job</button></div>
      {data.processingJobs.length===0?<div className="dossier-empty"><Gem size={25}/><h3>No processing jobs recorded</h3><p>Record cutting, heat-treatment, re-polishing and repair work against this specimen.</p><button className="secondary-button" onClick={()=>{setJobOutputs([{itemId:"",outputWeightCt:"",quantity:"1",notes:""}]);setShowJob(true);}}>Start a processing record</button></div>:
      <div className="dossier-timeline">{data.processingJobs.map(j=><article key={j.id} className="dossier-entry"><div className="dossier-entry-head"><strong>{j.jobNumber} · {label(j.jobType)}</strong><time>{label(j.status)}</time></div><div className="dossier-job-metrics">{field("Input",j.inputWeightCt?j.inputWeightCt+" ct":null)}{field("Output",j.outputWeightCt?j.outputWeightCt+" ct":null)}{field("Yield",j.yieldPercent?j.yieldPercent+"%":null)}{field("Cost",money(j.costLkr,j.currency))}</div>{j.outputs&&j.outputs.length>0&&<div className="dossier-linked-outputs"><b>Result stones</b>{j.outputs.map(output=><a key={output.itemId} href={"/inventory/"+output.itemId}>{output.name} · {output.sku}{output.outputWeightCt?" · "+output.outputWeightCt+" ct":""}</a>)}</div>}{j.temperatureC&&<p><b>Temperature:</b> {j.temperatureC} °C</p>}{j.treatmentDetails&&<p>{j.treatmentDetails}</p>}{j.notes&&<p className="dossier-notes">{j.notes}</p>}
        {!["completed","cancelled"].includes(j.status)&&<div className="dossier-job-actions">
          {j.status==="planned"&&<button type="button" className="secondary-button" disabled={saving} onClick={()=>void changeJobStatus(j.id,"in_progress")}>Start processing</button>}
          {j.status==="in_progress"&&<button type="button" className="secondary-button" disabled={saving} onClick={()=>void changeJobStatus(j.id,"awaiting_return")}>Awaiting return</button>}
          {["in_progress","awaiting_return"].includes(j.status)&&<button type="button" className="primary-button" disabled={saving} onClick={()=>void changeJobStatus(j.id,"completed")}>Mark returned & complete</button>}
          <button type="button" className="dossier-job-cancel" disabled={saving} onClick={()=>void changeJobStatus(j.id,"cancelled")}>Cancel job</button>
        </div>}</article>)}</div>}
    </section>}

    {tab==="History"&&<section className="dossier-card"><div className="dossier-card-title"><div><h2>Stock custody and movement</h2><p>Receipts, transfers, reservations and adjustments</p></div></div>
      {data.movements.length===0?<div className="dossier-empty"><History size={25}/><h3>No stock movement records</h3><p>The opening balance and future stock transfers will appear here.</p></div>:<div className="dossier-timeline">{data.movements.map(m=><article className="dossier-entry" key={m.id}><div className="dossier-entry-head"><strong>{label(m.movementType)}</strong><time>{dateLabel(m.createdAt)}</time></div><p><b>Quantity change:</b> {m.quantityChange>0?"+":""}{m.quantityChange}</p><p><b>From:</b> {m.fromLocation||"—"} <b>To:</b> {m.toLocation||"—"}</p>{m.reference&&<p><b>Reference:</b> {m.reference}</p>}{m.notes&&<p>{m.notes}</p>}</article>)}</div>}
    </section>}

    {tab==="Files"&&<section className="dossier-card">
      <div className="dossier-card-title"><div><h2>Private photographs and documents</h2><p>Identification photographs, microscope images, certificates, invoices and reports</p></div><span className="dossier-private"><ShieldCheck size={13}/> PRIVATE FILES</span></div>
      <form className="dossier-upload-form" onSubmit={uploadAttachment}>
        <div className="dossier-upload-row"><label className="dossier-file-picker">Choose file<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,application/pdf" onChange={e=>setUploadFile(e.target.files?.[0]??null)}/></label><span className="dossier-file-name">{uploadFile?uploadFile.name:"No file selected"}</span></div>
        <div className="dossier-upload-fields"><label>File type<select value={uploadType} onChange={e=>setUploadType(e.target.value)}><option value="photo">Gem photograph</option><option value="microscope_image">Microscope image</option><option value="certificate">Laboratory certificate</option><option value="invoice">Invoice</option><option value="receipt">Receipt</option><option value="report">Report</option><option value="other">Other</option></select></label><label>Caption<input value={uploadCaption} onChange={e=>setUploadCaption(e.target.value)} placeholder="Optional description"/></label><button className="primary-button" type="submit" disabled={!uploadFile||saving}>{saving?"Uploading…":"Upload privately"}</button></div>
        <p className="dossier-upload-hint">JPG, PNG, WebP, AVIF or PDF · Maximum 4 MB per file</p>
      </form>
      {data.attachments.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>No files attached</h3><p>Files are stored privately and are served only after your owner session is verified.</p></div>:<div className="dossier-files-grid">{data.attachments.map(file=><article key={file.id} className="dossier-file-card">
        {file.mimeType?.startsWith("image/")?<a href={"/api/attachments/"+file.id} target="_blank" rel="noreferrer" className="dossier-file-image"><img src={"/api/attachments/"+file.id} alt={file.caption||file.fileName}/></a>:<a href={"/api/attachments/"+file.id} target="_blank" rel="noreferrer" className="dossier-file-document"><ClipboardList size={25}/><span>PDF DOCUMENT</span></a>}
        <div className="dossier-file-meta"><strong>{file.fileName}</strong><span>{label(file.attachmentType)}{file.caption? " · "+file.caption:""}</span><button type="button" className="dossier-file-delete" onClick={()=>void deleteAttachment(file.id)}>Delete file</button></div>
      </article>)}</div>}
    </section>}
    <footer className="dossier-footer"><span>GEMHOUSE · PRIVATE GEM DOSSIER</span><span>Data saved in your private workspace</span></footer>

    {showMountStone&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowMountStone(false);}}><section className="item-modal dossier-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">JEWELLERY MOUNTING</span><h2>Mount gemstone to {item.sku}</h2><p>Link an existing gemstone from inventory or record stone details manually.</p></div><button className="icon-button" onClick={()=>setShowMountStone(false)}>×</button></div><form className="item-form" onSubmit={e=>{e.preventDefault();void submit(`/api/inventory/${id}/stones`,{...mountForm,stoneItemId:mountForm.stoneItemId||undefined,weightCt:mountForm.weightCt?Number(mountForm.weightCt):undefined,quantity:Number(mountForm.quantity)},()=>setShowMountStone(false));}}><div className="form-grid">
      <label className="full-field">Link inventory stone (optional)<select value={mountForm.stoneItemId} onChange={e=>{const sid=e.target.value;const found=availableItems.find(a=>a.id===sid);setMountForm({...mountForm,stoneItemId:sid,stoneName:found?found.name:mountForm.stoneName,weightCt:found?.weightCt||mountForm.weightCt});}}><option value="">Enter stone manually</option>{availableItems.map(a=><option key={a.id} value={a.id}>{a.name} · {a.sku}{a.weightCt?" · "+a.weightCt+" ct":""}</option>)}</select></label>
      <label>Stone name / description *<input required={!mountForm.stoneItemId} value={mountForm.stoneName} onChange={e=>setMountForm({...mountForm,stoneName:e.target.value})} placeholder="e.g. Natural Blue Sapphire"/></label>
      <label>Role<select value={mountForm.role} onChange={e=>setMountForm({...mountForm,role:e.target.value})}><option value="center">Center stone</option><option value="accent">Accent stone</option><option value="side">Side stone</option><option value="other">Other</option></select></label>
      <label>Species<input value={mountForm.species} onChange={e=>setMountForm({...mountForm,species:e.target.value})} placeholder="e.g. Corundum"/></label>
      <label>Variety<input value={mountForm.variety} onChange={e=>setMountForm({...mountForm,variety:e.target.value})} placeholder="e.g. Sapphire"/></label>
      <label>Colour<input value={mountForm.colour} onChange={e=>setMountForm({...mountForm,colour:e.target.value})} placeholder="e.g. Royal Blue"/></label>
      <label>Weight (ct)<input type="number" min="0.001" step="0.001" value={mountForm.weightCt} onChange={e=>setMountForm({...mountForm,weightCt:e.target.value})}/></label>
      <label>Quantity<input type="number" min="1" step="1" required value={mountForm.quantity} onChange={e=>setMountForm({...mountForm,quantity:e.target.value})}/></label>
      {mountForm.stoneItemId&&<p className="full-field dossier-notes">A linked inventory gemstone is automatically reserved while mounted and returned to available stock when unmounted.</p>}
      <label className="full-field">Notes<textarea rows={2} value={mountForm.notes} onChange={e=>setMountForm({...mountForm,notes:e.target.value})}/></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowMountStone(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Mount stone"}</button></div></form></section></div>}

    {showEdit&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowEdit(false);}}><section className="item-modal dossier-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">SPECIMEN RECORD</span><h2>Edit {item.itemType==="jewellery"?"jewellery & stone":"gem"} details</h2><p>Update physical observations, provenance and certificate references.</p></div><button className="icon-button" onClick={()=>setShowEdit(false)}>×</button></div><form className="item-form" onSubmit={saveEdit}><div className="form-grid">
      {(item.itemType==="jewellery"?(["name","jewelleryType","metalType","metalPurity","grossWeightG","metalWeightG","ringSize","settingStyle","hallmark","location"] as const):(["name","form","origin","originEvidence","transparency","clarityGrade","cutShape","cutStyle","cutQuality","lengthMm","widthMm","depthMm","refractiveIndex","specificGravity","fluorescence","pleochroism","treatment","certificateLab","certificateNumber","certificateDate","certificateStatus","location"] as const)).map(key=><label key={key}>{label(key)}<input type={key==="certificateDate"?"date":"text"} value={edit[key]||""} onChange={e=>updateEdit(key,e.target.value)}/></label>)}
      <label className="full-field">Microscope notes<textarea rows={3} value={edit.microscopeNotes||""} onChange={e=>updateEdit("microscopeNotes",e.target.value)}/></label>
      <label className="full-field">Spectroscope notes<textarea rows={3} value={edit.spectroscopeNotes||""} onChange={e=>updateEdit("spectroscopeNotes",e.target.value)}/></label>
      <label className="full-field">General notes<textarea rows={3} value={edit.notes||""} onChange={e=>updateEdit("notes",e.target.value)}/></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowEdit(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save changes"}</button></div></form></section></div>}

    {showTest&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowTest(false);}}><section className="item-modal dossier-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">GEMOLOGY NOTEBOOK</span><h2>Record an observation</h2><p>Record what the instrument shows separately from your interpretation.</p></div><button className="icon-button" onClick={()=>setShowTest(false)}>×</button></div><form className="item-form" onSubmit={e=>{e.preventDefault();void submit("/api/gem-tests",{itemId:id,...test},()=>setShowTest(false));}}><div className="form-grid">
      <label>Instrument<select value={test.instrument} onChange={e=>setTest({...test,instrument:e.target.value})}>{Object.entries(testName).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label>Method<input value={test.method} onChange={e=>setTest({...test,method:e.target.value})} placeholder="e.g. spot reading / immersion"/></label>
      <label>Reading<input value={test.reading} onChange={e=>setTest({...test,reading:e.target.value})} placeholder="e.g. 1.762–1.770"/></label>
      <label>Confidence<select value={test.confidence} onChange={e=>setTest({...test,confidence:e.target.value})}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="inconclusive">Inconclusive</option></select></label>
      <label className="full-field">Observation *<textarea rows={3} required value={test.observation} onChange={e=>setTest({...test,observation:e.target.value})}/></label>
      <label className="full-field">Interpretation<textarea rows={3} value={test.interpretation} onChange={e=>setTest({...test,interpretation:e.target.value})}/></label>
      <label>Report / note reference<input value={test.reportReference} onChange={e=>setTest({...test,reportReference:e.target.value})}/></label>
      <label>Additional notes<input value={test.notes} onChange={e=>setTest({...test,notes:e.target.value})}/></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowTest(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save observation"}</button></div></form></section></div>}

    {showValuation&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowValuation(false);}}><section className="item-modal dossier-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">VALUE HISTORY</span><h2>Record a valuation</h2><p>Store independent estimates by date and valuation basis.</p></div><button className="icon-button" onClick={()=>setShowValuation(false)}>×</button></div><form className="item-form" onSubmit={e=>{e.preventDefault();void submit("/api/valuations",{itemId:id,...valuation,amount:Number(valuation.amount)},()=>setShowValuation(false));}}><div className="form-grid">
      <label>Date<input type="date" required value={valuation.valuationDate} onChange={e=>setValuation({...valuation,valuationDate:e.target.value})}/></label>
      <label>Basis<select value={valuation.basis} onChange={e=>setValuation({...valuation,basis:e.target.value})}><option value="market">Market estimate</option><option value="resale">Resale</option><option value="wholesale">Wholesale</option><option value="insurance">Insurance</option><option value="replacement">Replacement</option><option value="cost">Cost basis</option></select></label>
      <label>Amount *<input type="number" min="0.01" step="0.01" required value={valuation.amount} onChange={e=>setValuation({...valuation,amount:e.target.value})}/></label>
      <label>Currency<select value={valuation.currency} onChange={e=>setValuation({...valuation,currency:e.target.value})}><option>LKR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option></select></label>
      <label>Method<input value={valuation.method} onChange={e=>setValuation({...valuation,method:e.target.value})} placeholder="e.g. comparable market analysis"/></label>
      <label>Confidence<select value={valuation.confidence} onChange={e=>setValuation({...valuation,confidence:e.target.value})}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label className="full-field">Notes<textarea rows={3} value={valuation.notes} onChange={e=>setValuation({...valuation,notes:e.target.value})}/></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowValuation(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save valuation"}</button></div></form></section></div>}

    {showJob&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowJob(false);}}><section className="item-modal dossier-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">WORKSHOP TRACKER</span><h2>New processing job</h2><p>Track weight before and after processing, treatment conditions and cost.</p></div><button className="icon-button" onClick={()=>setShowJob(false)}>×</button></div><form className="item-form" onSubmit={e=>{e.preventDefault();void submit("/api/processing-jobs",{sourceItemId:id,...job,serviceContactId:job.serviceContactId||undefined,inputWeightCt:job.inputWeightCt?Number(job.inputWeightCt):undefined,outputWeightCt:job.outputWeightCt?Number(job.outputWeightCt):undefined,temperatureC:job.temperatureC?Number(job.temperatureC):undefined,durationHours:job.durationHours?Number(job.durationHours):undefined,costLkr:job.costLkr?Number(job.costLkr):undefined,outputs:jobOutputs.filter(o=>o.itemId).map(o=>({itemId:o.itemId,outputWeightCt:o.outputWeightCt?Number(o.outputWeightCt):undefined,quantity:Number(o.quantity),notes:o.notes||undefined}))},()=>setShowJob(false));}}><div className="form-grid">
      <label>Job reference *<input required value={job.jobNumber} onChange={e=>setJob({...job,jobNumber:e.target.value})} placeholder="e.g. CUT-2026-001"/></label>
      <label>Process type<select value={job.jobType} onChange={e=>setJob({...job,jobType:e.target.value})}><option value="cutting">Cutting</option><option value="heat_treatment">Heat treatment</option><option value="repolishing">Re-polishing</option><option value="repair">Repair</option><option value="testing">Testing</option><option value="other">Other</option></select></label>
      <label>Workshop / service provider<select value={job.serviceContactId} onChange={e=>setJob({...job,serviceContactId:e.target.value})}><option value="">Not specified</option>{serviceContacts.filter(contact=>["cutter","heat_treatment","laboratory","valuer","other"].includes(contact.contactType)).map(contact=><option key={contact.id} value={contact.id}>{contact.name}{contact.company?" · "+contact.company:" · "+label(contact.contactType)}</option>)}</select></label>
      <label>Status<select value={job.status} onChange={e=>setJob({...job,status:e.target.value})}><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="awaiting_return">Awaiting return</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
      <label>Started date<input type="date" value={job.startedAt} onChange={e=>setJob({...job,startedAt:e.target.value})}/></label>
      <label>Input weight (ct)<input type="number" min="0" step="0.001" value={job.inputWeightCt} onChange={e=>setJob({...job,inputWeightCt:e.target.value})}/></label>
      <label>Output weight (ct)<input type="number" min="0" step="0.001" value={job.outputWeightCt} onChange={e=>setJob({...job,outputWeightCt:e.target.value})}/></label>
      <label>Temperature (°C)<input type="number" min="0" step="0.1" value={job.temperatureC} onChange={e=>setJob({...job,temperatureC:e.target.value})}/></label>
      <label>Duration (hours)<input type="number" min="0" step="0.25" value={job.durationHours} onChange={e=>setJob({...job,durationHours:e.target.value})}/></label>
      <label>Job cost<input type="number" min="0" step="0.01" value={job.costLkr} onChange={e=>setJob({...job,costLkr:e.target.value})}/></label>
      <label>Currency<select value={job.currency} onChange={e=>setJob({...job,currency:e.target.value})}><option>LKR</option><option>USD</option><option>EUR</option><option>GBP</option><option>AED</option></select></label>
      <div className="full-field dossier-output-editor"><div className="dossier-output-form-head"><strong>Result stones from cutting</strong><button type="button" className="secondary-button" onClick={()=>setJobOutputs(rows=>[...rows,{itemId:"",outputWeightCt:"",quantity:"1",notes:""}])}><Plus size={13}/> Add result</button></div>
        {jobOutputs.length===0&&<p className="dossier-upload-hint">Create the resulting gem records in inventory first, then link them here. One rough stone can produce several output records.</p>}
        {jobOutputs.map((output,index)=><div className="dossier-output-row" key={index}><label>Result item<select value={output.itemId} onChange={e=>setJobOutputs(rows=>rows.map((row,i)=>i===index?{...row,itemId:e.target.value}:row))}><option value="">Select a gem record</option>{availableItems.map(item=><option key={item.id} value={item.id}>{item.name} · {item.sku}</option>)}</select></label><label>Output ct<input type="number" min="0.001" step="0.001" required={job.jobType==="cutting"} value={output.outputWeightCt} onChange={e=>setJobOutputs(rows=>rows.map((row,i)=>i===index?{...row,outputWeightCt:e.target.value}:row))}/></label><label>Qty<input type="number" min="1" step="1" readOnly value={output.quantity} onChange={e=>setJobOutputs(rows=>rows.map((row,i)=>i===index?{...row,quantity:e.target.value}:row))}/></label><button type="button" className="dossier-output-remove" onClick={()=>setJobOutputs(rows=>rows.filter((_,i)=>i!==index))}>Remove</button></div>)}
      </div>
      <label className="full-field">Treatment / workshop details<textarea rows={3} value={job.treatmentDetails} onChange={e=>setJob({...job,treatmentDetails:e.target.value})}/></label>
      <label className="full-field">Notes<textarea rows={3} value={job.notes} onChange={e=>setJob({...job,notes:e.target.value})}/></label>
    </div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowJob(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save job"}</button></div></form></section></div>}
  </main>;
}
