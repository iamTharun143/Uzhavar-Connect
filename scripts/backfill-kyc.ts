import { db } from "../src/server/db";
import { carryForwardVerifiedFarmers } from "../src/server/kyc";

carryForwardVerifiedFarmers(db)
  .then(result=>console.log("Preserved verification for "+result.count+" existing farmers."))
  .catch(error=>{console.error(error);process.exitCode=1;})
  .finally(()=>db.$disconnect());
