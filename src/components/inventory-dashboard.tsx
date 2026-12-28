"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import {Activity,ArrowRight,Boxes,Gem,Package,Plus,Search,ShieldCheck,SlidersHorizontal,Sparkles,Users,Wallet,X} from "lucide-react";
import {authClient} from "@/lib/auth-client";

type Item={id:string;sku:string;name:string;itemType:string;gemstoneSpecies:string|null;variety:string|null;colour:string|null;weightCt:string|null;quantity:number;unit:string;ownershipType:string;ownerName:string|null;location:string|null;purchaseCostLkr:string|null;askingPriceLkr:string|null;status:string;createdAt:string};
type Setup={ready:boolean;databaseConfigured:boolean;authConfigured:boolean;ownerCreated:boolean};
type BusinessSnapshot={salesValueLkr:number;serviceInvoiceValueLkr:number;receivablesLkr:number;netCashLkr:number};
const typeOptions=[["all","All stock"],["gemstone","Individual gemstones"],["gem_parcel","Gem parcels"],["jewellery","Finished jewellery"],["precious_metal","Precious metals"],["tool","Tools"],["workshop_material","Workshop materials"]];
const statusOptions=[["active","Active stock"],["all","All statuses"],["in_stock","In stock"],["reserved","Reserved"],["in_processing","In processing"],["sold","Sold"],["out_of_stock","Out of stock"],["archived","Archived"]];
const typeNames:Record<string,string>={gemstone:"Gemstone",gem_parcel:"Gem parcel",jewellery:"Jewellery",precious_metal:"Precious metal",tool:"Tool",workshop_material:"Workshop material"};
const money=new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR",maximumFractionDigits:0});
const blankForm={sku:"",name:"",itemType:"gemstone",gemstoneSpecies:"",variety:"",colour:"",treatment:"",cutShape:"",weightCt:"",quantity:"1",unit:"pcs",ownershipType:"business",ownerName:"",location:"",purchaseCostLkr:"",askingPriceLkr:"",jewelleryType:"",metalType:"",metalPurity:"",grossWeightG:"",metalWeightG:"",ringSize:"",settingStyle:"",hallmark:"",notes:""};
export function InventoryDashboard(){
  const {data:session,isPending}=authClient.useSession();
  const [setup,setSetup]=useState<Setup|null>(null);const [items,setItems]=useState<Item[]>([]);
  const [snapshot,setSnapshot]=useState<BusinessSnapshot|null>(null);
  const [loading,setLoading]=useState(false);const [loadError,setLoadError]=useState("");
  const [filter,setFilter]=useState("all");const [statusFilter,setStatusFilter]=useState("active");const [query,setQuery]=useState("");
  const [showAdd,setShowAdd]=useState(false);
  const [form,setForm]=useState(blankForm);const [saving,setSaving]=useState(false);const [formError,setFormError]=useState("");
  useEffect(()=>{fetch("/api/setup/status").then(r=>r.json()).then(setSetup).catch(()=>setSetup({ready:false,databaseConfigured:false,authConfigured:false,ownerCreated:false}));},[]);
  async function refresh(){
    if(!session?.user)return;setLoading(true);setLoadError("");
    try{
      const [response,reportsResponse]=await Promise.all([
        fetch("/api/inventory?limit=1000&includeArchived=true",{cache:"no-store"}),
        fetch("/api/reports/overview",{cache:"no-store"})
      ]);
      const [data,reports]=await Promise.all([response.json(),reportsResponse.json()]);
      if(!response.ok)throw new Error(data.error||"Unable to load inventory.");
      setItems(data.items||[]);
      if(reportsResponse.ok)setSnapshot({
        salesValueLkr:Number(reports.metrics?.salesValueLkr||0),
        serviceInvoiceValueLkr:Number(reports.metrics?.serviceInvoiceValueLkr||0),
        receivablesLkr:Number(reports.metrics?.receivablesLkr||0),
        netCashLkr:Number(reports.metrics?.netCashLkr||0)
      });
    }
    catch(error){setLoadError(error instanceof Error?error.message:"Unable to load inventory.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void refresh();},[session?.user?.id]);
  const shown=useMemo(()=>{const q=query.trim().toLowerCase();return items.filter(item=>{
    const matchesStatus=statusFilter==="all"||(statusFilter==="active"?["in_stock","reserved","in_processing"].includes(item.status):item.status===statusFilter);
    return matchesStatus&&(filter==="all"||item.itemType===filter)&&(!q||[item.sku,item.name,item.gemstoneSpecies,item.variety,item.ownerName].some(value=>value?.toLowerCase().includes(q)));
  });},[items,filter,statusFilter,query]);
  const activeItems=items.filter(item=>["in_stock","reserved","in_processing"].includes(item.status));
  const pieces=activeItems.reduce((sum,item)=>sum+item.quantity,0);
  const purchaseValue=activeItems.filter(item=>item.ownershipType==="business")
    .reduce((sum,item)=>sum+Number(item.purchaseCostLkr||0)*item.quantity,0);
  const thirdParty=activeItems.filter(item=>item.ownershipType!=="business").length;
  async function createItem(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setFormError("");
    const body={...form,quantity:Number(form.quantity),weightCt:form.weightCt?Number(form.weightCt):undefined,purchaseCostLkr:form.purchaseCostLkr?Number(form.purchaseCostLkr):undefined,askingPriceLkr:form.askingPriceLkr?Number(form.askingPriceLkr):undefined,grossWeightG:form.grossWeightG?Number(form.grossWeightG):undefined,metalWeightG:form.metalWeightG?Number(form.metalWeightG):undefined};
    try{
      const response=await fetch("/api/inventory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await response.json();if(!response.ok)throw new Error(data.error==="duplicate_sku"?"This SKU is already in your inventory.":data.error||"Unable to save this item.");
      if(data.item)setItems(current=>[data.item,...current]);setForm(blankForm);setShowAdd(false);
    }catch(error){setFormError(error instanceof Error?error.message:"Unable to save this item.");}
    finally{setSaving(false);}
  }
  if(isPending||setup===null)return <div className="loading-screen"><span className="loading-mark loading-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span><span>Opening Disanayake Gem Studio…</span></div>;
  if(!setup.ready||!setup.ownerCreated||!session?.user)return <main className="welcome-screen"><div className="welcome-card">
    <div className="brand-lockup"><span className="brand-mark brand-mark-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt="Disanayake Gem Studio" className="brand-logo-img"/></span><span><strong>DISANAYAKE GEM STUDIO</strong><small>INVENTORY &amp; POS</small></span></div>
    <span className="eyebrow">YOUR BUSINESS, IN ORDER</span><h1>Know what you have.<br/><em>Know where it is.</em></h1>
    <p>Manage individual gemstones, parcels, finished jewellery, precious metals, and stock held on behalf of customers.</p>
    {!setup.ready&&<div className="setup-inline"><ShieldCheck size={18}/><span>{!setup.databaseConfigured?"Connect PostgreSQL and set the authentication secret to activate your workspace.":"The workspace database is not ready yet. Check the environment and migrations."}</span></div>}
    <a className="primary-button" href="/sign-in">{setup.ownerCreated?"Sign in to Disanayake Gem Studio":"Configure your workspace"}<ArrowRight size={17}/></a>
    <div className="welcome-meta"><span>Private workspace</span><span>·</span><span>Designed for the gem trade</span></div>
  </div></main>;
  return (
      <>
      <div className="page-content">
        <div className="page-heading"><div><span className="eyebrow">YOUR BUSINESS AT A GLANCE</span><h1>Good day.</h1><p>A clear view of your gemstone and jewellery inventory.</p></div><div className="heading-actions"><button className="secondary-button" onClick={()=>void refresh()}><Activity size={16}/> Refresh</button><button className="primary-button" onClick={()=>{setFormError("");setShowAdd(true);}}><Plus size={17}/> Add inventory</button></div></div>
        <div className="notice-bar"><span className="notice-icon"><ShieldCheck size={17}/></span><span>Your inventory is private to your account. Only verified stock records appear in these totals.</span><span className="notice-tag">SECURE WORKSPACE</span></div>
        <section className="metric-grid">
          <article className="metric-card"><div className="metric-top"><span>Total stock items</span><span className="metric-icon"><Package size={18}/></span></div><div className="metric-value">{activeItems.length.toLocaleString("en-LK")}</div><div className="metric-foot">Available, reserved and in-processing records</div></article>
          <article className="metric-card"><div className="metric-top"><span>Total pieces / units</span><span className="metric-icon"><Boxes size={18}/></span></div><div className="metric-value">{pieces.toLocaleString("en-LK")}</div><div className="metric-foot">Across all stock records</div></article>
          <article className="metric-card"><div className="metric-top"><span>Recorded purchase value</span><span className="metric-icon"><Wallet size={18}/></span></div><div className="metric-value metric-currency">{money.format(purchaseValue)}</div><div className="metric-foot">Based on recorded acquisition cost</div></article>
          <article className="metric-card"><div className="metric-top"><span>Third-party stock</span><span className="metric-icon"><Users size={18}/></span></div><div className="metric-value">{thirdParty.toLocaleString("en-LK")}</div><div className="metric-foot">Customer-owned and consignment records</div></article>
        </section>
        <section className="business-snapshot">
          <div className="business-snapshot-heading"><div><span className="eyebrow">FINANCIAL POSITION</span><h2>Business snapshot</h2><p>Product sales, service billing, customer balances and cashbook position.</p></div><a href="/reports" className="report-text-link">Full reports <ArrowRight size={13}/></a></div>
          <div className="business-snapshot-grid">
           <a href="/sales"><span>PRODUCT SALES</span><strong>{snapshot?money.format(snapshot.salesValueLkr):"—"}</strong><small>Stock invoices issued</small></a>
           <a href="/billing"><span>SERVICE INVOICES</span><strong>{snapshot?money.format(snapshot.serviceInvoiceValueLkr):"—"}</strong><small>Workshop and jewellery services</small></a>
           <a href="/billing"><span>CUSTOMER RECEIVABLES</span><strong>{snapshot?money.format(snapshot.receivablesLkr):"—"}</strong><small>Outstanding product and service invoices</small></a>
           <a href="/cashbook"><span>NET CASH FLOW</span><strong className={snapshot&&snapshot.netCashLkr<0?"negative-value":"positive-value"}>{snapshot?money.format(snapshot.netCashLkr):"—"}</strong><small>Cashbook income less expenses</small></a>
          </div>
        </section>
        <section className="inventory-panel">
          <div className="panel-heading"><div><h2>Inventory overview</h2><p>Your latest recorded items</p></div><span className="record-count">{shown.length.toLocaleString("en-LK")} OF {items.length.toLocaleString("en-LK")} RECORDS</span></div>
          <div className="table-toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name, SKU, owner…"/></div><div className="filter-control"><SlidersHorizontal size={16}/><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} aria-label="Filter by stock status">{statusOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter by stock type">{typeOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div></div>
          {loadError?<div className="table-state table-error"><ShieldCheck size={21}/><strong>Could not load inventory</strong><p>{loadError==="unauthorized"?"Your session has expired. Sign in again.":"Check the database connection and try refreshing."}</p></div>:loading?<div className="table-state"><span className="loader"/>Loading your inventory…</div>:shown.length===0?<div className="empty-state"><span className="empty-icon"><Gem size={28}/></span><h3>{items.length===0?"Your inventory starts here.":"No matching stock records."}</h3><p>{items.length===0?"Add your first gemstone, parcel, jewellery item, or material to begin building your stock register.":"Try another search or choose a different stock category or status."}</p>{items.length===0&&<button className="primary-button" onClick={()=>{setFormError("");setShowAdd(true);}}><Plus size={17}/> Add your first item</button>}</div>:
            <div className="table-scroll"><table className="inventory-table"><thead><tr><th>ITEM</th><th>SKU</th><th>CATEGORY</th><th>WEIGHT</th><th>OWNERSHIP</th><th>LOCATION</th><th>QUANTITY</th><th>ASKING PRICE</th><th>STATUS</th></tr></thead><tbody>{shown.map(item=><tr key={item.id}>
              <td><a href={`/inventory/${item.id}`} className="item-dossier-link"><div className="item-name"><span className="item-thumb"><Gem size={16}/></span><span><strong>{item.name}</strong><small>{[item.gemstoneSpecies,item.variety,item.colour].filter(Boolean).join(" · ")||"Open gem dossier"}</small></span></div></a></td>
              <td className="sku-cell">{item.sku}</td><td>{typeNames[item.itemType]||item.itemType}</td><td>{item.weightCt?Number(item.weightCt).toLocaleString("en-LK",{maximumFractionDigits:3})+" ct":"—"}</td>
              <td><span className={"ownership-pill "+item.ownershipType}>{item.ownershipType==="business"?"Business owned":item.ownershipType==="customer"?"Customer owned":"Consignment"}</span></td>
              <td>{item.location||"—"}</td><td>{item.quantity} {item.unit}</td><td>{item.askingPriceLkr?money.format(Number(item.askingPriceLkr)):"—"}</td><td><span className="status-pill">{item.status.replaceAll("_"," ")}</span></td>
            </tr>)}</tbody></table></div>}
        </section>
        <div className="bottom-grid">
          <a href="/stock-movements" className="insight-card"><div className="insight-icon"><Activity size={18}/></div><div><h3>Stock movement register</h3><p>Review opening balances, purchases, sales, transfers, adjustments and processing custody events.</p><span className="coming-label">OPEN STOCK CONTROL <ArrowRight size={12}/></span></div></a>
          <a href="/certificates" className="insight-card"><div className="insight-icon"><Sparkles size={18}/></div><div><h3>Gem certificates &amp; memo cards</h3><p>Issue small paper memo cards and A4 identification reports with QR verification.</p><span className="coming-label">OPEN CERTIFICATES <ArrowRight size={12}/></span></div></a>
        </div>
        <footer className="page-footer"><span>DISANAYAKE GEM STUDIO <b>·</b> INVENTORY &amp; POS</span><span>All values shown in Sri Lankan rupees (LKR)</span></footer>
      </div>
    {showAdd&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAdd(false);}}><section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <div className="modal-heading"><div><span className="eyebrow">STOCK REGISTER</span><h2 id="add-title">Add inventory item</h2><p>Record the item and its ownership details.</p></div><button className="icon-button" onClick={()=>setShowAdd(false)} aria-label="Close dialog"><X size={20}/></button></div>
      <form className="item-form" onSubmit={createItem}><div className="form-grid">
        <label>Item name *<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required placeholder="e.g. Blue sapphire"/></label>
        <label>SKU / reference *<input value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} required placeholder="e.g. GEM-0001"/></label>
        <label>Stock category<select value={form.itemType} onChange={e=>setForm({...form,itemType:e.target.value,quantity:["gemstone","gem_parcel"].includes(e.target.value)?"1":form.quantity,unit:e.target.value==="gem_parcel"?"parcel":form.unit})}>{typeOptions.filter(t=>t[0]!=="all").map(t=><option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
        <label>Ownership<select value={form.ownershipType} onChange={e=>setForm({...form,ownershipType:e.target.value})}><option value="business">Business owned</option><option value="customer">Customer owned</option><option value="consignment">Consignment</option></select></label>
        {form.itemType==="jewellery"&&<>
          <label>Jewellery type<select value={form.jewelleryType} onChange={e=>setForm({...form,jewelleryType:e.target.value})}><option value="">Select type</option><option value="ring">Ring</option><option value="pendant">Pendant</option><option value="earrings">Earrings</option><option value="bracelet">Bracelet</option><option value="necklace">Necklace</option><option value="brooch">Brooch</option><option value="other">Other</option></select></label>
          <label>Metal type<select value={form.metalType} onChange={e=>setForm({...form,metalType:e.target.value})}><option value="">Select metal</option><option value="yellow_gold">Yellow Gold</option><option value="white_gold">White Gold</option><option value="rose_gold">Rose Gold</option><option value="platinum">Platinum</option><option value="silver">Silver</option><option value="other">Other</option></select></label>
          <label>Metal purity<input value={form.metalPurity} onChange={e=>setForm({...form,metalPurity:e.target.value})} placeholder="e.g. 18K, 22K, 950"/></label>
          <label>Gross weight (g)<input type="number" min="0" step="0.001" value={form.grossWeightG} onChange={e=>setForm({...form,grossWeightG:e.target.value})} placeholder="0.000"/></label>
          <label>Net metal weight (g)<input type="number" min="0" step="0.001" value={form.metalWeightG} onChange={e=>setForm({...form,metalWeightG:e.target.value})} placeholder="0.000"/></label>
          <label>Ring size / length<input value={form.ringSize} onChange={e=>setForm({...form,ringSize:e.target.value})} placeholder="e.g. US 7 / 18 in"/></label>
          <label>Setting style<input value={form.settingStyle} onChange={e=>setForm({...form,settingStyle:e.target.value})} placeholder="e.g. Prong / Halo / Bezel"/></label>
          <label>Hallmark / stamp<input value={form.hallmark} onChange={e=>setForm({...form,hallmark:e.target.value})} placeholder="e.g. 750"/></label>
        </>}
        <label>Gemstone species<input value={form.gemstoneSpecies} onChange={e=>setForm({...form,gemstoneSpecies:e.target.value})} placeholder={form.itemType==="jewellery"?"Center stone species (optional)":"e.g. Corundum"}/></label>
        <label>Variety<input value={form.variety} onChange={e=>setForm({...form,variety:e.target.value})} placeholder="e.g. Sapphire"/></label>
        <label>Colour<input value={form.colour} onChange={e=>setForm({...form,colour:e.target.value})} placeholder="e.g. Blue"/></label>
        <label>Treatment<input value={form.treatment} onChange={e=>setForm({...form,treatment:e.target.value})} placeholder="Treatment / observations"/></label>
        <label>Weight (carats)<input type="number" min="0.001" step="0.001" required={form.itemType==="gem_parcel"} value={form.weightCt} onChange={e=>setForm({...form,weightCt:e.target.value})} placeholder="0.000"/></label>
        <label>Quantity<input type="number" min="1" step="1" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} required disabled={["gemstone","gem_parcel"].includes(form.itemType)}/>{["gemstone","gem_parcel"].includes(form.itemType)&&<small>Individual stones and parcels each have their own inventory record.</small>}</label>
        <label>Unit<select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}><option value="pcs">Pieces</option><option value="parcel">Parcels</option><option value="g">Grams</option><option value="kg">Kilograms</option><option value="sets">Sets</option></select></label>
        <label>Storage location<input value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="e.g. Safe A · Tray 02"/></label>
        {form.ownershipType!=="business"&&<label className="full-field">Owner / consignor name<input value={form.ownerName} onChange={e=>setForm({...form,ownerName:e.target.value})} required placeholder="Stock owner's name"/></label>}
        <label>Acquisition cost (LKR)<input type="number" min="0" step="0.01" value={form.purchaseCostLkr} onChange={e=>setForm({...form,purchaseCostLkr:e.target.value})} placeholder="0.00"/></label>
        <label>Asking price (LKR)<input type="number" min="0" step="0.01" value={form.askingPriceLkr} onChange={e=>setForm({...form,askingPriceLkr:e.target.value})} placeholder="0.00"/></label>
        <label className="full-field">Notes<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} rows={3} placeholder="Identification details, dimensions, observations…"/></label>
      </div>{formError&&<div className="form-error" role="alert">{formError}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowAdd(false)}>Cancel</button><button type="submit" className="primary-button" disabled={saving}>{saving?"Saving…":"Save inventory item"}<ArrowRight size={16}/></button></div></form>
    </section></div>}
  </>
  );
}
