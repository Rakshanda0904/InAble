import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * LearningInterface.tsx — Ultra-AI Version (Hackathon-ready)
 * - Option A: keeps OpenAI Responses API helper (callOpenAIResponses)
 * - Stronger AI prompts + strict JSON parsing
 * - Improved local fallbacks for Easy-Read, Key Points & Steps
 * - Removed camera / notes placeholders
 * - Ensures Memory Assist always shows generated key points (auto-generate on paste/change)
 */

type Prefs = {
	useAI: boolean;
	dyslexiaMode: boolean;
	dyslexiaFont: "OpenDyslexic" | "Lexend" | "System";
	baseFontSize: number;
	easyRead: boolean; // toggle rendering to simplified text
	focusMode: boolean;
	iconAssisted: boolean;
	calmMode: boolean; // Calm Mode will now apply the new color scheme
	audioSpeed: number; // 0.5 - 2
	audioPauseMs: number; // pause between TTS chunks
};

const DEFAULT_PREFS: Prefs = {
	useAI: false,
	dyslexiaMode: false,
	dyslexiaFont: "OpenDyslexic",
	baseFontSize: 16,
	easyRead: false,
	focusMode: false,
	iconAssisted: true,
	calmMode: false, // Start with the new light cream background as default
	audioSpeed: 0.95,
	audioPauseMs: 220,
};

// --- Local easy-read dictionary and heuristics ---
const EASY_READ_DICT: Record<string, string> = {
	utilize: "use",
	commence: "start",
	subsequently: "later",
	assistance: "help",
	comprehend: "understand",
	endeavor: "try",
	optimum: "best",
	implement: "do",
	facilitate: "help",
	prior: "before",
	"in order to": "to",
};

function localSimplify(text: string) {
	if (!text) return "";
	let out = text.replace(/\s+/g, " ").trim();
	// Replace formal words with common alternatives
	Object.keys(EASY_READ_DICT).forEach((k) => {
		const re = new RegExp(`\\b${k}\\b`, "gi");
		out = out.replace(re, EASY_READ_DICT[k]);
	});
	// Break long lists and clauses into shorter sentences
	out = out
		.replace(/,\s*/g, ". ")
		.replace(/;\s*/g, ". ")
		.replace(/\s{2,}/g, " ")
		.replace(/(\.{2,})/g, ".");
	// Ensure short lines for readability
	const sentences = out.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
	const simplified = sentences
		.map((s) => {
			if (s.length > 160) {
				// naive split into clauses of ~100 chars
				const parts = s.match(/.{1,100}(?:\s|$)/g) || [s];
				return parts.map((p) => p.trim()).join(". ");
			}
			return s;
		})
		.join(" ");
	return simplified;
}

// Local keypoint extractor improved: uses sentence importance + named entity heuristics
function localExtractKeyPoints(text: string, maxPoints = 6) {
	if (!text || text.trim().length === 0) return [];
	// Normalize text
	const normalized = text.replace(/\s+/g, " ").trim();
	const sentences = normalized.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
	if (sentences.length === 0) return [];

	const commonStopwords = new Set(["the", "is", "and", "a", "to", "of", "in", "for", "on"]);

	// Score sentences by: keyword presence, position, length, and presence of numbers/steps
	const keywords = ["important", "remember", "note", "summary", "key", "tip", "step", "do", "avoid", "before", "after", "then", "first", "last"];
	const scored = sentences.map((s, idx) => {
		let score = 0;
		const lower = s.toLowerCase();
		// position: give a small boost to opening/closing sentences
		if (idx === 0 || idx === sentences.length - 1) score += 1;
		// keywords
		keywords.forEach((k) => { if (lower.includes(k)) score += 3; });
		// numerical or bullet cues
		if (/\b\d+\b/.test(s) || /\b(step|step-by-step|\bthen\b)\b/i.test(s)) score += 2;
		// moderate length preferred
		const words = s.split(/\s+/).length;
		if (words > 6 && words < 35) score += 1;
		// presence of named entities (capitalized words) as a weak signal
		if (/[A-Z][a-z]{2,}/.test(s)) score += 1;
		return { s, score };
	});

	scored.sort((a, b) => b.score - a.score);
	const picks = [] as string[];
	for (const item of scored) {
		if (picks.length >= maxPoints) break;
		// avoid near-duplicates
		if (!picks.some((p) => p.toLowerCase() === item.s.toLowerCase())) picks.push(item.s);
	}

	// ensure at least 1-2 concise points: try to extract short clauses if needed
	if (picks.length === 0 && sentences.length > 0) {
		picks.push(sentences[0]);
	}
	return picks.slice(0, maxPoints);
}

// Improved local step builder: finds imperative verbs & sequences across whole text
function localBuildSteps(raw: string, maxSteps = 8) {
	if (!raw || raw.trim().length === 0) return [];
	const text = raw.replace(/\s+/g, " ").trim();
	// break into paragraphs then sentences
	const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
	const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

	const imperativeVerbs = ["open", "click", "select", "enter", "type", "submit", "choose", "tap", "press", "install", "register", "create", "save", "connect"];
	const steps: string[] = [];

	// scan for sentences that start with imperative verbs or 'To' patterns
	for (const s of sentences) {
		const low = s.toLowerCase();
		if (/^to\s+[a-z]/i.test(s) || imperativeVerbs.some((v) => low.startsWith(v + " "))) {
			// normalize
			let cleaned = s.replace(/^To\s+/i, "").replace(/^then\s+/i, "").replace(/\s{2,}/g, " ").trim();
			// remove trailing explanation in parentheses
			cleaned = cleaned.replace(/\s*\([^)]*\)\s*$/, "");
			if (cleaned.length > 0) steps.push(cleaned);
		}
		if (steps.length >= maxSteps) break;
	}

	// If still short, try to create short actionable steps from first paragraph by splitting clauses
	if (steps.length < Math.min(maxSteps, 3)) {
		const first = paragraphs[0] || sentences[0] || text;
		const clauses = first.split(/,\s+|;\s+|\band then\b|\bthen\b/i).map((c) => c.trim()).filter(Boolean);
		for (const c of clauses) {
			if (steps.length >= maxSteps) break;
			// convert descriptive clause to an actionable sentence when possible
			let c2 = c.replace(/^You can /i, "").replace(/^Users can /i, "").trim();
			if (!/[.!?]$/.test(c2)) c2 = c2 + ".";
			if (c2.split(/\s+/).length <= 25) steps.push(c2.replace(/\.$/, ""));
		}
	}

	// last resort: extract first few clauses across the whole text
	if (steps.length === 0) {
		const clauses = text.split(/[.?!]\s+|;\s+|,\s+/).map((c) => c.trim()).filter(Boolean);
		for (let i = 0; i < Math.min(maxSteps, clauses.length); i++) steps.push(clauses[i]);
	}

	// post-process: ensure steps are short, imperative where possible
	const normalizedSteps = steps.slice(0, maxSteps).map((s) => {
		let s2 = s.trim();
		// If starts with a noun, try to prefix with 'Do' as fallback
		if (!/^[A-Z]|^[a-z]/.test(s2)) s2 = s2;
		// remove trailing periods
		s2 = s2.replace(/\.$/, "");
		return s2;
	});

	return normalizedSteps;
}

// --- OpenAI helper (keeps Responses API style) ---
async function callOpenAIResponses(prompt: string, maxTokens = 512) {
	const key = process.env.REACT_APP_OPENAI_API_KEY || (window as any).__OPENAI_KEY__;
	if (!key) throw new Error("OpenAI API key not configured");

	const payload = {
		model: "gpt-4o-mini",
		input: prompt,
		max_output_tokens: maxTokens,
		temperature: 0.15,
	} as any;

	const res = await fetch("https://api.openai.com/v1/responses", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${key}`,
		},
		body: JSON.stringify(payload),
	});
	if (!res.ok) {
		const txt = await res.text();
		throw new Error(`OpenAI error: ${res.status} ${txt}`);
	}
	const data = await res.json();
	// Responses API can vary in shape; try to extract text safely
	// Look for 'output', 'results', or 'choices'
	const out = data.output || data.outputs || data.results || data.choices;
	if (!out) return JSON.stringify(data);
	if (Array.isArray(out)) {
		// join potential array of objects or strings
		return out
			.map((o: any) => {
				if (typeof o === "string") return o;
				if (o?.content && Array.isArray(o.content)) return o.content.map((c: any) => c.text || c).join(" ");
				if (o?.text) return o.text;
				return JSON.stringify(o);
			})
			.join("\n");
	}
	if (typeof out === "string") return out;
	return JSON.stringify(out);
}

export default function LearningInterface() {
	const [prefs, setPrefs] = useState<Prefs>(() => {
		try {
			const raw = localStorage.getItem("inable_cog_prefs_v2");
			return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
		} catch (e) {
			return DEFAULT_PREFS;
		}
	});

	const [content, setContent] = useState<string>(() =>
		`Welcome to the InAble AI learning page.\n\nThis demo shows both smart AI-powered simplification and robust local fallbacks for offline use.\n\nExample task: How to register for the service. To start registration, fill out the form and provide valid details. If you need help, contact support.`
	);

	const [easyReadContent, setEasyReadContent] = useState<string>("");
	const [keyPoints, setKeyPoints] = useState<string[]>([]);
	const [steps, setSteps] = useState<string[]>([]);
	const [loading, setLoading] = useState(false);

	// Reader & TTS
	const [reading, setReading] = useState(false);
	const [currentWordIndex, setCurrentWordIndex] = useState<number | null>(null);

	// Timer
	const [timerSeconds, setTimerSeconds] = useState(0);
	const [timerRunning, setTimerRunning] = useState(false);
	const timerRef = useRef<number | null>(null);

	useEffect(() => {
		localStorage.setItem("inable_cog_prefs_v2", JSON.stringify(prefs));
	}, [prefs]);

	// Auto-generate on content change (debounced)
	useEffect(() => {
		const t = setTimeout(() => {
			generateKeyPointsAndSteps(content);
			// easy-read: attempt AI -> local fallback
			if (prefs.useAI) {
				(async () => {
					try {
						const prompt = `You are an assistant that MUST return a short simplified version of the input.\nReturn ONLY the simplified text — avoid extra commentary.\nSimplify for easier reading (short sentences, common words, break long clauses).\n\nInput:\n${content}`;
						const simplified = await callOpenAIResponses(prompt, 350);
						setEasyReadContent(simplified.trim());
					} catch (e) {
						setEasyReadContent(localSimplify(content));
					}
				})();
			} else {
				setEasyReadContent(localSimplify(content));
			}
		}, 450);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [content, prefs.useAI]);

	useEffect(() => {
		if (timerRunning) {
			timerRef.current = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
		} else {
			if (timerRef.current) window.clearInterval(timerRef.current);
			timerRef.current = null;
		}
		return () => {
			if (timerRef.current) window.clearInterval(timerRef.current);
		};
	}, [timerRunning]);

	async function generateKeyPointsAndSteps(text: string) {
		setLoading(true);
		try {
			if (!text || text.trim().length === 0) {
				setKeyPoints([]);
				setSteps([]);
				return;
			}

			// AI path
			if (prefs.useAI) {
				// Key points
				try {
					const kpPrompt = `Extract up to 6 concise key points from the text below. Return a valid JSON array of strings only. Each key point should be 6-18 words, actionable or summarizing the core idea.\n\nText:\n${text}`;
					const kpRaw = await callOpenAIResponses(kpPrompt, 300);
					// Strong parsing: try to find JSON array in response
					let kpParsed: string[] = [];
					try {
						const firstJson = kpRaw.match(/\[[\s\S]*?\]/)?.[0];
						kpParsed = firstJson ? JSON.parse(firstJson) : JSON.parse(kpRaw);
						if (!Array.isArray(kpParsed)) throw new Error("not-array");
						setKeyPoints(kpParsed.map((s) => (typeof s === "string" ? s.trim() : JSON.stringify(s))).filter(Boolean));
					} catch (pe) {
						// fallback: take lines
						const lines = kpRaw.split(/\n+/).map((l) => l.replace(/^[-\d\.\)\s]+/, "").trim()).filter(Boolean);
						setKeyPoints(lines.slice(0, 6));
					}
				} catch (e) {
					setKeyPoints(localExtractKeyPoints(text, 6));
				}

				// Steps
				try {
					const stepsPrompt = `Rewrite the text below as a clear actionable numbered step-by-step guide. Return ONLY a JSON array of strings. Each step should be concise (6-25 words) and start with an imperative verb where possible.\n\nText:\n${text}`;
					const stepsRaw = await callOpenAIResponses(stepsPrompt, 450);
					let stepsParsed: string[] = [];
					try {
						const firstJson = stepsRaw.match(/\[[\s\S]*?\]/)?.[0];
						stepsParsed = firstJson ? JSON.parse(firstJson) : JSON.parse(stepsRaw);
						if (!Array.isArray(stepsParsed)) throw new Error("not-array");
						setSteps(stepsParsed.map((s) => (typeof s === "string" ? s.trim() : JSON.stringify(s))).filter(Boolean));
					} catch (pe) {
						const lines = stepsRaw.split(/\n+/).map((l) => l.replace(/^\d+\.|^[-\s]+/, "").trim()).filter(Boolean);
						setSteps(lines.slice(0, 8));
					}
				} catch (e) {
					setSteps(localBuildSteps(text, 8));
				}
			} else {
				// Local fallbacks
				setKeyPoints(localExtractKeyPoints(text, 6));
				setSteps(localBuildSteps(text, 8));
			}
		} finally {
			setLoading(false);
		}
	}

	// Audio: chunked speech synthesis and word-highlighting
	const playTTS = async (text: string) => {
		if (!("speechSynthesis" in window)) return alert("TTS not supported in this browser");
		window.speechSynthesis.cancel();
		setReading(true);
		setCurrentWordIndex(null);

		const chunks = chunkTextForTTS(text, 140);
		for (let i = 0; i < chunks.length; i++) {
			if (!reading) break;
			const ut = new SpeechSynthesisUtterance(chunks[i]);
			ut.rate = prefs.audioSpeed;
			// fallback: estimate via timing rather than onboundary which is not always available
			window.speechSynthesis.speak(ut);
			const ms = Math.max(250, chunks[i].split(/\s+/).length * 40) + prefs.audioPauseMs;
			await new Promise((res) => setTimeout(res, ms));
			if (!reading) break;
		}
		setReading(false);
		setCurrentWordIndex(null);
	};

	const stopTTS = () => {
		window.speechSynthesis.cancel();
		setReading(false);
		setCurrentWordIndex(null);
	};

	function chunkTextForTTS(text: string, maxLen = 140) {
		const words = text.split(/\s+/).filter(Boolean);
		const out: string[] = [];
		let buf: string[] = [];
		for (const w of words) {
			buf.push(w);
			if (buf.join(" ").length > maxLen || /[.!?]$/.test(w) || /,$/.test(w)) {
				out.push(buf.join(" ").trim());
				buf = [];
			}
		}
		if (buf.length) out.push(buf.join(" ").trim());
		return out;
	}

	// UI helpers
	const updatePref = (p: Partial<Prefs>) => setPrefs((s) => ({ ...s, ...p }));

	// Rendered content toggles between easy-read and original
	const rendered = useMemo(() => (prefs.easyRead ? (easyReadContent || localSimplify(content)) : content), [prefs.easyRead, easyReadContent, content]);

	// export session
	const exportNotes = () => {
		const payload = { content, easyRead: easyReadContent, keyPoints, steps, prefs, exportedAt: new Date().toISOString() };
		const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "inable_session.json";
		a.click();
		URL.revokeObjectURL(url);
	};
	
	// --- New Color Variables ---
	const BG_LIGHT_CREAM = "#fefbf7"; // Primary background
	const BG_LIGHT_PINK = "#fbebe8"; // Secondary/Calm Mode background
	const ACCENT_CORAL = "#FF8A66"; // Main CTA, Heart Icon
	const BUTTON_HOVER = "#FF6333"; // Darker coral for hover

	return (
		// Changed primary background color
		<div className={`min-h-screen p-6`} style={{ fontSize: prefs.baseFontSize, backgroundColor: prefs.calmMode ? BG_LIGHT_PINK : BG_LIGHT_CREAM }}>
			<div className="max-w-5xl mx-auto">
				{/* The header is kept simple, but text color will be the default dark */}
				<header className="flex items-start justify-between gap-4 mb-6">
					<div>
						<h1 className="text-2xl font-bold">InAble — Ultra-AI Cognitive Suite</h1>
						<p className="mt-1 text-sm text-gray-700">AI-assisted simplification, adaptive audio, and focus for hackathons.</p>
					</div>

					<div className="space-y-2 text-right">
						<div className="text-xs text-gray-500">Preferences</div>
						{/* ... Preference Checkboxes: no change to their functionality, text remains dark */}
						<div className="flex gap-2 items-center">
							<label className="flex items-center gap-2 text-sm">
								<input type="checkbox" checked={prefs.useAI} onChange={(e) => updatePref({ useAI: e.target.checked })} />
								<span> AI Assist</span>
							</label>

							<label className="flex items-center gap-2 text-sm">
								<input type="checkbox" checked={prefs.dyslexiaMode} onChange={(e) => updatePref({ dyslexiaMode: e.target.checked })} />
								<span> Dyslexia Mode</span>
							</label>

							<label className="flex items-center gap-2 text-sm">
								<input type="checkbox" checked={prefs.easyRead} onChange={(e) => updatePref({ easyRead: e.target.checked })} />
								<span> Easy-Read</span>
							</label>
						</div>

						<div className="flex gap-2 items-center mt-1">
							<label className="flex items-center gap-2 text-sm">
								<input type="checkbox" checked={prefs.iconAssisted} onChange={(e) => updatePref({ iconAssisted: e.target.checked })} />
								<span> Icon Text</span>
							</label>
							<label className="flex items-center gap-2 text-sm">
								<input type="checkbox" checked={prefs.calmMode} onChange={(e) => updatePref({ calmMode: e.target.checked })} />
								<span> Calm Mode</span>
							</label>
						</div>
					</div>
				</header>

				<main className="grid grid-cols-1 md:grid-cols-3 gap-6">
					<section className="md:col-span-1 space-y-4">
						{/* AI Controls box: change background to light cream/white and border/shadow style */}
						<div className="rounded-xl p-4 shadow-sm border border-gray-100" style={{ backgroundColor: BG_LIGHT_CREAM }}>
							<h2 className="font-semibold mb-2">AI Controls</h2>
							<div className="text-sm mb-2 text-gray-600">Toggle AI features. For production, route API calls through a backend to keep keys safe.</div>
							<div className="flex gap-2">
								{/* Sync with AI button: Use Coral accent color */}
								<button
									onClick={async () => {
										updatePref({ useAI: true });
										await generateKeyPointsAndSteps(content);
										console.info("AI sync attempted");
									}}
									className="px-3 py-2 text-white rounded-lg transition-colors duration-150"
									style={{ backgroundColor: ACCENT_CORAL }}
								>
									Sync with AI
								</button>

								{/* Force Local button: Use light background/gray border */}
								<button
									onClick={() => {
										updatePref({ useAI: false });
										generateKeyPointsAndSteps(content);
									}}
									className="px-3 py-2 bg-white text-gray-700 rounded-lg border border-gray-300"
								>
									Force Local
								</button>
							</div>

							<div className="mt-3 text-sm">
								<div>Audio speed</div>
								<input type="range" min={0.6} max={2} step={0.05} value={prefs.audioSpeed} onChange={(e) => updatePref({ audioSpeed: Number(e.target.value) })} />
								<div className="mt-2">Pause (ms)</div>
								<input type="range" min={50} max={800} step={10} value={prefs.audioPauseMs} onChange={(e) => updatePref({ audioPauseMs: Number(e.target.value) })} />
							</div>
						</div>

						{/* Focus & Timers box: change background to light cream/white and border/shadow style */}
						<div className="rounded-xl p-4 shadow-sm border border-gray-100" style={{ backgroundColor: BG_LIGHT_CREAM }}>
							<h2 className="font-semibold mb-2">Focus & Timers</h2>
							<div className="flex gap-2 mb-3">
								{/* Toggle Focus button: Use a secondary blue/indigo for controls (or a light coral) */}
								<button onClick={() => updatePref({ focusMode: !prefs.focusMode })} className="px-3 py-2 rounded-lg text-white" style={{ backgroundColor: ACCENT_CORAL }}>
									Toggle Focus
								</button>
								{/* Start 25m button: Use a secondary color like green or light coral */}
								<button onClick={() => { setTimerSeconds(25 * 60); setTimerRunning(true); }} className="px-3 py-2 rounded-lg bg-green-500 text-white">
									Start 25m
								</button>
							</div>

							<div className="text-sm">Timer: {Math.floor(timerSeconds / 60).toString().padStart(2, "0")}:{(timerSeconds % 60).toString().padStart(2, "0")}</div>
							<div className="mt-2 flex gap-2">
								{/* Timer controls: Use white/light gray */}
								<button onClick={() => setTimerRunning((r) => !r)} className="px-2 py-1 rounded-lg bg-white border border-gray-300">{timerRunning ? "Pause" : "Start"}</button>
								<button onClick={() => { setTimerRunning(false); setTimerSeconds(0); }} className="px-2 py-1 rounded-lg bg-white border border-gray-300">Reset</button>
							</div>
						</div>

						{/* Memory Assist box: change background to light cream/white and border/shadow style */}
						<div className="rounded-xl p-4 shadow-sm border border-gray-100" style={{ backgroundColor: BG_LIGHT_CREAM }}>
							<h2 className="font-semibold mb-2">Memory Assist</h2>
							<div className="text-xs text-gray-500 mb-2">Automatically generated from the text you paste or type.</div>
							<ul className="list-disc pl-5 text-sm">
								{keyPoints.length === 0 ? <li className="text-gray-400">No key points yet — paste or type text to auto-generate.</li> : keyPoints.map((k, i) => (
									<li key={i} className="mb-1">{k}</li>
								))}
							</ul>
							<div className="mt-2 flex gap-2">
								{/* Refresh Local button: white/light gray */}
								<button onClick={() => { setKeyPoints(localExtractKeyPoints(content)); }} className="px-2 py-1 rounded-lg bg-white border border-gray-300">Refresh Local</button>
								{/* Regenerate button: Use light coral/amber as a secondary action color */}
								<button onClick={() => generateKeyPointsAndSteps(content)} className="px-2 py-1 rounded-lg bg-white text-gray-700 border border-gray-300" style={{ color: ACCENT_CORAL, borderColor: ACCENT_CORAL }}>Regenerate</button>
							</div>
						</div>

						{/* Step-by-Step box: change background to light cream/white and border/shadow style */}
						<div className="rounded-xl p-4 shadow-sm border border-gray-100" style={{ backgroundColor: BG_LIGHT_CREAM }}>
							<h2 className="font-semibold mb-2">Step-by-Step</h2>
							<ol className="list-decimal pl-5 text-sm">
								{steps.length === 0 ? <li className="text-gray-400">No steps generated yet.</li> : steps.map((s, i) => (
									<li key={i} className="mb-2">{prefs.iconAssisted && <span className="mr-2">{s.toLowerCase().includes("register") ? "📝" : "👉"}</span>}{s}</li>
								))}
							</ol>
						</div>
					</section>

					{/* Main Content Area: change background to light cream/white and focus border style */}
					<section className={`md:col-span-2 rounded-xl p-6 shadow-sm relative`} style={{ backgroundColor: BG_LIGHT_CREAM, outline: prefs.focusMode ? `4px solid ${ACCENT_CORAL}` : "none" }}>
						{prefs.focusMode && <div className="absolute inset-0 bg-black/5 rounded-xl pointer-events-none" aria-hidden />}

						<div className={`prose max-w-none ${prefs.dyslexiaMode ? "dyslexia-mode" : ""}`} style={{ lineHeight: prefs.dyslexiaMode ? 1.9 : 1.6, letterSpacing: prefs.dyslexiaMode ? "0.6px" : undefined }}>
							<div className="flex items-start justify-between mb-4">
								<h2 className="text-xl font-semibold">Learning Content</h2>
								<div className="flex items-center gap-2">
									{/* Copy/Export buttons: Use light background/gray border */}
									<button onClick={() => { navigator.clipboard.writeText(rendered); alert("Copied content to clipboard"); }} className="px-2 py-1 bg-white rounded-lg border border-gray-300">Copy</button>
									<button onClick={exportNotes} className="px-2 py-1 bg-white rounded-lg border border-gray-300">Export</button>
								</div>
							</div>

							<textarea
								value={content}
								onChange={(e) => setContent(e.target.value)}
								onPaste={(e) => {
									// small delay so pasted content is present then auto-generate
									setTimeout(() => generateKeyPointsAndSteps((e.target as HTMLTextAreaElement).value || content), 80);
								}}
								className="w-full min-h-[180px] p-3 rounded-lg border border-gray-300 bg-white text-sm"
								style={{ fontFamily: prefs.dyslexiaMode ? `${prefs.dyslexiaFont}, system-ui, sans-serif` : undefined }}
							/>

							<div className="mt-4">
								<div className="mb-2 font-medium">Rendered Content</div>
								{/* Rendered content box: Use white background/light border */}
								<div className="p-4 rounded-lg bg-white border border-gray-200 text-sm" style={{ fontSize: prefs.baseFontSize }}>
									{rendered.split(/\s+/).map((w, i) => {
										const isCurrent = currentWordIndex === i;
										return (
											<span key={i} className={`inline-block ${isCurrent ? "bg-yellow-200" : ""} mr-1`} style={{ transition: "background-color 120ms" }}>{w}</span>
										);
									})}
								</div>

								<div className="mt-3 flex gap-2">
									{/* Play Button: Use Coral accent color */}
									<button onClick={() => playTTS(rendered)} className="px-3 py-2 rounded-lg text-white transition-colors duration-150" style={{ backgroundColor: ACCENT_CORAL }}>Play (AI-style)</button>
									{/* Stop Button: Use light gray/white */}
									<button onClick={stopTTS} className="px-3 py-2 rounded-lg bg-white text-gray-700 border border-gray-300">Stop</button>
									{/* Generate Button: Use light gray/white, with a coral border to make it stand out slightly */}
									<button onClick={() => { generateKeyPointsAndSteps(rendered); console.info("Generated key points & steps"); }} className="px-3 py-2 rounded-lg bg-white text-gray-700 border border-gray-300" style={{ color: ACCENT_CORAL, borderColor: ACCENT_CORAL }}>Generate Key Points & Steps</button>
								</div>
							</div>

							<div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
								{/* AI Easy-Read box: Use white background/light border */}
								<div className="rounded-lg p-3 bg-white border border-gray-200">
									<div className="text-sm font-medium mb-2">AI Easy-Read</div>
									<div className="text-sm min-h-[80px]">{easyReadContent || "(No simplified content yet)"}</div>
								</div>

								{/* Notes box: Use white background/light border */}
								<div className="rounded-lg p-3 bg-white border border-gray-200">
									<div className="text-sm font-medium mb-2">Notes</div>
									<div className="text-xs text-gray-500">Use the toggles above to enable AI assistance or local fallbacks. For production, host your keys on a backend and use server-side routing for AI calls.</div>
								</div>
							</div>
						</div>
					</section>
				</main>

				<footer className="text-center mt-8 text-xs text-gray-500">InAble — Ultra-AI demo • Toggle AI to call the Responses API. For production route requests through backend.</footer>
			</div>

			<style jsx>{`
				.dyslexia-mode { font-family: 'OpenDyslexic', 'Lexend', system-ui, -apple-system, 'Segoe UI', Roboto, Arial; }
			`}</style>
		</div>
	);
}
