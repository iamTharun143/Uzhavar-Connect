import { z } from "zod";
import { crops } from "./catalog";

export const demoAdmin = {role:"ADMIN",label:"Admin",email:"admin@uzhavar.demo"} as const;
export const pendingFarmers = {grower:"grower-review@uzhavar.demo",trader:"trader-review@uzhavar.demo"};
export const photoPresets = {shallots:"/images/shallots.webp",tomatoes:"/images/tomatoes.webp",bananas:"/images/bananas.webp"} as const;
const dataImage = z.string().max(2800000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, "Use a JPEG, PNG or WebP image");
export const photoSchema = z.union([
  z.object({preset:z.enum(["shallots","tomatoes","bananas"])}),
  z.object({dataUrl:dataImage}),
]);
export const kycApplySchema = z.object({landParcelId:z.string().trim().min(4).max(80),village:z.string().trim().min(2).max(80)});
export const kycReviewSchema = z.object({status:z.enum(["VERIFIED","REJECTED"]),reason:z.string().trim().min(3).max(400)});
export const disputeReasons = {
  QUALITY_ISSUE:["Quality issue","தரப் பிரச்சினை"],
  SHORT_WEIGHT:["Short weight","எடை குறைவு"],
  DAMAGED_IN_TRANSIT:["Transit damage","போக்குவரத்து சேதம்"],
} as const;
export const disputeSchema = z.object({
  reason:z.enum(["QUALITY_ISSUE","SHORT_WEIGHT","DAMAGED_IN_TRANSIT"]),
  evidenceNote:z.string().trim().min(5).max(700),photoUrl:dataImage.optional(),
});
export const resolveSchema = z.object({
  status:z.enum(["RESOLVED_FARMER","RESOLVED_PARTIAL","RESOLVED_REFUND"]),
  resolutionNote:z.string().trim().min(3).max(700),
  refundAmount:z.number().int().min(0).max(3000000000).optional(),
});
export const cities = ["Chennai","Coimbatore","Madurai"] as const;
export const tiers = {
  ESSENTIAL_5KG:{en:"Essential 5 kg",ta:"அத்தியாவசியம் 5 கிலோ",kg:5,price:399,farm:330,crops:["Small Onion","Country Tomato","Okra","Spinach","Carrot"]},
  FAMILY_10KG:{en:"Family 10 kg",ta:"குடும்பம் 10 கிலோ",kg:10,price:729,farm:600,crops:["Small Onion","Big Onion","Country Tomato","Drumstick","Brinjal","Okra","Spinach","Ponni Rice","Raw Mango","Carrot"]},
  ORGANIC_8KG:{en:"Organic 8 kg",ta:"இயற்கை விளைபொருள் 8 கிலோ",kg:8,price:899,farm:750,crops:["Big Onion","Green Chilli","Drumstick","Ponni Rice","Brinjal","Country Tomato","Red Banana","Okra"],organic:true},
} as const;
export const days = {WEDNESDAY:["Wednesday","புதன்"],SATURDAY:["Saturday","சனி"],SUNDAY:["Sunday","ஞாயிறு"]} as const;
const day = z.enum(["WEDNESDAY","SATURDAY","SUNDAY"]);
const address = z.string().trim().min(8).max(240);
const exclusions = z.array(z.string().refine(value=>crops.some(crop=>crop.cropName===value),"Choose a listed crop")).max(3)
  .refine(values=>new Set(values).size===values.length,"Choose each exclusion once");
export const subscriptionSchema = z.object({
  tier:z.enum(["ESSENTIAL_5KG","FAMILY_10KG","ORGANIC_8KG"]),deliveryDay:day,excludedCrops:exclusions.default([]),deliveryAddress:address,
});
export const subscriptionPatchSchema = z.object({
  deliveryDay:day.optional(),excludedCrops:exclusions.optional(),deliveryAddress:address.optional(),status:z.enum(["ACTIVE","PAUSED"]).optional(),
}).refine(input=>Object.keys(input).length>0,"Choose a change");
export const lotMessageSchema = z.object({message:z.string().trim().min(1).max(600),buyerId:z.string().min(1).max(100).optional()});
export const dispatchSchema = z.object({expectedDeliveryAt:z.string().datetime().optional()});
export const tracePath = (code:string) => "/trace/"+encodeURIComponent(code);
