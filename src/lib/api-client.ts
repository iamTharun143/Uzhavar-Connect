import type { BulkLot, GroupBuyPool, LogisticsRun, MandiBenchmark, Order, OrderItem, ProduceListing, User, WalletLedger } from "@prisma/client";
import type { z } from "zod";
import type { acceptSchema, bidSchema, bulkSchema, checkoutSchema, joinSchema, listingPatchSchema, listingSchema, loginSchema, registerSchema, runSchema } from "./schemas";

export type Json<T> = T extends Date ? string : T extends object ? {[K in keyof T]:Json<T[K]>}:T;
export type Profile = Json<Pick<User,"id"|"name"|"email"|"phone"|"role"|"district"|"village"|"verified"|"walletBalance"|"kycStatus"|"landParcelId"|"kycSubmittedAt"|"kycReviewNote">>;
export type Listing = Json<ProduceListing> & {farmer:{name:string;verified:boolean};price:{totalAmount:number;farmerShare:number}};
export type Pool = Json<GroupBuyPool> & {listing:Omit<Listing,"price">};
export type Lot = Json<BulkLot> & {farmer:{name:string;village:string|null;district:string;verified:boolean};bids:{id:string;bidPricePerKg:number;createdAt:string}[]};
export type TrackedOrder = Json<Order> & {
  items:Json<OrderItem>[];
  escrow:{status:"HELD"|"RELEASED"|"DISPUTED"|"REFUNDED";upiReference:string;releasedAt:string|null;farmerPaidAmount:number|null;logisticsPaidAmount:number|null;refundedAmount:number}|null;
  logisticsRun:{runCode:string;batchQrCode:string;status:string;originCluster:string;destinationHub:string;pickupTime:string;pickedUpAt:string|null;deliveredAt:string|null};
  farmer:{name:string;village:string|null;district:string;kycStatus:User["kycStatus"]};
  buyer:{name:string;district:string};
  dispute:{status:string;reason:string;resolutionNote:string|null;refundAmount:number}|null;
};
export type Run = Json<LogisticsRun> & {orders:(Pick<TrackedOrder,"id"|"orderCode"|"deliveryAddress"|"status"|"items"> & {farmer:{name:string;village:string|null}})[]};
export type Analytics = {directEarnings:number;middlemanEarnings:number;extraEarnings:number;escrowHeld:number;liveStock:number;walletBalance:number;series:{day:string;direct:number;middleman:number}[];ledger:(Json<WalletLedger>&{order:{orderCode:string}})[]};
export type ParsedCrop = Pick<z.infer<typeof listingSchema>,"cropName"|"tamilName"|"category"|"availableKg"|"farmerPricePerKg">;
type AuthResult = {user:Profile;redirect:string};

export async function request<T>(path:string, method="GET", body?:unknown):Promise<T> {
  const response = await fetch("/api"+path,{method,cache:"no-store",headers:body===undefined?undefined:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error??"Request failed");
  return result;
}
export const api = {
  login:(input:z.input<typeof loginSchema>)=>request<AuthResult>("/auth/login","POST",input),
  register:(input:z.input<typeof registerSchema>)=>request<AuthResult>("/auth/register","POST",input),
  logout:()=>request<{ok:boolean}>("/auth/logout","POST"),
  listings:(filters="")=>request<{listings:Listing[]}>("/listings"+(filters?"?"+filters:"")),
  publish:(input:z.input<typeof listingSchema>)=>request<Json<ProduceListing>>("/listings","POST",input),
  updateListing:(id:string,input:z.input<typeof listingPatchSchema>)=>request<Json<ProduceListing>>("/listings/"+id,"PATCH",input),
  parse:(transcript:string)=>request<ParsedCrop>("/voice/parse","POST",{transcript}),
  rates:()=>request<{rates:Json<MandiBenchmark>[]}>("/mandi-rates"),
  orders:()=>request<{orders:TrackedOrder[]}>("/orders"),
  checkout:(input:z.input<typeof checkoutSchema>)=>request<{orders:Json<Order>[]}>("/orders","POST",input),
  pools:()=>request<{pools:Pool[]}>("/group-buys"),
  join:(id:string,input:z.input<typeof joinSchema>)=>request<{pool:Json<GroupBuyPool>;order:Json<Order>}>("/group-buys/"+id+"/join","POST",input),
  lots:()=>request<{lots:Lot[]}>("/b2b/lots"),
  publishLot:(input:z.input<typeof bulkSchema>)=>request<Json<BulkLot>>("/b2b/lots","POST",input),
  bid:(id:string,input:z.input<typeof bidSchema>)=>request<Json<BulkLot>>("/b2b/lots/"+id+"/bids","POST",input),
  accept:(id:string,input:z.input<typeof acceptSchema>={})=>request<{lot:Json<BulkLot>;order:Json<Order>}>("/b2b/lots/"+id+"/accept","POST",input),
  runs:()=>request<{runs:Run[];ledger:Json<WalletLedger>[];walletBalance:number}>("/logistics/runs"),
  advance:(id:string,input:z.input<typeof runSchema>)=>request<Json<LogisticsRun>&{farmerPaidAmount:number;releasedOrders:number}>("/logistics/runs/"+id+"/status","PATCH",input),
  analytics:()=>request<Analytics>("/farmer/analytics"),
};
