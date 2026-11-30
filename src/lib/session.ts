import { jwtVerify, SignJWT } from "jose";

export const cookieName = "uzhavar_session";
export const sessionAge = 60 * 60 * 24 * 7;
export const demoEnabled = () => process.env.NODE_ENV==="development" || process.env.UZHAVAR_LOCAL_DEMO==="1";
const signOptions = {issuer:"uzhavar-connect",audience:"uzhavar-web"};
function key() {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return new TextEncoder().encode(configured);
  if (demoEnabled()) {
    return new TextEncoder().encode("uzhavar-loopback-demo-only-change-for-deployment");
  }
  throw new Error("Set SESSION_SECRET to a secret of at least 32 characters");
}
export function issueSession(id:string) {
  return new SignJWT({}).setProtectedHeader({alg:"HS256"}).setSubject(id)
    .setIssuer(signOptions.issuer).setAudience(signOptions.audience)
    .setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+sessionAge).sign(key());
}
export async function readSession(token?:string) {
  if (!token) return null;
  try {
    const {payload} = await jwtVerify(token,key(),{...signOptions,algorithms:["HS256"]});
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
