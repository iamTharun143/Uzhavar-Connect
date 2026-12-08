export const categories = ["VEGETABLES", "FRUITS", "GREENS", "STAPLES"] as const;
export const roles = ["FARMER", "CONSUMER", "B2B_BUYER", "LOGISTICS"] as const;
export const districts = ["Ariyalur","Chengalpattu","Chennai","Coimbatore","Cuddalore","Dharmapuri","Dindigul","Erode","Kallakurichi","Kanchipuram","Kanniyakumari","Karur","Krishnagiri","Madurai","Mayiladuthurai","Nagapattinam","Namakkal","Nilgiris","Perambalur","Pudukkottai","Ramanathapuram","Ranipet","Salem","Sivaganga","Tenkasi","Thanjavur","Theni","Thoothukudi","Tiruchirappalli","Tirunelveli","Tirupathur","Tiruppur","Tiruvallur","Tiruvannamalai","Tiruvarur","Vellore","Viluppuram","Virudhunagar"] as const;
export const home = { FARMER: "/farmer", CONSUMER: "/market", B2B_BUYER: "/b2b", LOGISTICS: "/logistics", ADMIN:"/admin" };
export const demos = [
  { role:"FARMER", label:"Farmer", email:"farmer@uzhavar.demo", icon:"sprout" },
  { role:"CONSUMER", label:"Home Buyer", email:"buyer@uzhavar.demo", icon:"basket" },
  { role:"B2B_BUYER", label:"Bulk Buyer", email:"bulk@uzhavar.demo", icon:"boxes" },
  { role:"LOGISTICS", label:"Logistics", email:"driver@uzhavar.demo", icon:"truck" },
] as const;
export const demoBuyerEmail = demos[1].email;
export const demoPassword = "HarvestDemo26";
type Crop = { cropName:string; tamilName:string; category:typeof categories[number]; slug:string; aliases:string[]; wholesale:number; retail:number };
export const crops: Crop[] = [
  {cropName:"Small Onion",tamilName:"சின்ன வெங்காயம்",category:"VEGETABLES",slug:"shallots",aliases:["small onion","shallot","siriya vengayam","chinna vengayam","சிறிய வெங்காயம்"],wholesale:32,retail:65},
  {cropName:"Big Onion",tamilName:"பெரிய வெங்காயம்",category:"VEGETABLES",slug:"onions",aliases:["big onion","red onion","periya vengayam","onion","vengayam","வெங்காயம்"],wholesale:24,retail:48},
  {cropName:"Country Tomato",tamilName:"நாட்டு தக்காளி",category:"VEGETABLES",slug:"tomatoes",aliases:["country tomato","nattu tomato","nattu thakkali","thakkali","tomato","தக்காளி"],wholesale:22,retail:49},
  {cropName:"Drumstick",tamilName:"முருங்கைக்காய்",category:"VEGETABLES",slug:"moringa",aliases:["drumstick","moringa","murungakkai","murungai","முருங்கை"],wholesale:40,retail:81},
  {cropName:"Green Chilli",tamilName:"பச்சை மிளகாய்",category:"VEGETABLES",slug:"chillies",aliases:["green chilli","green chili","pachai milagai","milagai"],wholesale:30,retail:62},
  {cropName:"Red Banana",tamilName:"செவ்வாழை",category:"FRUITS",slug:"bananas",aliases:["red banana","sevvazhai","banana","vazhaipazham","வாழைப்பழம்"],wholesale:54,retail:97},
  {cropName:"Brinjal",tamilName:"கத்தரிக்காய்",category:"VEGETABLES",slug:"brinjal",aliases:["brinjal","eggplant","kathirikkai"],wholesale:25,retail:56},
  {cropName:"Okra",tamilName:"வெண்டைக்காய்",category:"VEGETABLES",slug:"okra",aliases:["okra","lady finger","vendakkai"],wholesale:27,retail:58},
  {cropName:"Spinach",tamilName:"பசலைக்கீரை",category:"GREENS",slug:"spinach",aliases:["spinach","pasalai keerai","keerai","கீரை"],wholesale:23,retail:52},
  {cropName:"Ponni Rice",tamilName:"பொன்னி அரிசி",category:"STAPLES",slug:"rice",aliases:["ponni rice","rice","arisi","அரிசி"],wholesale:40,retail:74},
  {cropName:"Raw Mango",tamilName:"மாங்காய்",category:"FRUITS",slug:"mangoes",aliases:["raw mango","mango","maangai"],wholesale:35,retail:72},
  {cropName:"Carrot",tamilName:"கேரட்",category:"VEGETABLES",slug:"carrots",aliases:["carrot","kerat"],wholesale:37,retail:68},
];
export function cropFor(name:string) {
  return crops.find(crop => crop.cropName.toLowerCase() === name.trim().toLowerCase());
}
export const cropImage = (slug:string) => "/images/" + slug + ".webp";
