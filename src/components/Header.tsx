import React from "react";
import { User } from "firebase/auth";
import { LogOut, Tag, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";

interface HeaderProps {
  user: User | null;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({ user, onLogout }) => {
  return (
    <header className="bg-white border-b border-slate-200 py-4 px-6 md:px-12 flex justify-between items-center shadow-sm shrink-0">
      <div className="flex items-center space-x-3">
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-md shadow-indigo-100"
        >
          <Tag className="w-5 h-5" />
        </motion.div>
        <div>
          <h1 className="text-lg md:text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-indigo-700 flex items-center gap-1.5">
            ListingGen <span className="text-indigo-600">AI</span>
          </h1>
          <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider hidden sm:block">
            Tweedehands Advertentie Generator
          </p>
        </div>
      </div>

      {user && (
        <div className="flex items-center space-x-4">
          <div className="hidden md:flex flex-col items-end text-right">
            <span className="text-sm font-semibold text-slate-800 flex items-center gap-1">
              {user.displayName || "Gebruiker"}
            </span>
            <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider flex items-center gap-0.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Google Verbonden
            </span>
          </div>
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Avatar"}
              className="w-10 h-10 rounded-full border border-slate-200 shadow-sm"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-indigo-600 font-bold">
              {user.displayName ? user.displayName.charAt(0) : "U"}
            </div>
          )}
          <button
            onClick={onLogout}
            className="flex items-center space-x-1 px-2.5 py-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all border border-slate-200 text-xs font-semibold uppercase tracking-wider"
            title="Uitloggen"
            id="logout-btn"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Uitloggen</span>
          </button>
        </div>
      )}
    </header>
  );
};
