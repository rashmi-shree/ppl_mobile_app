import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "./api";

export type SessionEntry = {
  exercise_id: string;
  name: string;
  weight: number | null;
  unit: string;
  reps?: number[];
  weights?: (number | null)[];
};

export type WorkoutSession = {
  id: string;
  day_id: string;
  log_date?: string;
  performed_at: string;
  entries: SessionEntry[];
  notes?: string | null;
  rpe?: number | null;
};

const LOCAL_KEY = "ppl-sessions-v1";

function localKey(userId?: string) {
  return userId ? `${LOCAL_KEY}-${userId}` : LOCAL_KEY;
}

export function localDateString(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function readLocal(userId?: string): Promise<WorkoutSession[]> {
  try {
    const raw = await AsyncStorage.getItem(localKey(userId));
    return raw ? (JSON.parse(raw) as WorkoutSession[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(
  sessions: WorkoutSession[],
  userId?: string
): Promise<void> {
  await AsyncStorage.setItem(localKey(userId), JSON.stringify(sessions));
}

export async function saveSession(
  userId: string | undefined,
  dayId: string,
  entries: SessionEntry[],
  opts: { notes?: string | null; rpe?: number | null } = {}
): Promise<{ ok: boolean }> {
  const performedAt = new Date().toISOString();
  const logDate = localDateString();
  const notes = opts.notes ?? null;
  const rpe = opts.rpe ?? null;

  // Local-first write
  const local = (await readLocal(userId)).filter(
    (s) => !(s.day_id === dayId && s.log_date === logDate)
  );
  local.unshift({
    id: `local-${dayId}-${logDate}`,
    day_id: dayId,
    log_date: logDate,
    performed_at: performedAt,
    entries,
    notes,
    rpe,
  });
  await writeLocal(local.slice(0, 200), userId);

  if (!userId) return { ok: true };

  try {
    await apiFetch("/sessions", {
      method: "POST",
      body: JSON.stringify({ dayId, logDate, performedAt, entries, notes, rpe }),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function updateSession(
  userId: string | undefined,
  session: WorkoutSession
): Promise<{ ok: boolean }> {
  const isLocal = session.id.startsWith("local-");

  const local = (await readLocal(userId)).map((s) =>
    s.id === session.id ? session : s
  );
  await writeLocal(local, userId);

  if (!userId || isLocal) return { ok: true };

  try {
    await apiFetch(`/sessions/${session.id}`, {
      method: "PUT",
      body: JSON.stringify({
        entries: session.entries,
        notes: session.notes ?? null,
        rpe: session.rpe ?? null,
      }),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function deleteSession(
  userId: string | undefined,
  session: WorkoutSession
): Promise<{ ok: boolean }> {
  const isLocal = session.id.startsWith("local-");

  const local = (await readLocal(userId)).filter((s) => s.id !== session.id);
  await writeLocal(local, userId);

  if (!userId || isLocal) return { ok: true };

  try {
    await apiFetch(`/sessions/${session.id}`, { method: "DELETE" });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function getSessions(
  userId?: string
): Promise<WorkoutSession[]> {
  if (!userId) return readLocal(userId);

  try {
    const data = await apiFetch<{ sessions: WorkoutSession[] }>(
      "/sessions?limit=200"
    );
    const sessions = data.sessions.map((s) => {
      const r = s as unknown as Record<string, unknown>;
      return {
        ...s,
        day_id: (r.dayId as string) ?? s.day_id,
        log_date: (r.logDate as string) ?? s.log_date,
        performed_at: (r.performedAt as string) ?? s.performed_at,
      };
    });
    await writeLocal(sessions, userId);
    return sessions;
  } catch {
    return readLocal(userId);
  }
}
