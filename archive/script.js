/* script.js – AI Contract Review Logic */

// ---------- Utility Data ----------
const highRiskKeywords = [
  "percobaan lebih dari",
  "tidak ada pesangon",
  "perubahan gaji sewaktu-waktu",
  "non-compete",
  "force majeure tidak ada",
  "denda tidak proporsional",
  "tidak ada ketentuan",
];
const mediumRiskKeywords = [
  "klausul",
  "penalti",
  "kewajiban",
  "sub-letting",
  "subletting",
  "durasi seumur hidup",
];
const lowRiskKeywords = [
  "hak atas kekayaan intelektual",
  "penyelesaian sengketa",
  "jaminan",
  "kewajiban perusahaan",
];

// ---------- 1. Detect Contract Type ----------
function detectContractType(text) {
  const lowered = text.toLowerCase();
  if (lowered.includes("kontrak kerja") || lowered.includes("pekerjaan")) return "Kerja";
  if (lowered.includes("sewa") || lowered.includes("penyewaan")) return "Sewa";
  if (lowered.includes("nda") || lowered.includes("kerahasiaan")) return "NDA";
  if (lowered.includes("kemitraan") || lowered.includes("persekutuan")) return "Kemitraan";
  if (lowered.includes("jual beli") || lowered.includes("penjualan")) return "Jual Beli";
  return "Lainnya";
}

// ---------- 2. Extract Parties ----------
function extractParties(text) {
  // simple heuristic: look for "antara" or "pihak" followed by names
  const parties = [];
  const betweenMatch = text.match(/antara\s+([^,]+)\s+dan\s+([^,\.\n]+)/i);
  if (betweenMatch) {
    parties.push(betweenMatch[1].trim());
    parties.push(betweenMatch[2].trim());
    return parties;
  }
  const partiesMatches = [...text.matchAll(/pihak\s+([A-Za-z0-9 \-]+)/gi)];
  partiesMatches.forEach(m => parties.push(m[1].trim()));
  // deduplicate
  return [...new Set(parties)].slice(0, 2);
}

// ---------- 3. Extract Value & Duration ----------
function extractValueDuration(text) {
  const valueMatch = text.match(/(Rp|USD|\$)\s?[0-9.,]+/i);
  const durationMatch = text.match(/(\d+\s+(tahun|bulan|hari))/i);
  return {
    nilai: valueMatch ? valueMatch[0].trim() : "-",
    durasi: durationMatch ? durationMatch[0].trim() : "-",
  };
}

// ---------- 4. Analyze Clauses ----------
function analyzeClauses(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  const results = [];
  lines.forEach((line, idx) => {
    const lowered = line.toLowerCase();
    let risk = "low"; // default low
    if (highRiskKeywords.some(k => lowered.includes(k))) risk = "high";
    else if (mediumRiskKeywords.some(k => lowered.includes(k))) risk = "medium";
    else if (lowRiskKeywords.some(k => lowered.includes(k))) risk = "low";
    results.push({
      index: idx + 1,
      text: line.trim(),
      risk,
    });
  });
  return results;
}

// ---------- 5. Calculate Risk Score ----------
function calculateRiskScore(clauses) {
  // weighting: high=3, medium=2, low=1
  let total = 0;
  clauses.forEach(c => {
    if (c.risk === "high") total += 3;
    else if (c.risk === "medium") total += 2;
    else total += 1;
  });
  const maxScore = clauses.length * 3;
  const percent = Math.round((total / maxScore) * 100);
  return percent;
}

// ---------- 6. Render Report ----------
function renderReport(data) {
  const { contractType, parties, nilai, durasi, riskScore, clauses } = data;
  const scoreLabel = riskScore <= 30 ? "Rendah" : riskScore <= 60 ? "Sedang" : "Tinggi";
  let html = `
    <h3>Ringkasan Kontrak</h3>
    <p><strong>Jenis kontrak:</strong> ${contractType}</p>
    <p><strong>Para pihak:</strong> ${parties.join(" dan ") || "-"}</p>
    <p><strong>Objek/nilai:</strong> ${nilai}</p>
    <p><strong>Durasi:</strong> ${durasi}</p>
    <p><strong>Skor risiko keseluruhan:</strong> ${riskScore} — ${scoreLabel}</p>
    <hr/>
    <h3>Temuan Utama</h3>`;

  const high = clauses.filter(c => c.risk === "high");
  const medium = clauses.filter(c => c.risk === "medium");
  const low = clauses.filter(c => c.risk === "low");

  if (high.length) {
    html += `<h4 class="risk-high">🔴 Klausa Berisiko Tinggi</h4>`;
    high.forEach(c => {
      html += `<p><strong>Klausa:</strong> "${c.text}"<br>` +
        `<strong>Masalah:</strong> Potensi melanggar hukum atau membebani pihak secara tidak adil.<br>` +
        `<strong>Dasar hukum:</strong> (sesuaikan dengan konteks) <br>` +
        `<strong>Rekomendasi:</strong> Tinjau kembali, pertimbangkan penghapusan atau revisi.</p>`;
    });
  }
  if (medium.length) {
    html += `<h4 class="risk-medium">🟡 Klausa Perlu Diperhatikan</h4>`;
    medium.forEach(c => {
      html += `<p><strong>Klausa:</strong> "${c.text}"<br>` +
        `<strong>Masalah:</strong> Ambiguitas atau risiko menengah.<br>` +
        `<strong>Dasar hukum:</strong> (sesuaikan) <br>` +
        `<strong>Rekomendasi:</strong> Klarifikasi atau penyesuaian.</p>`;
    });
  }
  if (low.length) {
    html += `<h4 class="risk-low">🟢 Klausa yang Sudah Baik</h4>`;
    low.slice(0, 3).forEach(c => {
      html += `<p>"${c.text}" – sudah melindungi hak pihak.</p>`;
    });
  }

  html += `<hr/><h3>Klausa yang Tidak Ada tapi Sebaiknya Ditambahkan</h3>` +
    `<p>• Mekanisme penyelesaian sengketa (mediasi/arbitrase)<br>` +
    `• Klausul force majeure<br>` +
    `• Kewajiban pemutusan kontrak<br>` +
    `• Ketentuan IP ownership (untuk kemitraan/kontak bisnis)</p>`;

  html += `<hr/><h3>Ringkasan Rekomendasi</h3>` +
    `<ul>` +
    `<li>Periksa semua klausa berisiko tinggi, ubah atau hapus bila perlu.</li>` +
    `<li>Pastikan ada klausul penyelesaian sengketa.</li>` +
    `<li>Tambahkan clause force majeure bila belum ada.</li>` +
    `<li>Verifikasi kepatuhan terhadap UU ketenagakerjaan (jika kontrak kerja).</li>` +
    `<li>Jika nilai kontrak tinggi, pertimbangkan konsultasi pengacara.</li>` +
    `</ul>`;

  html += `<hr/><p><em>Disclaimer: Analisis ini dibuat oleh AI berdasarkan hukum Indonesia yang berlaku dan bersifat sebagai panduan awal. Ini bukan nasihat hukum resmi. Untuk kontrak bernilai besar atau situasi kompleks, konsultasikan dengan pengacara terdaftar sebelum menandatangani.</em></p>`;

  const resultContainer = document.getElementById("resultContainer");
  resultContainer.innerHTML = html;
}

// ---------- Main Flow ----------
// ---------- File Upload Handling ----------
document.getElementById('fileInput').addEventListener('change', function(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.name.toLowerCase().endsWith('.pdf')) {
    // Use PDF.js to read PDF text
    const fileReader = new FileReader();
    fileReader.onload = function() {
      const typedarray = new Uint8Array(this.result);
      pdfjsLib.getDocument(typedarray).promise.then(function(pdf) {
        const maxPages = pdf.numPages;
        let countPromises = [];
        for (let i = 1; i <= maxPages; i++) {
          countPromises.push(pdf.getPage(i).then(function(page) {
            return page.getTextContent().then(function(textContent) {
              let pageText = '';
              textContent.items.forEach(function(item) {
                pageText += item.str + ' ';
              });
              return pageText;
            });
          }));
        }
        Promise.all(countPromises).then(function(pagesText) {
          const fullText = pagesText.join('\n');
          document.getElementById('contractInput').value = fullText;
        });
      }).catch(function(error) {
        console.error('Error parsing PDF:', error);
        alert('Gagal membaca file PDF.');
      });
    };
    fileReader.readAsArrayBuffer(file);
  } else if (file.type.startsWith('text') || file.name.toLowerCase().endsWith('.txt')) {
    const reader = new FileReader();
    reader.onload = function(e) {
      document.getElementById('contractInput').value = e.target.result;
    };
    reader.readAsText(file);
  } else {
    alert('Hanya file teks (.txt) atau PDF yang didukung.');
  }
});
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;
    document.getElementById('contractInput').value = text;
  };
  // Only read as text for .txt files; other formats not supported in this demo.
  if (file.type.startsWith('text') || file.name.endsWith('.txt')) {
    reader.readAsText(file);
  } else {
    alert('Hanya file teks (.txt) yang didukung saat ini.');
  }
});

// ---------- Main Flow ----------
document.getElementById("analyzeBtn").addEventListener("click", () => {
  const rawText = document.getElementById("contractInput").value.trim();
  if (!rawText) {
    alert("Masukkan teks kontrak terlebih dahulu.");
    return;
  }
  const contractType = detectContractType(rawText);
  const parties = extractParties(rawText);
  const { nilai, durasi } = extractValueDuration(rawText);
  const clauses = analyzeClauses(rawText);
  const riskScore = calculateRiskScore(clauses);

  renderReport({ contractType, parties, nilai, durasi, riskScore, clauses });

  document.getElementById("resultSection").style.display = "block";
});
