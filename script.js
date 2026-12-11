const $ = id => document.getElementById(id);
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
let items = [];   // {name, qty, total}
let people = [];
let picks = {};   // "item-porsi" -> [nama]

function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

function renderItems() {
  $('items').replaceChildren(...items.map((it, i) => {
    const field = (k, cls, type) => el('input', {
      className: cls, type, value: it[k], ariaLabel: k,
      style: k === 'qty' ? 'width:56px' : '',
      onchange: e => {
        it[k] = type === 'number' ? Math.max(0, Number(e.target.value)) : e.target.value;
        if (k === 'qty') { it.qty = Math.max(1, Math.round(it.qty)); picks = {}; renderItems(); }
        update();
      }
    });
    return el('div', { className: 'row' },
      field('name', 'grow', 'text'), field('qty', '', 'number'), field('total', 'num', 'number'),
      el('button', { textContent: '×', ariaLabel: 'Hapus', onclick: () => {
        items.splice(i, 1); picks = {}; renderItems(); update();
      }}));
  }));
}

// qty 3 jadi 3 porsi yang bisa dicentang terpisah
const portions = () => items.flatMap((it, i) =>
  Array.from({ length: it.qty }, (_, n) => ({
    id: i + '-' + n,
    label: it.name + (it.qty > 1 ? ` (${n + 1}/${it.qty})` : ''),
    price: it.total / it.qty
  })));

function update() {
  const sub = items.reduce((s, it) => s + it.total, 0);
  const extra = +$('tax').value + +$('service').value - Math.abs(+$('discount').value);
  const diff = +$('grand').value - (sub + extra);
  const bad = +$('grand').value && Math.abs(diff) > 500;
  $('check').className = bad ? 'warn' : '';
  $('check').textContent = `Hitungan: ${rp(sub + extra)}` + (bad ? `, selisih ${rp(diff)} dari struk. Cek lagi.` : '');

  const me = $('who').value;
  $('picks').replaceChildren(...(me ? portions().map(p => {
    const who = picks[p.id] || [];
    const box = el('input', { type: 'checkbox', checked: who.includes(me), onchange: () => {
      picks[p.id] = box.checked ? [...who, me] : who.filter(x => x !== me);
      update();
    }});
    return el('label', { className: 'item' }, box,
      el('span', { className: 'grow' }, p.label, el('br'), el('small', { textContent: who.join(', ') })),
      el('span', { textContent: rp(p.price) }));
  }) : [el('small', { textContent: 'Tambah nama dulu.' })]));

  const owed = Object.fromEntries(people.map(n => [n, 0]));
  let unclaimed = 0;
  portions().forEach(p => {
    const who = picks[p.id] || [];
    if (!who.length) unclaimed += p.price;
    who.forEach(n => owed[n] += p.price / who.length);
  });
  // pajak, service, diskon dibagi proporsional
  const factor = sub ? 1 + extra / sub : 1;
  const lines = people.map(n => el('div', { className: 'row' },
    el('span', { className: 'grow', textContent: n }), el('strong', { textContent: rp(owed[n] * factor) })));
  if (unclaimed) lines.push(el('div', { className: 'warn', textContent: `Belum ada yang ambil: ${rp(unclaimed * factor)}` }));
  $('result').replaceChildren(...lines);
}

$('add').onclick = () => { items.push({ name: 'Item', qty: 1, total: 0 }); renderItems(); update(); };

$('addName').onclick = () => {
  const n = $('name').value.trim();
  if (!n || people.includes(n)) return;
  people.push(n);
  $('who').add(new Option(n, n));
  $('who').value = n;
  $('name').value = '';
  update();
};

$('who').onchange = update;
['tax', 'service', 'discount', 'grand'].forEach(id => $(id).oninput = update);

$('scan').onclick = async () => {
  const file = $('file').files[0], key = $('key').value.trim();
  if (!file || !key) return $('status').textContent = 'Isi API key dan pilih foto struk dulu.';
  $('scan').disabled = true;
  $('status').textContent = 'Lagi baca struk…';
  try {
    const data = await new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result.split(',')[1]);
      r.onerror = no;
      r.readAsDataURL(file);
    });
    const prompt = 'Baca struk ini. Balas JSON saja: {"items":[{"name":string,"qty":int,"total":int}],"service":int,"tax":int,"discount":int,"grand_total":int}. Angka rupiah tanpa titik. Yang tidak ada isi 0. Jangan menebak item.';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: file.type, data } }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) throw new Error('API menolak (kode ' + res.status + ')');
    const out = JSON.parse((await res.json()).candidates[0].content.parts[0].text);
    items = out.items.map(it => ({ name: String(it.name), qty: Math.max(1, Math.round(it.qty) || 1), total: Number(it.total) || 0 }));
    picks = {};
    $('tax').value = out.tax || 0;
    $('service').value = out.service || 0;
    $('discount').value = out.discount || 0;
    $('grand').value = out.grand_total || 0;
    renderItems();
    update();
    $('status').textContent = 'Beres. Cek hasilnya sebelum lanjut.';
  } catch (e) {
    $('status').textContent = 'Gagal baca struk: ' + e.message;
  }
  $('scan').disabled = false;
};

update();
