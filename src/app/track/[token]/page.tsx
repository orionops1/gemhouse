import type { Metadata } from "next";
import { CustomerOrderTracking } from "@/components/customer-order-tracking";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Customer order tracking | Disanayake Gem Studio",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function TrackingPage({params}:{params:Promise<{token:string}>}){const {token}=await params;return <CustomerOrderTracking token={token}/>;}
