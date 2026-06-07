import os
import io
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError
from typing import Optional

from schemas import ContractAnalysisResult, ChatRequest, ChatResponse
from agent import LegalAgent

app = FastAPI(
    title="AI Legal Review API",
    description="Backend untuk menganalisis dokumen hukum dan kontrak menggunakan AI Agent berbasis Hukum Indonesia.",
    version="1.0.0"
)

# Konfigurasi CORS agar frontend Next.js dapat mengakses API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Untuk pengembangan, perbolehkan semua origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

agent = LegalAgent()

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "AI Legal Review Backend"}

@app.post("/api/analyze", response_model=ContractAnalysisResult)
async def analyze_document(
    file: Optional[UploadFile] = File(None),
    raw_text: Optional[str] = Form(None)
):
    document_text = ""

    if file:
        filename = file.filename.lower()
        content = await file.read()
        
        if filename.endswith(".pdf"):
            try:
                from pypdf import PdfReader
                pdf_file = io.BytesIO(content)
                reader = PdfReader(pdf_file)
                extracted_pages = []
                for page in reader.pages:
                    page_text = page.extract_text()
                    if page_text:
                        extracted_pages.append(page_text)
                document_text = "\n".join(extracted_pages)
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Gagal mengekstrak teks dari file PDF: {str(e)}"
                )
        elif filename.endswith(".txt"):
            try:
                document_text = content.decode("utf-8")
            except UnicodeDecodeError:
                try:
                    document_text = content.decode("latin-1")
                except Exception as e:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Gagal membaca file TXT: {str(e)}"
                    )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Format file tidak didukung. Harap unggah file PDF atau TXT."
            )
    elif raw_text:
        document_text = raw_text.strip()
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Harap unggah file atau masukkan teks kontrak."
        )

    if not document_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dokumen kosong atau tidak ada teks yang berhasil diekstraksi."
        )

    try:
        # Panggil LegalAgent untuk menganalisis dokumen
        analysis_result = agent.analyze_contract(document_text)
        return analysis_result
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(ve)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Terjadi kesalahan saat memproses analisis AI: {str(e)}"
        )

@app.post("/api/chat", response_model=ChatResponse)
def chat_about_document(request: ChatRequest):
    if not request.document_context.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Konteks dokumen kosong. Silakan unggah kontrak terlebih dahulu sebelum menggunakan fitur Chat."
        )
    
    try:
        answer = agent.chat_about_contract(
            question=request.message,
            context=request.document_context,
            history=request.history
        )
        return ChatResponse(answer=answer)
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(ve)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Terjadi kesalahan saat memproses chat AI: {str(e)}"
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
