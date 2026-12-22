// export default async function handler(req, res) {
//   const origin = req.headers.origin;
//   const isAllowed =
//     !origin || origin === "https://www.bestranspor.com" || origin === "https://bestranspor.com" || origin.includes("vercel.app") || origin.includes("localhost");

//   if (isAllowed) {
//     res.setHeader("Access-Control-Allow-Origin", origin || "*");
//   } else {
//     res.setHeader("Access-Control-Allow-Origin", "https://www.bestranspor.com");
//   }

//   res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
//   res.setHeader("Access-Control-Allow-Headers", "Content-Type");

//   if (req.method === "OPTIONS") {
//     return res.status(200).end();
//   }

//   if (req.method !== "POST") {
//     return res.status(405).json({ error: "Method not allowed. Gunakan POST." });
//   }

//   let { HAWBNo, mode } = req.body || {};

//   if (!HAWBNo) {
//     return res.status(400).json({ error: "Nomor HAWB tidak boleh kosong." });
//   }

//   // Validasi jalur pengiriman (udara = BEST, laut = ESI)
//   const cleanMode = String(mode || "udara")
//     .trim()
//     .toLowerCase();
//   if (cleanMode !== "udara" && cleanMode !== "laut") {
//     return res.status(400).json({ error: "Jalur pengiriman tidak valid. Pilih Udara atau Laut." });
//   }

//   HAWBNo = String(HAWBNo).trim().toUpperCase();

//   if (HAWBNo.length > 20) {
//     return res.status(400).json({ error: "Format nomor HAWB terlalu panjang." });
//   }

//   if (!/^[A-Z0-9\-]+$/.test(HAWBNo)) {
//     return res.status(400).json({ error: "Nomor HAWB mengandung karakter tidak valid." });
//   }

//   // Tentukan endpoint tujuan berdasarkan jalur pilihan user
//   const ENDPOINTS = {
//     udara: "http://59.153.83.135/api/best/HAWBStatus", // BEST
//     laut: "http://59.153.83.135/api/esi8/HAWBStatus", // ESI
//   };

//   const targetUrl = ENDPOINTS[cleanMode];

//   try {
//     const apiResponse = await fetch(targetUrl, {
//       method: "POST",
//       headers: {
//         "Content-Type": "application/json",
//         Accept: "application/json",
//         "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
//       },
//       body: JSON.stringify({ HAWBNo }),
//     });

//     const rawText = await apiResponse.text();
//     let trimmed = rawText.trim();

//     // Jika API Pusat mengembalikan XML tag ASP.NET (<string>...</string>)
//     if (trimmed.startsWith("<")) {
//       const xmlMatch = trimmed.match(/<string[^>]*>(.*?)<\/string>/s);
//       if (xmlMatch && xmlMatch[1]) {
//         trimmed = xmlMatch[1].trim();
//       }
//     }

//     // Attempt Parse JSON
//     try {
//       const jsonData = JSON.parse(trimmed);
//       return res.status(200).json(jsonData);
//     } catch {
//       // Jika bukan JSON murni, kembalikan respon teksnya
//       return res.status(200).send(trimmed);
//     }
//   } catch (error) {
//     console.error(`Error Proxy Vercel (${cleanMode}):`, error);
//     return res.status(502).json({
//       error: `Gagal terhubung ke API Tracking (${cleanMode.toUpperCase()})`,
//       details: error.message,
//     });
//   }
// }

export default async function handler(req, res) {
  const origin = req.headers.origin;
  const isAllowed =
    !origin ||
    origin === "https://www.bestranspor.com" ||
    origin === "https://bestranspor.com" ||
    origin.includes("vercel.app") ||
    /^https?:\/\/localhost(:\d+)?$/.test(origin);

  if (isAllowed) {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
  } else {
    res.setHeader("Access-Control-Allow-Origin", "https://www.bestranspor.com");
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Gunakan POST." });
  }

  let { HAWBNo, mode } = req.body || {};

  if (!HAWBNo) {
    return res.status(400).json({ error: "Nomor HAWB tidak boleh kosong." });
  }

  // Validasi jalur pengiriman (udara = BEST, laut = ESI)
  const cleanMode = String(mode || "udara")
    .trim()
    .toLowerCase();
  if (cleanMode !== "udara" && cleanMode !== "laut") {
    return res.status(400).json({ error: "Jalur pengiriman tidak valid. Pilih Udara atau Laut." });
  }

  HAWBNo = String(HAWBNo).trim().toUpperCase();

  // Batas panjang & karakter berbeda sesuai jalur (Udara: 20, Laut: 35)
  const maxLen = cleanMode === "laut" ? 35 : 20;
  if (HAWBNo.length > maxLen) {
    return res.status(400).json({ error: `Format nomor dokumen terlalu panjang (maks. ${maxLen} karakter).` });
  }

  const validPattern = cleanMode === "laut" ? /^[A-Z0-9\-\/]+$/ : /^[A-Z0-9\-]+$/;
  if (!validPattern.test(HAWBNo)) {
    return res.status(400).json({ error: "Nomor dokumen mengandung karakter tidak valid." });
  }

  // Endpoint produksi berdasarkan jalur pilihan user
  const ENDPOINTS = {
    udara: "http://59.153.83.135/api/best/HAWBStatus", // BEST
    laut: "http://59.153.83.135/APIE/ESI/HAWBStatus", // ESI
  };

  const targetUrl = ENDPOINTS[cleanMode];
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
  };

  if (cleanMode === "laut") {
    const esiToken = process.env.ESI_API_TOKEN;
    if (!esiToken) {
      console.error("[Track API] ESI_API_TOKEN belum diset di Environment Variables.");
      return res.status(500).json({
        error: "Layanan tracking sedang tidak tersedia. Silakan coba beberapa saat lagi.",
      });
    }
    headers.Authorization = `Bearer ${esiToken}`;
  }

  try {
    const apiResponse = await fetch(targetUrl, {
      method: "POST",
      // headers: {
      //   "Content-Type": "application/json",
      //   Accept: "application/json",
      //   "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
      // },
      headers,
      body: JSON.stringify({ HAWBNo }),
    });

    const rawText = await apiResponse.text();
    let trimmed = rawText.trim();

    if (!apiResponse.ok) {
      console.error(`[Track API] Upstream error (${cleanMode}) HTTP ${apiResponse.status}:`, trimmed.slice(0, 300));
      return res.status(502).json({
        error: "Layanan tracking sedang mengalami gangguan. Silakan coba beberapa saat lagi.",
      });
    }

    // Jika API Pusat mengembalikan XML tag ASP.NET (<string>...</string>)
    if (trimmed.startsWith("<")) {
      const xmlMatch = trimmed.match(/<string[^>]*>(.*?)<\/string>/s);
      if (xmlMatch && xmlMatch[1]) {
        trimmed = xmlMatch[1].trim();
      }
    }

    // Attempt Parse JSON
    try {
      const jsonData = JSON.parse(trimmed);
      return res.status(200).json(jsonData);
    } catch {
      // Jika bukan JSON murni, kembalikan respon teksnya
      // return res.status(200).send(trimmed);
      console.error(`[Track API] Non-JSON response (${cleanMode}):`, trimmed.slice(0, 300));
      return res.status(502).json({
        error: "Format data tracking tidak dapat diproses. Silakan coba beberapa saat lagi.",
      });
    }
  } catch (error) {
    // console.error(`Error Proxy Vercel (${cleanMode}):`, error);
    console.error(`[Track API] Fetch error (${cleanMode}):`, error.message);
    return res.status(502).json({
      // error: `Gagal terhubung ke API Tracking (${cleanMode.toUpperCase()})`,
      // details: error.message,
      error: "Gagal terhubung ke layanan tracking. Silakan coba beberapa saat lagi.",
    });
  }
}
