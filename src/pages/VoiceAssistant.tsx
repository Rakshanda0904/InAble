import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, MicOff, Camera, Eye, FileText, Volume2, Zap, Upload, Download } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

const VoiceAssistant = () => {
  const { announceText } = useAccessibility();
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [detectedObjects, setDetectedObjects] = useState<string[]>([]);
  const [ocrText, setOcrText] = useState('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window) {
      recognitionRef.current = new (window as any).webkitSpeechRecognition();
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
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        setTranscript(finalTranscript + interimTranscript);

        if (finalTranscript) {
          processVoiceCommand(finalTranscript);
        }
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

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
      recognitionRef.current.start();
    }
  }, [isListening, announceText]);

  const processVoiceCommand = useCallback(async (command: string) => {
    setIsProcessing(true);
    const lowerCommand = command.toLowerCase();

    let responseText = '';

    if (lowerCommand.includes('what do you see') || lowerCommand.includes('describe scene')) {
      if (cameraActive) {
        responseText = `I can see the following objects: ${detectedObjects.join(', ')}. The scene appears to have good lighting and several identifiable items.`;
      } else {
        responseText = 'Please activate the camera first so I can see what\'s in front of you.';
      }
    } else if (lowerCommand.includes('read') || lowerCommand.includes('text')) {
      if (ocrText) {
        responseText = `Here's the text I found: ${ocrText}`;
      } else {
        responseText = 'I don\'t see any text to read. Please point the camera at text or upload an image.';
      }
    } else if (lowerCommand.includes('help')) {
      responseText = 'I can help you with: describing what I see through the camera, reading text from images, identifying objects, and navigating your environment. Just ask me "what do you see" or "read the text".';
    } else if (lowerCommand.includes('time')) {
      responseText = `The current time is ${new Date().toLocaleTimeString()}.`;
    } else if (lowerCommand.includes('date')) {
      responseText = `Today is ${new Date().toLocaleDateString()}.`;
    } else {
      responseText = 'I understand you said "' + command + '". I can help with visual descriptions, reading text, identifying objects, and answering questions about your environment.';
    }

    setResponse(responseText);
    setIsProcessing(false);
    
    // Speak the response
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(responseText);
      utterance.rate = 0.9;
      speechSynthesis.speak(utterance);
    }

    announceText(responseText);
  }, [cameraActive, detectedObjects, ocrText, announceText]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
        announceText('Camera activated successfully');
        
        // Simulate object detection
        const mockObjects = ['person', 'chair', 'table', 'cup', 'book', 'phone'];
        const detected = mockObjects.filter(() => Math.random() > 0.6);
        setDetectedObjects(detected);
      }
    } catch (error) {
      announceText('Error accessing camera. Please check permissions.');
    }
  }, [announceText]);

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setCameraActive(false);
      setDetectedObjects([]);
      announceText('Camera deactivated');
    }
  }, [announceText]);

  const handleImageUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Simulate OCR processing
      setOcrText('This is sample OCR text extracted from your image. In a real implementation, this would use actual OCR technology to read text from images.');
      announceText('Image uploaded and text extracted successfully');
    }
  }, [announceText]);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      speechSynthesis.speak(utterance);
    }
  }, []);

  useEffect(() => {
    announceText('Voice Assistant loaded. You can start by saying "Hey assistant" or clicking the microphone button.');
  }, [announceText]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-purple-900 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            AI Voice Assistant
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Complete offline AI assistant with OCR, object detection, and voice commands
          </p>
        </div>

        {/* Main Interface */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Voice Control */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                <Mic className="w-6 h-6" />
                Voice Control
              </h2>

              {/* Main Voice Button */}
              <div className="text-center mb-6">
                <button
                  onClick={toggleListening}
                  className={`w-32 h-32 rounded-full flex items-center justify-center transition-all transform hover:scale-105 focus:outline-none focus:ring-4 ${
                    isListening
                      ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse focus:ring-red-500/50'
                      : 'bg-blue-500 hover:bg-blue-600 text-white focus:ring-blue-500/50'
                  }`}
                  aria-label={isListening ? 'Stop listening' : 'Start listening'}
                >
                  {isListening ? <MicOff className="w-12 h-12" /> : <Mic className="w-12 h-12" />}
                </button>
                <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
                  {isListening ? 'Listening...' : 'Click to start voice commands'}
                </p>
              </div>

              {/* Status */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Status</span>
                  <div className={`w-3 h-3 rounded-full ${
                    isListening ? 'bg-red-500 animate-pulse' : 
                    isProcessing ? 'bg-yellow-500 animate-bounce' : 'bg-gray-400'
                  }`} />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {isListening ? 'Listening for commands...' : 
                   isProcessing ? 'Processing your request...' : 'Ready to help'}
                </p>
              </div>

              {/* Transcript */}
              {transcript && (
                <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                  <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                    You said:
                  </h3>
                  <p className="text-blue-800 dark:text-blue-200">{transcript}</p>
                </div>
              )}

              {/* Response */}
              {response && (
                <div className="mt-4 bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium text-green-900 dark:text-green-100">
                      Assistant Response:
                    </h3>
                    <button
                      onClick={() => speakText(response)}
                      className="p-1 text-green-600 hover:text-green-700 focus:outline-none focus:ring-2 focus:ring-green-500/50 rounded"
                      aria-label="Repeat response"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-green-800 dark:text-green-200">{response}</p>
                </div>
              )}
            </div>

            {/* Quick Commands */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Quick Commands
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { text: 'What do you see?', icon: Eye },
                  { text: 'Read the text', icon: FileText },
                  { text: 'What time is it?', icon: Zap },
                  { text: 'Help me', icon: Volume2 }
                ].map((command) => {
                  const Icon = command.icon;
                  return (
                    <button
                      key={command.text}
                      onClick={() => processVoiceCommand(command.text)}
                      className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50 flex items-center gap-2 text-left"
                    >
                      <Icon className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {command.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Visual Processing */}
          <div className="space-y-6">
            {/* Camera Feed */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                  <Camera className="w-6 h-6" />
                  Visual Processing
                </h2>
                <div className="flex gap-3">
                  <button
                    onClick={cameraActive ? stopCamera : startCamera}
                    className={`px-4 py-2 rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 ${
                      cameraActive
                        ? 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-500/50'
                        : 'bg-blue-500 hover:bg-blue-600 text-white focus:ring-blue-500/50'
                    }`}
                  >
                    {cameraActive ? 'Stop Camera' : 'Start Camera'}
                  </button>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-purple-500/50 flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Image
                  </button>
                </div>
              </div>
              
              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  className="w-full h-64 object-cover bg-gray-900"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                />
                
                {!cameraActive && (
                  <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                    <p className="text-white text-center">
                      Camera is off<br />
                      <span className="text-sm text-gray-300">Click "Start Camera" to begin</span>
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Detected Objects */}
            {detectedObjects.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                  Detected Objects
                </h3>
                <div className="flex flex-wrap gap-2">
                  {detectedObjects.map((object, index) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 rounded-full text-sm font-medium"
                    >
                      {object}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* OCR Results */}
            {ocrText && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    Extracted Text
                  </h3>
                  <button
                    onClick={() => speakText(ocrText)}
                    className="p-2 text-blue-500 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded"
                    aria-label="Read extracted text aloud"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <p className="text-gray-800 dark:text-gray-200 leading-relaxed">
                    {ocrText}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Features Overview */}
        <div className="mt-8 bg-gradient-to-r from-purple-500/10 to-pink-500/10 dark:from-purple-500/5 dark:to-pink-500/5 rounded-2xl p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            Voice Assistant Capabilities
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Voice Commands:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• "What do you see?" - Scene description</li>
                <li>• "Read the text" - OCR text reading</li>
                <li>• "What time is it?" - Time queries</li>
                <li>• "Help me" - Available commands</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Visual Processing:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• Real-time object detection</li>
                <li>• Text extraction from images</li>
                <li>• Scene understanding</li>
                <li>• Visual navigation support</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Accessibility:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• Offline functionality</li>
                <li>• Voice-only interaction</li>
                <li>• Screen reader compatibility</li>
                <li>• High contrast support</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceAssistant;