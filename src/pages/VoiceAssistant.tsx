import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, MicOff, Camera, Eye, FileText, Volume2, Zap, Upload } from 'lucide-react';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';
import Tesseract from 'tesseract.js';
import { useAccessibility } from '../context/AccessibilityContext';

// --- InAble UI Color Mapping ---
const ACCENT_CORAL = '#FF8A66';
const ACCENT_LIGHT_PINK = '#fbebe8';
const BG_CREAM = '#fefbf7';
const ACCENT_BLUE = '#6366F1'; 
const SUCCESS_BG = '#e6ffed'; // Lighter green for response background
const SUCCESS_TEXT = '#107c41'; // Darker green for response text

export default function VoiceAssistant() {
  const { announceText } = useAccessibility();
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [detectedObjects, setDetectedObjects] = useState<string[]>([]);
  const [ocrText, setOcrText] = useState('');
  const [modelLoaded, setModelLoaded] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const detectionModelRef = useRef<any>(null);
  const detectionIntervalRef = useRef<number | null>(null);
  const lastOcrTriggerRef = useRef<number>(0);

  // Objects that likely contain readable text or paper-like surfaces
  const OCR_TRIGGER_CLASSES = new Set(['book', 'cell phone', 'laptop', 'tv', 'monitor', 'keyboard', 'newspaper']);
  const OCR_COOLDOWN_MS = 6000; // 6 seconds cooldown between automatic OCR runs

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        announceText('Voice assistant is listening');
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
        announceText('Voice assistant stopped listening');
      };

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += t;
          } else {
            interimTranscript += t;
          }
        }

        setTranscript((prev) => (finalTranscript ? prev + finalTranscript : prev + interimTranscript));

        if (finalTranscript) {
          processVoiceCommand(finalTranscript.trim());
        }
      };
    } else {
      announceText('Speech recognition not supported by this browser');
    }

    return () => {
      if (recognitionRef.current) try { recognitionRef.current.stop(); } catch (e) { /* noop */ }
    };
  }, [announceText]);

  // Load object-detection model once
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const model = await cocoSsd.load();
        if (!mounted) return;
        detectionModelRef.current = model;
        setModelLoaded(true);
        announceText('Object detection model loaded');
      } catch (err) {
        console.error('Model load error', err);
        announceText('Failed to load detection model');
      }
    })();
    return () => { mounted = false; };
  }, [announceText]);

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) {
      announceText('Speech recognition not supported in this browser');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setTranscript('');
      setResponse('');
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn('recognition start error', e);
      }
    }
  }, [isListening, announceText]);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } else {
      announceText(text);
    }
  }, [announceText]);

  const processVoiceCommand = useCallback(async (command: string) => {
    setIsProcessing(true);
    const lower = command.toLowerCase();
    let responseText = '';

    if (lower.includes('what do you see') || lower.includes('describe') || lower.includes('what is in front')) {
      if (!cameraActive) {
        responseText = 'Turn on the camera and I will describe what I see.';
      } else if (!modelLoaded) {
        responseText = 'Model is still loading. Please wait a few seconds.';
      } else if (detectedObjects.length === 0) {
        responseText = 'I do not currently detect any confident objects. Try moving the camera closer or improving lighting.';
      } else {
        responseText = `I see: ${detectedObjects.join(', ')}.`;
      }
    } else if (lower.includes('read') || lower.includes('text') || lower.includes('ocr')) {
      if (ocrText) {
        responseText = `I found the following text: ${ocrText}`;
      } else {
        responseText = 'No text found yet. You can upload an image or point the camera at text and I will try to extract it automatically.';
      }
    } else if (lower.includes('time')) {
      responseText = `The time is ${new Date().toLocaleTimeString()}.`;
    } else if (lower.includes('date')) {
      responseText = `Today is ${new Date().toLocaleDateString()}.`;
    } else if (lower.includes('help')) {
      responseText = 'Try commands like: "What do you see?", "Read the text", "What time is it?" or upload an image.';
    } else {
      responseText = `You said: ${command}. I can describe scenes, read text from images, and identify objects.`;
    }

    setResponse(responseText);
    speakText(responseText);
    announceText(responseText);
    setIsProcessing(false);
  }, [cameraActive, detectedObjects, modelLoaded, ocrText, speakText, announceText]);

  // Draw bounding boxes on canvas and optionally trigger OCR
  const renderDetections = useCallback((canvas: HTMLCanvasElement, predictions: any[]) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // keep last drawn image (assumes caller already drew video/image)
    ctx.lineWidth = Math.max(2, Math.min(canvas.width, canvas.height) * 0.002);
    ctx.font = `${Math.max(12, Math.round(canvas.width * 0.02))}px sans-serif`;

    predictions.forEach((p: any) => {
      const [x, y, w, h] = p.bbox;
      // box - Use Accent Blue for detection boundaries
      ctx.strokeStyle = ACCENT_BLUE; 
      ctx.fillStyle = ACCENT_BLUE + '1A'; // Light transparency
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.stroke();

      // label background
      const label = `${p.class} ${(p.score * 100).toFixed(0)}%`;
      const textWidth = ctx.measureText(label).width + 8;
      const textHeight = parseInt(ctx.font, 10) + 6;
      ctx.fillStyle = ACCENT_BLUE; // Accent Blue label background
      ctx.fillRect(x, y - textHeight, textWidth, textHeight);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, x + 4, y - 4);
    });
  }, []);

  // Analyze a single frame from video (object detection + optional OCR trigger)
  const analyzeFrame = useCallback(async () => {
    if (!videoRef.current || !detectionModelRef.current) return;
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // set canvas size to video display size for clarity
      canvas.width = video.videoWidth || video.clientWidth || 640;
      canvas.height = video.videoHeight || video.clientHeight || 480;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const predictions = await detectionModelRef.current.detect(canvas as any);

      // render boxes
      renderDetections(canvas, predictions);

      const topClasses = predictions
        .filter((p: any) => p.score > 0.45)
        .slice(0, 6)
        .map((p: any) => p.class);

      const unique = Array.from(new Set(topClasses));
      setDetectedObjects(unique);

      // If any detected class should trigger OCR and cooldown passed -> run OCR
      const now = Date.now();
      const shouldTrigger = predictions.some((p: any) => OCR_TRIGGER_CLASSES.has(p.class) && p.score > 0.5);
      if (shouldTrigger && (now - lastOcrTriggerRef.current > OCR_COOLDOWN_MS)) {
        lastOcrTriggerRef.current = now;
        // run OCR on current canvas (fire and forget)
        (async () => {
          try {
            setIsProcessing(true);
            const { data } = await Tesseract.recognize(canvas, 'eng', { logger: () => {} });
            const text = (data && data.text) ? data.text.trim() : '';
            if (text) {
              setOcrText(text);
              announceText('I read some text from the scene');
              speakText(`I found text: ${text.slice(0, 160)}`);
            }
          } catch (err) {
            console.error('auto OCR error', err);
          } finally {
            setIsProcessing(false);
          }
        })();
      }
    } catch (err) {
      console.error('analyze error', err);
    }
  }, [renderDetections, speakText, announceText]);

  // Start camera and begin detection loop
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
        announceText('Camera activated');

        // run detection periodically
        if (detectionIntervalRef.current) window.clearInterval(detectionIntervalRef.current);
        detectionIntervalRef.current = window.setInterval(async () => {
          await analyzeFrame();
        }, 900); // ~1 FPS (adjust as needed)
      }
    } catch (err) {
      console.error('camera error', err);
      announceText('Unable to access camera. Check permissions.');
    }
  }, [analyzeFrame, announceText]);

  const stopCamera = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    if (detectionIntervalRef.current) {
      window.clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    setCameraActive(false);
    setDetectedObjects([]);
    announceText('Camera stopped');
  }, [announceText]);

  // Handle image uploads (run OCR and detection)
  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setOcrText('');
    setDetectedObjects([]);

    try {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await new Promise((res) => { img.onload = res; img.onerror = res; });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // scale large images to a reasonable size to keep Tesseract fast
      const MAX_DIM = 1600;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (Math.max(w, h) > MAX_DIM) {
        const scale = MAX_DIM / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }

      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);

      // Detection (if model loaded)
      if (detectionModelRef.current) {
        const preds = await detectionModelRef.current.detect(canvas as any);
        renderDetections(canvas, preds);
        const top = preds.filter((p: any) => p.score > 0.45).slice(0, 6).map((p: any) => p.class);
        setDetectedObjects(Array.from(new Set(top)));
      }

      // OCR with Tesseract
      const { data } = await Tesseract.recognize(canvas, 'eng', {
        logger: (m) => {
          // optional: console.log(m);
        }
      });
      const extracted = (data && data.text) ? data.text.trim() : '';
      setOcrText(extracted || 'No text found');
      announceText('Image processed. OCR and detection completed.');
    } catch (err) {
      console.error('upload processing error', err);
      announceText('Failed to process uploaded image');
    }

    setIsProcessing(false);
  }, [announceText, renderDetections]);

  useEffect(() => {
    announceText('Voice Assistant loaded. Click the mic or use voice commands.');
  }, [announceText]);

  return (
    // Primary background color
    <div className="min-h-screen" style={{ backgroundColor: BG_CREAM }}>
      {/* Use a container with the secondary light pink background color for depth */}
      <div className="voice-assistant-container py-8" style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-extrabold text-gray-900 mb-4">AI Voice Assistant</h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">Client-side assistant with OCR, object detection, and voice commands</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              {/* Voice Control Box: Use white background, light border */}
              <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
                <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2"><Mic className="w-6 h-6" style={{ color: ACCENT_BLUE }}/> Voice Control</h2>
                <div className="text-center mb-6">
                  {/* Mic Button: Inactive uses Accent Coral. Active uses Red (standard for recording) */}
                  <button onClick={toggleListening} className={`w-32 h-32 rounded-full flex items-center justify-center transition-all transform hover:scale-105 focus:outline-none focus:ring-4 ${isListening ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse focus:ring-red-500/50' : 'text-white focus:ring-opacity-50'}`} style={{ backgroundColor: isListening ? '#EF4444' : ACCENT_CORAL, borderColor: ACCENT_CORAL }} aria-label={isListening ? 'Stop listening' : 'Start listening'}>
                    {isListening ? <MicOff className="w-12 h-12"/> : <Mic className="w-12 h-12"/>}
                  </button>
                  <p className="mt-4 text-sm text-gray-600">{isListening ? 'Listening...' : 'Click to start voice commands'}</p>
                </div>

                {/* Status Bar */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Status</span>
                    <div className={`w-3 h-3 rounded-full ${isListening ? 'bg-red-500 animate-pulse' : isProcessing ? 'animate-bounce' : 'bg-gray-400'}`} style={{ backgroundColor: isProcessing ? ACCENT_CORAL : undefined }} />
                  </div>
                  <p className="text-sm text-gray-600">{isListening ? 'Listening for commands...' : isProcessing ? 'Processing your request...' : 'Ready to help'}</p>
                </div>

                {transcript && (
                  <div className="mt-4 bg-gray-100 rounded-xl p-4 border border-gray-200">
                    <h3 className="text-sm font-medium text-gray-900 mb-2">You said:</h3>
                    <p className="text-gray-800">{transcript}</p>
                  </div>
                )}

                {response && (
                  <div className="mt-4 rounded-xl p-4 border" style={{ backgroundColor: SUCCESS_BG, borderColor: '#a8dadc' }}>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-medium" style={{ color: SUCCESS_TEXT }}>Assistant Response:</h3>
                      <button onClick={() => speakText(response)} className="p-1 rounded" style={{ color: ACCENT_BLUE }} aria-label="Repeat response"><Volume2 className="w-4 h-4"/></button>
                    </div>
                    <p style={{ color: SUCCESS_TEXT }}>{response}</p>
                  </div>
                )}
              </div>

              {/* Quick Commands Box: Use white background, light border */}
              <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Quick Commands</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[{ text: 'What do you see?', icon: Eye },{ text: 'Read the text', icon: FileText },{ text: 'What time is it?', icon: Zap },{ text: 'Help me', icon: Volume2 }].map((command) => {
                    const Icon = command.icon as any;
                    return (
                      <button key={command.text} onClick={() => processVoiceCommand(command.text)} className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-opacity-50 flex items-center gap-2 text-left border border-gray-200" style={{ borderColor: ACCENT_CORAL + '80', focusRingColor: ACCENT_CORAL }}>
                        {/* Icon color uses Accent Coral */}
                        <Icon className="w-4 h-4" style={{ color: ACCENT_CORAL }}/>
                        <span className="text-sm font-medium text-gray-700">{command.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Visual Processing Box: Use white background, light border */}
              <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2"><Camera className="w-6 h-6" style={{ color: ACCENT_BLUE }}/> Visual Processing</h2>
                  <div className="flex gap-3 flex-wrap">
                    {/* Start/Stop Camera Button: Inactive uses Accent Coral. Active uses Red. */}
                    <button onClick={cameraActive ? stopCamera : startCamera} className={`px-4 py-2 rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 ${cameraActive ? 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-500/50' : 'text-white focus:ring-opacity-50'}`} style={{ backgroundColor: cameraActive ? '#EF4444' : ACCENT_CORAL, focusRingColor: ACCENT_CORAL }}>{cameraActive ? 'Stop Camera' : 'Start Camera'}</button>

                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    {/* Upload Button: Accent Blue */}
                    <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-opacity-50 flex items-center gap-2" style={{ backgroundColor: ACCENT_BLUE, focusRingColor: ACCENT_BLUE }}><Upload className="w-4 h-4"/> Upload Image</button>

                    {/* The "Read Text from Camera" button has been removed here. */}
                  </div>
                </div>

                <div className="relative">
                  <video ref={videoRef} autoPlay muted className="w-full h-64 object-cover bg-gray-900" />
                  <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

                  {!cameraActive && (
                    <div className="absolute inset-0 bg-gray-800/90 flex items-center justify-center">
                      <p className="text-white text-center">Camera is off<br/><span className="text-sm text-gray-300">Click "Start Camera" to begin</span></p>
                    </div>
                  )}
                </div>
              </div>

              {detectedObjects.length > 0 && (
                <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">Detected Objects</h3>
                  <div className="flex flex-wrap gap-2">
                    {detectedObjects.map((object, index) => (
                      <span key={index} className="px-3 py-1 text-white rounded-full text-sm font-medium" style={{ backgroundColor: ACCENT_BLUE }}>{object}</span>
                    ))}
                  </div>
                </div>
              )}

              {ocrText && (
                <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-gray-900">Extracted Text</h3>
                    {/* Speak button uses Accent Blue */}
                    <button onClick={() => speakText(ocrText)} className="p-2 rounded" style={{ color: ACCENT_BLUE }} aria-label="Read extracted text aloud"><Volume2 className="w-5 h-5"/></button>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{ocrText}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Capability section - use secondary light pink background */}
          <div className="mt-8 rounded-2xl p-6 max-w-6xl mx-auto border border-gray-100" style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Voice Assistant Capabilities</h3>
            <div className="grid md:grid-cols-3 gap-6">
              <div>
                {/* Border color for heading uses Accent Coral */}
                <h4 className="font-semibold text-gray-900 mb-2 border-b-2 inline-block" style={{ borderColor: ACCENT_CORAL }}>Voice Commands:</h4>
                <ul className="space-y-1 text-gray-700 text-sm">
                  <li>• "What do you see?" - Scene description</li>
                  <li>• "Read the text" - OCR text reading</li>
                  <li>• "What time is it?" - Time queries</li>
                  <li>• "Help me" - Available commands</li>
                </ul>
              </div>
              <div>
                {/* Border color for heading uses Accent Blue */}
                <h4 className="font-semibold text-gray-900 mb-2 border-b-2 inline-block" style={{ borderColor: ACCENT_BLUE }}>Visual Processing:</h4>
                <ul className="space-y-1 text-gray-700 text-sm">
                  <li>• Real-time object detection (COCO-SSD)</li>
                  <li>• Text extraction from images (Tesseract.js)</li>
                  <li>• Scene understanding</li>
                  <li>• Visual navigation support</li>
                </ul>
              </div>
              <div>
                {/* Border color for heading uses a neutral gray or pink accent */}
                <h4 className="font-semibold text-gray-900 mb-2 border-b-2 inline-block" style={{ borderColor: '#F48FB1' }}>Accessibility:</h4>
                <ul className="space-y-1 text-gray-700 text-sm">
                  <li>• Client-side processing (privacy)</li>
                  <li>• Voice-only interaction</li>
                  <li>• Screen reader compatibility</li>
                  <li>• High contrast support</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}