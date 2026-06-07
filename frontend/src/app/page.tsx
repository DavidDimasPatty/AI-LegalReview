"use client";

import { useState, useRef, useEffect } from "react";

// Tipe data berdasarkan schemas.py di Backend
interface Party {
  role: string;
  name: string;
}

interface KeyMetrics {
  duration: string;
  value: string;
  termination_notice: string;
}

interface ClauseAnalysis {
  clause_text: string;
  category: string;
  risk_level: string;
  explanation: string;
  law_reference: string;
  recommendation: string;
}

interface MissingClause {
  clause_name: string;
  importance: string;
  explanation: string;
  recommendation: string;
}

interface ContractAnalysisResult {
  contract_type: string;
  parties: Party[];
  key_metrics: KeyMetrics;
  overall_risk_score: number;
  risk_summary: string;
  clauses: ClauseAnalysis[];
  missing_clauses: MissingClause[];
  general_recommendations: string[];
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

// Teks kontrak contoh berisiko tinggi untuk pengujian cepat pengguna
const MOCK_CONTRACT = `SURAT PERJANJIAN KERJA (SPK)
Antara PT Maju Jaya Bersama (Pihak Pertama / Perusahaan) dan David (Pihak Kedua / Pekerja).

Pasal 1: Hubungan Kerja & Gaji
Pekerja bersedia menerima upah sebesar Rp 7.000.000 per bulan. Namun, Perusahaan berhak melakukan penyesuaian gaji atau pengurangan upah sewaktu-waktu secara sepihak sesuai dengan keputusan manajemen tanpa perlu persetujuan tertulis dari Pekerja terlebih dahulu.

Pasal 2: Masa Kerja & Pemutusan Kontrak
Perjanjian ini berlaku selama 1 (satu) tahun mulai 1 Juni 2026. Apabila Pekerja mengundurkan diri (resign) sebelum jangka waktu kontrak berakhir, Pekerja wajib membayar denda pinalti ganti rugi sebesar Rp 50.000.000 kepada Perusahaan secara tunai seketika. Perusahaan berhak memutuskan hubungan kerja kapan saja secara sepihak tanpa memberikan uang pesangon, uang penggantian hak, maupun uang penghargaan masa kerja.

Pasal 3: Klausul Non-Compete
Setelah kontrak berakhir untuk sebab apapun, Pekerja dilarang bekerja di perusahaan sejenis yang menjadi pesaing atau mendirikan usaha sendiri di bidang yang sama di seluruh wilayah Republik Indonesia untuk jangka waktu 5 (lima) tahun ke depan.

Pasal 4: Penyelesaian Sengketa
Apabila terjadi perselisihan atau sengketa antara Pihak Pertama dan Pihak Kedua mengenai penafsiran dan pelaksanaan perjanjian kerja ini, maka sengketa tersebut akan diselesaikan secara mutlak dan sepihak oleh direksi Perusahaan.`;

export default function Home() {
  // States untuk Upload & Analisis
  const [uploadMethod, setUploadMethod] = useState<"file" | "text">("file");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ContractAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState(""); // Menyimpan teks penuh untuk konteks chat

  // States untuk Chat Agent
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isChatting, setIsChatting] = useState(false);

  // States untuk Filter UI
  const [activeMainTab, setActiveMainTab] = useState<"clauses" | "missing" | "recs">("clauses");
  const [riskFilter, setRiskFilter] = useState<"All" | "High" | "Medium" | "Low">("All");

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto scroll chat ke paling bawah
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatting]);

  // Load Mock Kontrak
  const handleLoadMock = () => {
    setUploadMethod("text");
    setRawText(MOCK_CONTRACT);
    setErrorMessage(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      const ext = selectedFile.name.split(".").pop()?.toLowerCase();
      if (ext !== "pdf" && ext !== "txt") {
        setErrorMessage("Format file tidak didukung. Harap pilih file PDF atau TXT.");
        return;
      }
      setFile(selectedFile);
      setErrorMessage(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const ext = droppedFile.name.split(".").pop()?.toLowerCase();
      if (ext !== "pdf" && ext !== "txt") {
        setErrorMessage("Format file tidak didukung. Harap pilih file PDF atau TXT.");
        return;
      }
      setFile(droppedFile);
      setErrorMessage(null);
    }
  };

  // Submit Analisis ke Backend
  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAnalyzing(true);
    setErrorMessage(null);
    setAnalysisResult(null);
    setChatHistory([]); // Reset chat history untuk dokumen baru

    const formData = new FormData();
    if (uploadMethod === "file") {
      if (!file) {
        setErrorMessage("Silakan pilih file terlebih dahulu.");
        setIsAnalyzing(false);
        return;
      }
      formData.append("file", file);
    } else {
      if (!rawText.trim()) {
        setErrorMessage("Silakan tempel teks kontrak terlebih dahulu.");
        setIsAnalyzing(false);
        return;
      }
      formData.append("raw_text", rawText);
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Gagal melakukan analisis kontrak.");
      }

      const data: ContractAnalysisResult = await response.json();
      setAnalysisResult(data);

      // Simpan teks untuk konteks chat. Jika upload teks, langsung pakai rawText.
      // Jika upload file, kita butuh text utuh (di backend di-extract). Sebagai pendekatan praktis,
      // kita gabungkan saja teks klausul yang di-extract dari analisis, atau simpan string aslinya.
      if (uploadMethod === "text") {
        setExtractedText(rawText);
      } else {
        // Gabungkan seluruh teks klausa yang dianalisis sebagai konteks cadangan
        const compiledText = `Analisis Dokumen: ${data.contract_type}\n` + 
          data.clauses.map(c => c.clause_text).join("\n");
        setExtractedText(compiledText);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Koneksi ke backend gagal. Pastikan server backend Anda sudah berjalan.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Kirim Chat ke AI Agent
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim() || isChatting || !analysisResult) return;

    const userMsg = chatMessage;
    setChatMessage("");
    setChatHistory(prev => [...prev, { role: "user", content: userMsg }]);
    setIsChatting(true);

    try {
      const response = await fetch(`${BACKEND_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userMsg,
          history: chatHistory,
          document_context: extractedText || `Dokumen: ${analysisResult.contract_type}. Skor risiko: ${analysisResult.overall_risk_score}.`,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Gagal mendapatkan respon dari Chat Agent.");
      }

      const data = await response.json();
      setChatHistory(prev => [...prev, { role: "assistant", content: data.answer }]);
    } catch (err: any) {
      console.error(err);
      setChatHistory(prev => [...prev, { role: "assistant", content: `Maaf, terjadi kesalahan: ${err.message}` }]);
    } finally {
      setIsChatting(false);
    }
  };

  // Filter klausa berdasarkan tingkat risiko
  const filteredClauses = analysisResult
    ? analysisResult.clauses.filter(clause => {
        if (riskFilter === "All") return true;
        return clause.risk_level.toLowerCase() === riskFilter.toLowerCase();
      })
    : [];

  // Mendapatkan warna berdasarkan skor risiko keseluruhan
  const getRiskColorClass = (score: number) => {
    if (score <= 30) return "text-emerald-400";
    if (score <= 60) return "text-amber-400";
    return "text-rose-500";
  };

  const getRiskBorderClass = (score: number) => {
    if (score <= 30) return "border-emerald-500/30";
    if (score <= 60) return "border-amber-500/30";
    return "border-rose-500/30";
  };

  const getRiskBgClass = (score: number) => {
    if (score <= 30) return "bg-emerald-500/10";
    if (score <= 60) return "bg-amber-500/10";
    return "bg-rose-500/10";
  };

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 py-8 flex flex-col md:gap-8 gap-6 min-h-screen">
      {/* Header Aplikasi */}
      <header className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-xs font-semibold text-indigo-400 uppercase tracking-wider">
              Hukum Indonesia
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs text-gray-400">AI Legal Agent Aktif</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1 bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            AI Legal Review
          </h1>
          <p className="text-gray-400 mt-1 text-sm md:text-base">
            Analisis kontrak instan, deteksi jebakan hukum, dan konsultasi interaktif dengan AI Legal Agent.
          </p>
        </div>
        <div>
          <button
            onClick={handleLoadMock}
            className="px-4 py-2 text-xs md:text-sm font-semibold rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 transition-all flex items-center gap-2 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Muat Dokumen Contoh (Risiko Tinggi)
          </button>
        </div>
      </header>

      {/* Grid Utama: Area Upload dan Area Hasil */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Form Upload & Input Dokumen */}
        <section className={`lg:col-span-4 glass-panel rounded-2xl border border-gray-800 p-6 flex flex-col gap-6 shadow-2xl relative ${isAnalyzing ? "pointer-events-none opacity-80" : ""}`}>
          <h2 className="text-lg font-bold text-gray-200 flex items-center gap-2">
            <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Input Dokumen Kontrak
          </h2>

          {/* Toggle File vs Teks */}
          <div className="flex bg-gray-950 p-1 rounded-lg border border-gray-800/80">
            <button
              onClick={() => setUploadMethod("file")}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                uploadMethod === "file"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Unggah File (PDF / TXT)
            </button>
            <button
              onClick={() => setUploadMethod("text")}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                uploadMethod === "text"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Tempel Teks Kontrak
            </button>
          </div>

          <form onSubmit={handleAnalyze} className="flex flex-col gap-4">
            {uploadMethod === "file" ? (
              // Area Drag & Drop
              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all gap-3 ${
                  file
                    ? "border-indigo-500/60 bg-indigo-500/5"
                    : "border-gray-800 hover:border-gray-700 bg-gray-950/40 hover:bg-gray-950/70"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.txt"
                  className="hidden"
                />
                
                <div className={`p-3 rounded-full ${file ? "bg-indigo-500/10 text-indigo-400" : "bg-gray-900 text-gray-500"}`}>
                  {file ? (
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ) : (
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                    </svg>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-gray-300">
                    {file ? file.name : "Klik atau seret file ke sini"}
                  </p>
                  <p className="text-xs text-gray-500">
                    Mendukung PDF atau TXT (Maks 10MB)
                  </p>
                </div>
              </div>
            ) : (
              // Area Paste Teks
              <div className="flex flex-col gap-2">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Tempel teks lengkap kontrak atau SPK di sini..."
                  rows={12}
                  className="w-full bg-gray-950/60 border border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-all font-mono resize-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs leading-relaxed">
                <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Tombol Analisis */}
            <button
              type="submit"
              disabled={isAnalyzing}
              className={`w-full py-3 rounded-xl font-semibold text-sm transition-all text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg ${
                isAnalyzing
                  ? "bg-indigo-600/50 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20 hover:shadow-indigo-500/30"
              }`}
            >
              {isAnalyzing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Menganalisis dengan AI Agent...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  Analisis Kontrak Sekarang
                </>
              )}
            </button>
          </form>
        </section>

        {/* Panel Hasil Analisis (Tampil hanya setelah analisis sukses) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {!analysisResult && !isAnalyzing && (
            <div className="glass-panel rounded-2xl border border-gray-800 p-12 text-center flex flex-col items-center justify-center gap-4 text-gray-500 min-h-[450px]">
              <div className="w-16 h-16 rounded-full bg-gray-900 border border-gray-800 flex items-center justify-center text-indigo-400">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div>
                <h3 className="text-gray-300 font-bold text-lg">Belum Ada Analisis</h3>
                <p className="text-sm max-w-sm mt-1 mx-auto text-gray-400">
                  Unggah file draf kontrak Anda atau gunakan teks contoh untuk memulai analisis hukum otomatis.
                </p>
              </div>
            </div>
          )}

          {isAnalyzing && (
            <div className="glass-panel rounded-2xl border border-gray-800 p-12 text-center flex flex-col items-center justify-center gap-6 min-h-[450px]">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border border-indigo-500/20 flex items-center justify-center">
                  <div className="absolute w-20 h-20 rounded-full border-t-2 border-indigo-500 animate-spin"></div>
                  <svg className="w-8 h-8 text-indigo-400 pulse-glow-element rounded-full p-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="text-gray-200 font-bold text-lg">AI Agent Sedang Bekerja</h3>
                <p className="text-sm text-gray-400 mt-2 max-w-md mx-auto">
                  Membaca draf dokumen kontrak, mengekstraksi klausul krusial, dan mencocokkannya dengan regulasi hukum Republik Indonesia...
                </p>
              </div>
            </div>
          )}

          {analysisResult && !isAnalyzing && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Tab utama analisis */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                {/* Ringkasan Skor Risiko & Info Utama */}
                <div className={`p-6 rounded-2xl border glass-panel flex flex-col gap-4 relative overflow-hidden ${getRiskBorderClass(analysisResult.overall_risk_score)}`}>
                  <div className={`absolute top-0 right-0 w-24 h-24 rounded-full filter blur-2xl opacity-20 ${getRiskBgClass(analysisResult.overall_risk_score)}`} />
                  
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-gray-400 font-semibold tracking-wider uppercase">Tipe Kontrak</span>
                      <h3 className="text-xl font-bold text-gray-100 mt-0.5">{analysisResult.contract_type}</h3>
                    </div>
                    
                    {/* Gauge Skor Risiko Bulat */}
                    <div className="flex items-center gap-3 bg-gray-950/40 p-2.5 rounded-xl border border-gray-800/80">
                      <div className="relative w-12 h-12 flex items-center justify-center">
                        <svg className="w-12 h-12 transform -rotate-90">
                          <circle cx="24" cy="24" r="20" className="stroke-gray-800" strokeWidth="3" fill="transparent" />
                          <circle
                            cx="24"
                            cy="24"
                            r="20"
                            className={`transition-all duration-1000 ${
                              analysisResult.overall_risk_score <= 30
                                ? "stroke-emerald-400"
                                : analysisResult.overall_risk_score <= 60
                                ? "stroke-amber-400"
                                : "stroke-rose-500"
                            }`}
                            strokeWidth="3.5"
                            fill="transparent"
                            strokeDasharray={2 * Math.PI * 20}
                            strokeDashoffset={2 * Math.PI * 20 * (1 - analysisResult.overall_risk_score / 100)}
                          />
                        </svg>
                        <span className="absolute text-[11px] font-extrabold text-white">
                          {analysisResult.overall_risk_score}%
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Risiko</span>
                        <span className={`text-xs font-bold uppercase ${getRiskColorClass(analysisResult.overall_risk_score)}`}>
                          {analysisResult.overall_risk_score <= 30 ? "Rendah" : analysisResult.overall_risk_score <= 60 ? "Sedang" : "Tinggi"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ringkasan Risiko */}
                  <p className="text-sm text-gray-300 leading-relaxed bg-gray-950/50 p-4 rounded-xl border border-gray-900/60 font-medium">
                    {analysisResult.risk_summary}
                  </p>

                  {/* Detil Pihak */}
                  <div className="grid grid-cols-2 gap-4 border-t border-gray-800/80 pt-4">
                    {analysisResult.parties.map((party, idx) => (
                      <div key={idx} className="flex flex-col gap-0.5 bg-gray-950/20 p-3 rounded-lg border border-gray-900">
                        <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider leading-none">{party.role}</span>
                        <span className="text-xs font-bold text-gray-300 truncate mt-1">{party.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Grid 3 Kolom Metrik Utama */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="glass-panel p-4 rounded-xl border border-gray-800 flex flex-col gap-1">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Durasi</span>
                    <p className="text-xs font-semibold text-gray-300 mt-1">{analysisResult.key_metrics.duration}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-xl border border-gray-800 flex flex-col gap-1">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Nilai / Gaji</span>
                    <p className="text-xs font-semibold text-gray-300 mt-1">{analysisResult.key_metrics.value}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-xl border border-gray-800 flex flex-col gap-1">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Notice Period</span>
                    <p className="text-xs font-semibold text-gray-300 mt-1">{analysisResult.key_metrics.termination_notice}</p>
                  </div>
                </div>

                {/* Bagian Tab Hasil Analisa */}
                <div className="flex flex-col gap-4">
                  {/* Selector Tab Utama */}
                  <div className="flex border-b border-gray-800 gap-6">
                    <button
                      onClick={() => setActiveMainTab("clauses")}
                      className={`pb-3 text-sm font-bold border-b-2 cursor-pointer transition-all ${
                        activeMainTab === "clauses"
                          ? "border-indigo-500 text-white"
                          : "border-transparent text-gray-400 hover:text-gray-200"
                      }`}
                    >
                      Tinjauan Klausa ({analysisResult.clauses.length})
                    </button>
                    <button
                      onClick={() => setActiveMainTab("missing")}
                      className={`pb-3 text-sm font-bold border-b-2 cursor-pointer transition-all ${
                        activeMainTab === "missing"
                          ? "border-indigo-500 text-white"
                          : "border-transparent text-gray-400 hover:text-gray-200"
                      }`}
                    >
                      Klausul Hilang ({analysisResult.missing_clauses.length})
                    </button>
                    <button
                      onClick={() => setActiveMainTab("recs")}
                      className={`pb-3 text-sm font-bold border-b-2 cursor-pointer transition-all ${
                        activeMainTab === "recs"
                          ? "border-indigo-500 text-white"
                          : "border-transparent text-gray-400 hover:text-gray-200"
                      }`}
                    >
                      Rekomendasi Umum
                    </button>
                  </div>

                  {/* Isi Tab 1: Tinjauan Klausa */}
                  {activeMainTab === "clauses" && (
                    <div className="flex flex-col gap-4">
                      {/* Filter Pil Risiko */}
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 font-medium">Filter Tingkat Risiko:</span>
                        {(["All", "High", "Medium", "Low"] as const).map((r) => (
                          <button
                            key={r}
                            onClick={() => setRiskFilter(r)}
                            className={`px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                              riskFilter === r
                                ? r === "High"
                                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                  : r === "Medium"
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                  : r === "Low"
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                  : "bg-indigo-600 text-white border-indigo-500"
                                : "bg-transparent text-gray-400 border-gray-800 hover:text-gray-300"
                            }`}
                          >
                            {r === "All" ? "Semua" : r}
                          </button>
                        ))}
                      </div>

                      {/* Daftar Item Klausa */}
                      <div className="flex flex-col gap-4">
                        {filteredClauses.length === 0 ? (
                          <div className="p-8 text-center text-gray-500 border border-gray-800 rounded-xl bg-gray-950/20 text-sm">
                            Tidak ada klausul dengan kriteria filter ini.
                          </div>
                        ) : (
                          filteredClauses.map((clause, idx) => (
                            <div
                              key={idx}
                              className={`p-5 rounded-xl border glass-panel flex flex-col gap-3 transition-all ${
                                clause.risk_level === "High"
                                  ? "hover:border-rose-500/30"
                                  : clause.risk_level === "Medium"
                                  ? "hover:border-amber-500/30"
                                  : "hover:border-emerald-500/30"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-900 border border-gray-800 text-indigo-400 tracking-wider">
                                  {clause.category}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-widest ${
                                    clause.risk_level === "High"
                                      ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                      : clause.risk_level === "Medium"
                                      ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                      : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  }`}
                                >
                                  {clause.risk_level} Risk
                                </span>
                              </div>

                              {/* Teks Asli Klausa */}
                              <blockquote className="text-xs text-gray-400 border-l-2 border-indigo-500/30 pl-3 py-1 font-mono leading-relaxed bg-gray-950/30 pr-2 rounded-r">
                                "{clause.clause_text}"
                              </blockquote>

                              {/* Penjelasan Masalah */}
                              <div className="flex flex-col gap-1 text-sm text-gray-300 mt-1">
                                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                                  ⚠️ Analisis Masalah
                                </span>
                                <p className="leading-relaxed pl-5 text-[13px]">{clause.explanation}</p>
                              </div>

                              {/* Rujukan Hukum Indonesia */}
                              <div className="flex flex-col gap-1 text-xs text-gray-400 bg-gray-950/40 p-2.5 rounded-lg border border-gray-900">
                                <span className="font-bold text-indigo-300 flex items-center gap-1.5 leading-none">
                                  📋 Rujukan Regulasi
                                </span>
                                <p className="mt-1 font-semibold leading-relaxed text-gray-300 pl-4">
                                  {clause.law_reference}
                                </p>
                              </div>

                              {/* Rekomendasi Solusi */}
                              <div className="flex flex-col gap-1 text-sm text-gray-300">
                                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                                  💡 Rekomendasi Tindakan
                                </span>
                                <p className="leading-relaxed pl-5 text-[13px] text-gray-200">
                                  {clause.recommendation}
                                </p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* Isi Tab 2: Klausul Hilang */}
                  {activeMainTab === "missing" && (
                    <div className="flex flex-col gap-4">
                      {analysisResult.missing_clauses.length === 0 ? (
                        <div className="p-8 text-center text-gray-500 border border-gray-800 rounded-xl bg-gray-950/20 text-sm">
                          Kontrak ini sangat komprehensif. Tidak ditemukan klausul krusial yang hilang!
                        </div>
                      ) : (
                        analysisResult.missing_clauses.map((clause, idx) => (
                          <div key={idx} className="p-5 rounded-xl border border-gray-800 glass-panel flex flex-col gap-3">
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="text-sm font-extrabold text-indigo-300 flex items-center gap-2">
                                📌 {clause.clause_name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-widest ${
                                  clause.importance === "High"
                                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                    : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                }`}
                              >
                                Penting: {clause.importance}
                              </span>
                            </div>
                            <div className="flex flex-col gap-1 text-sm text-gray-300">
                              <span className="text-xs font-bold text-gray-400 uppercase">Mengapa Penting</span>
                              <p className="leading-relaxed text-[13px]">{clause.explanation}</p>
                            </div>
                            <div className="flex flex-col gap-1 text-sm text-gray-300">
                              <span className="text-xs font-bold text-emerald-400 uppercase">Draf / Rekomendasi Tindakan</span>
                              <p className="leading-relaxed text-[13px] text-gray-200">{clause.recommendation}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Isi Tab 3: Rekomendasi Umum */}
                  {activeMainTab === "recs" && (
                    <div className="p-5 rounded-xl border border-gray-800 glass-panel flex flex-col gap-4">
                      <h4 className="text-sm font-extrabold text-indigo-300 flex items-center gap-2">
                        🎯 Checklist Negosiasi & Langkah Selanjutnya
                      </h4>
                      <ul className="flex flex-col gap-3">
                        {analysisResult.general_recommendations.map((rec, idx) => (
                          <li key={idx} className="text-sm text-gray-300 flex items-start gap-2.5 leading-relaxed">
                            <span className="w-5 h-5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs flex items-center justify-center font-bold shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 p-4 rounded-lg bg-gray-950/40 border border-gray-900 text-xs text-gray-500 leading-relaxed">
                        <strong>Disclaimer:</strong> Analisis ini dihasilkan secara otomatis menggunakan Kecerdasan Buatan (AI) berdasarkan hukum Indonesia yang berlaku untuk membantu pemahaman awal dokumen. Laporan ini bukan merupakan nasihat hukum resmi. Untuk penandatanganan kontrak bernilai penting atau sengketa berat, silakan berkonsultasi dengan pengacara atau ahli hukum bersertifikat.
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Panel Kanan: AI Legal Chat Agent */}
              <div className="lg:col-span-5 flex flex-col h-[550px] lg:h-auto lg:min-h-[580px] glass-panel rounded-2xl border border-gray-800 overflow-hidden">
                {/* Header Chat */}
                <div className="p-4 border-b border-gray-850 bg-gray-950/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-200">Legal AI Agent</h3>
                      <p className="text-[10px] text-gray-500">Ketik pertanyaan seputar kontrak ini</p>
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping"></span>
                </div>

                {/* Area Chat Bubbles */}
                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
                  {chatHistory.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-500 p-6 gap-3">
                      <svg className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div className="text-xs max-w-[220px]">
                        Tanyakan klausul spesifik, konsekuensi denda, cara resign, atau poin lain yang ada dalam kontrak ini.
                      </div>
                    </div>
                  ) : (
                    chatHistory.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex flex-col max-w-[85%] ${
                          msg.role === "user" ? "self-end items-end" : "self-start items-start"
                        }`}
                      >
                        <span className="text-[9px] text-gray-500 mb-0.5 px-1 uppercase tracking-wider">
                          {msg.role === "user" ? "Anda" : "AI Agent"}
                        </span>
                        <div
                          className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                            msg.role === "user"
                              ? "bg-indigo-600 text-white rounded-tr-none shadow-md shadow-indigo-600/10"
                              : "bg-gray-900 border border-gray-800 text-gray-200 rounded-tl-none"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    ))
                  )}

                  {/* Typing Indicator */}
                  {isChatting && (
                    <div className="self-start items-start max-w-[80%] flex flex-col">
                      <span className="text-[9px] text-gray-500 mb-0.5 px-1 uppercase tracking-wider">AI Agent</span>
                      <div className="px-4 py-3 rounded-2xl bg-gray-900 border border-gray-800 rounded-tl-none flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "0ms" }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "150ms" }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: "300ms" }}></span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Form Input Chat */}
                <form onSubmit={handleSendChat} className="p-3 border-t border-gray-850 bg-gray-950/20 flex gap-2">
                  <input
                    type="text"
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="Tanyakan klausa di kontrak ini..."
                    disabled={isChatting}
                    className="flex-1 bg-gray-950/60 border border-gray-800 rounded-xl px-4 py-2 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-all focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!chatMessage.trim() || isChatting}
                    className={`p-2.5 rounded-xl transition-all text-white flex items-center justify-center shrink-0 cursor-pointer ${
                      !chatMessage.trim() || isChatting
                        ? "bg-indigo-600/40 text-white/50 cursor-not-allowed"
                        : "bg-indigo-600 hover:bg-indigo-500"
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
