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

  async function share() {
    const res = await fetch('/api/bill', { method: 'POST', body: JSON.stringify({ items, fees, people }) });
    const out = await res.json().catch(() => ({ error: 'Cek setting database' }));
    setLink(res.ok ? `${location.origin}/b/${out.id}` : out.error);
  }

  const sub = items.reduce((s, it) => s + it.total, 0);
  const extra = fees.tax + fees.service - Math.abs(fees.discount);
  const diff = fees.grand - (sub + extra);
  const bad = fees.grand && Math.abs(diff) > 500;
  function editItem(i, key, value) {
    if (key === 'qty') { value = Math.min(99, Math.max(1, Math.round(value))); }
    setItems(items.map((it, x) => x === i ? { ...it, [key]: value } : it));
  }

  function addName() {
    const n = name.trim();
    if (!n || people.includes(n)) return;
    setPeople([...people, n]);
    setName('');
  }

  function pick(e) {
    const file = e.target.files[0];
    e.target.value = '';
    scan(file);
  }

  async function scan(file) {
    if (!file) return;
    setBusy(true);
    setStatus('Lagi baca struk…');
    try {
      const body = new FormData();
      body.append('struk', await shrink(file), 'struk.jpg');
      const res = await fetch('/api/scan', { method: 'POST', body });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      setItems(out.items.map(it => ({
        name: String(it.name),
        qty: Math.min(99, Math.max(1, Math.round(it.qty) || 1)),
        total: Number(it.total) || 0
      })));
      setFees({ tax: out.tax || 0, service: out.service || 0, discount: out.discount || 0, grand: out.grand_total || 0 });
      setStatus('Beres. Cek hasilnya sebelum lanjut.');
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
        <Camera onPhoto={scan} disabled={busy} />
        <p>Atau pilih dari galeri:</p>
        <input type="file" accept="image/*" onChange={pick} disabled={busy} />
        <small>{status}</small>
        {items.map((it, i) => (
          <div className="row" key={i}>
            <input className="grow" aria-label="Nama item" value={it.name} onChange={e => editItem(i, 'name', e.target.value)} />
            <input style={{ width: 56 }} aria-label="Qty" type="number" value={it.qty} onChange={e => editItem(i, 'qty', +e.target.value)} />
            <input className="num" aria-label="Harga total" type="number" value={it.total} onChange={e => editItem(i, 'total', +e.target.value)} />
            <button aria-label="Hapus" onClick={() => { setItems(items.filter((_, x) => x !== i)); }}>×</button>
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
        <h2>3. Bagikan</h2>
        <button onClick={share} disabled={!items.length || !people.length}>Bikin link</button>
        {link && <p style={{ wordBreak: 'break-all' }}><a href={link}>{link}</a></p>}
      </section>
    </main>
  );
}
