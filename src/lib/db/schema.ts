import { boolean, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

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
  createdAt:timestamp("created_at").notNull().defaultNow(), updatedAt:timestamp("updated_at").notNull().defaultNow()
}, t=>[
  uniqueIndex("inventory_items_user_sku_unique").on(t.userId,t.sku),
  index("inventory_items_user_created_idx").on(t.userId,t.createdAt),
  index("inventory_items_user_type_idx").on(t.userId,t.itemType),
  index("inventory_items_user_status_idx").on(t.userId,t.status)
]);
export const stockMovements = pgTable("stock_movements", {
  id:uuid("id").defaultRandom().primaryKey(), userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  itemId:uuid("item_id").notNull().references(()=>inventoryItems.id,{onDelete:"cascade"}),
  movementType:text("movement_type").notNull(), quantityChange:integer("quantity_change").notNull(),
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
}, t=>[index("contacts_user_name_idx").on(t.userId,t.name)]);
