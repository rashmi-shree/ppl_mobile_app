import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "./api";
import { localDateString } from "./sessions";

export type BodyWeight = {
  log_date: string;
  weight: number;
  unit: string;
};

const LOCAL_KEY = "ppl-bodyweight-v1";

function key(userId?: string) {
  return userId ? `${LOCAL_KEY}-${userId}` : LOCAL_KEY;
}

async function readLocal(userId?: string): Promise<BodyWeight[]> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    return raw ? (JSON.parse(raw) as BodyWeight[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(rows: BodyWeight[], userId?: string): Promise<void> {
  await AsyncStorage.setItem(key(userId), JSON.stringify(rows));
}

export async function saveBodyWeight(
  userId: string | undefined,
  weight: number,
  unit: string
): Promise<{ ok: boolean }> {
  const log_date = localDateString();

  const local = (await readLocal(userId)).filter(
    (b) => b.log_date !== log_date
  );
  local.push({ log_date, weight, unit });
  local.sort((a, b) => a.log_date.localeCompare(b.log_date));
  await writeLocal(local, userId);

  if (!userId) return { ok: true };

  try {
    await apiFetch("/bodyweight", {
      method: "POST",
      body: JSON.stringify({ logDate: log_date, weight, unit }),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function getBodyWeights(
  userId?: string
): Promise<BodyWeight[]> {
  if (!userId) return readLocal(userId);

  try {
    const data = await apiFetch<{ entries: BodyWeight[] }>(
      "/bodyweight?limit=365"
    );
    const entries = data.entries.map((e) => ({
      ...e,
      log_date:
        ((e as unknown as Record<string, unknown>).logDate as string) ??
        e.log_date,
    }));
    entries.sort((a, b) => a.log_date.localeCompare(b.log_date));
    await writeLocal(entries, userId);
    return entries;
  } catch {
    return readLocal(userId);
  }
}
