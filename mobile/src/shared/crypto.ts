import * as Crypto from "expo-crypto";

export const sha256Hex = (text: string): Promise<string> => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
export const randomId = (): string => Crypto.randomUUID();
export const randomBytes = (count: number): Uint8Array => Crypto.getRandomBytes(count);
