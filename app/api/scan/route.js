// Jalan di server: API key nggak pernah sampai ke browser
const PROMPT = 'Baca struk ini. Balas JSON saja: {"items":[{"name":string,"qty":int,"total":int}],"service":int,"tax":int,"discount":int,"grand_total":int}. Angka rupiah tanpa titik. Yang tidak ada isi 0. Jangan menebak item.';
const URL_AI = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

const fail = (error, status) => Response.json({ error }, { status });

export async function POST(request) {
  try {
    const file = (await request.formData()).get('struk');
    if (!file?.type?.startsWith('image/')) return fail('File harus gambar', 400);
    if (file.size > 4 * 1024 * 1024) return fail('Maksimal 4 MB', 413);

    const data = Buffer.from(await file.arrayBuffer()).toString('base64');
    const res = await fetch(URL_AI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: file.type, data } }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) return fail(`AI menolak (kode ${res.status})`, 502);

    const out = JSON.parse((await res.json()).candidates[0].content.parts[0].text);
    if (!Array.isArray(out.items)) return fail('Struk gagal dibaca', 422);
    return Response.json(out);
  } catch {
    return fail('Struk gagal dibaca', 500);
  }
}
