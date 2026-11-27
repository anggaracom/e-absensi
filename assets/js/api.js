const S = sessionStorage;
async function api(action, data = {}) {
  // Tanpa header Content-Type agar tidak memicu preflight CORS di Apps Script
  const r = await fetch(API_URL, {method: 'POST', body: JSON.stringify(Object.assign({action, token: S.token}, data))});
  const j = await r.json();
  if (!j.ok) { if (j.msg === 'Sesi berakhir') { S.clear(); location.href = BASE + 'login.html'; } throw new Error(j.msg); }
  return j.data;
}
function guard(role) { if (S.role !== role) location.href = BASE + 'login.html'; }
function logout() { S.clear(); location.href = BASE + 'login.html'; }
const fail = e => Swal.fire('Gagal', e.message, 'error');
