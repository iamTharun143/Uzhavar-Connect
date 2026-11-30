import { db } from "../src/server/db";
import { dispatchBasket } from "../src/server/subscriptions";

async function dispatchDue() {
  const due = await db.basketSubscription.findMany({
    where:{status:"ACTIVE",nextDeliveryAt:{lte:new Date()}},select:{id:true,nextDeliveryAt:true},orderBy:{nextDeliveryAt:"asc"},take:100,
  });
  let dispatched = 0;
  for (const row of due) {
    try {
      await dispatchBasket(row.id,"scheduled",{expectedDeliveryAt:row.nextDeliveryAt.toISOString()});
      dispatched++;
    } catch(error) {
      process.exitCode = 1;
      console.error(row.id,error instanceof Error?error.message:String(error));
    }
  }
  console.log("Processed "+dispatched+" of "+due.length+" due baskets.");
}
dispatchDue().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
