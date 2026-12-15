// Server error messages stay English in the API (backward compatible). The client maps the known ones
// to the current language here, before they reach the UI. Unknown messages are shown unchanged.
import type { Lang } from './index'

// Field names the server puts into validation messages (server/db.mjs, server/auth.mjs).
const FIELDS_ID: Record<string, string> = {
  PIN: 'PIN',
  'New PIN': 'PIN baru',
  'current PIN': 'PIN saat ini',
  Name: 'Nama',
  Plate: 'Pelat nomor',
  Year: 'Tahun',
  Type: 'Jenis',
  Powertrain: 'Penggerak',
  'Purchase price': 'Harga beli',
  Date: 'Tanggal',
  Vehicle: 'Kendaraan',
  Category: 'Kategori',
  Description: 'Keterangan',
  Odometer: 'Odometer',
  Amount: 'Jumlah',
  Id: 'ID',
}

const RECORDS_ID: Record<string, string> = { Vehicle: 'Kendaraan', Expense: 'Pengeluaran' }

const field = (f: string) => {
  const s = FIELDS_ID[f] ?? f
  return s.charAt(0).toUpperCase() + s.slice(1)
}

type Rule = [string | RegExp, string | ((m: RegExpExecArray) => string)]

const RULES_ID: Rule[] = [
  ['Request too large', 'Permintaan terlalu besar'],
  ['Invalid JSON', 'Data tidak valid'],
  ['Not found', 'Tidak ditemukan'],
  ['API is reloading, try again', 'API sedang dimuat ulang, coba lagi'],
  ['Type must be car or motorcycle', 'Jenis harus mobil atau motor'],
  [/^Powertrain must be one of (.+)$/, (m) => `Penggerak harus salah satu dari ${m[1]}`],
  ['Date must be YYYY-MM-DD', 'Tanggal harus berformat YYYY-MM-DD'],
  ['Vehicle not found', 'Kendaraan tidak ditemukan'],
  ['Vehicle does not exist', 'Kendaraan tidak ada'],
  ['Expense not found', 'Pengeluaran tidak ditemukan'],
  ['This file is not a Garasi backup.', 'File ini bukan cadangan Garasi.'],
  [/^(Vehicle|Expense) (\d+) in the backup is not valid\.$/, (m) => `${RECORDS_ID[m[1]]} ke-${m[2]} di cadangan tidak valid.`],
  [/^(Vehicle|Expense) (\d+) in the backup: (.+)$/s, (m) => `${RECORDS_ID[m[1]]} ke-${m[2]} di cadangan: ${serverMessage(m[3], 'id')}`],
  ['Id is used more than once', 'ID dipakai lebih dari sekali'],
  [/^(.+) must be text$/, (m) => `${field(m[1])} harus berupa teks`],
  [/^(.+) is required$/, (m) => `${field(m[1])} wajib diisi`],
  [/^(.+) is too long$/, (m) => `${field(m[1])} terlalu panjang`],
  [/^(.+) must be a number between (\d+) and (\d+)$/, (m) => `${field(m[1])} harus berupa angka antara ${m[2]} dan ${m[3]}`],
  [/^(.+) must be exactly (\d+) digits$/, (m) => `${field(m[1])} harus tepat ${m[2]} digit`],
  [/^(.+) can't be the same digit repeated$/, (m) => `${field(m[1])} tidak boleh berupa satu digit yang diulang`],
  [/^(.+) can't be a simple sequence like 123456$/, (m) => `${field(m[1])} tidak boleh berupa urutan sederhana seperti 123456`],
  ['Locked. Enter your PIN.', 'Terkunci. Masukkan PIN Anda.'],
  [/^Too many wrong attempts\. Try again in (\d+)s\.$/, (m) => `Terlalu banyak percobaan salah. Coba lagi dalam ${m[1]} detik.`],
  [/^Wrong (.+)\. Locked for (\d+)s\.$/, (m) => `${field(m[1])} salah. Dikunci selama ${m[2]} detik.`],
  [/^Wrong (.+)\. (\d+) attempts? left before a timed lockout\.$/, (m) => `${field(m[1])} salah. Sisa ${m[2]} percobaan sebelum dikunci sementara.`],
  ['A PIN is already set', 'PIN sudah dibuat'],
  ['No PIN has been set up yet', 'PIN belum dibuat'],
  ['New PIN must be different from the current PIN', 'PIN baru harus berbeda dari PIN saat ini'],
  ['Invalid auto-lock time', 'Waktu kunci otomatis tidak valid'],
  [/^Database error: (.*)$/s, (m) => `Kesalahan database: ${m[1]}`],
]

/** Maps a known English server message to `lang`; anything else is returned as is. */
export function serverMessage(msg: string, lang: Lang): string {
  if (lang === 'en') return msg
  for (const [pattern, out] of RULES_ID) {
    if (typeof pattern === 'string') {
      if (pattern === msg) return out as string
      continue
    }
    const m = pattern.exec(msg)
    if (m) return typeof out === 'function' ? out(m) : out
  }
  return msg
}
