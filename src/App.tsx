import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Home from './pages/Home';
import SignLanguage from './pages/SignLanguage';
import VoiceAssistant from './pages/VoiceAssistant';
import LearningInterface from './pages/LearningInterface';
import ARNavigation from './pages/ARNavigation';
import Features from './pages/Features';
import { AccessibilityProvider } from './context/AccessibilityContext';

function App() {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    // Check for user preference
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDarkMode(savedTheme === 'dark' || (!savedTheme && prefersDark));
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  return (
    <AccessibilityProvider>
      <Router>
        <div className={`min-h-screen transition-all duration-300 ${darkMode ? 'dark' : ''}`}>
          <Header darkMode={darkMode} setDarkMode={setDarkMode} />
          <main className="pt-16">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/sign-language" element={<SignLanguage />} />
              <Route path="/voice-assistant" element={<VoiceAssistant />} />
              <Route path="/learning" element={<LearningInterface />} />
              <Route path="/ar-navigation" element={<ARNavigation />} />
              <Route path="/features" element={<Features />} />
            </Routes>
          </main>
        </div>
      </Router>
    </AccessibilityProvider>
  );
}

export default App;