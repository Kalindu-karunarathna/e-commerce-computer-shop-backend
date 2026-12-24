import { env } from "./env.js";

export function isPayHereEnabled() {
  return env.PAYHERE.enabled;
}
