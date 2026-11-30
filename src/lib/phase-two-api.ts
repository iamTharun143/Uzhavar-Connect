import type { BasketSubscription,DisputeReason,KycStatus,LotMessage,NotificationLog } from "@prisma/client";
import type { z } from "zod";
import type { QualityResult } from "@/server/quality";
import type { demandMatrix } from "@/server/demand";
import type { readTrace } from "@/server/trace";
import type { disputeSchema,kycApplySchema,kycReviewSchema,lotMessageSchema,photoSchema,resolveSchema,subscriptionPatchSchema,subscriptionSchema } from "./phase-two";
import { request,type Json,type Profile } from "./api-client";

export type Trace = Json<Awaited<ReturnType<typeof readTrace>>>;
export type Demand = Json<Awaited<ReturnType<typeof demandMatrix>>>[number];
export type PhotoInput = z.input<typeof photoSchema>;
export type PhotoGrade = QualityResult;
export type Kyc = {id:string;name:string;village:string|null;district:string;landParcelId:string|null;kycSubmittedAt:string;kycReviewNote:string|null};
export type AdminDispute = {id:string;reason:DisputeReason;evidenceNote:string;photoUrl:string|null;createdAt:string;raisedBy:{name:string};
  order:{orderCode:string;escrow:{totalHeldAmount:number}|null;farmer:{name:string}}};
export type AdminOverview = {verifiedFarmers:number;pendingKyc:number;openDisputes:number;savedMargin:number;activeEscrow:number;payoutRatio:number;
  audit:{orderCode:string;farmer:string;payout:number;refund:number;reference:string;releasedAt:string|null;status:string}[]};
export type Contents = {cropName:string;tamilName:string;quantityKg:number}[];
export type Subscription = Omit<Json<BasketSubscription>,"excludedCrops"> & {excludedCrops:string[];contents:Contents};
export type Alert = Json<NotificationLog>;
export type Inquiry = Json<LotMessage>&{sender:{name:string};buyer:{name:string}};
export const upgrade = {
  kyc:()=>request<{user:Profile}>("/farmer/kyc"),
  apply:(input:z.input<typeof kycApplySchema>)=>request<{user:Profile}>("/farmer/kyc","POST",input),
  overview:()=>request<AdminOverview>("/admin/overview"),
  applications:()=>request<{applications:Kyc[]}>("/admin/kyc"),
  review:(id:string,input:z.input<typeof kycReviewSchema>)=>request<{id:string;kycStatus:KycStatus}>("/admin/kyc/"+id,"PATCH",input),
  disputes:()=>request<{disputes:AdminDispute[]}>("/admin/disputes"),
  resolve:(id:string,input:z.input<typeof resolveSchema>)=>request<{status:string;refundAmount:number;farmerPaidAmount:number}>("/admin/disputes/"+id+"/resolve","POST",input),
  report:(id:string,input:z.input<typeof disputeSchema>)=>request<{id:string;status:string}>("/orders/"+id+"/dispute","POST",input),
  grade:(input:PhotoInput)=>request<PhotoGrade>("/listings/grade-photo","POST",input),
  demand:(city:string)=>request<{signals:Demand[]}>("/demand-heatmap"+(city?"?city="+encodeURIComponent(city):"")),
  subscriptions:()=>request<{subscriptions:Subscription[];previews:Record<Subscription["tier"],Contents>;demo:boolean}>("/subscriptions"),
  subscribe:(input:z.input<typeof subscriptionSchema>)=>request<Json<BasketSubscription>>("/subscriptions","POST",input),
  changeSubscription:(id:string,input:z.input<typeof subscriptionPatchSchema>)=>request<Json<BasketSubscription>>("/subscriptions/"+id,"PATCH",input),
  dispatch:(id:string,expectedDeliveryAt:string)=>request<{dispatchId:string;orders:{id:string;orderCode:string;totalAmount:number}[]}>("/subscriptions/"+id+"/dispatch-now","POST",{expectedDeliveryAt}),
  trace:(code:string)=>request<Trace>("/trace/"+encodeURIComponent(code)),
  notifications:()=>request<{unread:number;alerts:Alert[];dispatches:Alert[]}>("/notifications"),
  readAll:()=>request<{count:number}>("/notifications/read-all","PATCH"),
  messages:(id:string)=>request<{viewerId:string;messages:Inquiry[]}>("/b2b/lots/"+id+"/messages"),
  sendMessage:(id:string,input:z.input<typeof lotMessageSchema>)=>request<Inquiry>("/b2b/lots/"+id+"/messages","POST",input),
};
