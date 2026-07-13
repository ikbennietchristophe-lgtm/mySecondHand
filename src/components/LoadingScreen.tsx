import React, { useEffect, useState } from "react";
import { Loader2, Sparkles, Search } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const LOADING_STEPS = [
  "Productfoto's downloaden uit Google Drive...",
  "Afbeeldingen decoderen & visuele kenmerken analyseren...",
  "Marktonderzoek opstarten...",
  "Live advertenties doorzoeken op Marktplaats.nl...",
  "Recente verkopen scannen op 2dehands.be...",
  "Gemiddelde marktprijzen berekenen...",
  "Aantrekkelijke advertentietekst met emoticons genereren...",
  "Bijbehorende zoekwoorden en tags samenstellen...",
];

export const LoadingScreen: React.FC = () => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="max-w-md mx-auto py-16 px-4 text-center" id="loading-screen-container">
      <div className="bg-white border border-slate-200 rounded-2xl p-10 shadow-sm relative overflow-hidden">
        {/* Ambient glow backgrounds */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-indigo-50 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            className="text-indigo-600 mb-8"
          >
            <Loader2 className="w-16 h-16" />
          </motion.div>

          <h3 className="text-xl font-bold text-slate-900 mb-2 tracking-tight">
            Analyse in uitvoering
          </h3>
          
          <div className="h-14 flex items-center justify-center mb-6">
            <AnimatePresence mode="wait">
              <motion.p
                key={stepIndex}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="text-slate-600 text-sm font-medium leading-relaxed max-w-xs"
              >
                {LOADING_STEPS[stepIndex]}
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Stepper tracker */}
          <div className="w-full bg-slate-100 rounded-full h-1.5 border border-slate-200 overflow-hidden mb-6">
            <motion.div
              animate={{
                width: `${((stepIndex + 1) / LOADING_STEPS.length) * 100}%`,
              }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              className="bg-indigo-600 h-full rounded-full"
            />
          </div>

          <div className="flex flex-col items-center space-y-2 text-slate-400 text-xs mt-4 font-semibold">
            <div className="flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-indigo-500" />
              <span>Zoeken op Marktplaats.nl &amp; 2dehands.be</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Aangedreven door Gemini 3.5-flash AI</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
