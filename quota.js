// Gratisfrågor per användare. Räknar per månad och har en nödbroms per dygn för alla gratiskonton.
// Sparas i en fil (DATA_DIR/quota.json). Utan en Railway-volym nollställs filen vid varje ny version.
const fs = require('fs');
const path = require('path');

function create({ dir, monthly, globalDaily, now = () => new Date() }) {
  const file = path.join(dir, 'quota.json');
  let data = { users: {}, day: { d: '', n: 0 } };
  try { data = Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) {}
  const month = () => now().toISOString().slice(0, 7);
  const day = () => now().toISOString().slice(0, 10);
  // Släng tidigare månader
  Object.keys(data.users).forEach(k => { if (data.users[k].m !== month()) delete data.users[k]; });

  let timer = null;
  function save() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file + '.tmp', JSON.stringify(data));
        fs.renameSync(file + '.tmp', file);
      } catch (e) { console.error('[kvot] kunde inte spara:', e.message); }
    }, 1000);
    if (timer.unref) timer.unref();
  }
  function entry(email) {
    const m = month();
    let u = data.users[email];
    if (!u || u.m !== m) { u = { m, n: 0 }; data.users[email] = u; }
    return u;
  }
  function status(email) {
    const u = entry(email);
    return { used: u.n, limit: monthly, left: Math.max(0, monthly - u.n) };
  }
  // Tar en fråga i förskott. { ok: true } eller { ok: false, reason: 'user' | 'global' }
  function reserve(email) {
    const u = entry(email);
    if (u.n >= monthly) return { ok: false, reason: 'user' };
    const d = day();
    if (data.day.d !== d) data.day = { d, n: 0 };
    if (data.day.n >= globalDaily) return { ok: false, reason: 'global' };
    u.n++; data.day.n++; save();
    return { ok: true };
  }
  function refund(email) {
    const u = entry(email);
    if (u.n > 0) u.n--;
    if (data.day.n > 0) data.day.n--;
    save();
  }
  return { status, reserve, refund };
}
module.exports = { create };
