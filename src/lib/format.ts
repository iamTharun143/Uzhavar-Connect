export const inr = (amount:number) => "₹"+amount.toLocaleString("en-IN");
export const kilograms = (amount:number) => amount.toLocaleString("en-IN")+" kg";
export const humanize = (value:string) => value.toLowerCase().replaceAll("_"," ").replace(/\b\w/g,char=>char.toUpperCase());
export const harvestAge = (date:string) => {
  const hours = Math.max(0,Math.floor((Date.now()-Date.parse(date))/3600000));
  return hours<1?"Just harvested":hours<24?hours+"h ago":Math.floor(hours/24)+"d ago";
};
export const deadline = (date:string) => {
  const mins = Math.ceil((Date.parse(date)-Date.now())/60000);
  if (mins<=0) return "Closed";
  const hours = Math.floor(mins/60);
  return hours>=24?Math.floor(hours/24)+"d "+(hours%24)+"h left":hours>0?hours+"h "+(mins%60)+"m left":mins+"m left";
};
export const calendar = (date:string) => new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}).format(new Date(date));
