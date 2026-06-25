import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { workouts, type Exercise } from "../lib/workouts";
import {
  getSessions,
  saveSession,
  localDateString,
  type SessionEntry,
} from "../lib/sessions";
import { useAuth } from "../context/AuthContext";

type DayId = "push" | "pull" | "legs";
type SyncState = "idle" | "saving" | "saved" | "error";

const DAY_ORDER: DayId[] = ["push", "pull", "legs"];
const DAY_LABELS: Record<DayId, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
};

interface SetRow {
  weight: string;
  reps: string;
  done: boolean;
}

function makeEmptySets(count: number): SetRow[] {
  return Array.from({ length: count }, () => ({ weight: "", reps: "", done: false }));
}

function nextDay(sessions: { day_id: string }[]): DayId {
  if (sessions.length === 0) return "push";
  const last = sessions[0].day_id as DayId;
  const idx = DAY_ORDER.indexOf(last);
  return DAY_ORDER[(idx + 1) % 3];
}

export default function TrackerScreen() {
  const { user } = useAuth();
  const [activeDay, setActiveDay] = useState<DayId>("push");
  const [sets, setSets] = useState<Record<string, SetRow[]>>({});
  const [sync, setSync] = useState<SyncState>("idle");
  const [loading, setLoading] = useState(true);

  // Load last session to suggest the next day
  useEffect(() => {
    getSessions(user?.id).then((sessions) => {
      setActiveDay(nextDay(sessions));
      setLoading(false);
    });
  }, [user?.id]);

  const workout = useMemo(
    () => workouts.find((w) => w.id === activeDay),
    [activeDay]
  );

  const getSetsForExercise = useCallback(
    (ex: Exercise): SetRow[] => {
      if (!sets[ex.id]) {
        const count = parseInt(ex.sets) || 3;
        return makeEmptySets(count);
      }
      return sets[ex.id];
    },
    [sets]
  );

  const updateSet = (
    exId: string,
    setIdx: number,
    field: "weight" | "reps",
    value: string
  ) => {
    setSets((prev) => {
      const current = prev[exId] ?? makeEmptySets(3);
      const updated = current.map((s, i) =>
        i === setIdx ? { ...s, [field]: value } : s
      );
      return { ...prev, [exId]: updated };
    });
  };

  const toggleSetDone = (exId: string, setIdx: number) => {
    setSets((prev) => {
      const current = prev[exId] ?? makeEmptySets(3);
      const updated = current.map((s, i) =>
        i === setIdx ? { ...s, done: !s.done } : s
      );
      return { ...prev, [exId]: updated };
    });
  };

  const logWorkout = async () => {
    if (!workout) return;
    setSync("saving");

    const entries: SessionEntry[] = workout.exercises
      .map((ex) => {
        const exSets = sets[ex.id] ?? [];
        const filledSets = exSets.filter(
          (s) => s.weight !== "" || s.reps !== ""
        );
        if (filledSets.length === 0) return null;
        const weights = filledSets.map((s) =>
          s.weight !== "" ? parseFloat(s.weight) : null
        );
        const reps = filledSets.map((s) =>
          s.reps !== "" ? parseInt(s.reps) : 0
        );
        return {
          exercise_id: ex.id,
          name: ex.name,
          weight: weights[0],
          unit: "kg",
          reps,
          weights,
        } as SessionEntry;
      })
      .filter((e): e is SessionEntry => e !== null);

    if (entries.length === 0) {
      Alert.alert("No sets logged", "Log at least one set before saving.");
      setSync("idle");
      return;
    }

    const { ok } = await saveSession(user?.id, activeDay, entries);
    setSync(ok ? "saved" : "error");

    if (ok) {
      setSets({});
      setTimeout(() => setSync("idle"), 2000);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#6366f1" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Day tabs */}
      <View style={styles.dayTabs}>
        {DAY_ORDER.map((d) => (
          <TouchableOpacity
            key={d}
            style={[styles.dayTab, activeDay === d && styles.dayTabActive]}
            onPress={() => setActiveDay(d)}
          >
            <Text
              style={[
                styles.dayTabText,
                activeDay === d && styles.dayTabTextActive,
              ]}
            >
              {DAY_LABELS[d]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {workout?.exercises.map((ex) => {
          const exSets = getSetsForExercise(ex);
          return (
            <View key={ex.id} style={styles.exerciseCard}>
              <Text style={styles.exerciseName}>{ex.name}</Text>
              <Text style={styles.exerciseMeta}>
                {ex.sets} sets · {ex.reps}
              </Text>

              {/* Column headers */}
              <View style={styles.setHeader}>
                <Text style={[styles.setHeaderText, { flex: 0.4 }]}>Set</Text>
                <Text style={[styles.setHeaderText, { flex: 1 }]}>kg</Text>
                <Text style={[styles.setHeaderText, { flex: 1 }]}>Reps</Text>
                <Text style={[styles.setHeaderText, { flex: 0.6 }]}>✓</Text>
              </View>

              {exSets.map((s, i) => (
                <View key={i} style={styles.setRow}>
                  <Text style={[styles.setNum, { flex: 0.4 }]}>{i + 1}</Text>
                  <TextInput
                    style={[styles.setInput, { flex: 1 }]}
                    value={s.weight}
                    onChangeText={(v) => updateSet(ex.id, i, "weight", v)}
                    placeholder="0"
                    placeholderTextColor="#555"
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={[styles.setInput, { flex: 1 }]}
                    value={s.reps}
                    onChangeText={(v) => updateSet(ex.id, i, "reps", v)}
                    placeholder="0"
                    placeholderTextColor="#555"
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    style={[styles.doneBtn, s.done && styles.doneBtnActive]}
                    onPress={() => toggleSetDone(ex.id, i)}
                  >
                    <Text style={styles.doneBtnText}>{s.done ? "✓" : "○"}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          );
        })}

        <TouchableOpacity
          style={[
            styles.logBtn,
            sync === "saving" && styles.logBtnDisabled,
            sync === "saved" && styles.logBtnSaved,
            sync === "error" && styles.logBtnError,
          ]}
          onPress={logWorkout}
          disabled={sync === "saving"}
          activeOpacity={0.8}
        >
          {sync === "saving" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.logBtnText}>
              {sync === "saved"
                ? "✓ Saved"
                : sync === "error"
                ? "Error — retry"
                : `Log ${DAY_LABELS[activeDay]} Workout`}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1115" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0f1115" },
  dayTabs: {
    flexDirection: "row",
    backgroundColor: "#1a1d23",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 8,
  },
  dayTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: "#252830",
  },
  dayTabActive: { backgroundColor: "#6366f1" },
  dayTabText: { color: "#888", fontSize: 13, fontWeight: "600" },
  dayTabTextActive: { color: "#fff" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  exerciseCard: {
    backgroundColor: "#1a1d23",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  exerciseName: { color: "#fff", fontSize: 16, fontWeight: "700" },
  exerciseMeta: { color: "#888", fontSize: 12, marginTop: 2, marginBottom: 12 },
  setHeader: { flexDirection: "row", marginBottom: 6 },
  setHeaderText: { color: "#555", fontSize: 11, fontWeight: "600" },
  setRow: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 6 },
  setNum: { color: "#666", fontSize: 13, textAlign: "center" },
  setInput: {
    backgroundColor: "#252830",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: "#fff",
    fontSize: 14,
    textAlign: "center",
    borderWidth: 1,
    borderColor: "#2e3240",
  },
  doneBtn: {
    flex: 0.6,
    alignItems: "center",
    justifyContent: "center",
    height: 36,
    borderRadius: 8,
    backgroundColor: "#252830",
    borderWidth: 1,
    borderColor: "#2e3240",
  },
  doneBtnActive: { backgroundColor: "#22c55e", borderColor: "#22c55e" },
  doneBtnText: { color: "#fff", fontSize: 14 },
  logBtn: {
    backgroundColor: "#6366f1",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  logBtnDisabled: { opacity: 0.6 },
  logBtnSaved: { backgroundColor: "#22c55e" },
  logBtnError: { backgroundColor: "#ef4444" },
  logBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
