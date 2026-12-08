"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,MessageCircle,Plus,Printer,Receipt,RefreshCw,Search,ShieldCheck,ShoppingCart,X} from "lucide-react";
import {CustomerQuickAdd} from "@/components/customer-quick-add";

type Contact={id:string;name:string;company:string|null;phone:string|null;email:string|null;address:string|null;contactType:string};
type BusinessProfile={businessName:string;registeredName:string|null;businessRegistrationNumber:string|null;taxRegistrationNumber:string|null;address:string|null;phone:string|null;email:string|null;website:string|null;invoiceFooter:string|null};
type Order={id:string;orderNumber:string;title:string;orderType:string;customerId:string;currency:string;exchangeRateToLkr:string;quotedAmount:string|null;depositPaid:string;dueDate:string|null};
type LineForm={lineType:string;description:string;quantity:string;unit:string;unitPrice:string;notes:string};
type BillingLine={id:string;lineType:string;description:string;quantity:string;unit:string;unitPrice:string;lineTotal:string;notes:string|null};
type Payment={id:string;receiptNumber:string;amount:string;currency:string;paidAt:string;paymentMethod:string;reference:string|null;notes:string|null;isOpeningBalance:boolean};
type Document={
 id:string;source:"service"|"sale";customerId:string;customerOrderId:string|null;documentNumber:string;documentType:string;status:string;
 issueDate:string;dueDate:string|null;currency:string;exchangeRateToLkr:string;subtotal:string;discount:string;
 taxRate:string;taxAmount:string;total:string;amountPaid:string;convertedToInvoiceNumber:string|null;reference?:string|null;
 terms:string|null;notes:string|null;customerName:string|null;customerCompany:string|null;customerPhone:string|null;
 customerEmail:string|null;customerAddress:string|null;orderNumber:string|null;orderTitle:string|null;
 orderType:string|null;lines:BillingLine[];payments:Payment[];
};
type SaleRecord={
 id:string;status?:string;customerId:string|null;invoiceNumber:string;soldAt:string;dueDate:string|null;currency:string;exchangeRateToLkr:string;
 subtotal:string;discount:string;taxRate:string;taxAmount:string;total:string;amountPaid:string;
 paymentStatus:string;reference:string|null;notes:string|null;
 lines:{id:string;sku:string;name:string;unit:string;quantity:number;weightCt:string|null;itemWeightCt:string|null;unitPrice:string;lineTotal:string;notes:string|null}[];
 payments:Payment[];
};
import {businessDate} from "@/lib/dates";
const today=()=>businessDate();
const number=(_prefix:string)=>"AUTO";
const freshLine=():LineForm=>({lineType:"service",description:"",quantity:"1",unit:"service",unitPrice:"",notes:""});
const cap=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,letter=>letter.toUpperCase());
const round2=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;
const fmt=(value:string|number,currency="LKR")=>new Intl.NumberFormat("en-LK",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value||0));
function normalizeWhatsApp(value:string){
 const digits=value.replace(/\D/g,"");
 if(value.trim().startsWith("+"))return digits;
 if(digits.startsWith("00"))return digits.slice(2);
 if(digits.startsWith("0"))return "94"+digits.slice(1);
 if(digits.length===9)return "94"+digits;
 return digits;
}
function isOverdue(document:Document){
 return document.documentType==="invoice"&&Number(document.total)>Number(document.amountPaid)&&Boolean(document.dueDate&&document.dueDate<today())&&document.status!=="void";
}
function statusLabel(document:Document){
 if(isOverdue(document))return "Overdue";
 return cap(document.status);
}
function statusClass(document:Document){
 return isOverdue(document)?"overdue":document.status.replaceAll("_","-");
}

export function BillingWorkspace(){
 const [documents,setDocuments]=useState<Document[]>([]);
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [orders,setOrders]=useState<Order[]>([]);
 const [profile,setProfile]=useState<BusinessProfile|null>(null);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all");
 const [showCreate,setShowCreate]=useState(false),[showPayment,setShowPayment]=useState(false);
 const [showCustomerAdd,setShowCustomerAdd]=useState(false);
 const [selectedId,setSelectedId]=useState(""),[selectedReceipt,setSelectedReceipt]=useState<Payment|null>(null);
 const [manualWhatsAppUrl,setManualWhatsAppUrl]=useState("");
 const [documentType,setDocumentType]=useState("invoice"),[documentNumber,setDocumentNumber]=useState(()=>number("SVC"));
 const [customerId,setCustomerId]=useState(""),[customerOrderId,setCustomerOrderId]=useState("");
 const [issueDate,setIssueDate]=useState(today()),[dueDate,setDueDate]=useState("");
 const [currency,setCurrency]=useState("LKR"),[fx,setFx]=useState("1");
 const [discount,setDiscount]=useState("0"),[taxRate,setTaxRate]=useState("0");
 const [terms,setTerms]=useState("Payment is due by the date stated above."),[notes,setNotes]=useState("");
 const [lines,setLines]=useState<LineForm[]>([freshLine()]);
 const [amountReceived,setAmountReceived]=useState("0");
 const [paymentDocumentId,setPaymentDocumentId]=useState(""),[paymentReceiptNumber,setPaymentReceiptNumber]=useState(()=>number("RCT"));
 const [paymentAmount,setPaymentAmount]=useState(""),[paymentDate,setPaymentDate]=useState(today());
 const [paymentMethod,setPaymentMethod]=useState("cash"),[paymentReference,setPaymentReference]=useState(""),[paymentNotes,setPaymentNotes]=useState("");

 async function refresh(){
  setLoading(true);setError("");
  try{
   const [billingRes,contactRes,orderRes,salesRes,settingsRes]=await Promise.all([
    fetch("/api/billing",{cache:"no-store"}),
    fetch("/api/contacts",{cache:"no-store"}),
    fetch("/api/customer-orders",{cache:"no-store"}),
    fetch("/api/sales",{cache:"no-store"}),
    fetch("/api/settings",{cache:"no-store"})
   ]);
   const [billingBody,contactBody,orderBody,salesBody,settingsBody]=await Promise.all([billingRes.json(),contactRes.json(),orderRes.json(),salesRes.json(),settingsRes.json()]);
   if(!billingRes.ok||!contactRes.ok||!orderRes.ok||!salesRes.ok||!settingsRes.ok)
    throw new Error(billingBody.error||contactBody.error||orderBody.error||salesBody.error||settingsBody.error||"Unable to load billing records.");
   setProfile(settingsBody.settings||null);
   const serviceDocuments:Document[]=(billingBody.documents||[]).map((document:Document)=>({...document,source:"service"}));
   const saleRows=(salesBody.sales||[]) as SaleRecord[];
   const productDocuments:Document[]=saleRows.map((sale:SaleRecord)=>{
    const customer=contactBody.contacts.find((contact:Contact)=>contact.id===sale.customerId);
    const salePayments=sale.payments?.length?sale.payments:(Number(sale.amountPaid)>0?[{
     id:"previous-"+sale.id,receiptNumber:"Not recorded",amount:sale.amountPaid,currency:sale.currency,
     paidAt:sale.soldAt,paymentMethod:"Previously recorded",reference:sale.reference,
     notes:"This payment predates itemised receipt history; no individual receipt was recorded.",isOpeningBalance:false
    }]:[]);
    return {
     id:sale.id,source:"sale",customerId:sale.customerId||"",customerOrderId:null,
     documentNumber:sale.invoiceNumber,documentType:"invoice",
     status:sale.status==="void"?"void":sale.paymentStatus==="paid"?"paid":sale.paymentStatus==="partial"?"partially_paid":"issued",
     issueDate:sale.soldAt,dueDate:sale.dueDate||null,currency:sale.currency,exchangeRateToLkr:sale.exchangeRateToLkr,
     subtotal:sale.subtotal,discount:sale.discount,taxRate:sale.taxRate||"0",taxAmount:sale.taxAmount||"0",
     total:sale.total,amountPaid:sale.amountPaid,convertedToInvoiceNumber:null,reference:sale.reference||null,terms:null,notes:sale.notes,
     customerName:customer?.name||"Walk-in customer",customerCompany:customer?.company||null,
     customerPhone:customer?.phone||null,customerEmail:customer?.email||null,customerAddress:customer?.address||null,
     orderNumber:null,orderTitle:null,orderType:null,
     lines:sale.lines.map(line=>({
      id:line.id,lineType:"gem",description:line.name+" · "+line.sku,quantity:String(line.quantity),
      unit:line.weightCt?"parcel":line.unit||"pcs",unitPrice:line.unitPrice,lineTotal:line.lineTotal,
      notes:[line.weightCt?("Weight sold: "+line.weightCt+" ct"):line.itemWeightCt?("Gem weight: "+line.itemWeightCt+" ct"):"",line.notes||""].filter(Boolean).join(" · ")||null
     })),
     payments:salePayments
    } as Document;
   });
   setDocuments([...serviceDocuments,...productDocuments].sort((a,b)=>b.issueDate.localeCompare(a.issueDate)));
   setContacts(contactBody.contacts||[]);setOrders(orderBody.orders||[]);
  }catch(e){setError(e instanceof Error?e.message:"Unable to load billing records.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const search=params.get("search");
  if(search)setQuery(search);
  if(params.get("new")==="1"){resetForm();setShowCreate(true);}
  void refresh();
 },[]);
 const selected=documents.find(document=>document.id===selectedId)||null;
 const paymentDocument=documents.find(document=>document.id===paymentDocumentId)||null;
 const invoices=documents.filter(document=>document.documentType==="invoice"&&document.status!=="void");
 const outstanding=invoices.reduce((sum,document)=>sum+Math.max(0,Number(document.total)-Number(document.amountPaid))*Number(document.exchangeRateToLkr||1),0);
 const overdue=invoices.filter(isOverdue).length;
 const quotations=documents.filter(document=>document.documentType==="quotation"&&document.status==="sent").length;
 const issuedThisMonth=invoices.filter(document=>document.issueDate.slice(0,7)===today().slice(0,7)).reduce((sum,document)=>sum+Number(document.total)*Number(document.exchangeRateToLkr||1),0);
 const shown=useMemo(()=>documents.filter(document=>{
  const matchesFilter=filter==="all"||
   filter==="quotation"&&document.documentType==="quotation"||
   filter==="invoice"&&document.documentType==="invoice"||
   filter==="service"&&document.source==="service"&&document.documentType==="invoice"||
   filter==="product"&&document.source==="sale"||
   filter==="outstanding"&&document.documentType==="invoice"&&Number(document.total)>Number(document.amountPaid)&&document.status!=="void"||
   filter==="paid"&&document.documentType==="invoice"&&document.status==="paid"||
   filter==="overdue"&&isOverdue(document);
  const term=query.trim().toLowerCase();
  const matchesQuery=!term||[
   document.documentNumber,document.reference||"",document.customerName||"",document.customerCompany||"",document.customerPhone||"",
   document.orderNumber||"",document.orderTitle||"",...document.lines.map(line=>line.description)
  ].some(value=>value.toLowerCase().includes(term));
  return matchesFilter&&matchesQuery;
 }),[documents,filter,query]);
 const subtotal=round2(lines.reduce((sum,line)=>sum+(Number(line.quantity)||0)*(Number(line.unitPrice)||0),0));
 const discountValue=Number(discount)||0;
 const taxable=Math.max(0,subtotal-discountValue);
 const taxAmount=round2(taxable*(Number(taxRate)||0)/100);
 const total=round2(taxable+taxAmount);
 const linkedOrders=orders.filter(order=>order.customerId===customerId);
  const selectedOrder=linkedOrders.find(order=>order.id===customerOrderId)||null;
  const carriedDeposit=documentType==="invoice"?Number(selectedOrder?.depositPaid||0):0;
  const amountReceivedValue=Number(amountReceived)||0;
  const maxAmountReceived=Math.max(0,total-carriedDeposit);
  const paymentTooLarge=amountReceivedValue>maxAmountReceived+0.000001;
  const balanceAfterIssue=Math.max(0,total-carriedDeposit-amountReceivedValue);

 function resetForm(){
  setDocumentType("invoice");setDocumentNumber(number("SVC"));setCustomerId("");setCustomerOrderId("");setShowCustomerAdd(false);
  setIssueDate(today());setDueDate("");setCurrency("LKR");setFx("1");setDiscount("0");setTaxRate("0");
  setTerms("Payment is due by the date stated above.");setNotes("");setLines([freshLine()]);
  setAmountReceived("0");setPaymentMethod("cash");setPaymentReference("");setError("");
 }
 function setLine(index:number,patch:Partial<LineForm>){
  setLines(current=>current.map((line,i)=>i===index?{...line,...patch}:line));
 }
 function chooseOrder(id:string){
  setCustomerOrderId(id);
  const order=orders.find(candidate=>candidate.id===id);
  if(order){
   setCustomerId(order.customerId);setCurrency(order.currency||"LKR");setFx(order.exchangeRateToLkr||"1");
   setDueDate(order.dueDate||"");
   if(lines.length===1&&!lines[0].description.trim())
    setLines([{...lines[0],description:order.title}]);
  }
 }
 function openPayment(document:Document){
  setPaymentDocumentId(document.id);setPaymentReceiptNumber(number("RCT"));
  setPaymentAmount(String(Math.max(0,Number(document.total)-Number(document.amountPaid))));
  setPaymentDate(today());setPaymentMethod("cash");setPaymentReference("");setPaymentNotes("");
  setSelectedReceipt(null);setError("");setShowPayment(true);
 }
 async function createDocument(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setSaving(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/billing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    documentType,documentNumber,customerId,customerOrderId:customerOrderId||undefined,
    issueDate,dueDate:dueDate||undefined,currency,exchangeRateToLkr:Number(fx),
    discount:discountValue,taxRate:Number(taxRate)||0,
     amountReceived:documentType==="invoice"?amountReceivedValue:0,
     paymentMethod,paymentReference:paymentReference||undefined,
     terms:terms||undefined,notes:notes||undefined,
     lines:lines.map(line=>({...line,quantity:Number(line.quantity),unitPrice:Number(line.unitPrice)}))
   })});
   const body=await response.json();
   if(!response.ok){
    const messages:Record<string,string>={duplicate_document_number:"That document number is already in use.",billing_order_already_invoiced:"This service order already has an active invoice. Open that invoice to record further payments.",billing_opening_deposit_exceeds_total:"The order's recorded deposit is higher than this invoice total.",payment_exceeds_balance:"The amount received exceeds the balance available after the existing order deposit.",discount_exceeds_subtotal:"Discount cannot exceed the line subtotal."};
    throw new Error(messages[body.error]||body.error||"Unable to create billing document.");
   }
   setShowCreate(false);setSelectedId(body.document.id);setSelectedReceipt(null);resetForm();
   setNotice(documentType==="quotation"
     ? "Quotation created. No inventory was changed."
     : amountReceivedValue>0
      ? "Quick bill issued, payment recorded and receipt created. No inventory was changed."
      : "Quick bill issued. No inventory was changed.");
    await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to create billing document.");}
  finally{setSaving(false);}
 }
 async function recordPayment(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!paymentDocument)return;setSaving(true);setError("");setNotice("");
  try{
   const paymentEndpoint=paymentDocument.source==="sale"?"/api/sales/"+paymentDocument.id+"/payments":"/api/billing/"+paymentDocument.id+"/payments";
   const response=await fetch(paymentEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    receiptNumber:paymentReceiptNumber,amount:Number(paymentAmount),paidAt:paymentDate,
    paymentMethod,reference:paymentReference||undefined,notes:paymentNotes||undefined
   })});
   const body=await response.json();
   if(!response.ok){
    const messages:Record<string,string>={payment_exceeds_balance:"Payment cannot exceed the outstanding invoice balance.",duplicate_receipt_number:"That receipt number is already in use.",billing_document_not_payable:"This invoice is no longer payable."};
    throw new Error(messages[body.error]||body.error||"Unable to record payment.");
   }
   setShowPayment(false);setPaymentDocumentId("");setSelectedId(paymentDocument.id);
   setNotice("Payment recorded, receipt created and Cashbook updated.");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to record payment.");}
  finally{setSaving(false);}
 }
 async function convertQuote(document:Document){
  const invoiceNumber="AUTO";
  setSaving(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/billing/"+document.id+"/convert",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({documentNumber:invoiceNumber,issueDate:today(),dueDate:document.dueDate||undefined})});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error==="billing_order_already_invoiced"?"This order already has an invoice.":body.error||"Unable to convert quotation.");
   setSelectedId(body.invoice.id);setSelectedReceipt(null);setNotice("Quotation converted to invoice "+(body.invoice?.documentNumber||invoiceNumber)+".");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to convert quotation.");}
  finally{setSaving(false);}
 }
 async function changeStatus(document:Document,status:"rejected"|"void"){
  const wording=status==="rejected"?"Reject this quotation?":"Void this unpaid document?";
  if(!window.confirm(wording))return;
  setSaving(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/billing/"+document.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});
   const body=await response.json();if(!response.ok)throw new Error(body.error||"Unable to update document.");
   setSelectedId("");setNotice(status==="rejected"?"Quotation marked as rejected.":"Document voided.");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to update document.");}
  finally{setSaving(false);}
 }
 async function shareWhatsApp(document:Document){
  const phone=normalizeWhatsApp(document.customerPhone||"");
  const balance=Math.max(0,Number(document.total)-Number(document.amountPaid));
  const brand=profile?.businessName||"Disanayake Gem Studio";
  const lineSummary=document.lines.slice(0,4).map(l=>`• ${l.description} (${fmt(l.lineTotal,document.currency)})`).join("\n");
  const text=[
   "Hello "+(document.customerName||"there")+",",
   (document.documentType==="quotation"?"Quotation ":"Invoice ")+document.documentNumber+" from "+brand+".",
   lineSummary,
   "Total: "+fmt(document.total,document.currency)+".",
   document.documentType==="invoice"?"Paid: "+fmt(document.amountPaid,document.currency)+". Balance: "+fmt(balance,document.currency)+".":"",
   document.dueDate?"Due date: "+document.dueDate+".":"",
   document.orderNumber?"Service order: "+document.orderNumber+".":"",
   "Thank you,\n"+brand+(profile?.phone?" · "+profile.phone:"")
  ].filter(Boolean).join("\n");
  const base=phone.length>=8&&phone.length<=15?"https://wa.me/"+phone:"https://wa.me/";
  setManualWhatsAppUrl(base+"?text="+encodeURIComponent(text));
 }
 async function copyText(value:string){
  try{await navigator.clipboard.writeText(value);setNotice("Copied to clipboard.");}
  catch{setError("Clipboard access was blocked by the browser.");}
 }

 return <main className="billing-page">
  <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Private financial records</span></div>
  <header className="commerce-heading">
   <div className="commerce-icon"><Receipt size={23}/></div>
   <div><span className="eyebrow">PRODUCT SALES & MANUAL BILLING</span><h1>Billing & invoices</h1><p>Issue bills for non-stock items, gem-related charges and services, or view invoices created from stock sales.</p></div>
    <div className="commerce-actions"><button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><a href="/sales" className="secondary-button"><ShoppingCart size={15}/> Sell stock & invoice</a><button className="primary-button" onClick={()=>{resetForm();setShowCreate(true);}}><Plus size={16}/> Quick Bill</button></div>
  </header>
  <div className="billing-summary">
   <article><span>OUTSTANDING · LKR EQUIVALENT</span><strong>{fmt(outstanding)}</strong><small>Product and service balances to collect</small></article>
   <article><span>ISSUED THIS MONTH · LKR EQUIVALENT</span><strong>{fmt(issuedThisMonth)}</strong><small>Invoice value, before payments</small></article>
   <article><span>OPEN QUOTATIONS</span><strong>{quotations}</strong><small>Awaiting customer response</small></article>
   <article><span>OVERDUE INVOICES</span><strong className={overdue?"billing-overdue-value":""}>{overdue}</strong><small>Past due date with a balance</small></article>
  </div>
  <div className="billing-scope-note"><ShieldCheck size={16}/><span>Use <strong>Quick Bill</strong> to type descriptions, quantities and prices for any non-stock goods, gem-related charges or services. It does not require an inventory item and never creates a stock movement. Use <strong>Sell stock & invoice</strong> only when an existing inventory item must be deducted from stock.</span></div>
  {manualWhatsAppUrl&&<div className="order-created-link"><MessageCircle size={16}/><strong>Customer message ready:</strong><a className="order-action primary" href={manualWhatsAppUrl} target="_blank" rel="noreferrer">Open WhatsApp to review and send</a><span>Review the text before sending.</span></div>}
  {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}
  {error&&<div className="form-error commerce-error">{error}</div>}
  <section className="billing-panel">
   <div className="billing-toolbar">
    <div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search document, customer, order or service…"/></div>
    <select className="cashbook-filter" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter billing documents">
     <option value="all">All documents</option><option value="quotation">Quotations</option><option value="invoice">All invoices</option><option value="product">Product invoices</option><option value="service">Service invoices</option><option value="outstanding">Outstanding</option><option value="overdue">Overdue</option><option value="paid">Paid</option>
    </select><span className="record-count">{shown.length} DOCUMENTS</span>
   </div>
   {loading?<div className="table-state">Loading billing register…</div>:shown.length===0?
    <div className="dossier-empty"><Receipt size={26}/><h3>{documents.length?"No matching documents":"Your billing register is ready"}</h3><p>{documents.length?"Change the search or filter.":"Create a quotation for a service order or issue an invoice for work completed."}</p><button className="primary-button" onClick={()=>{resetForm();setShowCreate(true);}}><Plus size={15}/> Create first document</button></div>:
    <div className="billing-table-wrap"><table className="billing-table"><thead><tr><th>DOCUMENT</th><th>CUSTOMER / ORDER</th><th>ISSUED / DUE</th><th>TYPE</th><th>TOTAL</th><th>PAID</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>
     {shown.map(document=>{
      const balance=Math.max(0,Number(document.total)-Number(document.amountPaid));
      return <tr key={document.id} className="commerce-clickable-row" onClick={()=>{setSelectedId(document.id);setSelectedReceipt(null);setManualWhatsAppUrl("");}}>
       <td><button className="commerce-document-open" type="button" onClick={event=>{event.stopPropagation();setSelectedId(document.id);setSelectedReceipt(null);}}>{document.documentNumber}</button><small>{document.documentType==="quotation"?"Quotation":document.source==="sale"?"Product invoice":"Manual invoice · no stock"}</small></td>
       <td><strong>{document.customerName||"Customer"}</strong><small>{document.orderNumber?document.orderNumber+" · "+(document.orderTitle||"Service order"):document.customerCompany||"No order linked"}</small></td>
       <td>{document.issueDate}<small>{document.dueDate?"Due "+document.dueDate:"No due date"}</small></td>
       <td>{cap(document.documentType)}</td><td className="commerce-money">{fmt(document.total,document.currency)}</td><td>{fmt(document.amountPaid,document.currency)}</td>
       <td className={balance>0?"billing-balance":"billing-settled"}>{fmt(balance,document.currency)}</td><td><span className={"commerce-status billing-status "+statusClass(document)}>{statusLabel(document)}</span></td>
      </tr>;
     })}
    </tbody></table></div>}
  </section>
  <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · BILLING</span><span>Quick bills, quotations, product invoices and payment receipts</span></footer>

  {showCreate&&<div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setShowCreate(false);}}>
   <section className="item-modal billing-create-modal" role="dialog" aria-modal="true">
    <div className="modal-heading"><div><span className="eyebrow">QUICK BILLING · NO INVENTORY REQUIRED</span><h2>Create a quick bill or quotation</h2><p>Enter items manually. Nothing is selected from stock, and inventory quantities or carat weights are not changed.</p></div><button className="icon-button" onClick={()=>setShowCreate(false)} aria-label="Close">×</button></div>
    <form className="item-form" onSubmit={createDocument}>
     <div className="form-grid">
      <label>Document type<select value={documentType} onChange={event=>{const value=event.target.value;setDocumentType(value);setDocumentNumber(number(value==="quotation"?"QT":"SVC"));if(value==="quotation")setAmountReceived("0");}}><option value="invoice">Quick bill / invoice (no stock)</option><option value="quotation">Quotation</option></select></label>
      <label>Document number<input required value={documentNumber} onChange={event=>setDocumentNumber(event.target.value)}/></label>
      <label>Customer *<select required value={customerId} onChange={event=>{setCustomerId(event.target.value);setCustomerOrderId("");}}><option value="">Choose a customer</option>{contacts.filter(contact=>["customer","other"].includes(contact.contactType)).map(contact=><option key={contact.id} value={contact.id}>{contact.name}{contact.company?" · "+contact.company:""}</option>)}</select></label>
      <div className="full-field customer-add-toggle"><button type="button" className="secondary-button" onClick={()=>setShowCustomerAdd(value=>!value)}><Plus size={14}/> {showCustomerAdd?"Close new customer form":"Add a new customer"}</button></div>
      {showCustomerAdd&&<div className="full-field"><CustomerQuickAdd onCancel={()=>setShowCustomerAdd(false)} onCreated={customer=>{
       setContacts(current=>[customer,...current.filter(contact=>contact.id!==customer.id)]);
       setCustomerId(customer.id);setCustomerOrderId("");setShowCustomerAdd(false);
      }}/></div>}
      <label>Link to service order (optional)<select value={customerOrderId} onChange={event=>chooseOrder(event.target.value)}><option value="">No order linked</option>{linkedOrders.map(order=><option key={order.id} value={order.id}>{order.orderNumber} · {order.title}</option>)}</select></label>
      <label>Issue date<input type="date" required value={issueDate} onChange={event=>setIssueDate(event.target.value)}/></label>
      <label>Due date<input type="date" min={issueDate} value={dueDate} onChange={event=>setDueDate(event.target.value)}/></label>
      <label>Currency<select value={currency} onChange={event=>{const next=event.target.value;setCurrency(next);if(next==="LKR")setFx("1");}}>{["LKR","USD","EUR","GBP","AED"].map(value=><option key={value}>{value}</option>)}</select></label>
      <label>Exchange rate to LKR<input type="number" min="0.000001" step="0.000001" required value={fx} onChange={event=>setFx(event.target.value)}/></label>
      <label>Discount<input type="number" min="0" step="0.01" value={discount} onChange={event=>setDiscount(event.target.value)}/></label>
      <label>Tax rate (%)<input type="number" min="0" max="100" step="0.001" value={taxRate} onChange={event=>setTaxRate(event.target.value)}/><small>Use only the rate applicable to your business.</small></label>
      <label className="full-field">Payment terms<input value={terms} onChange={event=>setTerms(event.target.value)} placeholder="e.g. 50% deposit, balance on collection"/></label>
      <label className="full-field">Internal / document notes<textarea rows={2} value={notes} onChange={event=>setNotes(event.target.value)}/></label>
      {documentType==="invoice"&&<>
       <label>Amount received now<input type="number" min="0" max={maxAmountReceived} step="0.01" value={amountReceived} onChange={event=>setAmountReceived(event.target.value)}/><small>Enter 0 for payment later. A receipt and Cashbook entry are created for any amount received.</small></label>
       <label>Payment method<select value={paymentMethod} onChange={event=>setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
       <label>Payment reference<input value={paymentReference} onChange={event=>setPaymentReference(event.target.value)} placeholder="Optional transaction reference"/></label>
       {carriedDeposit>0&&<div className="full-field billing-opening-note">Existing service-order deposit carried forward: <strong>{fmt(carriedDeposit,currency)}</strong>. Do not enter it again as money received.</div>}
      </>}
     </div>
     <div className="billing-lines-heading"><div><h3>Bill items / charges</h3><p>Type each item or service manually. No stock selection is required.</p></div><button type="button" className="secondary-button" onClick={()=>setLines(current=>[...current,freshLine()])}><Plus size={14}/> Add line</button></div>
     <div className="billing-line-list">{lines.map((line,index)=><article className="billing-line-card" key={index}>
      <div className="billing-line-card-head"><strong>Charge {index+1} · {fmt((Number(line.quantity)||0)*(Number(line.unitPrice)||0),currency)}</strong>{lines.length>1&&<button type="button" className="commerce-remove" onClick={()=>setLines(current=>current.filter((_,i)=>i!==index))}>Remove</button>}</div>
      <div className="billing-line-fields">
       <label>Category<select value={line.lineType} onChange={event=>setLine(index,{lineType:event.target.value})}><option value="other">Non-stock item / goods</option><option value="service">Service</option><option value="gem">Gem-related charge</option></select></label>
        <label className="billing-line-description">Description<input required value={line.description} onChange={event=>setLine(index,{description:event.target.value})} placeholder="e.g. Gem appraisal, jewellery repair or non-stock item"/></label>
       <label>Quantity<input type="number" min="0.001" step="0.001" required value={line.quantity} onChange={event=>setLine(index,{quantity:event.target.value})}/></label>
       <label>Unit<input required value={line.unit} onChange={event=>setLine(index,{unit:event.target.value})} placeholder="service / hours / pcs"/></label>
       <label>Rate / unit price<input type="number" min="0" step="0.01" required value={line.unitPrice} onChange={event=>setLine(index,{unitPrice:event.target.value})}/></label>
      </div>
      <label className="billing-line-notes">Line note<input value={line.notes} onChange={event=>setLine(index,{notes:event.target.value})}/></label>
     </article>)}</div>
     <div className="billing-total-preview">
       <div><span>Subtotal</span><strong>{fmt(subtotal,currency)}</strong></div>
       <div><span>Discount</span><strong>− {fmt(discountValue,currency)}</strong></div>
       <div><span>Tax ({Number(taxRate)||0}%)</span><strong>{fmt(taxAmount,currency)}</strong></div>
       <div className="billing-grand-total"><span>Bill total</span><strong>{fmt(total,currency)}</strong></div>
       {documentType==="invoice"&&<>
        {carriedDeposit>0&&<div><span>Existing deposit</span><strong>{fmt(carriedDeposit,currency)}</strong></div>}
        <div><span>Received now</span><strong>{fmt(amountReceivedValue,currency)}</strong></div>
        <div><span>Balance due after issue</span><strong>{fmt(balanceAfterIssue,currency)}</strong></div>
       </>}
      </div>
      {paymentTooLarge&&<div className="form-error">Amount received cannot exceed the remaining invoice balance.</div>}
     {error&&<div className="form-error">{error}</div>}
     <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowCreate(false)}>Cancel</button><button className="primary-button" disabled={saving||!customerId||paymentTooLarge||lines.some(line=>!line.description.trim()||Number(line.quantity)<=0||Number(line.unitPrice)<0)}>{saving?"Saving…":documentType==="quotation"?"Create quotation":"Issue quick bill"}</button></div>
    </form>
   </section>
  </div>}

  {selected&&<div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget){setSelectedId("");setSelectedReceipt(null);}}}>
   <section className="item-modal billing-detail-modal" role="dialog" aria-modal="true">
    <div className="modal-heading"><div><span className="eyebrow">{selectedReceipt?"PAYMENT RECEIPT":selected.documentType==="quotation"?"CUSTOMER QUOTATION":selected.source==="sale"?"PRODUCT INVOICE":"MANUAL INVOICE · NO STOCK"}</span><h2>{selectedReceipt?selectedReceipt.receiptNumber:selected.documentNumber}</h2><p>{selected.customerName}{selected.orderNumber?" · "+selected.orderNumber:""} · {selectedReceipt?selectedReceipt.paidAt:selected.issueDate}</p></div><button className="icon-button" onClick={()=>{setSelectedReceipt(null);setSelectedId("");}} aria-label="Close">×</button></div>
    <div className="billing-detail-actions">
     {selectedReceipt?<><button className="secondary-button" onClick={()=>setSelectedReceipt(null)}><ArrowLeft size={14}/> Back to invoice</button><button className="secondary-button" onClick={()=>window.print()}><Printer size={15}/> Print / Save PDF</button></>:<>
      <button className="secondary-button" onClick={()=>{setSelectedReceipt(null);window.print();}}><Printer size={15}/> Print / Save PDF</button>
      <button className="secondary-button" onClick={()=>void shareWhatsApp(selected)}><MessageCircle size={15}/> Prepare WhatsApp</button>
      {selected.documentType==="quotation"&&selected.status==="sent"&&<><button className="secondary-button" disabled={saving} onClick={()=>void changeStatus(selected,"rejected")}>Reject</button><button className="primary-button" disabled={saving} onClick={()=>void convertQuote(selected)}>Convert to invoice</button></>}
      {selected.documentType==="invoice"&&selected.status!=="paid"&&selected.status!=="void"&&<button className="primary-button" onClick={()=>openPayment(selected)}>Record payment</button>}
      {selected.source==="service"&&Number(selected.amountPaid)===0&&selected.status!=="void"&&<button className="secondary-button" disabled={saving} onClick={()=>void changeStatus(selected,"void")}>Void</button>}
     </>}
    </div>
    {manualWhatsAppUrl&&<div className="order-created-link" style={{margin:"0 24px 14px"}}><MessageCircle size={16}/><strong>WhatsApp message ready:</strong><a className="order-action primary" href={manualWhatsAppUrl} target="_blank" rel="noreferrer">Open WhatsApp to review and send</a></div>}
    <div className="billing-print-sheet">
     {selectedReceipt?<div className="billing-document-paper">
      <div className="billing-paper-brand"><span className="billing-paper-mark">{(profile?.businessName||"D").slice(0,1).toUpperCase()}</span><div><strong>{profile?.businessName||"DISANAYAKE GEM STUDIO"}</strong><small>{profile?.registeredName||"GEM & JEWELLERY SERVICES"}</small>{profile?.address&&<small className="billing-seller-details">{profile.address}</small>}{(profile?.phone||profile?.email)&&<small className="billing-seller-details">{[profile.phone,profile.email].filter(Boolean).join(" · ")}</small>}</div><span className="billing-paper-kind">PAYMENT RECEIPT</span></div>
      <div className="billing-paper-meta"><div><span>RECEIPT NUMBER</span><strong>{selectedReceipt.receiptNumber}</strong><span>PAYMENT DATE</span><strong>{selectedReceipt.paidAt}</strong></div><div><span>RECEIVED FROM</span><strong>{selected.customerName}</strong><span>INVOICE</span><strong>{selected.documentNumber}</strong></div></div>
      <div className="billing-receipt-amount"><span>AMOUNT RECEIVED</span><strong>{fmt(selectedReceipt.amount,selectedReceipt.currency)}</strong></div>
      <div className="billing-paper-row"><span>Payment method</span><strong>{cap(selectedReceipt.paymentMethod)}</strong></div>
      <div className="billing-paper-row"><span>Reference</span><strong>{selectedReceipt.reference||"—"}</strong></div>
      <div className="billing-paper-row"><span>Invoice total</span><strong>{fmt(selected.total,selected.currency)}</strong></div>
      
      {selectedReceipt.notes&&<p className="billing-paper-notes">{selectedReceipt.notes}</p>}
      <footer><span>Received by {profile?.businessName||"Disanayake Gem Studio"} · Please retain this receipt for your records.</span>{profile?.invoiceFooter&&<p>{profile.invoiceFooter}</p>}</footer>
     </div>:<div className="billing-document-paper">
      <div className="billing-paper-brand"><span className="billing-paper-mark">{(profile?.businessName||"D").slice(0,1).toUpperCase()}</span><div><strong>{profile?.businessName||"DISANAYAKE GEM STUDIO"}</strong><small>{profile?.registeredName||"GEM & JEWELLERY"}</small>{profile?.address&&<small className="billing-seller-details">{profile.address}</small>}{(profile?.phone||profile?.email)&&<small className="billing-seller-details">{[profile.phone,profile.email].filter(Boolean).join(" · ")}</small>}</div><span className="billing-paper-kind">{selected.documentType==="quotation"?"QUOTATION":selected.source==="sale"?"PRODUCT INVOICE":"QUICK BILL"}</span></div>
      <div className="billing-paper-meta"><div><span>DOCUMENT NUMBER</span><strong>{selected.documentNumber}</strong><span>ISSUE DATE</span><strong>{selected.issueDate}</strong><span>DUE DATE</span><strong>{selected.dueDate||"On agreement"}</strong></div><div><span>BILL TO</span><strong>{selected.customerName}</strong>{selected.customerCompany&&<strong>{selected.customerCompany}</strong>}{selected.customerAddress&&<span>{selected.customerAddress}</span>}{selected.customerEmail&&<span>{selected.customerEmail}</span>}{selected.customerPhone&&<span>{selected.customerPhone}</span>}</div></div>
      {selected.orderNumber&&<div className="billing-paper-order"><span>SERVICE ORDER</span><strong>{selected.orderNumber} · {selected.orderTitle}</strong></div>}
      {selected.source==="sale"&&<div className="billing-paper-order"><span>SALE INVOICE</span><strong>{selected.reference?`Verification Ref: ${selected.reference} · `:""}Goods supplied and stock recorded against this invoice</strong></div>}
       {selected.source==="service"&&<div className="billing-paper-order"><span>MANUAL BILL</span><strong>Manually entered goods or services · No inventory items were deducted</strong></div>}
      <table className="billing-paper-table"><thead><tr><th>DESCRIPTION</th><th>QTY</th><th>UNIT</th><th>UNIT PRICE</th><th>AMOUNT</th></tr></thead><tbody>
       {selected.lines.map(line=><tr key={line.id}><td><strong>{line.description}</strong>{line.notes&&<small>{line.notes}</small>}</td><td>{Number(line.quantity).toLocaleString("en-LK",{maximumFractionDigits:3})}</td><td>{line.unit}</td><td>{fmt(line.unitPrice,selected.currency)}</td><td>{fmt(line.lineTotal,selected.currency)}</td></tr>)}
      </tbody></table>
      <div className="billing-paper-totals"><div><span>Subtotal</span><strong>{fmt(selected.subtotal,selected.currency)}</strong></div><div><span>Discount</span><strong>− {fmt(selected.discount,selected.currency)}</strong></div><div><span>Tax ({Number(selected.taxRate)}%)</span><strong>{fmt(selected.taxAmount,selected.currency)}</strong></div><div className="billing-paper-total"><span>TOTAL</span><strong>{fmt(selected.total,selected.currency)}</strong></div>
       {selected.documentType==="invoice"&&<><div><span>Amount received</span><strong>{fmt(selected.amountPaid,selected.currency)}</strong></div><div className="billing-paper-balance"><span>BALANCE DUE</span><strong>{fmt(Math.max(0,Number(selected.total)-Number(selected.amountPaid)),selected.currency)}</strong></div></>}
      </div>
      {selected.source==="sale"&&<div className="billing-paper-terms"><strong>PAYMENT STATUS</strong><p>{selected.status==="paid"?"Paid in full":fmt(Math.max(0,Number(selected.total)-Number(selected.amountPaid)),selected.currency)+" remains outstanding"}.</p></div>}
      {selected.terms&&<div className="billing-paper-terms"><strong>TERMS</strong><p>{selected.terms}</p></div>}
      {selected.notes&&<div className="billing-paper-terms"><strong>NOTES</strong><p>{selected.notes}</p></div>}
      {selected.documentType==="quotation"&&<p className="billing-quotation-note">This quotation is subject to acceptance and confirmation of the final work scope.</p>}
      <footer><span>{profile?.businessName||"DISANAYAKE GEM STUDIO"} · Customer copy · All amounts are in {selected.currency} unless stated otherwise.</span>{profile?.taxRegistrationNumber&&<small>Tax registration: {profile.taxRegistrationNumber}</small>}{profile?.businessRegistrationNumber&&<small>Business registration: {profile.businessRegistrationNumber}</small>}{profile?.invoiceFooter&&<p>{profile.invoiceFooter}</p>}</footer>
     </div>}
    </div>
    {!selectedReceipt&&<div className="billing-payment-history">
     <div className="panel-heading"><div><h3>Payment history</h3><p>Each payment has its own receipt number.</p></div>{selected.documentType==="invoice"&&Number(selected.total)>Number(selected.amountPaid)&&<button className="secondary-button" onClick={()=>openPayment(selected)}><Plus size={14}/> Add payment</button>}</div>
     {selected.payments.length===0?<p className="billing-no-payments">No payments recorded on this document.</p>:<div className="billing-payments-table"><table className="commerce-table"><thead><tr><th>RECEIPT</th><th>DATE</th><th>METHOD</th><th>AMOUNT</th><th>RECORD</th></tr></thead><tbody>{selected.payments.map(payment=><tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.paidAt}</td><td>{cap(payment.paymentMethod)}</td><td>{fmt(payment.amount,payment.currency)}</td><td>{payment.notes?.includes("no individual receipt was recorded")?<span className="billing-opening-pill">Legacy payment · no receipt</span>:<><button className="commerce-payment-action" onClick={()=>setSelectedReceipt(payment)}>View / print receipt</button>{payment.isOpeningBalance&&<span className="billing-opening-pill">Opening deposit</span>}</>}</td></tr>)}</tbody></table></div>}
    </div>}
   </section>
  </div>}

  {showPayment&&paymentDocument&&<div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setShowPayment(false);}}>
   <section className="item-modal register-modal" role="dialog" aria-modal="true">
    <div className="modal-heading"><div><span className="eyebrow">PAYMENT SETTLEMENT</span><h2>Record a payment</h2><p>{paymentDocument.documentNumber} · Balance due {fmt(Math.max(0,Number(paymentDocument.total)-Number(paymentDocument.amountPaid)),paymentDocument.currency)}</p></div><button className="icon-button" onClick={()=>setShowPayment(false)}>×</button></div>
    <form className="item-form" onSubmit={recordPayment}><div className="form-grid">
     <label>Receipt number<input required value={paymentReceiptNumber} onChange={event=>setPaymentReceiptNumber(event.target.value)}/></label>
     <label>Amount received<input type="number" required min="0.01" max={Math.max(0,Number(paymentDocument.total)-Number(paymentDocument.amountPaid))} step="0.01" value={paymentAmount} onChange={event=>setPaymentAmount(event.target.value)}/></label>
     <label>Payment date<input type="date" required value={paymentDate} onChange={event=>setPaymentDate(event.target.value)}/></label>
     <label>Payment method<select value={paymentMethod} onChange={event=>setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
     <label>Reference<input value={paymentReference} onChange={event=>setPaymentReference(event.target.value)}/></label>
     <label className="full-field">Note<textarea rows={2} value={paymentNotes} onChange={event=>setPaymentNotes(event.target.value)}/></label>
    </div>
    {error&&<div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowPayment(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save payment & issue receipt"}</button></div>
    </form>
   </section>
  </div>}
 </main>;
}
