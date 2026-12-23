import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useDeferredValue, Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import { Routes, Route, useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  FileText, 
  Briefcase, 
  Target, 
  Zap, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  ChevronRight, 
  ChevronDown,
  ChevronLeft,
  Download, 
  Copy,
  Search,
  Layout,
  LayoutGrid,
  Cpu,
  BarChart3,
  Loader2,
  Info,
  Moon,
  Sun,
  Trash2,
  Square,
  Upload,
  Users,
  UserCircle,
  Eye,
  EyeOff,
  FileDown,
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Building,
  HelpCircle,
  Maximize,
  HardDrive,
  Cloud,
  RefreshCw,
  ExternalLink,
  Edit2,
  Check,
  X,
  ImagePlus,
  ShieldCheck,
  ShieldAlert,
  Linkedin,
  Sparkles,
  Pin,
  PinOff,
  Menu,
  Palette
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableSection } from './components/SortableSection';
import { StatusIndicator } from './components/StatusIndicator';
import { Toast, ConfirmDialog } from './components/UI.tsx';
import { ResumeHealthScore } from './components/ResumeHealthScore';
import { BulletRulesSettings } from './components/BulletRulesSettings';
import { BulletBudgetReportCard } from './components/BulletBudgetReportCard';
import { LinkedInTrendsCard } from './components/LinkedInTrendsCard';
import { LinkedInTrendImport } from './components/LinkedInTrendImport';
import { audienceBrief, audiencesToApply, describeAppliedAudiences, jdFingerprint, selectionMatchesDecision, type AudienceDecision } from './lib/audienceIntelligence';
import { MODE_DESCRIPTIONS, AUDIENCES, MODEL_PRICING, TARGET_COMPANIES, BACKGROUND_THEMES } from './constants';
import { downloadDOCX, downloadJSON } from './services/exportService';
import { canonicalResume, exportBlocks, exportSections, assertUnmaskedExport, atsSafePDFStyle, resumeFileName, sanitizedMetadata } from './lib/atsDocument';
import { checkAtsCompatibility, plainResumeText, validateExportText } from './lib/exportValidation';
import { AtsCompatibilityCard } from './components/AtsCompatibilityCard';
import { AtsResume } from './components/AtsResume';
import { useResumeStore } from './store';
import { ResumeData, SuitabilityResult, Certification, MasterResume } from './types';
import { detectOverflow } from './overflowDetection';
import { useFormatting, DEFAULT_STYLE } from './context/FormattingContext';
import { optimizeResume, fetchJobDescription, analyzeAudienceDecision, evaluateSuitability, OptimizationResult, EngineType, EngineConfig, autoSelectPlayerCoachRole, selectBestMasterResume, startDeepResearch, getDeepResearchStatus } from './services/geminiService';
import Markdown from 'react-markdown';
import { RouterConfig } from './services/aiRouter';
import {
  DEFAULT_GEMINI_MODEL,
  formatAiErrorMessage,
  normalizeAiProvider,
  sanitizeApiKey,
} from './lib/aiConfig';
import { extractTextFromPDFFile } from './lib/pdfUtils';
import { saveAs } from 'file-saver';

// ============================================================================
// AI Manager Types
// ============================================================================
export interface AiModel {
  id: string;
  name: string;
  provider: string;
  model: string;
  apiKey: string;
  isActive?: boolean;
  createdAt: number;
}
const LinkedInImporter = lazy(() => import('./components/LinkedInImporter').then(m => ({ default: m.LinkedInImporter })));
const ResumeJsonModal = lazy(() => import('./components/ResumeJsonModal').then(m => ({ default: m.ResumeJsonModal })));
const CareerQuiz = lazy(() => import('./components/CareerQuiz').then(m => ({ default: m.CareerQuiz })));
const JobTracker = lazy(() => import('./components/JobTracker').then(m => ({ default: m.JobTracker })));
const SkillExtractor = lazy(() => import('./components/SkillExtractor').then(m => ({ default: m.SkillExtractor })));
const ComparisonModal = lazy(() => import('./components/ComparisonModal').then(m => ({ default: m.ComparisonModal })));
const CareerQuizHelp = lazy(() => import('./components/CareerQuiz').then(m => ({ default: m.CareerQuiz }))); // Reusing for consistency if needed
const NexusProInsights = lazy(() => import('./components/NexusProInsights').then(m => ({ default: m.NexusProInsights })));

import { auth, db, storage } from './firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  browserPopupRedirectResolver
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, getDocs, query, orderBy, increment, onSnapshot } from 'firebase/firestore';
import { handleFirestoreError } from './lib/firebaseUtils';
import { OperationType } from './types';
import { DriveFolderPicker } from './components/DriveFolderPicker';
import CorporateProgressLoader from './components/CorporateProgressLoader';
import { AuthModal } from './components/AuthModal';
import { TermsModal } from './components/TermsModal';
import { describeMatchScore } from './lib/matchScore';
import { reconcileBundledEducation, reconcileBundledEducationText, selectMasterSource, type MasterComparison } from './lib/masterSelection';
import { fetchJobMarketTrends } from './lib/trendClient';
import {
  OLD_IMPORT_DAYS,
  importAgeDays,
  importedTrends,
  normalizeTrendImportRecord,
  type TrendImportRecord,
} from './lib/linkedinImport';
import type { LinkedInTrends } from './lib/linkedinTrends';
import { describeImpactScore } from './lib/impactScore';
import { defaultBulletRules, normalizeBulletRules, type BulletRules } from './lib/bulletBudget';
import { bulletRulesSummary } from './lib/bulletRulesPreview';
import { curatedTrends } from './lib/linkedinTrends';

import defaultMasterResume from './services/master_resume.json';

// Lazy load heavy components for better initial performance
const CareerTools = lazy(() => import('./components/CareerTools').then(m => ({ default: m.CareerTools })));
const AdditionalTools = lazy(() => import('./components/AdditionalTools').then(m => ({ default: m.AdditionalTools })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const ProfessionalWelcomePage = lazy(() => import('./components/ProfessionalWelcomePage').then(m => ({ default: m.ProfessionalWelcomePage })));

const LoadingSpinner = () => (
  <div className="flex flex-col items-center justify-center p-12">
    <div className="w-8 h-8 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mb-4" />
    <span className="text-xs font-bold uppercase tracking-widest opacity-30">Loading Module...</span>
  </div>
);

type OptimizationMode = 'conservative' | 'balanced' | 'aggressive' | 'automatic' | 'Player-Coach';

const BULLET_RULES_STORAGE_KEY = 'nexus_bullet_rules';
const LINKEDIN_TRENDS_STORAGE_KEY = 'nexus_follow_linkedin_trends';
const TREND_SOURCE_STORAGE_KEY = 'nexus_trend_source';
const TREND_IMPORT_STORAGE_KEY = 'nexus_linkedin_trend_import';

/** Where trend guidance comes from: the daily Adzuna job-market snapshot, or data the candidate imported from LinkedIn. */
type TrendSource = 'market' | 'linkedin-import';

function loadTrendSource(): TrendSource {
  try {
    return localStorage.getItem(TREND_SOURCE_STORAGE_KEY) === 'linkedin-import' ? 'linkedin-import' : 'market';
  } catch {
    return 'market';
  }
}

function loadTrendImport(): TrendImportRecord | null {
  try {
    const saved = localStorage.getItem(TREND_IMPORT_STORAGE_KEY);
    return saved ? normalizeTrendImportRecord(JSON.parse(saved)) : null;
  } catch {
    return null;
  }
}

function isLegacyBulletRulesDefault(rules: BulletRules): boolean {
  const isOld32Default =
    rules.pageFit.maxTotalBullets === 32 &&
    rules.recent.min === 6 &&
    rules.recent.max === 7 &&
    rules.platform.min === 4 &&
    rules.platform.max === 5;
  const isPrevious2RecentDefault =
    rules.pageFit.maxTotalBullets === 22 &&
    rules.recent.count === 2 &&
    rules.recent.min === 4 &&
    rules.recent.max === 5 &&
    rules.platform.min === 2 &&
    rules.platform.max === 3;
  return isOld32Default || isPrevious2RecentDefault;
}

function loadSavedBulletRules(): BulletRules {
  try {
    const saved = localStorage.getItem(BULLET_RULES_STORAGE_KEY);
    const parsed = saved && normalizeBulletRules(JSON.parse(saved));
    if (!parsed || isLegacyBulletRulesDefault(parsed)) return defaultBulletRules();
    return parsed;
  } catch {
    return defaultBulletRules();
  }
}

function loadFollowLinkedInTrends(): boolean {
  try {
    return localStorage.getItem(LINKEDIN_TRENDS_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

import { CommandPalette } from './components/CommandPalette';

const GeminiAurora = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden z-[-2]">
    <motion.div
      animate={{
        scale: [1, 1.2, 1],
        x: [0, 50, 0],
        y: [0, -30, 0],
      }}
      transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
      className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full blur-[120px] bg-cyan-500/20 mix-blend-screen opacity-40"
    />
    <motion.div
      animate={{
        scale: [1.2, 1, 1.2],
        x: [0, -40, 0],
        y: [0, 40, 0],
      }}
      transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
      className="absolute bottom-[-10%] right-[-10%] w-[70%] h-[70%] rounded-full blur-[140px] bg-indigo-600/20 mix-blend-screen opacity-30"
    />
    <motion.div
      animate={{
        opacity: [0.1, 0.3, 0.1],
        scale: [1, 1.1, 1],
      }}
      transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      className="absolute top-1/4 left-1/3 w-[50%] h-[50%] rounded-full blur-[100px] bg-purple-500/10 mix-blend-screen"
    />
    <motion.div
      animate={{
        opacity: [0.05, 0.15, 0.05],
        scale: [0.8, 1.2, 0.8],
      }}
      transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40%] h-[40%] rounded-full blur-[120px] bg-cyan-400/20 mix-blend-overlay"
    />
  </div>
);

const GeminiOmniAurora = () => (
  <div className="omni-aurora">
    <div className="omni-aurora-blob w-[80%] h-[80%] -top-[10%] -left-[10%]" style={{ background: '#4285f4', opacity: 0.15 }} />
    <div className="omni-aurora-blob w-[70%] h-[70%] top-[20%] right-[-10%]" style={{ background: '#a142f4', opacity: 0.12 }} />
    <div className="omni-aurora-blob w-[90%] h-[90%] -bottom-[20%] left-[10%]" style={{ background: '#ea4335', opacity: 0.1 }} />
    <div className="omni-aurora-blob w-[60%] h-[60%] bottom-[10%] right-[30%]" style={{ background: '#fbbc04', opacity: 0.08 }} />
    <div className="omni-aurora-blob w-[50%] h-[50%] top-[40%] left-[40%]" style={{ background: '#34a853', opacity: 0.07 }} />
  </div>
);

const DataStream = () => (
  <div className="absolute inset-0 pointer-events-none opacity-[0.03] z-[-5] overflow-hidden">
    {Array.from({ length: 15 }).map((_, i) => (
      <motion.div
        key={i}
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: '100vh', opacity: [0, 1, 0] }}
        transition={{ 
          duration: 10 + Math.random() * 20, 
          repeat: Infinity, 
          delay: Math.random() * 20,
          ease: "linear" 
        }}
        className="absolute text-[8px] font-mono whitespace-nowrap text-cyan-500"
        style={{ left: `${i * 7}%` }}
      >
        {Array.from({ length: 50 }).map(() => Math.round(Math.random())).join('')}
      </motion.div>
    ))}
  </div>
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthProcessing, setIsAuthProcessing] = useState(false);
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isApiKeySaved, setIsApiKeySaved] = useState(false);
  const [encryptedApiKey, setEncryptedApiKey] = useState('');
  const [aiModels, setAiModels] = useState<AiModel[]>([]);
  const [activeAiModelId, setActiveAiModelId] = useState<string | null>(null);
  const [isManagingAi, setIsManagingAi] = useState(false);
  const [newAiModel, setNewAiModel] = useState({ name: '', provider: '', model: '', apiKey: '' });
  const [editingAiModelId, setEditingAiModelId] = useState<string | null>(null);
  const [isSavingAiModels, setIsSavingAiModels] = useState(false);
  const [isTestingDrive, setIsTestingDrive] = useState(false);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [isFetchingDriveFiles, setIsFetchingDriveFiles] = useState(false);
  const [renamingDriveFileId, setRenamingDriveFileId] = useState<string | null>(null);
  const [newDriveFileName, setNewDriveFileName] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [bulletRules, setBulletRules] = useState<BulletRules>(loadSavedBulletRules);
  const [followLinkedInTrends, setFollowLinkedInTrends] = useState<boolean>(loadFollowLinkedInTrends);
  const [trendSource, setTrendSource] = useState<TrendSource>(loadTrendSource);
  const [linkedInTrendImport, setLinkedInTrendImport] = useState<TrendImportRecord | null>(loadTrendImport);
  useEffect(() => {
    try {
      localStorage.setItem(BULLET_RULES_STORAGE_KEY, JSON.stringify(bulletRules));
      localStorage.setItem(LINKEDIN_TRENDS_STORAGE_KEY, String(followLinkedInTrends));
      localStorage.setItem(TREND_SOURCE_STORAGE_KEY, trendSource);
      if (linkedInTrendImport) localStorage.setItem(TREND_IMPORT_STORAGE_KEY, JSON.stringify(linkedInTrendImport));
      else localStorage.removeItem(TREND_IMPORT_STORAGE_KEY);
    } catch {
      // Keep the settings active for this session when local storage is unavailable.
    }
  }, [bulletRules, followLinkedInTrends, trendSource, linkedInTrendImport]);
  const [isDriveConnected, setIsDriveConnected] = useState(() => {
    return localStorage.getItem('isDriveConnected') === 'true';
  });
  const [selectedDriveFolder, setSelectedDriveFolder] = useState<{id: string, name: string} | null>(() => {
    const saved = localStorage.getItem('selectedDriveFolder');
    return saved ? JSON.parse(saved) : null;
  });
  const [isSelectingFolder, setIsSelectingFolder] = useState(false);
  const [firestoreReadCount, setFirestoreReadCount] = useState<number>(() => {
    const saved = localStorage.getItem('firestoreReadCount');
    return saved ? JSON.parse(saved) : 0;
  });

  const safeGetDoc = async (docRef: any) => {
    setFirestoreReadCount(prev => {
      const next = prev + 1;
      localStorage.setItem('firestoreReadCount', JSON.stringify(next));
      return next;
    });
    return await getDoc(docRef);
  };
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() => {
    return localStorage.getItem('driveAccessToken');
  });
  const [versioningEnabled, setVersioningEnabled] = useState(() => {
    return localStorage.getItem('versioningEnabled') === 'true';
  });
  const [isAutosaveEnabled, setIsAutosaveEnabled] = useState(() => {
    return localStorage.getItem('isAutosaveEnabled') === 'true';
  });
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [lastJobId, setLastJobId] = useState<string | null>(null);
  const [showJsonViewer, setShowJsonViewer] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      }
    };

    const handleToggleJson = () => setShowJsonViewer(prev => !prev);
    const handleToggleAdmin = () => setShowAdminDashboard(prev => !prev);

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('toggle-json-viewer', handleToggleJson);
    document.addEventListener('toggle-admin-dashboard', handleToggleAdmin);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('toggle-json-viewer', handleToggleJson);
      document.removeEventListener('toggle-admin-dashboard', handleToggleAdmin);
    };
  }, []);

  const [isFetchingKeys, setIsFetchingKeys] = useState(false);

  const fetchKeysFromFirebase = async (isManual = false) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) {
      if (isManual) showToast("Please login first to fetch keys from your profile.", "error");
      return;
    }

    setIsFetchingKeys(true);
    try {
      console.log("[App] Fetching user keys from Firestore...");
      const docRef = doc(db, 'users', currentUser.uid);
      const docSnap = await getDoc(docRef);
      const docData = docSnap.exists() ? docSnap.data() : null;
      const finalEncryptedKey = docData?.encryptedApiKey || '';

      if (docData?.aiModels && Array.isArray(docData.aiModels)) {
        setAiModels(docData.aiModels);
      }

      if (finalEncryptedKey) {
        setEncryptedApiKey(finalEncryptedKey);
        setIsApiKeySaved(true);

        try {
          const idToken = await currentUser.getIdToken();
          const decryptResponse = await fetch('/api/decrypt-keys', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': idToken ? `Bearer ${idToken}` : ""
            },
            body: JSON.stringify({ encryptedKey: finalEncryptedKey })
          });

          if (decryptResponse.ok) {
            const decryptData = await decryptResponse.json();
            if (decryptData.keys) {
              setGeminiApiKey(sanitizeApiKey(decryptData.keys.gemini));
              setOpenaiApiKey(sanitizeApiKey(decryptData.keys.openai));
              if (isManual) showToast("Loaded your personal API keys from Firebase", "success");
            }
          } else {
            const errData = await decryptResponse.json().catch(() => ({}));
            if (errData.details && errData.details.includes('DECRYPTION_FAILED')) {
              setIsApiKeySaved(false);
              showToast("Saved API keys could not be decrypted. Please clean up and re-save your API keys in Profile settings.", "error");
            } else if (isManual) {
              showToast("Fetched encrypted key, but decryption failed.", "error");
            }
          }
        } catch (decryptErr) {
          console.error("Failed to decrypt keys on fetch:", decryptErr);
          if (isManual) showToast("Failed to decrypt keys.", "error");
        }
      } else {
        setEncryptedApiKey('');
        setGeminiApiKey('');
        setOpenaiApiKey('');
        setIsApiKeySaved(false);
        if (isManual) showToast("No personal API keys found in your Firebase profile.", "info");
      }
    } catch (err) {
      console.error("Error fetching keys:", err);
      if (isManual) showToast("Error fetching keys from Firebase.", "error");
    } finally {
      setIsFetchingKeys(false);
    }
  };

  const [isSyncing, setIsSyncing] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  // Add resumeSource state: 'local' (default) or 'firestore'
  const [resumeSource, setResumeSource] = useState<'local' | 'firestore'>('local');
  const isInitialLoad = useRef(true);
  const isSuitabilityCancelledRef = useRef<boolean>(false);

  // Load master resume when preference changes
  useEffect(() => {
    if (resumeSource === 'firestore' && user) {
       const loadFromFirestore = async () => {
         const docRef = doc(db, 'users', user.uid);
         const docSnap = await getDoc(docRef);
         if (docSnap.exists() && docSnap.data().masterResume) {
            const { text: reconciledText } = reconcileBundledEducationText(docSnap.data().masterResume, defaultMasterResume);
            setResumeText(reconciledText);
         }
       };
       loadFromFirestore();
    } else if (resumeSource === 'local') {
        setResumeText(JSON.stringify(defaultMasterResume, null, 2));
    }
  }, [resumeSource, user]);

  const [masterResumes, setMasterResumes] = useState<MasterResume[]>(() => {
    const saved = localStorage.getItem('masterResumes');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const { resumes, changed } = reconcileBundledEducation(parsed, defaultMasterResume);
          if (changed) {
            localStorage.setItem('masterResumes', JSON.stringify(resumes));
          }
          return resumes;
        }
      } catch {
        // Fall back to defaultMasterResume below
      }
    }
    return [{ 
      id: 'default', 
      name: 'Default Resume', 
      description: 'Main master resume', 
      data: defaultMasterResume as any, 
      createdAt: Date.now(),
      isActive: true
    }];
  });                
  const [selectedResumeId, setSelectedResumeId] = useState<string>(() => {
      const saved = localStorage.getItem('selectedResumeId');
      return saved || 'default';
  });
  const [masterComparison, setMasterComparison] = useState<MasterComparison[]>([]);
  const [marketTrendStatus, setMarketTrendStatus] = useState('');

  const handleSetActiveResume = (id: string) => {
    setMasterResumes(prev => prev.map(r => ({ ...r, isActive: r.id === id })));
    setSelectedResumeId(id);
    const selected = masterResumes.find(r => r.id === id) || masterResumes[0];
    localStorage.setItem('selectedResumeId', id);
    setResumeText(JSON.stringify(selected.data, null, 2));
  };

  const handleDuplicateResume = (id: string) => {
    setMasterResumes(prev => {
      if (prev.length >= 25) return prev;
      const resumeToDuplicate = prev.find(r => r.id === id);
      if (!resumeToDuplicate) return prev;
      const newResume: MasterResume = {
        ...resumeToDuplicate,
        id: Date.now().toString(),
        name: `${resumeToDuplicate.name} (Copy)`,
        createdAt: Date.now(),
        isActive: false
      };
      return [...prev, newResume];
    });
  };

  const [resumeText, setResumeText] = useState(() => {
    const selected = masterResumes.find(r => r.id === selectedResumeId) || masterResumes[0];
    return (selected && selected.data) ? JSON.stringify(selected.data, null, 2) : "{}";
  });

  useEffect(() => {
    if (isInitialLoad.current) return;
    if (user) setHasUnsavedChanges(true);
  }, [resumeText, customPrompt, bulletRules, followLinkedInTrends, trendSource, linkedInTrendImport, isDriveConnected, versioningEnabled, isAutosaveEnabled, selectedDriveFolder, driveAccessToken, user, masterResumes]);
  const [jobDescription, setJobDescription] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const activeTabOrigin = location.pathname.substring(1).split('/')[0] || 'build';
  const activeTab = activeTabOrigin as 'build' | 'profile' | 'tools';
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [targetRole, setTargetRole] = useState('');
  const [targetCompany, setTargetCompany] = useState('none');
  const [brainDump, setBrainDump] = useState('');
  const deferredJobDescription = useDeferredValue(jobDescription);
  const trendPreview = useMemo(
    () => followLinkedInTrends
      ? curatedTrends(targetRole || 'Professional Candidate', deferredJobDescription)
      : null,
    [followLinkedInTrends, targetRole, deferredJobDescription]
  );
  useEffect(() => {
    // The last run's source line describes a different source once these change.
    setMarketTrendStatus('');
  }, [trendSource, followLinkedInTrends, linkedInTrendImport]);
  const [companyName, setCompanyName] = useState('');
  const [mode, setMode] = useState<OptimizationMode>('balanced');
  const [fastMode, setFastMode] = useState(false);
  const [recruiterSimulationMode, setRecruiterSimulationMode] = useState(false);
  const [selectedAudiences, setSelectedAudiences] = useState<string[]>(['microsoft']);
  const [autoAudienceEnabled, setAutoAudienceEnabled] = useState(() => localStorage.getItem('nexus_auto_audience') !== 'false');
  const [audienceDecision, setAudienceDecision] = useState<AudienceDecision | null>(null);
  const manualAudienceFingerprint = useRef<string | null>(null);
  const audienceRequest = useRef(0);
  const audienceInputs = useRef({ jobDescription, targetRole });
  audienceInputs.current = { jobDescription, targetRole };
  useEffect(() => {
    try { localStorage.setItem('nexus_auto_audience', String(autoAudienceEnabled)); }
    catch (error) { console.warn("Audience preference could not be saved:", error); }
  }, [autoAudienceEnabled]);
  const [customAudience, setCustomAudience] = useState('');
  const [isAudienceDropdownOpen, setIsAudienceDropdownOpen] = useState(false);
  const [isAudienceDetailsOpen, setIsAudienceDetailsOpen] = useState(false);
  const [audiencePopoverPosition, setAudiencePopoverPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 0 });
  const audienceControlRef = useRef<HTMLDivElement>(null);
  const audienceCaretRef = useRef<HTMLButtonElement>(null);
  const audiencePopoverRef = useRef<HTMLDivElement>(null);
  const audienceFieldRef = useRef<HTMLButtonElement>(null);
  const currentAudienceFingerprint = useMemo(() => jdFingerprint(jobDescription, targetRole), [jobDescription, targetRole]);
  const currentAudienceDecision = audienceDecision?.fingerprint === currentAudienceFingerprint ? audienceDecision : null;
  const isAutomaticAudienceSelection = selectionMatchesDecision(
    currentAudienceDecision, selectedAudiences, currentAudienceFingerprint,
    manualAudienceFingerprint.current === currentAudienceFingerprint,
  );
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const companyDropdownRef = useRef<HTMLDivElement>(null);
  const audienceDropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jdTextareaRef = useRef<HTMLTextAreaElement>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up URL parameters if they exist (like ?origin=...)
  useEffect(() => {
    if (window.location.search) {
      const url = new URL(window.location.href);
      url.search = '';
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('versioningEnabled', versioningEnabled.toString());
    localStorage.setItem('isAutosaveEnabled', isAutosaveEnabled.toString());
    localStorage.setItem('selectedDriveFolder', selectedDriveFolder ? JSON.stringify(selectedDriveFolder) : '');
    localStorage.setItem('driveAccessToken', driveAccessToken || '');
    localStorage.setItem('masterResumes', JSON.stringify(masterResumes));
  }, [versioningEnabled, isAutosaveEnabled, selectedDriveFolder, driveAccessToken, masterResumes]);

  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ message: string, onConfirm: () => void, onCancel: () => void } | null>(null);

  useEffect(() => {
    setEngineConfig(prev => ({
      ...prev,
      gemini: { ...prev.gemini, apiKey: encryptedApiKey || sanitizeApiKey(geminiApiKey) },
      openai: { ...prev.openai, apiKey: encryptedApiKey || sanitizeApiKey(openaiApiKey) },
    }));
  }, [encryptedApiKey, geminiApiKey, openaiApiKey]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const docRef = doc(db, 'users', currentUser.uid);
          const docSnap = await getDoc(docRef).catch(err => {
            handleFirestoreError(err, OperationType.GET, 'users/' + currentUser.uid);
            return undefined;
          });
          
          let hasUserKey = false;
          if (docSnap && docSnap.exists()) {
            const data = docSnap.data();
            setShowTermsModal(false);
            if (data.masterResumes && Array.isArray(data.masterResumes) && data.masterResumes.length > 0) {
              const { resumes: reconciledResumes, changed } = reconcileBundledEducation(data.masterResumes, defaultMasterResume);
              setMasterResumes(reconciledResumes);
              localStorage.setItem('masterResumes', JSON.stringify(reconciledResumes));
              const activeMaster = reconciledResumes.find((r: MasterResume) => r.id === selectedResumeId) || reconciledResumes.find((r: MasterResume) => r.isActive) || reconciledResumes[0];
              if (changed && activeMaster?.data) {
                setResumeText(JSON.stringify(activeMaster.data, null, 2));
                void setDoc(doc(db, 'users', currentUser.uid), { masterResumes: reconciledResumes, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
              }
              
              // If we just loaded from Firestore, don't trigger an immediate sync back
              isInitialLoad.current = true; 
              setHasUnsavedChanges(false);
              
              // Re-enable tracking after a short delay
              setTimeout(() => {
                isInitialLoad.current = false;
              }, 1000);
            } else if (data.masterResume) {
              // Backward compatibility
              const { text: reconciledText, changed } = reconcileBundledEducationText(data.masterResume, defaultMasterResume);
              setResumeText(reconciledText);
              if (changed) {
                void setDoc(doc(db, 'users', currentUser.uid), { masterResume: reconciledText, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
              }
            }
            if (data.customPrompt) {
              setCustomPrompt(data.customPrompt);
            }
            const savedBulletRules = normalizeBulletRules(data.bulletRules);
            if (savedBulletRules) {
              // Migrate older dense default (32 bullets / 6-7 recent / 4-5 platform) to uncrowded 2-page defaults
              const isLegacyDefault = isLegacyBulletRulesDefault(savedBulletRules);
              const nextRules = isLegacyDefault ? defaultBulletRules() : savedBulletRules;
              setBulletRules(nextRules);
              if (isLegacyDefault) {
                void setDoc(doc(db, 'users', currentUser.uid), { bulletRules: nextRules, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
              }
            }
            if (typeof data.followLinkedInTrends === 'boolean') {
              setFollowLinkedInTrends(data.followLinkedInTrends);
            }
            if (data.trendSource === 'market' || data.trendSource === 'linkedin-import') {
              setTrendSource(data.trendSource);
            }
            // An explicit null means the import was removed on another device; an invalid value is ignored.
            if (data.linkedInTrendImport === null) {
              setLinkedInTrendImport(null);
            } else {
              const savedImport = normalizeTrendImportRecord(data.linkedInTrendImport);
              if (savedImport) setLinkedInTrendImport(savedImport);
            }
            if (data.settings) {
              if (typeof data.settings.versioningEnabled === 'boolean') {
                setVersioningEnabled(data.settings.versioningEnabled);
              }
              if (typeof data.settings.isAutosaveEnabled === 'boolean') {
                setIsAutosaveEnabled(data.settings.isAutosaveEnabled);
              }
              if (typeof data.settings.isDriveConnected === 'boolean') {
                setIsDriveConnected(data.settings.isDriveConnected);
              }
              if (data.settings.selectedDriveFolder) {
                setSelectedDriveFolder(data.settings.selectedDriveFolder);
              }
            }

            if (data.encryptedApiKey) {
              hasUserKey = true;
              setEncryptedApiKey(data.encryptedApiKey);
              setIsApiKeySaved(true);
              
              // Decrypt keys for the UI if possible
              try {
                const decryptResponse = await fetch('/api/decrypt-keys', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ encryptedKey: data.encryptedApiKey })
                });
                if (decryptResponse.ok) {
                  const decryptData = await decryptResponse.json();
                  if (decryptData.keys) {
                    if (decryptData.keys.gemini) setGeminiApiKey(decryptData.keys.gemini);
                    if (decryptData.keys.openai) setOpenaiApiKey(decryptData.keys.openai);
                  }
                } else {
                  const errData = await decryptResponse.json().catch(() => ({}));
                  if (errData?.details?.includes('DECRYPTION_FAILED')) {
                    setIsApiKeySaved(false);
                    showToast("Saved API keys could not be decrypted. Please re-save them in Profile settings or AI Model Manager.", "error");
                  }
                }
              } catch (decryptErr) {
                console.error("Failed to decrypt keys on load:", decryptErr);
              }
            }

            if (data.aiModels && Array.isArray(data.aiModels)) {
              setAiModels(data.aiModels);
              if (!activeAiModelId) {
                const active = data.aiModels.find((m: AiModel) => m.isActive);
                if (active) setActiveAiModelId(active.id);
                else if (data.aiModels.length > 0) setActiveAiModelId(data.aiModels[0].id);
              }
            }

            if (data.driveAccessToken) {
              setDriveAccessToken(data.driveAccessToken);
              setIsDriveConnected(true);
            }
          }
          
              if (!hasUserKey) {
                setEncryptedApiKey('');
                setGeminiApiKey('');
                setOpenaiApiKey('');
                setIsApiKeySaved(false);
              }
            } catch (err) {
              console.error("Error fetching profile:", err);
            }
          } else {
            setEncryptedApiKey('');
            setGeminiApiKey('');
            setOpenaiApiKey('');
            setIsApiKeySaved(false);
            setDriveAccessToken(null);
            setIsDriveConnected(false);
            setShowTermsModal(false);
          }
      setIsAuthReady(true);
      // Allow state to settle before tracking changes
      setTimeout(() => {
        isInitialLoad.current = false;
        setHasUnsavedChanges(false);
      }, 500);
    });
    return () => unsubscribe();
  }, []);

  const handleTestDrive = async () => {
    setIsTestingDrive(true);
    try {
      const url = driveAccessToken 
        ? `/api/test-drive?accessToken=${driveAccessToken}` 
        : '/api/test-drive';
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        showToast(data.message, 'success');
        fetchDriveFiles();
      } else {
        if (data.error && data.error.includes('AUTH_EXPIRED')) {
          setDriveAccessToken(null);
        }
        showToast(data.error || 'Connection failed', 'error');
      }
    } catch (err) {
      showToast('Failed to reach server', 'error');
    } finally {
      setIsTestingDrive(false);
    }
  };

  const fetchDriveFiles = async () => {
    if (!driveAccessToken) {
      console.warn("Attempted to fetch drive files without access token.");
      showToast("Please connect your Google Drive account first.", "info");
      return;
    }
    setIsFetchingDriveFiles(true);
    try {
      const url = `/api/list-drive-files?accessToken=${driveAccessToken}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Drive list error: ${response.status}`);
      }
      const data = await response.json();
      if (data.success) {
        setDriveFiles(data.files);
      } else if (data.error && (data.error.includes('AUTH_EXPIRED') || data.error.includes('invalid authentication credentials'))) {
        setDriveAccessToken(null);
        localStorage.removeItem('driveAccessToken');
        setIsDriveConnected(false);
        localStorage.setItem('isDriveConnected', 'false');
        showToast("Your Google Drive session has expired. Please reconnect.", "error");
      }
    } catch (err: any) {
      console.error('Failed to fetch Drive files:', err);
      if (err.message.includes('401') || err.message.includes('403')) {
        setDriveAccessToken(null);
        localStorage.removeItem('driveAccessToken');
        setIsDriveConnected(false);
        localStorage.setItem('isDriveConnected', 'false');
      }
    } finally {
      setIsFetchingDriveFiles(false);
    }
  };

  const handleRenameDriveFile = async (fileId: string) => {
    if (!newDriveFileName.trim()) return;
    try {
      const response = await fetch('/api/rename-drive-file', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          fileId, 
          newName: newDriveFileName,
          accessToken: driveAccessToken 
        })
      });
      const data = await response.json();
      if (data.success) {
        showToast('File renamed successfully', 'success');
        setRenamingDriveFileId(null);
        setNewDriveFileName('');
        fetchDriveFiles();
      } else {
        if (data.error && data.error.includes('AUTH_EXPIRED')) {
          setDriveAccessToken(null);
        }
        showToast(data.error || 'Failed to rename file', 'error');
      }
    } catch (err) {
      showToast('Failed to rename file', 'error');
    }
  };

  const handleDeleteDriveFile = async (fileId: string) => {
    setConfirmDialog({
      message: "Are you sure you want to delete this file from Google Drive? This action cannot be undone.",
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const response = await fetch('/api/delete-drive-file', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              fileId,
              accessToken: driveAccessToken 
            })
          });
          const data = await response.json();
          if (data.success) {
            showToast('File deleted successfully', 'success');
            fetchDriveFiles();
          } else {
            if (data.error && data.error.includes('AUTH_EXPIRED')) {
              setDriveAccessToken(null);
            }
            showToast(data.error || 'Failed to delete file', 'error');
          }
        } catch (err) {
          showToast('Failed to delete file', 'error');
        }
      },
      onCancel: () => setConfirmDialog(null)
    });
  };

  useEffect(() => {
    if (driveAccessToken) {
      fetchDriveFiles();
    }
  }, [driveAccessToken]);

  const handleGoogleLogin = async () => {
    if (isAuthProcessing) return;
    setIsAuthProcessing(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive');
      console.log("[Nexus AI] Initiating Google Popup...");
      const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      console.log("[Nexus AI] Google Result Success");
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken && auth.currentUser) {
        setDriveAccessToken(credential.accessToken);
        await setDoc(doc(db, 'users', auth.currentUser.uid), {
          driveAccessToken: credential.accessToken,
          settings: { isDriveConnected: true }
        }, { merge: true });
        showToast('Connected to Google successfully!', 'success');
      }
    } catch (err: any) {
      console.error('Google login error:', err);
      let msg = 'Google login failed. Please try again.';
      if (err.code === 'auth/popup-closed-by-user') {
        msg = 'Login cancelled: Popup was closed before completion.';
      } else if (err.code === 'auth/cancelled-popup-request') {
        msg = 'Another login attempt is already in progress.';
      } else if (err.code === 'auth/unauthorized-domain') {
        msg = 'Domain not authorized. Please add this domain to your Firebase Authorized Domains list.';
      } else if (err.message) {
        msg = `Google error: ${err.message}`;
      }
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsAuthProcessing(false);
    }
  };

  const handleConnectDrive = async () => {
    if (isAuthProcessing) return;
    setIsAuthProcessing(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive');
      provider.setCustomParameters({ prompt: 'select_account' });
      
      const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setDriveAccessToken(credential.accessToken);
        setIsDriveConnected(true);
        localStorage.setItem('isDriveConnected', 'true');
        // Save token to Firestore for cross-device autoconnect
        if (user) {
          await setDoc(doc(db, 'users', user.uid), {
            userId: user.uid,
            driveAccessToken: credential.accessToken,
            settings: { isDriveConnected: true }
          }, { merge: true });
        }
        showToast('Google Drive connected successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Drive connection error:', error);
      if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        showToast('Connection cancelled.', 'error');
      } else if (error.code === 'auth/unauthorized-domain') {
        showToast('This domain is not authorized for Google Drive access.', 'error');
      } else {
        showToast(`Failed to connect Drive: ${error.message || 'Unknown error'}`, 'error');
      }
    } finally {
      setIsAuthProcessing(false);
    }
  };

  const handleLogin = async () => {
    setIsAuthModalOpen(true);
  };

  const handleEmailLogin = async (email: string, pass: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err: any) {
      console.error("Email Login Error:", err);
      let msg = "Failed to login.";
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = "Invalid email or password.";
      }
      throw new Error(msg);
    }
  };

  const handleEmailSignUp = async (email: string, pass: string) => {
    try {
      await createUserWithEmailAndPassword(auth, email, pass);
      showToast("Account created successfully!", "success");
    } catch (err: any) {
      console.error("Sign Up Error:", err);
      let msg = "Failed to create account.";
      if (err.code === 'auth/email-already-in-use') {
        msg = "Email already in use.";
      } else if (err.code === 'auth/weak-password') {
        msg = "Password is too weak.";
      }
      throw new Error(msg);
    }
  };

  const handlePasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      showToast("Password reset email sent!", "info");
    } catch (err: any) {
      console.error("Reset Password Error:", err);
      throw new Error("Failed to send reset email.");
    }
  };

  // Sync all user data to Firestore
  const syncAllData = async (silent = false) => {
    if (!user) return;
    setIsSyncing(true);
    try {
      const docRef = doc(db, 'users', user.uid);
      const dataToSync: any = {
        userId: user.uid,
        masterResumes: masterResumes, // Sync array of resumes
        aiModels,
        customPrompt: customPrompt || "",
        bulletRules,
        followLinkedInTrends,
        trendSource,
        linkedInTrendImport: linkedInTrendImport ?? null,
        settings: {
          versioningEnabled,
          isAutosaveEnabled,
          isDriveConnected: !!driveAccessToken || isDriveConnected
        },
        updatedAt: serverTimestamp()
      };
      
      if (typeof selectedDriveFolder !== 'undefined' && selectedDriveFolder !== null) {
        dataToSync.settings.selectedDriveFolder = selectedDriveFolder;
      }
      if (driveAccessToken) {
        dataToSync.driveAccessToken = driveAccessToken;
      }
      
      // Use setDoc for standard sync
      await setDoc(docRef, dataToSync, { merge: true });
      setHasUnsavedChanges(false);
      if (!silent) showToast('All data synced successfully', 'success');
    } catch (err) {
      console.error("Sync Error:", err);
      if (!silent) showToast('Failed to sync data', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Debounced auto-sync
  useEffect(() => {
    if (!user || !hasUnsavedChanges) return;

    const timeoutId = setTimeout(() => {
      syncAllData(true);
    }, 2000); // Sync 2 seconds after last change

    return () => clearTimeout(timeoutId);
  }, [hasUnsavedChanges, user, resumeText, customPrompt, bulletRules, followLinkedInTrends, trendSource, linkedInTrendImport, isDriveConnected, versioningEnabled, isAutosaveEnabled, selectedDriveFolder, driveAccessToken, masterResumes, aiModels]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (user) {
        signOut(auth);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [user]);

  const handleLogout = async () => {
    try {
      await syncAllData();
      clearInputs();
      await signOut(auth);
    } catch (err) {
      console.error("Logout Error:", err);
    }
  };

  // ============================================================================
  // AI Manager - CRUD for AI models synced to Firestore
  // ============================================================================

  const saveAiModelsToFirestore = async (models: AiModel[]) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) return;
    setIsSavingAiModels(true);
    try {
      // Save directly via authenticated Firestore client SDK so it works both locally and in Cloud Run
      await setDoc(doc(db, 'users', currentUser.uid), {
        userId: currentUser.uid,
        aiModels: models,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setIsSavingAiModels(false);
      showToast("AI models saved to cloud", "success");
    } catch (err: any) {
      setIsSavingAiModels(false);
      console.error("Error saving AI models:", err);
      showToast(err.message || "Failed to save AI models to cloud", "error");
    }
  };

  const deleteAiModelFromFirestore = async (id: string) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) return;
    try {
      const updated = aiModels.filter(m => m.id !== id);
      await setDoc(doc(db, 'users', currentUser.uid), {
        userId: currentUser.uid,
        aiModels: updated,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setAiModels(updated);
      if (activeAiModelId === id) {
        const nextActive = updated.find(m => m.isActive) || updated[0] || null;
        setActiveAiModelId(nextActive ? nextActive.id : null);
      }
      showToast("AI model deleted", "success");
    } catch (err: any) {
      console.error("Error deleting AI model:", err);
      showToast(err.message || "Failed to delete AI model", "error");
    }
  };

  const addAiModel = () => {
    const trimmedName = newAiModel.name.trim();
    const normalizedProvider = normalizeAiProvider(newAiModel.provider);
    const trimmedModel = newAiModel.model.trim();
    const trimmedKey = sanitizeApiKey(newAiModel.apiKey);

    if (!trimmedName || !newAiModel.provider.trim() || !trimmedModel || !trimmedKey) {
      showToast("Please fill in all fields with a valid API key", "error");
      return;
    }
    if (!normalizedProvider) {
      showToast("Unsupported provider. Please use 'gemini' or 'openai'.", "error");
      return;
    }
    const model: AiModel = {
      id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      provider: normalizedProvider,
      model: trimmedModel,
      apiKey: trimmedKey,
      isActive: aiModels.length === 0,
      createdAt: Date.now()
    };
    const updated = [...aiModels, model];
    setAiModels(updated);
    setNewAiModel({ name: '', provider: '', model: '', apiKey: '' });
    setEditingAiModelId(null);
    if (model.isActive) setActiveAiModelId(model.id);
    showToast(`AI model "${model.name}" added`, "success");
    // Auto-save to Firestore
    if (user) void saveAiModelsToFirestore(updated);
  };

  const updateAiModel = (id: string, updates: Partial<AiModel>) => {
    const updated = aiModels.map(m => {
      if (m.id === id) return { ...m, ...updates };
      return updates.isActive ? { ...m, isActive: false } : m;
    });
    setAiModels(updated);
    if (updates.isActive) {
      setActiveAiModelId(id);
    }
    setEditingAiModelId(null);
    showToast("AI model updated", "success");
    if (user) void saveAiModelsToFirestore(updated);
  };

  const toggleActiveAiModel = (id: string) => {
    const updated = aiModels.map(m => ({ ...m, isActive: m.id === id }));
    setAiModels(updated);
    setActiveAiModelId(id);
    if (user) void saveAiModelsToFirestore(updated);
  };

  const handleCleanupFirebaseKeys = async (includeAiModels = true) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) {
      showToast("Please login first.", "error");
      return;
    }

    setIsSavingProfile(true);
    try {
      const payload: Record<string, any> = {
        userId: currentUser.uid,
        encryptedApiKey: '',
        updatedAt: serverTimestamp(),
      };
      if (includeAiModels) {
        payload.aiModels = [];
      }

      await setDoc(doc(db, 'users', currentUser.uid), payload, { merge: true }).catch(err =>
        handleFirestoreError(err, OperationType.WRITE, 'users/' + currentUser.uid)
      );

      setGeminiApiKey('');
      setOpenaiApiKey('');
      setEncryptedApiKey('');
      setIsApiKeySaved(false);
      if (includeAiModels) {
        setAiModels([]);
        setActiveAiModelId(null);
      }
      setEngineConfig(prev => ({
        ...prev,
        gemini: { ...prev.gemini, apiKey: '' },
        openai: { ...prev.openai, apiKey: '' },
      }));

      showToast(
        includeAiModels
          ? "Old Firebase API keys & AI Manager keys cleaned up. Enter your new Paid API key below."
          : "Saved Firebase API keys cleared.",
        "success"
      );
    } catch (err) {
      console.error("Error cleaning up Firebase keys:", err);
      showToast("Failed to clean up Firebase keys.", "error");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveProfile = async () => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) {
      showToast("Please login first.", "error");
      return;
    }

    setIsSavingProfile(true);
    try {
      let finalEncryptedKey = encryptedApiKey;
      let updatedAiModels = aiModels;

      const cleanOpenai = sanitizeApiKey(openaiApiKey);
      const cleanGemini = sanitizeApiKey(geminiApiKey);
      if (cleanOpenai || cleanGemini) {
        const keysToEncrypt = JSON.stringify({
          gemini: cleanGemini,
          openai: cleanOpenai
        });

        const response = await fetch('/api/encrypt-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey: keysToEncrypt
          })
        });
        if (!response.ok) throw new Error("Failed to encrypt API keys");
        const data = await response.json();
        finalEncryptedKey = data.encryptedKey;
        setEncryptedApiKey(finalEncryptedKey);
        setGeminiApiKey(cleanGemini);
        setOpenaiApiKey(cleanOpenai);
        setIsApiKeySaved(true);

        // Keep any existing AI Manager models synced with the newly saved key so an older Free key doesn't override it
        if (aiModels.length > 0) {
          updatedAiModels = aiModels.map(m => {
            const prov = normalizeAiProvider(m.provider);
            if (prov === 'gemini' && cleanGemini) return { ...m, apiKey: cleanGemini };
            if (prov === 'openai' && cleanOpenai) return { ...m, apiKey: cleanOpenai };
            return m;
          });
          setAiModels(updatedAiModels);
        }
      } else {
        finalEncryptedKey = '';
        setEncryptedApiKey('');
        setIsApiKeySaved(false);
      }

      const profileUpdate: Record<string, any> = {
        userId: currentUser.uid,
        encryptedApiKey: finalEncryptedKey,
        aiModels: updatedAiModels,
        customPrompt: customPrompt,
        bulletRules,
        followLinkedInTrends,
        trendSource,
        linkedInTrendImport: linkedInTrendImport ?? null,
        settings: {
          versioningEnabled,
          isAutosaveEnabled,
          isDriveConnected: !!driveAccessToken || isDriveConnected
        },
        updatedAt: serverTimestamp()
      };
      if (resumeText) {
        profileUpdate.masterResumes = masterResumes;
      }

      await setDoc(doc(db, 'users', currentUser.uid), profileUpdate, { merge: true }).catch(err =>
        handleFirestoreError(err, OperationType.WRITE, 'users/' + currentUser.uid)
      );

      showToast(
        cleanGemini || cleanOpenai
          ? "New API keys encrypted and updated on Firebase."
          : "Profile settings saved to Firebase.",
        "success"
      );
    } catch (err) {
      console.error("Error saving profile:", err);
      showToast("Failed to save API settings to Firebase.", "error");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResetKeys = async () => {
    if (!user) return;
    
    setConfirmDialog({
      message: "Are you sure you want to clear your saved API keys? You will need to re-enter them.",
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          await setDoc(doc(db, 'users', user.uid), {
            userId: user.uid,
            encryptedApiKey: "",
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, 'users/' + user.uid));
          setOpenaiApiKey('');
          setGeminiApiKey('');
          setEncryptedApiKey('');
          setIsApiKeySaved(false);
          showToast("API keys cleared successfully.", "success");
        } catch (err) {
          console.error("Error resetting keys:", err);
          showToast("Failed to reset keys.", "error");
        }
      },
      onCancel: () => setConfirmDialog(null)
    });
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (audienceDropdownRef.current && !audienceDropdownRef.current.contains(event.target as Node)) {
        setIsAudienceDropdownOpen(false);
      }
    };

    if (isAudienceDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAudienceDropdownOpen]);
  useLayoutEffect(() => {
    if (!isAudienceDetailsOpen) return;
    const reposition = () => {
      const anchor = audienceControlRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(320, window.innerWidth - 16);
      const top = Math.min(anchor.bottom + 6, window.innerHeight - 8);
      setAudiencePopoverPosition({
        top, left: Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8)), width,
        maxHeight: Math.max(0, Math.min(window.innerHeight * 0.6, window.innerHeight - top - 8)),
      });
    };
    const popover = audiencePopoverRef.current;
    const isInside = (node: unknown) => node instanceof Node &&
      (!!audienceControlRef.current?.contains(node) || !!popover?.contains(node));
    // Outside clicks only close; moving focus here would steal it from the clicked control.
    const outside = (event: PointerEvent) => {
      if (!isInside(event.target)) setIsAudienceDetailsOpen(false);
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsAudienceDetailsOpen(false);
        audienceCaretRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== 'Tab' || !popover?.contains(document.activeElement)) return;
      const focusable = Array.from(popover.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), summary, a[href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter(el => el.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === popover || !first)) {
        event.preventDefault();
        audienceCaretRef.current?.focus({ preventScroll: true });
      } else if (!event.shiftKey && (active === last || !last)) {
        event.preventDefault();
        setIsAudienceDetailsOpen(false);
        audienceFieldRef.current?.focus({ preventScroll: true });
      }
    };
    const focusout = (event: FocusEvent) => {
      if (event.relatedTarget && !isInside(event.relatedTarget)) setIsAudienceDetailsOpen(false);
    };
    reposition();
    popover?.focus({ preventScroll: true });
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keydown);
    popover?.addEventListener('focusout', focusout);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', keydown);
      popover?.removeEventListener('focusout', focusout);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [isAudienceDetailsOpen]);
  const { state: formattingState, dispatch: formattingDispatch } = useFormatting();
  const { activeSection, styles: sectionStyles } = formattingState;
  const { 
    data,
    isOptimizing, 
    setIsOptimizing, 
    setData, 
    pages,
    results,
    setResults,
    activeAudience,
    setActiveAudience,
    currentOptimizingEngine,
    setCurrentOptimizingEngine
  } = useResumeStore();

  const [linkedInUrl, setLinkedInUrl] = useState(() => localStorage.getItem('linkedInUrl') || '');
  const [linkedInPdfText, setLinkedInPdfText] = useState(() => localStorage.getItem('linkedInPdfText') || '');
  const [linkedInFileName, setLinkedInFileName] = useState(() => localStorage.getItem('linkedInFileName') || '');
  const [jobUrl, setJobUrl] = useState('');
  const [isExtractingLinkedIn, setIsExtractingLinkedIn] = useState(false);
  const [isCareerToolActive, setIsCareerToolActive] = useState(false);
  const [isAdditionalToolActive, setIsAdditionalToolActive] = useState(false);
  const [isFetchingJob, setIsFetchingJob] = useState(false);
  const [suitabilityResult, setSuitabilityResult] = useState<SuitabilityResult | null>(null);
  const [multiSuitabilityResults, setMultiSuitabilityResults] = useState<Record<string, SuitabilityResult>>({});
  const [isCheckingSuitability, setIsCheckingSuitability] = useState(false);

  // Profile Overrides
  const [profileName, setProfileName] = useState(() => localStorage.getItem('profileName') || '');
  const [profileLocation, setProfileLocation] = useState(() => localStorage.getItem('profileLocation') || 'Hyderabad, Telangana, India');
  const [profileEmail, setProfileEmail] = useState(() => localStorage.getItem('profileEmail') || '');
  const [profilePhone, setProfilePhone] = useState(() => localStorage.getItem('profilePhone') || '');
  const [profileLinkedIn, setProfileLinkedIn] = useState(() => localStorage.getItem('profileLinkedIn') || '');
  const [profileLinkedInText, setProfileLinkedInText] = useState(() => localStorage.getItem('profileLinkedInText') || '');
  
  const [isResumePersistent, setIsResumePersistent] = useState(() => localStorage.getItem('isResumePersistent') !== 'false');

  useEffect(() => {
    localStorage.setItem('profileName', profileName || '');
    localStorage.setItem('profileLocation', profileLocation || '');
    localStorage.setItem('profileEmail', profileEmail || '');
    localStorage.setItem('profilePhone', profilePhone || '');
    localStorage.setItem('profileLinkedIn', profileLinkedIn || '');
    localStorage.setItem('profileLinkedInText', profileLinkedInText || '');
    
    // Save resume text depending on persistence setting
    if (isResumePersistent) {
      if (resumeText) {
        localStorage.setItem('resumeText', resumeText);
      } else {
        localStorage.removeItem('resumeText');
      }
      sessionStorage.removeItem('resumeText');
    } else {
      localStorage.removeItem('resumeText');
      if (resumeText) {
        sessionStorage.setItem('resumeText', resumeText);
      } else {
        sessionStorage.removeItem('resumeText');
      }
    }
    localStorage.setItem('isResumePersistent', isResumePersistent ? 'true' : 'false');
    
    localStorage.setItem('linkedInUrl', linkedInUrl || '');
    localStorage.setItem('linkedInPdfText', linkedInPdfText || '');
    localStorage.setItem('linkedInFileName', linkedInFileName || '');
  }, [
    profileName, 
    profileLocation, 
    profileEmail, 
    profilePhone, 
    profileLinkedIn, 
    profileLinkedInText, 
    resumeText, 
    isResumePersistent,
    linkedInUrl, 
    linkedInPdfText, 
    linkedInFileName
  ]);

  const [isDarkMode, setIsDarkMode] = useState(true);
  const [resumeVersions, setResumeVersions] = useState<any[]>([]);

  useEffect(() => {
    /*
    if (user) {
      const loadVersions = async () => {
        const q = query(collection(db, 'users', user.uid, 'resumeVersions'), orderBy('timestamp', 'desc'));
        const querySnapshot = await getDocs(q).catch(err => {
          handleFirestoreError(err, OperationType.LIST, 'users/' + user.uid + '/resumeVersions');
          return undefined;
        });
        if (querySnapshot) {
          const versions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setResumeVersions(versions);
        }
      };
      loadVersions();
    } else {
      setResumeVersions([]);
    }
    */
  }, [user]);

  // Auto-fetch Job Description when a URL is pasted
  useEffect(() => {
    const timer = setTimeout(() => {
      const isValidUrl = (url: string) => {
        try {
          return Boolean(new URL(url));
        } catch (e) {
          return false;
        }
      };

      if (jobUrl && isValidUrl(jobUrl) && !jobDescription && !isFetchingJob) {
        handleFetchJobDescription();
      }
    }, 1000); // Wait 1 second after typing stops

    return () => clearTimeout(timer);
  }, [jobUrl]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }, [isDarkMode]);

  // Sync results with ResumeStore
  useEffect(() => {
    const res = activeAudience ? results[activeAudience] : null;
    if (res) {
      const newData: ResumeData = {
        personal_info: {
          name: profileName || res.personal_info?.name || '',
          location: profileLocation || res.personal_info?.location || '',
          email: profileEmail || res.personal_info?.email || '',
          phone: profilePhone || res.personal_info?.phone || '',
          linkedin: profileLinkedIn || res.personal_info?.linkedin || '',
          linkedinText: profileLinkedInText || res.personal_info?.linkedinText || '',
          summary: res.summary || ''
        },
        experience: (res.experience || []).map((e: any, i: number) => ({ ...e, id: `exp_${i}` })),
        skills: (res.skills || {}) as any,
        education: (res.education && res.education.length > 0) ? res.education as any : data.education,
        projects: (res.projects && res.projects.length > 0) 
          ? res.projects?.map((p: any) => typeof p === 'string' ? p : { title: (p as any).title, description: (p as any).description, isOptional: true as const }) as any
          : data.projects,
        certifications: res.certifications || []
      };

      // Use a more robust comparison to avoid infinite loops
      const currentDataStr = JSON.stringify(data);
      const newDataStr = JSON.stringify(newData);
      
      if (currentDataStr !== newDataStr) {
        setData(newData);
      }
    }
  }, [activeAudience, results, setData, profileName, profileLocation, profileEmail, profilePhone, profileLinkedIn, profileLinkedInText, data]);

  const overflow = detectOverflow(pages);
  const [expandedReports, setExpandedReports] = useState<Record<string, boolean>>({});
  const [showInsights, setShowInsights] = useState(true);
  
  const [engineConfig, setEngineConfig] = useState<Record<string, any>>({
    gemini: { 
      model: DEFAULT_GEMINI_MODEL, 
      apiKey: sanitizeApiKey(typeof process !== 'undefined' ? process.env.GEMINI_API_KEY : '') 
    },
    openai: { 
      model: 'gpt-4o', 
      apiKey: sanitizeApiKey(typeof process !== 'undefined' ? process.env.OPENAI_API_KEY : '') 
    },
    production: { model: 'auto', apiKey: '' }
  });
  const [selectedEngine, setSelectedEngine] = useState<'gemini' | 'openai' | 'hybrid-gemini' | 'hybrid-openai'>('gemini');
  const [showEngineSettings, setShowEngineSettings] = useState(false);
  
  const getSectionStyle = (sectionId: string) => {
    const style = sectionStyles[sectionId] || {};
    return { ...DEFAULT_STYLE, ...style };
  };

  const [configWidth, setConfigWidth] = useState(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1600) return 30;
      if (window.innerWidth >= 1200) return 35;
      return 40;
    }
    return 40;
  }); // percentage
  const [isResizingWidth, setIsResizingWidth] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isAutoZoom, setIsAutoZoom] = useState(true);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState(() => {
    const saved = localStorage.getItem('activeThemeId');
    if (saved) {
      return BACKGROUND_THEMES.find(t => t.id === saved) || BACKGROUND_THEMES[0];
    }
    return BACKGROUND_THEMES[0];
  });

  const getThemeStyles = () => {
    const isInfoGeneus = activeTheme.id === 'infogeneus';
    return {
      primary: isInfoGeneus ? 'cyan-500' : 'emerald-500',
      primaryText: isInfoGeneus ? 'text-cyan-400' : 'text-emerald-400',
      primaryBg: isInfoGeneus ? 'bg-cyan-500' : 'bg-emerald-500',
      primaryBorder: isInfoGeneus ? 'border-cyan-500/20' : 'border-emerald-500/20',
      primaryShadow: isInfoGeneus ? 'shadow-cyan-500/20' : 'shadow-emerald-500/20',
      primaryGlow: isInfoGeneus ? 'shadow-cyan-500/10' : 'shadow-emerald-500/10',
      secondary: isInfoGeneus ? 'indigo-400' : 'rose-400',
      secondaryText: isInfoGeneus ? 'text-indigo-400' : 'text-rose-400',
      secondaryBg: isInfoGeneus ? 'bg-indigo-400' : 'bg-rose-400',
    };
  };

  const theme = getThemeStyles();
  const themeInputRef = useRef<HTMLInputElement>(null);

  const handleCustomTheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (auth.currentUser) {
        try {
          const storageRef = ref(storage, `wallpapers/${auth.currentUser.uid}/custom`);
          await uploadBytes(storageRef, file);
          const url = await getDownloadURL(storageRef);
          await setDoc(doc(db, 'users', auth.currentUser.uid), { wallpaperUrl: url }, { merge: true });
          setActiveTheme({ id: 'custom', label: 'Custom', url });
        } catch (error) {
          console.error("Error uploading wallpaper:", error);
          // Fallback to local URL if upload fails
          const url = URL.createObjectURL(file);
          setActiveTheme({ id: 'custom', label: 'Custom', url });
        }
      } else {
        const url = URL.createObjectURL(file);
        setActiveTheme({ id: 'custom', label: 'Custom', url });
        localStorage.setItem('nexus_custom_bg_url', url);
      }
      setIsThemeMenuOpen(false);
    }
  };
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(200);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [previewMode, setPreviewMode] = useState<'standard' | 'simplified'>('standard');
  const [viewMode, setViewMode] = useState<'resume' | 'insights'>('resume');
  const [isDownloading, setIsDownloading] = useState(false);

  const saveResumeVersion = async (customName?: string) => {
    const savedHistory = JSON.parse(localStorage.getItem('resumeHistory') || '[]');
    
    // Avoid saving if identical to last entry
    const lastEntry = savedHistory[0];
    if (lastEntry && 
        lastEntry.data.resumeText === resumeText && 
        JSON.stringify(lastEntry.data.results) === JSON.stringify(results)) {
      return;
    }

    if (!user) return;

    const timestamp = new Date().toISOString();
    let generatedName = customName;
    
    if (!generatedName) {
      if (companyName && targetRole) {
        generatedName = `${companyName} - ${targetRole} - ${new Date(timestamp).toLocaleString()}`;
      } else if (companyName) {
        generatedName = `${companyName} - ${new Date(timestamp).toLocaleString()}`;
      } else if (targetRole) {
        generatedName = `${targetRole} - ${new Date(timestamp).toLocaleString()}`;
      } else {
        generatedName = `Auto-save - ${new Date(timestamp).toLocaleString()}`;
      }
    }

    const newVersion = {
      id: Date.now(),
      timestamp,
      name: generatedName,
      data: {
        resumeText,
        jobDescription,
        targetRole,
        companyName,
        results,
        activeAudience,
        selectedAudiences,
        formatting: formattingState
      }
    };

    /*
    await addDoc(collection(db, 'users', user.uid, 'resumeVersions'), {
        userId: user.uid,
        timestamp: serverTimestamp(),
        name: generatedName,
        data: {
          resumeText,
          jobDescription,
          targetRole,
          companyName,
          results,
          activeAudience,
          selectedAudiences,
          formatting: formattingState
        }
      }).catch(err => handleFirestoreError(err, OperationType.CREATE, 'users/' + user.uid + '/resumeVersions'));
    */
    window.dispatchEvent(new CustomEvent('resumeHistoryUpdated'));
  };

  // Auto-save to history mechanism
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  useEffect(() => {
    if (!resumeText || resumeText.length < 50) return; // Don't save empty or very short resumes
    
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    
    autoSaveTimerRef.current = setTimeout(() => {
      saveResumeVersion();
    }, 30000); // Auto-save every 30 seconds of inactivity

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [resumeText, jobDescription, targetRole, companyName, results, formattingState]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const savedThemeId = localStorage.getItem('nexus_bg_theme');
    
    const loadTheme = async () => {
      if (savedThemeId) {
        if (savedThemeId === 'custom') {
          // If logged in, fetch from Firestore, otherwise from localStorage
          if (auth.currentUser) {
            try {
              const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
              const wallpaperUrl = userDoc.data()?.wallpaperUrl;
              if (wallpaperUrl) {
                setActiveTheme({ id: 'custom', label: 'Custom', url: wallpaperUrl });
                return; // success
              }
            } catch (e) {
              console.error("Error loading wallpaper from firestore", e);
            }
          }
          const customUrl = localStorage.getItem('nexus_custom_bg_url');
          if (customUrl) {
            setActiveTheme({ id: 'custom', label: 'Custom', url: customUrl });
          }
        } else {
          const theme = BACKGROUND_THEMES.find(t => t.id === savedThemeId);
          if (theme) {
            setActiveTheme(theme);
          } else {
            setActiveTheme(BACKGROUND_THEMES[0]);
            localStorage.setItem('nexus_bg_theme', BACKGROUND_THEMES[0].id);
          }
        }
      }
    };
    loadTheme();
  }, [user]);


  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme.id);
    document.documentElement.style.setProperty('--glass-bg-image', `url('${activeTheme.url}')`);
    if ((activeTheme as any).blobs) {
      document.documentElement.style.setProperty('--blob-color', (activeTheme as any).blobs[0]);
      document.documentElement.style.setProperty('--blob-color-secondary', (activeTheme as any).blobs[1] || (activeTheme as any).blobs[0]);
    }
    if ((activeTheme as any).font) {
      document.documentElement.style.setProperty('--font-sans', (activeTheme as any).font);
    }
    if ((activeTheme as any).isSolid) {
      document.documentElement.classList.add('theme-solid');
    } else {
      document.documentElement.classList.remove('theme-solid');
    }
    localStorage.setItem('nexus_bg_theme', activeTheme.id);
    if (activeTheme.id === 'custom') {
      localStorage.setItem('nexus_custom_bg_url', activeTheme.url);
    }
  }, [activeTheme]);

  const [error, setError] = useState<string | null>(null);
  const [showModeInfo, setShowModeInfo] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAutoSelectingAudiences, setIsAutoSelectingAudiences] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [optimizationProgress, setOptimizationProgress] = useState(0);
  const [showOptimizeSuccess, setShowOptimizeSuccess] = useState(false);
  const [optimizationStatus, setOptimizationStatus] = useState('');
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [tokenUsage, setTokenUsage] = useState({
    gemini: { input: 0, output: 0 },
    openai: { input: 0, output: 0 }
  });

  const [isRefreshingTokens, setIsRefreshingTokens] = useState(false);
  const [deepResearchId, setDeepResearchId] = useState<string | null>(null);
  const [deepResearchReport, setDeepResearchReport] = useState<string | null>(null);
  const [isDeepResearching, setIsDeepResearching] = useState(false);
  const deepResearchIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const getTodayStr = () => new Date().toISOString().split('T')[0];
  const getCurrentMonthStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  // Fetch token usage manually
  const fetchTokenUsage = async () => {
    if (!user) return;
    setIsRefreshingTokens(true);
    const currentMonth = getCurrentMonthStr();
    const path = `users/${user.uid}/tokenUsage/${currentMonth}`;
    const usageRef = doc(db, path);
    
    try {
      const docSnap = await safeGetDoc(usageRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as any;
        setTokenUsage({
          gemini: data.gemini || { input: 0, output: 0 },
          openai: data.openai || { input: 0, output: 0 }
        });
      } else {
        setTokenUsage({
          gemini: { input: 0, output: 0 },
          openai: { input: 0, output: 0 }
        });
      }
      showToast('Token usage updated', 'success');
    } catch (err: any) {
      handleFirestoreError(err, OperationType.GET, path);
      console.error('Failed to refresh tokens:', err);
      showToast('Failed to refresh tokens', 'error');
    } finally {
      setIsRefreshingTokens(false);
    }
  };

  // Sync token usage to Firestore when it changes
  const syncTokenUsage = async (engine: 'gemini' | 'openai', input: number, output: number) => {
    if (!user) return;
    const currentMonth = getCurrentMonthStr();
    const path = `users/${user.uid}/tokenUsage/${currentMonth}`;
    const usageRef = doc(db, path);
    try {
      await setDoc(usageRef, {
        userId: user.uid,
        month: currentMonth,
        [engine]: {
          input: increment(input),
          output: increment(output)
        },
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const generateTokenReport = async () => {
    if (!user) return;
    setIsDownloading(true);
    try {
      const usageCol = collection(db, 'users', user.uid, 'tokenUsage');
      const q = query(usageCol, orderBy('month', 'desc'));
      const querySnapshot = await getDocs(q);
      
      let csv = "Month,Gemini Input,Gemini Output,OpenAI Input,OpenAI Output\n";
      querySnapshot.forEach((doc) => {
        const d = doc.data();
        csv += `${d.month},${d.gemini?.input || 0},${d.gemini?.output || 0},${d.openai?.input || 0},${d.openai?.output || 0}\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv' });
      const fileName = `TokenUsageReport_${user.uid}_${getTodayStr()}.csv`;
      
      // Save locally
      saveAs(blob, fileName);

      // Save to Google Drive if connected
      if (driveAccessToken || process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const base64data = (reader.result as string).split(',')[1];
          try {
            const response = await fetch('/api/save-to-drive', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pdfData: base64data,
                fileName: fileName,
                versioningEnabled: false,
                accessToken: driveAccessToken,
                parentFolderId: selectedDriveFolder?.id
              })
            });
            const data = await response.json();
            if (data.success) {
              showToast("Report saved to Google Drive", "success");
            }
          } catch (err) {
            console.error("Error saving report to Drive:", err);
          }
        };
      }
      
      showToast("Token usage report generated", "success");
    } catch (err) {
      console.error("Error generating report:", err);
      showToast("Failed to generate report", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const syncResumesFromFirestore = async () => {
    if (!user) {
      showToast("Please sign in to sync resumes", "error");
      return;
    }
    
    setIsSyncing(true);
    try {
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.masterResumes && Array.isArray(data.masterResumes)) {
          const { resumes: reconciledResumes, changed } = reconcileBundledEducation(data.masterResumes, defaultMasterResume);
          setMasterResumes(reconciledResumes);
          localStorage.setItem('masterResumes', JSON.stringify(reconciledResumes));
          const activeMaster = reconciledResumes.find((r: MasterResume) => r.id === selectedResumeId) || reconciledResumes.find((r: MasterResume) => r.isActive) || reconciledResumes[0];
          if (changed && activeMaster?.data) {
            setResumeText(JSON.stringify(activeMaster.data, null, 2));
            await setDoc(docRef, { masterResumes: reconciledResumes, updatedAt: serverTimestamp() }, { merge: true });
          }
          showToast(`Successfully synced ${reconciledResumes.length} resumes from cloud`, "success");
        } else {
          showToast("No resumes found in cloud", "info");
        }
      }
    } catch (err: any) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      showToast("Failed to sync from cloud", "error");
    } finally {
      setIsSyncing(false);
    }
  };
  
  const resumePreviewRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [printScale, setPrintScale] = useState(1);

  // Sent with every PDF export. Shrink-to-fit for long resumes is applied by the
  // server through Chrome's native print scale (page.pdf({ scale })) instead of a
  // CSS transform: Chrome computes page breaks from the UNTRANSFORMED layout box,
  // so 'transform: scale()' shrinks the painted pixels without shrinking the
  // pagination - producing narrow content, a dead band at the bottom of every
  // sheet and spurious extra pages. So we explicitly reset any preview transform
  // in the exported markup and let Puppeteer do the scaling properly.
  const SCALE_RESET_CSS = `
        #resume-container {
          transform: none !important;
          transform-origin: top left !important;
          width: 100% !important;
        }
      `;

  // Add this effect to calculate the 2-page fit
  useEffect(() => {
    const calculateFit = () => {
      const resumeEl = document.getElementById('resume-container');
      if (!resumeEl) return;

      // Preserve whatever inline styles were already there so this purely-for-measurement
      // mutation never leaks into the live DOM. Leaving `transform: none; width: 100%`
      // permanently inline on #resume-container was the root cause of two bugs:
      // 1) The PDF export captures this element's outerHTML, so the stale inline
      //    `transform: none` would out-rank the exported document's own
      //    `transform: scale(printScale)` rule (inline style beats a non-!important
      //    external rule), silently disabling the shrink-to-fit scaling and leaving
      //    the widened (`width: calc(100% / printScale)`) content mis-aligned/overflowing.
      // 2) #resume-container is also observed by the auto-zoom ResizeObserver
      //    (see calculateZoom below). Mutating its size here fired that observer and
      //    fed it distorted measurements, so the on-screen zoom (and therefore the
      //    rendered font size) could ratchet down a little more each time the resume
      //    content changed/regenerated.
      const prevTransform = resumeEl.style.transform;
      const prevWidth = resumeEl.style.width;

      // Temporarily remove any scale to measure true physical height
      resumeEl.style.transform = 'none';
      resumeEl.style.width = '100%';

      // A4 height at 96 DPI is ~1123px. Two pages = 2246px.
      // Subtract 12mm margins top/bottom per page (~180px total).
      // Safe max height for exactly 2 pages is roughly 2050px.
      const MAX_SAFE_HEIGHT = 2050;
      const actualHeight = resumeEl.scrollHeight;

      // Restore the element's inline styles immediately after measuring so no
      // stale override is left behind for the exporter or the resize observer.
      resumeEl.style.transform = prevTransform;
      resumeEl.style.width = prevWidth;

      if (actualHeight > MAX_SAFE_HEIGHT) {
        // Chrome's print scale shrinks BOTH axes, so a scale of s makes each sheet
        // hold ~1/s more lines vertically AND ~1/s more characters per line (fewer
        // wraps) - i.e. capacity grows roughly with 1/s^2, not 1/s. Using the naive
        // linear ratio here over-shrinks long resumes into tiny, hard-to-read text.
        // The 0.97 factor is a small safety margin for headings/margins that don't
        // reflow. The server clamps this to a legible floor before applying it.
        const newScale = Math.sqrt(MAX_SAFE_HEIGHT / actualHeight) * 0.97;
        setPrintScale(newScale);
      } else {
        setPrintScale(1);
      }
    };

    // Run calculation after DOM updates
    const timeoutId = setTimeout(calculateFit, 1000); // 1s to be safer
    return () => clearTimeout(timeoutId);
  }, [resumeText, results, activeAudience, previewMode, zoom]);
  const [contentHeight, setContentHeight] = useState(1123);
  const [isPiiMasked, setIsPiiMasked] = useState(false);
  const [customFonts, setCustomFonts] = useState<{name: string, url: string, format: string}[]>([]);

  // Autosave to Drive logic
  useEffect(() => {
    if (!isOptimizing && Object.keys(results).length > 0 && isAutosaveEnabled && (driveAccessToken || process.env.GOOGLE_SERVICE_ACCOUNT_KEY)) {
      // Small delay to ensure DOM is updated
      const timer = setTimeout(() => {
        handleDriveAutosave();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isOptimizing, results, isAutosaveEnabled]);

  const handleDriveAutosave = async () => {
    try {
      if (isPiiMasked) return;
      assertUnmaskedExport(isPiiMasked, canonicalBlocks);
      const element = document.getElementById('resume-container');
      if (!element) return;

      // Get all styles and imports
      const allStyles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(el => {
          if (el.tagName === 'STYLE') return el.innerHTML;
          if (el.tagName === 'LINK') {
            const href = (el as HTMLLinkElement).href;
            if (href.includes('fonts.googleapis.com')) return `@import url('${href}');`;
          }
          return '';
        })
        .join('\n');

      const scaleCSS = SCALE_RESET_CSS;

      const role = targetRole || 'Resume';
      const company = companyName ? `-${companyName}` : '';
      const driveFileName = resumeFileName(canonicalDocument, role, 'pdf', companyName);
      // Keep the company name out of the PDF /Title metadata - see downloadPDF.
      const pdfTitle = `${sanitizedMetadata(canonicalDocument.personal_info.name) || 'Candidate'} - Resume`;

      const sessionResponse = await fetch('/api/pdf-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          html: element.outerHTML,
          css: allStyles + '\n' + scaleCSS + (previewMode === 'simplified' ? atsSafePDFStyle() : ''),
          title: pdfTitle,
          scale: previewMode === 'simplified' ? 1 : printScale,
          fonts: customFonts.map(font => `
            @font-face {
              font-family: '${font.name}';
              src: url('${font.url}') format('${font.format}');
            }
          `).join('\n')
        }),
      });

      if (!sessionResponse.ok) {
        throw new Error('PDF session creation failed');
      }
      const { sessionId } = await sessionResponse.json();
      
      const pdfResponse = await fetch(`/api/download-pdf/${sessionId}`);
      if (!pdfResponse.ok) {
        throw new Error('PDF download failed');
      }
      
      const blob = await pdfResponse.blob();
      const extracted = await extractTextFromPDFFile(new File([blob], driveFileName, { type: 'application/pdf' }));
      const validation = validateExportText(canonicalBlocks.map(block => block.text).join('\n'), [extracted]);
      if (validation.errors.length) throw new Error(`PDF text validation failed: ${validation.errors[0]}`);
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64data = (reader.result as string).split(',')[1];
        
        const saveResponse = await fetch('/api/save-to-drive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pdfData: base64data,
            fileName: driveFileName,
            versioningEnabled: versioningEnabled,
            accessToken: driveAccessToken,
            parentFolderId: selectedDriveFolder?.id
          })
        });
        
        const saveData = await saveResponse.json();
        if (saveResponse.ok && saveData.success) {
          showToast('Autosaved to Google Drive', 'success');
          fetchDriveFiles();
        } else if (saveData.error && saveData.error.includes('AUTH_EXPIRED')) {
          setDriveAccessToken(null);
        }
      };
    } catch (err) {
      console.error('Autosave error:', err);
    }
  };

  const handleFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      const fontName = file.name.split('.')[0].replace(/[^a-zA-Z0-9]/g, '');
      const format = file.name.endsWith('.woff2') ? 'woff2' : file.name.endsWith('.woff') ? 'woff' : 'truetype';
      
      const style = document.createElement('style');
      style.innerHTML = `
        @font-face {
          font-family: '${fontName}';
          src: url('${base64}') format('${format}');
        }
      `;
      document.head.appendChild(style);

      setCustomFonts(prev => [...prev, { name: fontName, url: base64, format }]);
    };
    reader.readAsDataURL(file);
  };

  const [sectionOrder, setSectionOrder] = useState<string[]>([
    'header', 'summary', 'skills', 'certifications', 'experience', 'projects', 'education'
  ]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setSectionOrder((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  useEffect(() => {
    if (!previewContainerRef.current) return;
    
    let animationFrameId: number;
    
    const calculateZoom = () => {
      if (!previewContainerRef.current) return;
      
      const container = previewContainerRef.current;
      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      
      if (containerWidth === 0 || containerHeight === 0) return;

      const resumeElement = document.getElementById('resume-container');
      if (!resumeElement) return;

      const currentZoom = zoom || 1;
      
      // Use offsetWidth directly as it represents the unscaled CSS dimensions (e.g. 210mm = 794px)
      // Dividing by currentZoom was causing the scaling loop to minimum zoom
      const contentWidth = resumeElement.scrollWidth;
      const contentHeight = resumeElement.scrollHeight;
      
      if (contentWidth === 0 || contentHeight === 0) return;
      
      // Update state for exact container sizing ALWAYS so it doesn't clip
      setContentHeight(contentHeight);

      // Early return if we shouldn't adjust zoom
      if (!isAutoZoom) return;

      const padding = window.innerWidth < 768 ? 8 : 32; 
      const availableWidth = containerWidth - padding;
      const availableHeight = containerHeight - padding;
      
      const scaleX = availableWidth / contentWidth;
      const scaleY = availableHeight / contentHeight;
      
      let newZoom;
      const isMobile = window.innerWidth < 640;

      if (isMobile) {
        // On mobile, fit width exactly so it doesn't overflow
        newZoom = Math.max(0.1, Math.min(scaleX, 1.0));
      } else {
        // On desktop/laptop, prioritize width fitting but allow some vertical fitting
        // Increase minimum zoom to 60% (0.6) to avoid the "zoom only 20%" issue
        newZoom = Math.max(0.6, Math.min(scaleX, 1.1));
        
        // If it's still way too tall for the screen, we can slightly nudge it but not to 20%
        if (scaleY < newZoom) {
          newZoom = Math.max(0.6, Math.min(newZoom, scaleY * 1.5));
        }
      }
      
      if (Math.abs(newZoom - currentZoom) > 0.01) {
        setZoom(newZoom);
      }
    };

    const observer = new ResizeObserver((entries) => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      
      animationFrameId = requestAnimationFrame(() => {
        calculateZoom();
      });
    });

    if (previewContainerRef.current) {
      observer.observe(previewContainerRef.current);
    }
    
    // Also observe the resume element itself if it exists, so changes in content size trigger zoom updates
    const resumeEl = document.getElementById('resume-container');
    if (resumeEl) {
      observer.observe(resumeEl);
    }
    
    // Initial calculation
    calculateZoom();

    // Re-calculate after a short delay to ensure DOM is fully updated
    const timeoutId = setTimeout(calculateZoom, 100);

    return () => {
      observer.disconnect();
      clearTimeout(timeoutId);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [activeAudience, isAutoZoom, results, data, previewMode, isFocusMode, isOptimizing]); // Re-run when content or mode changes

  const extractTextFromPDF = async (file: File) => {
    setIsExtracting(true);
    setFileName(file.name);
    try {
      const text = await extractTextFromPDFFile(file);
      setResumeText(text);
    } catch (err) {
      console.error('Error extracting PDF text:', err);
      setError('Failed to extract text from PDF. Please try pasting the text manually.');
    } finally {
      setIsExtracting(false);
    }
  };

  const extractLinkedInTextFromPDF = async (file: File) => {
    setIsExtractingLinkedIn(true);
    setLinkedInFileName(file.name);
    try {
      const text = await extractTextFromPDFFile(file);
      setLinkedInPdfText(text);
    } catch (err) {
      console.error('Error extracting LinkedIn PDF text:', err);
      setError('Failed to extract text from LinkedIn PDF.');
    } finally {
      setIsExtractingLinkedIn(false);
    }
  };

  useEffect(() => {
    if (!jobDescription) return;
    
    const jdLower = jobDescription.toLowerCase();
    const companies = [
      { id: 'amazon', keywords: ['amazon', 'aws', 'blue origin'] },
      { id: 'google', keywords: ['google', 'alphabet', 'youtube', 'waymo'] },
      { id: 'microsoft', keywords: ['microsoft', 'azure', 'linkedin', 'github'] },
      { id: 'meta', keywords: ['meta', 'facebook', 'instagram', 'whatsapp'] },
      { id: 'apple', keywords: ['apple', 'iphone', 'macos', 'ios'] },
      { id: 'accenture', keywords: ['accenture'] },
      { id: 'infosys', keywords: ['infosys'] },
    ];
    
    for (const company of companies) {
      if (company.keywords.some(keyword => {
        // Use word boundary to avoid partial matches (e.g., "amazons" matches but "amaz" doesn't)
        const regex = new RegExp(`\\b${keyword}\\b`, 'i');
        return regex.test(jdLower);
      })) {
        console.log(`[Nexus Pro] Auto-detected company: ${company.id}`);
        setTargetCompany(company.id as any);
        return;
      }
    }
  }, [jobDescription]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf') {
        extractTextFromPDF(file);
      } else if (file.type === 'text/plain' || file.type === 'application/json') {
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target?.result as string;
          if (file.type === 'application/json') {
            try {
              const json = JSON.parse(content);
              setResumeText(JSON.stringify(json, null, 2));
            } catch (e) {
              setError('Invalid JSON file.');
              return;
            }
          } else {
            setResumeText(content);
          }
          setFileName(file.name);
        };
        reader.readAsText(file);
      } else {
        setError('Please upload a PDF, TXT, or JSON file.');
      }
    }
  };

  const handleLinkedInFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf') {
        extractLinkedInTextFromPDF(file);
      } else if (file.type === 'text/plain') {
        const reader = new FileReader();
        reader.onload = (event) => {
          setLinkedInPdfText(event.target?.result as string);
          setLinkedInFileName(file.name);
        };
        reader.readAsText(file);
      } else {
        setError('Please upload a PDF or TXT file.');
      }
    }
  };

  const getEffectiveResumeText = () => {
    if (resumeText) return resumeText;
    
    // Fallback to empty if no text uploaded
    return "";
  };

  const restoreVersion = (version: any) => {
    if (version.data.resumeText) setResumeText(version.data.resumeText);
    if (version.data.jobDescription) setJobDescription(version.data.jobDescription);
    if (version.data.results) setResults(version.data.results);
    if (version.data.activeAudience) setActiveAudience(version.data.activeAudience);
    else if (version.data.results && Object.keys(version.data.results).length > 0) {
      setActiveAudience(Object.keys(version.data.results)[0]);
    }
    if (version.data.selectedAudiences) setSelectedAudiences(version.data.selectedAudiences);
    if (version.data.targetRole) setTargetRole(version.data.targetRole);
    if (version.data.companyName) setCompanyName(version.data.companyName);
    if (version.data.formatting) {
      formattingDispatch({ type: 'SET_ALL_STYLES', styles: version.data.formatting.styles || {} });
    }
    
    navigate('/build');
  };

  const handleAutoSelectAudiences = async (force = true, autoApply = true, explicit = false) => {
    if (!jobDescription.trim()) return;
    const request = ++audienceRequest.current;
    const fingerprint = jdFingerprint(jobDescription, targetRole);
    setIsAutoSelectingAudiences(true);
    try {
      const decision = await analyzeAudienceDecision(jobDescription, targetRole, getRouterConfig(), { fastMode, force });
      if (request !== audienceRequest.current ||
        fingerprint !== jdFingerprint(audienceInputs.current.jobDescription, audienceInputs.current.targetRole)) return;
      setAudienceDecision(decision);
      if (autoApply && (explicit || manualAudienceFingerprint.current !== fingerprint)) {
        if (explicit) manualAudienceFingerprint.current = null;
        setSelectedAudiences(audiencesToApply(decision));
        if (explicit) showToast(describeAppliedAudiences(decision), 'success');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to auto-select audience', 'error');
    } finally {
      if (request === audienceRequest.current) setIsAutoSelectingAudiences(false);
    }
  };

  const toggleAudience = (id: string) => {
    manualAudienceFingerprint.current = jdFingerprint(jobDescription, targetRole);
    setSelectedAudiences(prev => 
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    );
  };

  const getActiveAiModel = () => {
    return aiModels.find(m => m.id === activeAiModelId) || aiModels.find(m => m.isActive) || null;
  };

  const getRouterConfig = (): RouterConfig => {
    // If an AI Manager model is active, use its config to override the engine
    const activeAiModel = getActiveAiModel();
    const activeProvider = normalizeAiProvider(activeAiModel?.provider);
    const activeKey = sanitizeApiKey(activeAiModel?.apiKey);
    const encryptedFallback = typeof encryptedApiKey === 'string' && encryptedApiKey.includes(':') ? encryptedApiKey : '';

    const effectiveMode =
      !selectedEngine.startsWith('hybrid') && activeProvider
        ? activeProvider
        : selectedEngine;

    return {
      mode: effectiveMode as any,
      geminiConfig: {
        engine: 'gemini',
        model: activeProvider === 'gemini' && activeAiModel?.model ? activeAiModel.model : engineConfig.gemini.model,
        apiKey:
          (activeProvider === 'gemini' && activeKey) ||
          sanitizeApiKey(geminiApiKey) ||
          encryptedFallback ||
          sanitizeApiKey(engineConfig.gemini.apiKey),
        ...(activeProvider === 'gemini' || engineConfig.gemini.model ? { preserveModel: true } : {}),
      },
      openaiConfig: {
        engine: 'openai',
        model: activeProvider === 'openai' && activeAiModel?.model ? activeAiModel.model : engineConfig.openai.model,
        apiKey:
          (activeProvider === 'openai' && activeKey) ||
          sanitizeApiKey(openaiApiKey) ||
          encryptedFallback ||
          sanitizeApiKey(engineConfig.openai.apiKey),
        ...(activeProvider === 'openai' || engineConfig.openai.model ? { preserveModel: true } : {}),
      }
    };
  };

  useEffect(() => {
    setAudienceDecision(null);
    const fingerprint = jdFingerprint(jobDescription, targetRole);
    if (!autoAudienceEnabled || jobDescription.trim().length < 200) {
      audienceRequest.current++;
      setIsAutoSelectingAudiences(false);
      return;
    }
    const timer = setTimeout(() => {
      if (fingerprint === jdFingerprint(audienceInputs.current.jobDescription, audienceInputs.current.targetRole)) {
        void handleAutoSelectAudiences(false, true);
      }
    }, 1500);
    return () => {
      clearTimeout(timer);
      audienceRequest.current++;
    };
  }, [jobDescription, targetRole, autoAudienceEnabled]);

  const handleFetchJobDescription = async () => {
    if (!jobUrl) {
      setError('Please enter a job URL first.');
      return;
    }
    
    setIsFetchingJob(true);
    setError(null);
    try {
      const text = await fetchJobDescription(jobUrl, getRouterConfig());
      
      const lowerText = text.toLowerCase();
      if (
        lowerText.includes('anti-scraping') || 
        lowerText.includes('blocked by linkedin') || 
        lowerText.includes('security policies currently block') ||
        lowerText.includes('unable to retrieve specific')
      ) {
        setError('LinkedIn prevents automated extraction of this job posting. Please copy and paste the job description text manually into the text area below.');
        setJobDescription('');
      } else {
        setJobDescription(text);
      }
    } catch (err: any) {
      console.error('Error fetching job description:', err);
      setError(`Failed to fetch job description: ${err.message || 'Unknown error'}. You can still paste it manually.`);
    } finally {
      setIsFetchingJob(false);
    }
  };

  const handleCheckSuitability = async () => {
    if (!resumeText || (!jobDescription && !jobUrl)) {
      setError('Please provide both a resume and a job description (or URL).');
      return;
    }

    setIsCheckingSuitability(true);
    setSuitabilityResult(null);
    setMultiSuitabilityResults({});
    setError(null);
    isSuitabilityCancelledRef.current = false;

    try {
      let finalJobDescription = jobDescription;
      if (!finalJobDescription && jobUrl) {
        finalJobDescription = await fetchJobDescription(jobUrl, getRouterConfig());
      }

      // Check all master resumes
      const results: Record<string, SuitabilityResult> = {};
      const jobDesc = finalJobDescription;
      const config = getRouterConfig();

      // We run them in parallel for speed
      await Promise.all(masterResumes.map(async (resume) => {
        try {
          const resText = JSON.stringify(resume.data, null, 2);
          const evaluation = await evaluateSuitability(resText, jobDesc, config, true, { targetRole, companyName });
          if (!isSuitabilityCancelledRef.current) {
            results[resume.id] = evaluation;
          }
        } catch (e) {
          console.error(`Failed to evaluate resume ${resume.id}:`, e);
        }
      }));

      if (!isSuitabilityCancelledRef.current) {
        setMultiSuitabilityResults(results);
        
        // Find the resume ID with the highest match score
        let bestResumeId = selectedResumeId;
        let highestScore = -1;

        Object.entries(results).forEach(([id, result]) => {
          if (result.matchScore > highestScore) {
            highestScore = result.matchScore;
            bestResumeId = id;
          }
        });

        const primaryResult = results[bestResumeId];
        if (primaryResult) {
          setSuitabilityResult(primaryResult);
          
          // Auto-select the best resume for the user
          const bestResume = masterResumes.find(r => r.id === bestResumeId);
          if (bestResume) {
            setSelectedResumeId(bestResumeId);
            setResumeText(JSON.stringify(bestResume.data, null, 2));
          }
        } else {
          throw new Error("Failed to evaluate any of the resumes.");
        }
      }
    } catch (err: any) {
      console.error("Suitability check failed:", err);
      setError(err.message || 'Failed to check suitability. Please try again.');
    } finally {
      setIsCheckingSuitability(false);
    }
  };

  const handleDeepResearch = async () => {
    if (!jobDescription || !resumeText) {
      showToast("Please provide job description and resume content", "info");
      return;
    }
    
    setIsDeepResearching(true);
    setDeepResearchReport(null);
    try {
      const interactionId = await startDeepResearch(resumeText, jobDescription);
      setDeepResearchId(interactionId);
      
      // Stop old polling if any
      if (deepResearchIntervalRef.current) clearInterval(deepResearchIntervalRef.current);
      
      // Start polling
      deepResearchIntervalRef.current = setInterval(async () => {
        try {
          const status = await getDeepResearchStatus(interactionId);
          if (status.status === "completed") {
            setDeepResearchReport(status.output);
            setIsDeepResearching(false);
            if (deepResearchIntervalRef.current) clearInterval(deepResearchIntervalRef.current);
            showToast("Deep Research Completed", "success");
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 5000);
    } catch (err: any) {
      setIsDeepResearching(false);
      showToast(err.message, "error");
    }
  };

  const handleOptimize = async (overrideResumeText?: string) => {
    // Re-entrancy guard. Not every Optimize button in the UI disables itself
    // while a run is in flight, and re-entering here would clear the results of
    // the run already in progress and overwrite its AbortController, orphaning
    // it so it can no longer be stopped.
    if (isOptimizing) return;

    console.log("[Nexus AI] handleOptimize started. Engine:", selectedEngine);
    setError(null);
    setOptimizationStatus("Initializing Nexus Pipeline...");
    
    const routerConfig = getRouterConfig();
    const activeAiModel = getActiveAiModel();
    const activeProvider = normalizeAiProvider(activeAiModel?.provider);

    // STRICT CHECK: Ensure at least one API key is present for the selected engine / active AI model
    const effectiveMode = routerConfig.mode;
    const isGeminiNeeded = effectiveMode === 'gemini' || selectedEngine === 'hybrid-gemini';
    const isOpenAINeeded = effectiveMode === 'openai' || selectedEngine === 'hybrid-openai';

    const hasGKey = Boolean(sanitizeApiKey(routerConfig.geminiConfig.apiKey));
    const hasOKey = Boolean(sanitizeApiKey(routerConfig.openaiConfig.apiKey));

    if (activeAiModel && !activeProvider) {
      setError(`Unsupported AI Manager provider "${activeAiModel.provider}". Please use 'gemini' or 'openai'.`);
      return;
    }
    if (isGeminiNeeded && !hasGKey) {
      setError("At least 1 API key needed. Please insert your Gemini API key in Profile Settings or AI Model Manager.");
      return;
    }
    if (isOpenAINeeded && !hasOKey) {
      setError("At least 1 API key needed. Please insert your OpenAI API key in Profile Settings or AI Model Manager.");
      return;
    }
    if (!hasGKey && !hasOKey) {
      setError("At least 1 API key needed. Please insert your API key in the Profile tab.");
      return;
    }

    if (!targetRole.trim() || !companyName.trim()) {
      console.warn("[Nexus AI] Mandatory fields missing");
      setError('Target Role and Company Name are mandatory.');
      return;
    }

    if (!jobDescription && !jobUrl) {
      console.warn("[Nexus AI] Job description/URL missing");
      setError('Please provide a job description or job URL to optimize against.');
      return;
    }

    let optimizationJobDescription = jobDescription;
    let optimizationAudienceDecision = audienceDecision;
    let currentAudiences = [...selectedAudiences];
    console.log("[Nexus AI] Current Audiences:", currentAudiences);

    if (currentAudiences.length === 0) {
      console.log("[Nexus AI] No audiences selected, analyzing best audiences...");
      setIsOptimizing(true);
      
      try {
        const posting = jobDescription || await fetchJobDescription(jobUrl, getRouterConfig());
        optimizationJobDescription = posting;
        if (!jobDescription) setJobDescription(posting);
        const decision = audienceDecision?.fingerprint === jdFingerprint(posting, targetRole)
          ? audienceDecision
          : await analyzeAudienceDecision(posting, targetRole, getRouterConfig(), { fastMode });
        setAudienceDecision(decision);
        optimizationAudienceDecision = decision;
        const bestAudiences = audiencesToApply(decision);
        console.log("[Nexus AI] Best Audiences matched:", bestAudiences);
        if (bestAudiences && bestAudiences.length > 0) {
          setSelectedAudiences(bestAudiences);
          currentAudiences = bestAudiences;
        } else {
          console.warn("[Nexus AI] Could not auto-select audience");
          setError('Could not auto-select audience. Please select at least one manually.');
          setIsOptimizing(false);
          return;
        }
      } catch (err) {
        console.error("[Nexus AI] Auto-selection failed:", err);
        setError('Auto-selection failed. Please select an audience manually.');
        setIsOptimizing(false);
        return;
      }
    } else {
      setIsOptimizing(true);
    }

    console.log("[Nexus AI] Optimization state active. Proceeding with", currentAudiences.length, "audiences");
    setCurrentOptimizingEngine(selectedEngine);
    setResults({});
    setActiveAudience(null);
    setOptimizationProgress(5);
    
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    progressIntervalRef.current = setInterval(() => {
      setOptimizationProgress(prev => {
        if (prev < 90) {
          // Move much slower: close 1% of the distance to 90 every 100ms
          return prev + (90 - prev) * 0.01;
        }
        return prev;
      });
    }, 100);
    
    const engineNameMap: Record<string, string> = {
      'gemini': 'Google Gemini 2.0',
      'openai': 'OpenAI GPT-4o',
      'hybrid-gemini': 'Hybrid Strategy (Gemini + Flash)',
      'hybrid-openai': 'Hybrid Premium (OpenAI + Gemini Flash)'
    };
    const engineName = engineNameMap[selectedEngine as keyof typeof engineNameMap] || selectedEngine.toUpperCase();
    setOptimizationStatus(`Initializing ${engineName}...`);

    const controller = new AbortController();
    setAbortController(controller);
    let optimizationSucceeded = false;
    
    // Callers such as "Add Missing Skills" hand us the updated resume directly.
    // They call setResumeText() immediately before invoking us, but that state
    // update is not visible inside this closure, so reading the resumeText state
    // here would silently re-optimize the OLD text and discard the skills that
    // were just added.
    let finalResumeText = overrideResumeText || resumeText || "";

    try {
      if (!optimizationJobDescription && jobUrl) {
        optimizationJobDescription = await fetchJobDescription(jobUrl, getRouterConfig());
        setJobDescription(optimizationJobDescription);
      }
      if (!overrideResumeText) {
        setOptimizationStatus("Comparing master resumes against the job description...");
        const decision = selectMasterSource(
          masterResumes, optimizationJobDescription, selectedResumeId, resumeText,
          { targetRole, companyName }
        );
        setMasterComparison(decision.comparison);
        const best = decision.best;
        if (best) {
          finalResumeText = best.text;
          if (decision.syncEditor) {
            setSelectedResumeId(best.id);
            localStorage.setItem('selectedResumeId', best.id);
            setResumeText(best.text);
            setMasterResumes(prev => prev.map(r => ({ ...r, isActive: r.id === best.id })));
            showToast(`Selected ${best.name}: ${best.analysis.score}% JD match`, "success");
          } else if (!best.fromEditor) {
            // Switching the editor would discard the user's unsaved changes to another resume.
            showToast(`Using ${best.name} (${best.analysis.score}% JD match) for this run. Your unsaved editor changes were kept.`, "info");
          }
        }
      } else {
        setMasterComparison([]);
      }
      let jobMarketTrends: LinkedInTrends | null = null;
      let trendImportForRun: TrendImportRecord | null = null;
      if (followLinkedInTrends && trendSource === 'linkedin-import') {
        // The candidate chose their own LinkedIn data: never substitute the job-market snapshot for it.
        if (!linkedInTrendImport) {
          setMarketTrendStatus('No LinkedIn data imported yet. Import it below or switch to Job market. This optimization runs without trends.');
          showToast("No imported LinkedIn data. Continuing without trends.", "info");
        } else {
          try {
            const resolved = importedTrends(linkedInTrendImport, targetRole, optimizationJobDescription);
            const meta = resolved.imported!;
            jobMarketTrends = resolved;
            trendImportForRun = linkedInTrendImport;
            setMarketTrendStatus(
              `LinkedIn data you imported (${meta.source}), published ${meta.published_at}, ${meta.region}, ${meta.role}: ${meta.used} of ${meta.rows} skills used. ${meta.warnings.join(' ')}`
            );
            if (importAgeDays(meta.published_at) > OLD_IMPORT_DAYS) {
              showToast("Your imported LinkedIn data was published over a year ago.", "info");
            }
          } catch (e) {
            // Trend guidance is optional: a problem with the stored import must not stop the optimization.
            console.warn("[Nexus AI] Imported LinkedIn data could not be used:", e);
            setMarketTrendStatus('Your imported LinkedIn data could not be used. Import it again. This optimization runs without trends.');
            showToast("Imported LinkedIn data could not be used. Continuing without trends.", "info");
          }
        }
      } else if (followLinkedInTrends) {
        setOptimizationStatus("Loading daily job-market demand...");
        try {
          jobMarketTrends = await fetchJobMarketTrends(
            targetRole, optimizationJobDescription, await auth.currentUser?.getIdToken()
          );
          const m = jobMarketTrends.market!;
          setMarketTrendStatus(`Adzuna: ${m.sample_size} postings across ${m.countries.join(', ')}; refreshed ${m.refreshed_at}${m.stale ? ' (STALE)' : ''}. ${m.warnings.join(' ')}`);
          if (m.stale) showToast("Job-market data is stale; the last successful snapshot will be used.", "info");
        } catch (e) {
          const message = e instanceof Error ? e.message : "Job-market trends are unavailable.";
          setMarketTrendStatus(`Unavailable: ${message} This optimization will use the JD only, without market trends.`);
          showToast(`${message} Continuing without market trends.`, "info");
        }
      } else {
        setMarketTrendStatus('');
      }
      const finalTargetRole = targetRole || "Professional Candidate";
      let finalMode = mode;
      if (mode === 'automatic') {
        try {
          const isPC = await autoSelectPlayerCoachRole(optimizationJobDescription, getRouterConfig());
          if (isPC) {
            console.log("[Nexus AI] Auto-detected Player-Coach role based on JD.");
            finalMode = 'Player-Coach';
          }
        } catch (err) {
          console.warn("[Nexus AI] Auto-detection of Player-Coach failed, using user selection:", err);
        }
      }
      
      const routerConfig = getRouterConfig();
      let completedAudiences = 0;
      const totalAudiences = currentAudiences.length;
      const engineName = engineNameMap[selectedEngine as keyof typeof engineNameMap] || selectedEngine.toUpperCase();

      // Set a combined status for all audiences to avoid rapid overwriting
      const allAudienceLabels = currentAudiences.map(audienceId => 
        audienceId === 'custom' 
          ? (customAudience || 'Custom Persona') 
          : (AUDIENCES.find(a => a.id === audienceId)?.label || audienceId)
      );
      setOptimizationStatus(`Optimizing for: \n${allAudienceLabels.join(', ')}`);

      // Run audience optimizations sequentially so Free-Tier RPM/concurrency limits aren't burst into 503/429 spikes
      const optimizationResults: OptimizationResult[] = [];
      for (let index = 0; index < currentAudiences.length; index++) {
        if (controller.signal.aborted) break;

        const audienceId = currentAudiences[index];
        const audienceLabel = audienceId === 'custom'
          ? (customAudience || 'Custom Persona')
          : (AUDIENCES.find(a => a.id === audienceId)?.label || audienceId);

        setOptimizationStatus(
          selectedEngine.includes('hybrid')
            ? `Optimizing (${index + 1}/${totalAudiences}): ${audienceLabel} via ${selectedEngine.includes('openai') ? routerConfig.openaiConfig.model : routerConfig.geminiConfig.model}...`
            : `Optimizing (${index + 1}/${totalAudiences}): ${audienceLabel} (${routerConfig.mode === 'openai' ? routerConfig.openaiConfig.model : routerConfig.geminiConfig.model})...`
        );

        const { text: reconciledFinalResume } = reconcileBundledEducationText(finalResumeText, defaultMasterResume);
        finalResumeText = reconciledFinalResume;

        const data = await optimizeResume(
          finalResumeText,
          optimizationJobDescription,
          finalTargetRole,
          finalMode,
          audienceLabel,
          routerConfig,
          linkedInUrl,
          linkedInPdfText,
          jobUrl,
          fastMode,
          recruiterSimulationMode,
          customPrompt,
          selectedEngine.includes('hybrid') ? selectedEngine : undefined,
          targetCompany,
          brainDump,
          {
            bulletRules, linkedinTrends: Boolean(jobMarketTrends), jobMarketTrends, trendImport: trendImportForRun,
            audienceBrief: audienceBrief(
              optimizationAudienceDecision?.fingerprint === jdFingerprint(optimizationJobDescription, targetRole) ? optimizationAudienceDecision : null,
              audienceId
            ),
            companyName,
          }
        );

        completedAudiences++;
        setOptimizationProgress(Math.min(95, (completedAudiences / currentAudiences.length) * 100));

        // Update token usage
        if (data._engine === 'hybrid-v2') {
          if (data._usage) {
            const openaiInput = data._usage.promptTokenCount || 0;
            const openaiOutput = data._usage.candidatesTokenCount || 0;
            setTokenUsage(prev => ({
              ...prev,
              openai: {
                input: (prev.openai.input || 0) + openaiInput,
                output: (prev.openai.output || 0) + openaiOutput
              }
            }));
            syncTokenUsage('openai', openaiInput, openaiOutput);
          }
          if (data._geminiUsage) {
            const geminiInput = data._geminiUsage.promptTokenCount || 0;
            const geminiOutput = data._geminiUsage.candidatesTokenCount || 0;
            setTokenUsage(prev => ({
              ...prev,
              gemini: {
                input: (prev.gemini.input || 0) + geminiInput,
                output: (prev.gemini.output || 0) + geminiOutput
              }
            }));
            syncTokenUsage('gemini', geminiInput, geminiOutput);
          }
        } else if (data._usage && data._engine) {
          const engine = data._engine === 'gemini' ? 'gemini' : 'openai';
          const inputDelta = data._usage!.promptTokenCount || 0;
          const outputDelta = data._usage!.candidatesTokenCount || 0;

          setTokenUsage(prev => ({
            ...prev,
            [engine]: {
              input: (prev[engine].input || 0) + inputDelta,
              output: (prev[engine].output || 0) + outputDelta
            }
          }));

          syncTokenUsage(engine, inputDelta, outputDelta);
        }

        // Update results incrementally
        setResults(prev => {
          const newResults = {
            ...prev,
            [audienceId]: {
              ...data,
              _engine: selectedEngine,
              _model: data._model || (selectedEngine.includes('openai') ? routerConfig.openaiConfig.model : routerConfig.geminiConfig.model)
            } as any
          };

          if (!activeAudience) {
            setActiveAudience(audienceId);
          }

          return newResults;
        });

        optimizationResults.push(data);
      }
      // Unset when there was no JD text to score against; Firestore rejects undefined fields.
      const matchScore = optimizationResults[0]?.match_score;
      const scoreField = typeof matchScore === 'number' ? { score: matchScore } : {};
      
      // Save version immediately after optimization
      saveResumeVersion(`Optimized - ${companyName} - ${new Date().toLocaleString()}`);
      optimizationSucceeded = optimizationResults.length > 0;

      // Sync to Job Tracker (Firestore)
      if (user) {
        try {
          const docRef = await addDoc(collection(db, 'users', user.uid, 'jobs'), {
            company: companyName || 'Unknown Company',
            role: targetRole || 'Professional Candidate',
            salary: 'Not specified',
            skills: [],
            status: 'Saved',
            dateAdded: Date.now(),
            jd: jobDescription || jobUrl || '',
            ...scoreField,
            updatedAt: serverTimestamp()
          });
          setLastJobId(docRef.id);
        } catch (e) {
          console.error("Failed to sync to Job Tracker (Firestore)", e);
        }
      } else {
        // Fallback to localStorage for guest users
        try {
          const savedJobs = localStorage.getItem('ai_job_tracker');
          const jobs = savedJobs ? JSON.parse(savedJobs) : [];
          const newId = Date.now().toString();
          const newJob = {
            id: newId,
            company: companyName,
            role: targetRole,
            salary: 'Not specified',
            skills: [],
            status: 'Saved',
            dateAdded: Date.now(),
            jd: jobDescription || jobUrl || '',
            ...scoreField
          };
          localStorage.setItem('ai_job_tracker', JSON.stringify([newJob, ...jobs]));
          setLastJobId(newId);
        } catch (e) {
          console.error("Failed to sync to Job Tracker", e);
        }
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Optimization aborted');
      } else {
        console.error(err);
        const errorMessage = formatAiErrorMessage(err);
        if (errorMessage.includes('DECRYPTION_FAILED')) {
          setError('Your session or encryption key has changed. Please go to the Profile tab and re-save your API keys.');
          showToast('Your session or encryption key has changed. Please go to the Profile tab and re-save your API keys.', 'error');
        } else {
          setError(errorMessage);
          showToast(errorMessage, 'error');
        }
      }
    } finally {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      if (optimizationSucceeded) {
        setOptimizationProgress(100);
        setShowOptimizeSuccess(true);
        setTimeout(() => setShowOptimizeSuccess(false), 5000);
      } else {
        setOptimizationProgress(0);
      }
      setIsOptimizing(false);
      setAbortController(null);

      // On mobile, auto-switch to Focus Mode (Preview mode) so the user can easily see the result and the download button
      if (window.innerWidth < 640) {
        setIsFocusMode(true);
      }
    }
  };

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setIsOptimizing(false);
      setOptimizationProgress(0);
      setAbortController(null);
      showToast("Optimization stopped.", "info");
    }
  };

  const toggleReport = (id: string) => {
    setExpandedReports(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyResumeText = () => {
    if (isPiiMasked) {
      showToast('Turn off PII masking before copying resume text.', 'error');
      return;
    }
    navigator.clipboard.writeText(plainResumeText(canonicalDocument));
    showToast('Resume text copied to clipboard!', 'success');
  };

  const leftPanelRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDownDivider = (e: React.MouseEvent) => {
    setIsResizingWidth(true);
    e.preventDefault();
  };

  const handleMouseDownSidebarDivider = (e: React.MouseEvent) => {
    setIsResizingSidebar(true);
    e.preventDefault();
  };

  const resetLayout = () => {
    if (window.innerWidth >= 1600) setConfigWidth(30);
    else if (window.innerWidth >= 1200) setConfigWidth(35);
    else setConfigWidth(40);
    setIsSidebarOpen(true);
    setSidebarWidth(256);
  };

  useEffect(() => {
    let animationFrameId: number;

    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingSidebar) return;
      
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      
      animationFrameId = requestAnimationFrame(() => {
        if (isResizingSidebar) {
           // Sidebar is absolute left or flex left, so cursor X matches roughly its intended width
           const newWidth = Math.max(80, Math.min(600, e.clientX));
           setSidebarWidth(newWidth);
           if (newWidth < 120) {
             setIsSidebarOpen(false);
           } else {
             setIsSidebarOpen(true);
           }
        }
      });
    };

    const handleMouseUp = () => {
      setIsResizingSidebar(false);
    };

    if (isResizingSidebar) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp, { capture: true });
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp, { capture: true });
      if (!isResizingWidth) {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };
  }, [isResizingSidebar, isResizingWidth]);

  useEffect(() => {
    let animationFrameId: number;

    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingWidth || !containerRef.current) return;
      
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      
      animationFrameId = requestAnimationFrame(() => {
        if (isResizingWidth) {
          const rect = containerRef.current!.getBoundingClientRect();
          const newWidthPx = e.clientX - rect.left;
          const newWidthPercent = (newWidthPx / rect.width) * 100;
          // SaaS constraints: 25% to 55%
          setConfigWidth(Math.max(25, Math.min(55, newWidthPercent)));
        }
      });
    };

    const handleMouseUp = () => {
      setIsResizingWidth(false);
    };

    if (isResizingWidth) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp, { capture: true });
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp, { capture: true });
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizingWidth]);

  const syncJobTrackerApplied = async () => {
    if (!lastJobId) return;

    if (user) {
      try {
        const jobRef = doc(db, 'users', user.uid, 'jobs', lastJobId);
        await updateDoc(jobRef, {
          status: 'Applied',
          appliedDate: Date.now(),
          updatedAt: serverTimestamp()
        });
        showToast("Job status updated to Applied in Tracker", "success");
      } catch (e) {
        console.error("Failed to update job status in Firestore", e);
      }
    } else {
      try {
        const savedJobs = localStorage.getItem('ai_job_tracker');
        if (savedJobs) {
          const jobs = JSON.parse(savedJobs);
          const updatedJobs = jobs.map((j: any) => 
            j.id === lastJobId ? { ...j, status: 'Applied', appliedDate: Date.now() } : j
          );
          localStorage.setItem('ai_job_tracker', JSON.stringify(updatedJobs));
          showToast("Job status updated to Applied in Tracker", "success");
        }
      } catch (e) {
        console.error("Failed to update job status in localStorage", e);
      }
    }
  };

  const canonicalDocument = useMemo(() => canonicalResume(results[activeAudience!] || data, {
    name: profileName, location: profileLocation, email: profileEmail, phone: profilePhone, linkedin: profileLinkedIn,
  }, data), [results, activeAudience, data, profileName, profileLocation, profileEmail, profilePhone, profileLinkedIn]);
  const canonicalBlocks = useMemo(() => exportBlocks(canonicalDocument), [canonicalDocument]);
  const compatibilityIssues = useMemo(() => {
    const issues = checkAtsCompatibility(canonicalDocument, canonicalBlocks, { masked: isPiiMasked });
    if (previewMode === 'standard') {
      for (const section of ['header', 'summary', 'skills', 'experience', 'projects', 'certifications', 'education']) {
        const style = getSectionStyle(section);
        issues.push(...checkAtsCompatibility(canonicalDocument, [], {
          font: style.fontFamily, sizePt: style.fontSize, scale: printScale,
        }).filter(issue => /font|body text/i.test(issue.message)));
      }
    }
    return issues.filter((issue, index, all) => all.findIndex(other => other.message === issue.message) === index);
  }, [canonicalDocument, canonicalBlocks, isPiiMasked, previewMode, getSectionStyle, printScale]);

  const downloadPDF = async () => {
    try {
      assertUnmaskedExport(isPiiMasked, canonicalBlocks);
    } catch (error) {
      showToast((error as Error).message, 'error');
      return;
    }
    const element = document.getElementById('resume-container');
    if (!element) return;

    // Save version automatically
    saveResumeVersion();

    // Sync to Job Tracker as Applied
    syncJobTrackerApplied();


    // Temporarily clear active section for clean PDF
    const previousActiveSection = activeSection;
    formattingDispatch({ type: 'SET_ACTIVE_SECTION', sectionId: null });
    setIsDownloading(true);

    try {
      // Small delay to allow React to re-render without highlights
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const targetOuterHTML = element.outerHTML;

      // Show the loader UI overlay
      setOptimizationProgress(0);
      setOptimizationStatus("Compiling Final PDF Asset...");
      setIsOptimizing(true);

      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = setInterval(() => {
        setOptimizationProgress(prev => {
           const next = prev + 5;
           if (next > 30 && prev <= 30) setOptimizationStatus("Configuring Print Scaling...");
           if (next > 60 && prev <= 60) setOptimizationStatus("Rendering PDF Document...");
           if (next > 85 && prev <= 85) setOptimizationStatus("Finalizing PDF Download...");
           return Math.min(95, next);
        });
      }, 500);

      // Extract all styles from the document to ensure the PDF matches the preview
      const styles = Array.from(document.styleSheets)
        .map((styleSheet) => {
          try {
            return Array.from(styleSheet.cssRules)
              .map((rule) => rule.cssText)
              .join("");
          } catch (e) {
            // Handle cross-origin stylesheets (like Google Fonts)
            return "";
          }
        })
        .join("\n");

      // Get all styles and imports
      const allStyles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(el => {
          if (el.tagName === 'STYLE') {
            return el.innerHTML;
          } else if (el.tagName === 'LINK') {
            // For link tags, we can't easily get the content, but we can try to include the import if it's a font
            const href = (el as HTMLLinkElement).href;
            if (href.includes('fonts.googleapis.com')) {
              return `@import url('${href}');`;
            }
          }
          return '';
        })
        .join('\n');

      const scaleCSS = SCALE_RESET_CSS;

      const role = targetRole || 'Resume';
      const companyStr = companyName ? `-${companyName}` : '';
      const driveFileName = resumeFileName(canonicalDocument, role, 'pdf', companyName);
      const downloadFileName = resumeFileName(canonicalDocument, role, 'pdf');
      // The company name is deliberately kept OUT of the PDF's Title metadata.
      // Chrome writes document.title into the PDF /Title field, which every reader
      // shows in its title bar and document properties. Embedding the target
      // company there means a recruiter at the next company opens the file and
      // sees it was tailored for a competitor. The company still goes in the
      // Google Drive filename, which is private to the user.
      const pdfTitle = `${sanitizedMetadata(canonicalDocument.personal_info.name) || 'Candidate'} - Resume`;

      const sessionResponse = await fetch('/api/pdf-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          html: targetOuterHTML,
          css: allStyles + '\n' + scaleCSS + (previewMode === 'simplified' ? atsSafePDFStyle() : ''),
          title: pdfTitle,
          scale: previewMode === 'simplified' ? 1 : printScale,
          fonts: customFonts.map(font => `
            @font-face {
              font-family: '${font.name}';
              src: url('${font.url}') format('${font.format}');
            }
          `).join('\n')
        }),
      });

      if (!sessionResponse.ok) {
        const contentType = sessionResponse.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const errorData = await sessionResponse.json();
          throw new Error(errorData.error || 'Failed to create PDF session');
        } else {
          throw new Error('Failed to create PDF session (Server Error)');
        }
      }

      const { sessionId } = await sessionResponse.json();
      
      const downloadUrl = `/api/download-pdf/${sessionId}`;
      const pdfResponse = await fetch(downloadUrl);
      
      if (!pdfResponse.ok) {
        const errText = await pdfResponse.text();
        throw new Error(`Failed to download PDF: ${errText}`);
      }
      
      const contentType = pdfResponse.headers.get('content-type');
      if (!contentType || !contentType.includes('application/pdf')) {
        throw new Error('Server did not return a valid PDF file.');
      }
      
      const blob = await pdfResponse.blob();
      const extracted = await extractTextFromPDFFile(new File([blob], downloadFileName, { type: 'application/pdf' }));
      const validation = validateExportText(canonicalBlocks.map(block => block.text).join('\n'), [extracted]);
      if (validation.errors.length) throw new Error(`PDF text validation failed: ${validation.errors[0]}`);
      const pageCount = Number(pdfResponse.headers.get('X-Resume-Page-Count'));
      if (pageCount > 2) showToast(`This PDF is ${pageCount} pages. All content is preserved; adjust layout or content rather than shrinking below readable text sizes.`, 'info');
      if (blob.size > 2.5 * 1024 * 1024) showToast('This PDF is over 2.5 MB. Large files may not parse reliably in some applicant tracking systems; check the employer’s upload requirements.', 'info');

      // Convert blob to base64 for Drive saving
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64data = (reader.result as string).split(',')[1];
        
        // Save to Google Drive
        try {
          const driveSaveResponse = await fetch('/api/save-to-drive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pdfData: base64data,
              fileName: driveFileName,
              versioningEnabled: versioningEnabled,
              accessToken: driveAccessToken,
              parentFolderId: selectedDriveFolder?.id
            })
          });
          
          if (driveSaveResponse.ok) {
            showToast('Resume saved to Google Drive!', 'success');
          } else {
            const driveError = await driveSaveResponse.json();
            console.error('Drive save error:', driveError);
            
            if (driveError.error && driveError.error.includes('AUTH_EXPIRED')) {
              setDriveAccessToken(null);
            }

            // Only show error if it's not just a missing env var (which is expected until configured)
            if (driveError.error && !driveError.error.includes("GOOGLE_SERVICE_ACCOUNT_KEY")) {
              showToast('Failed to save to Google Drive', 'error');
            }
          }
        } catch (driveErr) {
          console.error('Drive save fetch error:', driveErr);
        }
      };

      // Trigger download
      saveAs(blob, downloadFileName);
      showToast('PDF Downloaded successfully!', 'success');

    } catch (err: any) {
      console.error('PDF Generation Error:', err);
      showToast(err.message || 'Failed to generate PDF. Please try again.', 'error');
    } finally {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setOptimizationProgress(100);
      setOptimizationStatus("PDF Generated Successfully!");
      
      setTimeout(() => {
        setIsOptimizing(false);
        // Restore active section
        if (previousActiveSection) {
          formattingDispatch({ type: 'SET_ACTIVE_SECTION', sectionId: previousActiveSection });
        }
        setIsDownloading(false);
      }, 1500);
    }
  };

  const handleDownloadDOCX = async () => {
    try {
      assertUnmaskedExport(isPiiMasked, canonicalBlocks);
    } catch (error) {
      showToast((error as Error).message, 'error');
      return;
    }
    await downloadDOCX(canonicalDocument, targetRole, companyName, showToast, canonicalBlocks, isPiiMasked);
    
    // Sync to Job Tracker as Applied
    syncJobTrackerApplied();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const clearInputs = () => {
    setJobDescription('');
    setTargetRole('');
    setTargetCompany('none');
    setBrainDump('');
    setCompanyName('');
    setJobUrl('');
    setResults({});
    setActiveAudience(null);
    setSuitabilityResult(null);
    setOptimizationProgress(0);
    setSelectedAudiences(['microsoft']);
    setPrintScale(1);
    setZoom(1);

    // Clear the backend cache
    fetch('/api/cache/clear', { method: 'POST' }).catch(err => console.error("Failed to clear backend cache", err));
    
    showToast("Job details, layout scale, and cache cleared.", "info");
  };

  const renderSimplifiedResume = () => {
    return <AtsResume blocks={canonicalBlocks} masked={isPiiMasked} />;
  };

  const renderSection = (sectionId: string) => {
    const blocks = canonicalBlocks.filter(block => block.section === sectionId);
    if (blocks.length) {
      return <AtsResume key={sectionId} blocks={blocks} masked={isPiiMasked} sectionOnly activeSection={activeSection}
        onSection={id => formattingDispatch({ type: 'SET_ACTIVE_SECTION', sectionId: id })}
        sectionStyle={id => {
          const style = getSectionStyle(id);
          return { fontFamily: style.fontFamily, fontSize: `${style.fontSize}pt`, lineHeight: style.lineHeight,
            color: style.color, letterSpacing: `${style.letterSpacing}em`,
            padding: `${style.padding}px`, marginBottom: `${style.margin}px` };
        }}
      />;
    }
    return null;
  };

  if (showAdminDashboard) {
    return <AdminDashboard onBack={() => setShowAdminDashboard(false)} isDarkMode={isDarkMode} />;
  }

  if (!isAuthReady) {
    return (
      <div className={`h-screen flex flex-col items-center justify-center ${isDarkMode ? 'bg-neutral-950 text-white' : 'bg-neutral-50 text-neutral-900'}`}>
        <div className="w-12 h-12 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mb-4" />
        <h2 className="text-xl font-bold tracking-tighter opacity-50 uppercase">Securing Nexus AI...</h2>
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={
        <div 
          className={`h-screen flex flex-col items-center justify-center ${isDarkMode ? 'text-white' : 'text-neutral-900'} relative`}
          style={{ backgroundImage: 'var(--glass-bg-image)', backgroundSize: 'cover', backgroundPosition: 'center' }}
        >
          <div className="absolute inset-0 bg-black/20 pointer-events-none" />
          <div className="liquid-container z-0 opacity-30">
            <div className="liquid-blob w-[110vw] h-[110vh] bg-blue-500/20 -top-1/2 -left-1/4" />
          </div>
          <div className="w-12 h-12 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mb-4" />
          <h2 className="text-xl font-bold tracking-tighter opacity-50 uppercase">Loading Welcome Suite...</h2>
        </div>
      }>
        <ProfessionalWelcomePage 
          onLogin={handleGoogleLogin} 
          onEmailLogin={handleEmailLogin}
          onEmailSignUp={handleEmailSignUp}
          onPasswordReset={handlePasswordReset}
          externalError={error}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
        />
      </Suspense>
    );
  }

  return (
    <div 
      className={`h-screen flex flex-col overflow-hidden transition-colors duration-300 ${isDarkMode ? 'text-white' : 'text-slate-900'} font-sans selection:bg-emerald-500/30 relative z-0`}
      style={{ backgroundImage: 'var(--glass-bg-image)', backgroundSize: 'cover', backgroundPosition: 'center' }}
    >
      <div className={`absolute inset-0 transition-colors duration-1000 ${user ? 'bg-black/40' : 'bg-black/10 dark:bg-black/30'} pointer-events-none -z-10`} />
      <div className="workspace-overlay -z-5" />
      <GeminiOmniAurora />
      {activeTheme.id === 'infogeneus' && (
        <>
          <GeminiAurora />
          <DataStream />
          <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/5 via-transparent to-indigo-500/5 pointer-events-none z-[-1]" />
        </>
      )}
      <div className="liquid-container z-10 opacity-30">
        <div className="liquid-blob w-[110vw] h-[110vh] -top-1/2 -left-1/4" style={{ animationDelay: '-2s' }} />
        <div className="liquid-blob liquid-blob-secondary w-[80vw] h-[80vh] top-1/2 right-1/4" style={{ animationDelay: '-5s' }} />
        <div className="liquid-blob w-[90vw] h-[90vh] top-1/2 -right-1/4" style={{ animationDelay: '-12s' }} />
        <div className="liquid-blob liquid-blob-secondary w-[100vw] h-[100vh] -bottom-1/4 left-1/3" style={{ animationDelay: '-18s' }} />
      </div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <DriveFolderPicker 
          isOpen={isSelectingFolder}
          onClose={() => setIsSelectingFolder(false)}
          onSelect={(folder) => {
            setSelectedDriveFolder(folder);
            setIsSelectingFolder(false);
            showToast(`Target folder set to: ${folder.name}`, 'success');
          }}
          accessToken={driveAccessToken}
          isDarkMode={isDarkMode}
        />
        {confirmDialog && (
          <ConfirmDialog 
            message={confirmDialog.message} 
            onConfirm={confirmDialog.onConfirm} 
            onCancel={confirmDialog.onCancel} 
            isDarkMode={isDarkMode} 
          />
        )}

      {/* Main Container */}
      <div className="flex-1 flex flex-col relative w-full h-full min-w-0">
          <header className={`shrink-0 border-b z-30 transition-colors w-full h-16 flex items-center justify-between px-4 md:px-8 ${isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/5'}`}>
              <div className="flex items-center gap-2 sm:gap-6">
                <div className="font-bold text-xl tracking-tight flex items-center gap-2 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex shrink-0 items-center justify-center transition-colors shadow-sm ${isDarkMode ? 'bg-emerald-500/20 border border-emerald-500/50' : 'bg-neutral-900 border border-black'}`}>
                        <Cpu className={`w-3 h-3 sm:w-4 sm:h-4 text-emerald-400`} />
                    </div>
                    <span className={`tracking-tight text-[13px] sm:text-[15px] hidden md:inline-block ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>NEXUS AI</span>
                </div>

                <nav className="flex items-center gap-0.5 sm:gap-1">
                  {(['build', 'tools', 'profile'] as const).map(tab => (
                    <Link
                      key={tab}
                      to={`/${tab}`}
                      className={`px-2 py-1.5 sm:px-4 sm:py-2 rounded-lg text-[9px] sm:text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 ${
                        activeTab === tab 
                          ? (isDarkMode ? 'bg-emerald-500/10 text-emerald-400' : 'bg-black text-white px-3 sm:px-5') 
                          : (isDarkMode ? 'hover:bg-white/5 opacity-40 hover:opacity-100' : 'hover:bg-black/5 opacity-50 hover:opacity-100')
                      }`}
                      title={tab}
                    >
                      {tab === 'build' ? <Zap className="w-3.5 h-3.5 sm:hidden" /> : tab === 'tools' ? <LayoutGrid className="w-3.5 h-3.5 sm:hidden" /> : <UserCircle className="w-3.5 h-3.5 sm:hidden" />}
                      <span className="hidden sm:inline">{tab === 'build' ? 'Optimizer' : tab}</span>
                    </Link>
                  ))}
                </nav>
              </div>
              <div className="flex items-center gap-1 sm:gap-2 md:gap-4 shrink-0">
                  {(() => {
                    const activeAi = getActiveAiModel();
                    const activeProv = normalizeAiProvider(activeAi?.provider);
                    const hasGeminiReady = Boolean(sanitizeApiKey(geminiApiKey)) || (activeProv === 'gemini' && Boolean(sanitizeApiKey(activeAi?.apiKey)));
                    const hasOpenaiReady = Boolean(sanitizeApiKey(openaiApiKey)) || (activeProv === 'openai' && Boolean(sanitizeApiKey(activeAi?.apiKey)));
                    return (
                  <div className="flex items-center gap-1.5 sm:gap-3 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 shrink-0">
                    <div className="flex items-center gap-1 sm:gap-1.5" title={hasGeminiReady ? "Gemini Ready" : encryptedApiKey ? "Gemini Encrypted" : "Gemini Missing"}>
                      <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${hasGeminiReady ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : encryptedApiKey ? 'bg-amber-500' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'}`} />
                      <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-widest opacity-60 hidden xs:inline">Gemini</span>
                    </div>
                    <div className="w-px h-3 bg-black/10 dark:bg-white/10" />
                    <div className="flex items-center gap-1 sm:gap-1.5" title={hasOpenaiReady ? "OpenAI Ready" : encryptedApiKey ? "OpenAI Encrypted" : "OpenAI Missing"}>
                      <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${hasOpenaiReady ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : encryptedApiKey ? 'bg-amber-500' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'}`} />
                      <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-widest opacity-60 hidden xs:inline">OpenAI</span>
                    </div>
                    <button 
                      onClick={() => fetchKeysFromFirebase(true)}
                      disabled={isFetchingKeys}
                      className={`ml-0.5 sm:ml-1 p-0.5 sm:p-1 rounded-lg transition-all ${isFetchingKeys ? 'animate-spin opacity-50' : 'hover:bg-black/10 dark:hover:bg-white/10 opacity-60 hover:opacity-100'}`}
                      title="Sync Keys"
                    >
                      <RefreshCw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </button>
                  </div>
                    );
                  })()}
                  <button
                    onClick={() => isOptimizing ? handleStop() : handleOptimize()}
                    className={`relative overflow-hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-[10px] sm:text-xs uppercase tracking-widest transition-all ${
                        isOptimizing 
                            ? 'bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 shadow-red-500/5' 
                            : showOptimizeSuccess
                                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 animate-bounce'
                                : (isDarkMode 
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black' 
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white')
                    }`}
                  >
                    {isOptimizing && (
                      <motion.div 
                        className="absolute inset-0 bg-white/20 dark:bg-black/20 pointer-events-none"
                        initial={{ width: 0 }}
                        animate={{ width: `${optimizationProgress}%` }}
                        transition={{ ease: "linear", duration: 0.5 }}
                      />
                    )}
                    <div className="relative z-10 flex items-center gap-1.5">
                      {isOptimizing ? (
                        <>
                          <Square className="w-3 h-3 fill-current animate-pulse" />
                          <span className="hidden sm:inline">Stop ({Math.round(optimizationProgress)}%)</span>
                          <span className="sm:hidden">{Math.round(optimizationProgress)}%</span>
                        </>
                      ) : showOptimizeSuccess ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-black" />
                          <span>Done</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-3 h-3" />
                          <span className="hidden sm:inline">Optimize</span>
                        </>
                      )}
                    </div>
                  </button>
                  {user && (
                    <button onClick={() => syncAllData(false)} className={`p-1.5 sm:p-2 rounded-full transition-colors relative ${isDarkMode ? 'hover:bg-white/10 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'} ${hasUnsavedChanges ? 'bg-amber-500/10' : ''}`} title="Sync to Cloud">
                        <Cloud className={`w-4 h-4 sm:w-[18px] sm:h-[18px] transition-colors ${isSyncing ? 'animate-pulse text-blue-500' : hasUnsavedChanges ? 'text-amber-500' : ''}`} />
                        {hasUnsavedChanges && !isSyncing && <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500"></span>}
                    </button>
                  )}
                  <button onClick={() => setIsFocusMode(!isFocusMode)} className={`p-1.5 sm:p-2 hidden sm:flex rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'} ${isFocusMode ? 'bg-emerald-500/20' : ''}`} title={isFocusMode ? "Exit Focus Mode" : "Focus Mode"}>
                      {isFocusMode ? <EyeOff className="w-4 h-4 sm:w-[18px] sm:h-[18px]" /> : <Eye className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />}
                  </button>
                  <button onClick={resetLayout} className={`p-2 hidden md:flex rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'}`} title="Reset Layout">
                      <Maximize className="w-[18px] h-[18px]" />
                  </button>
                  {(user?.email === 'param_jariwala@yahoo.com' || user?.email === 'hackerharnish@gmail.com') && (
                      <button onClick={() => setShowAdminDashboard(true)} className={`p-1.5 sm:p-2 hidden sm:flex rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'}`} title="Admin Dashboard">
                          <BarChart3 className="w-[18px] h-[18px]" />
                      </button>
                  )}
                  <button onClick={() => setIsPiiMasked(!isPiiMasked)} className={`p-1.5 sm:p-2 hidden sm:flex rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-emerald-400' : 'hover:bg-black/5 text-emerald-600'} ${isPiiMasked ? 'bg-emerald-500/20 text-emerald-500' : ''}`} title={isPiiMasked ? "Show PII" : "Mask PII for Security"}>
                      {isPiiMasked ? <ShieldCheck className="w-[18px] h-[18px]" /> : <ShieldAlert className="w-[18px] h-[18px]" />}
                  </button>
                  <button onClick={() => setIsDarkMode(!isDarkMode)} className={`p-2 sm:p-2 rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-amber-400' : 'hover:bg-black/5 text-blue-600'}`}>
                      {isDarkMode ? <Sun className="w-5 h-5 sm:w-[18px] sm:h-[18px]" /> : <Moon className="w-5 h-5 sm:w-[18px] sm:h-[18px]" />}
                  </button>
                  <div className="relative">
                    <button 
                      onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)} 
                      className={`p-2 sm:p-2 rounded-full transition-colors ${isDarkMode ? 'hover:bg-white/10 text-rose-400' : 'hover:bg-black/5 text-rose-600'} ${isThemeMenuOpen ? (isDarkMode ? 'bg-rose-500/20 shadow-inner' : 'bg-rose-50 shadow-inner') : ''}`}
                      title="Change Theme"
                    >
                        <Palette className="w-5 h-5 sm:w-[18px] sm:h-[18px]" />
                    </button>
                    <AnimatePresence>
                      {isThemeMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setIsThemeMenuOpen(false)} />
                          <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            className={`fixed top-16 right-4 sm:right-8 md:right-8 w-48 p-2 rounded-2xl border shadow-2xl z-50 ${isDarkMode ? 'glass-panel border-white/20' : 'glass-panel-light border-black/10'}`}
                          >
                            <div className="space-y-1">
                              {BACKGROUND_THEMES.map(theme => (
                                <button
                                  key={theme.id}
                                  onClick={() => {
                                    setActiveTheme(theme);
                                    localStorage.setItem('activeThemeId', theme.id);
                                    setIsThemeMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                                    activeTheme.id === theme.id
                                      ? (isDarkMode ? `bg-${activeTheme.id === 'infogeneus' ? 'cyan' : 'emerald'}-500/20 text-${activeTheme.id === 'infogeneus' ? 'cyan' : 'emerald'}-400` : 'bg-black text-white')
                                      : (isDarkMode ? 'hover:bg-white/5 text-white/70' : 'hover:bg-black/5 text-black/70')
                                  }`}
                                >
                                  {theme.label}
                                  {activeTheme.id === theme.id && <Check className="w-3 h-3" />}
                                </button>
                              ))}
                              
                              <div className="pt-1 mt-1 border-t border-white/10">
                                <input 
                                  type="file" 
                                  ref={themeInputRef} 
                                  onChange={handleCustomTheme} 
                                  accept="image/*" 
                                  className="hidden" 
                                />
                                <button
                                  onClick={() => themeInputRef.current?.click()}
                                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                                    isDarkMode ? 'hover:bg-white/5 text-rose-400' : 'hover:bg-black/5 text-rose-600'
                                  }`}
                                >
                                  <ImagePlus className="w-3.5 h-3.5" />
                                  Custom Wallpaper
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                  <span className={`hidden sm:inline-block text-[10px] font-mono uppercase tracking-widest opacity-60 px-2 py-1 rounded bg-white/5 border border-white/10`}>V-3.0.0</span>
                  <div className={`hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-[10px] font-bold text-emerald-500 animate-pulse`}>
                      <Cpu className="w-3 h-3" />
                      <span>
                        {engineConfig.gemini.model === 'gemini-4-carbon'
                          ? 'GEMINI 4 CARBON (MULTI-FALLBACK)'
                          : engineConfig.gemini.model === 'gemini-4-neon'
                            ? 'GEMINI 4 NEON (MULTI-FALLBACK)'
                            : 'GEMINI 4 HYDROGEN (MULTI-FALLBACK)'}
                      </span>
                  </div>
                  <Link to="/profile" className={`flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full border transition-colors ${isDarkMode ? 'border-white/20 hover:border-emerald-500/50 bg-neutral-900' : 'border-black/10 hover:border-emerald-500/50 bg-white'}`}>
                    {user ? (
                      <span className="text-[9px] sm:text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">{user.email?.[0]}</span>
                    ) : (
                      <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-50" />
                    )}
                  </Link>
              </div>
          </header>

          {/* Main Workspace Area */}
          <main className="flex-1 flex flex-col sm:flex-row overflow-hidden relative w-full min-h-0 bg-transparent" ref={containerRef}>
              
              {/* Only show Config Pane if NOT on tools or jobs */}
              {activeTab !== 'tools' && (
                <div 
                  ref={leftPanelRef}
                  className={`flex flex-col h-full relative transition-all duration-200 ease-in-out ${isDarkMode ? 'glass-panel' : 'glass-panel-light'} gemini-glow-panel z-10 ${isFocusMode ? 'w-0 opacity-0 pointer-events-none border-none hidden sm:flex' : ''} ${isMobile ? 'h-1/2 sm:h-full w-full' : ''}`}
                  style={{ 
                    width: isFocusMode ? '0' : (isMobile ? '100%' : `${configWidth}%`),
                    minWidth: isFocusMode ? '0' : (isMobile ? '100%' : '320px'),
                    maxWidth: isFocusMode ? '0' : (isMobile ? '100%' : '800px')
                  }}
                >
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
            <AnimatePresence mode="wait">
              {activeTab === 'build' && (
                <motion.div 
                  key="build-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <section className={`rounded-3xl p-6 shadow-2xl transition-all duration-500 ${isDarkMode ? 'glass-card-dark' : 'glass-card'}`}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className={`p-2 rounded-xl ${isDarkMode ? 'bg-emerald-500/10' : 'bg-emerald-50'}`}>
                          <Zap className="w-5 h-5 text-emerald-500" />
                        </div>
                        <div>
                          <h2 className="font-bold text-lg tracking-tight text-white">Resume Optimizer</h2>
                          <p className="text-[10px] opacity-70 uppercase font-black tracking-widest text-emerald-400">Tailored Content Engine</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={clearInputs}
                          className={`p-2 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-white/5 text-white/40 hover:text-red-400' : 'hover:bg-black/5 text-black/40 hover:text-red-600'}`}
                          title="Clear all inputs"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                      <div className="space-y-8">
                        <ResumeHealthScore resumeText={resumeText} isDarkMode={isDarkMode} />
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="space-y-8"
                        >
                          {/* Targeting Content */}
                          <div className="space-y-4">
                            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">1. Targeting</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className={`block text-[10px] font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'text-white/70' : 'text-slate-800'}`}>Target Role *</label>
                                <div className="relative">
                                  <Target className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-60 text-white`} />
                                  <input 
                                    type="text"
                                    placeholder="e.g. Senior Azure Cloud Architect"
                                    className={`w-full pl-10 pr-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                                      isDarkMode ? 'bg-white/10 border-white/20 text-white placeholder:text-white/40' : 'bg-white/50 border-black/10 text-black placeholder:text-black/40'
                                    } backdrop-blur-sm shadow-inner`}
                                    value={targetRole}
                                    onChange={(e) => setTargetRole(e.target.value)}
                                  />
                                </div>
                              </div>
                              <div>
                                <label className={`block text-[10px] font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'text-white/70' : 'text-slate-800'}`}>Company Name *</label>
                                <div className="relative">
                                  <Building className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-60 text-white`} />
                                  <input 
                                    type="text"
                                    placeholder="e.g. Microsoft"
                                    className={`w-full pl-10 pr-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                                      isDarkMode ? 'bg-white/10 border-white/20 text-white placeholder:text-white/40' : 'bg-white/50 border-black/10 text-black placeholder:text-black/40'
                                    } backdrop-blur-sm shadow-inner`}
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Analysis Content */}
                          <div className="space-y-4">
                            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">2. Job Analysis</h3>
                            {activeAudience && results[activeAudience] && results[activeAudience].match_score !== undefined && (() => {
                              const analysis = results[activeAudience].match_analysis;
                              return (
                              <div
                                className={`p-4 rounded-xl border ${isDarkMode ? 'glass-panel border-white/10' : 'glass-panel-light border-black/5'}`}
                                title={analysis ? describeMatchScore(analysis.optimized) : undefined}
                              >
                                <div className="flex items-center justify-between">
                                <div>
                                  <h3 className={`text-xs font-bold uppercase tracking-widest ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>Match Score</h3>
                                  <p className={`text-[10px] mt-1 ${isDarkMode ? 'text-emerald-400/70' : 'text-emerald-600/70'}`}>
                                    {analysis
                                      ? `${analysis.optimized.matchedKeywords.length}/${analysis.optimized.totalKeywords} JD keywords matched (was ${analysis.baseline.matchedKeywords.length})`
                                      : 'Based on current JD'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  {results[activeAudience].baseline_score !== undefined && (
                                    <div className="text-right">
                                      <span className={`text-[10px] uppercase tracking-widest opacity-60 block`}>Old</span>
                                      <span className={`font-bold text-lg opacity-60 line-through`}>{results[activeAudience].baseline_score}%</span>
                                    </div>
                                  )}
                                  <div className="text-right">
                                    <span className={`text-[10px] uppercase tracking-widest text-emerald-500 block`}>New</span>
                                    <span className={`font-bold text-2xl text-emerald-500`}>{results[activeAudience].match_score}%</span>
                                  </div>
                                </div>
                                </div>
                                {analysis && analysis.optimized.missingKeywords.length > 0 && (
                                  <div className={`mt-3 pt-3 border-t ${isDarkMode ? 'border-white/10' : 'border-black/5'}`}>
                                    <span className="text-[9px] font-bold uppercase tracking-widest opacity-60">Still missing from resume</span>
                                    <div className="flex flex-wrap gap-1 mt-1.5">
                                      {analysis.optimized.missingKeywords.slice(0, 8).map((kw, i) => (
                                        <span key={`${kw}-${i}`} className="text-[9px] px-2 py-0.5 rounded-full border font-bold bg-red-500/10 border-red-500/20 text-red-400">
                                          {kw}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                              );
                            })()}
                            {activeAudience && results[activeAudience]?.impact_audit && (() => {
                              const audit = results[activeAudience].impact_audit!;
                              const tone = audit.score >= 75 ? 'text-emerald-500' : audit.score >= 55 ? 'text-amber-500' : 'text-red-500';
                              const stories = results[activeAudience].star_stories?.length ?? 0;
                              const unverified = audit.unverified_figure_bullets ?? 0;
                              return (
                              <div
                                className={`p-4 rounded-xl border ${isDarkMode ? 'glass-panel border-white/10' : 'glass-panel-light border-black/5'}`}
                                title={describeImpactScore(audit)}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <h3 className={`text-xs font-bold uppercase tracking-widest ${isDarkMode ? 'text-sky-400' : 'text-sky-700'}`}>FAANG / STAR Impact</h3>
                                    <p className="text-[10px] mt-1 opacity-70">
                                      {audit.bullets_evaluated} bullets · {Math.round(audit.quantified_ratio * 100)}% quantified · {stories} STAR {stories === 1 ? 'story' : 'stories'}
                                      {unverified > 0 && <span className="text-red-400"> · {unverified} unverified figure{unverified === 1 ? '' : 's'}</span>}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {typeof audit.baseline_score === 'number' && (
                                      <div className="text-right">
                                        <span className="text-[10px] uppercase tracking-widest opacity-60 block">Old</span>
                                        <span className="font-bold text-lg opacity-60 line-through">{audit.baseline_score}</span>
                                      </div>
                                    )}
                                    <div className="text-right">
                                      <span className={`text-[10px] uppercase tracking-widest block ${tone}`}>New</span>
                                      <span className={`font-bold text-2xl ${tone}`}>{audit.score}</span>
                                    </div>
                                  </div>
                                </div>
                                <details className={`mt-3 pt-3 border-t ${isDarkMode ? 'border-white/10' : 'border-black/5'}`}>
                                  <summary className="text-[9px] font-bold uppercase tracking-widest opacity-60 cursor-pointer select-none">
                                    Breakdown{audit.findings.length > 0 ? ` & top fixes (${audit.findings.length})` : ''}
                                  </summary>
                                  <div className="mt-2 space-y-1">
                                    {audit.components.map((component) => (
                                      <div key={component.id} className="flex items-center justify-between gap-3 text-[10px]" title={component.detail}>
                                        <span className="opacity-70 truncate">{component.label}</span>
                                        <span className="font-bold tabular-nums whitespace-nowrap">{Math.round(component.score * 100)}%</span>
                                      </div>
                                    ))}
                                  </div>
                                  {audit.findings.length > 0 && (
                                    <div className="mt-2 space-y-1.5">
                                      {audit.findings.slice(0, 4).map((finding, idx) => (
                                        <div key={`${finding.id}-${idx}`} className="text-[10px] leading-relaxed">
                                          <span className={`font-bold uppercase tracking-wider mr-1 ${
                                            finding.severity === 'high' ? 'text-red-500' : finding.severity === 'medium' ? 'text-amber-500' : 'opacity-50'
                                          }`}>{finding.severity}</span>
                                          <span className="opacity-80">{finding.issue}</span>
                                          <span className="opacity-50"> → {finding.fix}</span>
                                          {finding.bullet && (
                                            <p className="opacity-40 italic truncate mt-0.5" title={finding.bullet}>“{finding.bullet}”</p>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </details>
                              </div>
                              );
                            })()}
                            <div className="relative" ref={audienceDropdownRef}>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <label className={`text-xs font-bold uppercase tracking-wide ${isDarkMode ? 'text-white/70' : 'text-slate-800'}`}>Target Audiences (Multi-select)</label>
                                <div ref={audienceControlRef} className="flex shrink-0 rounded bg-emerald-500/10">
                                  <button
                                    type="button"
                                    onClick={() => void handleAutoSelectAudiences(true, true, true)}
                                    disabled={isAutoSelectingAudiences || !jobDescription.trim()}
                                    title={!jobDescription.trim() ? 'Paste a job description to use Auto-Select.' : 'Re-analyze the JD and apply the best audiences.'}
                                    className={`flex items-center gap-1 py-1 px-2 text-xs font-semibold rounded-l hover:bg-emerald-500/20 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}
                                  >
                                    {isAutoSelectingAudiences && <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                                    {isAutoSelectingAudiences ? 'Analyzing…' : 'Auto-Select'}
                                  </button>
                                  <button
                                    ref={audienceCaretRef}
                                    type="button"
                                    aria-label="Auto-Select details"
                                    aria-expanded={isAudienceDetailsOpen}
                                    aria-controls="audience-auto-select-details"
                                    onClick={() => {
                                      setIsAudienceDropdownOpen(false);
                                      setIsAudienceDetailsOpen(open => !open);
                                    }}
                                    className={`px-1 border-l border-emerald-500/20 rounded-r hover:bg-emerald-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}
                                  >
                                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                              {isAudienceDetailsOpen && createPortal(
                                <div
                                  id="audience-auto-select-details"
                                  ref={audiencePopoverRef}
                                  role="dialog"
                                  aria-label="Auto-Select details"
                                  tabIndex={-1}
                                  style={audiencePopoverPosition}
                                  className={`fixed z-50 overflow-y-auto rounded-xl border p-3 text-xs shadow-xl space-y-3 ${isDarkMode ? 'bg-neutral-950 border-white/20 text-white' : 'bg-white border-slate-200 text-slate-900'}`}
                                >
                                  {currentAudienceDecision ? (
                                    <>
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className={`rounded px-2 py-1 font-semibold ${isDarkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'}`}>
                                          {currentAudienceDecision.source === 'rules' ? 'Rules fallback' : 'AI'}
                                        </span>
                                        {[currentAudienceDecision.signals.seniority.value, currentAudienceDecision.signals.peopleManagement.value,
                                          ...currentAudienceDecision.signals.platforms, currentAudienceDecision.signals.orgScale.value]
                                          .filter(value => value !== 'not stated').slice(0, 4).map(value => (
                                            <span key={value} className={`rounded px-2 py-1 ${isDarkMode ? 'bg-white/10' : 'bg-slate-100'}`}>{value}</span>
                                          ))}
                                      </div>
                                      <ol className="space-y-2">
                                        {currentAudienceDecision.audiences.map(pick => (
                                          <li key={pick.id}>
                                            <div className="flex items-center gap-2" title={pick.reason}>
                                              <span className="min-w-0 flex-1 font-semibold">{pick.label}</span>
                                              <span>{Math.round(pick.confidence * 100)}%</span>
                                              <button type="button" disabled={selectedAudiences.includes(pick.id)}
                                                onClick={() => {
                                                  manualAudienceFingerprint.current = currentAudienceFingerprint;
                                                  setSelectedAudiences(selected => selected.includes(pick.id) ? selected : [...selected, pick.id]);
                                                }}
                                                className="rounded border px-2 py-1 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500">
                                                {selectedAudiences.includes(pick.id) ? 'Selected' : 'Add'}
                                              </button>
                                            </div>
                                            {pick.evidence.length > 0 && (
                                              <details className="mt-1">
                                                <summary className="cursor-pointer">JD evidence</summary>
                                                {pick.evidence.map((quote, index) => (
                                                  <blockquote key={index} className="mt-1 border-l-2 border-emerald-500 pl-2 break-words">{quote}</blockquote>
                                                ))}
                                              </details>
                                            )}
                                          </li>
                                        ))}
                                      </ol>
                                      {currentAudienceDecision.customPersona && (
                                        <button type="button" className="text-left underline break-words focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
                                          onClick={() => {
                                            manualAudienceFingerprint.current = currentAudienceFingerprint;
                                            setCustomAudience(currentAudienceDecision.customPersona!);
                                            setSelectedAudiences(['custom']);
                                          }}>
                                          Use as custom persona: {currentAudienceDecision.customPersona}
                                        </button>
                                      )}
                                      {currentAudienceDecision.warnings.length > 0 && (
                                        <p className={`truncate ${isDarkMode ? 'text-amber-300' : 'text-amber-800'}`} title={currentAudienceDecision.warnings.join(' ')}>
                                          {currentAudienceDecision.warnings[0]}
                                        </p>
                                      )}
                                    </>
                                  ) : <p>Paste a job description, then click Auto-Select.</p>}
                                  <div className={`border-t pt-2 space-y-2 ${isDarkMode ? 'border-white/15' : 'border-slate-200'}`}>
                                    <label className="flex items-start gap-2">
                                      <input type="checkbox" checked={autoAudienceEnabled}
                                        onChange={() => setAutoAudienceEnabled(enabled => !enabled)} />
                                      Auto-select when the JD changes
                                    </label>
                                    <p>Each selected audience creates its own resume version.</p>
                                  </div>
                                </div>,
                                document.body,
                              )}
                              <button
                                ref={audienceFieldRef}
                                onClick={() => {
                                  setIsAudienceDetailsOpen(false);
                                  setIsAudienceDropdownOpen(!isAudienceDropdownOpen);
                                }}
                                className={`w-full px-3 py-2 text-xs border rounded-lg flex items-center justify-between transition-all ${
                                  isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                }`}
                              >
                                <span className="truncate flex items-center gap-2">
                                  {selectedAudiences.length > 0
                                    ? (
                                      <>
                                        {isAutomaticAudienceSelection && (
                                          <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${isDarkMode ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-700'}`}>AI</span>
                                        )}
                                        {selectedAudiences.map(id => id === 'custom' ? (customAudience || 'Custom Persona') : (AUDIENCES.find(a => a.id === id)?.label || id)).join(', ')}
                                      </>
                                    )
                                    : 'Select audiences...'}
                                </span>
                                <ChevronDown className="w-4 h-4 opacity-50" />
                              </button>
                              {isAudienceDropdownOpen && (
                                <div className={`absolute z-50 w-full mt-1 border rounded-lg shadow-lg max-h-60 overflow-y-auto ${
                                  isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/5'
                                }`}>
                                  <div className="p-2 border-b border-white/10 flex gap-2">
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        manualAudienceFingerprint.current = jdFingerprint(jobDescription, targetRole);
                                        setSelectedAudiences(['microsoft']);
                                      }}
                                      className="flex-1 py-1 text-[10px] font-bold uppercase tracking-widest bg-emerald-500/10 text-emerald-500 rounded hover:bg-emerald-500/20 transition-colors"
                >
                                      Reset
                                    </button>
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        manualAudienceFingerprint.current = jdFingerprint(jobDescription, targetRole);
                                        setSelectedAudiences([]);
                                      }}
                                      className="flex-1 py-1 text-[10px] font-bold uppercase tracking-widest bg-red-500/10 text-red-500 rounded hover:bg-red-500/20 transition-colors"
                                    >
                                      Clear
                                    </button>
                                  </div>
                                  {AUDIENCES.map((audience) => (
                                    <button
                                      key={audience.id}
                                      onClick={() => toggleAudience(audience.id)}
                                      className={`w-full px-3 py-2 text-xs flex items-center gap-2 ${
                                        selectedAudiences.includes(audience.id)
                                          ? (isDarkMode ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-500/10 text-emerald-700')
                                          : (isDarkMode ? 'text-white hover:bg-white/5' : 'text-black hover:bg-black/5')
                                      }`}
                                    >
                                      <span>{audience.icon}</span>
                                      {audience.label}
                                      {selectedAudiences.includes(audience.id) && <CheckCircle2 className="w-4 h-4 ml-auto" />}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {selectedAudiences.includes('custom') && (
                                <motion.div 
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="mt-3"
                                >
                                  <input 
                                    type="text"
                                    placeholder="Enter custom persona/audience (e.g., Frontend Lead)..."
                                    value={customAudience}
                                    onChange={(e) => setCustomAudience(e.target.value)}
                                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                                      isDarkMode ? 'bg-white/5 border-white/10 text-white placeholder:text-white/40' : 'bg-[#F9F9F9] border-black/10 text-black'
                                    }`}
                                  />
                                </motion.div>
                              )}
                            </div>
                            
                            <div>
                              <label className={`block text-[10px] font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'text-white/70' : 'text-slate-800'}`}>Job Description / URL</label>
                              <div className="space-y-3">
                                <div className="relative group">
                                  <input 
                                    type="url"
                                    placeholder="Paste Job Posting URL here"
                                    className={`w-full px-4 py-3 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all pr-12 ${
                                      isDarkMode ? 'bg-white/10 border-white/20 text-white placeholder:text-white/40' : 'bg-[#F9F9F9] border-black/10 text-black'
                                    }`}
                                    value={jobUrl}
                                    onChange={(e) => setJobUrl(e.target.value)}
                                  />
                                  {isFetchingJob && (
                                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                      <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                                    </div>
                                  )}
                                </div>
                                <textarea 
                                  ref={jdTextareaRef}
                                  placeholder="Or paste the full job description text here..."
                                  className={`w-full h-32 p-4 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-y text-sm leading-relaxed ${
                                    isDarkMode ? 'bg-white/10 border-white/20 text-white placeholder:text-white/40' : 'bg-[#F9F9F9] border-black/10 text-black'
                                  }`}
                                  value={jobDescription}
                                  onChange={(e) => setJobDescription(e.target.value)}
                                />
                                
                                <div
                                role="button"
                                tabIndex={isCheckingSuitability || (!jobDescription && !jobUrl) || !resumeText ? -1 : 0}
                                onClick={() => {
                                  if (isCheckingSuitability || (!jobDescription && !jobUrl) || !resumeText) return;
                                  handleCheckSuitability();
                                }}
                                className={`w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all border ${
                                  isCheckingSuitability || (!jobDescription && !jobUrl) || !resumeText
                                    ? (isDarkMode ? 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed' : 'bg-black/5 border-black/10 text-black/30 cursor-not-allowed')
                                    : (isDarkMode ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/40 shadow-lg shadow-indigo-500/20' : 'bg-white border-blue-200 text-blue-600 hover:bg-blue-50 shadow-md shadow-blue-500/10')
                                }`}
                              >
                                  {isCheckingSuitability ? (
                                    <div className="flex items-center gap-2">
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          isSuitabilityCancelledRef.current = true;
                                          setIsCheckingSuitability(false);
                                        }}
                                        className="px-2 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 rounded text-[9px] font-black uppercase transition-colors"
                                      >
                                        Stop
                                      </button>
                                      <div className="flex items-center gap-1.5">
                                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                        Evaluating Fit...
                                      </div>
                                    </div>
                                  ) : suitabilityResult ? (
                                    <>
                                      <div className={`px-1.5 py-0.5 rounded text-[10px] font-black mr-1 ${
                                        suitabilityResult.matchScore >= 80 ? 'bg-emerald-500 text-white' :
                                        suitabilityResult.matchScore >= 60 ? 'bg-amber-500 text-white' :
                                        'bg-red-500 text-white'
                                      }`}>
                                        {suitabilityResult.matchScore}%
                                      </div>
                                      Check All Resumes
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="w-4 h-4" />
                                      Check All Resumes for Fit
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Nexus Pro Advanced Features */}
                          <div className={`rounded-xl border p-5 transition-all shadow-sm ${isDarkMode ? 'bg-purple-500/5 border-purple-500/20' : 'bg-purple-50/50 border-purple-200'}`}>
                            <div className="flex items-center gap-2 mb-4">
                              <Sparkles className="w-4 h-4 text-purple-500" />
                              <span className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">Advanced "Nexus Pro" Intelligence</span>
                            </div>

                            <div className="space-y-6">
                              {/* Corporate DNA Selector */}
                              <div className="relative" ref={companyDropdownRef}>
                                <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${isDarkMode ? 'opacity-50' : 'opacity-70'}`}>Corporate DNA Tailoring</label>
                                <button
                                  onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
                                  className={`w-full px-4 py-3 text-xs border rounded-xl flex items-center justify-between transition-all ${
                                    isDarkMode ? 'bg-black border-white/10 text-white hover:bg-black/80' : 'bg-white border-black/5 text-black hover:bg-white/90'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-lg">{TARGET_COMPANIES.find(c => c.id === targetCompany)?.icon}</span>
                                    <div className="text-left">
                                      <div className="font-bold">{TARGET_COMPANIES.find(c => c.id === targetCompany)?.label}</div>
                                      <div className="text-[9px] opacity-40 font-medium tracking-tight">Signal: {TARGET_COMPANIES.find(c => c.id === targetCompany)?.signal}</div>
                                    </div>
                                  </div>
                                  <ChevronDown className={`w-4 h-4 transition-transform ${isCompanyDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>
                                
                                <AnimatePresence>
                                  {isCompanyDropdownOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, y: -10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className={`absolute left-0 right-0 mt-2 p-2 rounded-xl border shadow-2xl z-50 max-h-72 overflow-y-auto custom-scrollbar ${
                                        isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/5'
                                      }`}
                                    >
                                      {TARGET_COMPANIES.map((company) => (
                                        <button
                                          key={company.id}
                                          onClick={() => {
                                            setTargetCompany(company.id);
                                            setIsCompanyDropdownOpen(false);
                                          }}
                                          className={`w-full p-3 rounded-lg flex items-center gap-3 transition-all text-left ${
                                            targetCompany === company.id 
                                              ? (isDarkMode ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-50 text-purple-600')
                                              : (isDarkMode ? 'bg-black hover:bg-white/5 text-white/70' : 'bg-white hover:bg-black/5 text-black/70')
                                          }`}
                                        >
                                          <span className="text-xl shrink-0">{company.icon}</span>
                                          <div>
                                            <div className="text-xs font-bold">{company.label}</div>
                                            <div className="text-[9px] opacity-50 font-medium">Signal: {company.signal}</div>
                                          </div>
                                          {targetCompany === company.id && <Check className="w-3.5 h-3.5 ml-auto" />}
                                        </button>
                                      ))}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>

                              {/* Brain Dump Input - Hidden for now */}
                              <div className="space-y-2 hidden">
                                <div className="flex items-center justify-between">
                                  <label className={`block text-[10px] font-black uppercase tracking-widest ${isDarkMode ? 'opacity-50' : 'opacity-70'}`}>The "Brain Dump" Context</label>
                                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20">
                                    <div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                                    <span className="text-[8px] font-black uppercase text-purple-500">Long Context Mode</span>
                                  </div>
                                </div>
                                <p className="text-[9px] opacity-40 font-medium leading-tight mb-2 italic">Paste raw annual reviews, GitHub logs, or unstructured notes here. AI will sift for gold.</p>
                                <textarea
                                  placeholder="Dump unstructured data (reviews, wikis, logs)..."
                                  className={`w-full h-28 p-4 text-xs border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all resize-none leading-relaxed ${
                                    isDarkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-[#F9F9F9] border-black/5 text-black'
                                  }`}
                                  value={brainDump}
                                  onChange={(e) => setBrainDump(e.target.value)}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Settings Content */}
                          <div className="space-y-4">
                            <h3 className="text-xs font-bold uppercase tracking-widest opacity-50">3. Optimization Settings</h3>
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <label className={`block text-[10px] font-bold uppercase tracking-widest ${isDarkMode ? 'opacity-50' : 'opacity-70'}`}>Optimization Mode</label>
                                <button 
                                  onMouseEnter={() => setShowModeInfo(true)}
                                  onMouseLeave={() => setShowModeInfo(false)}
                                  className="text-emerald-500 hover:text-emerald-400 transition-colors"
                                >
                                  <Info className="w-4 h-4" />
                                </button>
                              </div>
                              <AnimatePresence>
                                {showModeInfo && (
                                  <motion.div 
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className={`mb-3 p-3 rounded-lg text-xs leading-relaxed border ${
                                      isDarkMode ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200' : 'bg-emerald-50 border-emerald-100 text-emerald-800'
                                    }`}
                                  >
                                    <p className="font-bold mb-1">Mode Details:</p>
                                    <ul className="space-y-1">
                                      <li><span className="font-semibold">Conservative:</span> {MODE_DESCRIPTIONS.conservative}</li>
                                      <li><span className="font-semibold">Balanced:</span> {MODE_DESCRIPTIONS.balanced}</li>
                                      <li><span className="font-semibold">Aggressive:</span> {MODE_DESCRIPTIONS.aggressive}</li>
                                    </ul>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                              <div className="grid grid-cols-3 gap-2">
                                {(['conservative', 'balanced', 'aggressive'] as const).map((m) => (
                                  <button
                                    key={m}
                                    onClick={() => setMode(m)}
                                    className={`py-2 text-[11px] font-bold rounded-lg border transition-all capitalize tracking-tight ${
                                      mode === m 
                                        ? (isDarkMode ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-black text-white border-black')
                                        : (isDarkMode ? 'bg-white/5 text-white/60 border-white/10 hover:border-white/30' : 'bg-white text-black/60 border-black/5 hover:border-black/20')
                                    }`}
                                  >
                                    {m}
                                  </button>
                                ))}
                              </div>
                              
                              <div className="mt-4 space-y-2">
                                <button
                                  onClick={() => setRecruiterSimulationMode(!recruiterSimulationMode)}
                                  className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-between border transition-all ${
                                    recruiterSimulationMode
                                      ? (isDarkMode ? 'bg-red-500/20 border-red-500 text-red-200' : 'bg-red-50 border-red-500 text-red-800')
                                      : (isDarkMode ? 'glass-panel border-white/10 text-white/60' : 'glass-panel-light border-black/5 text-black/60')
                                  }`}
                                >
                                  Recruiter Simulation Mode
                                  <div className={`w-3 h-3 rounded-full ${recruiterSimulationMode ? 'bg-red-500' : 'bg-gray-400'}`} />
                                </button>
                                
                                <label className="flex items-center gap-2 mt-4 cursor-pointer">
                                  <input 
                                    type="checkbox" 
                                    checked={fastMode} 
                                    onChange={(e) => setFastMode(e.target.checked)}
                                    className="accent-emerald-500"
                                  />
                                  <span className="text-[11px] font-bold">Fast Mode (Use Flash Model)</span>
                                </label>
                              </div>
                            </div>
                          </div>

                          {/* AI Engine Settings */}
                          <div className={`rounded-xl border p-5 transition-all shadow-sm ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/5'}`}>
                            <div className="flex items-center gap-2 mb-4">
                              <Cpu className="w-4 h-4 text-emerald-500" />
                              <span className="text-[10px] font-black uppercase tracking-widest">AI Engine Configuration</span>
                            </div>
                            
                            <div className="space-y-6">
                              <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest mb-3 opacity-50">Select Engine</label>
                                <div className="grid grid-cols-2 gap-2">
                                  {(['gemini', 'openai', 'hybrid-gemini', 'hybrid-openai'] as const).map((eng) => (
                                    <button
                                      key={eng}
                                      onClick={() => setSelectedEngine(eng)}
                                      className={`py-2 text-[9px] font-black rounded-lg border transition-all capitalize tracking-widest ${
                                        selectedEngine === eng 
                                          ? (isDarkMode ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-black text-white border-black')
                                          : (isDarkMode ? 'bg-white/5 text-white/40 border-white/10' : 'bg-white text-black/40 border-black/5')
                                      }`}
                                    >
                                      {eng.replace('hybrid-', 'Hybrid ')}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-4">
                                {!selectedEngine.startsWith('hybrid') ? (
                                  <div className="relative">
                                    <select 
                                      className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 appearance-none ${
                                        isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                      }`}
                                      value={engineConfig[selectedEngine === 'gemini' ? 'gemini' : 'openai'].model}
                                      onChange={(e) => setEngineConfig({
                                        ...engineConfig,
                                        [selectedEngine === 'gemini' ? 'gemini' : 'openai']: { ...engineConfig[selectedEngine === 'gemini' ? 'gemini' : 'openai'], model: e.target.value }
                                      })}
                                    >
                                      {selectedEngine === 'gemini' && (
                                        <>
                                          <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Fastest Default)</option>
                                          <option value="gemini-4-neon">Gemini 4 Neon</option>
                                          <option value="gemini-4-carbon">Gemini 4 Carbon</option>
                                        </>
                                      )}
                                      {selectedEngine === 'openai' && (
                                        <>
                                          <option value="gpt-4o">GPT-4o</option>
                                          <option value="gpt-4o-mini">GPT-4o Mini</option>
                                          <option value="o3-mini">OpenAI o3-mini</option>
                                        </>
                                      )}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 opacity-40 pointer-events-none" />
                                  </div>
                                ) : (
                                  <div className={`p-3 rounded-xl border flex items-center gap-3 ${isDarkMode ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50 border-emerald-200'}`}>
                                    <Zap className="w-4 h-4 text-emerald-500 shrink-0" />
                                    <p className="text-[10px] opacity-70 leading-relaxed font-medium">Smart routing enabled: Using Gemini for analysis and OpenAI for tone optimization.</p>
                                  </div>
                                )}
                                
                                {/* AI Manager Models - Custom models synced to cloud */}
                                {aiModels.length > 0 && (
                                  <div className="mt-4 space-y-2">
                                    <label className="block text-[9px] font-black uppercase tracking-widest mb-2 opacity-50">AI Manager Models (Cloud Synced)</label>
                                    <div className="space-y-2">
                                      {aiModels.map((model) => (
                                        <div
                                          key={model.id}
                                          onClick={() => setActiveAiModelId(model.id)}
                                          className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all ${
                                            activeAiModelId === model.id
                                              ? (isDarkMode ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                                              : (isDarkMode ? 'bg-white/5 border-white/10 text-white/60 hover:border-white/20 hover:bg-white/10' : 'bg-white border-black/5 text-black/70 hover:border-black/10 hover:bg-black/5')
                                          }`}
                                        >
                                          <div className="flex items-center gap-2 flex-1 min-w-0">
                                            <div className={`w-2 h-2 rounded-full ${activeAiModelId === model.id ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                                            <div>
                                              <div className="text-xs font-bold truncate">{model.name}</div>
                                              <div className="text-[9px] opacity-60 truncate">{model.provider.toUpperCase()} • {model.model} {activeAiModelId === model.id && ' (ACTIVE)'}</div>
                                            </div>
                                          </div>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleActiveAiModel(model.id);
                                            }}
                                            className={`p-1.5 rounded-lg transition-colors text-[9px] font-bold ${
                                              activeAiModelId === model.id
                                                ? 'bg-emerald-500 text-black'
                                                : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                                            }`}
                                          >
                                            {activeAiModelId === model.id ? 'Default' : 'Set Default'}
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                    {activeAiModelId && (
                                      <p className="text-[9px] mt-2 opacity-60 italic">Active model will be used for all optimizations. Change in AI Manager or here.</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>


                        </motion.div>
                      </div>
                          
                          {Object.keys(multiSuitabilityResults).length > 1 && (
                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                              {masterResumes.map(resume => {
                                const result = multiSuitabilityResults[resume.id];
                                if (!result) return null;
                                const isSelected = selectedResumeId === resume.id;
                                return (
                                  <button
                                    key={resume.id}
                                    onClick={() => setSuitabilityResult(result)}
                                    className={`p-2 rounded-lg border text-left transition-all ${
                                      suitabilityResult === result
                                        ? (isDarkMode ? 'bg-blue-500/20 border-blue-500/50' : 'bg-blue-50 border-blue-200')
                                        : (isDarkMode ? 'bg-black/20 border-white/5 hover:border-white/10' : 'bg-slate-50 border-slate-200 hover:border-slate-300')
                                    }`}
                                  >
                                    <p className={`text-[9px] font-black uppercase truncate ${isDarkMode ? 'text-white/40' : 'text-slate-500'}`}>
                                      {resume.name}
                                    </p>
                                    <div className="flex items-center justify-between mt-0.5">
                                      <span className={`text-xs font-bold ${
                                        result.matchScore >= 80 ? 'text-emerald-500' :
                                        result.matchScore >= 60 ? 'text-amber-500' :
                                        'text-red-500'
                                      }`}>
                                        {result.matchScore}%
                                      </span>
                                      {suitabilityResult === result && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {suitabilityResult && (
                              <div className={`mt-3 p-4 rounded-xl border ${
                                suitabilityResult.verdict === 'Strong Match' 
                                  ? (isDarkMode ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-200')
                                  : suitabilityResult.verdict === 'Stretch Role'
                                    ? (isDarkMode ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-200')
                                    : (isDarkMode ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-200')
                              }`}>
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    {suitabilityResult.verdict === 'Strong Match' && <CheckCircle2 className={`w-5 h-5 ${isDarkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />}
                                    {suitabilityResult.verdict === 'Stretch Role' && <AlertCircle className={`w-5 h-5 ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`} />}
                                    {suitabilityResult.verdict === 'Not Recommended' && <AlertCircle className={`w-5 h-5 ${isDarkMode ? 'text-red-400' : 'text-red-600'}`} />}
                                    <span className={`font-bold ${
                                      suitabilityResult.verdict === 'Strong Match' ? (isDarkMode ? 'text-emerald-400' : 'text-emerald-700') :
                                      suitabilityResult.verdict === 'Stretch Role' ? (isDarkMode ? 'text-amber-400' : 'text-amber-700') :
                                      (isDarkMode ? 'text-red-400' : 'text-red-700')
                                    }`}>
                                      {suitabilityResult.verdict}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <div className={`text-sm font-bold px-2 py-1 rounded-md ${
                                      suitabilityResult.matchScore >= 80 ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                                      suitabilityResult.matchScore >= 60 ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                                      'bg-red-500/20 text-red-600 dark:text-red-400'
                                    }`} title={suitabilityResult.matchAnalysis ? describeMatchScore(suitabilityResult.matchAnalysis) : undefined}>
                                      {suitabilityResult.matchScore}% Match
                                    </div>
                                    {suitabilityResult.impactAudit && (
                                      <div
                                        className={`text-[10px] font-bold px-2 py-1 rounded-md ${
                                          suitabilityResult.impactAudit.score >= 75 ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                                          suitabilityResult.impactAudit.score >= 55 ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' :
                                          'bg-red-500/20 text-red-600 dark:text-red-400'
                                        }`}
                                        title={`FAANG/STAR bullet impact of this resume as it stands\n${describeImpactScore(suitabilityResult.impactAudit)}`}
                                      >
                                        Impact {suitabilityResult.impactAudit.score}
                                      </div>
                                    )}
                                    {/* Both halves are computed: the posting is matched, and the bullets meet the FAANG/STAR bar. */}
                                    {suitabilityResult.matchScore >= 80 && (suitabilityResult.impactAudit?.score ?? 0) >= 75 && (
                                      <div
                                        className="bg-gradient-to-r from-blue-600 to-purple-600 text-white text-[9px] font-black px-2 py-1 rounded-md shadow-lg animate-pulse flex items-center gap-1"
                                        title="JD match of 80% or more, and FAANG/STAR bullet impact of 75 or more"
                                      >
                                        <Zap className="w-2.5 h-2.5 fill-current" />
                                        FAANG READY
                                      </div>
                                    )}
                                  </div>
                                </div>
                                
                                <p className={`text-sm mb-3 ${isDarkMode ? 'text-white/80' : 'text-black/80'}`}>
                                  {suitabilityResult.reasoning}
                                </p>

                                {suitabilityResult.dealbreakers.length > 0 && (
                                  <div className="mb-3">
                                    <span className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-red-400' : 'text-red-600'}`}>Dealbreakers</span>
                                    <ul className="mt-1 space-y-1">
                                      {suitabilityResult.dealbreakers.map((db, i) => (
                                        <li key={i} className={`text-xs flex items-start gap-1.5 ${isDarkMode ? 'text-white/70' : 'text-black/70'}`}>
                                          <span className="text-red-500 mt-0.5"></span> {db}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {suitabilityResult.strengths.length > 0 && (
                                  <div className="mb-4">
                                    <span className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>Key Strengths</span>
                                    <ul className="mt-1 space-y-1">
                                      {suitabilityResult.strengths.map((str, i) => (
                                        <li key={i} className={`text-xs flex items-start gap-1.5 ${isDarkMode ? 'text-white/70' : 'text-black/70'}`}>
                                          <span className="text-emerald-500 mt-0.5"></span> {str}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {suitabilityResult.critique && suitabilityResult.critique.length > 0 && (
                                  <div className="border-t border-black/10 dark:border-white/10 pt-4 mt-2">
                                    <div className="flex items-center gap-2 mb-3">
                                      <ShieldAlert className="w-4 h-4 text-red-500" />
                                      <span className="text-xs font-black uppercase tracking-widest text-red-500">Expert Audit (Red Team)</span>
                                      {suitabilityResult.readinessScore !== undefined && (
                                         <span className="ml-auto text-[10px] font-bold bg-red-500 text-white px-1.5 py-0.5 rounded">
                                           Ready: {suitabilityResult.readinessScore}%
                                         </span>
                                      )}
                                    </div>
                                    <div className="space-y-3">
                                      {suitabilityResult.critique.map((item, i) => (
                                        <div key={i} className="flex gap-2">
                                          <div className={`w-1 shrink-0 rounded-full mt-1.5 h-1.5 ${
                                            item.severity === 'high' ? 'bg-red-500' :
                                            item.severity === 'medium' ? 'bg-orange-500' :
                                            'bg-blue-50'
                                          }`} />
                                          <div>
                                            <div className="flex items-center gap-1.5 mb-0.5">
                                               <span className="text-[9px] font-bold uppercase opacity-50">{item.category}</span>
                                            </div>
                                            <p className={`text-[10px] leading-relaxed ${isDarkMode ? 'text-white/70' : 'text-black/70'}`}>
                                              {item.feedback}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                          {/* Custom AI Optimization Prompt */}
                          <div className="mt-4">
                            <label className={`block text-[10px] font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'opacity-50' : 'opacity-70'}`}>Custom AI Optimization Prompt (Optional)</label>
                            <textarea 
                              placeholder="Add your own instructions for the AI (e.g., 'Focus more on my cloud architecture experience' or 'Use a more formal British English tone')"
                              value={customPrompt}
                              onChange={(e) => setCustomPrompt(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && e.ctrlKey) {
                                  e.preventDefault();
                                  setCustomPrompt(prev => prev + '\n');
                                }
                              }}
                              rows={3}
                              className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-none text-sm ${
                                isDarkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-[#F9F9F9] border-black/5 text-black'
                              }`}
                            />
                            <p className="text-[10px] opacity-40 mt-1">These instructions will be given high priority during the resume optimization process.</p>
                          </div>

                          <div className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-[11px] ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/5'}`}>
                            <span className="min-w-0">
                              <span className="block text-[10px] font-bold uppercase tracking-widest">Trend Alignment</span>
                              <span className={isDarkMode ? 'opacity-60' : 'opacity-70'}>
                                {!followLinkedInTrends
                                  ? 'Off - trending skills are not considered.'
                                  : marketTrendStatus || (
                                    trendSource === 'linkedin-import'
                                      ? linkedInTrendImport
                                        ? 'Using the LinkedIn data you imported; unsupported skills are never added.'
                                        : 'Import your LinkedIn data below. Until you do, trends are skipped.'
                                      : `Adzuna demand for ${trendPreview?.label ?? 'the target role'}: India and supported APAC markets, including remote-posting searches. Loaded on Optimize; unsupported skills are never added.`
                                  )}
                              </span>
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={followLinkedInTrends}
                              aria-label="Use trend alignment"
                              onClick={() => setFollowLinkedInTrends((enabled) => !enabled)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                followLinkedInTrends ? 'bg-emerald-500' : isDarkMode ? 'bg-white/15' : 'bg-black/15'
                              }`}
                            >
                              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${followLinkedInTrends ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                            </button>
                          </div>

                          {followLinkedInTrends && (
                            <div className="space-y-2">
                              <div role="radiogroup" aria-label="Trend source" className="flex flex-wrap gap-1.5">
                                {([
                                  ['market', 'Job market (Adzuna, daily)'],
                                  ['linkedin-import', 'My LinkedIn data'],
                                ] as const).map(([id, label]) => (
                                  <button
                                    key={id}
                                    type="button"
                                    role="radio"
                                    aria-checked={trendSource === id}
                                    onClick={() => setTrendSource(id)}
                                    className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition-colors ${
                                      trendSource === id
                                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                                        : isDarkMode ? 'border-white/10 hover:bg-white/10' : 'border-black/10 hover:bg-black/5'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                              {trendSource === 'linkedin-import' && (
                                <LinkedInTrendImport
                                  record={linkedInTrendImport}
                                  defaultRole={targetRole}
                                  isDarkMode={isDarkMode}
                                  onSave={(record) => {
                                    setLinkedInTrendImport(record);
                                    showToast(`Imported ${record.skills.length} LinkedIn skills.`, 'success');
                                  }}
                                  onRemove={() => {
                                    setLinkedInTrendImport(null);
                                    showToast('Imported LinkedIn data removed.', 'info');
                                  }}
                                />
                              )}
                            </div>
                          )}

                          {masterComparison.length > 0 && (
                            <div className={`px-3 py-2 rounded-xl border text-[11px] ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/5'}`}>
                              <p className="font-bold">Last optimization source: {masterComparison[0].name} ({masterComparison[0].analysis.score}% JD match)</p>
                              <p className="opacity-60">Computed before rewriting; ties retain the current master. Current editor changes are included.</p>
                              <div className="mt-1 flex flex-wrap gap-2">
                                {masterComparison.map(r => (
                                  <span key={r.id} title={describeMatchScore(r.analysis)}>{r.name}: {r.analysis.score}%</span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-[11px] ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/5'}`}>
                            <span className="min-w-0 truncate" title={bulletRulesSummary(bulletRules).join(' · ')}>
                              <span className="text-[10px] font-bold uppercase tracking-widest">Bullet Rules: </span>
                              <span className={isDarkMode ? 'opacity-60' : 'opacity-70'}>
                                {!bulletRules.enabled
                                  ? 'Off - using tenure-based budgets'
                                  : bulletRulesSummary(bulletRules).join(' · ') || 'Enabled; remaining roles use tenure'}
                              </span>
                            </span>
                            <Link to="/profile" className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-emerald-500 hover:underline">
                              Edit
                            </Link>
                          </div>
                        
                        {/* Optimize Button Section */}
                          <div className="pt-4 border-t border-black/5 dark:border-white/10">
                            <div className="flex gap-3">

                              <button
                                onClick={() => {
                                  console.log("[Nexus AI] Optimize Button Clicked");
                                  if (isOptimizing) {
                                    handleStop();
                                    return;
                                  }
                                  if (isExtracting) return;
                                  handleOptimize();
                                }}
                                disabled={isExtracting}
                                className={`relative overflow-hidden flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${
                                  isOptimizing 
                                    ? 'bg-red-500/10 border border-red-500/20 text-red-500 shadow-red-500/5' 
                                    : showOptimizeSuccess
                                      ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 transition-all scale-105'
                                      : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20'
                                }`}
                              >
                                {isOptimizing && (
                                  <motion.div 
                                    className="absolute inset-x-0 bottom-0 h-1 omni-progress-bar pointer-events-none"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${optimizationProgress}%` }}
                                    transition={{ ease: "linear", duration: 0.5 }}
                                  />
                                )}
                                <div className="relative z-10 flex items-center justify-center gap-2">
                                  {isOptimizing ? (
                                    <>
                                      <Square className="w-5 h-5 fill-current animate-pulse" />
                                      Stop Optimization ({Math.round(optimizationProgress)}%)
                                    </>
                                  ) : showOptimizeSuccess ? (
                                    <>
                                      <CheckCircle2 className="w-5 h-5" />
                                      Optimization Ready!
                                    </>
                                  ) : (
                                    <>
                                      <Zap className="w-5 h-5" />
                                      Optimize Resume
                                    </>
                                  )}
                                </div>
                              </button>
                            </div>

                            {/* Token Usage Display */}
                            <div className={`mt-4 p-3 rounded-xl border ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-black/5 border-black/5'}`}>
                              <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center gap-2 w-full">
                                  <Cpu className="w-3 h-3 opacity-50" />
                                  <div className="flex items-center justify-between w-full">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-widest opacity-50">Token Monitor</span>
                                      <button 
                                        onClick={fetchTokenUsage}
                                        disabled={isRefreshingTokens}
                                        className={`p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors ${isRefreshingTokens ? 'animate-spin opacity-50' : 'opacity-50 hover:opacity-100'}`}
                                        title="Refresh Token Usage"
                                      >
                                        <RefreshCw className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                    <button 
                                      onClick={generateTokenReport}
                                      disabled={isDownloading}
                                      className="text-[10px] font-bold text-emerald-500 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                                    >
                                      <Download className="w-3 h-3" />
                                      Generate Report
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Deep Research Report */}
                              <AnimatePresence>
                                {deepResearchReport && (
                                  <motion.div 
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="mt-4"
                                  >
                                    <div className={`p-6 rounded-2xl border ${isDarkMode ? 'bg-purple-900/10 border-purple-500/20' : 'bg-purple-50 border-purple-200'}`}>
                                      <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                          <Sparkles className="w-4 h-4 text-purple-500" />
                                          <h4 className="text-xs font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">Deep Research Intelligence Report</h4>
                                        </div>
                                        <button 
                                          onClick={() => setDeepResearchReport(null)}
                                          className="text-[10px] font-bold uppercase opacity-40 hover:opacity-100"
                                        >
                                          Dismiss
                                        </button>
                                      </div>
                                      <div className={`text-xs leading-relaxed space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar pr-2 ${isDarkMode ? 'text-white/80' : 'text-black/80'}`}>
                                        <div className="markdown-body">
                                          <Markdown>{deepResearchReport}</Markdown>
                                        </div>
                                      </div>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                              <div className="flex justify-end mb-2">
                                <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest text-right">
                                  {selectedEngine.includes('hybrid') ? 'Hybrid Mode' : `Active Engine: ${engineConfig.gemini.model}`}
                                  <br />
                                  <span className="opacity-40 text-[7px]">
                                    {engineConfig.gemini.model === 'gemini-4-neon' && 'Fallback: 4 Hydrogen → 4 Carbon → 3.6 Flash → 3.1 Lite'}
                                    {engineConfig.gemini.model === 'gemini-4-carbon' && 'Fallback: 4 Hydrogen → 4 Neon → 3.6 Flash → 3.1 Lite'}
                                    {engineConfig.gemini.model !== 'gemini-4-neon' && engineConfig.gemini.model !== 'gemini-4-carbon' && 'Fallback: 4 Neon → 4 Carbon → 3.6 Flash → 3.1 Lite'}
                                  </span>
                                </span>
                              </div>
                              
                              <div className="space-y-3">
                                {(selectedEngine === 'gemini' || selectedEngine.startsWith('hybrid')) && (
                                  <div className={selectedEngine.startsWith('hybrid') ? 'pb-2 border-b border-black/5 dark:border-white/5' : ''}>
                                    {selectedEngine.startsWith('hybrid') && <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500 block mb-1">Stage 1: Gemini Analysis</span>}
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] uppercase opacity-40 font-bold">Input Tokens</span>
                                        <span className="text-xs font-mono font-bold">{(tokenUsage.gemini.input / 1000).toFixed(1)}k</span>
                                      </div>
                                      <div className="flex flex-col">
                                        <span className="text-[9px] uppercase opacity-40 font-bold">Output Tokens</span>
                                        <span className="text-xs font-mono font-bold">{(tokenUsage.gemini.output / 1000).toFixed(1)}k</span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                                
                                {(selectedEngine === 'openai' || selectedEngine === 'hybrid-openai') && (
                                  <div className="pt-2">
                                    {selectedEngine === 'hybrid-openai' && <span className="text-[9px] font-black uppercase tracking-widest text-blue-500 block mb-1">Stage 3: OpenAI Generation</span>}
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] uppercase opacity-40 font-bold">Input Tokens</span>
                                        <span className="text-xs font-mono font-bold">{(tokenUsage.openai.input / 1000).toFixed(1)}k</span>
                                      </div>
                                      <div className="flex flex-col">
                                        <span className="text-[9px] uppercase opacity-40 font-bold">Output Tokens</span>
                                        <span className="text-xs font-mono font-bold">{(tokenUsage.openai.output / 1000).toFixed(1)}k</span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          {/* Strategic Insights - Moved inside the build section for direct feedback */}
                          {Object.keys(results).length > 0 && activeAudience && results[activeAudience] && (
                            <div className="mt-6 rounded-xl border overflow-hidden transition-all duration-300 bg-emerald-500/5 border-emerald-500/10">
                              <div className="p-4 border-b border-white/10 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-500">
                                  <Zap className="w-5 h-5" />
                                </div>
                                <h3 className="font-bold text-sm">Optimization Insights</h3>
                              </div>
                              <div className="p-4 text-xs leading-relaxed opacity-80 space-y-4">
                                {results[activeAudience].match_score !== undefined && (
                                  <div className="flex items-center justify-between p-3 rounded-lg bg-black/5 dark:bg-white/5">
                                    <span className="font-bold">Match Score</span>
                                    <span className={`font-bold text-sm ${results[activeAudience].match_score >= 80 ? 'text-emerald-500' : results[activeAudience].match_score >= 60 ? 'text-yellow-500' : 'text-red-500'}`}>
                                      {results[activeAudience].match_score}%
                                    </span>
                                  </div>
                                )}
                                
                                {Array.isArray(results[activeAudience].rejection_reasons) && results[activeAudience].rejection_reasons!.length > 0 && (
                                  <div className="space-y-2">
                                    <h4 className="font-bold text-red-500 flex items-center gap-2">
                                      <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                      Rejection Risks
                                    </h4>
                                    <ul className="list-disc pl-5 space-y-1 text-red-400">
                                      {results[activeAudience].rejection_reasons!.map((reason, i) => (
                                        <li key={i}>{reason}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {Array.isArray(results[activeAudience].improvement_notes) && results[activeAudience].improvement_notes!.length > 0 && (
                                  <div className="space-y-2">
                                    <h4 className="font-bold text-emerald-500 flex items-center gap-2">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                      Improvements
                                    </h4>
                                    <ul className="list-disc pl-5 space-y-1">
                                      {results[activeAudience].improvement_notes!.map((note, i) => (
                                        <li key={i}>{note}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {(() => {
                                  // Prefer the computed analysis of the optimized resume; older saved
                                  // results only carry the extracted JD keywords.
                                  const analysis = results[activeAudience].match_analysis;
                                  const registry = analysis
                                    ? [
                                        ...analysis.optimized.matchedKeywords.map((kw) => ({ kw, isFound: true })),
                                        ...analysis.optimized.missingKeywords.map((kw) => ({ kw, isFound: false })),
                                      ]
                                    : (results[activeAudience]._intermediateData?.jdKeywords || []).slice(0, 15).map((kw: string) => ({
                                        kw,
                                        isFound: resumeText.toLowerCase().includes(kw.toLowerCase()),
                                      }));
                                  if (registry.length === 0) return null;
                                  return (
                                  <div className="space-y-3 mt-4 pt-4 border-t border-black/10 dark:border-white/10">
                                    <h4 className="font-bold text-[10px] uppercase tracking-widest opacity-60">Target Keyword Registry</h4>
                                    <div className="flex flex-wrap gap-1.5">
                                      {registry.map(({ kw, isFound }, i) => (
                                          <span 
                                            key={i} 
                                            className={`text-[9px] px-2 py-0.5 rounded-full border font-bold transition-all ${
                                              isFound 
                                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' 
                                                : 'bg-white/5 border-white/5 text-white/30'
                                            }`}
                                          >
                                            {kw}
                                          </span>
                                      ))}
                                    </div>
                                  </div>
                                  );
                                })()}
                              </div>
                            </div>
                          )}
                      </section>

                      {/* Power User Tips */}
                      <div className={`mt-6 p-4 rounded-xl border border-dashed flex items-start gap-3 ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/10'}`}>
                        <div className={`p-2 rounded-lg shrink-0 ${isDarkMode ? 'bg-purple-500/10 text-purple-400' : 'bg-purple-50 text-purple-600'}`}>
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-[10px] font-black uppercase tracking-widest mb-1">Nexus Pro-Tip</h4>
                          <p className="text-[11px] opacity-60 leading-relaxed font-medium">
                            {(() => {
                              const tips = [
                                "Use the Google XYZ formula: 'Accomplished [X] as measured by [Y], by doing [Z]' - and only claim a [Y] you can defend.",
                                "FAANG recruiters spend ~6 seconds on the first pass. Open every bullet with the action and close on what changed.",
                                "Ensure your 'Skills' section matches the JD keywords in our Registry exactly for high ATS score.",
                                "Leadership is not just for managers. Show how you mentored peers or led cross-functional efforts.",
                                "Exact numbers beat round ones: add real figures (users served, latency before and after) to your master resume - the optimizer never invents them."
                              ];
                              return tips[Math.floor((Date.now() / 86400000) % tips.length)]; // Daily rotation
                            })()}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                {activeTab === 'profile' && (
                <motion.div 
                  key="profile-tab"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <section className={`rounded-2xl border p-6 shadow-xl transition-colors ${isDarkMode ? 'glass-panel border-white/10' : 'glass-panel-light border-black/5'}`}>
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2">
                        <Users className={`w-5 h-5 ${isDarkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />
                        <h2 className="font-semibold text-lg">Account Settings</h2>
                      </div>
                      <button 
                        onClick={user ? handleLogout : handleLogin}
                        className={`px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-full transition-colors ${
                          isDarkMode 
                            ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30' 
                            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border border-emerald-200'
                        }`}
                      >
                        {user ? 'Logout' : 'Login'}
                      </button>
                    </div>
                    
                    {user ? (
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium">Logged in as: {user.email}</p>
                            <p className="text-[10px] opacity-70 mt-0.5 font-mono">
                              Firebase Gemini Key: {geminiApiKey ? `${geminiApiKey.slice(0, 6)}...${geminiApiKey.slice(-4)}` : encryptedApiKey ? 'Encrypted in Firestore' : 'Not Configured'}
                              {' • '}
                              OpenAI: {openaiApiKey ? `${openaiApiKey.slice(0, 5)}...${openaiApiKey.slice(-4)}` : 'Not Configured'}
                            </p>
                          </div>
                          <button
                            onClick={() => fetchKeysFromFirebase(true)}
                            disabled={isFetchingKeys}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500/30 text-[10px] font-bold uppercase tracking-wider shrink-0"
                          >
                            {isFetchingKeys ? 'Refreshing...' : 'Refresh from Firebase'}
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">Gemini API Key (Saved Encrypted on Firebase)</label>
                          <input 
                            type="password"
                            placeholder="Paste your new Paid Gemini API Key (AIza...)"
                            value={geminiApiKey}
                            onChange={(e) => {
                              setGeminiApiKey(e.target.value);
                              setIsApiKeySaved(false);
                            }}
                            className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                              isDarkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-[#F9F9F9] border-black/5 text-black'
                            }`}
                          />
                          <p className="mt-1 text-[9px] opacity-50 italic">Updating here replaces your Firebase key and updates matching active AI Manager models.</p>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">OpenAI API Key (Optional)</label>
                          <input 
                            type="password"
                            placeholder="Enter your OpenAI API Key (Optional)"
                            value={openaiApiKey}
                            onChange={(e) => {
                              setOpenaiApiKey(e.target.value);
                              setIsApiKeySaved(false);
                            }}
                            className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                              isDarkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-[#F9F9F9] border-black/5 text-black'
                            }`}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            onClick={handleSaveProfile}
                            disabled={isSavingProfile}
                            className={`w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 ${
                              isSavingProfile
                                ? 'bg-gray-400 text-white cursor-not-allowed'
                                : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'
                            }`}
                          >
                            {isSavingProfile ? 'Updating...' : 'Update Keys on Firebase'}
                          </button>
                          <button
                            onClick={() => {
                              setConfirmDialog({
                                message: "Clean up all old API keys and AI Manager models from your Firebase profile? You can then save your new Paid API key.",
                                onConfirm: () => {
                                  setConfirmDialog(null);
                                  void handleCleanupFirebaseKeys(true);
                                },
                                onCancel: () => setConfirmDialog(null)
                              });
                            }}
                            disabled={isSavingProfile}
                            className="w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 border border-amber-500/30"
                          >
                            Clean Up Old Firebase Keys
                          </button>
                        </div>

                        <div className="mt-8 pt-8 border-t border-white/10">
                          <label className="block text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">Master Resume Source</label>
                          <div className="flex gap-4 mb-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input type="radio" value="local" checked={resumeSource === 'local'} onChange={(e) => setResumeSource(e.target.value as 'local')} className="text-emerald-500" />
                              <span className="text-xs">Local (Code)</span>
                            </label>
                            {user && <label className="flex items-center gap-2 cursor-pointer">
                              <input type="radio" value="firestore" checked={resumeSource === 'firestore'} onChange={(e) => setResumeSource(e.target.value as 'firestore')} className="text-emerald-500" />
                              <span className="text-xs">Firestore</span>
                            </label>}
                          </div>
                          

                          {resumeSource === 'local' && user && (
                            <button
                                onClick={async () => {
                                    setIsSyncing(true);
                                    await setDoc(doc(db, 'users', user.uid), { masterResume: resumeText }, { merge: true });
                                    setIsSyncing(false);
                                    showToast("Synced to Firestore", "success");
                                }}
                                disabled={isSyncing}
                                className="w-full py-2 mb-4 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-bold uppercase tracking-widest"
                            >
                                {isSyncing ? "Syncing..." : "Sync Resume to Firestore"}
                            </button>
                          )}

                          <button
                              onClick={() => {
                                  const reloadedText = JSON.stringify(defaultMasterResume, null, 2);
                                  setResumeText(reloadedText);
                                  setMasterResumes(prev => {
                                    const updated = prev.map(r =>
                                      r.id === selectedResumeId || r.id === 'default'
                                        ? { ...r, data: defaultMasterResume as any }
                                        : r
                                    );
                                    localStorage.setItem('masterResumes', JSON.stringify(updated));
                                    return updated;
                                  });
                                  showToast("Master resume reloaded from local file (Sem 6)", "info");
                              }}
                              className="w-full py-2 mb-4 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 text-xs font-bold uppercase tracking-widest"
                          >
                              Reload Master Resume from Local
                          </button>

                          <label className="block text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">Upload Master Resume (PDF, JSON, TXT)</label>
                          <input 
                            type="file"
                            accept=".pdf,.json,.txt"
                            onChange={handleFileUpload}
                            className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                              isDarkMode ? 'bg-white/5 border-white/10 text-white' : 'bg-[#F9F9F9] border-black/5 text-black'
                            }`}
                          />
                          {fileName && (
                            <p className="mt-2 text-[10px] font-bold text-emerald-500 flex items-center gap-1.5 uppercase tracking-widest">
                              <FileText className="w-3 h-3" />
                              Active: {fileName}
                            </p>
                          )}
                          <label className="flex items-center gap-2 mt-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isResumePersistent}
                              onChange={(e) => setIsResumePersistent(e.target.checked)}
                              className="w-4 h-4 text-emerald-500 rounded border-black/10 focus:ring-emerald-500 focus:ring-offset-0 bg-transparent"
                            />
                            <span className="text-xs opacity-70">Save for all sessions</span>
                          </label>
                        </div>

                        {/* ========================================================
                           AI MANAGER SECTION
                           ======================================================== */}
                        <div className="mt-8 pt-8 border-t border-white/10">
                          <div className="flex items-center justify-between mb-4">
                            <label className="block text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50 flex items-center gap-2">
                              <Cpu className="w-3 h-3" />
                              AI Model Manager
                            </label>
                            {user && (
                              <button
                                onClick={() => setIsManagingAi(!isManagingAi)}
                                className={`text-[9px] font-bold uppercase tracking-widest transition-colors ${isManagingAi ? 'text-emerald-400' : 'text-emerald-500/60 hover:text-emerald-400'}`}
                              >
                                {isManagingAi ? 'Hide Manager' : 'Manage AI Models'}
                              </button>
                            )}
                          </div>

                          {isManagingAi && (
                            <div className="space-y-3">
                              {/* Add New AI Model Form */}
                              <div className="p-3 rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5">
                                <label className="block text-[9px] font-bold uppercase tracking-widest mb-2 opacity-60">Add New AI Model</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                                  <input
                                    type="text"
                                    placeholder="Display Name (e.g. Gemini 4 Hydrogen)"
                                    value={newAiModel.name}
                                    onChange={(e) => setNewAiModel({ ...newAiModel, name: e.target.value })}
                                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                                      isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                    }`}
                                  />
                                  <input
                                    type="text"
                                    placeholder="Provider (gemini or openai)"
                                    value={newAiModel.provider}
                                    onChange={(e) => setNewAiModel({ ...newAiModel, provider: e.target.value })}
                                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                                      isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                    }`}
                                  />
                                  <input
                                    type="text"
                                    placeholder="Model ID (e.g. gemini-4-hydrogen)"
                                    value={newAiModel.model}
                                    onChange={(e) => setNewAiModel({ ...newAiModel, model: e.target.value })}
                                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                                      isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                    }`}
                                  />
                                  <input
                                    type="password"
                                    placeholder="API Key"
                                    value={newAiModel.apiKey}
                                    onChange={(e) => setNewAiModel({ ...newAiModel, apiKey: e.target.value })}
                                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                                      isDarkMode ? 'bg-black text-white border-white/10' : 'bg-white text-black border-black/10'
                                    }`}
                                  />
                                </div>
                                <button
                                  onClick={addAiModel}
                                  disabled={isSavingAiModels || !newAiModel.name || !newAiModel.provider || !newAiModel.model || !newAiModel.apiKey}
                                  className={`w-full py-2 rounded-xl font-bold text-[9px] uppercase tracking-widest transition-all ${
                                    isSavingAiModels || !newAiModel.name || !newAiModel.provider || !newAiModel.model || !newAiModel.apiKey
                                      ? 'bg-gray-400 text-white cursor-not-allowed'
                                      : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
                                  }`}
                                >
                                  {isSavingAiModels ? 'Saving...' : 'Add Model'}
                                </button>
                              </div>

                              {/* AI Models List */}
                              {aiModels.length > 0 ? (
                                <div className="space-y-2">
                                  <label className="block text-[9px] font-bold uppercase tracking-widest mb-2 opacity-60">Your AI Models (synced to cloud)</label>
                                  {aiModels.map((model) => (
                                    <div key={model.id} className="flex items-center justify-between p-2.5 rounded-xl border bg-white/5 dark:bg-black/5 border-white/10 dark:border-white/5">
                                      <div className="flex items-center gap-3 flex-1 min-w-0">
                                        <div className={`w-2 h-2 rounded-full ${model.isActive ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                                        <div>
                                          <div className="text-xs font-bold truncate">{model.name}</div>
                                          <div className="text-[9px] opacity-50 truncate">{model.provider} • {model.model}</div>
                                        </div>
                                        {model.isActive && (
                                          <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/20">Default</span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 ml-2">
                                        <button
                                          onClick={() => toggleActiveAiModel(model.id)}
                                          className={`p-1.5 rounded-lg transition-colors ${
                                            model.isActive
                                              ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                                              : 'bg-white/5 text-white/40 hover:bg-white/10 dark:bg-black/5 dark:text-white/60 dark:hover:bg-black/10'
                                          }`}
                                          title={model.isActive ? 'Set as Default' : 'Set as Default'}
                                        >
                                          <Check className={`w-2.5 h-2.5 ${model.isActive ? 'fill-current' : ''}`} />
                                        </button>
                                        <button
                                          onClick={() => setEditingAiModelId(model.id)}
                                          className="p-1.5 rounded-lg hover:bg-white/10 dark:hover:bg-black/10 transition-colors"
                                          title="Edit"
                                        >
                                          <Edit2 className="w-3 h-3 opacity-60" />
                                        </button>
                                        <button
                                          onClick={() => deleteAiModelFromFirestore(model.id)}
                                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500 transition-colors"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-center py-4 opacity-50">
                                  <p className="text-[9px]">No AI models configured yet. Add your first model above.</p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Edit Inline Form (simplified - just toggle active for now) */}
                          {editingAiModelId && (
                            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 mt-3">
                              <label className="block text-[9px] font-bold uppercase tracking-widest mb-2 opacity-60">Editing Model</label>
                              <p className="text-xs mb-3">Use the "Set as Default" button above to switch models. Edit name/provider/model by re-adding the model.</p>
                              <button
                                onClick={() => setEditingAiModelId(null)}
                                className="w-full py-2 rounded-xl text-[9px] font-bold text-red-500 hover:text-red-400 transition-colors"
                              >
                                Cancel Edit
                              </button>
                            </div>
                          )}
                        </div>
                        {/* ======================================================== */}

                      <button
                        onClick={() => {
                          setConfirmDialog({
                            message: "Are you sure you want to clear all saved API keys (including AI Manager models) from Firebase?",
                            onConfirm: () => {
                              setConfirmDialog(null);
                              void handleCleanupFirebaseKeys(true);
                            },
                            onCancel: () => setConfirmDialog(null)
                          });
                        }}
                        className="w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20"
                      >
                        Clear All Saved Firebase Keys
                      </button>
                      </div>
                    ) : (
                      <div className="text-center py-8 opacity-60">
                        <p>Please login to save your API key and master resume.</p>
                      </div>
                    )}
                  </section>

                  <BulletRulesSettings
                    rules={bulletRules}
                    onChange={setBulletRules}
                    isDarkMode={isDarkMode}
                    resumeText={resumeText}
                    jobDescription={jobDescription}
                  />

                  {/* Google Drive Status/Reconnect */}
                  {!driveAccessToken && user && (
                    <div className="mt-6 p-4 rounded-xl border border-dashed border-blue-500/30 bg-blue-500/5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 rounded-lg bg-blue-500/20 text-blue-500">
                          <Cloud className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm">Cloud Backups</h3>
                          <p className="text-[10px] opacity-60">Save & version your PDFs to Google Drive</p>
                        </div>
                      </div>
                      <button
                        onClick={handleConnectDrive}
                        disabled={isAuthProcessing}
                        className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                      >
                        {isAuthProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                        {isAuthProcessing ? "Connecting..." : "Connect Google Drive"}
                      </button>
                    </div>
                  )}

                  {/* Google Drive Backups - Now integrated as a vertical component in profile */}
                  {driveAccessToken && (
                    <div className={`mt-6 rounded-xl border overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-black/5'}`}>
                      <div className="p-4 border-b border-black/5 dark:border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-blue-500/20 text-blue-500">
                            <Cloud className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-sm">Cloud Backups</h3>
                            <p className="text-[10px] opacity-50">PDF Archive in Google Drive</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={fetchDriveFiles}
                            disabled={isFetchingDriveFiles}
                            className={`p-2 rounded-lg hover:bg-white/5 transition-colors ${isFetchingDriveFiles ? 'animate-spin opacity-50' : ''}`}
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setIsSelectingFolder(true)}
                            className="text-[10px] font-bold px-3 py-1.5 rounded-lg bg-blue-500/20 text-blue-500 hover:bg-blue-500/30 transition-colors"
                          >
                            Change Folder
                          </button>
                        </div>
                      </div>
                      <div className="px-4 py-2 text-[10px] opacity-60">
                        Current folder: {selectedDriveFolder?.name || 'Default (Root)'}
                      </div>
                      <div className="p-2 max-h-60 overflow-y-auto custom-scrollbar">
                        {isFetchingDriveFiles && driveFiles.length === 0 ? (
                          <div className="py-8 text-center opacity-40 text-[10px] uppercase tracking-widest">
                            Scanning cloud...
                          </div>
                        ) : driveFiles.length > 0 ? (
                          <div className="space-y-1">
                            {driveFiles.map((file) => (
                              <div 
                                key={file.id}
                                className={`p-2 rounded-lg flex items-center justify-between group transition-colors ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-black/5'}`}
                              >
                                <div className="flex items-center gap-2 overflow-hidden flex-1">
                                  <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                  <p className="text-[11px] font-medium truncate">{file.name}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <a 
                                    href={file.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1 px-2 rounded bg-white/5 text-[9px] font-bold uppercase hover:bg-emerald-500/20 transition-colors"
                                  >
                                    View
                                  </a>
                                  <button 
                                    onClick={() => handleDeleteDriveFile(file.id)}
                                    className="p-1 text-red-500 hover:bg-red-500/10 rounded"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-8 text-center opacity-40 text-[10px] uppercase tracking-widest">
                            No cloud backups
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

        {/* Vertical Resize Handle (Left/Right) */}
          {!isFocusMode && activeTab !== 'tools' && (
            <div 
              onMouseDown={handleMouseDownDivider}
              onDoubleClick={resetLayout}
              className={`hidden md:flex w-[3px] cursor-col-resize justify-center items-center group z-30 transition-colors hover:w-1.5 ${isResizingWidth ? 'bg-emerald-500 w-1.5' : 'hover:bg-emerald-500/30'}`}
            >
              <div className={`w-0.5 h-12 rounded-full transition-colors ${isResizingWidth ? 'bg-white' : 'bg-neutral-300 dark:bg-neutral-700 group-hover:bg-emerald-500'}`} />
            </div>
          )}

          {/* Result Section */}
          <div className={`flex-1 min-w-0 flex flex-col h-full overflow-hidden border-l border-black/5 dark:border-white/10 shadow-2xl relative z-20 ${isDarkMode ? 'glass-panel' : 'glass-panel-light'} gemini-glow-panel ${isMobile ? (isFocusMode ? 'h-full flex-1' : 'h-1/2 sm:h-full') : 'flex'}`}>
            <AnimatePresence mode="wait">
              {activeTab === 'tools' ? (
                <motion.div 
                  key="tools-pane"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.02 }}
                  className={`h-full flex flex-col p-4 md:p-8 overflow-y-auto custom-scrollbar rounded-3xl border border-dashed ${
                    isDarkMode ? 'glass-panel border-white/20' : 'glass-panel-light border-black/10'
                  }`}
                >
                  <div className="max-w-4xl w-full mx-auto">
                    {(!isCareerToolActive && !isAdditionalToolActive) && (
                      <div className="mb-6 px-4 py-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                        <h2 className="text-xl font-bold text-emerald-500 flex items-center gap-2">
                          <Zap className="w-5 h-5" /> Professional Career Tools
                        </h2>
                        <p className="text-sm opacity-70 mt-1">Enhance your application with AI-powered coaching, interview prep, and networking features.</p>
                      </div>
                    )}

                    {!isAdditionalToolActive && (
                      <CareerTools 
                        isDarkMode={isDarkMode} 
                        engineConfig={engineConfig} 
                        selectedEngine={selectedEngine as any} 
                        resumeData={activeAudience && results[activeAudience] ? results[activeAudience] : data}
                        jobDescription={jobDescription}
                        user={user}
                        onToolActive={setIsCareerToolActive}
                        linkedinProps={{
                          linkedInUrl,
                          setLinkedInUrl,
                          linkedInFileName,
                          setLinkedInFileName,
                          setLinkedInPdfText,
                          linkedInPdfText,
                          isDarkMode,
                          isExtracting: isExtractingLinkedIn,
                          setIsExtracting: setIsExtractingLinkedIn,
                          onImport: (text: string) => {
                            showToast("LinkedIn data loaded successfully!", "success");
                          }
                        }}
                      />
                    )}
                    
                    {!isCareerToolActive && (
                      <div className={`mt-8`}>
                        <AdditionalTools 
                          masterResumes={masterResumes}
                          setMasterResumes={setMasterResumes}
                          selectedResumeId={selectedResumeId}
                          setSelectedResumeId={setSelectedResumeId}
                          onSetActive={handleSetActiveResume}
                          onDuplicate={handleDuplicateResume}
                          resumeText={getEffectiveResumeText()}
                          jobDescription={jobDescription}
                          targetRole={targetRole}
                          companyName={companyName}
                          isDarkMode={isDarkMode}
                          engineConfig={engineConfig}
                          selectedEngine={selectedEngine as any}
                          onRestore={restoreVersion}
                          currentResults={results}
                          activeAudience={activeAudience}
                          selectedAudiences={selectedAudiences}
                          setResumeText={setResumeText}
                          runOptimization={handleOptimize}
                          currentHeadline={""}
                          resumeSummary={data?.personal_info?.summary || ""}
                          keySkills={typeof data?.skills === 'object' && !Array.isArray(data?.skills) ? Object.values(data.skills).flat() : (data?.skills as string[]) || []}
                          onToolActive={setIsAdditionalToolActive}
                          onSyncMasterResumes={syncResumesFromFirestore}
                          linkedinProps={{
                            linkedInUrl,
                            setLinkedInUrl,
                            linkedInFileName,
                            setLinkedInFileName,
                            setLinkedInPdfText,
                            linkedInPdfText,
                            isDarkMode,
                            isExtracting: isExtractingLinkedIn,
                            setIsExtracting: setIsExtractingLinkedIn,
                            onImport: (text: string) => {
                              showToast("LinkedIn data loaded successfully!", "success");
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : isOptimizing ? (
                <div className="w-full h-full overflow-y-auto custom-scrollbar rounded-2xl flex flex-col">
                  <CorporateProgressLoader
                    isLoading={isOptimizing}
                    progress={optimizationProgress}
                    currentStage={optimizationStatus}
                    isDarkMode={isDarkMode}
                  />
                </div>
              ) : (Object.keys(results).length === 0) ? (
                <motion.div 
                  key="empty-state"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  className={`h-full min-h-[500px] flex flex-col items-center justify-start text-center p-8 md:p-16 rounded-3xl border border-dashed relative overflow-y-auto custom-scrollbar ${
                    isDarkMode ? 'glass-panel border-white/20' : 'glass-panel-light border-black/10'
                  }`}
                >
                  {/* Background Accents */}
                  <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
                    <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-500/20 rounded-full blur-[100px]" />
                    <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/20 rounded-full blur-[100px]" />
                  </div>

                  <div className="w-full max-w-4xl space-y-6 md:space-y-10 relative z-10 py-12 my-auto">
                    <div className="space-y-4 md:space-y-6">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] md:text-xs font-bold uppercase tracking-widest border border-emerald-500/20">
                        <Zap className="w-3 h-3" />
                        AI-Powered Optimization
                      </div>
                      <h3 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-black tracking-tight leading-[1.1] ${isDarkMode ? 'text-white' : 'text-black'}`}>
                        Transform Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-blue-500">Professional Identity</span>
                      </h3>
                      <p className="opacity-60 text-sm sm:text-base md:text-lg lg:text-xl max-w-2xl mx-auto leading-relaxed font-medium px-4">
                        Upload your resume and target a specific role. Our AI will craft a high-impact version tailored for ATS success.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="space-y-2 md:space-y-4 group text-center focus:outline-none"
                      >
                        <div className={`w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl flex items-center justify-center mx-auto transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 ${isDarkMode ? 'bg-white/5 border border-white/10' : 'bg-gray-50 border border-black/5'}`}>
                          <Upload className="w-6 h-6 md:w-8 md:h-8 text-emerald-500" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-bold text-[10px] md:text-sm uppercase tracking-widest">1. Input</h4>
                          <p className="text-[9px] md:text-xs opacity-40">Load your current experience</p>
                        </div>
                      </button>
                      <button 
                        onClick={() => {
                          jdTextareaRef.current?.focus();
                          jdTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className="space-y-2 md:space-y-4 group text-center focus:outline-none"
                      >
                        <div className={`w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl flex items-center justify-center mx-auto transition-all duration-500 group-hover:scale-110 group-hover:-rotate-3 ${isDarkMode ? 'bg-white/5 border border-white/10' : 'bg-gray-50 border border-black/5'}`}>
                          <Target className="w-6 h-6 md:w-8 md:h-8 text-blue-500" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-bold text-[10px] md:text-sm uppercase tracking-widest">2. Target</h4>
                          <p className="text-[9px] md:text-xs opacity-40">Define your dream role</p>
                        </div>
                      </button>
                      <button 
                        onClick={() => handleOptimize()}
                        className="space-y-2 md:space-y-4 group text-center focus:outline-none"
                      >
                        <div className={`w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl flex items-center justify-center mx-auto transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 ${isDarkMode ? 'bg-white/5 border border-white/10' : 'bg-gray-50 border border-black/5'}`}>
                          <Zap className="w-6 h-6 md:w-8 md:h-8 text-yellow-500" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-bold text-[10px] md:text-sm uppercase tracking-widest">3. Optimize</h4>
                          <p className="text-[9px] md:text-xs opacity-40">Get your ATS-ready resume</p>
                        </div>
                      </button>
                    </div>

                    <div className="pt-4 md:pt-8">
                      <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8 opacity-30 grayscale hover:grayscale-0 transition-all duration-500">
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 md:w-5 md:h-5" />
                          <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">Hybrid Engine</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Layout className="w-4 h-4 md:w-5 md:h-5" />
                          <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">Smart Layout</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 md:w-5 md:h-5" />
                          <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">ATS Scoring</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="preview"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6 h-full flex flex-col"
                >
                  {/* Resume Preview Pane */}
                  <div className={`flex-1 flex flex-col rounded-3xl overflow-hidden ${isDarkMode ? 'glass-panel border border-white/10' : 'glass-panel-light border border-black/5 shadow-2xl'}`}>
                    <div className={`p-2 md:p-4 border-b flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 md:gap-4 ${isDarkMode ? 'glass-thin border-white/5' : 'bg-black/5 border-black/5'}`}>
                      <div className="flex flex-row items-center gap-2 md:gap-3">
                        <div className="flex flex-row gap-1 bg-black/20 dark:bg-white/5 p-1 rounded-lg">
                          <button 
                            onClick={() => setPreviewMode('standard')}
                            className={`px-2 md:px-3 py-1 md:py-1.5 text-[8px] md:text-[9px] font-bold uppercase tracking-widest rounded-md transition-all flex items-center justify-center gap-1 md:gap-2 ${
                              previewMode === 'standard' 
                                ? 'bg-emerald-500 text-white shadow-sm' 
                                : 'opacity-40 hover:opacity-100'
                            }`}
                          >
                            <Layout className="w-2.5 h-2.5 md:w-3 md:h-3" />
                            <span className="hidden xs:inline">Standard</span>
                          </button>
                          <button 
                            onClick={() => setPreviewMode('simplified')}
                            className={`px-2 md:px-3 py-1 md:py-1.5 text-[8px] md:text-[9px] font-bold uppercase tracking-widest rounded-md transition-all flex items-center justify-center gap-1 md:gap-2 ${
                              previewMode === 'simplified' 
                                ? 'bg-emerald-500 text-white shadow-sm' 
                                : 'opacity-40 hover:opacity-100'
                            }`}
                          >
                            <AlignLeft className="w-2.5 h-2.5 md:w-3 md:h-3" />
                            <span className="hidden xs:inline">Workday</span>
                          </button>
                        </div>
                        <div className="h-6 md:h-8 w-[1px] bg-white/10 mx-0.5 md:mx-1" />
                        <div className="flex flex-row gap-1 bg-purple-500/10 dark:bg-purple-500/5 p-1 rounded-lg border border-purple-500/20">
                          <button 
                            onClick={() => setViewMode('resume')}
                            className={`px-2 md:px-3 py-1 md:py-1.5 text-[8px] md:text-[9px] font-bold uppercase tracking-widest rounded-md transition-all flex items-center justify-center gap-1 md:gap-2 ${
                              viewMode === 'resume' 
                                ? 'bg-purple-600 text-white shadow-sm' 
                                : 'text-purple-600/60 dark:text-purple-400/60 hover:text-purple-600 dark:hover:text-purple-400'
                            }`}
                          >
                            <FileText className="w-2.5 h-2.5 md:w-3 md:h-3" />
                            <span className="hidden xs:inline">Resume</span>
                          </button>
                          <button 
                            onClick={() => setViewMode('insights')}
                            className={`px-2 md:px-3 py-1 md:py-1.5 text-[8px] md:text-[9px] font-bold uppercase tracking-widest rounded-md transition-all flex items-center justify-center gap-1 md:gap-2 ${
                              viewMode === 'insights' 
                                ? 'bg-purple-600 text-white shadow-sm' 
                                : 'text-purple-600/60 dark:text-purple-400/60 hover:text-purple-600 dark:hover:text-purple-400'
                            }`}
                          >
                            <Sparkles className="w-2.5 h-2.5 md:w-3 md:h-3" />
                            <span className="hidden xs:inline">Nexus Insights</span>
                          </button>
                        </div>
                        <div className="h-6 md:h-8 w-[1px] bg-white/10 mx-0.5 md:mx-1" />
                        <div className="flex flex-col justify-center">
                          <span className="text-[7px] md:text-[8px] font-bold uppercase tracking-widest opacity-30 mb-0.5">Editing Section</span>
                          <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-widest text-emerald-400 truncate max-w-[80px] md:max-w-none">
                            {activeSection || 'Full Resume'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2">
                        <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 rounded-lg p-0.5 mr-2">
                          <button 
                            onClick={() => downloadJSON(activeAudience ? results[activeAudience] : data, targetRole, companyName, showToast)}
                            className={`p-1.5 rounded-md transition-colors hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400`}
                            title="Download Resume JSON"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <div className="w-[1px] h-3 bg-black/10 dark:bg-white/10" />
                          <button 
                            onClick={() => setShowJsonViewer(true)}
                            className={`px-2 py-1.5 rounded-md transition-colors hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest`}
                            title="View Resume JSON"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            JSON
                          </button>
                        </div>
                        {overflow.isOverflowing && (
                          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-500 text-[10px] font-bold animate-pulse">
                            <AlertCircle className="w-3 h-3" />
                            <span>OVERFLOW</span>
                          </div>
                        )}
                        
                        <div className="flex items-center gap-1.5 md:gap-2">
                          <div className={`flex items-center gap-0.5 md:gap-1 px-1 md:px-1.5 py-0.5 md:py-1 rounded-lg ${isDarkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                            <button 
                              onClick={() => {
                                setIsAutoZoom(false);
                                setZoom(z => Math.max(0.1, z - 0.1));
                              }}
                              className="p-0.5 md:p-1 hover:bg-white/10 rounded transition-colors"
                              title="Zoom Out"
                            >
                              <span className="text-[8px] md:text-[10px] font-bold">-</span>
                            </button>
                            <button
                              onClick={() => setIsAutoZoom(!isAutoZoom)}
                              className={`text-[8px] md:text-[9px] font-mono w-10 md:w-12 text-center hover:text-emerald-500 transition-colors ${isAutoZoom ? 'text-emerald-500' : ''}`}
                              title={isAutoZoom ? "Disable Auto-Zoom" : "Enable Auto-Zoom"}
                            >
                              {Math.round(zoom * 100)}%
                            </button>
                            <button 
                              onClick={() => {
                                setIsAutoZoom(false);
                                setZoom(z => Math.min(2, z + 0.1));
                              }}
                              className="p-0.5 md:p-1 hover:bg-white/10 rounded transition-colors"
                              title="Zoom In"
                            >
                              <span className="text-[8px] md:text-[10px] font-bold">+</span>
                            </button>
                          </div>

                          <button 
                            onClick={copyResumeText}
                            className={`p-1.5 md:p-2 rounded-lg transition-colors text-[8px] md:text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 md:gap-2 ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-black/5'}`}
                            disabled={isPiiMasked}
                            title="Copy text for selectable use"
                          >
                            <Copy className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            <span className="hidden lg:inline">Copy</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 md:gap-2">
                          <div className={`flex items-center gap-1.5 md:gap-2 px-1.5 md:px-2 py-1 md:py-1.5 rounded-lg border transition-all cursor-pointer hover:opacity-80 ${
                            versioningEnabled 
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
                              : 'bg-gray-500/10 border-gray-500/20 text-gray-500'
                          }`}
                          onClick={() => setVersioningEnabled(!versioningEnabled)}
                          title={versioningEnabled ? "Versioning is ON" : "Versioning is OFF"}
                          >
                            <HardDrive className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            <span className="text-[8px] md:text-[9px] font-bold uppercase tracking-widest">
                              V: {versioningEnabled ? 'ON' : 'OFF'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button 
                              onClick={handleDownloadDOCX}
                              disabled={isPiiMasked}
                              className="px-2 md:px-3 py-1.5 md:py-2 rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors text-[8px] md:text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 md:gap-2 shadow-lg shadow-blue-500/10"
                              title="Download as Word Document"
                            >
                              <FileDown className="w-3.5 h-3.5 md:w-4 md:h-4" />
                              <span>DOCX</span>
                            </button>
                            <button 
                              onClick={downloadPDF}
                              disabled={isDownloading || isPiiMasked}
                              className="px-2 md:px-3 py-1.5 md:py-2 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors text-[8px] md:text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 md:gap-2 disabled:opacity-50 shadow-lg shadow-emerald-500/10"
                            >
                              {isDownloading ? (
                                <div className="w-3.5 h-3.5 md:w-4 md:h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5 md:w-4 md:h-4" />
                              )}
                              <span>PDF</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <AtsCompatibilityCard issues={compatibilityIssues} masked={isPiiMasked} onCopy={copyResumeText} />
                    <div 
                      ref={previewContainerRef}
                      className={`w-full flex-1 min-h-0 overflow-auto flex items-start justify-center ${isDarkMode ? 'bg-[#1A1A1A]' : 'bg-gray-200/50'} custom-scrollbar`}
                    >
                      {viewMode === 'resume' ? (
                        <div 
                          className="mx-auto relative overflow-hidden"
                          style={{
                            width: `${794 * zoom}px`, // Approx width of A4 210mm
                            height: `${contentHeight * zoom}px`,
                            transition: 'width 0.3s ease, height 0.3s ease'
                          }}
                        >
                          <div 
                            style={{
                              transform: `scale(${zoom})`,
                              transformOrigin: 'top left',
                              width: 'max-content'
                            }}
                          >
                            <div 
                              id="resume-container"
                              className={`transition-all duration-300 relative ${activeSection ? 'ring-2 ring-emerald-500/20' : ''} ${isDownloading ? 'legacy-colors' : 'shadow-2xl'}`}
                            >
                          {previewMode === 'standard' ? (
                            <div className="resume-page bg-white text-black" style={{ width: '210mm', minHeight: '297mm', padding: '16mm' }}>
                              {exportSections(canonicalBlocks).map(id => renderSection(id))}
                            </div>
                          ) : renderSimplifiedResume()}
                          </div>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full max-w-5xl mx-auto h-full p-4 md:p-8">
                          <Suspense fallback={<LoadingSpinner />}>
                            {activeAudience && results[activeAudience]?.bullet_budget_report && (
                              <BulletBudgetReportCard
                                report={results[activeAudience].bullet_budget_report}
                                isDarkMode={isDarkMode}
                              />
                            )}
                            {activeAudience && results[activeAudience]?.linkedin_trends && (
                              <LinkedInTrendsCard
                                report={results[activeAudience].linkedin_trends}
                                isDarkMode={isDarkMode}
                              />
                            )}
                            <NexusProInsights 
                               isDarkMode={isDarkMode} 
                               starStories={activeAudience ? results[activeAudience]?.star_stories : undefined}
                               auditReport={activeAudience ? results[activeAudience]?.audit_report : undefined}
                            />
                          </Suspense>
                        </div>
                      )}
                    </div>
                    <div className="p-2 border-t border-white/10 flex justify-center bg-white/5">
                      <button 
                        onClick={downloadPDF}
                        disabled={isDownloading || optimizationProgress < 100}
                        className="px-6 py-2 rounded-lg bg-stone-900 text-white hover:bg-stone-800 transition-all transform hover:scale-[1.02] font-semibold text-sm flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:hover:scale-100"
                      >
                        {isDownloading ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            Generating PDF...
                          </>
                        ) : (
                          <>
                            <Download className="w-5 h-5" />
                            Finalize & Download Resume
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>

        <AnimatePresence>
          {/* Mobile toggle removed to keep panels together */}
        </AnimatePresence>

      {/* Bottom Panel / Footer */}
      <footer className={`shrink-0 w-full px-4 md:px-8 py-4 border-t transition-colors ${isDarkMode ? 'bg-neutral-950 border-white/10' : 'bg-white border-black/5'}`}>
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 opacity-20" />
            <span className="text-[10px] font-bold opacity-20 uppercase tracking-widest">ATS Optimizer Engine</span>
          </div>
          <div className="flex gap-8">
            <button onClick={() => setShowTermsModal(true)} className="text-[10px] font-bold opacity-40 hover:opacity-100 transition-opacity uppercase tracking-widest">Privacy</button>
            <button onClick={() => setShowTermsModal(true)} className="text-[10px] font-bold opacity-40 hover:opacity-100 transition-opacity uppercase tracking-widest">Terms</button>
            <a href="mailto:param_jariwala@yahoo.com" className="text-[10px] font-bold opacity-40 hover:opacity-100 transition-opacity uppercase tracking-widest">Contact</a>
          </div>
        </div>
        <AuthModal 
          isOpen={isAuthModalOpen} 
          onClose={() => setIsAuthModalOpen(false)} 
          isDarkMode={isDarkMode}
          onSuccess={() => {
            setIsAuthModalOpen(false);
          }}
        />
        <TermsModal
          isOpen={showTermsModal}
          onAccept={() => {
            setShowTermsModal(false);
          }}
          isDarkMode={isDarkMode}
        />
        <ResumeJsonModal isOpen={showJsonViewer} onClose={() => setShowJsonViewer(false)} />
        <DriveFolderPicker
          isOpen={isSelectingFolder}
          onClose={() => setIsSelectingFolder(false)}
          onSelect={(folder) => {
            setSelectedDriveFolder(folder);
            setIsSelectingFolder(false);
            showToast(`Selected folder: ${folder.name}`, 'success');
          }}
          accessToken={driveAccessToken}
          isDarkMode={isDarkMode}
        />
        <CommandPalette 
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          isDarkMode={isDarkMode}
          resumeData={data}
        />
      </footer>
      </div>
    </div>
  );
}