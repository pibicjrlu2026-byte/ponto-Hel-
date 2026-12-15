import { randomBytes } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Eight characters total, including the two-character role prefix: 30 random bits, no look-alikes. */
export function newHumanAccessCode(prefix: "AD" | "PH"): string {
  const symbols = Array.from(randomBytes(6), (byte) => ALPHABET[byte & 31]).join("");
  return `${prefix}${symbols}`;
}
