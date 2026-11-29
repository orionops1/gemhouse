import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getTransactionalDb } from "@/lib/db/transaction";
import { auditEvents, inventoryItems, locations, stockMovements } from "@/lib/db/schema";
import { getOwner } from "@/lib/api/owner";

export const dynamic="force-dynamic";
const schema=z.discriminatedUnion("action",[
  z.object({
    action:z.literal("transfer"),itemId:z.string().uuid(),toLocationId:z.string().uuid(),
    reference:z.string().trim().max(160).optional(),notes:z.string().trim().max(2000).optional()
  }).strict(),
  z.object({
    action:z.literal("adjustment"),itemId:z.string().uuid(),
    quantityChange:z.coerce.number().int().min(-1000000).max(1000000).default(0),
    weightChangeCt:z.coerce.number().finite().min(-100000).max(100000).default(0),
    reference:z.string().trim().max(160).optional(),notes:z.string().trim().min(2).max(2000)
  }).strict(),
  z.object({action:z.literal("reserve"),itemId:z.string().uuid(),reference:z.string().trim().max(160).optional(),notes:z.string().trim().max(2000).optional()}).strict(),
  z.object({action:z.literal("release"),itemId:z.string().uuid(),reference:z.string().trim().max(160).optional(),notes:z.string().trim().max(2000).optional()}).strict()
]);

export async function GET(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const params=new URL(request.url).searchParams;
    const itemId=params.get("itemId");
    const rows=await getDb().select().from(stockMovements)
      .where(itemId?and(eq(stockMovements.userId,owner.id),eq(stockMovements.itemId,itemId)):eq(stockMovements.userId,owner.id))
      .orderBy(desc(stockMovements.createdAt)).limit(1000);
    return Response.json({movements:rows});
  }catch(error){console.error("Stock movement read failed:",error);return Response.json({error:"stock_movements_unavailable"},{status:503});}
}

export async function POST(request:Request) {
  const owner=await getOwner(request);
  if(!owner)return Response.json({error:"unauthorized"},{status:401});
  try{
    const parsed=schema.safeParse(await request.json());
    if(!parsed.success)return Response.json({error:"invalid_input",details:parsed.error.flatten()},{status:400});
    const v=parsed.data;
    if(v.action==="adjustment" && v.quantityChange===0 && v.weightChangeCt===0)
      return Response.json({error:"empty_adjustment"},{status:400});
    const result=await getTransactionalDb().transaction(async tx=>{
      const [item]=await tx.select().from(inventoryItems)
        .where(and(eq(inventoryItems.id,v.itemId),eq(inventoryItems.userId,owner.id)))
        .for("update").limit(1);
      if(!item)throw new Error("item_not_found");
      if(!["in_stock","reserved","out_of_stock"].includes(item.status))throw new Error("item_not_adjustable");
      let fromLocation=item.location;let toLocation=item.location;
      let quantityChange=0;let weightChange=0;let newQuantity=item.quantity;let newWeight=Number(item.weightCt??0);
      if(v.action==="transfer"){
        const [location]=await tx.select().from(locations)
          .where(and(eq(locations.id,v.toLocationId),eq(locations.userId,owner.id))).limit(1);
        if(!location)throw new Error("destination_location_not_found");
        toLocation=location.code+" · "+location.name;
        if(toLocation===fromLocation)throw new Error("same_storage_location");
        await tx.update(inventoryItems).set({location:toLocation,updatedAt:new Date()})
          .where(and(eq(inventoryItems.id,item.id),eq(inventoryItems.userId,owner.id)));
      }else if(v.action==="reserve"||v.action==="release"){
        if(v.action==="reserve"&&item.status!=="in_stock")throw new Error("item_not_reservable");
        if(v.action==="release"&&item.status!=="reserved")throw new Error("item_not_reserved");
        const nextStatus=v.action==="reserve"?"reserved":"in_stock";
        await tx.update(inventoryItems).set({status:nextStatus,updatedAt:new Date()})
          .where(and(eq(inventoryItems.id,item.id),eq(inventoryItems.userId,owner.id)));
      }else{
        quantityChange=v.quantityChange;
        weightChange=v.weightChangeCt;
        if(item.itemType!=="gem_parcel" && weightChange!==0)throw new Error("weight_adjustment_requires_parcel");
        if(item.itemType==="gem_parcel" && quantityChange!==0)throw new Error("parcel_quantity_adjustment_not_allowed");
        newQuantity=item.quantity+quantityChange;
        newWeight=Number((Number(item.weightCt??0)+weightChange).toFixed(3));
        if(newQuantity<0||newWeight< -0.0005)throw new Error("adjustment_below_zero");
        if(item.itemType==="gem_parcel" && newWeight<=0)throw new Error("parcel_weight_must_remain_positive");
        if(item.itemType!=="gem_parcel" && newQuantity===0 && newWeight!==Number(item.weightCt??0))
          throw new Error("invalid_adjustment");
        await tx.update(inventoryItems).set({
          quantity:newQuantity,
          weightCt:item.itemType==="gem_parcel"?String(newWeight):undefined,
          status:newQuantity===0?"out_of_stock":item.status==="reserved"?"reserved":"in_stock",
          updatedAt:new Date()
        }).where(and(eq(inventoryItems.id,item.id),eq(inventoryItems.userId,owner.id)));
      }
      const [movement]=await tx.insert(stockMovements).values({
        userId:owner.id,itemId:item.id,movementType:v.action==="adjustment"?"adjustment":v.action,
        quantityChange,weightChangeCt:String(weightChange),fromLocation,toLocation,reference:v.reference??null,
        notes:v.action==="transfer"?(v.notes??"Storage transfer"):v.action==="reserve"?(v.notes??"Stock reserved"):v.action==="release"?(v.notes??"Stock reservation released"):v.notes
      }).returning();
      await tx.insert(auditEvents).values({
        userId:owner.id,entityType:"stock_movement",entityId:movement.id,action:v.action,
        details:{sku:item.sku,quantityChange,weightChangeCt:weightChange,fromLocation,toLocation}
      });
      return {movement,itemId:item.id,newQuantity,newWeight,location:toLocation};
    });
    return Response.json(result,{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"unknown_error";
    if(message==="item_not_found"||message==="destination_location_not_found")return Response.json({error:message},{status:404});
    if(["same_storage_location","item_not_reservable","item_not_reserved","item_not_adjustable","weight_adjustment_requires_parcel","parcel_quantity_adjustment_not_allowed","adjustment_below_zero","parcel_weight_must_remain_positive","invalid_adjustment"].includes(message))
      return Response.json({error:message},{status:409});
    console.error("Stock movement write failed:",error);
    return Response.json({error:"stock_movement_create_failed"},{status:500});
  }
}
