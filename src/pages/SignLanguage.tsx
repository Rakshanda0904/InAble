import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, Mic, MicOff, Play, Pause, Volume2, RotateCcw, Settings } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

const SignLanguage = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { announceText } = useAccessibility();
  
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recognizedText, setRecognizedText] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [language, setLanguage] = useState('en-US');
  const [gestureHistory, setGestureHistory] = useState<Array<{
    gesture: string;
    text: string;
    confidence: number;
    timestamp: Date;
  }>>([]);

  const languages = [
    { code: 'en-US', name: 'English (US)' },
    { code: 'es-ES', name: 'Español' },
    { code: 'fr-FR', name: 'Français' },
    { code: 'de-DE', name: 'Deutsch' },
    { code: 'it-IT', name: 'Italiano' },
    { code: 'pt-BR', name: 'Português' },
    { code: 'zh-CN', name: '中文' },
    { code: 'ja-JP', name: '日本語' }
  ];

  // Mock gesture recognition (in a real app, this would use MediaPipe or similar)
  const mockGestures = [
    { gesture: 'Hello', confidence: 0.95 },
    { gesture: 'Thank you', confidence: 0.92 },
    { gesture: 'How are you?', confidence: 0.89 },
    { gesture: 'Yes', confidence: 0.98 },
    { gesture: 'No', confidence: 0.96 },
    { gesture: 'Please', confidence: 0.93 },
    { gesture: 'Sorry', confidence: 0.91 },
    { gesture: 'Help', confidence: 0.94 }
  ];

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 640, 
          height: 480,
          facingMode: 'user'
        } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        announceText('Camera started successfully');
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      announceText('Error accessing camera. Please check permissions.');
    }
  }, [announceText]);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      announceText('Camera stopped');
    }
  }, [announceText]);

  const processGestureRecognition = useCallback(() => {
    if (!isRecording) return;

    // Simulate gesture recognition
    const randomGesture = mockGestures[Math.floor(Math.random() * mockGestures.length)];
    
    setRecognizedText(randomGesture.gesture);
    setConfidence(randomGesture.confidence);
    
    // Add to history
    setGestureHistory(prev => [...prev.slice(-9), {
      gesture: randomGesture.gesture,
      text: randomGesture.gesture,
      confidence: randomGesture.confidence,
      timestamp: new Date()
    }]);

    announceText(`Recognized gesture: ${randomGesture.gesture}`);
  }, [isRecording, announceText]);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      
      // Set language
      utterance.lang = language;
      utterance.rate = 0.9;
      utterance.volume = 0.8;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      
      speechSynthesis.speak(utterance);
      announceText(`Speaking: ${text}`);
    }
  }, [language, announceText]);

  const toggleRecording = useCallback(() => {
    setIsRecording(prev => {
      const newState = !prev;
      announceText(newState ? 'Started gesture recognition' : 'Stopped gesture recognition');
      return newState;
    });
  }, [announceText]);

  const clearHistory = useCallback(() => {
    setGestureHistory([]);
    setRecognizedText('');
    setConfidence(0);
    announceText('Gesture history cleared');
  }, [announceText]);

  useEffect(() => {
    announceText('Sign Language Translator loaded. Camera access required for gesture recognition.');
    startCamera();
    
    return () => {
      stopCamera();
    };
  }, [announceText, startCamera, stopCamera]);

  useEffect(() => {
    const interval = setInterval(processGestureRecognition, 2000);
    return () => clearInterval(interval);
  }, [processGestureRecognition]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-blue-900 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            AI Sign Language Translator
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Real-time gesture-to-speech translation with multi-language support
          </p>
        </div>

        {/* Main Interface */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Camera Feed */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  Camera Feed
                </h2>
                <p className="text-gray-600 dark:text-gray-300">
                  Position yourself in front of the camera for gesture recognition
                </p>
              </div>
              
              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  className="w-full h-64 sm:h-80 object-cover bg-gray-900"
                  onLoadedData={() => announceText('Camera feed is ready')}
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
                
                {/* Recording indicator */}
                {isRecording && (
                  <div className="absolute top-4 right-4 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-semibold animate-pulse flex items-center gap-2">
                    <div className="w-2 h-2 bg-white rounded-full animate-ping" />
                    Recording
                  </div>
                )}
              </div>

              {/* Camera Controls */}
              <div className="p-6 bg-gray-50 dark:bg-gray-700">
                <div className="flex flex-wrap gap-3 justify-center">
                  <button
                    onClick={toggleRecording}
                    className={`px-6 py-3 rounded-xl font-semibold flex items-center gap-2 transition-all focus:outline-none focus:ring-4 ${
                      isRecording
                        ? 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-500/50'
                        : 'bg-blue-500 hover:bg-blue-600 text-white focus:ring-blue-500/50'
                    }`}
                  >
                    {isRecording ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                    {isRecording ? 'Stop Recognition' : 'Start Recognition'}
                  </button>
                  
                  <button
                    onClick={clearHistory}
                    className="px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-xl font-semibold flex items-center gap-2 transition-all focus:outline-none focus:ring-4 focus:ring-gray-500/50"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {/* Language Settings */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Settings
              </h3>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Speech Language
                </label>
                <select
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value);
                    announceText(`Language changed to ${languages.find(l => l.code === e.target.value)?.name}`);
                  }}
                  className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {languages.map(lang => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Recognition Results */}
          <div className="space-y-6">
            {/* Current Recognition */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Current Recognition
              </h3>
              
              {recognizedText ? (
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl p-6">
                    <div className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      {recognizedText}
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600 dark:text-gray-300">
                        Confidence: {Math.round(confidence * 100)}%
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => speakText(recognizedText)}
                          disabled={isSpeaking}
                          className="p-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                          aria-label="Speak recognized text"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                  {isRecording ? 'Listening for gestures...' : 'Start recognition to see results'}
                </div>
              )}
            </div>

            {/* Recognition History */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Recognition History
              </h3>
              
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {gestureHistory.length > 0 ? (
                  gestureHistory.reverse().map((item, index) => (
                    <div 
                      key={index}
                      className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {item.gesture}
                        </div>
                        <button
                          onClick={() => speakText(item.text)}
                          className="p-1 text-blue-500 hover:text-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded"
                          aria-label={`Speak ${item.gesture}`}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-300 flex items-center justify-between mt-1">
                        <span>Confidence: {Math.round(item.confidence * 100)}%</span>
                        <span>{item.timestamp.toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 dark:text-gray-400 py-4">
                    No gestures recognized yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-gradient-to-r from-blue-500/10 to-purple-500/10 dark:from-blue-500/5 dark:to-purple-500/5 rounded-2xl p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            How to Use
          </h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">For Sign Language Users:</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li>• Position yourself clearly in the camera view</li>
                <li>• Make clear, deliberate gestures</li>
                <li>• Wait for recognition confirmation</li>
                <li>• Use the speaker button to hear translations</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Tips for Better Recognition:</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li>• Ensure good lighting conditions</li>
                <li>• Keep hands visible in frame</li>
                <li>• Avoid rapid movements</li>
                <li>• Practice common gestures for accuracy</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignLanguage;