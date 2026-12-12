'use client';
import { useState } from 'react';
import Camera from './Camera';
import { shrink } from './shrink';

const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const FIELDS = [['tax', 'Pajak'], ['service', 'Service'], ['discount', 'Diskon'], ['grand', 'Total di struk']];

export default function Home() {
  const [items, setItems] = useState([]);
  const [fees, setFees] = useState({ tax: 0, service: 0, discount: 0, grand: 0 });
  const [people, setPeople] = useState([]);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('Atau isi manual di bawah.');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const [shots, setShots] = useState([]); // foto struk yang menunggu dibaca
  const [me, setMe] = useState('');
  const [picks, setPicks] = useState({}); // { nama: [id porsi] }

  const portions = items.flatMap((it, i) => Array.from({ length: it.qty }, (_, n) => ({
    id: `${i}-${n}`,
    label: it.name + (it.qty > 1 ? ` (${n + 1}/${it.qty})` : ''),
    price: it.total / it.qty
  })));
  const takers = pid => people.filter(p => picks[p]?.includes(pid));

  function toggle(pid) {
    const mine = picks[me] || [];
    setPicks({ ...picks, [me]: mine.includes(pid) ? mine.filter(x => x !== pid) : [...mine, pid] });
    setLink('');
  }

  async function share() {
    const res = await fetch('/api/bill', { method: 'POST', body: JSON.stringify({ items, fees, people, picks }) });
    const out = await res.json().catch(() => ({ error: `Gagal bikin link (kode ${res.status})` }));
    setLink(res.ok ? `${location.origin}/b/${out.id}` : out.error);
  }

  const sub = items.reduce((s, it) => s + it.total, 0);
  const extra = fees.tax + fees.service - Math.abs(fees.discount);
  const diff = fees.grand - (sub + extra);
  const bad = fees.grand && Math.abs(diff) > 500;
  function editItem(i, key, value) {
    if (key === 'qty') { setPicks({}); value = Math.min(99, Math.max(1, Math.round(value))); }
    setItems(items.map((it, x) => x === i ? { ...it, [key]: value } : it));
  }

  function addName() {
    const n = name.trim();
    if (!n || people.includes(n)) return;
    setPeople([...people, n]);
    setMe(n);
    setName('');
  }

  const addShots = list => setShots(s => [...s, ...list].slice(0, 5));

  function pick(e) {
    addShots([...e.target.files]);
    e.target.value = '';
  }

  async function scan() {
    if (!shots.length) return;
    setBusy(true);
    setStatus('Lagi baca struk…');
    try {
      const body = new FormData();
      for (const f of shots) body.append('struk', await shrink(f), 'struk.jpg');
      const res = await fetch('/api/scan', { method: 'POST', body });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      setItems(out.items.map(it => ({
        name: String(it.name),
        qty: Math.min(99, Math.max(1, Math.round(it.qty) || 1)),
        total: Number(it.total) || 0
      })));
      setFees({ tax: out.tax || 0, service: out.service || 0, discount: out.discount || 0, grand: out.grand_total || 0 });
      setPicks({});
      setShots([]);
      setStatus(`Beres (${out.via}). Cek hasilnya sebelum lanjut.`);
    } catch (err) {
      setStatus('Gagal: ' + err.message);
    }
    setBusy(false);
  }

  return (
    <main>
      <h1>Bayar sesuai pesanan</h1>

      <section>
        <h2>1. Struk</h2>
        <Camera onPhoto={f => addShots([f])} count={shots.length} disabled={busy} />
        <p>Atau pilih dari galeri (boleh banyak, urut dari atas struk):</p>
        <input type="file" accept="image/*" multiple onChange={pick} disabled={busy} />
        {shots.length > 0 && (
          <div className="row">
            <button className="grow" onClick={scan} disabled={busy}>Baca struk ({shots.length} foto)</button>
            <button onClick={() => setShots([])} disabled={busy}>Hapus foto</button>
          </div>
        )}
        <small>{status}</small>
        {items.map((it, i) => (
          <div className="row" key={i}>
            <input className="grow" aria-label="Nama item" value={it.name} onChange={e => editItem(i, 'name', e.target.value)} />
            <input style={{ width: 56 }} aria-label="Qty" type="number" value={it.qty} onChange={e => editItem(i, 'qty', +e.target.value)} />
            <input className="num" aria-label="Harga total" type="number" value={it.total} onChange={e => editItem(i, 'total', +e.target.value)} />
            <button aria-label="Hapus" onClick={() => { setItems(items.filter((_, x) => x !== i)); setPicks({}); }}>×</button>
          </div>
        ))}
        <button onClick={() => setItems([...items, { name: 'Item', qty: 1, total: 0 }])}>Tambah item</button>
        {FIELDS.map(([key, label]) => (
          <label className="row" key={key}>
            <span className="grow">{label}</span>
            <input className="num" type="number" value={fees[key]} onChange={e => setFees({ ...fees, [key]: +e.target.value })} />
          </label>
        ))}
        <small className={bad ? 'warn' : ''}>
          Hitungan: {rp(sub + extra)}{bad ? `, selisih ${rp(diff)} dari struk. Cek lagi.` : ''}
        </small>
      </section>

      <section>
        <h2>2. Siapa aja?</h2>
        <div className="row">
          <input className="grow" placeholder="Nama" value={name} onChange={e => setName(e.target.value)} />
          <button onClick={addName}>Tambah</button>
        </div>
        <p>{people.join(', ')}</p>
      </section>

      <section>
        <h2>3. Centang punyamu</h2>
        {!people.length ? <small>Tambah nama dulu.</small> : (
          <select value={me} onChange={e => setMe(e.target.value)}>
            {people.map(p => <option key={p}>{p}</option>)}
          </select>
        )}
        {me && portions.map(p => (
          <label className="item" key={p.id}>
            <input type="checkbox" checked={!!picks[me]?.includes(p.id)} onChange={() => toggle(p.id)} />
            <span className="grow">{p.label}<br /><small>{takers(p.id).join(', ')}</small></span>
            <span>{rp(p.price)}</span>
          </label>
        ))}
      </section>

      <section>
        <h2>4. Bagikan</h2>
        <button onClick={share} disabled={!items.length || !people.length}>Bikin link</button>
        {link && <p style={{ wordBreak: 'break-all' }}>{link.startsWith('http') ? <a href={link}>{link}</a> : link}</p>}
      </section>
    </main>
  );
}
