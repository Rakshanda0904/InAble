import React, { useState, useEffect, useCallback } from 'react';
import { Brain, BookOpen, Target, Award, TrendingUp, Settings, Play, Pause, RotateCw } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

interface LearningModule {
  id: string;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  progress: number;
  type: 'visual' | 'auditory' | 'kinesthetic' | 'mixed';
  estimatedTime: number;
  completed: boolean;
}

interface UserPreferences {
  learningStyle: 'visual' | 'auditory' | 'kinesthetic' | 'mixed';
  difficultyPreference: 'adaptive' | 'beginner' | 'intermediate' | 'advanced';
  sessionLength: number;
  fontSize: 'normal' | 'large' | 'extra-large';
  highContrast: boolean;
  audioSupport: boolean;
}

const LearningInterface = () => {
  const { announceText } = useAccessibility();
  const [userPreferences, setUserPreferences] = useState<UserPreferences>({
    learningStyle: 'mixed',
    difficultyPreference: 'adaptive',
    sessionLength: 30,
    fontSize: 'normal',
    highContrast: false,
    audioSupport: true
  });

  const [modules, setModules] = useState<LearningModule[]>([
    {
      id: '1',
      title: 'Basic Communication Skills',
      description: 'Learn fundamental communication techniques and social interaction skills',
      difficulty: 'Beginner',
      progress: 75,
      type: 'mixed',
      estimatedTime: 25,
      completed: false
    },
    {
      id: '2',
      title: 'Digital Literacy Essentials',
      description: 'Master essential digital skills for everyday technology use',
      difficulty: 'Beginner',
      progress: 90,
      type: 'visual',
      estimatedTime: 30,
      completed: false
    },
    {
      id: '3',
      title: 'Problem-Solving Strategies',
      description: 'Develop systematic approaches to overcome daily challenges',
      difficulty: 'Intermediate',
      progress: 45,
      type: 'kinesthetic',
      estimatedTime: 40,
      completed: false
    },
    {
      id: '4',
      title: 'Memory Enhancement Techniques',
      description: 'Learn proven methods to improve memory and recall abilities',
      difficulty: 'Intermediate',
      progress: 20,
      type: 'auditory',
      estimatedTime: 35,
      completed: false
    },
    {
      id: '5',
      title: 'Advanced Independence Skills',
      description: 'Build confidence and skills for independent living',
      difficulty: 'Advanced',
      progress: 10,
      type: 'mixed',
      estimatedTime: 50,
      completed: false
    }
  ]);

  const [currentModule, setCurrentModule] = useState<LearningModule | null>(null);
  const [isLearning, setIsLearning] = useState(false);
  const [sessionTime, setSessionTime] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  // Adaptive learning algorithm
  const adaptContent = useCallback((module: LearningModule) => {
    const userProgress = modules.reduce((acc, mod) => acc + mod.progress, 0) / modules.length;
    
    // Adjust difficulty based on user performance
    let adaptedModule = { ...module };
    
    if (userProgress > 80 && userPreferences.difficultyPreference === 'adaptive') {
      adaptedModule.difficulty = 'Advanced';
    } else if (userProgress < 40 && userPreferences.difficultyPreference === 'adaptive') {
      adaptedModule.difficulty = 'Beginner';
    }

    // Adapt content type based on learning style preference
    if (userPreferences.learningStyle !== 'mixed') {
      adaptedModule.type = userPreferences.learningStyle;
    }

    return adaptedModule;
  }, [modules, userPreferences]);

  const startLearning = useCallback((module: LearningModule) => {
    const adaptedModule = adaptContent(module);
    setCurrentModule(adaptedModule);
    setIsLearning(true);
    setSessionTime(0);
    announceText(`Starting learning session: ${module.title}`);
  }, [adaptContent, announceText]);

  const pauseLearning = useCallback(() => {
    setIsLearning(false);
    announceText('Learning session paused');
  }, [announceText]);

  const resumeLearning = useCallback(() => {
    setIsLearning(true);
    announceText('Learning session resumed');
  }, [announceText]);

  const completeLearning = useCallback(() => {
    if (currentModule) {
      setModules(prev => prev.map(mod => 
        mod.id === currentModule.id 
          ? { ...mod, progress: Math.min(100, mod.progress + 15), completed: mod.progress + 15 >= 100 }
          : mod
      ));
      setIsLearning(false);
      setCurrentModule(null);
      announceText('Learning session completed! Progress updated.');
    }
  }, [currentModule, announceText]);

  const updatePreferences = useCallback((newPreferences: Partial<UserPreferences>) => {
    setUserPreferences(prev => ({ ...prev, ...newPreferences }));
    localStorage.setItem('learningPreferences', JSON.stringify({ ...userPreferences, ...newPreferences }));
    announceText('Learning preferences updated');
  }, [userPreferences, announceText]);

  // Timer for learning sessions
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLearning) {
      interval = setInterval(() => {
        setSessionTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isLearning]);

  // Load preferences from localStorage
  useEffect(() => {
    const savedPreferences = localStorage.getItem('learningPreferences');
    if (savedPreferences) {
      setUserPreferences(JSON.parse(savedPreferences));
    }
    announceText('Adaptive Learning Interface loaded. Your personalized learning experience is ready.');
  }, [announceText]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
      case 'Intermediate': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
      case 'Advanced': return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
      default: return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-900/30';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'visual': return '👁️';
      case 'auditory': return '🎧';
      case 'kinesthetic': return '✋';
      case 'mixed': return '🧠';
      default: return '📚';
    }
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-green-900 py-8 ${userPreferences.fontSize === 'large' ? 'text-lg' : userPreferences.fontSize === 'extra-large' ? 'text-xl' : ''} ${userPreferences.highContrast ? 'contrast-150' : ''}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Adaptive Learning Interface
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Personalized learning experience that adapts to neurodivergent users
          </p>
        </div>

        {/* Learning Dashboard */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Learning Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* Current Learning Session */}
            {currentModule ? (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Current Session
                  </h2>
                  <button
                    onClick={() => setShowSettings(!showSettings)}
                    className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    aria-label="Learning settings"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </div>

                <div className="bg-gradient-to-r from-blue-50 to-green-50 dark:from-blue-900/20 dark:to-green-900/20 rounded-xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-2xl">{getTypeIcon(currentModule.type)}</span>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                        {currentModule.title}
                      </h3>
                      <p className="text-gray-600 dark:text-gray-300">
                        {currentModule.description}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-700 dark:text-gray-300">Progress</span>
                      <span className="text-gray-700 dark:text-gray-300">{currentModule.progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full transition-all duration-300"
                        style={{ width: `${currentModule.progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Session Controls */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <button
                        onClick={isLearning ? pauseLearning : resumeLearning}
                        className={`px-6 py-3 rounded-lg font-semibold flex items-center gap-2 transition-all focus:outline-none focus:ring-4 ${
                          isLearning
                            ? 'bg-orange-500 hover:bg-orange-600 text-white focus:ring-orange-500/50'
                            : 'bg-green-500 hover:bg-green-600 text-white focus:ring-green-500/50'
                        }`}
                      >
                        {isLearning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                        {isLearning ? 'Pause' : 'Continue'}
                      </button>

                      <button
                        onClick={completeLearning}
                        className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-blue-500/50"
                      >
                        Complete Session
                      </button>
                    </div>

                    <div className="text-right">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">
                        {formatTime(sessionTime)}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-300">
                        Session Time
                      </div>
                    </div>
                  </div>
                </div>

                {/* Adaptive Content Area */}
                <div className="mt-6 bg-gray-50 dark:bg-gray-700 rounded-xl p-6">
                  <h4 className="font-bold text-gray-900 dark:text-white mb-4">
                    Learning Content (Adapted for {userPreferences.learningStyle} learners)
                  </h4>
                  
                  <div className="space-y-4">
                    {currentModule.type === 'visual' && (
                      <div className="bg-white dark:bg-gray-600 rounded-lg p-4">
                        <h5 className="font-semibold mb-2">Visual Learning Component</h5>
                        <div className="bg-gradient-to-r from-blue-400 to-purple-400 rounded-lg h-32 flex items-center justify-center text-white">
                          Interactive visual content would appear here
                        </div>
                      </div>
                    )}
                    
                    {currentModule.type === 'auditory' && (
                      <div className="bg-white dark:bg-gray-600 rounded-lg p-4">
                        <h5 className="font-semibold mb-2">Audio Learning Component</h5>
                        <div className="flex items-center gap-4">
                          <button className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white">
                            <Play className="w-6 h-6" />
                          </button>
                          <div className="flex-1 bg-gray-200 dark:bg-gray-500 rounded-full h-2">
                            <div className="bg-green-500 h-2 rounded-full w-1/3" />
                          </div>
                          <span className="text-sm">2:34 / 8:12</span>
                        </div>
                      </div>
                    )}

                    {(currentModule.type === 'kinesthetic' || currentModule.type === 'mixed') && (
                      <div className="bg-white dark:bg-gray-600 rounded-lg p-4">
                        <h5 className="font-semibold mb-2">Interactive Exercise</h5>
                        <div className="grid grid-cols-2 gap-3">
                          {[1, 2, 3, 4].map(i => (
                            <button
                              key={i}
                              className="p-4 bg-blue-100 dark:bg-blue-900/30 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                            >
                              Interactive Element {i}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Learning Modules */
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                  Available Learning Modules
                </h2>

                <div className="space-y-4">
                  {modules.map((module) => (
                    <div
                      key={module.id}
                      className="bg-gray-50 dark:bg-gray-700 rounded-xl p-6 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="text-xl">{getTypeIcon(module.type)}</span>
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                              {module.title}
                            </h3>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(module.difficulty)}`}>
                              {module.difficulty}
                            </span>
                          </div>
                          
                          <p className="text-gray-600 dark:text-gray-300 mb-3">
                            {module.description}
                          </p>

                          <div className="flex items-center gap-4 mb-3">
                            <div className="flex-1">
                              <div className="flex justify-between text-sm mb-1">
                                <span className="text-gray-700 dark:text-gray-300">Progress</span>
                                <span className="text-gray-700 dark:text-gray-300">{module.progress}%</span>
                              </div>
                              <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                                <div 
                                  className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300"
                                  style={{ width: `${module.progress}%` }}
                                />
                              </div>
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-300">
                              ~{module.estimatedTime} min
                            </div>
                          </div>
                        </div>

                        <div className="ml-4">
                          <button
                            onClick={() => startLearning(module)}
                            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold transition-all focus:outline-none focus:ring-4 focus:ring-blue-500/50 flex items-center gap-2"
                          >
                            <Play className="w-4 h-4" />
                            {module.progress > 0 ? 'Continue' : 'Start'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* User Stats */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Your Progress
              </h3>
              
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-500 mb-1">
                    {Math.round(modules.reduce((acc, mod) => acc + mod.progress, 0) / modules.length)}%
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">Overall Progress</div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-xl font-bold text-green-500">
                      {modules.filter(m => m.completed).length}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-300">Completed</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-orange-500">
                      {modules.filter(m => m.progress > 0 && !m.completed).length}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-300">In Progress</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Learning Preferences */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Preferences
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Learning Style
                  </label>
                  <select
                    value={userPreferences.learningStyle}
                    onChange={(e) => updatePreferences({ learningStyle: e.target.value as any })}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="mixed">Mixed (Adaptive)</option>
                    <option value="visual">Visual</option>
                    <option value="auditory">Auditory</option>
                    <option value="kinesthetic">Kinesthetic</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Difficulty Level
                  </label>
                  <select
                    value={userPreferences.difficultyPreference}
                    onChange={(e) => updatePreferences({ difficultyPreference: e.target.value as any })}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="adaptive">Adaptive</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Session Length: {userPreferences.sessionLength} min
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={userPreferences.sessionLength}
                    onChange={(e) => updatePreferences({ sessionLength: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={userPreferences.highContrast}
                      onChange={(e) => updatePreferences({ highContrast: e.target.checked })}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">High Contrast</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={userPreferences.audioSupport}
                      onChange={(e) => updatePreferences({ audioSupport: e.target.checked })}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">Audio Support</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Achievements */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Award className="w-5 h-5" />
                Achievements
              </h3>

              <div className="space-y-3">
                {[
                  { title: 'First Steps', description: 'Complete your first module', earned: true },
                  { title: 'Consistent Learner', description: '7 day learning streak', earned: false },
                  { title: 'Explorer', description: 'Try all learning styles', earned: true },
                  { title: 'Achiever', description: 'Complete 5 modules', earned: false }
                ].map((achievement, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg ${achievement.earned ? 'bg-yellow-100 dark:bg-yellow-900/20' : 'bg-gray-100 dark:bg-gray-700'}`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`text-lg ${achievement.earned ? 'text-yellow-500' : 'text-gray-400'}`}>
                        🏆
                      </div>
                      <div>
                        <div className={`font-medium ${achievement.earned ? 'text-yellow-800 dark:text-yellow-200' : 'text-gray-600 dark:text-gray-400'}`}>
                          {achievement.title}
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-400">
                          {achievement.description}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LearningInterface;