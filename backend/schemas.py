from pydantic import BaseModel, Field
from typing import List, Optional

class Party(BaseModel):
    role: str = Field(description="Peran pihak dalam kontrak, misalnya Pihak Pertama, Pemberi Kerja, Penyewa, Pekerja, dll.")
    name: str = Field(description="Nama orang atau badan hukum yang menjadi pihak.")

class KeyMetrics(BaseModel):
    duration: str = Field(description="Durasi atau masa berlaku kontrak (misal: '1 tahun', 'tidak ditentukan', dll.)")
    value: str = Field(description="Nilai transaksi, gaji, atau nilai objek sewa (misal: 'Rp 5.000.000 / bulan')")
    termination_notice: str = Field(description="Ketentuan pemberitahuan pemutusan kontrak (misal: '30 hari sebelum berakhir')")

class ClauseAnalysis(BaseModel):
    clause_text: str = Field(description="Teks kutipan asli klausa yang dianalisis dari dokumen kontrak.")
    category: str = Field(description="Kategori klausa (misal: Non-compete, Kompensasi, Denda, Force Majeure, Kerahasiaan, dll.)")
    risk_level: str = Field(description="Tingkat risiko klausa: 'High', 'Medium', atau 'Low'")
    explanation: str = Field(description="Penjelasan detail mengapa klausa ini berisiko atau bermasalah dari sudut pandang hukum Indonesia.")
    law_reference: str = Field(description="Referensi hukum Indonesia yang relevan (misal: UU Cipta Kerja No 6/2023, Pasal 1320 KUHPerdata, dll.)")
    recommendation: str = Field(description="Rekomendasi konkret bagi pengguna untuk negosiasi atau perbaikan klausa.")

class MissingClause(BaseModel):
    clause_name: str = Field(description="Nama klausa penting yang tidak ada dalam kontrak (misal: Klausul Force Majeure, Penyelesaian Sengketa, dll.)")
    importance: str = Field(description="Tingkat kepentingan klausa: 'High', 'Medium', atau 'Low'")
    explanation: str = Field(description="Penjelasan mengapa klausa ini sangat penting dimasukkan untuk kontrak jenis ini.")
    recommendation: str = Field(description="Rekomendasi tindakan atau contoh draf singkat klausul yang disarankan.")

class ContractAnalysisResult(BaseModel):
    contract_type: str = Field(description="Jenis kontrak yang terdeteksi (misal: Perjanjian Kerja, Perjanjian Sewa, NDA, dll.)")
    parties: List[Party] = Field(description="Daftar pihak yang terlibat dalam kontrak.")
    key_metrics: KeyMetrics = Field(description="Metrik kunci seperti nilai, durasi, dan ketentuan pemutusan.")
    overall_risk_score: int = Field(description="Skor risiko keseluruhan dari skala 0 (sangat aman) hingga 100 (sangat berisiko).")
    risk_summary: str = Field(description="Ringkasan eksekutif mengenai profil risiko kontrak ini.")
    clauses: List[ClauseAnalysis] = Field(description="Daftar analisis klausa-klausa penting yang ditemukan.")
    missing_clauses: List[MissingClause] = Field(description="Daftar klausa krusial yang tidak ada dalam draf kontrak.")
    general_recommendations: List[str] = Field(description="Daftar rekomendasi umum untuk langkah selanjutnya.")

# Schemas untuk AI Agent Chat
class ChatMessage(BaseModel):
    role: str = Field(description="Peran pengirim pesan: 'user' atau 'assistant'")
    content: str = Field(description="Isi teks pesan.")

class ChatRequest(BaseModel):
    message: str = Field(description="Pertanyaan atau perintah dari pengguna.")
    history: List[ChatMessage] = Field(default=[], description="Riwayat chat sebelumnya.")
    document_context: str = Field(description="Isi teks dokumen kontrak lengkap sebagai konteks jawaban.")

class ChatResponse(BaseModel):
    answer: str = Field(description="Respon/jawaban dari Legal AI Agent.")
    referenced_clauses: Optional[List[str]] = Field(default=None, description="Kutipan klausa kontrak yang dirujuk dalam jawaban jika ada.")
