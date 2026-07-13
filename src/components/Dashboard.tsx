import React, { useState } from "react";
import { AnalysisReport } from "../types";
import {
  ArrowLeft,
  Copy,
  Check,
  Tag,
  Sparkles,
  Search,
  CheckCircle,
} from "lucide-react";
import { motion } from "motion/react";

interface DashboardProps {
  report: AnalysisReport;
  folderName: string;
  onBack: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ report, folderName, onBack }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyText = async () => {
    try {
      const fullText = `Titel: ${report.advertentie.titel}\n\n${report.advertentie.beschrijving}\n\nTags: ${report.advertentie.tags.join(", ")}`;
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat("nl-NL", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Calculate Average from Min and Max
  const averagePrice = Math.round((report.prijs_analyse.marktprijs_min + report.prijs_analyse.marktprijs_max) / 2);
  
  // Calculate relative demand or sales probability
  const verkoopkans = report.prijs_analyse.aanbevolen_vraagprijs <= averagePrice ? 85 : 68;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4" id="dashboard-container">
      {/* Back button and title bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors py-2 px-3 hover:bg-slate-50 rounded-lg self-start border border-slate-200 text-xs font-bold uppercase tracking-wider"
          id="back-to-selection"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Andere map selecteren</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-3.5 py-1.5 rounded-lg border border-slate-200">
          <span>Actieve Map:</span>
          <span className="text-indigo-600 font-extrabold">/tweedehands_afbeeldingen/{folderName}</span>
        </div>
      </div>

      {/* Identified product banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white border border-slate-200 rounded-2xl p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs"
      >
        <div className="space-y-1">
          <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            Gedetecteerd Product
          </span>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            {report.product_identificatie.merk} {report.product_identificatie.model}
          </h2>
          <p className="text-slate-500 text-sm">
            Gedetecteerde staat:{" "}
            <span className="text-indigo-600 font-bold">{report.product_identificatie.geschatte_staat}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600">
          <Search className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>Marktonderzoek uitgevoerd op Marktplaats &amp; 2dehands.be</span>
        </div>
      </motion.div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: PRICE ANALYSIS (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Main Price Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                  Aanbevolen Vraagprijs
                </h2>
                <p className="text-6xl md:text-7xl font-black text-emerald-500 tracking-tight">
                  {formatPrice(report.prijs_analyse.aanbevolen_vraagprijs)}
                </p>
              </div>

              <div className="h-px bg-slate-100 w-full my-4" />

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Minimaal</p>
                  <p className="text-base font-bold text-slate-700">
                    {formatPrice(report.prijs_analyse.marktprijs_min)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-indigo-100">
                  <p className="text-[10px] text-indigo-500 uppercase font-bold">Gemiddeld</p>
                  <p className="text-base font-bold text-slate-700">
                    {formatPrice(averagePrice)}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-[10px] text-slate-500 uppercase font-bold">Maximaal</p>
                  <p className="text-base font-bold text-slate-700">
                    {formatPrice(report.prijs_analyse.marktprijs_max)}
                  </p>
                </div>
              </div>

              {/* Toelichting */}
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 flex gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-800 leading-relaxed">
                  <strong>Toelichting:</strong> {report.prijs_analyse.toelichting_prijs}
                </p>
              </div>
            </div>

            {/* Verkoopkans meter */}
            <div className="flex items-center gap-4 px-2 mt-6 pt-4 border-t border-slate-100">
              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500" 
                  style={{ width: `${verkoopkans}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                Verkoopkans: {verkoopkans}%
              </span>
            </div>
          </motion.div>

          {/* Product Identificatie */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col"
          >
            <h3 className="text-sm font-bold text-slate-700 mb-4">Product Identificatie</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-0.5">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Merk</p>
                <p className="text-sm font-semibold text-slate-800">{report.product_identificatie.merk}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Model</p>
                <p className="text-sm font-semibold text-slate-800">{report.product_identificatie.model || "Niet gedefinieerd"}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Gedetecteerde Staat</p>
                <p className="text-sm font-semibold text-indigo-600">{report.product_identificatie.geschatte_staat}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Min. Acceptabele Prijs</p>
                <p className="text-sm font-semibold text-slate-800">{formatPrice(report.prijs_analyse.minimaal_acceptabele_prijs)}</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* RIGHT COLUMN: ADVERTISEMENT (7 cols) */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
        >
          {/* Header Copy controls */}
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <h2 className="font-bold text-slate-700 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-500" />
              Gegenereerde Advertentie
            </h2>
            <button
              onClick={handleCopyText}
              className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-2 shadow-sm transition-all cursor-pointer ${
                copied
                  ? "bg-emerald-600 text-white"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-100"
              }`}
              id="copy-text-btn"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Gekopieerd!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Kopieer Alles</span>
                </>
              )}
            </button>
          </div>

          <div className="p-6 flex-1 flex flex-col gap-6">
            {/* Title block */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                Titel
              </label>
              <input
                type="text"
                readOnly
                value={report.advertentie.titel}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none select-all"
              />
            </div>

            {/* Description Textarea */}
            <div className="flex-1 flex flex-col space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                Beschrijving
              </label>
              <div className="relative flex-1">
                <textarea
                  readOnly
                  value={report.advertentie.beschrijving}
                  className="w-full h-96 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm leading-relaxed text-slate-600 resize-none focus:outline-none select-all font-sans"
                />
                <div className="absolute bottom-3 right-3 flex gap-2">
                  <span className="px-2 py-1 bg-white/80 backdrop-blur border border-slate-200 rounded text-[10px] font-mono text-slate-400 font-bold">
                    {report.advertentie.beschrijving.length} tekens
                  </span>
                </div>
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                Aanbevolen Tags
              </label>
              <div className="flex flex-wrap gap-2">
                {report.advertentie.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold border border-indigo-100 flex items-center gap-1 shadow-2xs"
                  >
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    {tag.startsWith("#") ? tag : `#${tag}`}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
