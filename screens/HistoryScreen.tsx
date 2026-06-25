import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { getSessions, deleteSession, type WorkoutSession } from "../lib/sessions";
import { useAuth } from "../context/AuthContext";

const DAY_LABELS: Record<string, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
};

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function HistoryScreen() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await getSessions(user?.id);
    setSessions(data);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  const confirmDelete = (session: WorkoutSession) => {
    Alert.alert(
      "Delete session?",
      `Remove ${DAY_LABELS[session.day_id] ?? session.day_id} on ${
        session.log_date ?? formatDate(session.performed_at)
      }?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteSession(user?.id, session);
            setSessions((prev) => prev.filter((s) => s.id !== session.id));
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#6366f1" size="large" />
      </View>
    );
  }

  if (sessions.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No sessions yet.</Text>
        <Text style={styles.emptySubText}>Log a workout to see it here.</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.list}
      data={sessions}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.content}
      renderItem={({ item: s }) => (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.dayBadge}>
              <Text style={styles.dayBadgeText}>
                {DAY_LABELS[s.day_id] ?? s.day_id}
              </Text>
            </View>
            <Text style={styles.dateText}>
              {s.log_date ?? formatDate(s.performed_at)}
            </Text>
            <TouchableOpacity
              onPress={() => confirmDelete(s)}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {s.entries.map((e, i) => (
            <View key={i} style={styles.entryRow}>
              <Text style={styles.entryName}>{e.name}</Text>
              <Text style={styles.entryDetail}>
                {e.reps?.length
                  ? e.reps
                      .map((r, ri) =>
                        e.weights?.[ri] != null
                          ? `${e.weights[ri]}${e.unit}×${r}`
                          : `${r} reps`
                      )
                      .join("  ")
                  : e.weight != null
                  ? `${e.weight}${e.unit}`
                  : "—"}
              </Text>
            </View>
          ))}

          {s.rpe != null && (
            <Text style={styles.rpe}>RPE {s.rpe}</Text>
          )}
          {s.notes ? <Text style={styles.notes}>{s.notes}</Text> : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: "#0f1115" },
  content: { padding: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0f1115",
    gap: 8,
  },
  emptyText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  emptySubText: { color: "#666", fontSize: 14 },
  card: {
    backgroundColor: "#1a1d23",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 10,
  },
  dayBadge: {
    backgroundColor: "#6366f1",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dayBadgeText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  dateText: { flex: 1, color: "#aaa", fontSize: 13 },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#2e3240",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: { color: "#888", fontSize: 12 },
  entryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#252830",
  },
  entryName: { color: "#ddd", fontSize: 13, flex: 1 },
  entryDetail: { color: "#888", fontSize: 12, textAlign: "right", flex: 1 },
  rpe: { color: "#6366f1", fontSize: 12, marginTop: 8 },
  notes: { color: "#666", fontSize: 12, marginTop: 4, fontStyle: "italic" },
});
