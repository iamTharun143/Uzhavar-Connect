import type { PrismaClient } from "@prisma/client";

export function carryForwardVerifiedFarmers(db:Pick<PrismaClient,"user">) {
  return db.user.updateMany({
    where:{role:"FARMER",verified:true,kycStatus:"PENDING",kycSubmittedAt:null},
    data:{kycStatus:"VERIFIED"},
  });
}
