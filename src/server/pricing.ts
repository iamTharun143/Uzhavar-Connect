export const fees = {logisticsFeePerKg:5,platformFeePerKg:2};
export function split(farm:number,transit:number,platform:number,kg=1) {
  const total = farm+transit+platform;
  return {totalAmount:total*kg,farmerPayoutAmount:farm*kg,logisticsAmount:transit*kg,platformFeeAmount:platform*kg,farmerShare:total ? Math.round(farm/total*100) : 0};
}
export const middleman = (retail:number,kg:number) => Math.round(retail*kg*.45);
