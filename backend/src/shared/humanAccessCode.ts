import { randomBytes } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Twelve base-32 symbols keep codes strong while avoiding look-alike characters. */
export function newHumanAccessCode(prefix: "AD" | "PH"): string {
  const symbols = Array.from(randomBytes(12), (byte) => ALPHABET[byte & 31]).join("");
  return `${prefix}-${symbols.match(/.{4}/g)!.join("-")}`;
}
