import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Navigation, MapPin, Volume2, Compass, AlertTriangle, Route, Camera, Settings } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

interface Obstacle {
  id: string;
  type: 'person' | 'vehicle' | 'construction' | 'step' | 'curb' | 'pothole' | 'barrier';
  position: { x: number; y: number; z: number };
  severity: 'low' | 'medium' | 'high';
  distance: number;
  description: string;
}

interface NavigationPoint {
  id: string;
  name: string;
  type: 'destination' | 'waypoint' | 'landmark';
  position: { x: number; y: number };
  distance: number;
  direction: number; // degrees from north
}

const ARNavigation = () => {
  const { announceText } = useAccessibility();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [isNavigating, setIsNavigating] = useState(false);
  const [destination, setDestination] = useState('');
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [navigationPoints, setNavigationPoints] = useState<NavigationPoint[]>([]);
  const [currentHeading, setCurrentHeading] = useState(0);
  const [arActive, setArActive] = useState(false);
  const [voiceGuidance, setVoiceGuidance] = useState(true);
  const [obstacleAlerts, setObstacleAlerts] = useState(true);

  // Mock navigation data
  const mockDestinations = [
    'Coffee Shop',
    'Library',
    'Metro Station',
    'Hospital',
    'Shopping Mall',
    'Park Entrance',
    'Bus Stop',
    'Parking Garage'
  ];

  const mockObstacles: Obstacle[] = [
    {
      id: '1',
      type: 'construction',
      position: { x: 100, y: 150, z: 0 },
      severity: 'high',
      distance: 15,
      description: 'Construction barrier blocking sidewalk'
    },
    {
      id: '2',
      type: 'step',
      position: { x: 200, y: 100, z: 20 },
      severity: 'medium',
      distance: 25,
      description: 'Two steps leading to building entrance'
    },
    {
      id: '3',
      type: 'person',
      position: { x: 80, y: 120, z: 0 },
      severity: 'low',
      distance: 8,
      description: 'Person walking ahead'
    }
  ];

  const startARCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 640, 
          height: 480,
          facingMode: { ideal: 'environment' }
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setArActive(true);
        announceText('AR camera activated for navigation');
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      announceText('Error accessing camera. Please check permissions.');
    }
  }, [announceText]);

  const stopARCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setArActive(false);
      announceText('AR camera deactivated');
    }
  }, [announceText]);

  const startNavigation = useCallback((dest: string) => {
    setDestination(dest);
    setIsNavigating(true);
    setObstacles(mockObstacles);
    
    // Mock navigation points
    setNavigationPoints([
      {
        id: '1',
        name: 'Turn right',
        type: 'waypoint',
        position: { x: 50, y: 100 },
        distance: 50,
        direction: 90
      },
      {
        id: '2',
        name: dest,
        type: 'destination',
        position: { x: 200, y: 200 },
        distance: 150,
        direction: 45
      }
    ]);

    announceText(`Navigation started to ${dest}. AR guidance is now active.`);
    
    if (!arActive) {
      startARCamera();
    }
  }, [arActive, startARCamera, announceText]);

  const stopNavigation = useCallback(() => {
    setIsNavigating(false);
    setDestination('');
    setObstacles([]);
    setNavigationPoints([]);
    announceText('Navigation stopped');
  }, [announceText]);

  // Simulated compass heading
  useEffect(() => {
    const interval = setInterval(() => {
      if (isNavigating) {
        setCurrentHeading(prev => (prev + Math.random() * 10 - 5 + 360) % 360);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isNavigating]);

  // Voice announcements for obstacles
  useEffect(() => {
    if (voiceGuidance && obstacleAlerts && obstacles.length > 0) {
      const highPriorityObstacles = obstacles.filter(obs => 
        obs.severity === 'high' && obs.distance < 20
      );
      
      if (highPriorityObstacles.length > 0) {
        const obstacle = highPriorityObstacles[0];
        announceText(`Warning: ${obstacle.description} ${obstacle.distance} meters ahead`);
      }
    }
  }, [obstacles, voiceGuidance, obstacleAlerts, announceText]);

  // Draw AR overlays
  const drawAROverlays = useCallback(() => {
    if (!canvasRef.current || !videoRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw navigation arrows
    navigationPoints.forEach(point => {
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      
      // Calculate arrow position based on direction
      const angleRad = (point.direction - currentHeading) * Math.PI / 180;
      const arrowX = centerX + Math.cos(angleRad) * 100;
      const arrowY = centerY + Math.sin(angleRad) * 100;

      // Draw arrow
      ctx.fillStyle = point.type === 'destination' ? '#10B981' : '#3B82F6';
      ctx.beginPath();
      ctx.moveTo(arrowX, arrowY - 15);
      ctx.lineTo(arrowX + 10, arrowY + 5);
      ctx.lineTo(arrowX - 10, arrowY + 5);
      ctx.closePath();
      ctx.fill();

      // Draw label
      ctx.fillStyle = 'white';
      ctx.font = '14px system-ui';
      ctx.fillText(`${point.name} (${point.distance}m)`, arrowX - 30, arrowY + 25);
    });

    // Draw obstacle warnings
    obstacles.forEach(obstacle => {
      if (obstacle.distance < 50) {
        const severity = obstacle.severity;
        const color = severity === 'high' ? '#EF4444' : severity === 'medium' ? '#F59E0B' : '#10B981';
        
        // Position based on obstacle location (simplified)
        const obstacleX = canvas.width * (obstacle.position.x / 400);
        const obstacleY = canvas.height * (obstacle.position.y / 300);

        // Draw warning circle
        ctx.fillStyle = color + '40'; // Semi-transparent
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(obstacleX, obstacleY, 20, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();

        // Draw warning icon
        ctx.fillStyle = color;
        ctx.font = '20px system-ui';
        ctx.fillText('⚠️', obstacleX - 10, obstacleY + 7);

        // Draw distance
        ctx.fillStyle = 'white';
        ctx.font = '12px system-ui';
        ctx.fillText(`${obstacle.distance}m`, obstacleX - 15, obstacleY + 35);
      }
    });

    // Draw compass
    const compassX = canvas.width - 80;
    const compassY = 80;
    const compassRadius = 40;

    // Compass circle
    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(compassX, compassY, compassRadius, 0, 2 * Math.PI);
    ctx.stroke();

    // North indicator
    const northAngle = -currentHeading * Math.PI / 180 - Math.PI / 2;
    const northX = compassX + Math.cos(northAngle) * (compassRadius - 10);
    const northY = compassY + Math.sin(northAngle) * (compassRadius - 10);

    ctx.fillStyle = '#EF4444';
    ctx.font = '16px system-ui';
    ctx.fillText('N', northX - 8, northY + 5);
  }, [navigationPoints, obstacles, currentHeading]);

  // Redraw overlays when video is updated
  useEffect(() => {
    if (arActive && isNavigating) {
      const interval = setInterval(drawAROverlays, 100);
      return () => clearInterval(interval);
    }
  }, [arActive, isNavigating, drawAROverlays]);

  useEffect(() => {
    announceText('AR Navigation Assistant loaded. Camera access required for augmented reality guidance.');
  }, [announceText]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
      case 'medium': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
      case 'low': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
      default: return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-900/30';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 dark:from-gray-900 dark:via-gray-800 dark:to-orange-900 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            AR Navigation Assistant
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Accessibility-focused navigation with AR overlays and obstacle detection
          </p>
        </div>

        {/* Main Interface */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* AR Camera View */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Camera className="w-6 h-6" />
                    AR Navigation View
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setVoiceGuidance(!voiceGuidance)}
                      className={`p-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
                        voiceGuidance 
                          ? 'bg-blue-500 text-white' 
                          : 'bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300'
                      }`}
                      aria-label={voiceGuidance ? 'Disable voice guidance' : 'Enable voice guidance'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setObstacleAlerts(!obstacleAlerts)}
                      className={`p-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
                        obstacleAlerts 
                          ? 'bg-orange-500 text-white' 
                          : 'bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300'
                      }`}
                      aria-label={obstacleAlerts ? 'Disable obstacle alerts' : 'Enable obstacle alerts'}
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  className="w-full h-80 object-cover bg-gray-900"
                  onLoadedData={() => {
                    if (canvasRef.current && videoRef.current) {
                      canvasRef.current.width = videoRef.current.videoWidth || 640;
                      canvasRef.current.height = videoRef.current.videoHeight || 480;
                    }
                  }}
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  width="640"
                  height="480"
                />

                {!arActive && (
                  <div className="absolute inset-0 bg-gray-800 flex flex-col items-center justify-center text-white">
                    <Camera className="w-16 h-16 mb-4 text-gray-400" />
                    <p className="text-center mb-4">
                      AR Camera is off<br />
                      <span className="text-sm text-gray-300">Start navigation to activate AR view</span>
                    </p>
                    <button
                      onClick={startARCamera}
                      className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-blue-500/50"
                    >
                      Activate AR Camera
                    </button>
                  </div>
                )}

                {isNavigating && (
                  <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-2">
                    <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                    Navigating to {destination}
                  </div>
                )}
              </div>

              {/* Navigation Controls */}
              <div className="p-6 bg-gray-50 dark:bg-gray-700">
                <div className="flex flex-wrap gap-3 justify-center">
                  {!isNavigating ? (
                    <div className="flex gap-3">
                      <select
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-600 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select destination</option>
                        {mockDestinations.map(dest => (
                          <option key={dest} value={dest}>{dest}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => destination && startNavigation(destination)}
                        disabled={!destination}
                        className="px-6 py-2 bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-green-500/50 flex items-center gap-2"
                      >
                        <Navigation className="w-4 h-4" />
                        Start Navigation
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={stopNavigation}
                      className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-red-500/50"
                    >
                      Stop Navigation
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Route Information */}
            {isNavigating && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <Route className="w-5 h-5" />
                  Route Information
                </h3>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Navigation Points</h4>
                    <div className="space-y-2">
                      {navigationPoints.map(point => (
                        <div key={point.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                          <div className="flex items-center gap-2">
                            <MapPin className={`w-4 h-4 ${point.type === 'destination' ? 'text-green-500' : 'text-blue-500'}`} />
                            <span className="font-medium text-gray-900 dark:text-white">{point.name}</span>
                          </div>
                          <span className="text-sm text-gray-600 dark:text-gray-300">{point.distance}m</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Current Heading</h4>
                    <div className="text-center">
                      <div className="text-3xl font-bold text-blue-500 mb-2">
                        {Math.round(currentHeading)}°
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <Compass className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                        <span className="text-gray-600 dark:text-gray-300">
                          {currentHeading >= 337.5 || currentHeading < 22.5 ? 'North' :
                           currentHeading >= 22.5 && currentHeading < 67.5 ? 'Northeast' :
                           currentHeading >= 67.5 && currentHeading < 112.5 ? 'East' :
                           currentHeading >= 112.5 && currentHeading < 157.5 ? 'Southeast' :
                           currentHeading >= 157.5 && currentHeading < 202.5 ? 'South' :
                           currentHeading >= 202.5 && currentHeading < 247.5 ? 'Southwest' :
                           currentHeading >= 247.5 && currentHeading < 292.5 ? 'West' : 'Northwest'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Obstacle Detection */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Obstacle Detection
              </h3>

              <div className="space-y-3">
                {obstacles.length > 0 ? (
                  obstacles.map(obstacle => (
                    <div key={obstacle.id} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">
                            {obstacle.type === 'construction' ? '🚧' :
                             obstacle.type === 'step' ? '🪜' :
                             obstacle.type === 'person' ? '🚶' :
                             obstacle.type === 'vehicle' ? '🚗' :
                             obstacle.type === 'curb' ? '🛤️' :
                             obstacle.type === 'pothole' ? '⚫' : '🚫'}
                          </span>
                          <span className="font-medium text-gray-900 dark:text-white capitalize">
                            {obstacle.type}
                          </span>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(obstacle.severity)}`}>
                          {obstacle.severity}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                        {obstacle.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                          {obstacle.distance}m away
                        </span>
                        <button
                          onClick={() => announceText(`${obstacle.description} at ${obstacle.distance} meters`)}
                          className="p-1 text-blue-500 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded"
                          aria-label="Announce obstacle details"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-gray-500 dark:text-gray-400 py-4">
                    No obstacles detected
                  </div>
                )}
              </div>
            </div>

            {/* Navigation Settings */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Navigation Settings
              </h3>

              <div className="space-y-4">
                <label className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">Voice Guidance</span>
                  <input
                    type="checkbox"
                    checked={voiceGuidance}
                    onChange={(e) => setVoiceGuidance(e.target.checked)}
                    className="w-5 h-5 rounded"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-gray-300">Obstacle Alerts</span>
                  <input
                    type="checkbox"
                    checked={obstacleAlerts}
                    onChange={(e) => setObstacleAlerts(e.target.checked)}
                    className="w-5 h-5 rounded"
                  />
                </label>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Alert Distance
                  </label>
                  <select className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="10">10 meters</option>
                    <option value="20">20 meters</option>
                    <option value="30">30 meters</option>
                    <option value="50">50 meters</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Nearby Landmarks */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Nearby Landmarks
              </h3>

              <div className="space-y-2">
                {[
                  { name: 'Central Park', distance: 50, type: 'park' },
                  { name: 'Metro Station', distance: 120, type: 'transport' },
                  { name: 'Hospital', distance: 200, type: 'medical' },
                  { name: 'Shopping Center', distance: 300, type: 'retail' }
                ].map((landmark, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">
                        {landmark.type === 'park' ? '🌳' :
                         landmark.type === 'transport' ? '🚇' :
                         landmark.type === 'medical' ? '🏥' : '🛍️'}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {landmark.name}
                      </span>
                    </div>
                    <span className="text-sm text-gray-600 dark:text-gray-300">
                      {landmark.distance}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-gradient-to-r from-orange-500/10 to-red-500/10 dark:from-orange-500/5 dark:to-red-500/5 rounded-2xl p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            AR Navigation Guide
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Getting Started:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• Select your destination from the dropdown</li>
                <li>• Allow camera access for AR view</li>
                <li>• Enable voice guidance for audio instructions</li>
                <li>• Hold phone steady while walking</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">AR Overlays:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• Blue arrows indicate waypoints</li>
                <li>• Green arrows show final destination</li>
                <li>• Red circles mark high-risk obstacles</li>
                <li>• Compass shows current heading</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Safety Features:</h4>
              <ul className="space-y-1 text-gray-700 dark:text-gray-300 text-sm">
                <li>• Real-time obstacle detection</li>
                <li>• Voice alerts for hazards</li>
                <li>• Distance measurements</li>
                <li>• Alternative route suggestions</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ARNavigation;