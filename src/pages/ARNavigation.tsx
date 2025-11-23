import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Navigation, MapPin, Volume2, Compass, AlertTriangle, Route, Camera, Settings } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

// NOTE: This file is a functional, self-contained AR Navigation component for React (TypeScript).
// It combines: camera feed, canvas AR overlays, basic obstacle detection using COCO-SSD (TensorFlow.js),
// heading from device orientation (with fallbacks), geolocation-based destination handling (mock coords),
// voice guidance (using announceText from useAccessibility), and cleanup.

interface Obstacle {
	id: string;
	type: 'person' | 'vehicle' | 'construction' | 'step' | 'curb' | 'pothole' | 'barrier' | string;
	position: { x: number; y: number; z: number };
	severity: 'low' | 'medium' | 'high';
	distance: number; // meters (estimated)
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

const MOCK_COORDS: Record<string, { lat: number; lon: number }> = {
	'Coffee Shop': { lat: 28.6139, lon: 77.2090 },
	'Library': { lat: 28.6145, lon: 77.2080 },
	'Metro Station': { lat: 28.6150, lon: 77.2070 },
	'Hospital': { lat: 28.6160, lon: 77.2060 },
	'Shopping Mall': { lat: 28.6170, lon: 77.2050 },
	'Park Entrance': { lat: 28.6180, lon: 77.2040 },
	'Bus Stop': { lat: 28.6190, lon: 77.2030 },
	'Parking Garage': { lat: 28.6200, lon: 77.2020 }
};

const ACCENT_CORAL = '#FF8A66';
const ACCENT_LIGHT_PINK = '#fbebe8';
const BG_CREAM = '#fefbf7';

const ARNavigation: React.FC = () => {
	const { announceText } = useAccessibility();
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const modelRef = useRef<any>(null); // coco-ssd model
	const streamRef = useRef<MediaStream | null>(null);
	const detectionIntervalRef = useRef<number | null>(null);

	const [isNavigating, setIsNavigating] = useState(false);
	const [destination, setDestination] = useState('');
	const [obstacles, setObstacles] = useState<Obstacle[]>([]);
	const [navigationPoints, setNavigationPoints] = useState<NavigationPoint[]>([]);
	const [currentHeading, setCurrentHeading] = useState(0);
	const [arActive, setArActive] = useState(false);
	const [voiceGuidance, setVoiceGuidance] = useState(true);
	const [obstacleAlerts, setObstacleAlerts] = useState(true);
	const [userPosition, setUserPosition] = useState<{ lat: number; lon: number } | null>(null);
	const [alertDistance, setAlertDistance] = useState<number>(20);

	const mockDestinations = Object.keys(MOCK_COORDS);

	// Utilities: bearing & distance
	const toRad = (deg: number) => deg * Math.PI / 180;
	const toDeg = (rad: number) => rad * 180 / Math.PI;

	function getBearing(lat1:number, lon1:number, lat2:number, lon2:number) {
		const dLon = toRad(lon2 - lon1);
		const y = Math.sin(dLon) * Math.cos(toRad(lat2));
		const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
		const brng = Math.atan2(y, x);
		return (toDeg(brng) + 360) % 360; // degrees
	}

	// Haversine distance (meters)
	function getDistanceMeters(lat1:number, lon1:number, lat2:number, lon2:number) {
		const R = 6371000; // m
		const dLat = toRad(lat2 - lat1);
		const dLon = toRad(lon2 - lon1);
		const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2) * Math.sin(dLon/2);
		const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
		return R * c;
	}

	// Start camera and optionally load model
	const startARCamera = useCallback(async (withModel = true) => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: 'environment' } },
				audio: false
			});

			streamRef.current = stream;
			if (videoRef.current) {
				videoRef.current.srcObject = stream;
				await videoRef.current.play();
			}

			setArActive(true);
			announceText('AR camera activated for navigation');

			// load TF model lazily
			if (withModel && !modelRef.current) {
				try {
					// dynamic imports to avoid bundling if user doesn't need detection
					// developer: ensure you have installed @tensorflow/tfjs and @tensorflow-models/coco-ssd
					// npm i @tensorflow/tfjs @tensorflow-models/coco-ssd
					// For React+Vite you may need to import like this.
					// eslint-disable-next-line @typescript-eslint/no-var-requires
					const tf = await import('@tensorflow/tfjs');
					const coco = await import('@tensorflow-models/coco-ssd');
					// ensure tf is ready
					await tf.ready();
					modelRef.current = await coco.load();
					announceText('Object detection model loaded');

					// start running detection loop
					startDetectionsLoop();
				} catch (e) {
					console.warn('Object detection model load failed', e);
					// not fatal – we still have AR navigation without object detection
				}
			}
		} catch (error) {
			console.error('Error accessing camera:', error);
			announceText('Error accessing camera. Please check permissions.');
		}
	}, [announceText]);

	const stopARCamera = useCallback(() => {
		if (streamRef.current) {
			streamRef.current.getTracks().forEach(t => t.stop());
			streamRef.current = null;
		}
		if (videoRef.current) {
			videoRef.current.pause();
			videoRef.current.srcObject = null;
		}
		setArActive(false);
		// stop detection loop
		if (detectionIntervalRef.current) {
			window.clearInterval(detectionIntervalRef.current);
			detectionIntervalRef.current = null;
		}
		announceText('AR camera deactivated');
	}, [announceText]);

	// Device heading listener
	useEffect(() => {
		const handleOrientation = (e: DeviceOrientationEvent) => {
			// alpha is rotation around z axis (compass heading) when absolute is true
			let heading = 0;
			if (typeof e.webkitCompassHeading === 'number') {
				heading = e.webkitCompassHeading; // iOS
			} else if (e.absolute === true && typeof e.alpha === 'number') {
				// Android-ish
				heading = 360 - e.alpha; // convert from device coords to compass
			} else if (typeof e.alpha === 'number') {
				// fallback
				heading = 360 - e.alpha;
			}
			setCurrentHeading(prev => {
				// smooth small updates
				const delta = Math.abs(heading - prev);
				if (delta > 180) return heading; // big jump
				return prev + (heading - prev) * 0.4;
			});
		};

		window.addEventListener('deviceorientation', handleOrientation, true);
		return () => window.removeEventListener('deviceorientation', handleOrientation as any, true);
	}, []);

	// Geolocation watcher
	useEffect(() => {
		let watcher: number | null = null;
		if ('geolocation' in navigator) {
			watcher = navigator.geolocation.watchPosition(
				pos => {
					setUserPosition({ lat: pos.coords.latitude, lon: pos.coords.longitude });
				},
				err => console.warn('Geolocation error', err),
				{ enableHighAccuracy: true, maximumAge: 2000, timeout: 5000 }
			);
		}
		return () => {
			if (watcher !== null) navigator.geolocation.clearWatch(watcher);
		};
	}, []);

	// Start navigation: compute simple straight-line waypoints
	const startNavigation = useCallback((dest: string) => {
		if (!dest) return;
		setDestination(dest);
		setIsNavigating(true);
		setObstacles([]);

		const destCoord = MOCK_COORDS[dest];

		if (userPosition && destCoord) {
			const totalDist = getDistanceMeters(userPosition.lat, userPosition.lon, destCoord.lat, destCoord.lon);
			// create 3 waypoints + destination
			const waypoints: NavigationPoint[] = [];
			for (let i = 1; i <= 3; i++) {
				const frac = i / 4;
				const lat = userPosition.lat + (destCoord.lat - userPosition.lat) * frac;
				const lon = userPosition.lon + (destCoord.lon - userPosition.lon) * frac;
				const dist = getDistanceMeters(lat, lon, destCoord.lat, destCoord.lon);
				const dir = getBearing(lat, lon, destCoord.lat, destCoord.lon);
				waypoints.push({ id: `wp-${i}`, name: `Waypoint ${i}`, type: 'waypoint', position: { x: 0, y: 0 }, distance: Math.round(dist), direction: Math.round(dir) });
			}

			const destPoint: NavigationPoint = {
				id: 'dest', name: dest, type: 'destination', position: { x: 0, y: 0 }, distance: Math.round(totalDist), direction: Math.round(getBearing(userPosition.lat, userPosition.lon, destCoord.lat, destCoord.lon))
			};

			setNavigationPoints([...waypoints, destPoint]);
			announceText(`Navigation started to ${dest}. ${Math.round(totalDist)} meters away.`);
		} else {
			// If we don't have user coords, still start simulated route
			setNavigationPoints([
				{ id: '1', name: 'Turn right', type: 'waypoint', position: { x: 50, y: 100 }, distance: 50, direction: 90 },
				{ id: '2', name: dest, type: 'destination', position: { x: 200, y: 200 }, distance: 150, direction: 45 }
			]);
			announceText(`Navigation started to ${dest}. AR guidance is now active.`);
		}

		// start camera if not active
		if (!arActive) startARCamera();
	}, [announceText, arActive, startARCamera, userPosition]);

	const stopNavigation = useCallback(() => {
		setIsNavigating(false);
		setDestination('');
		setObstacles([]);
		setNavigationPoints([]);
		announceText('Navigation stopped');
		// optionally stop camera
		stopARCamera();
	}, [announceText, stopARCamera]);

	// Detection loop using model (approx every 700ms)
	const startDetectionsLoop = useCallback(() => {
		if (!modelRef.current || !videoRef.current) return;
		if (detectionIntervalRef.current) window.clearInterval(detectionIntervalRef.current);

		detectionIntervalRef.current = window.setInterval(async () => {
			if (!modelRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
			try {
				const predictions = await modelRef.current.detect(videoRef.current, 5);
				const newObstacles: Obstacle[] = predictions.map((p: any, i:number) => {
					// estimate distance from bbox area (very rough)
					const bbox = p.bbox; // [x,y,w,h]
					const area = bbox[2] * bbox[3];
					// heuristic: larger area => closer
					const estimatedDistance = Math.max(1, Math.round(10000 / (area + 1)));
					const severity = estimatedDistance < 10 ? 'high' : estimatedDistance < 30 ? 'medium' : 'low';
					return {
						id: `det-${i}-${p.class}`,
						type: (p.class === 'person' ? 'person' : p.class === 'car' || p.class === 'truck' ? 'vehicle' : p.class),
						position: { x: bbox[0], y: bbox[1], z: 0 },
						severity: severity as 'low' | 'medium' | 'high',
						distance: estimatedDistance,
						description: `${p.class} detected`
					} as Obstacle;
				});

				// merge with existing obstacles (keep unique ids)
				setObstacles(prev => {
					const map = new Map<string, Obstacle>();
					newObstacles.forEach(o => map.set(o.id, o));
					prev.forEach(o => map.set(o.id, o));
					const arr = Array.from(map.values()).slice(0, 8);
					return arr;
				});

			} catch (e) {
				console.warn('Detection error', e);
			}
		}, 700);
	}, []);

	// Voice alerts when obstacles are close
	useEffect(() => {
		if (voiceGuidance && obstacleAlerts && obstacles.length > 0) {
			const close = obstacles.find(o => o.severity === 'high' && o.distance <= alertDistance);
			if (close) {
				announceText(`Warning: ${close.description} ${close.distance} meters ahead`);
			}
		}
	}, [obstacles, voiceGuidance, obstacleAlerts, announceText, alertDistance]);

	// Draw AR overlays on canvas
	const drawAROverlays = useCallback(() => {
		const canvas = canvasRef.current;
		const video = videoRef.current;
		if (!canvas || !video) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		// match canvas size to video
		if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
			canvas.width = video.videoWidth || 640;
			canvas.height = video.videoHeight || 480;
		}

		ctx.clearRect(0, 0, canvas.width, canvas.height);

		// Draw navigation points as arrows relative to heading
		navigationPoints.forEach(point => {
			const centerX = canvas.width / 2;
			const centerY = canvas.height / 2;
			const angleRad = (point.direction - currentHeading) * Math.PI / 180;
			const arrowX = centerX + Math.cos(angleRad) * Math.min(canvas.width, canvas.height) * 0.28;
			const arrowY = centerY + Math.sin(angleRad) * Math.min(canvas.width, canvas.height) * 0.28;

			// Use ACCENT_CORAL for Destination, a different color (e.g., a neutral blue/purple) for waypoints
			ctx.fillStyle = point.type === 'destination' ? ACCENT_CORAL : '#6366F1'; 
			ctx.beginPath();
			ctx.moveTo(arrowX, arrowY - 20);
			ctx.lineTo(arrowX + 14, arrowY + 10);
			ctx.lineTo(arrowX - 14, arrowY + 10);
			ctx.closePath();
			ctx.fill();

			ctx.fillStyle = 'white';
			ctx.font = '18px system-ui';
			ctx.fillText(`${point.name} (${point.distance}m)`, arrowX - 40, arrowY + 36);
		});

		// Draw obstacles (from detection)
		obstacles.forEach(ob => {
			// map bounding box position if available
			const x = ob.position.x || canvas.width / 2;
			const y = ob.position.y || canvas.height / 2;
			// Keep Red/Yellow/Green for high/medium/low severity
			const color = ob.severity === 'high' ? '#EF4444' : ob.severity === 'medium' ? '#F59E0B' : '#10B981';

			ctx.fillStyle = color + '66';
			ctx.strokeStyle = color;
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(x + 20, y + 20, 28, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();

			ctx.fillStyle = 'white';
			ctx.font = '14px system-ui';
			ctx.fillText(`⚠️`, x + 10, y + 28);

			ctx.fillStyle = 'white';
			ctx.font = '12px system-ui';
			ctx.fillText(`${ob.distance}m`, x + 10, y + 52);
		});

		// Compass
		const compassX = canvas.width - 80;
		const compassY = 80;
		const compassRadius = 40;
		ctx.strokeStyle = '#6B7280';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(compassX, compassY, compassRadius, 0, Math.PI * 2);
		ctx.stroke();

		const northAngle = -currentHeading * Math.PI / 180 - Math.PI / 2;
		const northX = compassX + Math.cos(northAngle) * (compassRadius - 10);
		const northY = compassY + Math.sin(northAngle) * (compassRadius - 10);
		ctx.fillStyle = '#EF4444';
		ctx.font = '16px system-ui';
		ctx.fillText('N', northX - 8, northY + 5);

	}, [navigationPoints, obstacles, currentHeading]);

	// Animation loop for overlays
	useEffect(() => {
		let raf = 0;
		const loop = () => {
			drawAROverlays();
			raf = requestAnimationFrame(loop);
		};
		if (arActive && isNavigating) {
			raf = requestAnimationFrame(loop);
		}
		return () => cancelAnimationFrame(raf);
	}, [arActive, isNavigating, drawAROverlays]);

	// Clean up on unmount
	useEffect(() => {
		return () => {
			stopARCamera();
			if (detectionIntervalRef.current) window.clearInterval(detectionIntervalRef.current);
			modelRef.current = null;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const getSeverityColor = (severity: string) => {
		switch (severity) {
			case 'high': return 'text-red-600 bg-red-100'; // Keep standard red for high alert
			case 'medium': return 'text-yellow-600 bg-yellow-100'; // Keep standard yellow for medium alert
			case 'low': return 'text-green-600 bg-green-100'; // Keep standard green for low alert
			default: return 'text-gray-600 bg-gray-100';
		}
	};

	return (
		// Primary Background change
		<div className="min-h-screen py-8" style={{ backgroundColor: BG_CREAM }}>
			<div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="text-center mb-8">
					<h1 className="text-4xl font-bold text-gray-900 mb-4">AR Navigation Assistant</h1>
					<p className="text-xl text-gray-600 max-w-3xl mx-auto">Accessibility-focused navigation with AR overlays and obstacle detection</p>
				</div>

				<div className="grid lg:grid-cols-3 gap-8">
					<div className="lg:col-span-2 space-y-6">
						{/* AR Navigation View Box */}
						<div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
							<div className="p-6 border-b border-gray-200 flex items-center justify-between">
								<div className="flex items-center gap-2">
									<Camera className="w-6 h-6 text-gray-700" />
									<h2 className="text-2xl font-bold text-gray-900">AR Navigation View</h2>
								</div>
								<div className="flex gap-2">
									{/* Voice Toggle: Use Accent Coral for active state */}
									<button onClick={() => setVoiceGuidance(v => !v)} aria-label="toggle voice" className={`p-2 rounded-lg transition-colors duration-150 ${voiceGuidance ? 'text-white' : 'bg-gray-200'}`} style={{ backgroundColor: voiceGuidance ? ACCENT_CORAL : undefined }}>
										<Volume2 className="w-4 h-4" />
									</button>
									{/* Alert Toggle: Use Accent Coral for active state */}
									<button onClick={() => setObstacleAlerts(v => !v)} aria-label="toggle alerts" className={`p-2 rounded-lg transition-colors duration-150 ${obstacleAlerts ? 'text-white' : 'bg-gray-200'}`} style={{ backgroundColor: obstacleAlerts ? ACCENT_CORAL : undefined }}>
										<AlertTriangle className="w-4 h-4" />
									</button>
								</div>
							</div>

							<div className="relative">
								<video ref={videoRef} autoPlay muted playsInline className="w-full h-80 object-cover bg-gray-900" onLoadedData={() => {
									if (canvasRef.current && videoRef.current) {
										canvasRef.current.width = videoRef.current.videoWidth || 640;
										canvasRef.current.height = videoRef.current.videoHeight || 480;
									}
								}} />

								<canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" width={640} height={480} />

								{!arActive && (
									<div className="absolute inset-0 bg-gray-800 flex flex-col items-center justify-center text-white">
										<Camera className="w-16 h-16 mb-4 text-gray-400" />
										<p className="text-center mb-4">AR Camera is off<br /><span className="text-sm text-gray-300">Start navigation to activate AR view</span></p>
										{/* Activate AR Camera button: Use Accent Coral */}
										<button onClick={() => startARCamera(true)} className="px-4 py-2 text-white rounded-lg font-semibold transition-colors duration-150" style={{ backgroundColor: ACCENT_CORAL }}>Activate AR Camera</button>
									</div>
								)}

								{isNavigating && (
		
									<div className="absolute top-4 left-4 text-white px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-2" style={{ backgroundColor: ACCENT_CORAL }}>
										<div className="w-2 h-2 bg-white rounded-full animate-pulse" />
										Navigating to {destination}
									</div>
								)}
							</div>

							{/* Navigation Controls */}
							<div className="p-6 bg-white border-t border-gray-100">
								<div className="flex flex-wrap gap-3 justify-center">
									{!isNavigating ? (
										<div className="flex gap-3">
											<select value={destination} onChange={(e) => setDestination(e.target.value)} className="px-4 py-2 border rounded-lg bg-white">
												<option value="">Select destination</option>
												{mockDestinations.map(dest => <option key={dest} value={dest}>{dest}</option>)}
											</select>
											{/* Start Navigation button: Use Accent Coral */}
											<button onClick={() => destination && startNavigation(destination)} disabled={!destination} className="px-6 py-2 disabled:bg-gray-400 text-white rounded-lg font-semibold transition-colors duration-150" style={{ backgroundColor: ACCENT_CORAL }}>
												<Navigation className="w-4 h-4 inline" /> Start Navigation
											</button>
										</div>
									) : (
										<div className="flex gap-3">
											{/* Stop Navigation button: Use Red */}
											<button onClick={stopNavigation} className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold">Stop Navigation</button>
											{/* Toggle Obstacle Detection button: Use light background/gray border */}
											<button onClick={() => { if (modelRef.current) { modelRef.current = null; announceText('Object detection disabled'); } else startARCamera(true); }} className="px-4 py-2 bg-gray-100 rounded-lg border border-gray-300">Toggle Obstacle Detection</button>
										</div>
									)}
								</div>
							</div>
						</div>

						{/* Route Information Box */}
						{isNavigating && (
							<div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
								<h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2"><Route className="w-5 h-5 text-gray-700" /> Route Information</h3>

								<div className="grid md:grid-cols-2 gap-6">
									<div>
										<h4 className="font-semibold text-gray-900 mb-3">Navigation Points</h4>
										<div className="space-y-2">
											{navigationPoints.map(point => (
												<div key={point.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
													<div className="flex items-center gap-2">
														{/* Destination MapPin: Use Accent Coral. Waypoint MapPin: Use a neutral blue/purple */}
														<MapPin className={`w-4 h-4 ${point.type === 'destination' ? 'text-coral-500' : 'text-indigo-500'}`} style={{ color: point.type === 'destination' ? ACCENT_CORAL : '#6366F1' }} />
														<span className="font-medium text-gray-900">{point.name}</span>
													</div>
													<span className="text-sm text-gray-600">{point.distance}m</span>
												</div>
											))}
										</div>
									</div>

									<div>
										<h4 className="font-semibold text-gray-900 mb-3">Current Heading</h4>
										<div className="text-center">
											{/* Heading text: Use Accent Coral */}
											<div className="text-3xl font-bold mb-2" style={{ color: ACCENT_CORAL }}>{Math.round(currentHeading)}°</div>
											<div className="flex items-center justify-center gap-2">
												<Compass className="w-5 h-5 text-gray-600" />
												<span className="text-gray-600">{currentHeading >= 337.5 || currentHeading < 22.5 ? 'North' : currentHeading >= 22.5 && currentHeading < 67.5 ? 'Northeast' : currentHeading >= 67.5 && currentHeading < 112.5 ? 'East' : currentHeading >= 112.5 && currentHeading < 157.5 ? 'Southeast' : currentHeading >= 157.5 && currentHeading < 202.5 ? 'South' : currentHeading >= 202.5 && currentHeading < 247.5 ? 'Southwest' : currentHeading >= 247.5 && currentHeading < 292.5 ? 'West' : 'Northwest'}</span>
											</div>
										</div>
									</div>
								</div>
							</div>
						)}
					</div>

					<div className="space-y-6">
						{/* Obstacle Detection Box */}
						<div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
							<h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-gray-700" /> Obstacle Detection</h3>

							<div className="space-y-3">
								{obstacles.length > 0 ? (
									obstacles.map(obstacle => (
										<div key={obstacle.id} className="bg-gray-50 rounded-lg p-4">
											<div className="flex items-start justify-between mb-2">
												<div className="flex items-center gap-2">
													<span className="text-lg">{obstacle.type === 'construction' ? '🚧' : obstacle.type === 'step' ? '🪜' : obstacle.type === 'person' ? '🚶' : obstacle.type === 'vehicle' ? '🚗' : obstacle.type === 'curb' ? '🛤️' : obstacle.type === 'pothole' ? '⚫' : '🚫'}</span>
													<span className="font-medium text-gray-900 capitalize">{obstacle.type}</span>
												</div>
												<span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(obstacle.severity)}`}>{obstacle.severity}</span>
											</div>
											<p className="text-sm text-gray-600 mb-2">{obstacle.description}</p>
											<div className="flex items-center justify-between">
												{/* Distance text: Use Accent Coral */}
												<span className="text-sm font-medium" style={{ color: ACCENT_CORAL }}>{obstacle.distance}m away</span>
												{/* Announce button: Use Accent Coral */}
												<button onClick={() => announceText(`${obstacle.description} at ${obstacle.distance} meters`)} className="p-1 rounded" style={{ color: ACCENT_CORAL }} aria-label="Announce obstacle details"><Volume2 className="w-4 h-4" /></button>
											</div>
										</div>
									))
								) : (
									<div className="text-center text-gray-500 py-4">No obstacles detected</div>
								)}
							</div>
						</div>

						{/* Navigation Settings Box */}
						<div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
							<h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2"><Settings className="w-5 h-5 text-gray-700" /> Navigation Settings</h3>

							<div className="space-y-4">
								<label className="flex items-center justify-between">
									<span className="text-gray-700">Voice Guidance</span>
									{/* Checkbox color: Use Accent Coral */}
									<input type="checkbox" checked={voiceGuidance} onChange={(e) => setVoiceGuidance(e.target.checked)} className="w-5 h-5 rounded" style={{ accentColor: ACCENT_CORAL }} />
								</label>

								<label className="flex items-center justify-between">
									<span className="text-gray-700">Obstacle Alerts</span>
									{/* Checkbox color: Use Accent Coral */}
									<input type="checkbox" checked={obstacleAlerts} onChange={(e) => setObstacleAlerts(e.target.checked)} className="w-5 h-5 rounded" style={{ accentColor: ACCENT_CORAL }} />
								</label>

								<div>
									<label className="block text-sm font-medium text-gray-700 mb-2">Alert Distance</label>
									<select value={String(alertDistance)} onChange={(e) => setAlertDistance(Number(e.target.value))} className="w-full p-2 border rounded-lg bg-white">
										<option value="10">10 meters</option>
										<option value="20">20 meters</option>
										<option value="30">30 meters</option>
										<option value="50">50 meters</option>
									</select>
								</div>
							</div>
						</div>

						{/* Nearby Landmarks Box */}
						<div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
							<h3 className="text-xl font-bold text-gray-900 mb-4">Nearby Landmarks</h3>

							<div className="space-y-2">
								{[{ name: 'Central Park', distance: 50, type: 'park' }, { name: 'Metro Station', distance: 120, type: 'transport' }, { name: 'Hospital', distance: 200, type: 'medical' }, { name: 'Shopping Center', distance: 300, type: 'retail' }].map((landmark, index) => (
									<div key={index} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
										<div className="flex items-center gap-2">
											<span className="text-lg">{landmark.type === 'park' ? '🌳' : landmark.type === 'transport' ? '🚇' : landmark.type === 'medical' ? '🏥' : '🛍️'}</span>
											<span className="font-medium text-gray-900">{landmark.name}</span>
										</div>
										<span className="text-sm text-gray-600">{landmark.distance}m</span>
									</div>
								))}
							</div>
						</div>
					</div>
				</div>

				{/* AR Navigation Guide Footer */}
				<div className="mt-8 rounded-2xl p-6 border border-gray-100" style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
					<h3 className="text-xl font-bold text-gray-900 mb-4">AR Navigation Guide</h3>
					<div className="grid md:grid-cols-3 gap-6">
						<div>
							<h4 className="font-semibold text-gray-900 mb-2">Getting Started:</h4>
							<ul className="space-y-1 text-gray-700 text-sm">
								<li>• Select your destination from the dropdown</li>
								<li>• Allow camera access for AR view</li>
								<li>• Enable voice guidance for audio instructions</li>
								<li>• Hold phone steady while walking</li>
							</ul>
						</div>
						<div>
							<h4 className="font-semibold text-gray-900 mb-2">AR Overlays:</h4>
							<ul className="space-y-1 text-gray-700 text-sm">
								<li style={{ color: '#6366F1' }}>• Blue arrows indicate waypoints</li>
								<li style={{ color: ACCENT_CORAL }}>• Coral arrows show final destination</li>
								<li>• Red circles mark high-risk obstacles</li>
								<li>• Compass shows current heading</li>
							</ul>
						</div>
						<div>
							<h4 className="font-semibold text-gray-900 mb-2">Safety Features:</h4>
							<ul className="space-y-1 text-gray-700 text-sm">
								<li>• Real-time obstacle detection (optional, requires model)</li>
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