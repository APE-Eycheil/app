// ═══════════════════════════════════════════════════════════════════════════════
// UTILS — fonctions pures partagées
// ═══════════════════════════════════════════════════════════════════════════════
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── Dates « AAAA-MM-JJ » : découpées à la main, jamais new Date('AAAA-MM-JJ') ni toISOString() (fuseau) ───
const SHORT_WEEKDAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// Jours depuis 1970 (UTC : pas de décalage d'heure d'été)
function dateToDayNumber(date) {
  const [year, month, day] = date.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86400000);
}

function dayNumberToDate(dayNumber) {
  const d = new Date(dayNumber * 86400000);
  return [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, '0'), String(d.getUTCDate()).padStart(2, '0')].join('-');
}

function addDays(date, days) {
  return dayNumberToDate(dateToDayNumber(date) + days);
}

// Date du jour, heure locale
function todayString() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

// Décalage de `date` par rapport au jour J : -3 = trois jours avant
function dayOffset(date, eventDate) {
  return dateToDayNumber(date) - dateToDayNumber(eventDate);
}

// -3 → « J-3 », 0 → « J », 1 → « J+1 »
function formatOffset(offset) {
  return offset === 0 ? 'J' : `J${offset > 0 ? '+' : '-'}${Math.abs(offset)}`;
}

// « 2026-12-08 » → « mar. 8 déc. »
function formatShortDate(date) {
  const weekday = new Date(dateToDayNumber(date) * 86400000).getUTCDay();
  const [, month, day] = date.split('-').map(Number);
  return `${SHORT_WEEKDAYS[weekday]} ${day} ${SHORT_MONTHS[month - 1]}`;
}

// Tâche non faite dont l'échéance est passée
function isOverdue(item) {
  return !item.done && Boolean(item.due_date) && item.due_date < todayString();
}

// Compte à rebours jusqu'à l'événement : « Jour J », « Dans 93 jours », « Il y a 2 jours »
function formatCountdown(eventDate, today = todayString()) {
  const days = dayOffset(eventDate, today);
  const count = Math.abs(days);
  const unit = count > 1 ? 'jours' : 'jour';
  return days === 0 ? 'Jour J' : days > 0 ? `Dans ${count} ${unit}` : `Il y a ${count} ${unit}`;
}
