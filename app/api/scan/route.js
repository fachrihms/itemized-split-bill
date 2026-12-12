// Jalan di server: API key nggak pernah sampai ke browser
const PROMPT = `Gambar-gambar ini adalah bagian dari SATU struk belanja, berurutan dari atas ke bawah.
Gabungkan semua item jadi satu daftar. Kalau ada baris yang muncul di dua foto karena fotonya tumpang tindih, hitung sekali saja.
Ambil pajak, service, diskon, dan total dari bagian bawah struk.
Balas JSON saja: {"items":[{"name":string,"qty":int,"total":int}],"service":int,"tax":int,"discount":int,"grand_total":int}.
Angka rupiah tanpa titik. Yang tidak ada isi 0. Jangan menebak item.`;

const list = v => (v || '').split(',').map(s => s.trim()).filter(Boolean);
const fail = (error, status) => Response.json({ error }, { status });

async function viaGemini(model, key, images) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, ...images.map(i => ({ inline_data: { mime_type: i.mime, data: i.data } }))] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).candidates[0].content.parts[0].text;
}

async function viaOpenRouter(images) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL,
      messages: [{ role: 'user', content: [
        { type: 'text', text: PROMPT },
        ...images.map(i => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.data}` } }))
      ] }]
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).choices[0].message.content;
}

export async function POST(request) {
  try {
    const files = (await request.formData()).getAll('struk');
    if (!files.length || files.length > 5) return fail('Kirim 1 sampai 5 foto', 400);
    if (files.some(f => !f.type?.startsWith('image/'))) return fail('File harus gambar', 400);
    if (files.reduce((s, f) => s + f.size, 0) > 4 * 1024 * 1024) return fail('Total foto maksimal 4 MB', 413);

    const images = await Promise.all(files.map(async f => ({
      mime: f.type, data: Buffer.from(await f.arrayBuffer()).toString('base64')
    })));

    // urutan coba: tiap model x tiap key Gemini, terakhir OpenRouter (kalau diisi)
    const keys = list(process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY);
    const models = list(process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite');
    const attempts = [];
    for (const model of models) for (const key of keys) attempts.push([model, () => viaGemini(model, key, images)]);
    if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_MODEL)
      attempts.push(['openrouter', () => viaOpenRouter(images)]);
    if (!attempts.length) return fail('API key belum diisi di server', 500);

    for (const [via, run] of attempts) {
      try {
        const text = (await run()).replace(/```json|```/g, '').trim();
        const out = JSON.parse(text);
        if (Array.isArray(out.items)) return Response.json({ ...out, via });
      } catch (e) {
        console.error('scan gagal via', via, e.message); // lanjut ke cadangan
      }
    }
    return fail('Semua AI lagi penuh atau gagal baca. Coba lagi nanti atau isi manual.', 503);
  } catch {
    return fail('Struk gagal dibaca', 500);
  }
}
