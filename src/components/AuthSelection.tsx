import React, { useState } from "react";
import { Folder } from "../types";
import { FolderSearch, RefreshCw, Sparkles, FolderPlus, Info, Loader2, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

interface AuthSelectionProps {
  isAuthenticated: boolean;
  onLogin: () => void;
  onLoginRedirect: () => void;
  authMode: "detecting" | "firebase" | "worker";
  isLoadingFolders: boolean;
  folders: Folder[];
  mainFolderId: string | null;
  onFetchFolders: () => void;
  onAnalyzeFolder: (folderId: string) => void;
}

export const AuthSelection: React.FC<AuthSelectionProps> = ({
  isAuthenticated,
  onLogin,
  onLoginRedirect,
  authMode,
  isLoadingFolders,
  folders,
  mainFolderId,
  onFetchFolders,
  onAnalyzeFolder,
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");

  const handleAnalyze = () => {
    if (selectedFolderId) {
      onAnalyzeFolder(selectedFolderId);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8 px-4" id="auth-selection-container">
      {authMode === "detecting" ? (
        // DETECTING AUTH MODE STATE
        <div className="bg-white border border-slate-200 rounded-2xl p-12 shadow-sm text-center flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold text-slate-500">Omgeving aan het detecteren...</p>
        </div>
      ) : !isAuthenticated ? (
        // STATE 1: NOT AUTHENTICATED
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center"
        >
          <div className="mx-auto w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-6 shadow-sm">
            <Sparkles className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-950 mb-3 tracking-tight">
            Koppel je Google Drive
          </h2>
          <p className="text-slate-500 text-sm leading-relaxed mb-8 max-w-md mx-auto">
            {authMode === "worker"
              ? "Geef deze applicatie toegang om je productfoto's rechtstreeks uit Google Drive te laden via de veilige Cloudflare Worker backend."
              : "Geef deze applicatie toegang om je productfoto's direct uit Google Drive te laden. We analyseren de foto's en zoeken live marktplaatsen af naar de beste prijzen."}
          </p>

          <div className="flex flex-col items-center gap-4 w-full">
            {/* Main Action Button */}
            <button
              onClick={onLogin}
              className="w-full sm:w-auto inline-flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-6 rounded-xl transition-all shadow-md shadow-indigo-100/40 gap-3 text-base active:scale-98 cursor-pointer"
              id="login-btn-gsi"
            >
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 shrink-0">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              </svg>
              {authMode === "worker" ? "Inloggen via Google (Redirect)" : "Koppel met Google (Popup)"}
            </button>

            {/* Fallback Redirect Button for Firebase Mode when popup gets blocked */}
            {authMode === "firebase" && (
              <button
                onClick={onLoginRedirect}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 cursor-pointer bg-indigo-50/50 hover:bg-indigo-50 px-3.5 py-2 rounded-lg border border-indigo-100"
                id="login-redirect-fallback-btn"
              >
                <span>Popup geblokkeerd? Probeer inloggen met Redirect</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 text-left text-xs text-slate-500 flex items-start gap-2.5 max-w-md mx-auto">
            <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
            <span>
              <strong>Hoe het werkt:</strong> Er wordt gezocht naar de map <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-600 font-mono text-[11px]">tweedehands_afbeeldingen</code> in je Google Drive. Als deze niet bestaat, wordt die automatisch gecreëerd, inclusief testmappen.
            </span>
          </div>
        </motion.div>
      ) : (
        // STATE 2: AUTHENTICATED - SELECT FOLDER
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm"
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <FolderSearch className="w-5 h-5 text-indigo-600" />
              Kies een productmap
            </h2>
            <button
              onClick={onFetchFolders}
              disabled={isLoadingFolders}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50"
              title="Vernieuw mappenlijst"
              id="refresh-folders-btn"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingFolders ? "animate-spin" : ""}`} />
            </button>
          </div>

          <p className="text-slate-500 text-sm mb-6 leading-relaxed">
            Kies een submap binnen de map <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-600 font-mono text-xs">tweedehands_afbeeldingen</code> in je Drive. Elke map moet één of meerdere foto's van hetzelfde product bevatten.
          </p>

          {isLoadingFolders ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
              <span className="text-slate-500 text-sm font-medium">Mappen inladen uit Google Drive...</span>
            </div>
          ) : folders.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
              <FolderPlus className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-slate-900 font-bold mb-1">Geen productmappen gevonden</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed mb-4">
                We hebben de map <code>tweedehands_afbeeldingen</code> aangemaakt op je Google Drive, maar deze is nog leeg.
              </p>
              <div className="bg-white p-3.5 rounded-lg text-xs text-left text-slate-600 font-mono inline-block max-w-full overflow-x-auto border border-slate-200 shadow-xs">
                1. Open Google Drive<br />
                2. Open map <code>tweedehands_afbeeldingen</code><br />
                3. Maak een nieuwe map aan (bijv: "Vintage Stoel")<br />
                4. Upload foto's van je product in die map<br />
                5. Klik op het vernieuw-icoontje rechtsboven!
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label htmlFor="folder-select" className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">
                  Selecteer productmap
                </label>
                <select
                  id="folder-select"
                  value={selectedFolderId}
                  onChange={(e) => setSelectedFolderId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 hover:border-indigo-400 text-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all font-sans text-sm font-semibold"
                >
                  <option value="" disabled>-- Kies een submap --</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      📁 {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <motion.button
                whileHover={{ scale: selectedFolderId ? 1.01 : 1 }}
                whileTap={{ scale: selectedFolderId ? 0.99 : 1 }}
                onClick={handleAnalyze}
                disabled={!selectedFolderId}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-transparent text-white font-bold py-3.5 px-6 rounded-xl transition-all shadow-md shadow-indigo-100/30 active:scale-98 text-base flex justify-center items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                id="analyze-btn"
              >
                <span>Analyseer Product</span>
                <Sparkles className="w-5 h-5 shrink-0" />
              </motion.button>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-400 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500" />
                <span>
                  Tip: we downloaden de foto's en starten een live marktonderzoek met de Google Search tool op Marktplaats en 2dehands.be.
                </span>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
