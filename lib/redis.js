// Upstash Redis lewat REST, cuma dipakai di server
export async function redis(...cmd) {
  const res = await fetch(process.env.UPSTASH_REDIS_REST_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
    body: JSON.stringify(cmd),
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('Database error');
  return (await res.json()).result;
}
export const TTL = 60 * 60 * 24 * 7; // data dihapus setelah 7 hari
