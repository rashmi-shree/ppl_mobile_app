import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { getSessions, type WorkoutSession } from "../lib/sessions";
import {
  getBodyWeights,
  saveBodyWeight,
  type BodyWeight,
} from "../lib/bodyweight";
import { useAuth } from "../context/AuthContext";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface ExercisePR {
  name: string;
  weight: number;
  unit: string;
  date: string;
}

function computePRs(sessions: WorkoutSession[]): ExercisePR[] {
  const best: Record<string, ExercisePR> = {};
  for (const s of sessions) {
    for (const e of s.entries) {
      if (e.weight == null) continue;
      const key = e.exercise_id;
      if (!best[key] || e.weight > best[key].weight) {
        best[key] = {
          name: e.name,
          weight: e.weight,
          unit: e.unit,
          date: s.log_date ?? s.performed_at.slice(0, 10),
        };
      }
    }
  }
  return Object.values(best).sort((a, b) => b.weight - a.weight);
}

function computeStreak(sessions: WorkoutSession[]): number {
  const dates = [
    ...new Set(
      sessions.map((s) => s.log_date ?? s.performed_at.slice(0, 10))
    ),
  ].sort((a, b) => b.localeCompare(a));

  if (dates.length === 0) return 0;

  let streak = 1;
  let prev = new Date(dates[0]);

  for (let i = 1; i < dates.length; i++) {
    const cur = new Date(dates[i]);
    const diff =
      (prev.getTime() - cur.getTime()) / (1000 * 60 * 60 * 24);
    if (diff <= 2) {
      streak++;
      prev = cur;
    } else {
      break;
    }
  }
  return streak;
}

export default function ProgressScreen() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [weights, setWeights] = useState<BodyWeight[]>([]);
  const [loading, setLoading] = useState(true);
  const [bwInput, setBwInput] = useState("");
  const [bwSaving, setBwSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, w] = await Promise.all([
      getSessions(user?.id),
      getBodyWeights(user?.id),
    ]);
    setSessions(s);
    setWeights(w);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  const logBodyWeight = async () => {
    const n = parseFloat(bwInput);
    if (!n || n <= 0) return;
    setBwSaving(true);
    await saveBodyWeight(user?.id, n, "kg");
    setBwInput("");
    const updated = await getBodyWeights(user?.id);
    setWeights(updated);
    setBwSaving(false);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#6366f1" size="large" />
      </View>
    );
  }

  const prs = computePRs(sessions);
  const streak = computeStreak(sessions);
  const latestBW = weights[weights.length - 1];

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{sessions.length}</Text>
          <Text style={styles.statLabel}>Sessions</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{streak}</Text>
          <Text style={styles.statLabel}>Day streak</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {latestBW ? `${latestBW.weight}${latestBW.unit}` : "—"}
          </Text>
          <Text style={styles.statLabel}>Body weight</Text>
        </View>
      </View>

      {/* Body weight logger */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Log body weight</Text>
        <View style={styles.bwRow}>
          <TextInput
            style={styles.bwInput}
            value={bwInput}
            onChangeText={setBwInput}
            placeholder="e.g. 75.5"
            placeholderTextColor="#555"
            keyboardType="numeric"
          />
          <Text style={styles.bwUnit}>kg</Text>
          <TouchableOpacity
            style={[styles.bwBtn, bwSaving && styles.bwBtnDisabled]}
            onPress={logBodyWeight}
            disabled={bwSaving}
          >
            <Text style={styles.bwBtnText}>{bwSaving ? "…" : "Log"}</Text>
          </TouchableOpacity>
        </View>

        {weights.length > 0 && (
          <View style={styles.bwHistory}>
            {weights
              .slice(-7)
              .reverse()
              .map((w, i) => (
                <View key={i} style={styles.bwEntry}>
                  <Text style={styles.bwDate}>{formatDate(w.log_date)}</Text>
                  <Text style={styles.bwWeight}>
                    {w.weight} {w.unit}
                  </Text>
                </View>
              ))}
          </View>
        )}
      </View>

      {/* Personal Records */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Personal Records</Text>
        {prs.length === 0 ? (
          <Text style={styles.emptyText}>Log workouts to see your PRs.</Text>
        ) : (
          prs.map((pr, i) => (
            <View key={i} style={styles.prRow}>
              <Text style={styles.prName}>{pr.name}</Text>
              <View style={styles.prRight}>
                <Text style={styles.prWeight}>
                  {pr.weight} {pr.unit}
                </Text>
                <Text style={styles.prDate}>{formatDate(pr.date)}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Recent volume */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent sessions</Text>
        {sessions.slice(0, 5).map((s, i) => (
          <View key={i} style={styles.sessionRow}>
            <Text style={styles.sessionDay}>
              {s.day_id.charAt(0).toUpperCase() + s.day_id.slice(1)}
            </Text>
            <Text style={styles.sessionDate}>
              {s.log_date ?? s.performed_at.slice(0, 10)}
            </Text>
            <Text style={styles.sessionSets}>
              {s.entries.length} exercises
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#0f1115" },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0f1115" },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: "#1a1d23",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  statValue: { color: "#6366f1", fontSize: 24, fontWeight: "800" },
  statLabel: { color: "#666", fontSize: 11, marginTop: 4 },
  section: {
    backgroundColor: "#1a1d23",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 14,
  },
  bwRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  bwInput: {
    flex: 1,
    backgroundColor: "#252830",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#fff",
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#2e3240",
  },
  bwUnit: { color: "#888", fontSize: 14 },
  bwBtn: {
    backgroundColor: "#6366f1",
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  bwBtnDisabled: { opacity: 0.6 },
  bwBtnText: { color: "#fff", fontWeight: "600" },
  bwHistory: { marginTop: 14, gap: 8 },
  bwEntry: { flexDirection: "row", justifyContent: "space-between" },
  bwDate: { color: "#888", fontSize: 13 },
  bwWeight: { color: "#ddd", fontSize: 13, fontWeight: "600" },
  prRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#252830",
  },
  prName: { color: "#ddd", fontSize: 13, flex: 1 },
  prRight: { alignItems: "flex-end" },
  prWeight: { color: "#6366f1", fontSize: 14, fontWeight: "700" },
  prDate: { color: "#555", fontSize: 11 },
  emptyText: { color: "#555", fontSize: 13 },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#252830",
    gap: 8,
  },
  sessionDay: { color: "#fff", fontSize: 13, fontWeight: "600", width: 48 },
  sessionDate: { color: "#888", fontSize: 12, flex: 1 },
  sessionSets: { color: "#555", fontSize: 12 },
});
