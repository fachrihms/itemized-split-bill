'use client';
import { useEffect, useRef, useState } from 'react';

export default function Camera({ onPhoto, count = 0, disabled }) {
  const [stream, setStream] = useState(null);
  const video = useRef(null);
  const fallback = useRef(null);

  useEffect(() => {
    if (!stream) return;
    video.current.srcObject = stream;
    return () => stream.getTracks().forEach(t => t.stop()); // matiin kamera
  }, [stream]);

  async function open() {
    try {
      setStream(await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      }));
    } catch {
      // izin ditolak atau bukan HTTPS: pakai kamera bawaan HP
      fallback.current.click();
    }
  }

  function snap() {
    const v = video.current;
    if (!v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d').drawImage(v, 0, 0);
    canvas.toBlob(blob => onPhoto(blob), 'image/jpeg', 0.9); // kamera tetap nyala buat foto berikutnya
  }

  return (
    <div>
      <input ref={fallback} type="file" accept="image/*" capture="environment" hidden
        onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) onPhoto(f); }} />
      {stream ? (
        <>
          <video ref={video} autoPlay playsInline muted style={{ width: '100%' }} />
          <div className="row">
            <button className="grow primary" onClick={snap}>Ambil foto ({count})</button>
            <button onClick={() => setStream(null)}>Selesai</button>
          </div>
        </>
      ) : (
        <button className="primary" onClick={open} disabled={disabled}>Buka kamera</button>
      )}
    </div>
  );
}
