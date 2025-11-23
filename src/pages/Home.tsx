import React, { useEffect } from 'react';
// We are using the NavLink custom component (which uses <a> tags) instead of Link 
// to avoid the router context dependency error.
import { ArrowRight, MessageCircle, Eye, Brain, Navigation, Zap, Shield, Globe, Heart } from 'lucide-react';

// Mock useAccessibility function since external context is not available
const useAccessibilityMock = () => ({
	announceText: (text) => console.log('Announce:', text),
});

// Navigation helper component to replace react-router-dom/Link
const NavLink = ({ to, children, className, onClick }) => {
	const handleNavigation = (e) => {
		e.preventDefault(); 
		console.log(`Navigating to: ${to}`);
		if (onClick) onClick();
	};
	return (
		<a 
			href={to} 
			className={className} 
			onClick={handleNavigation}
		>
			{children}
		</a>
	);
};

const Home = () => {
	// Use the mock hook
	const { announceText } = useAccessibilityMock();

	useEffect(() => {
		// WCAG: Screen reader announcement on page load (3.2.3 Consistent Navigation)
		announceText('Welcome to InAble, your comprehensive accessibility platform');
	}, [announceText]);

	// --- Data Definitions (Functionality Unchanged) ---
	const features = [
		{
			icon: MessageCircle,
			title: 'Sign Language Translator',
			description: 'Real-time gesture-to-speech translation with multi-language support',
			href: '/sign-language',
		},
		{
			icon: Eye,
			title: 'Voice Assistant',
			description: 'Offline AI assistant with OCR, object detection, and voice commands',
			href: '/voice-assistant',
		},
		{
			icon: Brain,
			title: 'Adaptive Learning',
			description: 'Personalized learning experience for neurodivergent users',
			href: '/learning',
		},
		{
			icon: Navigation,
			title: 'AR Navigation',
			description: 'Accessibility-focused navigation with AR overlays',
			href: '/ar-navigation',
		}
	];

	const stats = [
		{ value: '1M+', label: 'Users Empowered' },
		{ value: '50+', label: 'Languages Supported' },
		{ value: '99.9%', label: 'Accuracy Rate' },
		{ value: '24/7', label: 'Offline Available' }
	];

	// --- Pure CSS Styling ---
	const styles = `
		:root {
			--bg-light: #FFFBF7;
			--bg-accent: #FFECEC;
			--text-dark: #3A2E2F;
			--cta-primary: #FF885E;
			--cta-outline: #FFB89E;
			--shadow-color: rgba(255, 136, 94, 0.4); /* Based on cta-primary */
		}

		.app-wrapper {
			min-height: 100vh;
			padding: 16px; /* p-4 */
			background-color: var(--bg-accent);
			font-family: serif; /* font-serif */
			box-sizing: border-box;
		}

		@media (min-width: 640px) {
				.app-wrapper {
					padding: 32px; /* sm:p-8 */
				}
		}

		.page-container {
			min-height: calc(100vh - 32px);
			background-color: var(--bg-light);
			border-radius: 24px; /* rounded-3xl */
			box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05); /* shadow-xl */
			overflow: hidden;
			color: var(--text-dark);
			margin: 0 auto;
			max-width: 1400px;
		}

		@media (min-width: 640px) {
				.page-container {
					min-height: calc(100vh - 64px);
				}
		}

		/* Header/Navigation */
		.header {
			padding: 24px;
			display: flex;
			justify-content: center; /* Center content horizontally */
			align-items: center;
			max-width: 1280px;
			margin: 0 auto;
		}

		@media (min-width: 640px) {
				.header {
					/* Keeping it centered even on larger screens since nav links are removed */
					justify-content: center; 
				}
		}

		/* Navigation links removed */
		.nav-links {
			display: none;
		}

		.logo {
			display: flex;
			align-items: center;
			gap: 0.5rem; /* space-x-2 */
			font-size: 1.25rem; /* text-xl */
			font-weight: 900; /* font-black */
		}

		.logo .icon {
				color: var(--cta-primary);
				fill: var(--cta-primary);
				width: 1.5rem;
				height: 1.5rem;
		}

		/* Main Content */
		.main-content {
			max-width: 64rem; /* max-w-4xl */
			margin: 0 auto;
			padding: 0 1rem;
			text-align: center;
			padding-top: 4rem;
			padding-bottom: 2.5rem;
		}

		/* Hero Section */
		.hero-heading {
			font-size: 2.25rem; /* text-4xl */
			font-weight: 800; /* font-extrabold */
			margin-bottom: 1rem;
			letter-spacing: -0.025em; /* tracking-tight */
			color: var(--text-dark);
		}
		@media (min-width: 640px) {
				.hero-heading {
					font-size: 3rem; /* sm:text-5xl */
				}
		}

		.hero-description {
			font-size: 1.125rem; /* text-lg */
			color: var(--text-dark);
			margin-bottom: 2.5rem;
			max-width: 32rem; /* max-w-2xl */
			margin-left: auto;
			margin-right: auto;
			line-height: 1.625; /* leading-relaxed */
		}
		@media (min-width: 640px) {
				.hero-description {
					font-size: 1.25rem; /* sm:text-xl */
				}
		}

		.cta-group {
			display: flex;
			flex-direction: column;
			gap: 1rem;
			justify-content: center;
			align-items: center;
		}
		@media (min-width: 640px) {
				.cta-group {
					flex-direction: row;
				}
		}

		/* CTA Buttons */
		.cta-button {
			padding: 0.75rem 2rem; /* py-3 px-8 */
			border-radius: 0.75rem; /* rounded-xl */
			font-weight: 700; /* font-bold */
			font-size: 1.125rem; /* text-lg */
			transition: all 0.3s ease-in-out;
			display: flex;
			align-items: center;
			gap: 0.5rem;
			text-decoration: none;
			box-shadow: 0 10px 15px -3px var(--shadow-color);
			outline: none;
		}
		.cta-button:focus {
				box-shadow: 0 0 0 4px var(--cta-primary), 0 0 0 8px var(--bg-light); /* focus ring */
		}
		.cta-button .arrow {
				width: 1.25rem;
				height: 1.25rem;
				transition: transform 0.3s;
		}
		.cta-button:hover .arrow {
				transform: translateX(4px);
		}
		.cta-button:hover {
				box-shadow: 0 20px 25px -5px var(--shadow-color);
				transform: scale(1.03);
		}

		/* Primary Button */
		.cta-primary {
			background-color: var(--cta-primary);
			color: white;
			border: none;
		}

		/* Stats and Features Container */
		.content-area {
			margin-top: 5rem;
			gap: 4rem; /* space-y-16 */
			display: flex;
			flex-direction: column;
		}

		/* Stats Section */
		.stats-grid {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem;
			max-width: 42rem;
			margin: 0 auto;
		}
		@media (min-width: 1024px) {
				.stats-grid {
					grid-template-columns: repeat(4, minmax(0, 1fr));
				}
		}

		.stat-card {
			text-align: center;
			padding: 0.75rem;
			border-radius: 0.5rem;
			border: 1px dashed #cccccc;
		}

		.stat-value {
			font-size: 1.875rem; /* text-3xl */
			font-weight: 900;
			color: var(--cta-primary);
			margin-bottom: 0.25rem;
		}

		.stat-label {
			color: #6b7280; /* gray-500 */
			font-weight: 500;
			font-size: 0.75rem; /* text-xs */
			text-transform: uppercase;
			letter-spacing: 0.05em; /* tracking-wider */
		}
		@media (min-width: 640px) {
				.stat-label {
					font-size: 0.875rem; /* sm:text-sm */
				}
		}

		/* Features Section */
		.features-heading {
			font-size: 1.5rem; /* text-2xl */
			font-weight: 700;
			margin-bottom: 2rem;
			padding-top: 2rem;
			color: var(--text-dark);
		}

		.features-grid {
			display: grid;
			grid-template-columns: repeat(1, minmax(0, 1fr));
			gap: 1.5rem;
		}
		@media (min-width: 768px) {
				.features-grid {
					grid-template-columns: repeat(2, minmax(0, 1fr));
				}
		}
		@media (min-width: 1024px) {
				.features-grid {
					grid-template-columns: repeat(4, minmax(0, 1fr));
				}
		}

		.feature-card {
			display: block;
			padding: 1rem;
			border-radius: 0.75rem;
			text-align: center;
			border: 2px solid var(--cta-outline);
			transition: all 0.2s ease-in-out;
			text-decoration: none;
			color: inherit;
		}
		.feature-card:hover {
				border-color: var(--cta-primary);
		}

		.feature-icon {
				width: 2rem;
				height: 2rem;
				margin: 0 auto 0.5rem auto;
				color: var(--cta-primary);
		}

		.feature-title {
				font-size: 1rem;
				font-weight: 700;
				color: #4b5563; /* gray-700 */
		}

		/* Footer / Decorative Element */
		.footer-decorative {
			width: 100%;
			margin-top: 5rem;
			padding-top: 2rem;
			border-top: 1px solid #e5e7eb; /* gray-200 */
		}

		.icon-row {
			display: flex;
			justify-content: center;
			padding-bottom: 2.5rem;
			gap: 2rem;
		}

		.icon-item {
				position: relative;
		}

		.icon-placeholder {
				width: 2.5rem;
				height: 2.5rem;
				border-radius: 9999px; /* rounded-full */
				background-color: #e5e7eb; /* gray-200 */
				border: 2px solid #d1d5db; /* gray-300 */
				display: flex;
				align-items: flex-end;
				justify-content: center;
				overflow: hidden;
		}

		.icon-placeholder span {
				font-size: 1.5rem;
				color: var(--text-dark);
		}

		.small-heart {
				position: absolute;
				top: -0.75rem;
				right: 0;
				width: 0.75rem;
				height: 0.75rem;
				color: #f472b6; /* pink-400 */
				fill: #f472b6;
				opacity: 0.9;
		}

		.pink-band {
				height: 1rem;
				background-color: var(--bg-accent);
		}

		/* Screen Reader Only */
		.sr-only {
			position: absolute;
			width: 1px;
			height: 1px;
			padding: 0;
			margin: -1px;
			overflow: hidden;
			clip: rect(0, 0, 0, 0);
			white-space: nowrap;
			border-width: 0;
		}
	`;

	// --- JSX Rendering with CSS Classes ---
	return (
		<>
			<style>{styles}</style>
			{/* Outer frame to mimic the light pink border */}
			<div className="app-wrapper">
				{/* Inner page container: light cream background */}
				<div className="page-container">
					
					{/* Header/Navigation Area */}
					<header className="header">
						{/* Center Logo (Navigation links removed) */}
						<div className="logo">
							<Heart className="icon" aria-hidden="true" />
							<span>InAble</span>
						</div>
					</header>

					{/* Main Content Wrapper for Centered Layout */}
					<main className="main-content">

						{/* Hero Section (Hello and Welcome) */}
						<section aria-labelledby="hero-heading">
							<h1 id="hero-heading" className="hero-heading">
								<span className="block">Hello And Welcome</span>
							</h1>
							
							<p className="hero-description">
								A revolutionary AI-powered platform dedicated to **breaking digital barriers** and crafting **inclusive experiences** for everyone through cutting-edge, accessible technology.
							</p>
							
							<div className="cta-group">
								
								{/* Single "Try It Out" CTA button */}
								<NavLink
									to="/sign-language" // Linking to the first feature demo
									className="cta-button cta-primary"
									onClick={() => announceText('Starting the Sign Language Demo')}
								>
									Try It Out
									<ArrowRight className="arrow" aria-hidden="true" />
								</NavLink>
								
							</div>
						</section>

						{/* Simplified Stats & Feature Area */}
						<div className="content-area">
							
							{/* Simplified Stats Section */}
							<section aria-label="Key Platform Statistics">
								<h2 className="sr-only">Key Platform Statistics</h2>
								<div className="stats-grid">
									{stats.map((stat) => (
										<div key={stat.label} className="stat-card" role="definition">
											<div className="stat-value">
												{stat.value}
											</div>
											<div className="stat-label">
												{stat.label}
											</div>
										</div>
									))}
								</div>
							</section>

							{/* Simplified Features/Benefits Section */}
							<section aria-labelledby="features-heading-simple">
								<h2 id="features-heading-simple" className="features-heading">
									Core Platform Capabilities
								</h2>
								<div className="features-grid">
									{features.slice(0, 4).map((feature) => {
										const Icon = feature.icon;
										return (
											<NavLink
												key={feature.title}
												to={feature.href}
												className="feature-card"
												onClick={() => announceText(`Opening ${feature.title}`)}
											>
												<Icon className="feature-icon" aria-hidden="true" />
												<h3 className="feature-title">{feature.title}</h3>
											</NavLink>
										);
									})}
								</div>
							</section>
						</div>
					</main>
					
					{/* Bottom Decorative Element */}
					<footer className="footer-decorative" aria-hidden="true">
							<div className="icon-row">
								{/* Simplified repeating element using hearts */}
								{[...Array(9)].map((_, i) => (
										<div key={i} className="icon-item">
											{/* A simple placeholder for the cat shape */}
											<div className="icon-placeholder">
												<span>^_^</span>
											</div>
											{/* Little heart element */}
											<Heart className="small-heart" />
										</div>
								))}
							</div>
							{/* Pink band at the very bottom */}
							<div className="pink-band"></div>
					</footer>

				</div>
			</div>
		</>
	);
};

export default Home;