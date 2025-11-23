// SignLanguage.tsx
// Full-featured MediaPipe + TensorFlow.js Sign Language Translator
//
// UI Note: The original functional two-column layout is restored. 
// Styling is updated to use the InAble color palette (soft pink, coral/orange, light background).

import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Camera as CamIcon,
  Mic,
  MicOff,
  Play,
  Pause,
  Volume2,
  RotateCcw,
  Settings,
  Zap,
  Loader2,
  Check,
  X,
  Heart,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

import { Hands, HAND_CONNECTIONS, Results } from '@mediapipe/hands';
import { Camera as MPPCamera } from '@mediapipe/camera_utils';
import * as tf from '@tensorflow/tfjs';

// ------------------------------
// CONFIG: Replace with your TFJS model URL
// ------------------------------
const MODEL_URL = 'https://your-cdn.com/models/gesture_model/model.json';
// The model must accept shape [1,63] and output softmax over classes.

// Custom Color Palette
// Background: #fff5f5 (Very Light Pink/Off-White)
// Primary Accent (Coral/Orange): #ff6347
// Secondary Accent (Dark Text/Container): #35255D (Used sparingly for contrast)

// ------------------------------
// Types
// ------------------------------
type Landmark = { x: number; y: number; z: number };
type GestureHistoryItem = { gesture: string; text: string; confidence: number; timestamp: Date };

// ------------------------------
// Helper math functions (Keeping all original logic)
// ------------------------------
const distance2 = (a: Landmark, b: Landmark) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const computePalmCenter = (landmarks: Landmark[]) => {
  const pts = [0, 5, 9, 13, 17]
    .map((i) => landmarks[i])
    .filter(Boolean) as Landmark[];
  const avg = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }), { x: 0, y: 0, z: 0 });
  return { x: avg.x / pts.length, y: avg.y / pts.length, z: avg.z / pts.length };
};

const isFingerExtended = (landmarks: Landmark[], tipIdx: number, pipIdx: number) => {
  const wrist = landmarks[0];
  return distance2(landmarks[tipIdx], wrist) > distance2(landmarks[pipIdx], wrist) * 1.03;
};

const isThumbsUp = (landmarks: Landmark[]) => {
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const otherExtended = [
    isFingerExtended(landmarks, 8, 6),
    isFingerExtended(landmarks, 12, 10),
    isFingerExtended(landmarks, 16, 14),
    isFingerExtended(landmarks, 20, 18)
  ].filter(Boolean);
  const fingersFolded = otherExtended.length === 0;
  const wrist = landmarks[0];
  const thumbAbove = thumbTip.y < wrist.y - 0.03;
  return fingersFolded && thumbAbove && distance2(thumbTip, indexMcp) > 0.06;
};

const isOKSign = (landmarks: Landmark[]) => {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const d = distance2(thumbTip, indexTip);
  return d < 0.035;
};

const isILY = (landmarks: Landmark[]) => {
  const idx = isFingerExtended(landmarks, 8, 6);
  const pinky = isFingerExtended(landmarks, 20, 18);
  const thumb = (() => {
    const thumbTip = landmarks[4];
    const wrist = landmarks[0];
    return thumbTip.x && thumbTip.y && thumbTip.z ? thumbTip.x !== undefined && thumbTip.y < wrist.y + 0.06 && distance2(thumbTip, landmarks[5]) > 0.04 : false;
  })();
  const middle = isFingerExtended(landmarks, 12, 10);
  const ring = isFingerExtended(landmarks, 16, 14);
  return idx && pinky && thumb && !middle && !ring;
};

const isIndexShaking = (motionBuffer: { x: number; ts: number }[]) => {
  if (motionBuffer.length < 6) return false;
  const diffs: number[] = [];
  for (let i = 1; i < motionBuffer.length; i++) diffs.push(motionBuffer[i].x - motionBuffer[i - 1].x);
  let signChanges = 0;
  for (let i = 1; i < diffs.length; i++) {
    if (diffs[i] * diffs[i - 1] < 0 && Math.abs(diffs[i]) > 0.002) signChanges++;
  }
  return signChanges >= 2;
};

const isWaving = (motionBuffer: { x: number; ts: number }[]) => {
  if (motionBuffer.length < 8) return false;
  const xs = motionBuffer.map((m) => m.x);
  const span = Math.max(...xs) - Math.min(...xs);
  let signChanges = 0;
  for (let i = 2; i < xs.length; i++) {
    const d1 = xs[i - 1] - xs[i - 2];
    const d2 = xs[i] - xs[i - 1];
    if (d1 * d2 < 0 && Math.abs(d2) > 0.002) signChanges++;
  }
  return span > 0.05 && signChanges >= 3;
};

const isThankYouGesture = (landmarks: Landmark[], lastPalm: { x: number; y: number } | null) => {
  if (!lastPalm) return false;
  const palm = computePalmCenter(landmarks);
  const startedNearFace = lastPalm.y < 0.35 && Math.abs(lastPalm.x - 0.5) < 0.18;
  const movedAway = palm.y > lastPalm.y + 0.02 && Math.abs(palm.x - lastPalm.x) < 0.12;
  return startedNearFace && movedAway;
};

const normalizeLandmarksVector = (landmarks: Landmark[]) => {
  const xs = landmarks.map((p) => p.x);
  const ys = landmarks.map((p) => p.y);
  const zs = landmarks.map((p) => p.z ?? 0);

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const minZ = Math.min(...zs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const maxZ = Math.max(...zs);

  const spreadX = maxX - minX || 1e-6;
  const spreadY = maxY - minY || 1e-6;
  const spreadZ = maxZ - minZ || 1e-6;
  const scale = Math.max(spreadX, spreadY, spreadZ);

  const vec: number[] = [];
  for (let i = 0; i < landmarks.length; i++) {
    vec.push((landmarks[i].x - minX) / scale);
    vec.push((landmarks[i].y - minY) / scale);
    vec.push(((landmarks[i].z ?? 0) - minZ) / scale);
  }
  return vec;
};

// ------------------------------
// Label map for the pretrained model (Option A)
// ------------------------------
const LABELS = [
  'Hello',
  'OK',
  'Yes',
  'No',
  'Stop',
  'ILY',
  'Thank you',
  'Thumbs Down',
  'Fist',
  'Open Palm'
];

// ------------------------------
// Main Component
// ------------------------------
const SignLanguage: React.FC = () => {
  // Refs for DOM & libs (KEEPING ALL)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<any>(null);
  const handsRef = useRef<Hands | null>(null);
  const modelRef = useRef<tf.LayersModel | null>(null);

  // App state (KEEPING ALL)
  const { announceText } = useAccessibility();
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recognizedText, setRecognizedText] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [language, setLanguage] = useState('en-US');
  const [gestureHistory, setGestureHistory] = useState<GestureHistoryItem[]>([]);
  const [useModel, setUseModel] = useState(true);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);

  // internal buffers & heuristics (KEEPING ALL)
  const lastPositionsRef = useRef<{ x: number; y: number; t: number }[]>([]);
  const lastGestureRef = useRef<string | null>(null);
  const lastDetectTimeRef = useRef<number>(0);
  const motionBufferRef = useRef<{ x: number; ts: number }[]>([]);

  const MIN_DETECT_GAP_MS = 1200;

  useEffect(() => {
    announceText('Sign Language Translator loaded. Camera access required for gesture recognition.');
  }, [announceText]);

  // Load TFJS model (KEEPING ALL)
  useEffect(() => {
    let cancelled = false;
    const loadModel = async () => {
      try {
        setLoadingModel(true);
        const model = await tf.loadLayersModel(MODEL_URL);
        if (cancelled) return;
        modelRef.current = model;
        setModelLoaded(true);
        announceText('Gesture model loaded');
      } catch (err) {
        console.error('Failed to load TFJS model', err);
        announceText('Failed to load gesture model. Using heuristics only.');
        setModelLoaded(false);
        modelRef.current = null;
      } finally {
        setLoadingModel(false);
      }
    };

    if (useModel) loadModel();

    return () => {
      cancelled = true;
    };
  }, [useModel, announceText]);

  // MediaPipe Hands setup (KEEPING ALL)
  const startCameraAndHands = useCallback(async () => {
    if (!videoRef.current) return;

    if (!handsRef.current) {
      const hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.65,
        minTrackingConfidence: 0.6
      });

      hands.onResults((results: Results) => {
        onResults(results);
      });

      handsRef.current = hands;
    }

    cameraRef.current = new MPPCamera(videoRef.current, {
      onFrame: async () => {
        if (!handsRef.current) return;
        try {
          await handsRef.current.send({ image: videoRef.current as HTMLVideoElement });
        } catch (e) {
          // ignore frame errors
        }
      },
      facingMode: 'user',
      width: 640,
      height: 480
    });

    try {
      cameraRef.current.start();
      announceText('Camera started successfully');
    } catch (err) {
      console.error('Camera start error', err);
      announceText('Unable to access camera');
    }
  }, [announceText]);

  const stopCamera = useCallback(() => {
    if (cameraRef.current) {
      try {
        cameraRef.current.stop();
      } catch (e) {}
      cameraRef.current = null;
    }
    if (handsRef.current) {
      try {
        handsRef.current.close();
      } catch (e) {}
      handsRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const st = videoRef.current.srcObject as MediaStream;
      st.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    announceText('Camera stopped');
  }, [announceText]);

  // Draw landmarks and skeleton onto canvas overlay
  const drawHands = (landmarks: Landmark[] | undefined, handedness?: string) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!landmarks) return;

    // Draw connections
    ctx.lineWidth = 2;
    // Changed color from green to soft blue
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)'; 
    for (const conn of (HAND_CONNECTIONS as any)) {
      const [i, j] = conn;
      if (landmarks[i] && landmarks[j]) {
        ctx.beginPath();
        ctx.moveTo(landmarks[i].x * canvas.width, landmarks[i].y * canvas.height);
        ctx.lineTo(landmarks[j].x * canvas.width, landmarks[j].y * canvas.height);
        ctx.stroke();
      }
    }

    // Draw points
    for (let i = 0; i < landmarks.length; i++) {
      const x = landmarks[i].x * canvas.width;
      const y = landmarks[i].y * canvas.height;
      ctx.beginPath();
      // Changed colors: wrist point to coral, other points to soft blue
      ctx.fillStyle = i === 0 ? 'rgba(255, 99, 71, 0.95)' : 'rgba(59, 130, 246, 0.95)'; 
      ctx.arc(x, y, i === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional label
    if (handedness) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(6, 6, 80, 22);
      ctx.fillStyle = '#fff';
      ctx.font = '12px sans-serif';
      ctx.fillText(handedness, 10, 22);
    }
  };

  // Gesture detection pipeline (KEEPING ALL)
  const detectGestureFromLandmarks = async (landmarks: Landmark[], now: number) => {
    if (!landmarks || landmarks.length === 0) return null;

    const palm = computePalmCenter(landmarks);
    const buf = motionBufferRef.current;
    buf.push({ x: palm.x, ts: now });
    while (buf.length > 0 && now - buf[0].ts > 900) buf.shift();

    if (useModel && modelRef.current) {
      try {
        const inputVec = normalizeLandmarksVector(landmarks);
        const input = tf.tensor2d([inputVec], [1, inputVec.length]);
        const pred = (modelRef.current.predict(input) as tf.Tensor) ?? null;
        if (pred) {
          const probs = pred.dataSync();
          const maxIdx = probs.indexOf(Math.max(...probs));
          const maxP = probs[maxIdx];
          input.dispose();
          pred.dispose();

          if (maxP >= 0.7 && LABELS[maxIdx]) {
            return { gesture: LABELS[maxIdx], score: maxP, source: 'model' };
          }
        } else {
          input.dispose();
        }
      } catch (err) {
        console.error('Model inference error', err);
      }
    }

    if (isThumbsUp(landmarks)) return { gesture: 'Yes (Thumbs Up)', score: 0.9, source: 'heuristic' };
    if (isOKSign(landmarks)) return { gesture: 'OK', score: 0.88, source: 'heuristic' };
    if (isILY(landmarks)) return { gesture: 'ILY', score: 0.86, source: 'heuristic' };
    if (isIndexShaking(buf)) return { gesture: 'No', score: 0.85, source: 'heuristic' };
    if (isWaving(buf)) return { gesture: 'Hello', score: 0.84, source: 'heuristic' };

    const lastPalm = lastPositionsRef.current.length > 0 ? lastPositionsRef.current[lastPositionsRef.current.length - 1] : null;
    if (lastPalm && isThankYouGesture(landmarks, lastPalm)) {
      return { gesture: 'Thank you', score: 0.8, source: 'heuristic' };
    }

    return null;
  };

  // Called by MediaPipe on each frame (KEEPING ALL)
  const onResults = async (results: Results) => {
    const now = performance.now();
    const handLandmarks = results.multiHandLandmarks && results.multiHandLandmarks.length > 0 ? results.multiHandLandmarks[0] : undefined;
    const handedness = results.multiHandedness && results.multiHandedness.length > 0 ? results.multiHandedness[0].label : undefined;

    if (handLandmarks) {
      const landmarks: Landmark[] = handLandmarks.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z }));
      drawHands(landmarks, handedness);
      const palm = computePalmCenter(landmarks);
      lastPositionsRef.current.push({ x: palm.x, y: palm.y, t: now });
      if (lastPositionsRef.current.length > 16) lastPositionsRef.current.shift();

      if (isRecording) {
        const detected = await detectGestureFromLandmarks(landmarks, now);
        if (detected) {
          const nowTime = new Date();
          if (lastGestureRef.current !== detected.gesture || now - lastDetectTimeRef.current > MIN_DETECT_GAP_MS) {
            lastGestureRef.current = detected.gesture;
            lastDetectTimeRef.current = now;
            setRecognizedText(detected.gesture);
            setConfidence(detected.score);
            setGestureHistory((prev) => [
              ...prev.slice(-20),
              { gesture: detected.gesture, text: detected.gesture, confidence: detected.score, timestamp: nowTime }
            ]);
            announceText(`Recognized gesture ${detected.gesture}`);
            if (isRecording) speakText(detected.gesture);
          }
        }
      }
    } else {
      drawHands(undefined);
    }
  };

  // speakText function (KEEPING ALL)
  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.rate = 0.95;
      utterance.volume = 0.95;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      speechSynthesis.speak(utterance);
      announceText(`Speaking: ${text}`);
    }
  }, [language, announceText]);

  // UI controls (KEEPING ALL)
  const toggleRecording = useCallback(() => {
    setIsRecording((prev) => {
      const next = !prev;
      announceText(next ? 'Started gesture recognition' : 'Stopped gesture recognition');
      return next;
    });
  }, [announceText]);

  const clearHistory = useCallback(() => {
    setGestureHistory([]);
    setRecognizedText('');
    setConfidence(0);
    announceText('Gesture history cleared');
  }, [announceText]);

  // lifecycle: start camera on mount (KEEPING ALL)
  useEffect(() => {
    startCameraAndHands();
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------
  // UI rendering - Styled to match InAble palette
  // ------------------------------
  return (
    <div className="min-h-screen font-sans bg-[#fff5f5] py-8">
      {/* Centered container with soft pink glow effect */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header/Title - Simple version that matches the original component's need for a title */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            <Heart className="w-8 h-8 inline mr-2 text-[#ff6347] fill-[#ff6347]" />
            InAble Sign Language Translator
          </h1>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">Real-time gesture-to-speech translation</p>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-2 gap-8">
          
          {/* Left: Camera and controls */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
              <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Camera Feed</h2>
                  <p className="text-sm text-gray-600">Position your dominant hand in the camera view.</p>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <CamIcon className="text-gray-500" />
                  <span>Model:</span>
                  {loadingModel ? <Loader2 className="animate-spin text-[#ff6347]" /> : modelLoaded ? <Check className="text-green-500" /> : <X className="text-red-500" />}
                </div>
              </div>

              {/* Video and Canvas area */}
              <div className="relative bg-gray-900">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-64 sm:h-80 object-cover bg-black"
                  onLoadedData={() => announceText('Camera feed is ready')}
                />
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

                {isRecording && (
                  <div className="absolute top-4 right-4 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-semibold animate-pulse flex items-center gap-2">
                    <div className="w-2 h-2 bg-white rounded-full animate-ping" />
                    Recording
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="p-6 bg-gray-50/50">
                <div className="flex flex-wrap gap-3 justify-center">
                  <button 
                    onClick={toggleRecording} 
                    className={`px-6 py-3 rounded-xl font-semibold flex items-center gap-2 transition-all focus:outline-none focus:ring-4 
                      ${isRecording 
                        ? 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-500/50' 
                        : 'bg-[#ff6347] hover:bg-[#e8533b] text-white focus:ring-[#ff6347]/50'
                      }`
                    }>
                    {isRecording ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                    {isRecording ? 'Stop Recognition' : 'Start Recognition'}
                  </button>

                  <button 
                    onClick={clearHistory} 
                    className="px-6 py-3 bg-gray-400 hover:bg-gray-500 text-white rounded-xl font-semibold flex items-center gap-2 transition-all focus:outline-none focus:ring-4 focus:ring-gray-400/50"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Clear History
                  </button>

                  <button 
                    onClick={() => setUseModel((s) => !s)} 
                    className={`px-4 py-3 rounded-xl font-medium flex items-center gap-2 
                      ${useModel ? 'bg-green-500 text-white' : 'bg-yellow-500 text-black'}`
                    }>
                    <Zap />
                    {useModel ? 'Using AI Model' : 'Using Heuristics'}
                  </button>
                </div>
              </div>
            </div>

            {/* Settings */}
            <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2"><Settings className="w-5 h-5 text-gray-600" /> Translator Settings</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Speech Language</label>
                  <select 
                    value={language} 
                    onChange={(e) => { setLanguage(e.target.value); announceText(`Language changed to ${e.target.value}`); }} 
                    className="w-full p-3 border border-gray-300 rounded-lg bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#ff6347]"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="es-ES">Español</option>
                    <option value="fr-FR">Français</option>
                    <option value="de-DE">Deutsch</option>
                    <option value="hi-IN">हिन्दी</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Model Status</label>
                  <div className="p-3 bg-[#fff5f5] rounded-lg border border-[#ff6347]/30">
                    <div className="flex items-center justify-between text-sm">
                      <div>Model loaded:</div>
                      <div className="font-semibold">{loadingModel ? 'Loading...' : modelLoaded ? 'Yes' : 'No'}</div>
                    </div>
                    <div className="mt-2 text-xs text-gray-500 break-all">Model URL: {MODEL_URL}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Recognition results and History */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Current Recognition</h3>

              {recognizedText ? (
                <div className="space-y-4">
                  <div className="bg-[#fff5f5] rounded-xl p-6 border border-[#ff6347]/50">
                    <div className="text-3xl font-bold text-gray-900 mb-2">{recognizedText}</div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">Confidence: {Math.round(confidence * 100)}%</div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => speakText(recognizedText)} 
                          disabled={isSpeaking} 
                          className="p-2 bg-[#ff6347] hover:bg-[#e8533b] disabled:bg-[#ff6347]/50 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#ff6347]/50" 
                          aria-label="Speak recognized text"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">{isRecording ? 'Listening for gestures...' : 'Start recognition to see results'}</div>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Recognition History</h3>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {gestureHistory.length > 0 ? (
                  [...gestureHistory].reverse().map((item, index) => (
                    <div 
                      key={index} 
                      className="bg-gray-50/50 rounded-lg p-4 hover:bg-gray-100 transition-colors border-l-4 border-[#ff6347]/70"
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-semibold text-gray-900">{item.gesture}</div>
                        <div className="flex items-center gap-2">
                          <div className="text-sm text-gray-600">Conf: {Math.round(item.confidence * 100)}%</div>
                          <button 
                            onClick={() => speakText(item.text)} 
                            className="p-1 text-[#ff6347] hover:text-[#e8533b] transition-colors rounded" 
                            aria-label={`Speak ${item.gesture}`}
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="text-sm text-gray-600 mt-1">{item.timestamp.toLocaleTimeString()}</div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 py-4">No gestures recognized yet</div>
                )}
              </div>
            </div>

            {/* Tips Section - Styled to match palette */}
            <div className="mt-2 bg-[#fff5f5] rounded-2xl p-6 border border-[#ff6347]/30">
              <h3 className="text-xl font-bold text-gray-900 mb-2">How to Use</h3>
              <ul className="space-y-2 text-gray-700">
                <li>• Position yourself clearly in the camera view (waist up).</li>
                <li>• Use deliberate movements for **better recognition**.</li>
                <li>• Ensure good lighting and a **non-cluttered background**.</li>
                <li>• If model fails, toggle to **Heuristics** using the button above.</li>
              </ul>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default SignLanguage;