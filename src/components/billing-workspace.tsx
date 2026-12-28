"use client";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
} from "lucide-react";
import { CustomerQuickAdd } from "@/components/customer-quick-add";
import { businessDate } from "@/lib/dates";

type Contact = {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  contactType: string;
};
type BusinessProfile = {
  businessName: string;
  registeredName: string | null;
  businessRegistrationNumber: string | null;
  taxRegistrationNumber: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  invoiceFooter: string | null;
};
type Order = {
  id: string;
  orderNumber: string;
  title: string;
  orderType: string;
  customerId: string;
  currency: string;
  exchangeRateToLkr: string;
  quotedAmount: string | null;
  depositPaid: string;
  dueDate: string | null;
};
type InventoryOption = {
  id: string;
  sku: string;
  name: string;
  itemType: string;
  weightCt: string | null;
  unit: string;
  askingPriceLkr: string | null;
  status: string;
};
type DiscountType = "none" | "percent" | "fixed";
type LineType = "service" | "custom_item" | "gem" | "jewellery" | "other";

type LineForm = {
  itemId: string;
  lineType: LineType;
  description: string;
  quantity: string;
  unit: string;
  originalUnitPrice: string;
  discountType: DiscountType;
  discountValue: string;
  unitPrice: string;
  notes: string;
};
type BillingLine = {
  id: string;
  itemId?: string | null;
  lineType: string;
  description: string;
  quantity: string;
  unit: string;
  originalUnitPrice?: string | null;
  discountType?: string | null;
  discountValue?: string | null;
  discountAmount?: string | null;
  unitPrice: string;
  lineTotal: string;
  notes: string | null;
};
type Payment = {
  id: string;
  receiptNumber: string;
  amount: string;
  currency: string;
  paidAt: string;
  paymentMethod: string;
  reference: string | null;
  notes: string | null;
  isOpeningBalance: boolean;
};
type Document = {
  id: string;
  source: "service" | "sale";
  customerId: string | null;
  customerOrderId: string | null;
  documentNumber: string;
  documentType: string;
  status: string;
  issueDate: string;
  dueDate: string | null;
  currency: string;
  exchangeRateToLkr: string;
  subtotal: string;
  grossSubtotal?: string | null;
  totalLineDiscount?: string | null;
  discountType?: string | null;
  discountValue?: string | null;
  discount: string;
  taxRate: string;
  taxAmount: string;
  total: string;
  amountPaid: string;
  convertedToInvoiceNumber: string | null;
  reference?: string | null;
  terms: string | null;
  notes: string | null;
  customerName: string | null;
  customerCompany: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  customerAddress: string | null;
  orderNumber: string | null;
  orderTitle: string | null;
  orderType: string | null;
  lines: BillingLine[];
  payments: Payment[];
};
type SaleRecord = {
  id: string;
  status?: string;
  customerId: string | null;
  invoiceNumber: string;
  soldAt: string;
  dueDate: string | null;
  currency: string;
  exchangeRateToLkr: string;
  subtotal: string;
  discount: string;
  taxRate: string;
  taxAmount: string;
  total: string;
  amountPaid: string;
  paymentStatus: string;
  reference: string | null;
  notes: string | null;
  lines: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    quantity: number;
    weightCt: string | null;
    itemWeightCt: string | null;
    unitPrice: string;
    lineTotal: string;
    notes: string | null;
  }[];
  payments: Payment[];
};

const LOGO_SRC = "/assets/aistudio/Disanayake_-_logo_fed27c19.png";

const LINE_TYPE_LABELS: Record<string, string> = {
  service: "Service",
  custom_item: "Custom Item",
  gem: "Gemstone",
  jewellery: "Jewellery",
  other: "Other Charge",
};

const QUICK_PRESETS: Array<{
  label: string;
  lineType: LineType;
  description: string;
  unit: string;
}> = [
  { label: "Cutting", lineType: "service", description: "Gemstone cutting", unit: "ct" },
  { label: "Preforming", lineType: "service", description: "Gemstone preforming", unit: "ct" },
  { label: "Faceting", lineType: "service", description: "Gemstone faceting", unit: "ct" },
  { label: "Recut / Repolish", lineType: "service", description: "Recutting & repolishing service", unit: "stone" },
  { label: "Heat Treatment", lineType: "service", description: "Gemstone heat treatment", unit: "lot" },
  { label: "Lab Certificate", lineType: "service", description: "Gemological testing & certificate", unit: "cert" },
  { label: "Jewellery Setting", lineType: "service", description: "Custom jewellery setting / mounting", unit: "piece" },
  { label: "Valuation Fee", lineType: "service", description: "Gemstone appraisal & valuation", unit: "stone" },
  { label: "Custom Item", lineType: "custom_item", description: "Custom / non-inventory item", unit: "pcs" },
  { label: "Courier / Delivery", lineType: "other", description: "Insured courier & delivery", unit: "trip" },
];

const today = () => businessDate();
const number = (_prefix: string) => "AUTO";
const freshLine = (preset?: Partial<LineForm>): LineForm => ({
  itemId: "",
  lineType: "service",
  description: "",
  quantity: "1",
  unit: "service",
  originalUnitPrice: "",
  discountType: "none",
  discountValue: "",
  unitPrice: "",
  notes: "",
  ...preset,
});
const cap = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const fmt = (value: string | number, currency = "LKR") =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function normalizeWhatsApp(value: string) {
  const digits = value.replace(/\D/g, "");
  if (value.trim().startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return "94" + digits.slice(1);
  if (digits.length === 9) return "94" + digits;
  return digits;
}

function isOverdue(document: Document) {
  return (
    document.documentType === "invoice" &&
    Number(document.total) > Number(document.amountPaid) + 0.005 &&
    Boolean(document.dueDate && document.dueDate < today()) &&
    document.status !== "void"
  );
}
function statusLabel(document: Document) {
  if (isOverdue(document)) return "Overdue";
  return cap(document.status);
}
function statusClass(document: Document) {
  return isOverdue(document) ? "overdue" : document.status.replaceAll("_", "-");
}

function calcLineMetrics(line: LineForm) {
  const qty = Math.max(0, Number(line.quantity) || 0);
  const actualUnit = Math.max(0, Number(line.originalUnitPrice !== "" ? line.originalUnitPrice : line.unitPrice) || 0);
  const finalUnit = Math.max(0, Number(line.unitPrice !== "" ? line.unitPrice : line.originalUnitPrice) || 0);
  const grossLine = round2(qty * actualUnit);
  const lineTotal = round2(qty * finalUnit);
  const discountAmount = round2(Math.max(0, grossLine - lineTotal));
  const discountPct = grossLine > 0 ? round2((discountAmount / grossLine) * 100) : 0;
  return { qty, actualUnit, finalUnit, grossLine, lineTotal, discountAmount, discountPct };
}

function docLineTotals(document: Document) {
  const computedGross = round2(
    document.lines.reduce((sum, l) => {
      const orig = Number(l.originalUnitPrice ?? l.unitPrice) || 0;
      return sum + (Number(l.quantity) || 0) * orig;
    }, 0)
  );
  const grossSubtotal =
    document.grossSubtotal !== undefined && document.grossSubtotal !== null
      ? Number(document.grossSubtotal)
      : computedGross;
  const totalLineDiscount =
    document.totalLineDiscount !== undefined && document.totalLineDiscount !== null
      ? Number(document.totalLineDiscount)
      : round2(Math.max(0, computedGross - Number(document.subtotal)));
  const invoiceDiscount = Number(document.discount) || 0;
  const totalSavings = round2(totalLineDiscount + invoiceDiscount);
  const hasLineDiscounts = document.lines.some((l) => {
    const orig = Number(l.originalUnitPrice ?? l.unitPrice) || 0;
    const unit = Number(l.unitPrice) || 0;
    return orig > unit + 0.005 || Number(l.discountAmount || 0) > 0.005;
  });
  return { grossSubtotal, totalLineDiscount, invoiceDiscount, totalSavings, hasLineDiscounts };
}

export function BillingWorkspace() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryOption[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showCustomerAdd, setShowCustomerAdd] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"rejected" | "void" | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [manualWhatsAppUrl, setManualWhatsAppUrl] = useState("");

  const [documentType, setDocumentType] = useState("invoice");
  const [documentNumber, setDocumentNumber] = useState(() => number("SVC"));
  const [customerId, setCustomerId] = useState("");
  const [customerOrderId, setCustomerOrderId] = useState("");
  const [issueDate, setIssueDate] = useState(today());
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("LKR");
  const [fx, setFx] = useState("1");
  const [discountType, setDiscountType] = useState<"fixed" | "percent">("fixed");
  const [discountInput, setDiscountInput] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
  const [terms, setTerms] = useState("Payment is due by the date stated above.");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineForm[]>([freshLine()]);
  const [amountReceived, setAmountReceived] = useState("0");
  const [paymentDocumentId, setPaymentDocumentId] = useState("");
  const [paymentReceiptNumber, setPaymentReceiptNumber] = useState(() => number("RCT"));
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today());
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [billingRes, contactRes, orderRes, salesRes, settingsRes, inventoryRes] = await Promise.all([
        fetch("/api/billing", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
        fetch("/api/customer-orders", { cache: "no-store" }),
        fetch("/api/sales", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/inventory", { cache: "no-store" }),
      ]);
      const [billingBody, contactBody, orderBody, salesBody, settingsBody, inventoryBody] = await Promise.all([
        billingRes.json(),
        contactRes.json(),
        orderRes.json(),
        salesRes.json(),
        settingsRes.json(),
        inventoryRes.ok ? inventoryRes.json() : Promise.resolve({ items: [] }),
      ]);
      if (!billingRes.ok || !contactRes.ok || !orderRes.ok || !salesRes.ok || !settingsRes.ok) {
        throw new Error(
          billingBody.error ||
            contactBody.error ||
            orderBody.error ||
            salesBody.error ||
            settingsBody.error ||
            "Unable to load billing records."
        );
      }
      setProfile(settingsBody.settings || null);
      setInventoryItems((inventoryBody.items || []) as InventoryOption[]);
      const serviceDocuments: Document[] = (billingBody.documents || []).map((document: Document) => ({
        ...document,
        source: "service",
      }));
      const saleRows = (salesBody.sales || []) as SaleRecord[];
      const productDocuments: Document[] = saleRows.map((sale: SaleRecord) => {
        const customer = (contactBody.contacts || []).find((contact: Contact) => contact.id === sale.customerId);
        const salePayments = sale.payments?.length
          ? sale.payments
          : Number(sale.amountPaid) > 0
            ? [
                {
                  id: "previous-" + sale.id,
                  receiptNumber: "Not recorded",
                  amount: sale.amountPaid,
                  currency: sale.currency,
                  paidAt: sale.soldAt,
                  paymentMethod: "Previously recorded",
                  reference: sale.reference,
                  notes: "This payment predates itemised receipt history; no individual receipt was recorded.",
                  isOpeningBalance: false,
                },
              ]
            : [];
        return {
          id: sale.id,
          source: "sale",
          customerId: sale.customerId || "",
          customerOrderId: null,
          documentNumber: sale.invoiceNumber,
          documentType: "invoice",
          status:
            sale.status === "void"
              ? "void"
              : sale.paymentStatus === "paid"
                ? "paid"
                : sale.paymentStatus === "partial"
                  ? "partially_paid"
                  : "issued",
          issueDate: sale.soldAt,
          dueDate: sale.dueDate || null,
          currency: sale.currency,
          exchangeRateToLkr: sale.exchangeRateToLkr,
          subtotal: sale.subtotal,
          grossSubtotal: sale.subtotal,
          totalLineDiscount: "0",
          discountType: "fixed",
          discountValue: sale.discount,
          discount: sale.discount,
          taxRate: sale.taxRate || "0",
          taxAmount: sale.taxAmount || "0",
          total: sale.total,
          amountPaid: sale.amountPaid,
          convertedToInvoiceNumber: null,
          reference: sale.reference || null,
          terms: null,
          notes: sale.notes,
          customerName: customer?.name || "Walk-in customer",
          customerCompany: customer?.company || null,
          customerPhone: customer?.phone || null,
          customerEmail: customer?.email || null,
          customerAddress: customer?.address || null,
          orderNumber: null,
          orderTitle: null,
          orderType: null,
          lines: sale.lines.map((line) => ({
            id: line.id,
            lineType: "gem",
            description: line.name + " · " + line.sku,
            quantity: String(line.quantity),
            unit: line.weightCt ? "parcel" : line.unit || "pcs",
            originalUnitPrice: line.unitPrice,
            discountType: "none",
            discountValue: "0",
            discountAmount: "0",
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
            notes:
              [
                line.weightCt
                  ? "Weight sold: " + line.weightCt + " ct"
                  : line.itemWeightCt
                    ? "Gem weight: " + line.itemWeightCt + " ct"
                    : "",
                line.notes || "",
              ]
                .filter(Boolean)
                .join(" · ") || null,
          })),
          payments: salePayments,
        } as Document;
      });
      setDocuments(
        [...serviceDocuments, ...productDocuments].sort(
          (a, b) => b.issueDate.localeCompare(a.issueDate) || b.documentNumber.localeCompare(a.documentNumber)
        )
      );
      setContacts(contactBody.contacts || []);
      setOrders(orderBody.orders || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load billing records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const search = params.get("search");
    if (search) setQuery(search);
    if (params.get("new") === "1") {
      resetForm();
      setShowCreate(true);
    }
    void refresh();
  }, []);

  const selected = documents.find((document) => document.id === selectedId) || null;
  const paymentDocument = documents.find((document) => document.id === paymentDocumentId) || null;
  const invoices = documents.filter((document) => document.documentType === "invoice" && document.status !== "void");
  const outstanding = invoices.reduce(
    (sum, document) =>
      sum + Math.max(0, Number(document.total) - Number(document.amountPaid)) * Number(document.exchangeRateToLkr || 1),
    0
  );
  const overdue = invoices.filter(isOverdue).length;
  const quotations = documents.filter((document) => document.documentType === "quotation" && document.status === "sent").length;
  const issuedThisMonth = invoices
    .filter((document) => document.issueDate.slice(0, 7) === today().slice(0, 7))
    .reduce((sum, document) => sum + Number(document.total) * Number(document.exchangeRateToLkr || 1), 0);

  const shown = useMemo(
    () =>
      documents.filter((document) => {
        const matchesFilter =
          filter === "all" ||
          (filter === "quotation" && document.documentType === "quotation") ||
          (filter === "invoice" && document.documentType === "invoice") ||
          (filter === "service" && document.source === "service" && document.documentType === "invoice") ||
          (filter === "product" && document.source === "sale") ||
          (filter === "outstanding" &&
            document.documentType === "invoice" &&
            Number(document.total) > Number(document.amountPaid) + 0.005 &&
            document.status !== "void") ||
          (filter === "paid" && document.documentType === "invoice" && document.status === "paid") ||
          (filter === "overdue" && isOverdue(document));
        const term = query.trim().toLowerCase();
        const matchesQuery =
          !term ||
          [
            document.documentNumber,
            document.reference || "",
            document.customerName || "",
            document.customerCompany || "",
            document.customerPhone || "",
            document.orderNumber || "",
            document.orderTitle || "",
            ...document.lines.map((line) => line.description),
          ].some((value) => value.toLowerCase().includes(term));
        return matchesFilter && matchesQuery;
      }),
    [documents, filter, query]
  );

  // Live totals for the Quick Bill builder
  const lineSummaries = lines.map(calcLineMetrics);
  const grossSubtotal = round2(lineSummaries.reduce((sum, m) => sum + m.grossLine, 0));
  const totalLineDiscount = round2(lineSummaries.reduce((sum, m) => sum + m.discountAmount, 0));
  const subtotal = round2(lineSummaries.reduce((sum, m) => sum + m.lineTotal, 0));
  const invoiceDiscountInputNum = Math.max(0, Number(discountInput) || 0);
  const discountValue =
    discountType === "percent"
      ? round2(subtotal * (Math.min(100, invoiceDiscountInputNum) / 100))
      : round2(invoiceDiscountInputNum);
  const discountTooLarge = discountValue > subtotal + 0.005;
  const totalSavings = round2(totalLineDiscount + Math.min(subtotal, discountValue));
  const taxable = Math.max(0, round2(subtotal - discountValue));
  const taxAmount = round2((taxable * (Number(taxRate) || 0)) / 100);
  const total = round2(taxable + taxAmount);

  const linkedOrders = customerId ? orders.filter((order) => order.customerId === customerId) : orders;
  const selectedOrder = linkedOrders.find((order) => order.id === customerOrderId) || null;
  const carriedDeposit = documentType === "invoice" ? Number(selectedOrder?.depositPaid || 0) : 0;
  const amountReceivedValue = Math.max(0, Number(amountReceived) || 0);
  const maxAmountReceived = Math.max(0, round2(total - carriedDeposit));
  const paymentTooLarge = amountReceivedValue > maxAmountReceived + 0.005;
  const balanceAfterIssue = Math.max(0, round2(total - carriedDeposit - amountReceivedValue));

  function resetForm() {
    setDocumentType("invoice");
    setDocumentNumber(number("SVC"));
    setCustomerId("");
    setCustomerOrderId("");
    setShowCustomerAdd(false);
    setIssueDate(today());
    setDueDate("");
    setCurrency("LKR");
    setFx("1");
    setDiscountType("fixed");
    setDiscountInput("0");
    setTaxRate("0");
    setTerms("Payment is due by the date stated above.");
    setNotes("");
    setLines([freshLine()]);
    setAmountReceived("0");
    setPaymentMethod("cash");
    setPaymentReference("");
    setError("");
  }

  function updateLine(index: number, next: LineForm) {
    setLines((current) => current.map((line, i) => (i === index ? next : line)));
  }

  function applyActualPriceChange(index: number, value: string) {
    const line = lines[index];
    const actual = Math.max(0, Number(value) || 0);
    const qty = Math.max(0.001, Number(line.quantity) || 1);
    let nextUnit = line.unitPrice;
    if (line.discountType === "percent") {
      const pct = Math.min(100, Math.max(0, Number(line.discountValue) || 0));
      nextUnit = value === "" ? "" : String(round2(actual * (1 - pct / 100)));
    } else if (line.discountType === "fixed") {
      const flat = Math.max(0, Number(line.discountValue) || 0);
      nextUnit = value === "" ? "" : String(round2(Math.max(0, actual - flat / qty)));
    } else {
      nextUnit = value;
    }
    updateLine(index, { ...line, originalUnitPrice: value, unitPrice: nextUnit });
  }

  function applyDiscountChange(index: number, nextType: DiscountType, nextVal: string) {
    const line = lines[index];
    const actual = Math.max(0, Number(line.originalUnitPrice !== "" ? line.originalUnitPrice : line.unitPrice) || 0);
    const qty = Math.max(0.001, Number(line.quantity) || 1);
    const grossLine = round2(actual * qty);
    let effectiveVal = nextVal;
    let nextUnit = line.unitPrice;
    if (nextType === "none") {
      nextUnit = line.originalUnitPrice !== "" ? line.originalUnitPrice : line.unitPrice;
      updateLine(index, { ...line, discountType: "none", discountValue: "", unitPrice: nextUnit });
      return;
    }
    // When toggling between fixed amount and %, convert the existing discount so the final price stays consistent.
    if (nextType !== line.discountType && line.discountValue !== "") {
      const currentNum = Math.max(0, Number(line.discountValue) || 0);
      if (line.discountType === "fixed" && nextType === "percent") {
        effectiveVal = grossLine > 0 && currentNum > 0 ? String(Math.min(100, round2((currentNum / grossLine) * 100))) : "";
      } else if (line.discountType === "percent" && nextType === "fixed") {
        const pct = Math.min(100, currentNum);
        effectiveVal = grossLine > 0 && pct > 0 ? String(round2(grossLine * (pct / 100))) : "";
      }
    }
    if (nextType === "percent") {
      const pct = Math.min(100, Math.max(0, Number(effectiveVal) || 0));
      nextUnit = actual > 0 || line.originalUnitPrice !== "" ? String(round2(actual * (1 - pct / 100))) : "";
    } else {
      const flat = Math.max(0, Number(effectiveVal) || 0);
      nextUnit = actual > 0 || line.originalUnitPrice !== "" ? String(round2(Math.max(0, actual - flat / qty))) : "";
    }
    updateLine(index, { ...line, discountType: nextType, discountValue: effectiveVal, unitPrice: nextUnit });
  }

  function applyDiscountedUnitPriceChange(index: number, value: string) {
    const line = lines[index];
    if (value === "") {
      updateLine(index, { ...line, unitPrice: "", discountType: "none", discountValue: "" });
      return;
    }
    const finalUnit = Math.max(0, Number(value) || 0);
    const actualRaw = line.originalUnitPrice;
    if (actualRaw === "") {
      // First time user enters price in Final box — keep Actual matched
      updateLine(index, { ...line, originalUnitPrice: value, unitPrice: value, discountType: "none", discountValue: "" });
      return;
    }
    const actual = Math.max(0, Number(actualRaw) || 0);
    const qty = Math.max(0.001, Number(line.quantity) || 1);
    if (actual > finalUnit + 0.004) {
      const pct = Math.min(100, round2(((actual - finalUnit) / actual) * 100));
      const reconstructed = round2(actual * (1 - pct / 100));
      if (Math.abs(reconstructed - round2(finalUnit)) <= 0.005) {
        updateLine(index, { ...line, unitPrice: value, discountType: "percent", discountValue: String(pct) });
      } else {
        // Repeating decimal (e.g. 1000 -> 666.67): keep exact total discount while UI still displays calculated %
        const totalDiff = round2((actual - finalUnit) * qty);
        updateLine(index, { ...line, unitPrice: value, discountType: "fixed", discountValue: String(totalDiff) });
      }
    } else {
      updateLine(index, { ...line, unitPrice: value, discountType: "none", discountValue: "" });
    }
  }

  function applyQtyChange(index: number, value: string) {
    const line = lines[index];
    if (line.discountType === "fixed" && line.originalUnitPrice !== "") {
      const qty = Math.max(0.001, Number(value) || 1);
      const actual = Math.max(0, Number(line.originalUnitPrice) || 0);
      const flat = Math.max(0, Number(line.discountValue) || 0);
      const nextUnit = String(round2(Math.max(0, actual - flat / qty)));
      updateLine(index, { ...line, quantity: value, unitPrice: nextUnit });
      return;
    }
    updateLine(index, { ...line, quantity: value });
  }

  function pickInventoryItem(index: number, itemId: string) {
    const line = lines[index];
    if (!itemId) {
      updateLine(index, { ...line, itemId: "" });
      return;
    }
    const item = inventoryItems.find((candidate) => candidate.id === itemId);
    if (!item) return;
    const price = item.askingPriceLkr && Number(item.askingPriceLkr) > 0 ? String(round2(Number(item.askingPriceLkr))) : "";
    const lineType: LineType =
      item.itemType === "jewellery" ? "jewellery" : item.itemType === "gemstone" || item.itemType === "gem_parcel" ? "gem" : "custom_item";
    const noteParts = [
      item.sku ? `SKU: ${item.sku}` : "",
      item.weightCt ? `${item.weightCt} ct` : "",
      "Reference only — stock not deducted",
    ].filter(Boolean);
    updateLine(index, {
      ...line,
      itemId: item.id,
      lineType,
      description: item.name,
      unit: item.unit || (item.weightCt ? "ct" : "pcs"),
      originalUnitPrice: price || line.originalUnitPrice,
      unitPrice: price || line.unitPrice,
      discountType: "none",
      discountValue: "",
      notes: noteParts.join(" · "),
    });
  }

  function addPresetLine(preset: (typeof QUICK_PRESETS)[number]) {
    setLines((current) => {
      if (current.length === 1 && !current[0].description.trim() && !current[0].originalUnitPrice && !current[0].unitPrice) {
        return [freshLine({ lineType: preset.lineType, description: preset.description, unit: preset.unit })];
      }
      return [...current, freshLine({ lineType: preset.lineType, description: preset.description, unit: preset.unit })];
    });
  }

  function duplicateDocument(doc: Document) {
    resetForm();
    setDocumentType(doc.documentType === "quotation" ? "quotation" : "invoice");
    setDocumentNumber("AUTO");
    setCustomerId(doc.customerId || "");
    setIssueDate(today());
    setDueDate("");
    setCurrency(doc.currency || "LKR");
    setFx(doc.exchangeRateToLkr || "1");
    setDiscountType(doc.discountType === "percent" ? "percent" : "fixed");
    setDiscountInput(doc.discountValue ?? doc.discount ?? "0");
    setTaxRate(doc.taxRate || "0");
    setTerms(doc.terms || "Payment is due by the date stated above.");
    setNotes(doc.notes || "");
    setLines(
      doc.lines.length
        ? doc.lines.map((line) => ({
            itemId: line.itemId || "",
            lineType: (["service", "custom_item", "gem", "jewellery", "other"].includes(line.lineType)
              ? line.lineType
              : "custom_item") as LineType,
            description: line.description,
            quantity: line.quantity,
            unit: line.unit || "pcs",
            originalUnitPrice: line.originalUnitPrice ?? line.unitPrice,
            discountType: (["none", "percent", "fixed"].includes(line.discountType || "none")
              ? line.discountType || "none"
              : "none") as DiscountType,
            discountValue: line.discountValue && Number(line.discountValue) > 0 ? line.discountValue : "",
            unitPrice: line.unitPrice,
            notes: line.notes || "",
          }))
        : [freshLine()]
    );
    setSelectedId("");
    setSelectedReceipt(null);
    setShowCreate(true);
    setNotice(`Duplicated ${doc.documentNumber} into a new draft.`);
  }

  function chooseOrder(id: string) {
    setCustomerOrderId(id);
    const order = orders.find((candidate) => candidate.id === id);
    if (order) {
      setCustomerId(order.customerId);
      setCurrency(order.currency || "LKR");
      setFx(order.exchangeRateToLkr || "1");
      setDueDate(order.dueDate || "");
      if (lines.length === 1 && !lines[0].description.trim()) {
        setLines([{ ...lines[0], description: order.title }]);
      }
    }
  }

  function openPayment(document: Document) {
    setPaymentDocumentId(document.id);
    setPaymentReceiptNumber(number("RCT"));
    setPaymentAmount(String(round2(Math.max(0, Number(document.total) - Number(document.amountPaid)))));
    setPaymentDate(today());
    setPaymentMethod("cash");
    setPaymentReference("");
    setPaymentNotes("");
    setSelectedReceipt(null);
    setError("");
    setShowPayment(true);
  }

  async function createDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          documentNumber,
          customerId: customerId || undefined,
          customerOrderId: customerOrderId || undefined,
          issueDate,
          dueDate: dueDate || undefined,
          currency,
          exchangeRateToLkr: Number(fx),
          discountType,
          discountValue: invoiceDiscountInputNum,
          discount: discountValue,
          taxRate: Number(taxRate) || 0,
          amountReceived: documentType === "invoice" ? amountReceivedValue : 0,
          paymentMethod,
          paymentReference: paymentReference || undefined,
          terms: terms || undefined,
          notes: notes || undefined,
          lines: lines.map((line) => {
            const actual = Number(line.originalUnitPrice !== "" ? line.originalUnitPrice : line.unitPrice) || 0;
            const finalUnit = Number(line.unitPrice !== "" ? line.unitPrice : line.originalUnitPrice) || 0;
            return {
              itemId: line.itemId || undefined,
              lineType: line.lineType,
              description: line.description.trim(),
              quantity: Number(line.quantity),
              unit: line.unit.trim() || "pcs",
              originalUnitPrice: actual,
              discountType: line.discountType,
              discountValue: Number(line.discountValue) || 0,
              unitPrice: finalUnit,
              notes: line.notes.trim() || undefined,
            };
          }),
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        const messages: Record<string, string> = {
          duplicate_document_number: "That document number is already in use.",
          billing_order_already_invoiced: "This service order already has an active invoice. Open that invoice to record further payments.",
          billing_opening_deposit_exceeds_total: "The order's recorded deposit is higher than this invoice total.",
          payment_exceeds_balance: "The amount received exceeds the balance available after the existing order deposit.",
          discount_exceeds_subtotal: "Discount cannot exceed the line subtotal.",
          billing_item_not_found: "One of the linked inventory items could not be found.",
        };
        throw new Error(messages[body.error] || body.error || "Unable to create billing document.");
      }
      setShowCreate(false);
      setSelectedId(body.document.id);
      setSelectedReceipt(null);
      resetForm();
      setNotice(
        documentType === "quotation"
          ? "Quotation created. No inventory was changed."
          : amountReceivedValue > 0
            ? "Quick bill issued, payment recorded and receipt created. No inventory was changed."
            : "Quick bill issued. No inventory was changed."
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create billing document.");
    } finally {
      setSaving(false);
    }
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentDocument) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const paymentEndpoint =
        paymentDocument.source === "sale"
          ? "/api/sales/" + paymentDocument.id + "/payments"
          : "/api/billing/" + paymentDocument.id + "/payments";
      const response = await fetch(paymentEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiptNumber: paymentReceiptNumber,
          amount: Number(paymentAmount),
          paidAt: paymentDate,
          paymentMethod,
          reference: paymentReference || undefined,
          notes: paymentNotes || undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        const messages: Record<string, string> = {
          payment_exceeds_balance: "Payment cannot exceed the outstanding invoice balance.",
          duplicate_receipt_number: "That receipt number is already in use.",
          billing_document_not_payable: "This invoice is no longer payable.",
        };
        throw new Error(messages[body.error] || body.error || "Unable to record payment.");
      }
      setShowPayment(false);
      setPaymentDocumentId("");
      setSelectedId(paymentDocument.id);
      setNotice("Payment recorded, receipt created and Cashbook updated.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to record payment.");
    } finally {
      setSaving(false);
    }
  }

  async function convertQuote(document: Document) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/billing/" + document.id + "/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentNumber: "AUTO",
          issueDate: today(),
          dueDate: document.dueDate && document.dueDate >= today() ? document.dueDate : undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(
          body.error === "billing_order_already_invoiced"
            ? "This order already has an invoice."
            : body.error || "Unable to convert quotation."
        );
      }
      setSelectedId(body.invoice.id);
      setSelectedReceipt(null);
      setNotice("Quotation converted to invoice " + (body.invoice?.documentNumber || "") + ".");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to convert quotation.");
    } finally {
      setSaving(false);
    }
  }

  async function executeStatusChange(document: Document, status: "rejected" | "void") {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/billing/" + document.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to update document.");
      setConfirmAction(null);
      setSelectedId("");
      setNotice(status === "rejected" ? "Quotation marked as rejected." : "Document voided.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update document.");
    } finally {
      setSaving(false);
    }
  }

  function shareWhatsApp(document: Document) {
    const phone = normalizeWhatsApp(document.customerPhone || "");
    const balance = Math.max(0, round2(Number(document.total) - Number(document.amountPaid)));
    const { totalSavings } = docLineTotals(document);
    const brand = profile?.businessName || "Disanayake Gem Studio";
    const lineSummary = document.lines
      .slice(0, 6)
      .map((l) => {
        const qty = Number(l.quantity) || 1;
        const orig = Number(l.originalUnitPrice ?? l.unitPrice) || 0;
        const unit = Number(l.unitPrice) || 0;
        const grossLine = round2(orig * qty);
        const lineDisc =
          l.discountAmount !== undefined && l.discountAmount !== null
            ? Number(l.discountAmount)
            : round2(Math.max(0, grossLine - unit * qty));
        const linePct =
          l.discountType === "percent" && Number(l.discountValue) > 0
            ? Number(l.discountValue)
            : grossLine > 0
              ? round2((lineDisc / grossLine) * 100)
              : 0;
        const discountedNote =
          lineDisc > 0.005
            ? ` (was ${fmt(grossLine, document.currency)} · −${fmt(lineDisc, document.currency)} / ${linePct}% off)`
            : "";
        return `• ${l.description}: ${fmt(l.lineTotal, document.currency)}${discountedNote}`;
      })
      .join("\n");
    const text = [
      "Hello " + (document.customerName || "there") + ",",
      (document.documentType === "quotation" ? "Quotation " : "Invoice ") + document.documentNumber + " from " + brand + ".",
      lineSummary,
      totalSavings > 0 ? "Total savings / discount: " + fmt(totalSavings, document.currency) + "." : "",
      "Total: " + fmt(document.total, document.currency) + ".",
      document.documentType === "invoice"
        ? "Paid: " + fmt(document.amountPaid, document.currency) + ". Balance: " + fmt(balance, document.currency) + "."
        : "",
      document.dueDate ? "Due date: " + document.dueDate + "." : "",
      document.orderNumber ? "Service order: " + document.orderNumber + "." : "",
      "Thank you,\n" + brand + (profile?.phone ? " · " + profile.phone : ""),
    ]
      .filter(Boolean)
      .join("\n");
    const base = phone.length >= 8 && phone.length <= 15 ? "https://wa.me/" + phone : "https://wa.me/";
    setManualWhatsAppUrl(base + "?text=" + encodeURIComponent(text));
  }

  const canSubmit =
    !saving &&
    !paymentTooLarge &&
    !discountTooLarge &&
    lines.every((line) => line.description.trim().length >= 2 && Number(line.quantity) > 0 && Number(line.unitPrice || line.originalUnitPrice || 0) >= 0);

  return (
    <main className="billing-page">
      <div className="commerce-top">
        <Link href="/" className="dossier-back">
          <ArrowLeft size={16} /> Disanayake Gem Studio
        </Link>
        <span>
          <ShieldCheck size={14} /> Private financial records
        </span>
      </div>
      <header className="commerce-heading">
        <div className="commerce-icon">
          <Receipt size={23} />
        </div>
        <div>
          <span className="eyebrow">ITEMS, SERVICES &amp; MANUAL BILLING</span>
          <h1>Billing &amp; invoices</h1>
          <p>
            Bill custom/non-inventory items, gem cutting &amp; lab services with actual prices, discounts, and receipts — or review stock sale invoices.
          </p>
        </div>
        <div className="commerce-actions">
          <button className="secondary-button" onClick={() => void refresh()}>
            <RefreshCw size={15} /> Refresh
          </button>
          <a href="/sales" className="secondary-button">
            <ShoppingCart size={15} /> Sell stock &amp; invoice
          </a>
          <button
            className="primary-button"
            onClick={() => {
              resetForm();
              setShowCreate(true);
            }}
          >
            <Plus size={16} /> Quick Bill
          </button>
        </div>
      </header>
      <div className="billing-summary">
        <article>
          <span>OUTSTANDING · LKR EQUIVALENT</span>
          <strong>{fmt(outstanding)}</strong>
          <small>Product and service balances to collect</small>
        </article>
        <article>
          <span>ISSUED THIS MONTH · LKR EQUIVALENT</span>
          <strong>{fmt(issuedThisMonth)}</strong>
          <small>Invoice value, before payments</small>
        </article>
        <article>
          <span>OPEN QUOTATIONS</span>
          <strong>{quotations}</strong>
          <small>Awaiting customer response</small>
        </article>
        <article>
          <span>OVERDUE INVOICES</span>
          <strong className={overdue ? "billing-overdue-value" : ""}>{overdue}</strong>
          <small>Past due date with a balance</small>
        </article>
      </div>
      <div className="billing-scope-note">
        <Sparkles size={16} />
        <span>
          Use <strong>Quick Bill</strong> for <strong>non-inventory items</strong>, <strong>services</strong> (gem cutting, heat treatment, setting, lab certificates), and <strong>actual vs discounted pricing</strong>. You can optionally pre-fill from an inventory item without deducting stock. Use <strong>Sell stock &amp; invoice</strong> when deducting inventory quantities.
        </span>
      </div>
      {manualWhatsAppUrl && (
        <div className="order-created-link">
          <MessageCircle size={16} />
          <strong>Customer message ready:</strong>
          <a className="order-action primary" href={manualWhatsAppUrl} target="_blank" rel="noreferrer">
            Open WhatsApp to review and send
          </a>
          <span>Review the text before sending.</span>
        </div>
      )}
      {notice && (
        <div className="dossier-notice">
          <ShieldCheck size={15} />
          {notice}
        </div>
      )}
      {error && <div className="form-error commerce-error">{error}</div>}
      <section className="billing-panel">
        <div className="billing-toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search document, customer, order, item or service…"
            />
          </div>
          <select
            className="cashbook-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter billing documents"
          >
            <option value="all">All documents</option>
            <option value="quotation">Quotations</option>
            <option value="invoice">All invoices</option>
            <option value="product">Product invoices</option>
            <option value="service">Custom &amp; service bills</option>
            <option value="outstanding">Outstanding</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
          </select>
          <span className="record-count">{shown.length} DOCUMENTS</span>
        </div>
        {loading ? (
          <div className="table-state">Loading billing register…</div>
        ) : shown.length === 0 ? (
          <div className="dossier-empty">
            <Receipt size={26} />
            <h3>{documents.length ? "No matching documents" : "Your billing register is ready"}</h3>
            <p>
              {documents.length
                ? "Change the search or filter."
                : "Create a quotation or issue a quick bill for any custom item, gemstone charge, or workshop service."}
            </p>
            <button
              className="primary-button"
              onClick={() => {
                resetForm();
                setShowCreate(true);
              }}
            >
              <Plus size={15} /> Create first document
            </button>
          </div>
        ) : (
          <div className="billing-table-wrap">
            <table className="billing-table">
              <thead>
                <tr>
                  <th>DOCUMENT</th>
                  <th>CUSTOMER / ORDER</th>
                  <th>ISSUED / DUE</th>
                  <th>TYPE</th>
                  <th>TOTAL</th>
                  <th>PAID</th>
                  <th>BALANCE</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((document) => {
                  const balance = Math.max(0, round2(Number(document.total) - Number(document.amountPaid)));
                  const { totalSavings } = docLineTotals(document);
                  return (
                    <tr
                      key={document.id}
                      className="commerce-clickable-row"
                      onClick={() => {
                        setSelectedId(document.id);
                        setSelectedReceipt(null);
                        setConfirmAction(null);
                        setManualWhatsAppUrl("");
                      }}
                    >
                      <td>
                        <button
                          className="commerce-document-open"
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedId(document.id);
                            setSelectedReceipt(null);
                            setConfirmAction(null);
                          }}
                        >
                          {document.documentNumber}
                        </button>
                        <small>
                          {document.documentType === "quotation"
                            ? "Quotation"
                            : document.source === "sale"
                              ? "Product invoice"
                              : "Quick bill · no stock"}
                          {totalSavings > 0 ? ` · Saved ${fmt(totalSavings, document.currency)}` : ""}
                        </small>
                      </td>
                      <td>
                        <strong>{document.customerName || "Walk-in customer"}</strong>
                        <small>
                          {document.orderNumber
                            ? document.orderNumber + " · " + (document.orderTitle || "Service order")
                            : document.customerCompany || "No order linked"}
                        </small>
                      </td>
                      <td>
                        {document.issueDate}
                        <small>{document.dueDate ? "Due " + document.dueDate : "No due date"}</small>
                      </td>
                      <td>{cap(document.documentType)}</td>
                      <td className="commerce-money">{fmt(document.total, document.currency)}</td>
                      <td>{fmt(document.amountPaid, document.currency)}</td>
                      <td className={balance > 0 ? "billing-balance" : "billing-settled"}>
                        {fmt(balance, document.currency)}
                      </td>
                      <td>
                        <span className={"commerce-status billing-status " + statusClass(document)}>
                          {statusLabel(document)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <footer className="dossier-footer">
        <span>DISANAYAKE GEM STUDIO · BILLING</span>
        <span>Quick bills, quotations, custom items, services, discounts &amp; receipts</span>
      </footer>

      {showCreate && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowCreate(false);
          }}
        >
          <section className="item-modal billing-create-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">QUICK BILLING · ITEMS, SERVICES &amp; DISCOUNTS</span>
                <h2>Create a quick bill or quotation</h2>
                <p>
                  Add custom non-inventory items, gem cutting or lab services, and set actual price vs discounted price on every line.
                </p>
              </div>
              <button className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form className="item-form" onSubmit={createDocument}>
              <div className="form-grid">
                <label>
                  Document type
                  <select
                    value={documentType}
                    onChange={(event) => {
                      const value = event.target.value;
                      setDocumentType(value);
                      setDocumentNumber(number(value === "quotation" ? "QT" : "SVC"));
                      if (value === "quotation") setAmountReceived("0");
                    }}
                  >
                    <option value="invoice">Quick bill / invoice (no stock)</option>
                    <option value="quotation">Quotation</option>
                  </select>
                </label>
                <label>
                  Document number
                  <input required value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} />
                </label>
                <label>
                  Customer (optional)
                  <select
                    value={customerId}
                    onChange={(event) => {
                      setCustomerId(event.target.value);
                      setCustomerOrderId("");
                    }}
                  >
                    <option value="">Walk-in customer (optional)</option>
                    {contacts
                      .filter((contact) => ["customer", "other"].includes(contact.contactType))
                      .map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.name}
                          {contact.company ? " · " + contact.company : ""}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="full-field customer-add-toggle">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setShowCustomerAdd((value) => !value)}
                  >
                    <Plus size={14} /> {showCustomerAdd ? "Close new customer form" : "Add a new customer"}
                  </button>
                </div>
                {showCustomerAdd && (
                  <div className="full-field">
                    <CustomerQuickAdd
                      onCancel={() => setShowCustomerAdd(false)}
                      onCreated={(customer) => {
                        setContacts((current) => [customer, ...current.filter((contact) => contact.id !== customer.id)]);
                        setCustomerId(customer.id);
                        setCustomerOrderId("");
                        setShowCustomerAdd(false);
                      }}
                    />
                  </div>
                )}
                <label>
                  Link to service order (optional)
                  <select value={customerOrderId} onChange={(event) => chooseOrder(event.target.value)}>
                    <option value="">No order linked</option>
                    {linkedOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.orderNumber} · {order.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Issue date
                  <input type="date" required value={issueDate} onChange={(event) => setIssueDate(event.target.value)} />
                </label>
                <label>
                  Due date
                  <input type="date" min={issueDate} value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                </label>
                <label>
                  Currency
                  <select
                    value={currency}
                    onChange={(event) => {
                      const next = event.target.value;
                      setCurrency(next);
                      if (next === "LKR") setFx("1");
                    }}
                  >
                    {["LKR", "USD", "EUR", "GBP", "AED"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Exchange rate to LKR
                  <input type="number" min="0.000001" step="0.000001" required value={fx} onChange={(event) => setFx(event.target.value)} />
                </label>
              </div>

              <div className="billing-lines-heading">
                <div>
                  <h3>Items &amp; services</h3>
                  <p>Add non-inventory items, gem cutting, setting, certificates, or any custom charge. Enter Actual Price and Discount or Discounted Price.</p>
                </div>
                <button type="button" className="secondary-button" onClick={() => setLines((current) => [...current, freshLine()])}>
                  <Plus size={14} /> Add blank line
                </button>
              </div>

              <div className="billing-presets" aria-label="Quick add common services and items">
                <span className="billing-presets-label">
                  <Scissors size={12} /> Quick add:
                </span>
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="billing-preset-btn"
                    onClick={() => addPresetLine(preset)}
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>

              <div className="billing-line-list">
                {lines.map((line, index) => {
                  const m = lineSummaries[index];
                  return (
                    <article className="billing-line-card" key={index}>
                      <div className="billing-line-card-head">
                        <div className="billing-line-title-row">
                          <strong>Line {index + 1} · {LINE_TYPE_LABELS[line.lineType] || "Charge"}</strong>
                          {m.discountAmount > 0 && (
                            <span className="billing-line-save-badge">
                              <Tag size={11} /> Save {fmt(m.discountAmount, currency)} ({m.discountPct}%)
                            </span>
                          )}
                        </div>
                        <div className="billing-line-head-right">
                          <strong className="billing-line-total-chip">
                            {m.discountAmount > 0 && (
                              <span className="billing-strike">{fmt(m.grossLine, currency)}</span>
                            )}
                            {fmt(m.lineTotal, currency)}
                          </strong>
                          {lines.length > 1 && (
                            <button
                              type="button"
                              className="commerce-remove"
                              onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="billing-line-top-grid">
                        <label>
                          Category
                          <select
                            value={line.lineType}
                            onChange={(event) =>
                              updateLine(index, { ...line, lineType: event.target.value as LineType })
                            }
                          >
                            <option value="service">Service (cutting, setting, lab)</option>
                            <option value="custom_item">Custom / non-inventory item</option>
                            <option value="gem">Gemstone charge</option>
                            <option value="jewellery">Jewellery item</option>
                            <option value="other">Other charge / delivery</option>
                          </select>
                        </label>
                        <label className="billing-line-description">
                          Description *
                          <input
                            required
                            value={line.description}
                            onChange={(event) => updateLine(index, { ...line, description: event.target.value })}
                            placeholder="e.g. Blue Sapphire precision cutting, custom gold ring, packaging..."
                          />
                        </label>
                        {inventoryItems.length > 0 && (
                          <label>
                            Pre-fill from stock (optional)
                            <select
                              value={line.itemId}
                              onChange={(event) => pickInventoryItem(index, event.target.value)}
                            >
                              <option value="">Not in inventory (manual)</option>
                              {inventoryItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.sku} · {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      <div className="billing-line-pricing-grid">
                        <label>
                          Qty
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            required
                            value={line.quantity}
                            onChange={(event) => applyQtyChange(index, event.target.value)}
                          />
                        </label>
                        <label>
                          Unit
                          <input
                            required
                            value={line.unit}
                            onChange={(event) => updateLine(index, { ...line, unit: event.target.value })}
                            placeholder="ct / pcs / service"
                          />
                        </label>
                        <label>
                          Actual / List Price
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={line.originalUnitPrice}
                            onChange={(event) => applyActualPriceChange(index, event.target.value)}
                            placeholder="0.00"
                          />
                        </label>
                        <label>
                          Line Discount
                          <div className="billing-discount-combo">
                            <select
                              aria-label="Line discount type"
                              value={line.discountType}
                              onChange={(event) =>
                                applyDiscountChange(index, event.target.value as DiscountType, line.discountValue)
                              }
                            >
                              <option value="none">None</option>
                              <option value="percent">%</option>
                              <option value="fixed">{currency}</option>
                            </select>
                            {line.discountType !== "none" && (
                              <input
                                type="number"
                                min="0"
                                max={line.discountType === "percent" ? 100 : undefined}
                                step="0.01"
                                value={line.discountValue}
                                onChange={(event) => applyDiscountChange(index, line.discountType, event.target.value)}
                                placeholder={line.discountType === "percent" ? "0%" : "0.00"}
                              />
                            )}
                          </div>
                          {m.discountAmount > 0 && (
                            <small className="billing-discount-hint">
                              {line.discountType === "fixed" ? "= " : ""}
                              {m.discountPct}% off · −{fmt(m.discountAmount, currency)}
                              {m.qty > 1 ? ` (${fmt(round2(m.actualUnit - m.finalUnit), currency)}/unit)` : ""}
                            </small>
                          )}
                        </label>
                        <label>
                          Discounted / Final Price
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={line.unitPrice}
                            onChange={(event) => applyDiscountedUnitPriceChange(index, event.target.value)}
                            placeholder="0.00"
                          />
                        </label>
                      </div>

                      <label className="billing-line-notes">
                        Line note (shown on invoice)
                        <input
                          value={line.notes}
                          onChange={(event) => updateLine(index, { ...line, notes: event.target.value })}
                          placeholder="Optional carat weight, dimensions, treatment, or special instructions"
                        />
                      </label>
                    </article>
                  );
                })}
              </div>

              <div className="billing-extras-grid">
                <div className="form-grid">
                  <label>
                    Extra bill discount
                    <div className="billing-discount-combo">
                      <select
                        aria-label="Extra bill discount type"
                        value={discountType}
                        onChange={(event) => {
                          const next = event.target.value as "fixed" | "percent";
                          if (next !== discountType) {
                            const cur = Math.max(0, Number(discountInput) || 0);
                            if (next === "percent") {
                              setDiscountInput(subtotal > 0 && cur > 0 ? String(Math.min(100, round2((cur / subtotal) * 100))) : "0");
                            } else {
                              setDiscountInput(subtotal > 0 && cur > 0 ? String(round2(subtotal * (Math.min(100, cur) / 100))) : "0");
                            }
                            setDiscountType(next);
                          }
                        }}
                      >
                        <option value="fixed">{currency}</option>
                        <option value="percent">%</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        max={discountType === "percent" ? 100 : undefined}
                        step="0.01"
                        value={discountInput}
                        onChange={(event) => setDiscountInput(event.target.value)}
                      />
                    </div>
                    {discountValue > 0 && subtotal > 0 && (
                      <small className="billing-discount-hint">
                        {discountType === "fixed"
                          ? `= ${round2((Math.min(subtotal, discountValue) / subtotal) * 100)}% off subtotal`
                          : `= −${fmt(discountValue, currency)}`}
                      </small>
                    )}
                  </label>
                  <label>
                    Tax rate (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.001"
                      value={taxRate}
                      onChange={(event) => setTaxRate(event.target.value)}
                    />
                  </label>
                  {documentType === "invoice" && (
                    <>
                      <label>
                        Amount received now
                        <input
                          type="number"
                          min="0"
                          max={maxAmountReceived}
                          step="0.01"
                          value={amountReceived}
                          onChange={(event) => setAmountReceived(event.target.value)}
                        />
                        <small>Enter 0 for payment later. Receipts sync to Cashbook.</small>
                      </label>
                      <label>
                        Payment method
                        <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                          <option value="cash">Cash</option>
                          <option value="bank_transfer">Bank transfer</option>
                          <option value="card">Card</option>
                          <option value="cheque">Cheque</option>
                          <option value="other">Other</option>
                        </select>
                      </label>
                      <label className="full-field">
                        Payment reference
                        <input
                          value={paymentReference}
                          onChange={(event) => setPaymentReference(event.target.value)}
                          placeholder="Optional bank transfer / card slip reference"
                        />
                      </label>
                    </>
                  )}
                  <label className="full-field">
                    Payment terms
                    <input
                      value={terms}
                      onChange={(event) => setTerms(event.target.value)}
                      placeholder="e.g. 50% deposit, balance on collection"
                    />
                  </label>
                  <label className="full-field">
                    Internal / document notes
                    <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
                  </label>
                </div>

                <div className="billing-total-preview billing-total-preview-side">
                  <div>
                    <span>Original value (actual prices)</span>
                    <strong>{fmt(grossSubtotal, currency)}</strong>
                  </div>
                  {totalLineDiscount > 0 && (
                    <div className="billing-discount-row">
                      <span>Item / service discounts</span>
                      <strong>− {fmt(totalLineDiscount, currency)}</strong>
                    </div>
                  )}
                  <div>
                    <span>Subtotal</span>
                    <strong>{fmt(subtotal, currency)}</strong>
                  </div>
                  {discountValue > 0 && (
                    <div className="billing-discount-row">
                      <span>
                        Extra bill discount
                        {subtotal > 0
                          ? ` (${discountType === "percent" ? invoiceDiscountInputNum : round2((Math.min(subtotal, discountValue) / subtotal) * 100)}%)`
                          : ""}
                      </span>
                      <strong>− {fmt(discountValue, currency)}</strong>
                    </div>
                  )}
                  {Number(taxRate) > 0 && (
                    <div>
                      <span>Tax ({Number(taxRate) || 0}%)</span>
                      <strong>{fmt(taxAmount, currency)}</strong>
                    </div>
                  )}
                  <div className="billing-grand-total">
                    <span>Bill total</span>
                    <strong>{fmt(total, currency)}</strong>
                  </div>
                  {totalSavings > 0 && (
                    <div className="billing-savings-banner">
                      <Tag size={13} />
                      <span>Total customer savings</span>
                      <strong>{fmt(totalSavings, currency)}</strong>
                    </div>
                  )}
                  {documentType === "invoice" && (
                    <>
                      {carriedDeposit > 0 && (
                        <div>
                          <span>Existing deposit</span>
                          <strong>{fmt(carriedDeposit, currency)}</strong>
                        </div>
                      )}
                      <div>
                        <span>Received now</span>
                        <strong>{fmt(amountReceivedValue, currency)}</strong>
                      </div>
                      <div className="billing-due-row">
                        <span>Balance due after issue</span>
                        <strong>{fmt(balanceAfterIssue, currency)}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {carriedDeposit > 0 && (
                <div className="billing-opening-note">
                  Existing service-order deposit carried forward: <strong>{fmt(carriedDeposit, currency)}</strong>. Do not enter it again as money received.
                </div>
              )}
              {discountTooLarge && <div className="form-error">Extra bill discount cannot exceed the subtotal.</div>}
              {paymentTooLarge && <div className="form-error">Amount received cannot exceed the remaining invoice balance.</div>}
              {error && <div className="form-error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button className="primary-button" disabled={!canSubmit}>
                  {saving ? "Saving…" : documentType === "quotation" ? "Create quotation" : "Issue quick bill"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selected && (() => {
        const dt = docLineTotals(selected);
        const balanceDue = Math.max(0, round2(Number(selected.total) - Number(selected.amountPaid)));
        return (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedId("");
                setSelectedReceipt(null);
                setConfirmAction(null);
              }
            }}
          >
            <section className="item-modal billing-detail-modal" role="dialog" aria-modal="true">
              <div className="modal-heading">
                <div>
                  <span className="eyebrow">
                    {selectedReceipt
                      ? "PAYMENT RECEIPT"
                      : selected.documentType === "quotation"
                        ? "CUSTOMER QUOTATION"
                        : selected.source === "sale"
                          ? "PRODUCT INVOICE"
                          : "QUICK BILL · ITEMS & SERVICES"}
                  </span>
                  <h2>{selectedReceipt ? selectedReceipt.receiptNumber : selected.documentNumber}</h2>
                  <p>
                    {selected.customerName || "Walk-in customer"}
                    {selected.orderNumber ? " · " + selected.orderNumber : ""} ·{" "}
                    {selectedReceipt ? selectedReceipt.paidAt : selected.issueDate}
                  </p>
                </div>
                <button
                  className="icon-button"
                  onClick={() => {
                    setSelectedReceipt(null);
                    setConfirmAction(null);
                    setSelectedId("");
                  }}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="billing-detail-actions">
                {selectedReceipt ? (
                  <>
                    <button className="secondary-button" onClick={() => setSelectedReceipt(null)}>
                      <ArrowLeft size={14} /> Back to invoice
                    </button>
                    <button className="secondary-button" onClick={() => window.print()}>
                      <Printer size={15} /> Print / Save PDF
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setSelectedReceipt(null);
                        window.print();
                      }}
                    >
                      <Printer size={15} /> Print / Save PDF
                    </button>
                    <button className="secondary-button" onClick={() => shareWhatsApp(selected)}>
                      <MessageCircle size={15} /> Prepare WhatsApp
                    </button>
                    {selected.source === "service" && (
                      <button className="secondary-button" onClick={() => duplicateDocument(selected)}>
                        <Copy size={14} /> Duplicate
                      </button>
                    )}
                    {selected.documentType === "quotation" && selected.status === "sent" && (
                      <>
                        <button className="secondary-button" disabled={saving} onClick={() => setConfirmAction("rejected")}>
                          Reject
                        </button>
                        <button className="primary-button" disabled={saving} onClick={() => void convertQuote(selected)}>
                          Convert to invoice
                        </button>
                      </>
                    )}
                    {selected.documentType === "invoice" && selected.status !== "paid" && selected.status !== "void" && (
                      <button className="primary-button" onClick={() => openPayment(selected)}>
                        Record payment
                      </button>
                    )}
                    {selected.source === "service" && Number(selected.amountPaid) === 0 && selected.status !== "void" && (
                      <button className="secondary-button" disabled={saving} onClick={() => setConfirmAction("void")}>
                        Void
                      </button>
                    )}
                  </>
                )}
              </div>

              {confirmAction && (
                <div className="billing-confirm-bar">
                  <span>
                    {confirmAction === "rejected"
                      ? "Mark this quotation as rejected?"
                      : "Void this unpaid document? This cannot be undone."}
                  </span>
                  <div className="billing-confirm-actions">
                    <button type="button" className="secondary-button" onClick={() => setConfirmAction(null)}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={saving}
                      onClick={() => void executeStatusChange(selected, confirmAction)}
                    >
                      {saving ? "Updating…" : confirmAction === "rejected" ? "Confirm reject" : "Confirm void"}
                    </button>
                  </div>
                </div>
              )}

              {manualWhatsAppUrl && (
                <div className="order-created-link" style={{ margin: "0 24px 14px" }}>
                  <MessageCircle size={16} />
                  <strong>WhatsApp message ready:</strong>
                  <a className="order-action primary" href={manualWhatsAppUrl} target="_blank" rel="noreferrer">
                    Open WhatsApp to review and send
                  </a>
                </div>
              )}

              <div className="billing-print-sheet">
                {selectedReceipt ? (
                  <div className="billing-document-paper">
                    <div className="billing-paper-brand">
                      <span className="billing-paper-mark billing-paper-logo">
                        <img src={LOGO_SRC} alt={profile?.businessName || "Disanayake Gem Studio"} className="brand-logo-img" />
                      </span>
                      <div>
                        <strong>{profile?.businessName || "DISANAYAKE GEM STUDIO"}</strong>
                        <small>{profile?.registeredName || "GEM & JEWELLERY SERVICES"}</small>
                        {profile?.address && <small className="billing-seller-details">{profile.address}</small>}
                        {(profile?.phone || profile?.email) && (
                          <small className="billing-seller-details">
                            {[profile.phone, profile.email].filter(Boolean).join(" · ")}
                          </small>
                        )}
                      </div>
                      <span className="billing-paper-kind">PAYMENT RECEIPT</span>
                    </div>
                    <div className="billing-paper-meta">
                      <div>
                        <span>RECEIPT NUMBER</span>
                        <strong>{selectedReceipt.receiptNumber}</strong>
                        <span>PAYMENT DATE</span>
                        <strong>{selectedReceipt.paidAt}</strong>
                      </div>
                      <div>
                        <span>RECEIVED FROM</span>
                        <strong>{selected.customerName || "Walk-in customer"}</strong>
                        <span>INVOICE</span>
                        <strong>{selected.documentNumber}</strong>
                      </div>
                    </div>
                    <div className="billing-receipt-amount">
                      <span>AMOUNT RECEIVED</span>
                      <strong>{fmt(selectedReceipt.amount, selectedReceipt.currency)}</strong>
                    </div>
                    <div className="billing-paper-row">
                      <span>Payment method</span>
                      <strong>{cap(selectedReceipt.paymentMethod)}</strong>
                    </div>
                    <div className="billing-paper-row">
                      <span>Reference</span>
                      <strong>{selectedReceipt.reference || "—"}</strong>
                    </div>
                    <div className="billing-paper-row">
                      <span>Invoice total</span>
                      <strong>{fmt(selected.total, selected.currency)}</strong>
                    </div>
                    <div className="billing-paper-row">
                      <span>Total paid to date</span>
                      <strong>{fmt(selected.amountPaid, selected.currency)}</strong>
                    </div>
                    <div className="billing-paper-row">
                      <span>Remaining balance</span>
                      <strong>{fmt(balanceDue, selected.currency)}</strong>
                    </div>
                    {selectedReceipt.notes && <p className="billing-paper-notes">{selectedReceipt.notes}</p>}
                    <footer>
                      <span>
                        Received by {profile?.businessName || "Disanayake Gem Studio"} · Please retain this receipt for your records.
                      </span>
                      {profile?.invoiceFooter && <p>{profile.invoiceFooter}</p>}
                    </footer>
                  </div>
                ) : (
                  <div className="billing-document-paper">
                    <div className="billing-paper-brand">
                      <span className="billing-paper-mark billing-paper-logo">
                        <img src={LOGO_SRC} alt={profile?.businessName || "Disanayake Gem Studio"} className="brand-logo-img" />
                      </span>
                      <div>
                        <strong>{profile?.businessName || "DISANAYAKE GEM STUDIO"}</strong>
                        <small>{profile?.registeredName || "GEM & JEWELLERY"}</small>
                        {profile?.address && <small className="billing-seller-details">{profile.address}</small>}
                        {(profile?.phone || profile?.email) && (
                          <small className="billing-seller-details">
                            {[profile.phone, profile.email].filter(Boolean).join(" · ")}
                          </small>
                        )}
                      </div>
                      <span className="billing-paper-kind">
                        {selected.documentType === "quotation"
                          ? "QUOTATION"
                          : selected.source === "sale"
                            ? "PRODUCT INVOICE"
                            : "INVOICE"}
                      </span>
                    </div>
                    <div className="billing-paper-meta">
                      <div>
                        <span>DOCUMENT NUMBER</span>
                        <strong>{selected.documentNumber}</strong>
                        <span>ISSUE DATE</span>
                        <strong>{selected.issueDate}</strong>
                        <span>DUE DATE</span>
                        <strong>{selected.dueDate || "On agreement"}</strong>
                      </div>
                      <div>
                        <span>BILL TO</span>
                        <strong>{selected.customerName || "Walk-in customer"}</strong>
                        {selected.customerCompany && <strong>{selected.customerCompany}</strong>}
                        {selected.customerAddress && <span>{selected.customerAddress}</span>}
                        {selected.customerEmail && <span>{selected.customerEmail}</span>}
                        {selected.customerPhone && <span>{selected.customerPhone}</span>}
                      </div>
                    </div>
                    {selected.orderNumber && (
                      <div className="billing-paper-order">
                        <span>SERVICE ORDER</span>
                        <strong>
                          {selected.orderNumber} · {selected.orderTitle}
                        </strong>
                      </div>
                    )}
                    {selected.source === "sale" && (
                      <div className="billing-paper-order">
                        <span>SALE INVOICE</span>
                        <strong>
                          {selected.reference ? `Verification Ref: ${selected.reference} · ` : ""}Goods supplied and stock recorded against this invoice
                        </strong>
                      </div>
                    )}
                    <table className="billing-paper-table">
                      <thead>
                        <tr>
                          <th>DESCRIPTION</th>
                          <th>QTY</th>
                          <th>UNIT</th>
                          {dt.hasLineDiscounts ? (
                            <>
                              <th>ACTUAL</th>
                              <th>DISCOUNT</th>
                              <th>FINAL</th>
                            </>
                          ) : (
                            <th>UNIT PRICE</th>
                          )}
                          <th>AMOUNT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.lines.map((line) => {
                          const orig = Number(line.originalUnitPrice ?? line.unitPrice) || 0;
                          const unit = Number(line.unitPrice) || 0;
                          const qty = Number(line.quantity) || 0;
                          const grossLine = round2(orig * qty);
                          const lineDisc =
                            line.discountAmount !== undefined && line.discountAmount !== null
                              ? Number(line.discountAmount)
                              : round2(Math.max(0, (orig - unit) * qty));
                          const linePct =
                            line.discountType === "percent" && Number(line.discountValue) > 0
                              ? Number(line.discountValue)
                              : grossLine > 0
                                ? round2((lineDisc / grossLine) * 100)
                                : 0;
                          return (
                            <tr key={line.id}>
                              <td>
                                <strong>
                                  {line.description}
                                  <span className="billing-paper-type-tag">
                                    {LINE_TYPE_LABELS[line.lineType] || cap(line.lineType)}
                                  </span>
                                </strong>
                                {line.notes && <small>{line.notes}</small>}
                              </td>
                              <td>{qty.toLocaleString("en-LK", { maximumFractionDigits: 3 })}</td>
                              <td>{line.unit}</td>
                              {dt.hasLineDiscounts ? (
                                <>
                                  <td className={lineDisc > 0 ? "billing-muted-strike" : ""}>
                                    {fmt(orig, selected.currency)}
                                  </td>
                                  <td className="billing-discount-cell">
                                    {lineDisc > 0 ? (
                                      <>
                                        <span>− {fmt(lineDisc, selected.currency)}</span>
                                        {linePct > 0 && <small className="billing-discount-pct">{linePct}% off</small>}
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td>{fmt(unit, selected.currency)}</td>
                                </>
                              ) : (
                                <td>{fmt(unit, selected.currency)}</td>
                              )}
                              <td>{fmt(line.lineTotal, selected.currency)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="billing-paper-totals">
                      {dt.totalLineDiscount > 0 && (
                        <>
                          <div>
                            <span>Original total (list price)</span>
                            <strong>{fmt(dt.grossSubtotal, selected.currency)}</strong>
                          </div>
                          <div className="billing-discount-row">
                            <span>Item / service discounts</span>
                            <strong>− {fmt(dt.totalLineDiscount, selected.currency)}</strong>
                          </div>
                        </>
                      )}
                      <div>
                        <span>Subtotal</span>
                        <strong>{fmt(selected.subtotal, selected.currency)}</strong>
                      </div>
                      {Number(selected.discount) > 0 && (
                        <div className="billing-discount-row">
                          <span>
                            {dt.totalLineDiscount > 0 ? "Additional discount" : "Discount"}
                            {Number(selected.subtotal) > 0
                              ? ` (${
                                  selected.discountType === "percent" && Number(selected.discountValue) > 0
                                    ? Number(selected.discountValue)
                                    : round2((Number(selected.discount) / Number(selected.subtotal)) * 100)
                                }%)`
                              : ""}
                          </span>
                          <strong>− {fmt(selected.discount, selected.currency)}</strong>
                        </div>
                      )}
                      {Number(selected.taxRate) > 0 && (
                        <div>
                          <span>Tax ({Number(selected.taxRate)}%)</span>
                          <strong>{fmt(selected.taxAmount, selected.currency)}</strong>
                        </div>
                      )}
                      <div className="billing-paper-total">
                        <span>TOTAL</span>
                        <strong>{fmt(selected.total, selected.currency)}</strong>
                      </div>
                      {dt.totalSavings > 0 && (
                        <div className="billing-paper-savings">
                          <span>Total savings</span>
                          <strong>{fmt(dt.totalSavings, selected.currency)}</strong>
                        </div>
                      )}
                      {selected.documentType === "invoice" && (
                        <>
                          <div>
                            <span>Amount received</span>
                            <strong>{fmt(selected.amountPaid, selected.currency)}</strong>
                          </div>
                          <div className="billing-paper-balance">
                            <span>BALANCE DUE</span>
                            <strong>{fmt(balanceDue, selected.currency)}</strong>
                          </div>
                        </>
                      )}
                    </div>
                    {selected.source === "sale" && (
                      <div className="billing-paper-terms">
                        <strong>PAYMENT STATUS</strong>
                        <p>
                          {selected.status === "paid"
                            ? "Paid in full"
                            : fmt(balanceDue, selected.currency) + " remains outstanding"}
                          .
                        </p>
                      </div>
                    )}
                    {selected.terms && (
                      <div className="billing-paper-terms">
                        <strong>TERMS</strong>
                        <p>{selected.terms}</p>
                      </div>
                    )}
                    {selected.notes && (
                      <div className="billing-paper-terms">
                        <strong>NOTES</strong>
                        <p>{selected.notes}</p>
                      </div>
                    )}
                    {selected.documentType === "quotation" && (
                      <p className="billing-quotation-note">
                        This quotation is subject to acceptance and confirmation of the final work scope.
                      </p>
                    )}
                    <footer>
                      <span>
                        {profile?.businessName || "DISANAYAKE GEM STUDIO"} · Customer copy · All amounts are in {selected.currency} unless stated otherwise.
                      </span>
                      {profile?.taxRegistrationNumber && <small>Tax registration: {profile.taxRegistrationNumber}</small>}
                      {profile?.businessRegistrationNumber && (
                        <small>Business registration: {profile.businessRegistrationNumber}</small>
                      )}
                      {profile?.invoiceFooter && <p>{profile.invoiceFooter}</p>}
                    </footer>
                  </div>
                )}
              </div>

              {!selectedReceipt && (
                <div className="billing-payment-history">
                  <div className="panel-heading">
                    <div>
                      <h3>Payment history</h3>
                      <p>Each payment has its own receipt number.</p>
                    </div>
                    {selected.documentType === "invoice" && balanceDue > 0 && selected.status !== "void" && (
                      <button className="secondary-button" onClick={() => openPayment(selected)}>
                        <Plus size={14} /> Add payment
                      </button>
                    )}
                  </div>
                  {selected.payments.length === 0 ? (
                    <p className="billing-no-payments">No payments recorded on this document.</p>
                  ) : (
                    <div className="billing-payments-table">
                      <table className="commerce-table">
                        <thead>
                          <tr>
                            <th>RECEIPT</th>
                            <th>DATE</th>
                            <th>METHOD</th>
                            <th>AMOUNT</th>
                            <th>RECORD</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.payments.map((payment) => (
                            <tr key={payment.id}>
                              <td>
                                <strong>{payment.receiptNumber}</strong>
                              </td>
                              <td>{payment.paidAt}</td>
                              <td>{cap(payment.paymentMethod)}</td>
                              <td>{fmt(payment.amount, payment.currency)}</td>
                              <td>
                                {payment.notes?.includes("no individual receipt was recorded") ? (
                                  <span className="billing-opening-pill">Legacy payment · no receipt</span>
                                ) : (
                                  <>
                                    <button
                                      className="commerce-payment-action"
                                      onClick={() => setSelectedReceipt(payment)}
                                    >
                                      View / print receipt
                                    </button>
                                    {payment.isOpeningBalance && (
                                      <span className="billing-opening-pill">Opening deposit</span>
                                    )}
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {showPayment && paymentDocument && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowPayment(false);
          }}
        >
          <section className="item-modal register-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">PAYMENT SETTLEMENT</span>
                <h2>Record a payment</h2>
                <p>
                  {paymentDocument.documentNumber} · Balance due{" "}
                  {fmt(Math.max(0, round2(Number(paymentDocument.total) - Number(paymentDocument.amountPaid))), paymentDocument.currency)}
                </p>
              </div>
              <button className="icon-button" onClick={() => setShowPayment(false)}>
                ×
              </button>
            </div>
            <form className="item-form" onSubmit={recordPayment}>
              <div className="form-grid">
                <label>
                  Receipt number
                  <input required value={paymentReceiptNumber} onChange={(event) => setPaymentReceiptNumber(event.target.value)} />
                </label>
                <label>
                  Amount received
                  <input
                    type="number"
                    required
                    min="0.01"
                    max={Math.max(0, round2(Number(paymentDocument.total) - Number(paymentDocument.amountPaid)))}
                    step="0.01"
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                  />
                </label>
                <label>
                  Payment date
                  <input type="date" required value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} />
                </label>
                <label>
                  Payment method
                  <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank transfer</option>
                    <option value="card">Card</option>
                    <option value="cheque">Cheque</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>
                  Reference
                  <input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} />
                </label>
                <label className="full-field">
                  Note
                  <textarea rows={2} value={paymentNotes} onChange={(event) => setPaymentNotes(event.target.value)} />
                </label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowPayment(false)}>
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? "Saving…" : "Save payment & issue receipt"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
