import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import type { Coordinates } from "./geo";
import { getFirebase } from "./firebase";

export type PointStatus = "pending" | "liberado" | "bloqueado";

export type SafePoint = Coordinates & {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
};

type PointDoc = {
  name: string;
  activity?: string;
  address?: string;
  phone?: string;
  lat: number;
  lng: number;
  status: PointStatus;
};

/** Pontos aprovados. Leitura pública, sem login (issue #70). */
export async function fetchSafePoints(): Promise<SafePoint[]> {
  const { db } = getFirebase();
  const snap = await getDocs(query(collection(db, "points"), where("status", "==", "liberado")));
  return snap.docs.map((d) => {
    const p = d.data() as PointDoc;
    return { id: d.id, name: p.name, activity: p.activity ?? null, address: p.address ?? null, latitude: p.lat, longitude: p.lng };
  });
}

export type MyPoint = PointDoc & { cnpj: string | null };

export async function loadMyPoint(uid: string): Promise<MyPoint | null> {
  const { db } = getFirebase();
  const [point, company] = await Promise.all([getDoc(doc(db, "points", uid)), getDoc(doc(db, "companies", uid))]);
  if (!point.exists()) return null;
  return { ...(point.data() as PointDoc), cnpj: company.exists() ? (company.data().cnpj as string) : null };
}

export type PointInput = { name: string; activity: string; address: string; phone: string; lat: number; lng: number; cnpj: string };

/** Cadastro entra como pendente; só um admin libera no mapa (issue #48). */
export async function savePoint(uid: string, input: PointInput, exists: boolean): Promise<void> {
  const { db } = getFirebase();
  const data = {
    name: input.name.trim(),
    activity: input.activity.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    lat: input.lat,
    lng: input.lng,
  };
  if (exists) await updateDoc(doc(db, "points", uid), data);
  else await setDoc(doc(db, "points", uid), { ...data, status: "pending", createdAt: serverTimestamp() });
  await setDoc(doc(db, "companies", uid), { cnpj: input.cnpj });
}
