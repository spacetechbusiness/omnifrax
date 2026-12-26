// Hand gestures. The pose maths is ported from Kumaran Kanniappan's AirDraw app
// (github.com/andrometocsglobal/humangeusterliveapp, MIT, Copyright (c) 2026 Andrometocs Global).
// The camera picture never leaves the device: only the name of the gesture goes on.

const LM = { WRIST: 0, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4, INDEX_PIP: 6, INDEX_TIP: 8, MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_TIP: 12, RING_PIP: 14, RING_TIP: 16, PINKY_MCP: 17, PINKY_PIP: 18, PINKY_TIP: 20 };
const FINGERS = [['index', LM.INDEX_TIP, LM.INDEX_PIP], ['middle', LM.MIDDLE_TIP, LM.MIDDLE_PIP], ['ring', LM.RING_TIP, LM.RING_PIP], ['pinky', LM.PINKY_TIP, LM.PINKY_PIP]];
const far = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
const span = (l, aspect) => Math.max(far(l[LM.WRIST], l[LM.MIDDLE_MCP], aspect), 1e-4);

export const GESTURES = ['pinch', 'fist', 'point', 'peace', 'open', 'thumbs_up', 'thumbs_down', 'horns'];

/** 21 hand points from MediaPipe in, the name of the gesture out ('none' or 'unknown' when there isn't one). */
export function readPose(l, aspect = 1) {
  if (!l || l.length < 21) return 'none';
  const hand = span(l, aspect);
  if (far(l[LM.THUMB_TIP], l[LM.INDEX_TIP], aspect) / hand <= 0.34 && far(l[LM.WRIST], l[LM.INDEX_TIP], aspect) / hand > 1.3) return 'pinch';
  const f = Object.fromEntries(FINGERS.map(([k, tip, pip]) => [k, far(l[LM.WRIST], l[tip], aspect) > far(l[LM.WRIST], l[pip], aspect) * 1.15]));
  const thumb = far(l[LM.THUMB_TIP], l[LM.PINKY_MCP], aspect) > far(l[LM.THUMB_IP], l[LM.PINKY_MCP], aspect) * 1.08;
  if (!f.index && !f.middle && !f.ring && !f.pinky) {
    if (!thumb) return 'fist';
    const rise = (l[LM.THUMB_MCP].y - l[LM.THUMB_TIP].y) / hand;
    return rise > 0.45 ? 'thumbs_up' : rise < -0.45 ? 'thumbs_down' : 'unknown';
  }
  if (f.index && !f.middle && !f.ring && !f.pinky) return 'point';
  if (f.index && f.middle && !f.ring && !f.pinky) return 'peace';
  if (f.index && !f.middle && !f.ring && f.pinky) return 'horns';
  if (f.index && f.middle && f.ring && f.pinky) return 'open';
  return 'unknown';
}

/** Turns a stream of poses into single gestures. A pose counts once, after it is held for `hold` frames. */
export function createGestureReader(onGesture, { hold = 8 } = {}) {
  let last = 'none', frames = 0, fired = false;
  return {
    pose(p) { if (p === last) frames++; else { last = p; frames = 1; fired = false; } if (!fired && frames >= hold && GESTURES.includes(p)) { fired = true; onGesture({ input: 'gesture', gesture: p, at: new Date().toISOString() }); } return p; },
    points(landmarks, aspect) { return this.pose(readPose(landmarks, aspect)); },
  };
}

// The same versions the AirDraw app uses. Both are fetched only when someone turns the camera on.
const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** Starts the camera in a <video> and reports gestures. Gives { stop }. Call it only after the person pressed a button. */
export async function startCamera(video, onGesture, { onPose, onStop, vision = VISION, model = MODEL, load = (u) => import(/* @vite-ignore */ u) } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This device or browser can\'t open a camera here');
  const { FilesetResolver, HandLandmarker } = await load(`${vision}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${vision}/wasm`);
  const start = (delegate) => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numHands: 1 });
  const hands = await start('GPU').catch(() => start('CPU'));
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); } catch (e) {
    hands.close(); throw new Error(e.name === 'NotAllowedError' ? 'The camera wasn\'t allowed' : 'The camera can\'t be opened', { cause: e });
  }
  video.srcObject = stream; video.muted = true; video.playsInline = true; await video.play();
  let on = true; const reader = createGestureReader(onGesture);
  const stop = () => { if (!on) return; on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; hands.close(); document.removeEventListener('visibilitychange', hidden); onStop?.(); };
  const hidden = () => { if (document.hidden) stop(); };
  document.addEventListener('visibilitychange', hidden);
  let seen = -1;
  const frame = () => {
    if (!on) return;
    if (video.currentTime !== seen && video.videoWidth) { seen = video.currentTime; const r = hands.detectForVideo(video, performance.now()); onPose?.(reader.points(r.landmarks?.[0], video.videoWidth / video.videoHeight)); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { stop };
}

/** Speech to text where the browser has it. Some browsers send the sound to their maker to do this. */
export function startVoice(onText, { language = 'en', onEnd } = {}) {
  const Speech = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Speech) throw new Error('This browser can\'t turn speech into text. Type it instead');
  const s = new Speech(); s.lang = language; s.interimResults = true; s.continuous = true;
  s.onresult = (e) => { let text = ''; for (const r of e.results) text += r[0].transcript; onText(text.trim(), e.results[e.results.length - 1].isFinal); };
  s.onend = () => onEnd?.(); s.onerror = (e) => onEnd?.(e.error); s.start();
  return { stop: () => s.stop() };
}
