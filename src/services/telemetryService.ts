export interface TelemetryVisitor {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  source: string;
  openedSignIn: boolean;
  clickedGoogle: boolean;
  createdAccount: boolean;
  pickedClassSubject: boolean;
  completedActivity: boolean;
  pageViews: number;
}

export interface TelemetrySession {
  userId: string;
  name: string;
  username: string;
  lastSeenAt: string;
  lastOpened: string;
  where: string;
  signIns: number;
  studySec: number;
}

export interface TelemetryStudyEvent {
  id: string;
  kind: 'note_open' | 'flashcard_open' | 'quiz_taken' | 'question_asked' | 'page_view';
  userId?: string;
  userName?: string;
  username?: string;
  subjectId?: string;
  subjectName?: string;
  chapterId?: string;
  chapterTitle?: string;
  where?: string;
  detail?: string;
  durationSec?: number;
  createdAt: string;
}

export interface TelemetryFeedbackItem {
  id: string;
  userId?: string;
  name: string;
  username?: string;
  where: string;
  message: string;
  createdAt: string;
}

export interface TelemetrySnapshot {
  visitors: TelemetryVisitor[];
  sessions: TelemetrySession[];
  events: TelemetryStudyEvent[];
  feedback: TelemetryFeedbackItem[];
}

const VISITOR_ID_KEY = 'cognistudy_v2_visitor_id';
const VISITOR_SOURCE_KEY = 'cognistudy_v2_visitor_source';
const LOCAL_TELEMETRY_KEY = 'cognistudy_v2_telemetry_local_v1';

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const created = `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return 'v-session';
  }
}

function getVisitorSource(): string {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramSrc =
      params.get('src') || params.get('utm_source') || params.get('ref');
    if (paramSrc) {
      const clean = paramSrc.trim().toLowerCase().slice(0, 40);
      localStorage.setItem(VISITOR_SOURCE_KEY, clean);
      return clean;
    }
    const stored = localStorage.getItem(VISITOR_SOURCE_KEY);
    if (stored) return stored;
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, '').toLowerCase();
      if (host && host !== window.location.hostname) {
        const mapped =
          host.includes('google')
            ? 'google'
            : host.includes('instagram')
            ? 'instagram'
            : host.includes('linkedin')
            ? 'linkedin'
            : host.includes('facebook')
            ? 'facebook'
            : host.includes('reddit')
            ? 'reddit'
            : host;
        localStorage.setItem(VISITOR_SOURCE_KEY, mapped);
        return mapped;
      }
    }
    localStorage.setItem(VISITOR_SOURCE_KEY, 'direct');
  } catch {
    // ignore URL/referrer errors
  }
  return 'direct';
}

function loadLocalTelemetry(): TelemetrySnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_TELEMETRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TelemetrySnapshot>;
      return {
        visitors: Array.isArray(parsed.visitors) ? parsed.visitors : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      };
    }
  } catch {
    // ignore
  }
  return { visitors: [], sessions: [], events: [], feedback: [] };
}

function saveLocalTelemetry(snapshot: TelemetrySnapshot): void {
  try {
    localStorage.setItem(LOCAL_TELEMETRY_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

function getAdminTokenHeader(): Record<string, string> {
  try {
    const token = sessionStorage.getItem('cognistudy_owner_admin_token');
    if (token) return { 'x-admin-token': token };
  } catch {
    // ignore
  }
  return {};
}

async function sendTelemetryPost(path: string, payload: Record<string, unknown>): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  try {
    await fetch(`/api/arena${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(path === '/telemetry/feedback/delete' ? getAdminTokenHeader() : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // relay optional in static mode
  }
}

function recordLocalEvent(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  const snap = loadLocalTelemetry();
  const nowIso = new Date().toISOString();
  const visitorId = String(payload.visitorId || '');
  const funnelStep = String(payload.funnelStep || '');

  if (visitorId) {
    let v = snap.visitors.find((item) => item.visitorId === visitorId);
    if (!v) {
      v = {
        visitorId,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        source: String(payload.source || 'direct'),
        openedSignIn: false,
        clickedGoogle: false,
        createdAccount: false,
        pickedClassSubject: false,
        completedActivity: false,
        pageViews: 0,
      };
      snap.visitors.push(v);
    }
    v.lastSeenAt = nowIso;
    if (funnelStep === 'landing_view' || funnelStep === 'page_view') v.pageViews += 1;
    if (funnelStep === 'opened_signin') {
      v.openedSignIn = true;
      v.pageViews += 1;
    }
    if (funnelStep === 'clicked_google') v.clickedGoogle = true;
    if (funnelStep === 'created_account') v.createdAccount = true;
    if (funnelStep === 'picked_class_subject') v.pickedClassSubject = true;
    if (funnelStep === 'completed_activity') v.completedActivity = true;
  }

  if (payload.heartbeat && payload.userId) {
    const uid = String(payload.userId);
    let sess = snap.sessions.find((s) => s.userId === uid);
    if (!sess) {
      sess = {
        userId: uid,
        name: String(payload.name || 'Student'),
        username: String(payload.username || 'student'),
        lastSeenAt: nowIso,
        lastOpened: String(payload.lastOpened || 'Command Center'),
        where: String(payload.where || '/'),
        signIns: 1,
        studySec: 0,
      };
      snap.sessions.push(sess);
    }
    sess.name = String(payload.name || sess.name);
    sess.username = String(payload.username || sess.username);
    sess.lastSeenAt = nowIso;
    if (payload.lastOpened) sess.lastOpened = String(payload.lastOpened);
    if (payload.where) sess.where = String(payload.where);
    if (payload.incrementSignIn) sess.signIns += 1;
    sess.studySec += Math.max(0, Math.min(300, Number(payload.studySecDelta || 0) || 0));
  }

  const kind = payload.kind as TelemetryStudyEvent['kind'] | undefined;
  if (kind) {
    snap.events.unshift({
      id: `lev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      userId: payload.userId ? String(payload.userId) : undefined,
      userName: payload.userName ? String(payload.userName) : undefined,
      username: payload.username ? String(payload.username) : undefined,
      subjectId: payload.subjectId ? String(payload.subjectId) : undefined,
      subjectName: payload.subjectName ? String(payload.subjectName) : undefined,
      chapterId: payload.chapterId ? String(payload.chapterId) : undefined,
      chapterTitle: payload.chapterTitle ? String(payload.chapterTitle) : undefined,
      where: payload.where ? String(payload.where) : undefined,
      detail: payload.detail ? String(payload.detail) : undefined,
      durationSec: payload.durationSec ? Number(payload.durationSec) : undefined,
      createdAt: nowIso,
    });
    if (snap.events.length > 500) snap.events.length = 500;
  }

  saveLocalTelemetry(snap);
}

export function trackVisitorStep(
  funnelStep:
    | 'landing_view'
    | 'page_view'
    | 'opened_signin'
    | 'clicked_google'
    | 'created_account'
    | 'picked_class_subject'
    | 'completed_activity'
): void {
  const payload = {
    visitorId: getOrCreateVisitorId(),
    source: getVisitorSource(),
    funnelStep,
  };
  recordLocalEvent(payload);
  void sendTelemetryPost('/telemetry/event', payload);
}

export function trackUserHeartbeat(params: {
  userId: string;
  name: string;
  username: string;
  lastOpened?: string;
  where?: string;
  studySecDelta?: number;
  incrementSignIn?: boolean;
}): void {
  const payload = {
    visitorId: getOrCreateVisitorId(),
    source: getVisitorSource(),
    heartbeat: true,
    ...params,
  };
  recordLocalEvent(payload);
  void sendTelemetryPost('/telemetry/event', payload);
}

export function trackStudyEvent(params: {
  kind: TelemetryStudyEvent['kind'];
  userId?: string;
  userName?: string;
  username?: string;
  subjectId?: string;
  subjectName?: string;
  chapterId?: string;
  chapterTitle?: string;
  where?: string;
  detail?: string;
  durationSec?: number;
}): void {
  const payload = {
    visitorId: getOrCreateVisitorId(),
    source: getVisitorSource(),
    ...params,
  };
  recordLocalEvent(payload);
  void sendTelemetryPost('/telemetry/event', payload);
}

export async function submitStudentFeedback(params: {
  userId?: string;
  name: string;
  username?: string;
  where: string;
  message: string;
}): Promise<void> {
  const snap = loadLocalTelemetry();
  snap.feedback.unshift({
    id: `lfb-${Date.now()}`,
    userId: params.userId,
    name: params.name,
    username: params.username,
    where: params.where,
    message: params.message.trim(),
    createdAt: new Date().toISOString(),
  });
  saveLocalTelemetry(snap);
  await sendTelemetryPost('/telemetry/feedback', params);
}

export async function deleteStudentFeedback(id: string): Promise<void> {
  const snap = loadLocalTelemetry();
  snap.feedback = snap.feedback.filter((f) => f.id !== id);
  saveLocalTelemetry(snap);
  await sendTelemetryPost('/telemetry/feedback/delete', { id });
}

export async function fetchAdminTelemetry(): Promise<TelemetrySnapshot> {
  const local = loadLocalTelemetry();
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return local;
  try {
    const res = await fetch('/api/arena/telemetry', {
      headers: getAdminTokenHeader(),
    });
    if (!res.ok) return local;
    const remote = (await res.json()) as Partial<TelemetrySnapshot>;
    return {
      visitors: Array.isArray(remote.visitors) && remote.visitors.length > 0 ? remote.visitors : local.visitors,
      sessions: Array.isArray(remote.sessions) && remote.sessions.length > 0 ? remote.sessions : local.sessions,
      events: Array.isArray(remote.events) && remote.events.length > 0 ? remote.events : local.events,
      feedback: Array.isArray(remote.feedback) ? remote.feedback : local.feedback,
    };
  } catch {
    return local;
  }
}
