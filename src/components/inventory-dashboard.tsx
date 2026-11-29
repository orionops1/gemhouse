"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import {Activity,ArrowDownLeft,ArrowRight,ArrowUpRight,Boxes,ChevronDown,ClipboardList,FileText,Gem,LayoutDashboard,LogOut,MapPin,Menu,Package,Plus,Search,Settings,ShieldCheck,SlidersHorizontal,Sparkles,Users,Wallet,X} from "lucide-react";
import {authClient} from "@/lib/auth-client";

type Item={id:string;sku:string;name:string;itemType:string;gemstoneSpecies:string|null;variety:string|null;colour:string|null;weightCt:string|null;quantity:number;unit:string;ownershipType:string;ownerName:string|null;location:string|null;purchaseCostLkr:string|null;askingPriceLkr:string|null;status:string;createdAt:string};
type Setup={ready:boolean;databaseConfigured:boolean;authConfigured:boolean;ownerCreated:boolean};
type BusinessSnapshot={salesValueLkr:number;serviceInvoiceValueLkr:number;receivablesLkr:number;netCashLkr:number};
const typeOptions=[["all","All stock"],["gemstone","Individual gemstones"],["gem_parcel","Gem parcels"],["jewellery","Finished jewellery"],["precious_metal","Precious metals"],["tool","Tools"],["workshop_material","Workshop materials"]];
const typeNames:Record<string,string>={gemstone:"Gemstone",gem_parcel:"Gem parcel",jewellery:"Jewellery",precious_metal:"Precious metal",tool:"Tool",workshop_material:"Workshop material"};
const money=new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR",maximumFractionDigits:0});
const blankForm={sku:"",name:"",itemType:"gemstone",gemstoneSpecies:"",variety:"",colour:"",treatment:"",cutShape:"",weightCt:"",quantity:"1",unit:"pcs",ownershipType:"business",ownerName:"",location:"",purchaseCostLkr:"",askingPriceLkr:"",notes:""};
export function InventoryDashboard(){
  const {data:session,isPending}=authClient.useSession();
  const [setup,setSetup]=useState<Setup|null>(null);const [items,setItems]=useState<Item[]>([]);
  const [snapshot,setSnapshot]=useState<BusinessSnapshot|null>(null);
  const [loading,setLoading]=useState(false);const [loadError,setLoadError]=useState("");
  const [section,setSection]=useState("Overview");const [filter,setFilter]=useState("all");const [query,setQuery]=useState("");
  const [showAdd,setShowAdd]=useState(false);const [mobileNav,setMobileNav]=useState(false);
  const [form,setForm]=useState(blankForm);const [saving,setSaving]=useState(false);const [formError,setFormError]=useState("");
  useEffect(()=>{fetch("/api/setup/status").then(r=>r.json()).then(setSetup).catch(()=>setSetup({ready:false,databaseConfigured:false,authConfigured:false,ownerCreated:false}));},[]);
  async function refresh(){
    if(!session?.user)return;setLoading(true);setLoadError("");
    try{
      const [response,reportsResponse]=await Promise.all([
        fetch("/api/inventory?limit=1000",{cache:"no-store"}),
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
  const shown=useMemo(()=>{const q=query.trim().toLowerCase();return items.filter(item=>(filter==="all"||item.itemType===filter)&&(!q||[item.sku,item.name,item.gemstoneSpecies,item.variety,item.ownerName].some(value=>value?.toLowerCase().includes(q))));},[items,filter,query]);
  const activeItems=items.filter(item=>["in_stock","reserved","in_processing"].includes(item.status));
  const pieces=activeItems.reduce((sum,item)=>sum+item.quantity,0);
  const purchaseValue=activeItems.filter(item=>item.ownershipType==="business")
    .reduce((sum,item)=>sum+Number(item.purchaseCostLkr||0)*item.quantity,0);
  const thirdParty=activeItems.filter(item=>item.ownershipType!=="business").length;
  async function createItem(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setFormError("");
    const body={...form,quantity:Number(form.quantity),weightCt:form.weightCt?Number(form.weightCt):undefined,purchaseCostLkr:form.purchaseCostLkr?Number(form.purchaseCostLkr):undefined,askingPriceLkr:form.askingPriceLkr?Number(form.askingPriceLkr):undefined};
    try{
      const response=await fetch("/api/inventory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await response.json();if(!response.ok)throw new Error(data.error==="duplicate_sku"?"This SKU is already in your inventory.":data.error||"Unable to save this item.");
      if(data.item)setItems(current=>[data.item,...current]);setForm(blankForm);setShowAdd(false);
    }catch(error){setFormError(error instanceof Error?error.message:"Unable to save this item.");}
    finally{setSaving(false);}
  }
  if(isPending||setup===null)return <div className="loading-screen"><span className="loading-mark"><Gem size={22}/></span><span>Opening Gemhouse…</span></div>;
  if(!setup.ready||!setup.ownerCreated||!session?.user)return <main className="welcome-screen"><div className="welcome-card">
    <div className="brand-lockup"><span className="brand-mark"><Gem size={23}/></span><span><strong>GEMHOUSE</strong><small>INVENTORY MANAGEMENT</small></span></div>
    <span className="eyebrow">YOUR BUSINESS, IN ORDER</span><h1>Know what you have.<br/><em>Know where it is.</em></h1>
    <p>Manage individual gemstones, parcels, finished jewellery, precious metals, and stock held on behalf of customers.</p>
    {!setup.ready&&<div className="setup-inline"><ShieldCheck size={18}/><span>{!setup.databaseConfigured?"Connect Neon Postgres and add the authentication secret to activate your workspace.":"The workspace database is not ready yet. Check the Vercel environment and migrations."}</span></div>}
    <a className="primary-button" href="/sign-in">{setup.ownerCreated?"Sign in to Gemhouse":"Configure your workspace"}<ArrowRight size={17}/></a>
    <div className="welcome-meta"><span>Private workspace</span><span>·</span><span>Designed for the gem trade</span></div>
  </div></main>;
  const groups=[{title:"WORKSPACE",links:[["Overview",LayoutDashboard],["Inventory",Boxes]]},{title:"GEMOLOGY",links:[["Gemology notebook",Sparkles]]},{title:"BUSINESS",links:[["Contacts",Users],["Orders & services",ClipboardList],["Billing",FileText],["Purchases",ArrowDownLeft],["Sales",ArrowUpRight],["Cashbook",Wallet]]},{title:"STOCK CONTROL",links:[["Locations",MapPin],["Stock movements",Activity]]},{title:"INSIGHTS",links:[["Reports",ClipboardList],["Activity log",ClipboardList]]}];
  return <div className="app-frame">
    <aside className={"sidebar "+(mobileNav?"sidebar-open":"")}>
      <div className="sidebar-brand"><span className="brand-mark"><Gem size={21}/></span><span><strong>GEMHOUSE</strong><small>INVENTORY MANAGEMENT</small></span><button className="icon-button mobile-close" onClick={()=>setMobileNav(false)} aria-label="Close navigation"><X size={18}/></button></div>
      <div className="workspace-switcher"><span className="workspace-avatar">G</span><span><strong>My workspace</strong><small>Sri Lanka</small></span><ChevronDown size={15}/></div>
      <nav className="sidebar-nav">{groups.map(group=><div className="nav-group" key={group.title}><span className="nav-heading">{group.title}</span>{group.links.map(([label,Icon])=>{const NavIcon=Icon as typeof LayoutDashboard;return <button key={label as string} className={"nav-link "+(section===label?"active":"")} onClick={()=>{if(label==="Contacts")window.location.assign("/contacts");else if(label==="Orders & services")window.location.assign("/orders");else if(label==="Billing")window.location.assign("/billing");else if(label==="Locations")window.location.assign("/locations");else if(label==="Purchases")window.location.assign("/purchases");else if(label==="Sales")window.location.assign("/sales");else if(label==="Stock movements")window.location.assign("/stock-movements");else if(label==="Cashbook")window.location.assign("/cashbook");else if(label==="Gemology notebook")window.location.assign("/gemology");else if(label==="Reports")window.location.assign("/reports");else if(label==="Activity log")window.location.assign("/activity");else setSection(label as string);setMobileNav(false);}}><NavIcon size={17}/><span>{label as string}</span></button>;})}</div>)}</nav>
      <div className="sidebar-bottom"><button className="nav-link" onClick={()=>window.location.assign("/settings")}><Settings size={17}/><span>Business settings</span></button>
        <a href="/settings" className="sidebar-help"><Settings size={17}/><span>Business profile</span><ArrowRight size={14}/></a>
        <div className="sidebar-user"><span className="user-avatar">{session.user.name?.slice(0,1).toUpperCase()||"U"}</span><span className="user-details"><strong>{session.user.name||"Workspace owner"}</strong><small>{session.user.email}</small></span><button className="icon-button signout-button" aria-label="Sign out" onClick={()=>authClient.signOut().then(()=>window.location.assign("/sign-in"))}><LogOut size={16}/></button></div>
      </div>
    </aside>
    {mobileNav&&<button className="mobile-scrim" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
    <main className="main-panel">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{section}</strong></div></div><div className="topbar-actions"><span className="system-status"><span/> Live workspace</span><a href="/settings" className="topbar-help"><Settings size={16}/> Business settings</a><span className="topbar-avatar">{session.user.name?.slice(0,1).toUpperCase()||"U"}</span></div></header>
      <div className="page-content">
        <div className="page-heading"><div><span className="eyebrow">{section==="Overview"?"YOUR BUSINESS AT A GLANCE":"STOCK CONTROL"}</span><h1>{section==="Overview"?"Good day.":section}</h1><p>{section==="Overview"?"A clear view of your gemstone and jewellery inventory.":"Keep every item recorded, traceable, and accounted for."}</p></div><div className="heading-actions"><button className="secondary-button" onClick={()=>void refresh()}><Activity size={16}/> Refresh</button><button className="primary-button" onClick={()=>setShowAdd(true)}><Plus size={17}/> Add inventory</button></div></div>
        <div className="notice-bar"><span className="notice-icon"><ShieldCheck size={17}/></span><span>Your inventory is private to your account. Only verified stock records appear in these totals.</span><span className="notice-tag">SECURE WORKSPACE</span></div>
        <section className="metric-grid">
          <article className="metric-card"><div className="metric-top"><span>Total stock items</span><span className="metric-icon"><Package size={18}/></span></div><div className="metric-value">{activeItems.length.toLocaleString("en-LK")}</div><div className="metric-foot">Available, reserved and in-processing records</div></article>
          <article className="metric-card"><div className="metric-top"><span>Total pieces / units</span><span className="metric-icon"><Boxes size={18}/></span></div><div className="metric-value">{pieces.toLocaleString("en-LK")}</div><div className="metric-foot">Across all stock records</div></article>
          <article className="metric-card"><div className="metric-top"><span>Recorded purchase value</span><span className="metric-icon"><Wallet size={18}/></span></div><div className="metric-value metric-currency">{money.format(purchaseValue)}</div><div className="metric-foot">Based on recorded acquisition cost</div></article>
          <article className="metric-card"><div className="metric-top"><span>Third-party stock</span><span className="metric-icon"><Users size={18}/></span></div><div className="metric-value">{thirdParty.toLocaleString("en-LK")}</div><div className="metric-foot">Customer-owned and consignment records</div></article>
        </section>
        {section==="Overview"&&<section className="business-snapshot">
          <div className="business-snapshot-heading"><div><span className="eyebrow">FINANCIAL POSITION</span><h2>Business snapshot</h2><p>Product sales, service billing, customer balances and cashbook position.</p></div><a href="/reports" className="report-text-link">Full reports <ArrowRight size={13}/></a></div>
          <div className="business-snapshot-grid">
           <a href="/sales"><span>PRODUCT SALES</span><strong>{snapshot?money.format(snapshot.salesValueLkr):"—"}</strong><small>Stock invoices issued</small></a>
           <a href="/billing"><span>SERVICE INVOICES</span><strong>{snapshot?money.format(snapshot.serviceInvoiceValueLkr):"—"}</strong><small>Workshop and jewellery services</small></a>
           <a href="/billing"><span>CUSTOMER RECEIVABLES</span><strong>{snapshot?money.format(snapshot.receivablesLkr):"—"}</strong><small>Outstanding product and service invoices</small></a>
           <a href="/cashbook"><span>NET CASH FLOW</span><strong className={snapshot&&snapshot.netCashLkr<0?"negative-value":"positive-value"}>{snapshot?money.format(snapshot.netCashLkr):"—"}</strong><small>Cashbook income less expenses</small></a>
          </div>
        </section>}
        <section className="inventory-panel">
          <div className="panel-heading"><div><h2>{section==="Overview"?"Inventory overview":"Stock records"}</h2><p>Your latest recorded items</p></div><span className="record-count">{items.length.toLocaleString("en-LK")} RECORDS</span></div>
          <div className="table-toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name, SKU, owner…"/></div><div className="filter-control"><SlidersHorizontal size={16}/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter by stock type">{typeOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div></div>
          {loadError?<div className="table-state table-error"><ShieldCheck size={21}/><strong>Could not load inventory</strong><p>{loadError==="unauthorized"?"Your session has expired. Sign in again.":"Check the database connection and try refreshing."}</p></div>:loading?<div className="table-state"><span className="loader"/>Loading your inventory…</div>:shown.length===0?<div className="empty-state"><span className="empty-icon"><Gem size={28}/></span><h3>{items.length===0?"Your inventory starts here.":"No matching stock records."}</h3><p>{items.length===0?"Add your first gemstone, parcel, jewellery item, or material to begin building your stock register.":"Try another search or choose a different stock category."}</p>{items.length===0&&<button className="primary-button" onClick={()=>setShowAdd(true)}><Plus size={17}/> Add your first item</button>}</div>:
            <div className="table-scroll"><table className="inventory-table"><thead><tr><th>ITEM</th><th>SKU</th><th>CATEGORY</th><th>WEIGHT</th><th>OWNERSHIP</th><th>LOCATION</th><th>QUANTITY</th><th>STATUS</th></tr></thead><tbody>{shown.map(item=><tr key={item.id}>
              <td><a href={`/inventory/${item.id}`} className="item-dossier-link"><div className="item-name"><span className="item-thumb"><Gem size={16}/></span><span><strong>{item.name}</strong><small>{[item.gemstoneSpecies,item.variety,item.colour].filter(Boolean).join(" · ")||"Open gem dossier"}</small></span></div></a></td>
              <td className="sku-cell">{item.sku}</td><td>{typeNames[item.itemType]||item.itemType}</td><td>{item.weightCt?Number(item.weightCt).toLocaleString("en-LK",{maximumFractionDigits:3})+" ct":"—"}</td>
              <td><span className={"ownership-pill "+item.ownershipType}>{item.ownershipType==="business"?"Business owned":item.ownershipType==="customer"?"Customer owned":"Consignment"}</span></td>
              <td>{item.location||"—"}</td><td>{item.quantity} {item.unit}</td><td><span className="status-pill">{item.status.replaceAll("_"," ")}</span></td>
            </tr>)}</tbody></table></div>}
        </section>
        <div className="bottom-grid">
          <a href="/stock-movements" className="insight-card"><div className="insight-icon"><Activity size={18}/></div><div><h3>Stock movement register</h3><p>Review opening balances, purchases, sales, transfers, adjustments and processing custody events.</p><span className="coming-label">OPEN STOCK CONTROL <ArrowRight size={12}/></span></div></a>
          <a href="/gemology" className="insight-card"><div className="insight-icon"><Sparkles size={18}/></div><div><h3>Gemology notebook</h3><p>Link instrument readings, observations and interpretations to each specimen dossier.</p><span className="coming-label">OPEN GEMOLOGY <ArrowRight size={12}/></span></div></a>
        </div>
        <footer className="page-footer"><span>GEMHOUSE <b>·</b> INVENTORY MANAGEMENT</span><span>All values shown in Sri Lankan rupees (LKR)</span></footer>
      </div>
    </main>
    {showAdd&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowAdd(false);}}><section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <div className="modal-heading"><div><span className="eyebrow">STOCK REGISTER</span><h2 id="add-title">Add inventory item</h2><p>Record the item and its ownership details.</p></div><button className="icon-button" onClick={()=>setShowAdd(false)} aria-label="Close dialog"><X size={20}/></button></div>
      <form className="item-form" onSubmit={createItem}><div className="form-grid">
        <label>Item name *<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required placeholder="e.g. Blue sapphire"/></label>
        <label>SKU / reference *<input value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} required placeholder="e.g. GEM-0001"/></label>
        <label>Stock category<select value={form.itemType} onChange={e=>setForm({...form,itemType:e.target.value,quantity:["gemstone","gem_parcel"].includes(e.target.value)?"1":form.quantity,unit:e.target.value==="gem_parcel"?"parcel":form.unit})}>{typeOptions.filter(t=>t[0]!=="all").map(t=><option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
        <label>Ownership<select value={form.ownershipType} onChange={e=>setForm({...form,ownershipType:e.target.value})}><option value="business">Business owned</option><option value="customer">Customer owned</option><option value="consignment">Consignment</option></select></label>
        <label>Gemstone species<input value={form.gemstoneSpecies} onChange={e=>setForm({...form,gemstoneSpecies:e.target.value})} placeholder="e.g. Corundum"/></label>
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
  </div>;
}
