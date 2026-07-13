import { useEffect, useState } from "react";
import { User } from "firebase/auth";
import { initAuth, googleSignIn, googleSignInRedirect, logout } from "./auth";
import { Folder, AnalysisReport } from "./types";
import { Header } from "./components/Header";
import { AuthSelection } from "./components/AuthSelection";
import { LoadingScreen } from "./components/LoadingScreen";
import { Dashboard } from "./components/Dashboard";
import { AlertCircle, FolderSync, Info, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<"detecting" | "firebase" | "worker">("detecting");
  
  const [folders, setFolders] = useState<Folder[]>([]);
  const [mainFolderId, setMainFolderId] = useState<string | null>(null);
  const [isLoadingFolders, setIsLoadingFolders] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [currentScreen, setCurrentScreen] = useState<"selection" | "loading" | "dashboard">("selection");
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [selectedFolderName, setSelectedFolderName] = useState<string>("");

  // Detect environment and configure appropriate Auth mode
  useEffect(() => {
    let firebaseUnsubscribe: (() => void) | null = null;

    const detectEnvironment = async () => {
      try {
        console.log("Checking api backend to auto-detect environment...");
        const response = await fetch("/api/folders");
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          // 200 OK without token: We are connected to Cloudflare Worker with a valid session!
          console.log("Auto-detected Cloudflare Worker environment. Session is active.");
          setAuthMode("worker");
          setIsAuthenticated(true);
          setFolders(data.folders || []);
          setMainFolderId(data.mainFolderId || null);
        } else if (response.status === 401 && data.error === "AuthRequired") {
          // 401 AuthRequired: We are on Cloudflare Worker, but needs authorization
          console.log("Auto-detected Cloudflare Worker environment. Authorization is required.");
          setAuthMode("worker");
          setIsAuthenticated(false);
        } else {
          // Any other error (like local Express server requiring a Bearer token)
          console.log("Auto-detected Local/Firebase environment.");
          setAuthMode("firebase");
          firebaseUnsubscribe = setupFirebase();
        }
      } catch (err) {
        console.warn("Error detecting environment, falling back to Firebase Auth mode:", err);
        setAuthMode("firebase");
        firebaseUnsubscribe = setupFirebase();
      }
    };

    const setupFirebase = () => {
      return initAuth(
        (currentUser, accessToken) => {
          setUser(currentUser);
          setToken(accessToken);
          setIsAuthenticated(true);
          fetchFoldersForFirebase(accessToken);
        },
        () => {
          setUser(null);
          setToken(null);
          setIsAuthenticated(false);
        }
      );
    };

    detectEnvironment();

    return () => {
      if (firebaseUnsubscribe) firebaseUnsubscribe();
    };
  }, []);

  // Fetch folders for Firebase flow
  const fetchFoldersForFirebase = async (accessToken: string) => {
    setIsLoadingFolders(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/folders", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          handleLogout();
          throw new Error("Sessie is verlopen. Log opnieuw in om door te gaan.");
        }
        throw new Error("Mislukt om mappen op te halen uit Google Drive.");
      }

      const data = await response.json();
      setFolders(data.folders || []);
      setMainFolderId(data.mainFolderId || null);
    } catch (err: any) {
      console.error("Error loading folders:", err);
      setErrorMessage(err.message || "Er is een fout opgetreden bij het laden van de mappen.");
    } finally {
      setIsLoadingFolders(false);
    }
  };

  // Generic load folders function (works in both worker & firebase mode)
  const loadFolders = async () => {
    setIsLoadingFolders(true);
    setErrorMessage(null);
    try {
      const headers: Record<string, string> = {};
      if (authMode === "firebase" && token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/folders", { headers });

      if (!response.ok) {
        if (response.status === 401) {
          if (authMode === "firebase") {
            handleLogout();
            throw new Error("Je sessie is verlopen of ongeldig. Log opnieuw in.");
          } else {
            setIsAuthenticated(false);
            throw new Error("Google Drive is niet gekoppeld. Gelieve opnieuw te verbinden.");
          }
        }
        throw new Error("Mislukt om mappen op te halen uit Google Drive.");
      }

      const data = await response.json();
      setFolders(data.folders || []);
      setMainFolderId(data.mainFolderId || null);
    } catch (err: any) {
      console.error("Error loading folders:", err);
      setErrorMessage(err.message || "Er is een fout opgetreden bij het laden van de mappen.");
    } finally {
      setIsLoadingFolders(false);
    }
  };

  const handleLogin = async () => {
    setErrorMessage(null);
    if (authMode === "worker") {
      // Direct redirect to worker OAuth login page (avoids popups getting blocked or vanishing!)
      window.location.href = "/api/auth/login";
      return;
    }

    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setIsAuthenticated(true);
        fetchFoldersForFirebase(result.accessToken);
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      if (err.code === "auth/popup-blocked" || err.code === "auth/popup-closed-by-user") {
        setErrorMessage("De inlog-popup is geblokkeerd of vroegtijdig gesloten. Gebruik 'Inloggen via Redirect' hieronder.");
      } else {
        setErrorMessage("Koppelen met Google Account mislukt. Popup geblokkeerd? Probeer de 'Inloggen via Redirect' knop.");
      }
    }
  };

  const handleLoginRedirect = async () => {
    setErrorMessage(null);
    try {
      await googleSignInRedirect();
    } catch (err: any) {
      console.error("Redirect login failed:", err);
      setErrorMessage("Koppelen via redirect mislukt. Probeer het opnieuw.");
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (e) {
      console.error("Logout error:", e);
    }
    setUser(null);
    setToken(null);
    setIsAuthenticated(false);
    setFolders([]);
    setMainFolderId(null);
    setReport(null);
    setCurrentScreen("selection");
  };

  const handleAnalyzeFolder = async (folderId: string) => {
    const folderName = folders.find((f) => f.id === folderId)?.name || "Geselecteerde Map";
    setSelectedFolderName(folderName);
    setCurrentScreen("loading");
    setErrorMessage(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (authMode === "firebase" && token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers,
        body: JSON.stringify({ folderId }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          if (authMode === "firebase") {
            handleLogout();
          } else {
            setIsAuthenticated(false);
          }
          throw new Error("Je Google sessie is verlopen of ongeldig. Log opnieuw in om Google Drive te verbinden.");
        }
        throw new Error(data.error || "Er is een fout opgetreden bij het analyseren van de afbeeldingen.");
      }

      if (!data.report) {
        throw new Error("Geen geldig analyse-rapport ontvangen van de server.");
      }

      setReport(data.report);
      setCurrentScreen("dashboard");
    } catch (err: any) {
      console.error("Analysis failed:", err);
      setErrorMessage(err.message || "Er is een fout opgetreden tijdens de productanalyse.");
      setCurrentScreen("selection");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-indigo-500/10 selection:text-indigo-700">
      {/* Universal header */}
      <Header user={user} onLogout={handleLogout} />

      {/* Main Container */}
      <main className="flex-1 flex flex-col justify-start relative px-4 md:px-8 max-w-7xl w-full mx-auto pb-16">
        {/* Error notification block */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-6 mx-auto max-w-2xl w-full bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-start gap-3 shadow-sm"
              id="error-message-banner"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1">
                <h4 className="font-bold text-rose-900 text-sm">Foutmelding</h4>
                <p className="text-xs text-rose-750 mt-1">{errorMessage}</p>
              </div>
              <button
                onClick={() => setErrorMessage(null)}
                className="text-rose-500 hover:text-rose-800 font-bold text-xs py-1 px-2 hover:bg-rose-100 rounded-lg transition-colors self-start cursor-pointer"
              >
                Sluiten
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Screen Switching router */}
        <div className="flex-1 mt-6">
          {currentScreen === "selection" && (
            <AuthSelection
              isAuthenticated={isAuthenticated}
              onLogin={handleLogin}
              onLoginRedirect={handleLoginRedirect}
              authMode={authMode}
              isLoadingFolders={isLoadingFolders}
              folders={folders}
              mainFolderId={mainFolderId}
              onFetchFolders={loadFolders}
              onAnalyzeFolder={handleAnalyzeFolder}
            />
          )}

          {currentScreen === "loading" && <LoadingScreen />}

          {currentScreen === "dashboard" && report && (
            <Dashboard
              report={report}
              folderName={selectedFolderName}
              onBack={() => setCurrentScreen("selection")}
            />
          )}
        </div>
      </main>

      {/* Aesthetic Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 ListingGen AI. Alle rechten voorbehouden.</p>
          <div className="flex gap-6 items-center">
            <span>Powered by Gemini 3.5 &amp; Google Drive</span>
            <span className="hidden md:inline text-slate-300">|</span>
            <span className="hidden md:inline">Status: Actief</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
