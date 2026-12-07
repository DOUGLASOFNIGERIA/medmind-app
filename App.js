import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert,
  Platform, Share, Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as DocumentPicker from 'expo-document-picker';
import { StatusBar } from 'expo-status-bar';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const STORAGE_KEY = '@medmind_v3';
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);
const nowIso = () => new Date().toISOString();
const COLORS = ['#4F8EF7', '#34C759', '#FF9500', '#AF52DE', '#FF3B30', '#00A3A3'];

const defaultState = {
  profile: { name: '', allergies: 'Penicillin', conditions: '', emergencyContact: '', doctorName: '', doctorContact: '' },
  meds: [
    { id: uid(), name: 'Vitamin D', dose: '1 capsule', time: '08:00', pillsLeft: 20, refillAt: 5, color: '#4F8EF7', notes: 'After breakfast', review: '', rating: 0 },
    { id: uid(), name: 'Blood Pressure', dose: '1 tablet', time: '20:00', pillsLeft: 12, refillAt: 5, color: '#34C759', notes: '', review: '', rating: 0 },
  ],
  log: {},
  sideEffects: [],
  appointments: [],
  tests: [],
  messages: [],
};

function parseTime(str) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((str || '').trim());
  if (!m) return null;
  return { hour: parseInt(m[1], 10), minute: parseInt(m[2], 10) };
}
function timeLabel(str) {
  const t = parseTime(str); if (!t) return str || '--:--';
  const h = t.hour % 12 || 12; const ampm = t.hour < 12 ? 'AM' : 'PM';
  return `${h}:${String(t.minute).padStart(2, '0')} ${ampm}`;
}
function fmtDateTime(d) {
  try { return new Date(d).toLocaleString(); } catch { return d; }
}
function parseDateTimeInput(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})\s+([01]?\d|2[0-3]):([0-5]\d)$/.exec((value || '').trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0);
  if (isNaN(d.getTime())) return null;
  return d;
}
function normalize(s) { return (s || '').toLowerCase().trim(); }

const NAV = [
  { key: 'today', label: 'Home', icon: '⌂' },
  { key: 'meds', label: 'Meds', icon: '💊' },
  { key: 'health', label: 'Health', icon: '❤' },
  { key: 'care', label: 'Care', icon: '📅' },
  { key: 'profile', label: 'Profile', icon: '☺' },
];

export default function App() {
  const [state, setState] = useState(defaultState);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('today');
  const [notifStatus, setNotifStatus] = useState('unknown');

  // med form
  const [editingMedId, setEditingMedId] = useState(null);
  const [mName, setMName] = useState(''); const [mDose, setMDose] = useState(''); const [mTime, setMTime] = useState('');
  const [mPills, setMPills] = useState(''); const [mRefill, setMRefill] = useState('5'); const [mNotes, setMNotes] = useState('');
  const [mReview, setMReview] = useState(''); const [mRating, setMRating] = useState('0');

  // side effect form
  const [seMed, setSeMed] = useState(''); const [seSymptom, setSeSymptom] = useState(''); const [seSeverity, setSeSeverity] = useState('Mild'); const [seNotes, setSeNotes] = useState('');
  // appointment form
  const [apDoctor, setApDoctor] = useState(''); const [apReason, setApReason] = useState(''); const [apWhen, setApWhen] = useState(''); const [apLocation, setApLocation] = useState('');
  // test form
  const [testName, setTestName] = useState(''); const [testNotes, setTestNotes] = useState('');
  // message form
  const [msgTo, setMsgTo] = useState('Pharmacist'); const [msgSubject, setMsgSubject] = useState(''); const [msgBody, setMsgBody] = useState('');
  // profile
  const [profileDraft, setProfileDraft] = useState(defaultState.profile);

  useEffect(() => { (async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) { const p = JSON.parse(raw); setState({ ...defaultState, ...p, profile: { ...defaultState.profile, ...(p.profile || {}) } }); setProfileDraft({ ...defaultState.profile, ...(p.profile || {}) }); }
      else {
        const old = await AsyncStorage.getItem('@medmind_v2');
        if (old) { const p = JSON.parse(old); setState({ ...defaultState, ...p, profile: defaultState.profile }); }
        else setProfileDraft(defaultState.profile);
      }
    } catch (e) { console.log('load error', e); }
    finally { setLoaded(true); }
  })(); }, []);

  useEffect(() => { if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {}); }, [state, loaded]);

  useEffect(() => { (async () => {
    if (Platform.OS === 'web') { setNotifStatus('web'); return; }
    const { status } = await Notifications.requestPermissionsAsync();
    setNotifStatus(status);
    if (status !== 'granted') return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const med of state.meds) {
      const t = parseTime(med.time); if (!t) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'MedMind reminder', body: `Time to take ${med.name}${med.dose ? ` (${med.dose})` : ''}`, sound: false, data: { medId: med.id } },
        trigger: { hour: t.hour, minute: t.minute, repeats: true },
      });
    }
    for (const ap of state.appointments) {
      if (!ap.reminderAt) continue;
      const when = new Date(ap.reminderAt);
      if (when.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Appointment reminder', body: `${ap.doctor || 'Doctor'}: ${ap.reason || 'Appointment'} at ${fmtDateTime(ap.when)}`, sound: false },
          trigger: when,
        });
      }
    }
  })().catch((e) => console.log('notif error', e)); }, [state.meds, state.appointments]);

  const today = todayKey();
  const takenMap = state.log[today] || {};
  const progress = useMemo(() => { const total = state.meds.length || 1; const done = state.meds.filter((m) => takenMap[m.id]).length; return { total: state.meds.length, done, pct: Math.round((done / total) * 100) }; }, [state.meds, takenMap]);

  const allergyHits = useMemo(() => {
    const allergies = (state.profile.allergies || '').split(',').map(normalize).filter(Boolean);
    if (!allergies.length) return [];
    return state.meds.filter(m => allergies.some(a => normalize(m.name).includes(a) || a.includes(normalize(m.name))));
  }, [state.meds, state.profile.allergies]);

  const markTaken = (medId) => setState((prev) => {
    const day = { ...(prev.log[today] || {}) };
    if (day[medId]) { delete day[medId]; return { ...prev, log: { ...prev.log, [today]: day } }; }
    day[medId] = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const meds = prev.meds.map((m) => m.id === medId ? { ...m, pillsLeft: Math.max(0, (Number(m.pillsLeft) || 0) - 1) } : m);
    return { ...prev, meds, log: { ...prev.log, [today]: day } };
  });

  const resetMedForm = () => { setEditingMedId(null); setMName(''); setMDose(''); setMTime(''); setMPills(''); setMRefill('5'); setMNotes(''); setMReview(''); setMRating('0'); };
  const startEditMed = (m) => { setEditingMedId(m.id); setMName(m.name); setMDose(m.dose || ''); setMTime(m.time || ''); setMPills(String(m.pillsLeft ?? '')); setMRefill(String(m.refillAt ?? '5')); setMNotes(m.notes || ''); setMReview(m.review || ''); setMRating(String(m.rating || 0)); setTab('meds'); };
  const saveMed = () => {
    if (!mName.trim()) return Alert.alert('Missing name', 'Please enter a medicine name.');
    const t = parseTime(mTime); if (!t) return Alert.alert('Invalid time', 'Use 24-hour format HH:MM, e.g. 08:30.');
    const payload = { name: mName.trim(), dose: mDose.trim(), time: `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`, pillsLeft: Math.max(0, parseInt(mPills || '0', 10) || 0), refillAt: Math.max(0, parseInt(mRefill || '5', 10) || 5), notes: mNotes.trim(), review: mReview.trim(), rating: Math.max(0, Math.min(5, parseInt(mRating || '0', 10) || 0)) };
    setState((prev) => {
      if (editingMedId) return { ...prev, meds: prev.meds.map((m) => m.id === editingMedId ? { ...m, ...payload } : m) };
      return { ...prev, meds: [...prev.meds, { id: uid(), ...payload, color: COLORS[prev.meds.length % COLORS.length] }] };
    });
    resetMedForm();
  };
  const deleteMed = (id) => Alert.alert('Remove medicine', 'Delete this medicine?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { setState((p) => ({ ...p, meds: p.meds.filter(m => m.id !== id) })); if (editingMedId === id) resetMedForm(); } }]);
  const adjustStock = (id, delta) => setState((p) => ({ ...p, meds: p.meds.map((m) => m.id === id ? { ...m, pillsLeft: Math.max(0, (Number(m.pillsLeft) || 0) + delta) } : m) }));

  const addSideEffect = () => {
    if (!seSymptom.trim()) return Alert.alert('Missing symptom', 'Please describe the side effect.');
    const item = { id: uid(), medName: seMed.trim() || 'Unknown medicine', symptom: seSymptom.trim(), severity: seSeverity, notes: seNotes.trim(), createdAt: nowIso() };
    setState(p => ({ ...p, sideEffects: [item, ...p.sideEffects] }));
    setSeSymptom(''); setSeNotes('');
  };

  const pickTest = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      if (res.canceled) return;
      const asset = res.assets && res.assets[0];
      if (!asset) return;
      const item = { id: uid(), name: testName.trim() || asset.name || 'Medical test', fileName: asset.name || '', uri: asset.uri || '', mimeType: asset.mimeType || '', size: asset.size || 0, notes: testNotes.trim(), createdAt: nowIso() };
      setState(p => ({ ...p, tests: [item, ...p.tests] }));
      setTestName(''); setTestNotes('');
    } catch (e) {
      Alert.alert('Upload failed', 'Could not pick the file on this device.');
    }
  };

  const addAppointment = async () => {
    const when = parseDateTimeInput(apWhen);
    if (!apDoctor.trim()) return Alert.alert('Missing doctor', 'Enter a doctor/clinic name.');
    if (!when) return Alert.alert('Invalid date/time', 'Use format YYYY-MM-DD HH:MM (24h), e.g. 2026-12-10 09:30');
    const reminderAt = new Date(when.getTime() - 60 * 60 * 1000).toISOString();
    const item = { id: uid(), doctor: apDoctor.trim(), reason: apReason.trim(), when: when.toISOString(), location: apLocation.trim(), reminderAt, createdAt: nowIso() };
    setState(p => ({ ...p, appointments: [item, ...p.appointments].sort((a, b) => new Date(a.when) - new Date(b.when)) }));
    setApDoctor(''); setApReason(''); setApWhen(''); setApLocation('');
    Alert.alert('Appointment saved', 'Saved. A reminder will be scheduled 1 hour before (if notifications are enabled).');
  };

  const saveMessage = async (sendNow) => {
    if (!msgBody.trim()) return Alert.alert('Missing message', 'Write a message first.');
    const item = { id: uid(), to: msgTo.trim() || 'Care team', subject: msgSubject.trim(), body: msgBody.trim(), createdAt: nowIso() };
    setState(p => ({ ...p, messages: [item, ...p.messages] }));
    const text = `To: ${item.to}\nSubject: ${item.subject}\n\n${item.body}\n\n(Shared from MedMind)`;
    if (sendNow) {
      const contact = (state.profile.doctorContact || '').trim();
      const url = contact.includes('@') ? `mailto:${contact}?subject=${encodeURIComponent(item.subject || 'MedMind message')}&body=${encodeURIComponent(item.body)}` : (contact ? `sms:${contact.replace(/[^\d+]/g, '')}` : null);
      if (url) {
        const can = await Linking.canOpenURL(url);
        if (can) await Linking.openURL(url); else await Share.share({ message: text });
      } else {
        await Share.share({ message: text });
      }
    }
    setMsgSubject(''); setMsgBody('');
  };

  const exportData = async () => {
    const payload = { exportedAt: nowIso(), profile: state.profile, meds: state.meds, sideEffects: state.sideEffects, appointments: state.appointments, tests: state.tests.map(t => ({ ...t, uri: undefined })), messages: state.messages, historyDays: Object.keys(state.log).length };
    try { await Share.share({ message: `MedMind export\n${JSON.stringify(payload, null, 2)}` }); } catch (e) { Alert.alert('Export', 'Could not open share sheet.'); }
  };

  const openDrugInfo = (name) => {
    const q = encodeURIComponent(name || '');
    const search = `https://medlineplus.gov/search/?query=${q}`;
    const dailymed = `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${q}`;
    Alert.alert('Trusted drug information', `Look up "${name}" on trusted sources (opens browser).`, [
      { text: 'MedlinePlus search', onPress: () => Linking.openURL(search) },
      { text: 'DailyMed search', onPress: () => Linking.openURL(dailymed) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const historyDays = Object.keys(state.log).sort().reverse().slice(0, 14);
  const activeNav = NAV.find(n => n.key === tab) || NAV[0];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.eyebrow}>PERSONAL CARE</Text>
          <Text style={styles.title}>MedMind</Text>
          <Text style={styles.subtitle} numberOfLines={2}>{activeNav.key === 'today' ? 'Your daily medication and care overview.' : `${activeNav.label} workspace`}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{progress.done}/{progress.total}</Text>
          <Text style={styles.badgeSub}>today</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {allergyHits.length > 0 && (
          <View style={styles.warning}><Text style={styles.warningTitle}>Allergy check</Text><Text style={styles.warningText}>Your allergy list may match: {allergyHits.map(m => m.name).join(', ')}. Confirm with your clinician/pharmacist before taking.</Text></View>
        )}

        {tab === 'today' && (<>
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.heroLabel}>Today's progress</Text>
                <Text style={styles.progressBig}>{progress.pct}%</Text>
                <Text style={styles.heroMuted}>{progress.done} of {progress.total} doses taken • {today}</Text>
              </View>
              <View style={styles.heroRing}><Text style={styles.heroRingText}>{progress.done}/{progress.total}</Text></View>
            </View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress.pct}%` }]} /></View>
            {notifStatus !== 'granted' && notifStatus !== 'unknown' && <Text style={styles.noticeInline}>Reminders: {notifStatus === 'web' ? 'use Expo Go/phone for notifications.' : 'notification permission not granted.'}</Text>}
          </View>

          <View style={styles.quickGrid}>
            <QuickAction label="Add medicine" icon="＋" onPress={() => setTab('meds')} />
            <QuickAction label="Log symptom" icon="!" onPress={() => setTab('health')} />
            <QuickAction label="Appointment" icon="◷" onPress={() => setTab('care')} />
            <QuickAction label="Profile" icon="☺" onPress={() => setTab('profile')} />
          </View>

          <SectionTitle title="Today's medicines" subtitle="Tap to mark taken. Long-press to edit." />
          {state.meds.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No medicines yet</Text><Text style={styles.muted}>Go to Meds to add one.</Text></View> :
            state.meds.map((med) => {
              const taken = !!takenMap[med.id]; const low = Number(med.pillsLeft) <= Number(med.refillAt);
              return (
                <TouchableOpacity key={med.id} style={styles.medCard} onPress={() => markTaken(med.id)} onLongPress={() => startEditMed(med)} activeOpacity={0.8}>
                  <View style={[styles.medDot, { backgroundColor: med.color }]} />
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={styles.rowBetween}><Text style={styles.medName} numberOfLines={1}>{med.name}</Text><Text style={styles.medTime}>{timeLabel(med.time)}</Text></View>
                    <Text style={styles.muted} numberOfLines={2}>{med.dose || 'Dose not set'} • {med.pillsLeft} left</Text>
                    {med.notes ? <Text style={styles.notes} numberOfLines={2}>{med.notes}</Text> : null}
                    {low && <TouchableOpacity onPress={() => adjustStock(med.id, 30)} style={styles.refillPill}><Text style={styles.refillText}>Low stock — tap to add 30</Text></TouchableOpacity>}
                    {taken && <Text style={styles.takenText}>Taken at {takenMap[med.id]}</Text>}
                  </View>
                  <View style={[styles.check, taken && styles.checkOn]}><Text style={[styles.checkMark, taken && styles.checkMarkOn]}>{taken ? '✓' : ''}</Text></View>
                </TouchableOpacity>
              );
            })}
        </>)}

        {tab === 'meds' && (<>
          <SectionTitle title={editingMedId ? 'Edit medicine' : 'Add medicine'} subtitle="Set reminders, stock, and personal notes." />
          <View style={styles.card}>
            <Label text="Medicine name *" /><Input value={mName} onChangeText={setMName} placeholder="e.g. Amoxicillin" />
            <Label text="Dose" /><Input value={mDose} onChangeText={setMDose} placeholder="e.g. 500 mg" />
            <Label text="Reminder time (24h) *" /><Input value={mTime} onChangeText={setMTime} placeholder="08:30" />
            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}><Label text="Pills left" /><Input value={mPills} onChangeText={setMPills} placeholder="30" keyboardType="numeric" /></View>
              <View style={{ flex: 1, marginLeft: 8 }}><Label text="Refill alert at" /><Input value={mRefill} onChangeText={setMRefill} placeholder="5" keyboardType="numeric" /></View>
            </View>
            <Label text="Notes" /><Input value={mNotes} onChangeText={setMNotes} placeholder="After food / with water" />
            <Label text="My review (how it works for me)" /><Input value={mReview} onChangeText={setMReview} placeholder="Helps pain, mild nausea..." multiline />
            <Label text="My rating (0-5)" /><Input value={mRating} onChangeText={setMRating} placeholder="4" keyboardType="numeric" />
            <TouchableOpacity style={styles.primaryBtn} onPress={saveMed}><Text style={styles.primaryBtnText}>{editingMedId ? 'Save changes' : 'Save medicine'}</Text></TouchableOpacity>
            {editingMedId ? <View style={styles.rowActions}><TouchableOpacity style={[styles.smallBtn, styles.smallBtnGhost]} onPress={resetMedForm}><Text style={[styles.smallBtnText, styles.smallBtnTextGhost]}>Cancel</Text></TouchableOpacity><TouchableOpacity style={[styles.smallBtn, styles.dangerBtn]} onPress={() => deleteMed(editingMedId)}><Text style={styles.dangerBtnText}>Delete</Text></TouchableOpacity></View> : null}
          </View>

          <SectionTitle title="My medicines" subtitle="Review, edit, or look up trusted drug information." />
          <View style={styles.card}>
            {state.meds.map(m => (
              <View key={m.id} style={styles.listRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.listTitle}>{m.name} <Text style={styles.muted}>({timeLabel(m.time)})</Text></Text>
                  <Text style={styles.muted}>{m.dose || 'No dose'} • {m.pillsLeft} left</Text>
                  {m.rating ? <Text style={styles.notes}>My rating: {'★'.repeat(m.rating)}{'☆'.repeat(5 - m.rating)} {m.review ? `- ${m.review}` : ''}</Text> : (m.review ? <Text style={styles.notes}>{m.review}</Text> : null)}
                </View>
                <View style={styles.listActions}>
                  <TouchableOpacity style={styles.miniBtn} onPress={() => openDrugInfo(m.name)}><Text style={styles.miniBtnText}>Info</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.miniBtn} onPress={() => startEditMed(m)}><Text style={styles.miniBtnText}>Edit</Text></TouchableOpacity>
                </View>
              </View>
            ))}
            {state.meds.length === 0 && <Text style={styles.muted}>No medicines added.</Text>}
          </View>
        </>)}

        {tab === 'health' && (<>
          <SectionTitle title="Health & safety" subtitle="Track allergies, side effects, and test records." />
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Allergies & safety profile</Text>
            <Text style={styles.muted}>List allergies (comma-separated). MedMind will warn if a medicine name matches.</Text>
            <Label text="Allergies" /><Input value={profileDraft.allergies} onChangeText={(v) => setProfileDraft(p => ({ ...p, allergies: v }))} placeholder="e.g. Penicillin, Ibuprofen" />
            <Label text="Conditions" /><Input value={profileDraft.conditions} onChangeText={(v) => setProfileDraft(p => ({ ...p, conditions: v }))} placeholder="e.g. Asthma, Diabetes" />
            <TouchableOpacity style={styles.primaryBtn} onPress={() => { setState(p => ({ ...p, profile: { ...p.profile, allergies: profileDraft.allergies, conditions: profileDraft.conditions } })); Alert.alert('Saved', 'Health profile saved locally.'); }}><Text style={styles.primaryBtnText}>Save health profile</Text></TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Log side effect</Text>
            <Label text="Medicine" /><Input value={seMed} onChangeText={setSeMed} placeholder="Which medicine?" />
            <Label text="Symptom *" /><Input value={seSymptom} onChangeText={setSeSymptom} placeholder="e.g. nausea, rash, dizziness" />
            <Label text="Severity" />
            <View style={styles.rowActions}>{['Mild', 'Moderate', 'Severe'].map(s => (<TouchableOpacity key={s} onPress={() => setSeSeverity(s)} style={[styles.chip, seSeverity === s && styles.chipActive]}><Text style={[styles.chipText, seSeverity === s && styles.chipTextActive]}>{s}</Text></TouchableOpacity>))}</View>
            <Label text="Notes" /><Input value={seNotes} onChangeText={setSeNotes} placeholder="When it started, what helped..." multiline />
            <TouchableOpacity style={styles.primaryBtn} onPress={addSideEffect}><Text style={styles.primaryBtnText}>Save side effect</Text></TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Side effect reports</Text>
            {state.sideEffects.length === 0 && <Text style={styles.muted}>No side effects logged. Logging helps you and your clinician spot patterns.</Text>}
            {state.sideEffects.map(se => (
              <View key={se.id} style={styles.listRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.listTitle}>{se.symptom} <Text style={styles.muted}>({se.severity})</Text></Text>
                  <Text style={styles.muted}>{se.medName} • {new Date(se.createdAt).toLocaleDateString()}</Text>
                  {se.notes ? <Text style={styles.notes}>{se.notes}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setState(p => ({ ...p, sideEffects: p.sideEffects.filter(x => x.id !== se.id) }))}><Text style={styles.deleteX}>✕</Text></TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Medical tests & documents</Text>
            <Text style={styles.muted}>Upload a lab/test result file to keep it handy for appointments.</Text>
            <Label text="Test name (optional)" /><Input value={testName} onChangeText={setTestName} placeholder="e.g. Blood test - CBC" />
            <Label text="Notes (optional)" /><Input value={testNotes} onChangeText={setTestNotes} placeholder="Doctor's comment / reason" />
            <TouchableOpacity style={styles.primaryBtn} onPress={pickTest}><Text style={styles.primaryBtnText}>Pick & save document</Text></TouchableOpacity>
            {state.tests.map(t => (
              <View key={t.id} style={styles.listRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.listTitle}>{t.name}</Text>
                  <Text style={styles.muted}>{t.fileName || 'Document'} • {new Date(t.createdAt).toLocaleDateString()}</Text>
                  {t.notes ? <Text style={styles.notes}>{t.notes}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setState(p => ({ ...p, tests: p.tests.filter(x => x.id !== t.id) }))}><Text style={styles.deleteX}>✕</Text></TouchableOpacity>
              </View>
            ))}
            {state.tests.length === 0 && <Text style={styles.muted}>No test documents saved yet.</Text>}
          </View>
        </>)}

        {tab === 'care' && (<>
          <SectionTitle title="Care" subtitle="Appointments and communication with your care team." />
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Schedule appointment</Text>
            <Label text="Doctor / clinic *" /><Input value={apDoctor} onChangeText={setApDoctor} placeholder="Dr. Amina / City Clinic" />
            <Label text="Reason" /><Input value={apReason} onChangeText={setApReason} placeholder="Follow-up, prescription renewal..." />
            <Label text="Date & time (YYYY-MM-DD HH:MM) *" /><Input value={apWhen} onChangeText={setApWhen} placeholder="2026-12-10 09:30" />
            <Label text="Location / notes" /><Input value={apLocation} onChangeText={setApLocation} placeholder="Clinic address / telehealth link" />
            <TouchableOpacity style={styles.primaryBtn} onPress={addAppointment}><Text style={styles.primaryBtnText}>Save appointment</Text></TouchableOpacity>
            <Text style={styles.muted}>A reminder is scheduled 1 hour before (when notifications are allowed).</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Upcoming appointments</Text>
            {state.appointments.length === 0 && <Text style={styles.muted}>No appointments scheduled.</Text>}
            {state.appointments.map(ap => (
              <View key={ap.id} style={styles.listRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.listTitle}>{ap.doctor}</Text>
                  <Text style={styles.muted}>{fmtDateTime(ap.when)}</Text>
                  {ap.reason ? <Text style={styles.notes}>{ap.reason}</Text> : null}
                  {ap.location ? <Text style={styles.muted}>{ap.location}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setState(p => ({ ...p, appointments: p.appointments.filter(x => x.id !== ap.id) }))}><Text style={styles.deleteX}>✕</Text></TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Message pharmacist / doctor</Text>
            <Text style={styles.muted}>Write a message note and send via your contact channel (email/SMS/share). This MVP does not provide real-time medical chat.</Text>
            <Label text="To" /><Input value={msgTo} onChangeText={setMsgTo} placeholder="Pharmacist / Doctor" />
            <Label text="Subject" /><Input value={msgSubject} onChangeText={setMsgSubject} placeholder="Question about my medication" />
            <Label text="Message *" /><Input value={msgBody} onChangeText={setMsgBody} placeholder="Describe your question or symptom..." multiline />
            <View style={styles.rowActions}>
              <TouchableOpacity style={styles.smallBtn} onPress={() => saveMessage(true)}><Text style={styles.smallBtnText}>Save & send</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.smallBtn, styles.smallBtnGhost]} onPress={() => saveMessage(false)}><Text style={[styles.smallBtnText, styles.smallBtnTextGhost]}>Save only</Text></TouchableOpacity>
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Message log</Text>
            {state.messages.length === 0 && <Text style={styles.muted}>No messages yet.</Text>}
            {state.messages.map(msg => (
              <View key={msg.id} style={styles.listRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.listTitle}>{msg.subject || '(No subject)'} <Text style={styles.muted}>→ {msg.to}</Text></Text>
                  <Text style={styles.muted}>{new Date(msg.createdAt).toLocaleString()}</Text>
                  <Text style={styles.notes}>{msg.body}</Text>
                </View>
              </View>
            ))}
          </View>
        </>)}

        {tab === 'profile' && (<>
          <SectionTitle title="Profile & data" subtitle="Your details, export, and safety information." />
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Profile</Text>
            <Label text="Your name" /><Input value={profileDraft.name} onChangeText={(v) => setProfileDraft(p => ({ ...p, name: v }))} placeholder="Name" />
            <Label text="Doctor / pharmacist contact (email or phone)" /><Input value={profileDraft.doctorContact} onChangeText={(v) => setProfileDraft(p => ({ ...p, doctorContact: v }))} placeholder="doctor@example.com / +234..." />
            <Label text="Emergency contact" /><Input value={profileDraft.emergencyContact} onChangeText={(v) => setProfileDraft(p => ({ ...p, emergencyContact: v }))} placeholder="Name + phone" />
            <TouchableOpacity style={styles.primaryBtn} onPress={() => { setState(p => ({ ...p, profile: { ...p.profile, ...profileDraft } })); Alert.alert('Saved', 'Profile saved locally.'); }}><Text style={styles.primaryBtnText}>Save profile</Text></TouchableOpacity>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Data & privacy</Text>
            <Text style={styles.muted}>Your data is stored locally on this device. No account or cloud sync in this MVP. Export before changing devices.</Text>
            <View style={styles.rowActions}>
              <TouchableOpacity style={styles.smallBtn} onPress={exportData}><Text style={styles.smallBtnText}>Export / share data</Text></TouchableOpacity>
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Safety notice</Text>
            <Text style={styles.muted}>MedMind is a personal medication organizer. It does not provide medical diagnosis, dosing advice, or emergency care. For side effects, allergies, or urgent symptoms, contact a qualified clinician or emergency services.</Text>
            <Text style={[styles.muted, { marginTop: 8 }]}>Trusted drug info: MedlinePlus (NIH/NLM) and DailyMed (NLM).</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Recent adherence history</Text>
            {historyDays.length === 0 && <Text style={styles.muted}>No history yet.</Text>}
            {historyDays.map(day => { const entries = state.log[day] || {}; const count = Object.keys(entries).length; return (
              <View key={day} style={styles.historyRow}><View style={{ flex: 1, paddingRight: 10 }}><Text style={styles.historyDay}>{day}</Text><Text style={styles.muted}>{count} dose(s) logged</Text></View><View style={styles.historyCount}><Text style={styles.historyCountText}>{count}</Text></View></View>
            ); })}
          </View>
        </>)}
      </ScrollView>

      <View style={styles.bottomNav}>
        {NAV.map((item) => {
          const active = tab === item.key;
          return (
            <TouchableOpacity key={item.key} style={[styles.navItem, active && styles.navItemActive]} onPress={() => setTab(item.key)} activeOpacity={0.85}>
              <Text style={[styles.navIcon, active && styles.navIconActive]}>{item.icon}</Text>
              <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function Label({ text }) { return <Text style={styles.label}>{text}</Text>; }
function Input(props) { return <TextInput {...props} style={[styles.input, props.multiline && styles.inputMultiline]} placeholderTextColor="#8A94A6" />; }
function SectionTitle({ title, subtitle }) {
  return (
    <View style={styles.sectionTitleWrap}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}
function QuickAction({ label, icon, onPress }) {
  return (
    <TouchableOpacity style={styles.quickAction} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.quickIconWrap}><Text style={styles.quickIcon}>{icon}</Text></View>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3F6FB' },
  header: { paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 18 : 10, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 11, fontWeight: '800', color: '#6C7A92', letterSpacing: 1.1, marginBottom: 4 },
  title: { fontSize: 32, fontWeight: '800', color: '#142033' },
  subtitle: { fontSize: 13, color: '#66758A', marginTop: 4, lineHeight: 18 },
  badge: { backgroundColor: '#142033', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, alignItems: 'center', minWidth: 64 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  badgeSub: { color: '#C9D6EA', fontSize: 10, marginTop: 2, fontWeight: '600' },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 110 },
  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, marginBottom: 14, shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { fontSize: 14, fontWeight: '700', color: '#51607A', marginBottom: 4 },
  progressBig: { fontSize: 40, fontWeight: '800', color: '#2F6FED' },
  heroMuted: { color: '#6B7280', fontSize: 13, lineHeight: 19, marginTop: 4 },
  heroRing: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#EEF4FF', alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: '#DCE9FF' },
  heroRingText: { color: '#2F6FED', fontWeight: '800', fontSize: 16 },
  progressTrack: { height: 10, backgroundColor: '#E8ECF2', borderRadius: 8, marginTop: 14, marginBottom: 6, overflow: 'hidden' },
  progressFill: { height: 10, backgroundColor: '#2F6FED', borderRadius: 8 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 8 },
  quickAction: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginBottom: 12, shadowColor: '#0F172A', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  quickIconWrap: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EEF4FF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  quickIcon: { fontSize: 18, color: '#2F6FED', fontWeight: '700' },
  quickLabel: { fontSize: 14, fontWeight: '700', color: '#1B2A41' },
  sectionTitleWrap: { marginTop: 4, marginBottom: 10, paddingHorizontal: 2 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#162033' },
  sectionSubtitle: { fontSize: 13, color: '#6B7280', marginTop: 4, lineHeight: 18 },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 16, marginBottom: 14, shadowColor: '#0F172A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#162033', marginBottom: 10 },
  muted: { color: '#6B7280', fontSize: 13, lineHeight: 19 },
  empty: { padding: 24, alignItems: 'center', backgroundColor: '#fff', borderRadius: 22, marginBottom: 14 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#162033', marginBottom: 6 },
  medCard: { backgroundColor: '#fff', borderRadius: 20, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'flex-start', shadowColor: '#0F172A', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  medDot: { width: 10, minHeight: 54, alignSelf: 'stretch', borderRadius: 6, marginRight: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  medName: { fontSize: 16, fontWeight: '700', color: '#162033', flex: 1, paddingRight: 8 },
  medTime: { fontSize: 13, color: '#2F6FED', fontWeight: '700', marginTop: 2 },
  notes: { color: '#5B4B00', fontSize: 12, marginTop: 4, lineHeight: 17 },
  check: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  checkOn: { backgroundColor: '#34C759', borderColor: '#34C759' },
  checkMark: { color: '#CBD5E1', fontWeight: '800' },
  checkMarkOn: { color: '#fff' },
  takenText: { marginTop: 8, color: '#1E9E4A', fontSize: 12, fontWeight: '600' },
  refillPill: { marginTop: 10, alignSelf: 'flex-start', backgroundColor: '#FFF4E5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  refillText: { color: '#C25A00', fontSize: 12, fontWeight: '700' },
  label: { color: '#374151', fontWeight: '600', marginBottom: 6, marginTop: 10 },
  input: { backgroundColor: '#F6F8FB', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#162033', borderWidth: 1, borderColor: '#E5E9F0' },
  inputMultiline: { minHeight: 92, textAlignVertical: 'top' },
  row: { flexDirection: 'row' },
  primaryBtn: { backgroundColor: '#2F6FED', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 18 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  rowActions: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  smallBtn: { backgroundColor: '#2F6FED', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10, marginRight: 8, marginBottom: 8 },
  smallBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  smallBtnGhost: { backgroundColor: '#EEF2F7' },
  smallBtnTextGhost: { color: '#374151' },
  dangerBtn: { backgroundColor: '#FDECEC' },
  dangerBtnText: { color: '#C0352B', fontWeight: '700', fontSize: 13 },
  noticeInline: { marginTop: 10, color: '#7A5B00', fontSize: 12, lineHeight: 18 },
  warning: { backgroundColor: '#FFF1F0', borderColor: '#F5C2C0', borderWidth: 1, padding: 14, borderRadius: 16, marginBottom: 12 },
  warningTitle: { color: '#A12622', fontWeight: '800', marginBottom: 4 },
  warningText: { color: '#7A2A27', fontSize: 12, lineHeight: 18 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  listTitle: { fontSize: 14, fontWeight: '700', color: '#162033', lineHeight: 20 },
  listActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 140 },
  miniBtn: { backgroundColor: '#EEF4FF', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginLeft: 6, marginBottom: 6 },
  miniBtnText: { color: '#2F6FED', fontSize: 12, fontWeight: '700' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: '#EEF2F7', marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: '#2F6FED' },
  chipText: { color: '#374151', fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  deleteX: { color: '#A0A8B5', fontSize: 18, padding: 6 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  historyDay: { fontSize: 15, fontWeight: '700', color: '#162033' },
  historyCount: { backgroundColor: '#EEF4FF', minWidth: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  historyCountText: { color: '#2F6FED', fontWeight: '800' },
  bottomNav: { position: 'absolute', left: 12, right: 12, bottom: 10, flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 8, paddingVertical: 8, shadowColor: '#0F172A', shadowOpacity: 0.10, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8, borderWidth: 1, borderColor: '#EDF1F6' },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 16, marginHorizontal: 2 },
  navItemActive: { backgroundColor: '#EEF4FF' },
  navIcon: { fontSize: 18, color: '#7B8798', marginBottom: 3 },
  navIconActive: { color: '#2F6FED' },
  navLabel: { fontSize: 11, fontWeight: '700', color: '#7B8798' },
  navLabelActive: { color: '#2F6FED' },
});
