import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
	MessageCircle, Eye, Brain, Navigation, 
	Zap, Shield, Globe, Accessibility, 
	Volume2, Camera, BookOpen, Heart,
	ArrowRight, CheckCircle, Star
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

const ACCENT_CORAL = '#FF8A66';
const ACCENT_LIGHT_PINK = '#fbebe8';
const BG_CREAM = '#fefbf7';
const ACCENT_BLUE = '#6366F1'; // Neutral secondary accent for contrast

const Features = () => {
	const { announceText } = useAccessibility();

	useEffect(() => {
		announceText('Features page loaded. Discover all the accessibility features available in InAble.');
	}, [announceText]);

	// Update Gradients to use the ACCENT_CORAL primarily
	const mainFeatures = [
		{
			icon: MessageCircle,
			title: 'AI Sign Language Translator',
			description: 'Revolutionary real-time gesture-to-speech translation with multi-language support',
			features: [
				'Real-time gesture recognition with 95%+ accuracy',
				'Support for ASL, BSL, and 15+ sign languages',
				'Voice synthesis in 50+ languages',
				'Offline functionality for privacy',
				'Customizable gesture sensitivity',
				'Learning mode for gesture improvement'
			],
			href: '/sign-language',
			// Updated gradient: Accent Blue to Accent Coral
			gradient: 'from-indigo-500 to-amber-400', 
			demo: 'Try Live Demo'
		},
		{
			icon: Eye,
			title: 'Offline Voice Assistant',
			description: 'Complete AI assistant with OCR, object detection, and intelligent voice commands',
			features: [
				'Advanced OCR text reading from any image',
				'Real-time object detection and description',
				'Scene understanding and navigation help',
				'Voice-only interaction design',
				'Completely offline for privacy',
				'Smart context-aware responses'
			],
			href: '/voice-assistant',
			// Updated gradient: Accent Purple to Accent Coral
			gradient: 'from-pink-500 to-red-400', 
			demo: 'Experience Assistant'
		},
		{
			icon: Brain,
			title: 'Adaptive Learning Interface',
			description: 'Personalized learning experience that adapts to neurodivergent users',
			features: [
				'Adaptive difficulty based on performance',
				'Multiple learning style support',
				'Progress tracking and analytics',
				'Customizable interface preferences',
				'Gamified learning experience',
				'Accessibility-first design'
			],
			href: '/learning',
			// Updated gradient: Accent Green to Accent Coral
			gradient: 'from-green-500 to-yellow-500', 
			demo: 'Start Learning'
		},
		{
			icon: Navigation,
			title: 'AR Navigation Assistant',
			description: 'Accessibility-focused navigation with AR overlays and obstacle detection',
			features: [
				'Real-time AR navigation overlays',
				'Advanced obstacle detection',
				'Voice-guided turn-by-turn directions',
				'Accessibility-aware routing',
				'Landmark recognition and description',
				'Emergency location sharing'
			],
			href: '/ar-navigation',
			// Updated gradient: Accent Coral primary
			gradient: 'from-orange-500 to-amber-500', 
			demo: 'Navigate Now'
		}
	];

	const additionalFeatures = [
		{
			icon: Zap,
			title: 'Lightning Fast Performance',
			description: 'Optimized for speed with sub-second response times'
		},
		{
			icon: Shield,
			title: 'Privacy First Architecture',
			description: 'All processing happens locally - your data stays private'
		},
		{
			icon: Globe,
			title: 'Universal Language Support',
			description: 'Works with 50+ languages and regional dialects'
		},
		{
			icon: Accessibility,
			title: 'WCAG 2.1 Compliant',
			description: 'Meets highest accessibility standards and guidelines'
		},
		{
			icon: Volume2,
			title: 'Advanced Audio Engine',
			description: 'High-quality speech synthesis and recognition'
		},
		{
			icon: Camera,
			title: 'Computer Vision AI',
			description: 'State-of-the-art visual processing and recognition'
		}
	];

	const testimonials = [
		{
			name: 'Aisha Khan',
			role: 'Deaf Community Advocate',
			quote: 'InAble has transformed how I communicate with hearing colleagues. The sign language translator is incredibly accurate and has given me confidence in professional settings.',
			rating: 5
		},
		{
			name: 'Komal Jha',
			role: 'Visually Impaired Student',
			quote: 'The voice assistant helps me navigate campus and read textbooks effortlessly. It\'s like having a personal guide that never gets tired.',
			rating: 5
		},
		{
			name: 'Dr. Suresh Patil',
			role: 'Accessibility Researcher',
			quote: 'The adaptive learning interface is groundbreaking. It truly understands and adapts to different cognitive needs. This is the future of inclusive education.',
			rating: 5
		}
	];

	const stats = [
		{ value: '1M+', label: 'Users Worldwide' },
		{ value: '50+', label: 'Languages Supported' },
		{ value: '99.9%', label: 'Uptime Guarantee' },
		{ value: '4.9/5', label: 'User Satisfaction' }
	];

	return (
		// Primary background change
		<div className="min-h-screen" style={{ backgroundColor: BG_CREAM }}>
			{/* Hero Section */}
			<section className="relative py-20 overflow-hidden" style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
				<div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
					<h1 className="text-5xl font-bold text-gray-900 mb-6">
						Comprehensive Accessibility Features
					</h1>
					<p className="text-xl text-gray-600 max-w-3xl mx-auto mb-8">
						Discover the complete suite of AI-powered accessibility tools designed to empower 
						independence and enhance quality of life for people with disabilities.
					</p>
				</div>
			</section>

			{/* Stats Section */}
			<section className="py-16 bg-white shadow-inner">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
						{stats.map((stat, index) => (
							<div key={stat.label} className="space-y-2">
								{/* Stat values using Accent Coral */}
								<div className="text-4xl font-bold bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(to right, ${ACCENT_CORAL}, #E84D2B)` }}>
									{stat.value}
								</div>
								<div className="text-gray-600 font-medium">
									{stat.label}
								</div>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* Main Features */}
			<section className="py-20">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-16">
						<h2 className="text-4xl font-bold text-gray-900 mb-4">
							Core Accessibility Solutions
						</h2>
						<p className="text-xl text-gray-600">
							Each feature is crafted with accessibility-first design principles
						</p>
					</div>

					<div className="space-y-20">
						{mainFeatures.map((feature, index) => {
							const Icon = feature.icon;
							const isEven = index % 2 === 0;
							
							return (
								<div key={feature.title} className={`flex flex-col ${isEven ? 'lg:flex-row' : 'lg:flex-row-reverse'} gap-12 items-center`}>
									{/* Content */}
									<div className="flex-1 space-y-6">
										{/* Icon background using Accent Coral */}
										<div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ backgroundImage: `linear-gradient(to right, ${ACCENT_CORAL}, #E84D2B)` }}>
											<Icon className="w-8 h-8 text-white" />
										</div>
										
										<div>
											<h3 className="text-3xl font-bold text-gray-900 mb-4">
												{feature.title}
											</h3>
											<p className="text-xl text-gray-600 mb-6">
												{feature.description}
											</p>
										</div>

										<div className="space-y-3">
											{feature.features.map((item, itemIndex) => (
												<div key={itemIndex} className="flex items-center gap-3">
													{/* Checkmark color: Use a distinct green/blue or the Accent Coral */}
													<CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
													<span className="text-gray-700">{item}</span>
												</div>
											))}
										</div>

										<Link
											to={feature.href}
											// CTA button using Accent Coral
											className={`inline-flex items-center gap-2 px-8 py-4 text-white rounded-xl font-semibold text-lg shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-opacity-50`}
											style={{ backgroundImage: `linear-gradient(to right, ${ACCENT_CORAL}, #E84D2B)`, boxShadow: `0 10px 15px -3px rgba(255, 138, 102, 0.5), 0 4px 6px -2px rgba(255, 138, 102, 0.05)` }}
											onClick={() => announceText(`Opening ${feature.title}`)}
										>
											{feature.demo}
											<ArrowRight className="w-5 h-5" />
										</Link>
									</div>

									{/* Visual */}
									<div className="flex-1">
										{/* Visual card using Accent Light Pink background and Coral gradient */}
										<div className={`rounded-2xl p-8 text-white`} style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
											<div className="rounded-xl p-8 text-center" style={{ backgroundImage: `linear-gradient(135deg, ${ACCENT_CORAL} 0%, #E84D2B 100%)` }}>
												<Icon className="w-24 h-24 mx-auto mb-4 opacity-80" />
												<h4 className="text-2xl font-bold mb-2">{feature.title}</h4>
												<p className="opacity-90">Interactive demo available</p>
											</div>
										</div>
									</div>
								</div>
							);
						})}
					</div>
				</div>
			</section>

			{/* Additional Features */}
			<section className="py-20" style={{ backgroundColor: ACCENT_LIGHT_PINK }}>
				<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-16">
						<h2 className="text-4xl font-bold text-gray-900 mb-4">
							Additional Features & Benefits
						</h2>
						<p className="text-xl text-gray-600">
							Built on a foundation of cutting-edge technology and accessibility expertise
						</p>
					</div>

					<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
						{additionalFeatures.map((feature, index) => {
							const Icon = feature.icon;
							return (
								<div key={feature.title} className="bg-white rounded-2xl p-6 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 border border-gray-100">
									{/* Icon background using Accent Coral */}
									<div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6" style={{ backgroundImage: `linear-gradient(to right, ${ACCENT_CORAL}, #E84D2B)` }}>
										<Icon className="w-6 h-6 text-white" />
									</div>
									<h3 className="text-xl font-bold text-gray-900 mb-3">
										{feature.title}
									</h3>
									<p className="text-gray-600">
										{feature.description}
									</p>
								</div>
							);
						})}
					</div>
				</div>
			</section>

			{/* Testimonials */}
			<section className="py-20">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="text-center mb-16">
						<h2 className="text-4xl font-bold text-gray-900 mb-4">
							What Our Users Say
						</h2>
						<p className="text-xl text-gray-600">
							Real stories from real people whose lives have been transformed
						</p>
					</div>

					<div className="grid lg:grid-cols-3 gap-8">
						{testimonials.map((testimonial, index) => (
							<div key={testimonial.name} className="bg-white rounded-2xl p-8 shadow-xl border border-gray-100">
								<div className="flex items-center gap-1 mb-4">
									{/* Star fill color remains yellow for testimonials */}
									{[...Array(testimonial.rating)].map((_, i) => (
										<Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
									))}
								</div>
								<blockquote className="text-gray-700 mb-6 italic">
									"{testimonial.quote}"
								</blockquote>
								<div>
									<div className="font-semibold text-gray-900">
										{testimonial.name}
									</div>
									<div className="text-gray-600 text-sm">
										{testimonial.role}
									</div>
								</div>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* CTA Section */}
			<section className="py-20" style={{ backgroundImage: `linear-gradient(to right, ${ACCENT_CORAL}, #E84D2B)` }}>
				<div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
					<h2 className="text-4xl font-bold mb-6">
						Ready to Experience True Accessibility?
					</h2>
					<p className="text-xl mb-8 opacity-90">
						Join the accessibility revolution and discover independence like never before
					</p>
					<div className="flex flex-col sm:flex-row gap-4 justify-center">
						<Link
							to="/sign-language"
							// Primary CTA: White background, text is Accent Coral
							className="px-8 py-4 bg-white rounded-xl font-semibold text-lg hover:bg-gray-100 transition-all focus:outline-none focus:ring-4 focus:ring-white/50"
							style={{ color: ACCENT_CORAL }}
							onClick={() => announceText('Starting with Sign Language Translator')}
						>
							Try Sign Language Translator
						</Link>
						<Link
							to="/voice-assistant"
							// Secondary CTA: Coral border, white text, hover state flips colors
							className="px-8 py-4 border-2 text-white rounded-xl font-semibold text-lg transition-all focus:outline-none focus:ring-4 focus:ring-white/50 hover:bg-white"
							style={{ borderColor: 'white', backgroundColor: 'transparent' }}
							onClick={() => announceText('Starting with Voice Assistant')}
						>
							Experience Voice Assistant
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
};

export default Features;