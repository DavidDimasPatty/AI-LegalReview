import os
from google import genai
from google.genai import types
from dotenv import load_dotenv

from schemas import ContractAnalysisResult, ChatMessage

# Load environment variables
load_dotenv()

def get_genai_client():
    api_key = os.getenv("GEMINI_API_KEY") or os.environ.get("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY tidak ditemukan. Silakan konfigurasi GEMINI_API_KEY di file backend/.env")
    return genai.Client(api_key=api_key)

class LegalAgent:
    def analyze_contract(self, text: str) -> ContractAnalysisResult:
        client = get_genai_client()
        
        prompt = (
            "Anda adalah AI Agent ahli hukum Indonesia yang berspesialisasi dalam meninjau kontrak dan manajemen risiko hukum.\n"
            "Tugas Anda adalah membaca dan menganalisis teks dokumen kontrak di bawah ini, lalu menghasilkan laporan analisis "
            "hukum terstruktur sesuai dengan skema JSON yang ditentukan.\n\n"
            "Panduan Analisis:\n"
            "1. Tentukan jenis kontrak (misal: Surat Perjanjian Kerja (SPK), Perjanjian Sewa Menyewa, Perjanjian Kemitraan, Non-Disclosure Agreement (NDA), Perjanjian Jual Beli, dll.).\n"
            "2. Identifikasi para pihak yang terlibat, nama mereka, dan perannya (Pihak Pertama, Pihak Kedua, Pekerja, dll).\n"
            "3. Ekstrak metrik kunci seperti durasi kontrak, nilai transaksi/gaji/sewa, dan ketentuan batas waktu pemutusan kontrak.\n"
            "4. Analisis klausa penting satu per satu. Kelompokkan ke tingkat risiko 'High' (sangat merugikan salah satu pihak secara sepihak, melanggar undang-undang, denda tidak proporsional, klausul non-compete pasca-kerja yang tidak wajar), 'Medium' (klausul bermakna ganda/ambigu, berpotensi sengketa jika tidak diperjelas), atau 'Low' (klausul standar, adil, seimbang, melindungi hak kedua belah pihak).\n"
            "5. Untuk setiap klausa yang dianalisis, berikan rujukan ke Hukum Indonesia yang relevan (misalnya UU Ketenagakerjaan No. 13/2003, UU Cipta Kerja No. 6/2023, Peraturan Pemerintah No. 35/2021, Kitab Undang-Undang Hukum Perdata / KUHPerdata seperti Pasal 1320, 1338, atau regulasi OJK/Kementerian terkait) serta rekomendasi konkret (misalnya menyarankan adendum atau negosiasi ulang).\n"
            "6. Temukan klausul-klausul penting yang SEHARUSNYA ada tetapi HILANG dari kontrak ini (misalnya jika tidak ada klausul penyelesaian sengketa, force majeure, hak kekayaan intelektual (IP), ketentuan pemutusan kontrak secara sepihak, dsb.).\n"
            "7. Berikan skor risiko keseluruhan (0-100) dan ringkasan eksekutif risiko.\n\n"
            "DOKUMEN KONTRAK:\n"
            f"\"\"\"\n{text}\n\"\"\""
        )
        
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ContractAnalysisResult,
                temperature=0.1
            ),
        )
        
        return ContractAnalysisResult.model_validate_json(response.text)

    def chat_about_contract(self, question: str, context: str, history: list[ChatMessage]) -> str:
        client = get_genai_client()
        
        system_instruction = (
            "Anda adalah Legal AI Agent asisten hukum Indonesia yang ramah, objektif, dan sangat kompeten. "
            "Anda membantu pengguna memahami dokumen kontrak yang diunggah. "
            "Gunakan informasi dalam dokumen kontrak untuk menjawab pertanyaan mereka.\n"
            "Jawablah dengan bahasa Indonesia yang jelas, ringkas, mudah dipahami orang awam, namun secara hukum tetap akurat. "
            "Jika jawaban Anda bersumber dari klausa tertentu dalam dokumen, sebutkan atau kutip klausa tersebut untuk membantu pengguna.\n"
            "Jika pertanyaan pengguna berada di luar isi kontrak, beri tahu dengan sopan bahwa informasi tersebut tidak ada "
            "di dalam kontrak, tetapi Anda dapat memberikan panduan umum berdasarkan hukum Indonesia jika relevan.\n\n"
            f"DOKUMEN KONTRAK SEBAGAI KONTEKS UTAMA:\n\"\"\"\n{context}\n\"\"\""
        )
        
        contents = []
        for msg in history:
            role = "user" if msg.role == "user" else "model"
            contents.append(types.Content(
                role=role,
                parts=[types.Part.from_text(text=msg.content)]
            ))
            
        contents.append(types.Content(
            role="user",
            parts=[types.Part.from_text(text=question)]
        ))
        
        response = client.models.generate_content(
            model='gemini-3.5-flash',
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.3
            )
        )
        return response.text
