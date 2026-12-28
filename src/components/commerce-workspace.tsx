"use client";
import {FormEvent,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRight,ClipboardList,MessageCircle,Plus,RefreshCw,Search,ShieldCheck,ShoppingBag,ShoppingCart} from "lucide-react";
import {CustomerQuickAdd} from "@/components/customer-quick-add";

type Mode="purchases"|"sales";
type Contact={id:string;name:string;company:string|null;phone?:string|null;contactType:string};
type Item={id:string;sku:string;name:string;itemType:string;weightCt:string|null;quantity:number;unit:string;status:string;purchaseCostLkr:string|null;ownershipType:string};
type Line={mode:"new"|"existing";itemId:string;sku:string;name:string;itemType:string;species:string;variety:string;colour:string;form:string;origin:string;weightCt:string;quantity:string;unitCost:string;unitPrice:string;notes:string};
type Payment={id:string;receiptNumber:string;amount:string;currency:string;paidAt:string;paymentMethod:string;reference:string|null;notes:string|null};
type BusinessProfile={businessName:string;registeredName:string|null;businessRegistrationNumber:string|null;taxRegistrationNumber:string|null;address:string|null;phone:string|null;email:string|null;website:string|null;invoiceFooter:string|null};
type Document={id:string;status?:string;purchaseNumber?:string;invoiceNumber?:string;taxRate?:string;taxAmount?:string;supplierId?:string|null;customerId?:string|null;purchaseAt?:string;purchasedAt?:string;soldAt?:string;dueDate?:string|null;currency:string;exchangeRateToLkr?:string;subtotal:string;fees?:string;discount?:string;total:string;amountPaid:string;paymentStatus:string;reference:string|null;notes:string|null;payments?:Payment[];lines:{id:string;itemId:string;sku:string;name:string;quantity:number;weightCt:string|null;itemWeightCt?:string|null;unitCost?:string;unitPrice?:string;lineTotal:string}[]};
const freshLine=():Line=>({mode:"new",itemId:"",sku:"",name:"",itemType:"gemstone",species:"",variety:"",colour:"",form:"rough",origin:"",weightCt:"",quantity:"1",unitCost:"",unitPrice:"",notes:""});
const money=(v:string|number,currency="LKR")=>new Intl.NumberFormat("en-LK",{style:"currency",currency,maximumFractionDigits:2}).format(Number(v||0));
const cap=(v:string)=>v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
import {businessDate} from "@/lib/dates";
const today=()=>businessDate();
const documentNo=(_prefix:string)=>"AUTO";

export function CommerceWorkspace({mode}:{mode:Mode}) {
  const isPurchase=mode==="purchases";
  const [documents,setDocuments]=useState<Document[]>([]);
  const [contacts,setContacts]=useState<Contact[]>([]);
  const [profile,setProfile]=useState<BusinessProfile|null>(null);
  const [items,setItems]=useState<Item[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [query,setQuery]=useState("");
  const [showForm,setShowForm]=useState(false);
  const [showCustomerAdd,setShowCustomerAdd]=useState(false);
  const [number,setNumber]=useState(()=>documentNo(isPurchase?"PUR":"INV"));
  const [contactId,setContactId]=useState("");
  const [date,setDate]=useState(today());
  const [dueDate,setDueDate]=useState("");
  const [currency,setCurrency]=useState("LKR");
  const [fx,setFx]=useState("1");
  const [fees,setFees]=useState("0");
  const [discount,setDiscount]=useState("0");
  const [taxRate,setTaxRate]=useState("0");
  const [amountPaid,setAmountPaid]=useState("0");
  const [paymentMethod,setPaymentMethod]=useState("cash");
  const [reference,setReference]=useState(isPurchase?"":"AUTO");
  const [notes,setNotes]=useState("");
  const [lines,setLines]=useState<Line[]>([freshLine()]);
  const [submitting,setSubmitting]=useState(false);
  const [paymentDocument,setPaymentDocument]=useState<Document|null>(null);
  const [selectedDocument,setSelectedDocument]=useState<Document|null>(null);
  const [paymentAmount,setPaymentAmount]=useState("");
  const [paymentDate,setPaymentDate]=useState(today());
  const [paymentReference,setPaymentReference]=useState("");
  const [paymentMethodChoice,setPaymentMethodChoice]=useState("cash");
  const [paymentReceiptNumber,setPaymentReceiptNumber]=useState(()=>documentNo("SUP-RCT"));
  const [selectedPayment,setSelectedPayment]=useState<Payment|null>(null);
  const [whatsappUrl,setWhatsappUrl]=useState("");
  const [verifyOpen,setVerifyOpen]=useState(false);
  const [verifyQuery,setVerifyQuery]=useState("");
  const [verifyLoading,setVerifyLoading]=useState(false);
  const [verifyResult,setVerifyResult]=useState<{verified:boolean;query?:string;sale?:{id:string;invoiceNumber:string;reference:string|null;soldAt:string;currency:string;total:string;amountPaid:string;status:string;paymentStatus:string;customerName:string|null;customerPhone:string|null;lines:{id:string;sku:string;name:string;quantity:number;weightCt:string|null;lineTotal:string}[]}}|null>(null);

  async function runVerifySale(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!verifyQuery.trim())return;
    setVerifyLoading(true);setVerifyResult(null);
    try {
      const r=await fetch(`/api/sales/verify?ref=${encodeURIComponent(verifyQuery.trim())}`,{cache:"no-store"});
      const b=await r.json();
      if(r.ok)setVerifyResult(b);
    } finally {setVerifyLoading(false);}
  }

  async function refresh() {
    setLoading(true);setError("");
    try {
      const [docsRes,contactsRes,itemsRes,settingsRes]=await Promise.all([
        fetch(isPurchase?"/api/purchases":"/api/sales",{cache:"no-store"}),
        fetch("/api/contacts",{cache:"no-store"}),
        fetch("/api/inventory?limit=1000",{cache:"no-store"}),
        fetch("/api/settings",{cache:"no-store"})
      ]);
      const [docsBody,contactsBody,itemsBody,settingsBody]=await Promise.all([docsRes.json(),contactsRes.json(),itemsRes.json(),settingsRes.json()]);
      if(!docsRes.ok||!contactsRes.ok||!itemsRes.ok||!settingsRes.ok)throw new Error("Unable to load business records.");
      setProfile(settingsBody.settings||null);
      setDocuments(isPurchase?docsBody.purchases||[]:docsBody.sales||[]);
      setContacts(contactsBody.contacts||[]);
      setItems(itemsBody.items||[]);
    } catch(e) {setError(e instanceof Error?e.message:"Unable to load business records.");}
    finally {setLoading(false);}
  }
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    if(params.get("new")==="1"){reset();setShowForm(true);}
    void refresh();
  },[mode]);
  const contactOptions=contacts.filter(c=>isPurchase?["supplier","consignor","other"].includes(c.contactType):["customer","other"].includes(c.contactType));
  const itemOptions=items.filter(item=>(item.status==="in_stock"||item.status==="reserved")&&item.ownershipType==="business");
  const shown=useMemo(()=>documents.filter(d=>!query||[(d.purchaseNumber||d.invoiceNumber||""),d.reference||"",d.paymentStatus,contacts.find(c=>c.id===(isPurchase?d.supplierId:d.customerId))?.name||"",...d.lines.flatMap(line=>[line.name,line.sku])].some(v=>v.toLowerCase().includes(query.toLowerCase()))),[documents,query]);
  const subtotal=lines.reduce((sum,l)=>sum+(Number(isPurchase?l.unitCost:l.unitPrice)||0)*(Number(l.quantity)||0),0);
  const taxable=Math.max(0,subtotal-(isPurchase?0:Number(discount)||0));
  const taxAmount=isPurchase?0:Math.round((taxable*(Number(taxRate)||0)/100+Number.EPSILON)*100)/100;
  const total=Math.max(0,isPurchase?subtotal+(Number(fees)||0):taxable+taxAmount);
  const paid=Number(amountPaid)||0;
  const setLine=(index:number,patch:Partial<Line>)=>setLines(all=>all.map((l,i)=>i===index?{...l,...patch}:l));
  function shareSaleWhatsApp(doc:Document) {
    const customer=contacts.find(c=>c.id===doc.customerId);
    const rawPhone=customer?.phone||"";
    const digits=rawPhone.replace(/\D/g,"");
    const phone=!digits?"":rawPhone.trim().startsWith("+")?digits:digits.startsWith("00")?digits.slice(2):digits.startsWith("0")?"94"+digits.slice(1):digits.length===9?"94"+digits:digits;
    const brand=profile?.businessName||"Disanayake Gem Studio";
    const balance=Math.max(0,Number(doc.total)-Number(doc.amountPaid));
    const itemLines=doc.lines.slice(0,4).map(l=>`• ${l.name} (${l.sku}) — ${money(l.lineTotal,doc.currency)}`).join("\n");
    const text=[
      "Hello "+(customer?.name||"there")+",",
      "Invoice "+(doc.invoiceNumber||"")+" from "+brand+".",
      itemLines,
      "Total: "+money(doc.total,doc.currency)+".",
      "Paid: "+money(doc.amountPaid,doc.currency)+". Balance: "+money(balance,doc.currency)+".",
      doc.dueDate?"Due date: "+doc.dueDate+".":"",
      "Thank you,\n"+brand+(profile?.phone?" · "+profile.phone:"")
    ].filter(Boolean).join("\n");
    const base=phone.length>=8&&phone.length<=15?"https://wa.me/"+phone:"https://wa.me/";
    setWhatsappUrl(base+"?text="+encodeURIComponent(text));
  }
  function openPayment(doc:Document) {
    setPaymentDocument(doc);
    setPaymentAmount(String(Math.max(0,Number(doc.total)-Number(doc.amountPaid))));
    setPaymentDate(today());setPaymentReference("");setPaymentMethodChoice("cash");
    setPaymentReceiptNumber(documentNo(isPurchase?"SUP-RCT":"RCT"));setSelectedPayment(null);
  }
  async function savePayment(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!paymentDocument)return;setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch("/api/"+mode+"/"+paymentDocument.id+"/payments",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({receiptNumber:paymentReceiptNumber,amount:Number(paymentAmount),paidAt:paymentDate,paymentMethod:paymentMethodChoice,reference:paymentReference||undefined})
      });
      const body=await response.json();
      if(!response.ok)throw new Error(body.error==="payment_exceeds_balance"?"Payment is greater than the outstanding balance.":body.error==="duplicate_receipt_number"?"That payment receipt number is already used.":body.error||"Unable to record payment.");
      setPaymentDocument(null);setNotice("Payment recorded with receipt "+(body.payment?.receiptNumber||paymentReceiptNumber)+". Cashbook updated.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to record payment.");}
    finally {setSaving(false);}
  }
  async function voidDocument(doc:Document) {
    const label=isPurchase?(doc.purchaseNumber||"this purchase"):(doc.invoiceNumber||"this sale");
    if(!window.confirm(`Void ${label}? This will reverse stock movements and any recorded payments in the Cashbook.`))return;
    setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch(`/api/${mode}/${doc.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"void"})});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error==="purchase_stock_already_used"?"Cannot void this purchase because some of its stock has already been sold or adjusted.":body.error||"Unable to void document.");
      setSelectedDocument(null);
      setNotice(`${label} voided. Stock and Cashbook have been reversed.`);
      await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to void document.");}
    finally {setSaving(false);}
  }
  function reset() {
    setNumber(documentNo(isPurchase?"PUR":"INV"));setContactId("");setDate(today());setDueDate("");setCurrency("LKR");setFx("1");
    setFees("0");setDiscount("0");setTaxRate("0");setAmountPaid("0");setPaymentMethod("cash");setReference(isPurchase?"":"AUTO");setNotes("");setLines([freshLine()]);setShowCustomerAdd(false);setError("");
  }

  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setSubmitting(true);setError("");setNotice("");
    try {
      const payloadLines=lines.map(line=>{
        const quantity=Number(line.quantity);
        const weightCt=line.weightCt?Number(line.weightCt):undefined;
        if(isPurchase&&line.mode==="new")return {
          newItem:{sku:line.sku,name:line.name,itemType:line.itemType,gemstoneSpecies:line.species||undefined,
            variety:line.variety||undefined,colour:line.colour||undefined,form:line.form||undefined,origin:line.origin||undefined,
            weightCt,ownershipType:"business"},
          quantity,weightCt,unitCost:Number(line.unitCost),notes:line.notes||undefined
        };
        if(isPurchase)return {itemId:line.itemId,quantity,weightCt,unitCost:Number(line.unitCost),notes:line.notes||undefined};
        return {itemId:line.itemId,quantity,weightCt,unitPrice:Number(line.unitPrice),notes:line.notes||undefined};
      });
      const payload=isPurchase?{
        purchaseNumber:number,supplierId:contactId||undefined,purchasedAt:date,currency,exchangeRateToLkr:Number(fx),
        fees:Number(fees),amountPaid:Number(amountPaid),paymentMethod,reference:reference||undefined,notes:notes||undefined,lines:payloadLines
      }:{
        invoiceNumber:number,customerId:contactId||undefined,soldAt:date,dueDate:dueDate||undefined,currency,exchangeRateToLkr:Number(fx),
        discount:Number(discount),taxRate:Number(taxRate),amountPaid:Number(amountPaid),paymentMethod,reference:reference||undefined,notes:notes||undefined,lines:payloadLines
      };
      const response=await fetch(isPurchase?"/api/purchases":"/api/sales",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const body=await response.json();
      if(!response.ok) {
        const messages:Record<string,string>={
          duplicate_purchase_number:"This purchase number already exists.",duplicate_invoice_number:"This invoice number already exists.",
          insufficient_stock:"There is not enough stock to complete this sale.",purchase_non_business_item:"Only business-owned items can be entered as business purchases.",individual_gemstone_requires_new_record:"This gemstone already has its own active record. Create a new specimen record for the new purchase.",insufficient_parcel_weight:"The parcel does not have enough carat weight.",
          parcel_weight_required:"Enter the carat weight being purchased or sold.",parcel_quantity_must_be_one:"A parcel is tracked as one specimen record.",
          customer_owned_item_cannot_be_sold:"Customer-owned stock cannot be sold as your own inventory.",non_business_item_cannot_be_sold:"Only business-owned stock can be sold. Customer and consignment stones are kept separate.",
          payment_exceeds_total:"Payment received cannot exceed the document total.",discount_exceeds_subtotal:"The discount cannot exceed the subtotal.",
          sale_item_not_available:"This item is not currently available for sale.",
          gemstone_quantity_must_be_one:"An individual gemstone must be sold as one specimen. Use its own inventory record."
        };
        throw new Error(messages[body.error]||body.error||"Unable to save document.");
      }
      setShowForm(false);reset();setNotice(isPurchase?"Purchase received and inventory updated.":"Product invoice issued, customer balance updated and inventory reduced.");await refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to save document.");}
    finally {setSubmitting(false);}
  }

  return <main className="commerce-page">
    <div className="commerce-top"><Link href="/" className="dossier-back"><ArrowLeft size={16}/> Disanayake Gem Studio</Link><span><ShieldCheck size={14}/> Private business ledger</span></div>
    <header className="commerce-heading"><div className="commerce-icon">{isPurchase?<ShoppingBag size={23}/>:<ShoppingCart size={23}/>}</div><div><span className="eyebrow">{isPurchase?"STOCK ACQUISITION":"SALES LEDGER"}</span><h1>{isPurchase?"Purchases":"Sales & invoices"}</h1><p>{isPurchase?"Record each gem acquisition and automatically update stock and cost basis.":"Create invoices, track payments and reduce available gemstone stock safely."}</p></div><div className="commerce-actions">{!isPurchase&&<button className="secondary-button" onClick={()=>{setVerifyQuery("");setVerifyResult(null);setVerifyOpen(true);}}><ShieldCheck size={15}/> Verify Sale Ref</button>}<button className="secondary-button" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button><button className="primary-button" onClick={()=>{reset();setShowForm(true);}}><Plus size={16}/> {isPurchase?"Record purchase":"Create sale"}</button></div></header>
    <div className="commerce-summary"><div><span>{isPurchase?"PURCHASE RECORDS":"SALES RECORDS"}</span><strong>{documents.filter(d=>d.status!=="void").length}</strong></div><div><span>{isPurchase?"PURCHASE VALUE · LKR":"SALES VALUE · LKR"}</span><strong>{money(documents.filter(d=>d.status!=="void").reduce((sum,d)=>sum+Number(d.total)*Number(d.exchangeRateToLkr||1),0))}</strong></div><div><span>OUTSTANDING BALANCE · LKR</span><strong>{money(documents.filter(d=>d.status!=="void").reduce((sum,d)=>sum+Math.max(0,Number(d.total)-Number(d.amountPaid))*Number(d.exchangeRateToLkr||1),0))}</strong></div><div><span>WORKSPACE</span><strong>Owner only</strong></div></div>
    {notice&&<div className="dossier-notice"><ShieldCheck size={15}/>{notice}</div>}{error&&<div className="form-error commerce-error">{error}</div>}
    <section className="commerce-panel"><div className="commerce-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={isPurchase?"Search purchase number or reference…":"Search invoice number or reference…"}/></div><span className="record-count">{shown.length} RECORDS</span></div>
      {loading?<div className="table-state"><span className="loader"/> Loading ledger…</div>:shown.length===0?<div className="dossier-empty"><ClipboardList size={25}/><h3>{documents.length===0?(isPurchase?"No purchases recorded yet":"No sales recorded yet"):"No matching records"}</h3><p>{isPurchase?"Record a gemstone purchase to create your acquisition history and update stock automatically.":"Create an invoice for an available stone or parcel. Stock and payments will be updated together."}</p><button className="primary-button" onClick={()=>{reset();setShowForm(true);}}><Plus size={15}/> {isPurchase?"Record first purchase":"Create first invoice"}</button></div>:
      <div className="commerce-table-wrap"><table className="commerce-table"><thead><tr><th>REFERENCE</th><th>DATE</th><th>{isPurchase?"SUPPLIER":"CUSTOMER"}</th><th>ITEMS</th><th>TOTAL</th><th>PAID</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>
        {shown.map(d=><tr key={d.id} className="commerce-clickable-row" onClick={()=>{setWhatsappUrl("");setSelectedDocument(d);}}><td><button type="button" className="commerce-document-open" onClick={e=>{e.stopPropagation();setWhatsappUrl("");setSelectedDocument(d);}}>{d.purchaseNumber||d.invoiceNumber}</button><small>{d.reference||"—"}</small></td><td>{new Date(d.purchasedAt||d.soldAt||"").toLocaleDateString("en-LK")}</td><td>{contacts.find(c=>c.id===(isPurchase?d.supplierId:d.customerId))?.name||"—"}</td><td>{d.lines?.length||0} lines</td><td className="commerce-money">{money(d.total,d.currency)}</td><td>{money(d.amountPaid,d.currency)}</td><td><span className={"commerce-status "+(d.status==="void"?"void":d.paymentStatus)}>{d.status==="void"?"Void":cap(d.paymentStatus)}</span></td><td>{d.status==="void"?<span className="commerce-paid-label">Voided</span>:Number(d.total)>Number(d.amountPaid)?<button type="button" className="commerce-payment-action" onClick={e=>{e.stopPropagation();openPayment(d);}}>Record payment</button>:<span className="commerce-paid-label">Settled</span>}</td></tr>)}
      </tbody></table></div>}
    </section>
    <footer className="dossier-footer"><span>DISANAYAKE GEM STUDIO · {isPurchase?"PURCHASE LEDGER":"SALES LEDGER"}</span><span>Amounts are shown in document currency unless stated otherwise</span></footer>
    {selectedDocument&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedDocument(null);}}><section className="item-modal commerce-detail-modal" role="dialog" aria-modal="true">
      <div className="modal-heading"><div><span className="eyebrow">{isPurchase?"PURCHASE RECORD":"SALES INVOICE"}</span><h2>{selectedDocument.purchaseNumber||selectedDocument.invoiceNumber}</h2><p>{new Date(selectedDocument.purchasedAt||selectedDocument.soldAt||"").toLocaleDateString("en-LK")} · {selectedDocument.currency}{!isPurchase&&selectedDocument.dueDate?" · Due "+selectedDocument.dueDate:""}</p></div><button className="icon-button" onClick={()=>setSelectedDocument(null)}>×</button></div>
      <div className="commerce-detail-meta"><div><span>{isPurchase?"SUPPLIER":"CUSTOMER"}</span><strong>{contacts.find(contact=>contact.id===(isPurchase?selectedDocument.supplierId:selectedDocument.customerId))?.name||"Not specified"}</strong></div><div><span>PAYMENT STATUS</span><strong>{cap(selectedDocument.paymentStatus)}</strong></div><div><span>REFERENCE</span><strong>{selectedDocument.reference||"—"}</strong></div></div>
      <div className="commerce-detail-lines"><table className="commerce-table"><thead><tr><th>ITEM</th><th>SKU</th><th>QTY</th><th>WEIGHT</th><th>{isPurchase?"UNIT COST":"UNIT PRICE"}</th><th>LINE TOTAL</th></tr></thead><tbody>{selectedDocument.lines.map(line=><tr key={line.id}><td><strong>{line.name}</strong></td><td>{line.sku}</td><td>{line.quantity}</td><td>{line.weightCt?line.weightCt+" ct":line.itemWeightCt?line.itemWeightCt+" ct":"—"}</td><td>{money(isPurchase?line.unitCost||"0":line.unitPrice||"0",selectedDocument.currency)}</td><td>{money(line.lineTotal,selectedDocument.currency)}</td></tr>)}</tbody></table></div>
      <div className="commerce-detail-total-list"><div><span>Subtotal</span><strong>{money(selectedDocument.subtotal,selectedDocument.currency)}</strong></div>{isPurchase?<div><span>Additional fees</span><strong>{money(selectedDocument.fees||"0",selectedDocument.currency)}</strong></div>:<><div><span>Discount</span><strong>{money(selectedDocument.discount||"0",selectedDocument.currency)}</strong></div><div><span>Tax ({Number(selectedDocument.taxRate)||0}%)</span><strong>{money(selectedDocument.taxAmount||"0",selectedDocument.currency)}</strong></div></>}<div><span>Document total</span><strong>{money(selectedDocument.total,selectedDocument.currency)}</strong></div><div><span>Amount paid</span><strong>{money(selectedDocument.amountPaid,selectedDocument.currency)}</strong></div><div><span>Outstanding</span><strong>{money(Math.max(0,Number(selectedDocument.total)-Number(selectedDocument.amountPaid)),selectedDocument.currency)}</strong></div></div>
      {selectedDocument.notes&&<p className="commerce-detail-notes">{selectedDocument.notes}</p>}
      {selectedDocument.payments&&selectedDocument.payments.length>0&&<section className="commerce-payment-history">
        <div className="panel-heading"><div><h3>Payment history</h3><p>Each supplier payment or customer collection has its own receipt.</p></div></div>
        <div className="billing-payments-table"><table className="commerce-table"><thead><tr><th>RECEIPT</th><th>DATE</th><th>METHOD</th><th>AMOUNT</th><th>VOUCHER</th></tr></thead><tbody>{selectedDocument.payments.map(payment=><tr key={payment.id}><td><strong>{payment.receiptNumber}</strong></td><td>{payment.paidAt}</td><td>{cap(payment.paymentMethod)}</td><td>{money(payment.amount,payment.currency)}</td><td><button className="commerce-payment-action" onClick={()=>setSelectedPayment(payment)}>View / print</button></td></tr>)}</tbody></table></div>
      </section>}

      {whatsappUrl&&<div className="order-created-link" style={{margin:"12px 0"}}><MessageCircle size={16}/><strong>WhatsApp message ready:</strong><a className="order-action primary" href={whatsappUrl} target="_blank" rel="noreferrer">Open WhatsApp to review and send</a></div>}
      <div className="modal-actions">{!isPurchase&&<><a className="secondary-button" href={"/billing?search="+encodeURIComponent(selectedDocument.invoiceNumber||"")}>Open customer invoice</a><button type="button" className="secondary-button" onClick={()=>shareSaleWhatsApp(selectedDocument)}><MessageCircle size={14}/> Prepare WhatsApp</button></>}{selectedDocument.status!=="void"&&<button type="button" className="secondary-button" disabled={saving} onClick={()=>void voidDocument(selectedDocument)}>Void & reverse stock</button>}<span className="commerce-modal-spacer"/>{selectedDocument.status!=="void"&&Number(selectedDocument.total)>Number(selectedDocument.amountPaid)&&<button type="button" className="primary-button" onClick={()=>{const doc=selectedDocument;setSelectedDocument(null);openPayment(doc);}}>Record payment</button>}<button type="button" className="secondary-button" onClick={()=>setSelectedDocument(null)}>Close</button></div>
    </section></div>}
    {selectedPayment&&selectedDocument&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedPayment(null);}}><section className="item-modal billing-detail-modal" role="dialog" aria-modal="true">
      <div className="billing-detail-actions"><button className="secondary-button" onClick={()=>setSelectedPayment(null)}>Back to document</button><button className="primary-button" onClick={()=>window.print()}>Print / Save PDF</button></div>
      <div className="billing-print-sheet"><div className="billing-document-paper">
       <div className="billing-paper-brand"><span className="billing-paper-mark billing-paper-logo"><img src="/assets/aistudio/Disanayake_-_logo_fed27c19.png" alt={profile?.businessName||"Disanayake Gem Studio"} className="brand-logo-img"/></span><div><strong>{profile?.businessName||"DISANAYAKE GEM STUDIO"}</strong><small>{isPurchase?"SUPPLIER PAYMENT VOUCHER":"CUSTOMER PAYMENT RECEIPT"}</small>{profile?.address&&<small className="billing-seller-details">{profile.address}</small>}{(profile?.phone||profile?.email)&&<small className="billing-seller-details">{[profile.phone,profile.email].filter(Boolean).join(" · ")}</small>}</div><span className="billing-paper-kind">PAYMENT RECORD</span></div>
       <div className="billing-paper-meta">
        <div><span>RECEIPT NUMBER</span><strong>{selectedPayment.receiptNumber}</strong><span>PAYMENT DATE</span><strong>{selectedPayment.paidAt}</strong></div>
        <div><span>{isPurchase?"PAID TO":"RECEIVED FROM"}</span><strong>{contacts.find(contact=>contact.id===(isPurchase?selectedDocument.supplierId:selectedDocument.customerId))?.name||"—"}</strong><span>DOCUMENT</span><strong>{selectedDocument.purchaseNumber||selectedDocument.invoiceNumber}</strong></div>
       </div>
       <div className="billing-receipt-amount"><span>{isPurchase?"AMOUNT PAID":"AMOUNT RECEIVED"}</span><strong>{money(selectedPayment.amount,selectedPayment.currency)}</strong></div>
       <div className="billing-paper-row"><span>Payment method</span><strong>{cap(selectedPayment.paymentMethod)}</strong></div>
       <div className="billing-paper-row"><span>Reference</span><strong>{selectedPayment.reference||"—"}</strong></div>
       {selectedPayment.notes&&<p className="billing-paper-notes">{selectedPayment.notes}</p>}
       <footer>{selectedDocument.purchaseNumber?"Supplier payment voucher":"Customer receipt"} · {selectedDocument.purchaseNumber?"Payment made by":"Payment received by"} {profile?.businessName||"Disanayake Gem Studio"}.{profile?.invoiceFooter&&<p>{profile.invoiceFooter}</p>}</footer>
      </div></div>
     </section></div>}
    {paymentDocument&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPaymentDocument(null);}}><section className="item-modal register-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="eyebrow">PAYMENT SETTLEMENT</span><h2>Record a payment</h2><p>Outstanding balance: {paymentDocument.currency} {Math.max(0,Number(paymentDocument.total)-Number(paymentDocument.amountPaid)).toFixed(2)}</p></div><button className="icon-button" onClick={()=>setPaymentDocument(null)}>×</button></div><form className="item-form" onSubmit={savePayment}><div className="form-grid">
      <label>Receipt / voucher number *<input required value={paymentReceiptNumber} onChange={e=>setPaymentReceiptNumber(e.target.value)}/></label>
      <label>Payment amount *<input type="number" min="0.01" max={Math.max(0,Number(paymentDocument.total)-Number(paymentDocument.amountPaid))} step="0.01" required value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/></label>
      <label>Payment date<input type="date" required value={paymentDate} onChange={e=>setPaymentDate(e.target.value)}/></label>
      <label>Payment method<select value={paymentMethodChoice} onChange={e=>setPaymentMethodChoice(e.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
      <label>Reference<input value={paymentReference} onChange={e=>setPaymentReference(e.target.value)}/></label>
    </div>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setPaymentDocument(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?"Saving…":"Save payment"}</button></div></form></section></div>}

    {verifyOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setVerifyOpen(false);}}><section className="item-modal register-modal" role="dialog" aria-modal="true">
      <div className="modal-heading"><div><span className="eyebrow">SALE VERIFICATION</span><h2>Check customer complaint / reference</h2><p>Enter the unique reference number or invoice number to verify if the purchase is genuine.</p></div><button className="icon-button" onClick={()=>setVerifyOpen(false)}>×</button></div>
      <form className="item-form" onSubmit={runVerifySale}>
        <div className="form-grid">
          <label className="full-field">Reference or Invoice Number *<input required value={verifyQuery} onChange={e=>setVerifyQuery(e.target.value)} placeholder="e.g. DGS-2026-0001-A4F2 or INV-2026-0001"/></label>
        </div>
        <div className="modal-actions" style={{marginTop:12}}><button type="button" className="secondary-button" onClick={()=>setVerifyOpen(false)}>Close</button><button type="submit" className="primary-button" disabled={verifyLoading}>{verifyLoading?"Checking…":"Verify purchase"}</button></div>
      </form>
      {verifyResult&&(
        <div style={{padding:"0 25px 23px"}}>
          {!verifyResult.verified||!verifyResult.sale?(
            <div className="form-error"><strong>Not found:</strong> No sale matching <code>{verifyResult.query}</code> was found in your records.</div>
          ):(
            <div className="customer-quick-add-panel">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                <strong style={{color:verifyResult.sale.status==="void"?"#a14c3d":"#244b3b"}}>{verifyResult.sale.status==="void"?"VOIDED / RETURNED SALE":"VERIFIED GENUINE PURCHASE"}</strong>
                <span className={"commerce-status "+(verifyResult.sale.status==="void"?"void":verifyResult.sale.paymentStatus)}>{verifyResult.sale.status==="void"?"Void":cap(verifyResult.sale.paymentStatus)}</span>
              </div>
              <div style={{fontSize:11,lineHeight:1.7,color:"#34413b"}}>
                <div><strong>Reference:</strong> {verifyResult.sale.reference||"—"} · <strong>Invoice:</strong> {verifyResult.sale.invoiceNumber}</div>
                <div><strong>Date:</strong> {verifyResult.sale.soldAt} · <strong>Customer:</strong> {verifyResult.sale.customerName||"Walk-in"} {verifyResult.sale.customerPhone?`(${verifyResult.sale.customerPhone})`:""}</div>
                <div><strong>Total:</strong> {money(verifyResult.sale.total,verifyResult.sale.currency)} · <strong>Paid:</strong> {money(verifyResult.sale.amountPaid,verifyResult.sale.currency)}</div>
                <div style={{marginTop:6}}><strong>Items:</strong> {verifyResult.sale.lines.map(l=>`${l.name} (${l.sku}${l.weightCt?", "+l.weightCt+" ct":""})`).join(", ")}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </section></div>}

    {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="item-modal commerce-modal" role="dialog" aria-modal="true">
      <div className="modal-heading"><div><span className="eyebrow">{isPurchase?"STOCK ACQUISITION":"SALES & RECEIVABLES"}</span><h2>{isPurchase?"Record a gem purchase":"Create a sales invoice"}</h2><p>{isPurchase?"Select existing stock or create a new specimen directly from the purchase.":"Select available items; stock will be checked again before the invoice is saved."}</p></div><button className="icon-button" onClick={()=>setShowForm(false)}>×</button></div>
      <form className="item-form" onSubmit={save}>
        <div className="form-grid commerce-form-grid">
          <label>{isPurchase?"Purchase number *":"Invoice number *"}<input required value={number} onChange={e=>setNumber(e.target.value)}/></label>
          <label>{isPurchase?"Supplier (optional)":"Customer (optional)"}<select value={contactId} onChange={e=>setContactId(e.target.value)}><option value="">{isPurchase?"Not specified":"Walk-in customer (optional)"}</option>{contactOptions.map(c=><option key={c.id} value={c.id}>{c.name}{c.company?" · "+c.company:""}</option>)}</select></label>
          {!isPurchase&&<div className="full-field customer-add-toggle"><button type="button" className="secondary-button" onClick={()=>setShowCustomerAdd(value=>!value)}><Plus size={14}/> {showCustomerAdd?"Close new customer form":"Add a new customer"}</button></div>}
          {!isPurchase&&showCustomerAdd&&<div className="full-field"><CustomerQuickAdd onCancel={()=>setShowCustomerAdd(false)} onCreated={customer=>{
            setContacts(current=>[customer,...current.filter(contact=>contact.id!==customer.id)]);
            setContactId(customer.id);setShowCustomerAdd(false);
          }}/></div>}
          <label>Date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
          {!isPurchase&&<label>Payment due date<input type="date" min={date} value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>}
          <label>Currency<select value={currency} onChange={e=>{const next=e.target.value;setCurrency(next);if(next==="LKR")setFx("1");}}>{["LKR","USD","EUR","GBP","AED"].map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Exchange rate to LKR<input type="number" min="0.000001" step="0.000001" required value={fx} onChange={e=>setFx(e.target.value)}/></label>
          {isPurchase?<label>Additional fees<input type="number" min="0" step="0.01" value={fees} onChange={e=>setFees(e.target.value)}/></label>:<><label>Discount<input type="number" min="0" step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><label>Tax rate (%)<input type="number" min="0" max="100" step="0.001" value={taxRate} onChange={e=>setTaxRate(e.target.value)}/><small>Enter only the rate applicable to this sale.</small></label></>}
          <label>Amount paid<input type="number" min="0" step="0.01" value={amountPaid} onChange={e=>setAmountPaid(e.target.value)}/></label>
          <label>Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label>
          <label>{isPurchase?"External reference":"Unique verification ref *"}<input value={reference} onChange={e=>setReference(e.target.value)} placeholder={isPurchase?"Receipt / bank / note reference":"AUTO (auto-generates unique ref)"}/></label>
          <label className="full-field">Document notes<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
        </div>
        <div className="commerce-lines-heading"><div><h3>{isPurchase?"Purchased stock":"Items sold"}</h3><p>{isPurchase?"A separate record is best for each identifiable stone or parcel.":"One line per specimen; parcels can be sold by partial carat weight."}</p></div><button type="button" className="secondary-button" onClick={()=>setLines(all=>[...all,freshLine()])}><Plus size={14}/> Add line</button></div>
        <div className="commerce-line-list">{lines.map((line,index)=><article className="commerce-line-card" key={index}>
          <div className="commerce-line-top"><strong>Line {index+1}</strong>{isPurchase&&<select value={line.mode} onChange={e=>setLine(index,{mode:e.target.value as "new"|"existing",itemId:""})}><option value="new">Create new specimen</option><option value="existing">Add to existing record</option></select>}{lines.length>1&&<button type="button" className="commerce-remove" onClick={()=>setLines(all=>all.filter((_,i)=>i!==index))}>Remove</button>}</div>
          {isPurchase&&line.mode==="new"?<div className="form-grid">
            <label>SKU / reference *<input required value={line.sku} onChange={e=>setLine(index,{sku:e.target.value})} placeholder="e.g. GEM-0001"/></label>
            <label>Specimen name *<input required value={line.name} onChange={e=>setLine(index,{name:e.target.value})} placeholder="e.g. Blue sapphire"/></label>
            <label>Record type<select value={line.itemType} onChange={e=>setLine(index,{itemType:e.target.value,quantity:["gem_parcel","gemstone"].includes(e.target.value)?"1":line.quantity})}><option value="gemstone">Individual gemstone</option><option value="gem_parcel">Gem parcel</option><option value="jewellery">Finished jewellery</option><option value="precious_metal">Precious metal</option><option value="tool">Tool</option><option value="workshop_material">Workshop material</option></select></label>
            <label>Species<input value={line.species} onChange={e=>setLine(index,{species:e.target.value})} placeholder="e.g. Corundum"/></label>
            <label>Variety<input value={line.variety} onChange={e=>setLine(index,{variety:e.target.value})} placeholder="e.g. Sapphire"/></label>
            <label>Colour<input value={line.colour} onChange={e=>setLine(index,{colour:e.target.value})} placeholder="e.g. Blue"/></label>
            <label>Form<select value={line.form} onChange={e=>setLine(index,{form:e.target.value})}><option value="rough">Rough</option><option value="faceted">Faceted</option><option value="cabochon">Cabochon</option><option value="beads">Beads</option><option value="other">Other</option></select></label>
            <label>Origin / source<input value={line.origin} onChange={e=>setLine(index,{origin:e.target.value})} placeholder="e.g. Ratnapura (as reported)"/></label>
            {["gemstone","gem_parcel"].includes(line.itemType)&&<label>Weight (ct)<input type="number" min="0.001" step="0.001" required={line.itemType==="gem_parcel"} value={line.weightCt} onChange={e=>setLine(index,{weightCt:e.target.value})}/><small>{line.itemType==="gem_parcel"?"Required parcel weight.":"Record the specimen's carat weight when known."}</small></label>}
            <label>Quantity<input type="number" min="1" step="1" required disabled={["gem_parcel","gemstone"].includes(line.itemType)} value={line.quantity} onChange={e=>setLine(index,{quantity:e.target.value})}/></label>
            <label>Unit acquisition cost *<input type="number" min="0.01" step="0.01" required value={line.unitCost} onChange={e=>setLine(index,{unitCost:e.target.value})}/></label>
          </div>:<div className="form-grid">
            <label className="full-field">{isPurchase?"Existing specimen":"Available specimen"}<select required value={line.itemId} onChange={e=>setLine(index,{itemId:e.target.value,quantity:"1",weightCt:""})}><option value="">Select inventory item</option>{(isPurchase?items.filter(i=>["in_stock","out_of_stock"].includes(i.status)):itemOptions).map(i=><option key={i.id} value={i.id}>{i.name} · {i.sku}{i.weightCt?" · "+i.weightCt+" ct":""}</option>)}</select></label>
            {line.itemId&&(()=>{const item=items.find(i=>i.id===line.itemId);return item?.itemType==="gem_parcel"?<label>Parcel weight (ct) *<input type="number" min="0.001" max={item.weightCt||undefined} step="0.001" required value={line.weightCt} onChange={e=>setLine(index,{weightCt:e.target.value,quantity:"1"})}/></label>:item?.itemType==="gemstone"?<label>Quantity<input type="number" min="1" max="1" value="1" disabled required/><small>One individually tracked gemstone per specimen record.</small></label>:<label>Quantity<input type="number" min="1" max={item?.quantity||1000000} required value={line.quantity} onChange={e=>setLine(index,{quantity:e.target.value})}/></label>;})()}
            {isPurchase?<label>Unit acquisition cost *<input type="number" min="0.01" step="0.01" required value={line.unitCost} onChange={e=>setLine(index,{unitCost:e.target.value})}/></label>:<label>{items.find(i=>i.id===line.itemId)?.itemType==="gem_parcel"?"Total sale price *":"Unit sale price *"}<input type="number" min="0.01" step="0.01" required value={line.unitPrice} onChange={e=>setLine(index,{unitPrice:e.target.value})}/></label>}
          </div>}
          <label className="commerce-line-note">Line notes<input value={line.notes} onChange={e=>setLine(index,{notes:e.target.value})}/></label>
        </article>)}</div>
        <div className="commerce-totals"><div><span>Subtotal</span><strong>{money(subtotal,currency)}</strong></div>{isPurchase?<div><span>Fees</span><strong>{money(fees,currency)}</strong></div>:<><div><span>Discount</span><strong>− {money(discount,currency)}</strong></div><div><span>Tax ({Number(taxRate)||0}%)</span><strong>{money(taxAmount,currency)}</strong></div></>}<div><span>Document total</span><strong>{money(total,currency)}</strong></div><div><span>Outstanding after payment</span><strong>{money(Math.max(0,total-paid),currency)}</strong></div></div>
        {error&&<div className="form-error">{error}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={submitting}>{submitting?"Saving…":isPurchase?"Receive stock & save purchase":"Complete sale & invoice"}<ArrowRight size={16}/></button></div>
      </form>
    </section></div>}
  </main>;
}
