'use client';
import { useEffect, useState } from 'react';
import Camera from './Camera';
import ThemeToggle from './ThemeToggle';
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
  const [copied, setCopied] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem('splitbill') || 'null');
      if (d) {
        setItems(d.items || []);
        setFees(d.fees || { tax: 0, service: 0, discount: 0, grand: 0 });
        setPeople(d.people || []);
        setPicks(d.picks || {});
        setMe(d.me || '');
      }
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return; // jangan timpa data lama sebelum selesai dimuat
    try { localStorage.setItem('splitbill', JSON.stringify({ items, fees, people, picks, me })); } catch {}
  }, [loaded, items, fees, people, picks, me]);

  const portions = items.flatMap((it, i) => Array.from({ length: it.qty }, (_, n) => ({
    id: `${i}-${n}`,
    label: it.name + (it.qty > 1 ? ` (${n + 1}/${it.qty})` : ''),
    price: it.total / it.qty,
    shared: !!it.shared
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
  const factor = sub ? 1 + extra / sub : 1;
  const owed = who => portions.reduce((s, p) =>
    picks[who]?.includes(p.id) ? s + p.price / takers(p.id).length : s, 0) * factor;
  const unclaimed = portions.reduce((s, p) => takers(p.id).length ? s : s + p.price, 0) * factor;

  async function copy() {
    const lines = people.map(p => `${p}: ${rp(owed(p))}`);
    if (unclaimed > 0) lines.push(`(Belum ada yang ambil: ${rp(unclaimed)})`);
    const text = ['Tagihan:', ...lines].join('\n');
    try { await navigator.clipboard.writeText(text); setCopied('Tersalin, tinggal paste ke grup.'); }
    catch { setCopied(text); }
  }

  function reset() {
    if (!confirm('Hapus semua data dan mulai dari awal?')) return;
    setItems([]); setPeople([]); setPicks({}); setMe(''); setLink(''); setCopied('');
    setFees({ tax: 0, service: 0, discount: 0, grand: 0 });
    setStatus('Atau isi manual di bawah.');
    try { localStorage.removeItem('splitbill'); } catch {}
  }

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

  function removePerson(n) {
    if (picks[n]?.length && !confirm(`Hapus ${n}? Centangan dia ikut kehapus.`)) return;
    const rest = people.filter(p => p !== n);
    const { [n]: _gone, ...keep } = picks;
    setPeople(rest);
    setPicks(keep);
    if (me === n) setMe(rest[0] || '');
    setLink('');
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
      <ThemeToggle />
      <header className="hero">
        <svg width="96" height="72" viewBox="0 0 96 72" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M24 6h48v58l-8-5-8 5-8-5-8 5-8-5-8 5z" />
          <path d="M34 20h28M34 30h28M34 40h16" />
          <circle cx="70" cy="40" r="4" stroke="var(--accent)" />
        </svg>
        <div><span className="tag">Split per item</span></div>
        <h1>Bayar sesuai pesananmu</h1>
        <p className="lead">Scan struk, centang menu masing-masing, tagihan langsung kehitung.</p>
      </header>

      <section>
        <h2>1. Struk</h2>
        <Camera onPhoto={f => addShots([f])} count={shots.length} disabled={busy} />
        <p>Atau pilih dari galeri (boleh banyak, urut dari atas struk):</p>
        <input type="file" accept="image/*" multiple onChange={pick} disabled={busy} />
        {shots.length > 0 && (
          <div className="row">
            <button className="grow primary" onClick={scan} disabled={busy}>Baca struk ({shots.length} foto)</button>
            <button onClick={() => setShots([])} disabled={busy}>Hapus foto</button>
          </div>
        )}
        <small>{status}</small>
        {items.map((it, i) => (
          <div className="row itemrow" key={i}>
            <input className="grow" aria-label="Nama item" value={it.name} onChange={e => editItem(i, 'name', e.target.value)} />
            <input style={{ width: 56 }} aria-label="Qty" type="number" value={it.qty} onChange={e => editItem(i, 'qty', +e.target.value)} />
            <input className="num" aria-label="Harga total" type="number" value={it.total} onChange={e => editItem(i, 'total', +e.target.value)} />
            <label><small><input type="checkbox" checked={!!it.shared} onChange={e => editItem(i, 'shared', e.target.checked)} /> Bareng</small></label>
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
          <button className="primary" onClick={addName}>Tambah</button>
        </div>
        <div className="chips">
          {people.map(p => (
            <span className="chip" key={p}>
              {p}
              <button aria-label={`Hapus ${p}`} onClick={() => removePerson(p)}>×</button>
            </span>
          ))}
        </div>
      </section>

      <section>
        <h2>3. Centang punyamu</h2>
        {!people.length ? <small>Tambah nama dulu.</small> : (
          <select value={me} onChange={e => setMe(e.target.value)}>
            {people.map(p => <option key={p}>{p}</option>)}
          </select>
        )}
        {me && <small>Item yang sudah diambil orang lain ke-disable. Kalau ternyata itu punyamu, pilih nama yang tadi centang dan uncheck dulu.</small>}
        {me && portions.map(p => {
          const who = takers(p.id);
          const mine = !!picks[me]?.includes(p.id);
          const taken = !p.shared && who.length > 0 && !mine;
          return (
            <label className="item" key={p.id} style={taken ? { opacity: 0.5 } : undefined}>
              <input type="checkbox" checked={mine} disabled={taken} onChange={() => toggle(p.id)} />
              <span className="grow">{p.label}<br /><small>{taken ? 'Diambil ' : ''}{who.join(', ')}</small></span>
              <span>{rp(p.price)}</span>
            </label>
          );
        })}
      </section>

      <section className="mint">
        <h2>4. Tagihan</h2>
        {people.map(p => (
          <div className="row" key={p}><span className="grow">{p}</span><strong>{rp(owed(p))}</strong></div>
        ))}
        {unclaimed > 0 && <div className="warn">Belum ada yang ambil: {rp(unclaimed)}</div>}
        <div className="row">
          <button className="grow primary" onClick={copy} disabled={!people.length}>Salin ringkasan</button>
          <button onClick={reset}>Mulai baru</button>
        </div>
        <small style={{ whiteSpace: 'pre-line' }}>{copied}</small>
      </section>

      <section>
        <h2>5. Bagikan (opsional)</h2>
        <button className="primary" onClick={share} disabled={!items.length || !people.length}>Bikin link</button>
        {link && <p style={{ wordBreak: 'break-all' }}>{link.startsWith('http') ? <a href={link}>{link}</a> : link}</p>}
      </section>
    </main>
  );
}
