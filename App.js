import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const STORAGE_KEY = '@medmind_v2';
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);

const defaultState = {
  meds: [
    { id: uid(), name: 'Vitamin D', dose: '1 capsule', time: '08:00', pillsLeft: 20, refillAt: 5, color: '#4F8EF7', notes: 'After breakfast' },
    { id: uid(), name: 'Blood Pressure', dose: '1 tablet', time: '20:00', pillsLeft: 12, refillAt: 5, color: '#34C759', notes: '' },
  ],
  log: {}, // { 'YYYY-MM-DD': { [medId]: 'HH:MM' } }
};

function parseTime(str) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((str || '').trim());
  if (!m) return null;
  return { hour: parseInt(m[1], 10), minute: parseInt(m[2], 10) };
}

function timeLabel(str) {
  const t = parseTime(str);
  if (!t) return str || '--:--';
  const h = t.hour % 12 || 12;
  const ampm = t.hour < 12 ? 'AM' : 'PM';
  return `${h}:${String(t.minute).padStart(2, '0')} ${ampm}`;
}

export default function App() {
  const [state, setState] = useState(defaultState);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('today'); // today | add | history
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [time, setTime] = useState('');
  const [pillsLeft, setPillsLeft] = useState('');
  const [refillAt, setRefillAt] = useState('5');
  const [notes, setNotes] = useState('');
  const [notifStatus, setNotifStatus] = useState('unknown');

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setState(JSON.parse(raw));
        else {
          const old = await AsyncStorage.getItem('@medmind_v1');
          if (old) setState(JSON.parse(old));
        }
      } catch (e) {
        console.log('load error', e);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, loaded]);

  useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') { setNotifStatus('web'); return; }
      const { status } = await Notifications.requestPermissionsAsync();
      setNotifStatus(status);
      if (status !== 'granted') return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const med of state.meds) {
        const t = parseTime(med.time);
        if (!t) continue;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'MedMind reminder',
            body: `Time to take ${med.name}${med.dose ? ` (${med.dose})` : ''}`,
            sound: false,
            data: { medId: med.id },
          },
          trigger: { hour: t.hour, minute: t.minute, repeats: true },
        });
      }
    })().catch((e) => console.log('notif error', e));
  }, [state.meds]);

  const today = todayKey();
  const takenMap = state.log[today] || {};

  const progress = useMemo(() => {
    const total = state.meds.length || 1;
    const done = state.meds.filter((m) => takenMap[m.id]).length;
    return { total: state.meds.length, done, pct: Math.round((done / total) * 100) };
  }, [state.meds, takenMap]);

  const markTaken = (medId) => {
    setState((prev) => {
      const day = { ...(prev.log[today] || {}) };
      if (day[medId]) {
        delete day[medId];
        return { ...prev, log: { ...prev.log, [today]: day } };
      }
      day[medId] = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const meds = prev.meds.map((m) =>
        m.id === medId ? { ...m, pillsLeft: Math.max(0, (Number(m.pillsLeft) || 0) - 1) } : m
      );
      return { ...prev, meds, log: { ...prev.log, [today]: day } };
    });
  };

  const resetForm = () => {
    setEditingId(null); setName(''); setDose(''); setTime(''); setPillsLeft(''); setRefillAt('5'); setNotes('');
  };

  const startEdit = (med) => {
    setEditingId(med.id);
    setName(med.name); setDose(med.dose || ''); setTime(med.time || '');
    setPillsLeft(String(med.pillsLeft ?? '')); setRefillAt(String(med.refillAt ?? '5')); setNotes(med.notes || '');
    setTab('add');
  };

  const saveMed = () => {
    if (!name.trim()) return Alert.alert('Missing name', 'Please enter a medicine name.');
    const t = parseTime(time);
    if (!t) return Alert.alert('Invalid time', 'Use 24-hour format HH:MM, e.g. 08:30.');
    const payload = {
      name: name.trim(),
      dose: dose.trim(),
      time: `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`,
      pillsLeft: Math.max(0, parseInt(pillsLeft || '0', 10) || 0),
      refillAt: Math.max(0, parseInt(refillAt || '5', 10) || 5),
      notes: notes.trim(),
    };
    if (editingId) {
      setState((prev) => ({ ...prev, meds: prev.meds.map((m) => m.id === editingId ? { ...m, ...payload } : m) }));
    } else {
      const med = { id: uid(), ...payload, color: ['#4F8EF7', '#34C759', '#FF9500', '#AF52DE', '#FF3B30'][state.meds.length % 5] };
      setState((prev) => ({ ...prev, meds: [...prev.meds, med] }));
    }
    resetForm();
    setTab('today');
  };

  const removeMed = (id) => {
    Alert.alert('Remove medicine', 'Delete this medicine and its reminders?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { setState((p) => ({ ...p, meds: p.meds.filter((m) => m.id !== id) })); if (editingId === id) resetForm(); } },
    ]);
  };

  const refill = (id) => {
    Alert.alert('Refill', 'How many doses to add?', [
      { text: 'Cancel', style: 'cancel' },
      { text: '+10', onPress: () => adjustStock(id, 10) },
      { text: '+30', onPress: () => adjustStock(id, 30) },
    ]);
  };
  const adjustStock = (id, delta) => setState((p) => ({ ...p, meds: p.meds.map((m) => m.id === id ? { ...m, pillsLeft: Math.max(0, (Number(m.pillsLeft)||0) + delta) } : m) }));

  const markAllTaken = () => {
    setState((prev) => {
      const day = { ...(prev.log[today] || {}) };
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const meds = prev.meds.map((m) => {
        if (!day[m.id]) { day[m.id] = now; return { ...m, pillsLeft: Math.max(0, (Number(m.pillsLeft)||0) - 1) }; }
        return m;
      });
      return { ...prev, meds, log: { ...prev.log, [today]: day } };
    });
  };

  const clearToday = () => {
    Alert.alert('Clear today', 'Reset today\'s checkmarks? (Stock counts will not change.)', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => setState((p) => ({ ...p, log: { ...p.log, [today]: {} } })) },
    ]);
  };

  const exportData = async () => {
    const summary = {
      exportedAt: new Date().toISOString(),
      meds: state.meds.map(({name,dose,time,pillsLeft,refillAt,notes}) => ({name,dose,time,pillsLeft,refillAt,notes})),
      historyDays: Object.keys(state.log).length,
    };
    const text = `MedMind summary\n${JSON.stringify(summary, null, 2)}`;
    try { await Share.share({ message: text }); }
    catch { Alert.alert('Summary', text); }
  };

  const historyDays = Object.keys(state.log).sort().reverse().slice(0, 14);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>MedMind</Text>
          <Text style={styles.subtitle}>Daily meds, simple and on time.</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{progress.done}/{progress.total}</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {[
          { k: 'today', label: 'Today' },
          { k: 'add', label: editingId ? 'Edit' : 'Add med' },
          { k: 'history', label: 'History' },
        ].map((t) => (
          <TouchableOpacity key={t.k} onPress={() => setTab(t.k)} style={[styles.tab, tab === t.k && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t.k && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'today' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Today's progress</Text>
            <Text style={styles.progressBig}>{progress.pct}%</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress.pct}%` }]} />
            </View>
            <Text style={styles.muted}>{progress.done} of {progress.total} doses taken • {today}</Text>
            <View style={styles.rowActions}>
              <TouchableOpacity onPress={markAllTaken} style={styles.smallBtn}><Text style={styles.smallBtnText}>Mark all taken</Text></TouchableOpacity>
              <TouchableOpacity onPress={clearToday} style={[styles.smallBtn, styles.smallBtnGhost]}><Text style={[styles.smallBtnText, styles.smallBtnTextGhost]}>Clear today</Text></TouchableOpacity>
            </View>
          </View>

          {notifStatus !== 'granted' && notifStatus !== 'unknown' && (
            <View style={styles.notice}><Text style={styles.noticeText}>Notifications: {notifStatus === 'web' ? 'use a phone/Expo Go for reminders.' : 'permission not granted — enable in settings for reminders.'}</Text></View>
          )}

          {state.meds.length === 0 && (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No medicines yet</Text>
              <Text style={styles.muted}>Add your first medicine to get reminders and track doses.</Text>
            </View>
          )}

          {state.meds.map((med) => {
            const taken = !!takenMap[med.id];
            const low = Number(med.pillsLeft) <= Number(med.refillAt);
            return (
              <TouchableOpacity key={med.id} style={styles.medCard} onPress={() => markTaken(med.id)} onLongPress={() => startEdit(med)}>
                <View style={[styles.medDot, { backgroundColor: med.color }]} />
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.medName}>{med.name}</Text>
                    <Text style={styles.medTime}>{timeLabel(med.time)}</Text>
                  </View>
                  <Text style={styles.muted}>{med.dose || 'Dose not set'} • {med.pillsLeft} left</Text>
                  {med.notes ? <Text style={styles.notes}>{med.notes}</Text> : null}
                  {low && (
                    <TouchableOpacity onPress={() => refill(med.id)} style={styles.refillPill}>
                      <Text style={styles.refillText}>Low stock — tap to refill</Text>
                    </TouchableOpacity>
                  )}
                  {taken && <Text style={styles.takenText}>Taken at {takenMap[med.id]}</Text>}
                </View>
                <View style={[styles.check, taken && styles.checkOn]}>
                  <Text style={[styles.checkMark, taken && styles.checkMarkOn]}>{taken ? '✓' : ''}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
          <Text style={styles.hint}>Tip: tap to mark taken/undo. Long-press to edit. Use Add tab to delete.</Text>
        </ScrollView>
      )}

      {tab === 'add' && (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{editingId ? 'Edit medicine' : 'Add a medicine'}</Text>
            <Text style={styles.label}>Medicine name *</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Metformin" placeholderTextColor="#999" />
            <Text style={styles.label}>Dose</Text>
            <TextInput style={styles.input} value={dose} onChangeText={setDose} placeholder="e.g. 1 tablet" placeholderTextColor="#999" />
            <Text style={styles.label}>Reminder time (24h) *</Text>
            <TextInput style={styles.input} value={time} onChangeText={setTime} placeholder="08:30" placeholderTextColor="#999" keyboardType="numbers-and-punctuation" />
            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.label}>Pills left</Text>
                <TextInput style={styles.input} value={pillsLeft} onChangeText={setPillsLeft} placeholder="30" placeholderTextColor="#999" keyboardType="numeric" />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.label}>Refill alert at</Text>
                <TextInput style={styles.input} value={refillAt} onChangeText={setRefillAt} placeholder="5" placeholderTextColor="#999" keyboardType="numeric" />
              </View>
            </View>
            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput style={styles.input} value={notes} onChangeText={setNotes} placeholder="e.g. after food" placeholderTextColor="#999" />
            <TouchableOpacity style={styles.primaryBtn} onPress={saveMed}>
              <Text style={styles.primaryBtnText}>{editingId ? 'Save changes' : 'Save medicine'}</Text>
            </TouchableOpacity>
            {editingId ? (
              <View style={styles.rowActions}>
                <TouchableOpacity style={[styles.smallBtn, styles.smallBtnGhost]} onPress={() => { resetForm(); setTab('today'); }}><Text style={[styles.smallBtnText, styles.smallBtnTextGhost]}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.smallBtn, styles.dangerBtn]} onPress={() => removeMed(editingId)}><Text style={styles.dangerBtnText}>Delete</Text></TouchableOpacity>
              </View>
            ) : null}
            <Text style={styles.muted}>Reminders are scheduled daily at the time you set (allow notifications on a physical device).</Text>
          </View>
        </ScrollView>
      )}

      {tab === 'history' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Recent history</Text>
            {historyDays.length === 0 && <Text style={styles.muted}>No history yet. Mark a dose as taken to start tracking.</Text>}
            {historyDays.map((day) => {
              const entries = state.log[day] || {};
              const count = Object.keys(entries).length;
              return (
                <View key={day} style={styles.historyRow}>
                  <View>
                    <Text style={styles.historyDay}>{day}</Text>
                    <Text style={styles.muted}>{count} dose(s) logged</Text>
                  </View>
                  <View style={styles.historyCount}><Text style={styles.historyCountText}>{count}</Text></View>
                </View>
              );
            })}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Data & privacy</Text>
            <Text style={styles.muted}>Your medicine list and logs stay on this device (local storage). No account, no server.</Text>
            <View style={styles.rowActions}>
              <TouchableOpacity style={styles.smallBtn} onPress={exportData}><Text style={styles.smallBtnText}>Export summary</Text></TouchableOpacity>
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>About</Text>
            <Text style={styles.muted}>
              MedMind helps you remember daily medications, log doses, and notice refills before you run out.
              It is a personal reminder tool and not a substitute for professional medical advice.
            </Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F8FB' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: '#162033' },
  subtitle: { fontSize: 14, color: '#6B7280', marginTop: 2 },
  badge: { backgroundColor: '#162033', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  badgeText: { color: '#fff', fontWeight: '700' },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 4 },
  tab: { flex: 1, paddingVertical: 10, marginHorizontal: 4, borderRadius: 12, backgroundColor: '#E8ECF2', alignItems: 'center' },
  tabActive: { backgroundColor: '#2F6FED' },
  tabText: { color: '#4B5563', fontWeight: '700' },
  tabTextActive: { color: '#fff' },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#162033', marginBottom: 10 },
  progressBig: { fontSize: 36, fontWeight: '800', color: '#2F6FED' },
  progressTrack: { height: 10, backgroundColor: '#E8ECF2', borderRadius: 8, marginTop: 10, marginBottom: 8, overflow: 'hidden' },
  progressFill: { height: 10, backgroundColor: '#2F6FED', borderRadius: 8 },
  muted: { color: '#6B7280', fontSize: 13, lineHeight: 19 },
  empty: { padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#162033', marginBottom: 6 },
  medCard: { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 1 },
  medDot: { width: 10, height: 42, borderRadius: 6, marginRight: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  medName: { fontSize: 16, fontWeight: '700', color: '#162033' },
  medTime: { fontSize: 13, color: '#2F6FED', fontWeight: '700' },
  notes: { color: '#8A6A00', fontSize: 12, marginTop: 2 },
  check: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  checkOn: { backgroundColor: '#34C759', borderColor: '#34C759' },
  checkMark: { color: '#CBD5E1', fontWeight: '800' },
  checkMarkOn: { color: '#fff' },
  takenText: { marginTop: 6, color: '#1E9E4A', fontSize: 12, fontWeight: '600' },
  refillPill: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#FFF4E5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  refillText: { color: '#C25A00', fontSize: 12, fontWeight: '700' },
  hint: { textAlign: 'center', color: '#6B7280', marginTop: 8, fontSize: 12 },
  label: { color: '#374151', fontWeight: '600', marginBottom: 6, marginTop: 8 },
  input: { backgroundColor: '#F3F5F8', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#162033', borderWidth: 1, borderColor: '#E5E7EB' },
  row: { flexDirection: 'row' },
  primaryBtn: { backgroundColor: '#2F6FED', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 18, marginBottom: 10 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  rowActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  smallBtn: { backgroundColor: '#2F6FED', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  smallBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  smallBtnGhost: { backgroundColor: '#EEF2F7' },
  smallBtnTextGhost: { color: '#374151' },
  dangerBtn: { backgroundColor: '#FDECEC' },
  dangerBtnText: { color: '#C0352B', fontWeight: '700', fontSize: 12 },
  notice: { backgroundColor: '#FFF8E6', padding: 12, borderRadius: 12, marginBottom: 12 },
  noticeText: { color: '#7A5B00', fontSize: 12 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  historyDay: { fontSize: 15, fontWeight: '700', color: '#162033' },
  historyCount: { backgroundColor: '#EEF4FF', minWidth: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  historyCountText: { color: '#2F6FED', fontWeight: '800' },
});
