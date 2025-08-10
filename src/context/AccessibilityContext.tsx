import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface AccessibilityContextType {
  voiceEnabled: boolean;
  toggleVoice: () => void;
  announceText: (text: string) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  fontSize: 'normal' | 'large' | 'extra-large';
  setFontSize: (size: 'normal' | 'large' | 'extra-large') => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export const useAccessibility = () => {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error('useAccessibility must be used within AccessibilityProvider');
  }
  return context;
};

interface AccessibilityProviderProps {
  children: ReactNode;
}

export const AccessibilityProvider: React.FC<AccessibilityProviderProps> = ({ children }) => {
  const [voiceEnabled, setVoiceEnabled] = useState(() => {
    return localStorage.getItem('voiceEnabled') === 'true';
  });
  const [highContrast, setHighContrastState] = useState(() => {
    return localStorage.getItem('highContrast') === 'true';
  });
  const [fontSize, setFontSizeState] = useState<'normal' | 'large' | 'extra-large'>(() => {
    return (localStorage.getItem('fontSize') as 'normal' | 'large' | 'extra-large') || 'normal';
  });
  const [reducedMotion, setReducedMotionState] = useState(() => {
    return localStorage.getItem('reducedMotion') === 'true';
  });

  const toggleVoice = useCallback(() => {
    setVoiceEnabled(prev => {
      const newValue = !prev;
      localStorage.setItem('voiceEnabled', newValue.toString());
      return newValue;
    });
  }, []);

  const announceText = useCallback((text: string) => {
    if (voiceEnabled && 'speechSynthesis' in window) {
      // Cancel any ongoing speech
      speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.volume = 0.8;
      speechSynthesis.speak(utterance);
    }
  }, [voiceEnabled]);

  const setHighContrast = useCallback((enabled: boolean) => {
    setHighContrastState(enabled);
    localStorage.setItem('highContrast', enabled.toString());
  }, []);

  const setFontSize = useCallback((size: 'normal' | 'large' | 'extra-large') => {
    setFontSizeState(size);
    localStorage.setItem('fontSize', size);
  }, []);

  const setReducedMotion = useCallback((enabled: boolean) => {
    setReducedMotionState(enabled);
    localStorage.setItem('reducedMotion', enabled.toString());
  }, []);

  const value = {
    voiceEnabled,
    toggleVoice,
    announceText,
    highContrast,
    setHighContrast,
    fontSize,
    setFontSize,
    reducedMotion,
    setReducedMotion,
  };

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
};