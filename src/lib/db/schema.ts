import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id:text("id").primaryKey(), name:text("name").notNull(), email:text("email").notNull().unique(),
  emailVerified:boolean("emailVerified").notNull().default(false), image:text("image"),
  createdAt:timestamp("createdAt").notNull().defaultNow(), updatedAt:timestamp("updatedAt").notNull().defaultNow()
});
export const session = pgTable("session", {
  id:text("id").primaryKey(), expiresAt:timestamp("expiresAt").notNull(), token:text("token").notNull().unique(),
  createdAt:timestamp("createdAt").notNull().defaultNow(), updatedAt:timestamp("updatedAt").notNull().defaultNow(),
  ipAddress:text("ipAddress"), userAgent:text("userAgent"),
  userId:text("userId").notNull().references(()=>user.id,{onDelete:"cascade"})
}, t=>[index("session_user_id_idx").on(t.userId)]);
export const account = pgTable("account", {
  id:text("id").primaryKey(), accountId:text("accountId").notNull(), providerId:text("providerId").notNull(),
  userId:text("userId").notNull().references(()=>user.id,{onDelete:"cascade"}),
  accessToken:text("accessToken"), refreshToken:text("refreshToken"), idToken:text("idToken"),
  accessTokenExpiresAt:timestamp("accessTokenExpiresAt"), refreshTokenExpiresAt:timestamp("refreshTokenExpiresAt"),
  scope:text("scope"), password:text("password"),
  createdAt:timestamp("createdAt").notNull().defaultNow(), updatedAt:timestamp("updatedAt").notNull().defaultNow()
}, t=>[index("account_user_id_idx").on(t.userId)]);
export const verification = pgTable("verification", {
  id:text("id").primaryKey(), identifier:text("identifier").notNull(), value:text("value").notNull(),
  expiresAt:timestamp("expiresAt").notNull(), createdAt:timestamp("createdAt").notNull().defaultNow(),
  updatedAt:timestamp("updatedAt").notNull().defaultNow()
}, t=>[index("verification_identifier_idx").on(t.identifier)]);

export const inventoryItems = pgTable("inventory_items", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  sku:text("sku").notNull(), name:text("name").notNull(), itemType:text("item_type").notNull(),
  gemstoneSpecies:text("gemstone_species"), variety:text("variety"), colour:text("colour"),
  treatment:text("treatment"), cutShape:text("cut_shape"), weightCt:numeric("weight_ct",{precision:12,scale:3}),
  quantity:integer("quantity").notNull().default(1), unit:text("unit").notNull().default("pcs"),
  ownershipType:text("ownership_type").notNull().default("business"), ownerName:text("owner_name"),
  location:text("location"), purchaseCostLkr:numeric("purchase_cost_lkr",{precision:14,scale:2}),
  askingPriceLkr:numeric("asking_price_lkr",{precision:14,scale:2}),
  status:text("status").notNull().default("in_stock"), notes:text("notes"),
  form:text("form"), origin:text("origin"), originEvidence:text("origin_evidence"),
  transparency:text("transparency"), clarityGrade:text("clarity_grade"), cutStyle:text("cut_style"),
  cutQuality:text("cut_quality"), lengthMm:numeric("length_mm",{precision:8,scale:3}),
  widthMm:numeric("width_mm",{precision:8,scale:3}), depthMm:numeric("depth_mm",{precision:8,scale:3}),
  refractiveIndex:text("refractive_index"), specificGravity:numeric("specific_gravity",{precision:7,scale:4}),
  fluorescence:text("fluorescence"), pleochroism:text("pleochroism"), microscopeNotes:text("microscope_notes"),
  spectroscopeNotes:text("spectroscope_notes"), certificateLab:text("certificate_lab"),
  certificateNumber:text("certificate_number"), certificateDate:date("certificate_date"),
  certificateStatus:text("certificate_status"), barcode:text("barcode"),
  costCurrency:text("cost_currency").notNull().default("LKR"), askingCurrency:text("asking_currency").notNull().default("LKR"),
  jewelleryType:text("jewellery_type"), metalType:text("metal_type"), metalPurity:text("metal_purity"),
  grossWeightG:numeric("gross_weight_g",{precision:10,scale:3}), metalWeightG:numeric("metal_weight_g",{precision:10,scale:3}),
  ringSize:text("ring_size"), settingStyle:text("setting_style"), hallmark:text("hallmark"),
  acquiredAt:date("acquired_at"), createdAt:timestamp("created_at").notNull().defaultNow(),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("inventory_items_user_sku_unique").on(t.userId,t.sku),
  index("inventory_items_user_created_idx").on(t.userId,t.createdAt),
  index("inventory_items_user_type_idx").on(t.userId,t.itemType),
  index("inventory_items_user_status_idx").on(t.userId,t.status),
  index("inventory_items_user_species_idx").on(t.userId,t.gemstoneSpecies),
  index("inventory_items_user_certificate_idx").on(t.userId,t.certificateNumber)
]);

export const stockMovements = pgTable("stock_movements", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  movementType:text("movement_type").notNull(), quantityChange:integer("quantity_change").notNull(),
  weightChangeCt:numeric("weight_change_ct",{precision:12,scale:3}).notNull().default("0"),
  fromLocation:text("from_location"), toLocation:text("to_location"), reference:text("reference"), notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  index("stock_movements_user_created_idx").on(t.userId,t.createdAt),
  index("stock_movements_item_idx").on(t.itemId,t.createdAt)
]);

export const contacts = pgTable("contacts", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  contactType:text("contact_type").notNull(), name:text("name").notNull(), company:text("company"),
  phone:text("phone"), email:text("email"), address:text("address"), notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[index("contacts_user_name_idx").on(t.userId,t.name),index("contacts_user_type_idx").on(t.userId,t.contactType)]);

export const locations = pgTable("locations", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  code:text("code").notNull(), name:text("name").notNull(), locationType:text("location_type").notNull().default("storage"),
  parentLocationId:uuid("parent_location_id"), isSecure:boolean("is_secure").notNull().default(false),
  notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[uniqueIndex("locations_user_code_unique").on(t.userId,t.code),index("locations_user_name_idx").on(t.userId,t.name)]);

export const itemValuations = pgTable("item_valuations", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  valuationDate:date("valuation_date").notNull(), basis:text("basis").notNull().default("market"),
  currency:text("currency").notNull().default("LKR"), amount:numeric("amount",{precision:16,scale:2}).notNull(),
  method:text("method"), confidence:text("confidence"), valuer:text("valuer"), reference:text("reference"),
  notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("item_valuations_user_item_date_idx").on(t.userId,t.itemId,t.valuationDate)]);

export const gemTests = pgTable("gem_tests", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  testedAt:timestamp("tested_at").notNull().defaultNow(), instrument:text("instrument").notNull(),
  method:text("method"), reading:text("reading"), observation:text("observation").notNull(),
  interpretation:text("interpretation"), confidence:text("confidence"), reportReference:text("report_reference"),
  testedBy:text("tested_by").notNull().default("Owner"), notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("gem_tests_user_item_date_idx").on(t.userId,t.itemId,t.testedAt),index("gem_tests_user_instrument_idx").on(t.userId,t.instrument)]);

export const itemAttachments = pgTable("item_attachments", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  fileName:text("file_name").notNull(), fileUrl:text("file_url").notNull(), mimeType:text("mime_type"),
  fileSize:integer("file_size"), attachmentType:text("attachment_type").notNull().default("photo"),
  caption:text("caption"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("item_attachments_user_item_idx").on(t.userId,t.itemId)]);

export const processingJobs = pgTable("processing_jobs", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  jobNumber:text("job_number").notNull(), jobType:text("job_type").notNull(),
  sourceItemId:uuid("source_item_id").notNull().references(()=>inventoryItems.id,{onDelete:"restrict"}),
  resultItemId:uuid("result_item_id").references(()=>inventoryItems.id,{onDelete:"set null"}),
  serviceContactId:uuid("service_contact_id").references(()=>contacts.id,{onDelete:"set null"}),
  status:text("status").notNull().default("planned"), sourceLocation:text("source_location"), serviceLocation:text("service_location"), startedAt:date("started_at"), completedAt:date("completed_at"),
  inputWeightCt:numeric("input_weight_ct",{precision:12,scale:3}), outputWeightCt:numeric("output_weight_ct",{precision:12,scale:3}),
  yieldPercent:numeric("yield_percent",{precision:7,scale:3}), temperatureC:numeric("temperature_c",{precision:7,scale:2}),
  durationHours:numeric("duration_hours",{precision:8,scale:2}), costLkr:numeric("cost_lkr",{precision:14,scale:2}),
  currency:text("currency").notNull().default("LKR"), treatmentDetails:text("treatment_details"),
  notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[uniqueIndex("processing_jobs_user_number_unique").on(t.userId,t.jobNumber),index("processing_jobs_user_status_idx").on(t.userId,t.status)]);

export const processingJobOutputs = pgTable("processing_job_outputs", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  jobId:uuid("job_id").notNull().references(()=>processingJobs.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"restrict"}),
  outputWeightCt:numeric("output_weight_ct",{precision:12,scale:3}),
  quantity:integer("quantity").notNull().default(1),
  notes:text("notes"),createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("processing_job_outputs_user_job_item_unique").on(t.userId,t.jobId,t.itemId),
  index("processing_job_outputs_item_idx").on(t.userId,t.itemId),
  index("processing_job_outputs_job_idx").on(t.userId,t.jobId)
]);

export const purchases = pgTable("purchases", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  supplierId:uuid("supplier_id").references(()=>contacts.id,{onDelete:"set null"}),
  purchaseNumber:text("purchase_number").notNull(), purchasedAt:date("purchased_at").notNull(),
  currency:text("currency").notNull().default("LKR"), exchangeRateToLkr:numeric("exchange_rate_to_lkr",{precision:14,scale:6}).notNull().default("1"),
  subtotal:numeric("subtotal",{precision:16,scale:2}).notNull(), fees:numeric("fees",{precision:16,scale:2}).notNull().default("0"),
  total:numeric("total",{precision:16,scale:2}).notNull(), amountPaid:numeric("amount_paid",{precision:16,scale:2}).notNull().default("0"), status:text("status").notNull().default("received"),
  paymentStatus:text("payment_status").notNull().default("paid"), reference:text("reference"), notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[uniqueIndex("purchases_user_number_unique").on(t.userId,t.purchaseNumber),index("purchases_user_date_idx").on(t.userId,t.purchasedAt)]);

export const purchaseLines = pgTable("purchase_lines", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  purchaseId:uuid("purchase_id").notNull().references(()=>purchases.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"restrict"}),
  quantity:integer("quantity").notNull().default(1), weightCt:numeric("weight_ct",{precision:12,scale:3}),
  unitCost:numeric("unit_cost",{precision:16,scale:2}).notNull(), lineTotal:numeric("line_total",{precision:16,scale:2}).notNull(),
  notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("purchase_lines_user_purchase_idx").on(t.userId,t.purchaseId),index("purchase_lines_item_idx").on(t.itemId)]);

export const sales = pgTable("sales", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  customerId:uuid("customer_id").references(()=>contacts.id,{onDelete:"set null"}),
  invoiceNumber:text("invoice_number").notNull(), soldAt:date("sold_at").notNull(), dueDate:date("due_date"),
  currency:text("currency").notNull().default("LKR"), exchangeRateToLkr:numeric("exchange_rate_to_lkr",{precision:14,scale:6}).notNull().default("1"),
  subtotal:numeric("subtotal",{precision:16,scale:2}).notNull(), discount:numeric("discount",{precision:16,scale:2}).notNull().default("0"),
  taxRate:numeric("tax_rate",{precision:7,scale:3}).notNull().default("0"), taxAmount:numeric("tax_amount",{precision:16,scale:2}).notNull().default("0"),
  total:numeric("total",{precision:16,scale:2}).notNull(), amountPaid:numeric("amount_paid",{precision:16,scale:2}).notNull().default("0"),
  status:text("status").notNull().default("completed"), paymentStatus:text("payment_status").notNull().default("unpaid"),
  reference:text("reference"), notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow(),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[uniqueIndex("sales_user_invoice_unique").on(t.userId,t.invoiceNumber),index("sales_user_date_idx").on(t.userId,t.soldAt)]);

export const saleLines = pgTable("sale_lines", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  saleId:uuid("sale_id").notNull().references(()=>sales.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"restrict"}),
  quantity:integer("quantity").notNull().default(1), weightCt:numeric("weight_ct",{precision:12,scale:3}),
  unitPrice:numeric("unit_price",{precision:16,scale:2}).notNull(), costAtSale:numeric("cost_at_sale",{precision:16,scale:2}).notNull().default("0"),
  lineTotal:numeric("line_total",{precision:16,scale:2}).notNull(), notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("sale_lines_user_sale_idx").on(t.userId,t.saleId),index("sale_lines_item_idx").on(t.itemId)]);

export const purchasePayments = pgTable("purchase_payments", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  purchaseId:uuid("purchase_id").notNull().references(()=>purchases.id,{onDelete:"cascade"}),
  receiptNumber:text("receipt_number").notNull(),
  amount:numeric("amount",{precision:16,scale:2}).notNull(),
  currency:text("currency").notNull().default("LKR"),
  paidAt:date("paid_at").notNull(),
  paymentMethod:text("payment_method").notNull().default("cash"),
  reference:text("reference"),notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("purchase_payments_user_receipt_unique").on(t.userId,t.receiptNumber),
  index("purchase_payments_user_purchase_idx").on(t.userId,t.purchaseId,t.paidAt)
]);

export const salePayments = pgTable("sale_payments", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  saleId:uuid("sale_id").notNull().references(()=>sales.id,{onDelete:"cascade"}),
  receiptNumber:text("receipt_number").notNull(),
  amount:numeric("amount",{precision:16,scale:2}).notNull(),
  currency:text("currency").notNull().default("LKR"),
  paidAt:date("paid_at").notNull(),
  paymentMethod:text("payment_method").notNull().default("cash"),
  reference:text("reference"),notes:text("notes"),
  isOpeningBalance:boolean("is_opening_balance").notNull().default(false),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("sale_payments_user_receipt_unique").on(t.userId,t.receiptNumber),
  index("sale_payments_user_sale_idx").on(t.userId,t.saleId,t.paidAt)
]);

export const businessSettings = pgTable("business_settings", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  businessName:text("business_name").notNull().default("Disanayake Gem Studio"),
  registeredName:text("registered_name"),
  businessRegistrationNumber:text("business_registration_number"),
  taxRegistrationNumber:text("tax_registration_number"),
  address:text("address"),
  phone:text("phone"),
  email:text("email"),
  website:text("website"),
  invoiceFooter:text("invoice_footer"),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("business_settings_user_unique").on(t.userId)
]);

export const cashEntries = pgTable("cash_entries", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  entryType:text("entry_type").notNull(), category:text("category").notNull(), entryDate:date("entry_date").notNull(),
  description:text("description").notNull(), amount:numeric("amount",{precision:16,scale:2}).notNull(),
  currency:text("currency").notNull().default("LKR"), exchangeRateToLkr:numeric("exchange_rate_to_lkr",{precision:14,scale:6}).notNull().default("1"),
  contactId:uuid("contact_id").references(()=>contacts.id,{onDelete:"set null"}),
  purchaseId:uuid("purchase_id").references(()=>purchases.id,{onDelete:"set null"}),
  saleId:uuid("sale_id").references(()=>sales.id,{onDelete:"set null"}),
  paymentMethod:text("payment_method"), reference:text("reference"), notes:text("notes"), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("cash_entries_user_date_idx").on(t.userId,t.entryDate),index("cash_entries_user_type_idx").on(t.userId,t.entryType)]);

export const auditEvents = pgTable("audit_events", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  entityType:text("entity_type").notNull(), entityId:text("entity_id").notNull(), action:text("action").notNull(),
  details:jsonb("details").$type<Record<string, unknown>>(), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[index("audit_events_user_date_idx").on(t.userId,t.createdAt),index("audit_events_entity_idx").on(t.entityType,t.entityId)]);


export const customerOrders = pgTable("customer_orders", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  contactId:uuid("contact_id").notNull().references(()=>contacts.id,{onDelete:"restrict"}),
  itemId:uuid("item_id").references(()=>inventoryItems.id,{onDelete:"set null"}),
  orderNumber:text("order_number").notNull(), orderType:text("order_type").notNull(), title:text("title").notNull(),
  status:text("status").notNull().default("received"), receivedAt:date("received_at").notNull(), dueDate:date("due_date"),
  currency:text("currency").notNull().default("LKR"),
  exchangeRateToLkr:numeric("exchange_rate_to_lkr",{precision:14,scale:6}).notNull().default("1"),
  quotedAmount:numeric("quoted_amount",{precision:16,scale:2}),
  depositPaid:numeric("deposit_paid",{precision:16,scale:2}).notNull().default("0"),
  whatsappConsent:boolean("whatsapp_consent").notNull().default(false), whatsappConsentAt:timestamp("whatsapp_consent_at"),
  trackingEnabled:boolean("tracking_enabled").notNull().default(false), trackingTokenHash:text("tracking_token_hash"),
  trackingTokenEncrypted:text("tracking_token_encrypted"), trackingExpiresAt:timestamp("tracking_expires_at"),
  internalNotes:text("internal_notes"), completedAt:timestamp("completed_at"),
  createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("customer_orders_user_number_unique").on(t.userId,t.orderNumber),
  uniqueIndex("customer_orders_tracking_token_hash_unique").on(t.trackingTokenHash),
  index("customer_orders_user_status_idx").on(t.userId,t.status),
  index("customer_orders_user_contact_idx").on(t.userId,t.contactId),
  index("customer_orders_user_updated_idx").on(t.userId,t.updatedAt)
]);

export const customerOrderUpdates = pgTable("customer_order_updates", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  orderId:uuid("order_id").notNull().references(()=>customerOrders.id,{onDelete:"cascade"}),
  status:text("status").notNull(), title:text("title").notNull(), message:text("message").notNull(),
  customerVisible:boolean("customer_visible").notNull().default(true), createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  index("customer_order_updates_user_order_idx").on(t.userId,t.orderId,t.createdAt),
  index("customer_order_updates_public_idx").on(t.orderId,t.customerVisible,t.createdAt)
]);

export const whatsappMessages = pgTable("whatsapp_messages", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  orderId:uuid("order_id").notNull().references(()=>customerOrders.id,{onDelete:"cascade"}),
  recipientPhone:text("recipient_phone").notNull(), templateName:text("template_name").notNull(),
  messageText:text("message_text").notNull(), providerMessageId:text("provider_message_id"),
  status:text("status").notNull(), errorMessage:text("error_message"),
  createdAt:timestamp("created_at").notNull().defaultNow(), sentAt:timestamp("sent_at")
}, t=>[
  index("whatsapp_messages_user_order_idx").on(t.userId,t.orderId,t.createdAt),
  index("whatsapp_messages_provider_idx").on(t.providerMessageId)
]);

export const billingDocuments = pgTable("billing_documents", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  customerId:uuid("customer_id").references(()=>contacts.id,{onDelete:"set null"}),
  customerOrderId:uuid("customer_order_id").references(()=>customerOrders.id,{onDelete:"set null"}),
  documentNumber:text("document_number").notNull(), documentType:text("document_type").notNull(),
  status:text("status").notNull().default("issued"),
  issueDate:date("issue_date").notNull(), dueDate:date("due_date"),
  currency:text("currency").notNull().default("LKR"),
  exchangeRateToLkr:numeric("exchange_rate_to_lkr",{precision:14,scale:6}).notNull().default("1"),
  subtotal:numeric("subtotal",{precision:16,scale:2}).notNull(),
  grossSubtotal:numeric("gross_subtotal",{precision:16,scale:2}),
  totalLineDiscount:numeric("total_line_discount",{precision:16,scale:2}).notNull().default("0"),
  discountType:text("discount_type").notNull().default("fixed"),
  discountValue:numeric("discount_value",{precision:16,scale:2}).notNull().default("0"),
  discount:numeric("discount",{precision:16,scale:2}).notNull().default("0"),
  taxRate:numeric("tax_rate",{precision:7,scale:3}).notNull().default("0"),
  taxAmount:numeric("tax_amount",{precision:16,scale:2}).notNull().default("0"),
  total:numeric("total",{precision:16,scale:2}).notNull(),
  amountPaid:numeric("amount_paid",{precision:16,scale:2}).notNull().default("0"),
  convertedToInvoiceNumber:text("converted_to_invoice_number"),
  terms:text("terms"), notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow(),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("billing_documents_user_number_unique").on(t.userId,t.documentNumber),
  index("billing_documents_user_type_status_idx").on(t.userId,t.documentType,t.status),
  index("billing_documents_user_due_idx").on(t.userId,t.dueDate),
  index("billing_documents_user_order_idx").on(t.userId,t.customerOrderId)
]);

export const billingLines = pgTable("billing_lines", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  documentId:uuid("document_id").notNull().references(()=>billingDocuments.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").references(()=>inventoryItems.id,{onDelete:"set null"}),
  lineType:text("line_type").notNull().default("service"),
  description:text("description").notNull(),
  quantity:numeric("quantity",{precision:12,scale:3}).notNull().default("1"),
  unit:text("unit").notNull().default("service"),
  originalUnitPrice:numeric("original_unit_price",{precision:16,scale:2}),
  discountType:text("discount_type").notNull().default("none"),
  discountValue:numeric("discount_value",{precision:16,scale:2}).notNull().default("0"),
  discountAmount:numeric("discount_amount",{precision:16,scale:2}).notNull().default("0"),
  unitPrice:numeric("unit_price",{precision:16,scale:2}).notNull(),
  lineTotal:numeric("line_total",{precision:16,scale:2}).notNull(),
  notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  index("billing_lines_user_document_idx").on(t.userId,t.documentId)
]);

export const billingPayments = pgTable("billing_payments", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  documentId:uuid("document_id").notNull().references(()=>billingDocuments.id,{onDelete:"cascade"}),
  receiptNumber:text("receipt_number").notNull(),
  amount:numeric("amount",{precision:16,scale:2}).notNull(),
  currency:text("currency").notNull().default("LKR"),
  paidAt:date("paid_at").notNull(),
  paymentMethod:text("payment_method").notNull().default("cash"),
  reference:text("reference"),
  notes:text("notes"),
  isOpeningBalance:boolean("is_opening_balance").notNull().default(false),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("billing_payments_user_receipt_unique").on(t.userId,t.receiptNumber),
  index("billing_payments_user_document_idx").on(t.userId,t.documentId,t.paidAt)
]);

export const documentSequences = pgTable("document_sequences", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  prefix:text("prefix").notNull(),
  lastValue:integer("last_value").notNull().default(0),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("document_sequences_user_prefix_unique").on(t.userId,t.prefix)
]);

export const jewelleryStones = pgTable("jewellery_stones", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  jewelleryItemId:uuid("jewellery_item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  stoneItemId:uuid("stone_item_id").references(()=>inventoryItems.id,{onDelete:"set null"}),
  stoneName:text("stone_name").notNull(),
  species:text("species"),
  variety:text("variety"),
  colour:text("colour"),
  weightCt:numeric("weight_ct",{precision:12,scale:3}),
  quantity:integer("quantity").notNull().default(1),
  role:text("role").notNull().default("center"),
  notes:text("notes"),
  createdAt:timestamp("created_at").notNull().defaultNow()
}, t=>[
  index("jewellery_stones_user_jewellery_idx").on(t.userId,t.jewelleryItemId),
  index("jewellery_stones_stone_idx").on(t.stoneItemId)
]);

export const gemCertificates = pgTable("gem_certificates", {
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  certificateNumber:text("certificate_number").notNull(),
  issueDate:date("issue_date").notNull(),
  itemId:uuid("item_id").references(()=>inventoryItems.id,{onDelete:"set null"}),
  clientName:text("client_name"),
  reference:text("reference"),
  photoBlobPath:text("photo_blob_path"),
  photoMimeType:text("photo_mime_type"),
  identification:text("identification").notNull(),
  species:text("species"),
  variety:text("variety"),
  colour:text("colour"),
  weightCt:numeric("weight_ct",{precision:12,scale:3}),
  dimensionsMm:text("dimensions_mm"),
  shapeCut:text("shape_cut"),
  cuttingStyle:text("cutting_style"),
  transparency:text("transparency"),
  refractiveIndex:text("refractive_index"),
  specificGravity:text("specific_gravity"),
  opticCharacter:text("optic_character"),
  pleochroism:text("pleochroism"),
  fluorescence:text("fluorescence"),
  absorptionSpectrum:text("absorption_spectrum"),
  magnificationNotes:text("magnification_notes"),
  origin:text("origin"),
  treatmentComments:text("treatment_comments"),
  testedBy:text("tested_by"),
  signatory:text("signatory"),
  notes:text("notes"),
  verifyTokenHash:text("verify_token_hash"),
  verifyTokenEncrypted:text("verify_token_encrypted"),
  verifyEnabled:boolean("verify_enabled").notNull().default(true),
  createdAt:timestamp("created_at").notNull().defaultNow(),
  updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("gem_certificates_user_number_unique").on(t.userId,t.certificateNumber),
  uniqueIndex("gem_certificates_verify_hash_unique").on(t.verifyTokenHash),
  index("gem_certificates_user_date_idx").on(t.userId,t.issueDate),
  index("gem_certificates_user_item_idx").on(t.userId,t.itemId)
]);
