import fs from 'node:fs';
import path from 'node:path';

const ASSET_VER = '20261202_0840';
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbw-0Y0IM-uR326H4bkWAvbQ179Q5NrfgJT8ihOf8lY7C_joVwrT136fPRjRqu8U9jhU/exec';

function escapeHtmlBuild(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function generateSlugBuild(item) {
  if (!item) return '';
  const rawName = String(item.nama || item.nama_resmi || '').toLowerCase();
  const baseName = rawName.replace(/^(pondok\s+pesantren|pesantren|ponpes|pp\.|pp)\s+/i, '');
  const slug = baseName
    .trim()
    .replace(/['"’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return slug || (item.kode_pesantren ? String(item.kode_pesantren).toLowerCase() : String(item.id || ''));
}

async function fetchLiveBuildData(actionName) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${GAS_API_URL}?action=${actionName}`, {
      signal: controller.signal,
      redirect: 'follow'
    });
    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.data) && json.data.length > 0) {
        return json.data;
      }
    }
  } catch (e) {
    // Fallback ke data lokal bila offline
  } finally {
    clearTimeout(timeout);
  }
  return null;
}

const [livePesantrenRaw, liveBeritaRaw] = await Promise.all([
  fetchLiveBuildData('GET_ALL_PESANTREN'),
  fetchLiveBuildData('GET_BERITA')
]);

const LIVE_PESANTREN_LIST = Array.isArray(livePesantrenRaw)
  ? livePesantrenRaw.filter((p) => {
      if (!p) return false;
      const pub = String(p.status_publikasi || p.visibilitas || 'public').toLowerCase().trim();
      return pub !== 'private' && pub !== 'draft';
    })
  : [];

const LIVE_BERITA_LIST = Array.isArray(liveBeritaRaw)
  ? liveBeritaRaw.filter((b) => {
      if (!b || !b.slug) return false;
      const st = String(b.status || 'published').toLowerCase().trim();
      return st === 'published' || st === 'publish' || st === 'aktif';
    })
  : [];

const headAssets = fs.readFileSync('src/partials/head-assets.html', 'utf8').replaceAll('{{ASSET_VER}}', ASSET_VER);
const navbar = fs.readFileSync('src/partials/navbar.html', 'utf8');
const footer = fs.readFileSync('src/partials/footer.html', 'utf8');
const modals = fs.readFileSync('src/partials/modals.html', 'utf8');

const PAGES_CONFIG = [
  {
    outFile: 'index.html',
    srcFile: 'src/pages/beranda.html',
    urlPath: '/',
    title: 'RMINU Demak — PC RMI NU Kabupaten Demak | Portal Resmi Pesantren',
    description: 'Portal resmi RMINU Demak (PC RMI NU Kabupaten Demak). Pangkalan Satu Data & Peta Geospasial Pondok Pesantren, Madrasah Diniyah, dan TPQ se-Kabupaten Demak.',
    ogTitle: 'RMINU Demak — PC RMI NU Kabupaten Demak | Portal Resmi Pesantren',
    ogDescription: 'Portal resmi RMINU Demak (PC RMI NU Kabupaten Demak). Pangkalan Satu Data & Peta Geospasial Pondok Pesantren, Madrasah Diniyah, dan TPQ se-Kabupaten Demak.',
    preloadHero: true,
    useLeaflet: true,
    scripts: ['core-utils.js', 'gis-map.js', 'berita.js']
  },
  {
    outFile: 'profil.html',
    srcFile: 'src/pages/profil.html',
    urlPath: '/profil',
    title: 'Profil & Organogram — RMINU Demak | PC RMI NU Kabupaten Demak',
    description: 'Profil resmi, sejarah khidmat, susunan pengurus harian, dan struktur organogram PC RMI NU Kabupaten Demak (RMINU Demak) masa khidmat 2023–2028.',
    ogTitle: 'Profil & Organogram — RMINU Demak | PC RMI NU Kabupaten Demak',
    ogDescription: 'Profil resmi, sejarah khidmat, susunan pengurus harian, dan struktur kepengurusan PC RMI NU Kabupaten Demak (RMINU Demak).',
    preloadHero: false,
    useLeaflet: false,
    scripts: ['core-utils.js', 'profil-organogram.js']
  },
  {
    outFile: 'direktori.html',
    srcFile: 'src/pages/direktori.html',
    urlPath: '/direktori',
    title: 'Direktori & Peta Lembaga — RMINU Demak | PC RMI NU Kabupaten Demak',
    description: 'Pangkalan Satu Data dan Peta Geospasial Agregat Pondok Pesantren, Madrasah Diniyah, dan TPQ se-Kabupaten Demak terverifikasi RMINU Demak.',
    ogTitle: 'Direktori & Peta Lembaga — RMINU Demak | PC RMI NU Kabupaten Demak',
    ogDescription: 'Pangkalan Satu Data dan Peta Geospasial Agregat Pondok Pesantren, Madrasah Diniyah, dan TPQ se-Kabupaten Demak terverifikasi RMINU Demak.',
    preloadHero: false,
    useLeaflet: true,
    h1Title: 'Direktori &amp; Peta Lembaga',
    subtitle: 'Pangkalan Satu Data terpadu Pondok Pesantren, Madin, dan TPQ se-Kabupaten Demak',
    activeTab: 'Semua',
    scripts: ['core-utils.js', 'gis-map.js', 'pesantren-direktori.js']
  },
  {
    outFile: 'pesantren.html',
    srcFile: 'src/pages/direktori.html',
    urlPath: '/pesantren',
    title: 'Direktori & Peta GIS Pesantren — RMINU Demak | PC RMI NU Demak',
    description: 'Pangkalan Satu Data dan Peta GIS 293+ Pondok Pesantren se-Kabupaten Demak tervalidasi PC RMI NU Demak (RMINU Demak). Cari pesantren salaf, tahfidz, dan terintegrasi.',
    ogTitle: 'Direktori & Peta GIS Pesantren — RMINU Demak | PC RMI NU Demak',
    ogDescription: 'Cari pangkalan data profil 293+ pondok pesantren salaf, tahfidz, dan terintegrasi di Kabupaten Demak bersama RMINU Demak.',
    preloadHero: false,
    useLeaflet: true,
    h1Title: 'Direktori &amp; Peta Pondok Pesantren Kabupaten Demak',
    subtitle: 'Database tervalidasi 293+ pondok pesantren salaf, tahfidz, dan terintegrasi se-Kabupaten Demak',
    activeTab: 'Pesantren',
    scripts: ['core-utils.js', 'gis-map.js', 'pesantren-direktori.js']
  },
  {
    outFile: 'madin.html',
    srcFile: 'src/pages/direktori.html',
    urlPath: '/madin',
    title: 'Direktori Madrasah Diniyah (Madin) — RMINU Demak | PC RMI NU',
    description: 'Pangkalan Data dan Pemetaan Madrasah Diniyah (Madin) di 14 kecamatan se-Kabupaten Demak tervalidasi PC RMI NU Demak (RMINU Demak).',
    ogTitle: 'Direktori Madrasah Diniyah (Madin) — RMINU Demak | PC RMI NU',
    ogDescription: 'Katalog pangkalan data Madrasah Diniyah di 14 kecamatan se-Kabupaten Demak tervalidasi PC RMI NU Demak (RMINU Demak).',
    preloadHero: false,
    useLeaflet: true,
    h1Title: 'Direktori &amp; Peta Madrasah Diniyah Kabupaten Demak',
    subtitle: 'Pangkalan data dan pemetaan Madrasah Diniyah (Madin) tervalidasi PC RMI NU Demak',
    activeTab: 'Madin',
    scripts: ['core-utils.js', 'gis-map.js', 'pesantren-direktori.js']
  },
  {
    outFile: 'tpq.html',
    srcFile: 'src/pages/direktori.html',
    urlPath: '/tpq',
    title: 'Direktori TPQ (Pendidikan Al-Qur\'an) — RMINU Demak | PC RMI NU',
    description: 'Pangkalan Data dan Pemetaan Taman Pendidikan Al-Qur\'an (TPQ) se-Kabupaten Demak tervalidasi PC RMI NU Demak (RMINU Demak).',
    ogTitle: 'Direktori TPQ (Pendidikan Al-Qur\'an) — RMINU Demak | PC RMI NU',
    ogDescription: 'Katalog pangkalan data Taman Pendidikan Al-Qur\'an (TPQ) di 14 kecamatan se-Kabupaten Demak tervalidasi PC RMI NU Demak (RMINU Demak).',
    preloadHero: false,
    useLeaflet: true,
    h1Title: 'Direktori &amp; Peta Taman Pendidikan Al-Qur\'an (TPQ) Demak',
    subtitle: 'Pangkalan data dan pemetaan Taman Pendidikan Al-Qur\'an (TPQ) se-Kabupaten Demak',
    activeTab: 'TPQ',
    scripts: ['core-utils.js', 'gis-map.js', 'pesantren-direktori.js']
  },
  {
    outFile: 'layanan.html',
    srcFile: 'src/pages/layanan.html',
    urlPath: '/layanan',
    title: 'Pusat Layanan & Program — RMINU Demak | PC RMI NU Demak',
    description: 'Katalog layanan pendampingan pesantren, advokasi, standarisasi pesantren ramah anak, dan fasilitasi izin operasional Kemenag dari RMINU Demak.',
    ogTitle: 'Pusat Layanan & Program — RMINU Demak | PC RMI NU Demak',
    ogDescription: 'Layanan resmi pendampingan kelembagaan pesantren, Madin, dan TPQ di Kabupaten Demak bersama RMINU Demak.',
    preloadHero: false,
    useLeaflet: false,
    scripts: ['core-utils.js']
  },
  {
    outFile: 'panduan.html',
    srcFile: 'src/pages/panduan.html',
    urlPath: '/panduan',
    title: 'Panduan Portal Satu Data — RMINU Demak | PC RMI NU Demak',
    description: 'Petunjuk resmi pendaftaran akun operator pesantren, login Email OTP tanpa password, serta panduan hak akses 7 peran ekosistem RMINU Demak.',
    ogTitle: 'Panduan Portal Satu Data — RMINU Demak | PC RMI NU Demak',
    ogDescription: 'Panduan resmi registrasi akun dan tata kelola Satu Data Pesantren PC RMI NU Kabupaten Demak.',
    preloadHero: false,
    useLeaflet: false,
    scripts: ['core-utils.js', 'panduan-sambang.js']
  },
  {
    outFile: 'sambang.html',
    srcFile: 'src/pages/sambang.html',
    urlPath: '/sambang',
    title: 'Sambang Pesantren PW-PC — RMINU Demak | PC RMI NU Demak',
    description: 'Agenda resmi Sambang Pesantren PW RMI NU Jawa Tengah bersama PC RMI NU Kabupaten Demak di PP. Futuhiyyah Mranggen: halaqah, konsolidasi, & registrasi.',
    ogTitle: 'Sambang Pesantren PW-PC — RMINU Demak | PC RMI NU Demak',
    ogDescription: 'Informasi lengkap agenda Sambang Pesantren PW RMI NU Jateng & PC RMI NU Demak di PP. Futuhiyyah Mranggen.',
    preloadHero: false,
    useLeaflet: false,
    scripts: ['core-utils.js', 'panduan-sambang.js']
  },
  {
    outFile: 'berita.html',
    srcFile: 'src/pages/berita.html',
    urlPath: '/berita',
    title: 'Warta & Kabar Berita — RMINU Demak | PC RMI NU Kabupaten Demak',
    description: 'Kumpulan warta berita terbaru, liputan kegiatan pesantren, informasi keagamaan, dan khazanah santri dari PC RMI NU Kabupaten Demak (RMINU Demak).',
    ogTitle: 'Warta & Kabar Berita — RMINU Demak | PC RMI NU Kabupaten Demak',
    ogDescription: 'Portal warta berita resmi dan khazanah intelektual pesantren PC RMI NU Kabupaten Demak (RMINU Demak).',
    preloadHero: false,
    useLeaflet: false,
    scripts: ['core-utils.js', 'berita.js']
  }
];

const FALLBACK_PESANTREN_LIST = [
  {
    nama: "ROUDLOTUL MUBAROKAH",
    slug: "roudlotul-mubarokah",
    kecamatan: "Karangawen",
    pengasuh: "Nyai Hj. Nasichatul Fuadah",
    santri: 55,
    kategori: "Salafiyah & Tahfidz",
    foto: "https://lh3.googleusercontent.com/d/139UgfvNclvKK2qokvKfF__6MIC4aaZlF"
  },
  {
    nama: "Pondok Pesantren Fathul Huda",
    slug: "fathul-huda",
    kecamatan: "Sayung",
    pengasuh: "K.H. Zainal Arifin Ma'shum",
    santri: 1170,
    kategori: "Salafiyah & Formal",
    foto: "https://lh3.googleusercontent.com/d/1a3ihmmj3mxIwwsci2kFLibHk9xusUT58"
  },
  {
    nama: "Pondok Pesantren Futuhiyyah",
    slug: "futuhiyyah",
    kecamatan: "Mranggen",
    pengasuh: "K.H. Sa'id Abdurrohim",
    santri: 4300,
    kategori: "Salafiyah Wathoniyah",
    foto: "https://lh3.googleusercontent.com/d/1NCvPdIz8-DUjz2dDCD5zLKYUA3n34agP"
  },
  {
    nama: "Pondok Pesantren Girikusumo",
    slug: "girikusumo",
    kecamatan: "Mranggen",
    pengasuh: "K.H. Munif Muhammad Zuhri",
    santri: 2000,
    kategori: "Thariqah & Turots",
    foto: "https://lh3.googleusercontent.com/d/1a3ihmmj3mxIwwsci2kFLibHk9xusUT58"
  },
  {
    nama: "Pondok Pesantren Asnawiyyah",
    slug: "asnawiyyah",
    kecamatan: "Kebonagung",
    pengasuh: "K.H. Asnawi Cholil",
    santri: 520,
    kategori: "Salafiyah & Tahfidz",
    foto: "https://lh3.googleusercontent.com/d/1mOekcQhUGD2eqHMy-8AmEua9BrJK-06Z"
  },
  {
    nama: "Pondok Pesantren Al-Hidayah",
    slug: "al-hidayah",
    kecamatan: "Demak Kota",
    pengasuh: "K.H. Ahmad Baidlowi Misbah",
    santri: 650,
    kategori: "Salafiyah & Modern",
    foto: "https://lh3.googleusercontent.com/d/1a3ihmmj3mxIwwsci2kFLibHk9xusUT58"
  },
  {
    nama: "Pondok Pesantren Bustanu Usysyaqil Qur'an",
    slug: "bustanu-usysyaqil-quran",
    kecamatan: "Demak Kota",
    pengasuh: "K.H. Harir Muhammad",
    santri: 800,
    kategori: "Tahfidzul Qur'an",
    foto: "https://lh3.googleusercontent.com/d/1X5qDLQmi-Rww2YmblrisP9VhYiIb2k7_"
  },
  {
    nama: "Pondok Pesantren Roudlotut Tholibin",
    slug: "roudlotut-tholibin",
    kecamatan: "Karangtengah",
    pengasuh: "K.H. Abdul Muhaimin",
    santri: 410,
    kategori: "Salafiyah & Turots",
    foto: "https://lh3.googleusercontent.com/d/17kYcDeiWR9QtzTTwjZE1r_xyCtnDLNET"
  },
  {
    nama: "Pondok Pesantren Sirojul Mukhlasin",
    slug: "sirojul-mukhlasin",
    kecamatan: "Guntur",
    pengasuh: "K.H. Ahmad Syafi'i",
    santri: 320,
    kategori: "Salafiyah",
    foto: "https://lh3.googleusercontent.com/d/1ArYG-wLb_WblviGQ8xTGCKaCjpcIs4tT"
  },
  {
    nama: "Pondok Pesantren Darul Huda",
    slug: "darul-huda",
    kecamatan: "Bonang",
    pengasuh: "K.H. Nur Hadi",
    santri: 290,
    kategori: "Salafiyah & Madin",
    foto: "https://lh3.googleusercontent.com/d/1a3ihmmj3mxIwwsci2kFLibHk9xusUT58"
  },
  {
    nama: "Pondok Pesantren Nurul Burhan",
    slug: "nurul-burhan",
    kecamatan: "Wedung",
    pengasuh: "K.H. Burhanuddin",
    santri: 360,
    kategori: "Salafiyah",
    foto: "https://lh3.googleusercontent.com/d/1NCvPdIz8-DUjz2dDCD5zLKYUA3n34agP"
  },
  {
    nama: "Pondok Pesantren Miftahul Ulum",
    slug: "miftahul-ulum",
    kecamatan: "Mijen",
    pengasuh: "K.H. Shodiq Hamzah",
    santri: 480,
    kategori: "Salafiyah & Formal",
    foto: "https://lh3.googleusercontent.com/d/17kYcDeiWR9QtzTTwjZE1r_xyCtnDLNET"
  }
];

const FALLBACK_BERITA_LIST = [
  {
    slug: "perkuat-pola-pengasuhan-dan-manajemen-rmi-siap-rilis-3-buku-panduan-pesantren-di-awal-2027",
    judul: "Perkuat Pola Pengasuhan dan Manajemen, RMI Siap Rilis 3 Buku Panduan Pesantren di Awal 2027",
    ringkasan: "RMI siap rilis 3 buku panduan tata kelola dan pola pengasuhan ramah santri dalam halaqah pimpinan pesantren se-Kabupaten Demak.",
    kategori: "Pengasuhan & Pendidikan",
    media: "Media Online",
    published: "26 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/1DWP7K-L4YPZZBGAdZ7DZROcaeot_lzJU"
  },
  {
    slug: "menyongsong-kebijakan-ditjen-pesantren-rmi-dorong-kemudahan-imb-dan-tata-kelola-pondok-yang-bermarwah",
    judul: "Menyongsong Kebijakan Ditjen Pesantren: RMI Dorong Kemudahan IMB dan Tata Kelola Pondok yang Bermarwah",
    ringkasan: "RMI dorong kemudahan regulasi IMB dan tata kelola pesantren berbadan hukum serta percepatan sertifikasi aset wakaf pondok.",
    kategori: "Hukum & Tata Kelola",
    media: "Media Online",
    published: "25 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/1Ni4-uJmQxdAj8k-LWNLlxcgsBOaHFm9k"
  },
  {
    slug: "rmi-pcnu-demak-genjot-digitalisasi-pesantren-dari-sistem-scan-barcode-hingga-direktori-online-di-rminudemak-org",
    judul: "RMI PCNU Demak Genjot Digitalisasi Pesantren: Dari Sistem Scan Barcode hingga Direktori Online di rminudemak.org",
    ringkasan: "RMI PCNU Demak genjot digitalisasi pesantren lewat sistem scan barcode dan pendataan ulang. Simak rencana peluncuran Direktori Pesantren & Madin di www.rminudemak.org.",
    kategori: "Pendidikan & Madin",
    media: "Media Online",
    published: "25 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/1FMmgwwtrDfEWFmysUIMfA_Sp2zHJI8en"
  },
  {
    slug: "rmi-pwnu-jateng-dan-pcnu-demak-gelar-sambang-pesantren",
    judul: "RMI PWNU Jateng dan PCNU Demak Gelar Sambang Pesantren: Sinergi Kebangsaan, Tata Kelola Hukum, dan Transformasi Digital Pesantren",
    ringkasan: "RMI PWNU Jateng dan PCNU Demak bersinergi perkuat ekosistem, sinergi digital, dan mitigasi dinamika pesantren.",
    kategori: "Warta Organisasi",
    media: "Media Online",
    published: "24 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/1hhcOX6cN4G89hP0d0Ap3_YNf4-uN1Xzl"
  },
  {
    slug: "jaga-marwah-pesantren-rminu-demak-perkuat-peran-bu-nyai",
    judul: "Jaga Marwah Pesantren, RMINU Demak Perkuat Peran Bu Nyai dalam Perlindungan Santri",
    ringkasan: "RMI NU Demak memperkuat peran Bu Nyai dan pengasuh pondok pesantren putri dalam menciptakan lingkungan asrama yang aman, ramah anak, serta mandiri secara ekonomi.",
    kategori: "Pesantren Ramah Anak",
    media: "Media Online",
    published: "23 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/19HayeLVWKBo-2Nf-1udr_qUop41nIkme"
  },
  {
    slug: "dorong-penguatan-peran-bu-nyai-ikhtiar-rmi-demak-wujudkan-pesantren-ramah-anak",
    judul: "Dorong Penguatan Peran Bu Nyai, Ikhtiar RMI Demak Wujudkan Pesantren Ramah Anak",
    ringkasan: "Pelatihan fasilitator pesantren ramah anak membekali para Bu Nyai instrumen pencegahan dan mitigasi kekerasan santri.",
    kategori: "Pesantren Ramah Anak",
    media: "Media Online",
    published: "22 Nov 2026",
    cover: "https://lh3.googleusercontent.com/d/1yhOTSVJJlbhdVVyIBbGwV8mMc0QtSfiU"
  }
];

function buildFallbackPesantrenHtml() {
  return FALLBACK_PESANTREN_LIST.map((item) => {
    return `
      <div class="bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col group relative">
        <div class="h-48 relative bg-slate-100 shrink-0 overflow-hidden">
          <img src="${item.foto}" alt="${item.nama}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
          <span class="absolute top-3 left-3 bg-emerald-800 text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md tracking-wide">Pesantren</span>
          <span class="absolute bottom-2.5 right-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/95 text-emerald-800 shadow-sm border border-emerald-200/70">
            <span class="material-symbols-outlined text-[12px] text-emerald-600">verified_user</span> Ramah Santri
          </span>
        </div>
        <div class="p-4 flex flex-col flex-grow">
          <h3 class="font-extrabold text-[15px] text-slate-900 mb-1 leading-snug line-clamp-1 group-hover:text-emerald-700 transition-colors">
            <a href="/pesantren/${encodeURIComponent(item.slug)}" class="text-inherit no-underline">${item.nama}</a>
          </h3>
          <p class="text-xs font-medium text-slate-500 flex items-center gap-1 mb-1">
            <span class="material-symbols-outlined text-[14px] text-emerald-600 shrink-0">location_on</span>
            <span class="truncate">Kec. ${item.kecamatan}, Kab. Demak</span>
          </p>
          <p class="text-[11px] text-slate-500 flex items-center gap-1 mb-3 truncate">
            <span class="material-symbols-outlined text-[14px] text-slate-400 shrink-0">person</span>
            <span class="truncate">Pengasuh: ${item.pengasuh}</span>
          </p>
          <div class="flex items-center gap-1.5 flex-wrap mb-4">
            <span class="text-[10px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">${item.kategori}</span>
            <span class="text-[10px] font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">${item.santri} Santri</span>
          </div>
          <div class="mt-auto pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
            <a href="/kecamatan/${encodeURIComponent(item.kecamatan.toLowerCase())}" class="px-2.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition-colors">
              <span class="material-symbols-outlined text-[14px] text-emerald-600">map</span>
              <span>Kecamatan</span>
            </a>
            <a href="/pesantren/${encodeURIComponent(item.slug)}" class="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-700 text-emerald-800 hover:text-white border border-emerald-200 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition-colors no-underline">
              <span class="material-symbols-outlined text-[14px]">visibility</span>
              <span>Detail Profil</span>
            </a>
          </div>
        </div>
      </div>`;
  }).join('\n');
}

function buildFallbackBeritaHtml() {
  return FALLBACK_BERITA_LIST.map((item) => {
    return `
      <div class="group flex flex-col sm:flex-row bg-white rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs hover:shadow-md transition-all duration-300">
        <div class="sm:w-2/5 h-48 sm:h-auto relative overflow-hidden flex-shrink-0 bg-slate-900">
          <img src="${item.cover}" alt="${item.judul}" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
        </div>
        <div class="sm:w-3/5 p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-center gap-2 mb-2">
              <span class="text-[#008444] text-[10px] font-bold uppercase tracking-wider">${item.kategori}</span>
              <span class="text-slate-300">•</span>
              <span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">${item.media}</span>
            </div>
            <h3 class="text-sm sm:text-base font-bold text-slate-900 mb-2 leading-snug group-hover:text-[#008444] transition-colors line-clamp-2">
              <a href="/berita/${encodeURIComponent(item.slug)}" class="text-inherit no-underline">${item.judul}</a>
            </h3>
            <p class="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">
              ${item.ringkasan}
            </p>
          </div>
          <div class="flex items-center justify-between text-[11px] font-medium text-slate-400 pt-2 border-t border-slate-100">
            <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[14px]">calendar_today</span> ${item.published}</span>
            <a href="/berita/${encodeURIComponent(item.slug)}" class="text-emerald-700 hover:text-emerald-900 font-bold text-xs flex items-center gap-1">
              <span>Baca Warta</span>
              <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
            </a>
          </div>
        </div>
      </div>`;
  }).join('\n');
}

function buildJsonLd(cfg) {
  const canonicalUrl = `https://rminudemak.org${cfg.urlPath}`;
  const graph = [
    {
      '@type': 'Organization',
      '@id': 'https://rminudemak.org/#organization',
      name: 'RMINU Demak',
      alternateName: [
        'RMI PCNU Demak',
        'PC RMI NU Demak',
        'PC RMI NU Kabupaten Demak',
        'RMI NU Demak',
        "PC Rabithah Ma'ahid Islamiyah Nahdlatul Ulama Kabupaten Demak"
      ],
      url: 'https://rminudemak.org/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://rminudemak.org/assets/img/logo_rmi.png'
      },
      description: 'Portal Resmi Satu Data & Sistem Informasi Geospasial Pondok Pesantren, Madrasah Diniyah, dan TPQ se-Kabupaten Demak di bawah naungan PC RMI NU Kabupaten Demak.',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Kabupaten Demak',
        addressRegion: 'Jawa Tengah',
        addressCountry: 'ID'
      },
      sameAs: ['https://www.instagram.com/rmidemak/']
    },
    {
      '@type': 'WebSite',
      '@id': 'https://rminudemak.org/#website',
      url: 'https://rminudemak.org/',
      name: 'RMINU Demak — PC RMI NU Kabupaten Demak',
      alternateName: ['RMI PCNU Demak', 'RMI NU Demak', 'PC RMI NU Demak'],
      inLanguage: 'id-ID',
      publisher: { '@id': 'https://rminudemak.org/#organization' }
    },
    {
      '@type': 'ImageObject',
      '@id': 'https://rminudemak.org/#primaryimage',
      url: 'https://rminudemak.org/assets/img/og_beranda_overview.jpg',
      contentUrl: 'https://rminudemak.org/assets/img/og_beranda_overview.jpg',
      width: 1200,
      height: 630,
      caption: 'Portal Resmi RMI PCNU Kabupaten Demak — Pusat Peradaban Santri Kota Wali'
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: cfg.title,
      description: cfg.description,
      isPartOf: { '@id': 'https://rminudemak.org/#website' },
      primaryImageOfPage: { '@id': 'https://rminudemak.org/#primaryimage' },
      inLanguage: 'id-ID'
    }
  ];

  if (cfg.urlPath !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://rminudemak.org/' },
        { '@type': 'ListItem', position: 2, name: cfg.title.split('—')[0].trim(), item: canonicalUrl }
      ]
    });
  }

  // Schema Tambahan Khusus Sambang Pesantren (Event)
  if (cfg.urlPath === '/sambang') {
    graph.push({
      '@type': 'Event',
      'name': 'Sambang Pesantren PW RMI NU Jawa Tengah & PC RMI NU Demak',
      'description': 'Agenda konsolidasi, penguatan tata kelola pesantren ramah santri, dan halaqah santri PW RMI NU Jateng bersama PC RMI NU Demak.',
      'startDate': '2026-11-20T08:00:00+07:00',
      'endDate': '2026-12-31T17:00:00+07:00',
      'eventStatus': 'https://schema.org/EventScheduled',
      'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
      'location': {
        '@type': 'Place',
        'name': 'Pondok Pesantren Se-Kabupaten Demak',
        'address': {
          '@type': 'PostalAddress',
          'addressLocality': 'Kabupaten Demak',
          'addressRegion': 'Jawa Tengah',
          'addressCountry': 'ID'
        }
      },
      'organizer': {
        '@id': 'https://rminudemak.org/#organization'
      }
    });
  }

  // Schema Tambahan Khusus Profil & Organogram (AboutPage)
  if (cfg.urlPath === '/profil') {
    graph.push({
      '@type': 'AboutPage',
      '@id': `${canonicalUrl}#about`,
      'mainEntity': {
        '@id': 'https://rminudemak.org/#organization'
      }
    });
  }

  // Schema Tambahan Khusus Beranda (FAQPage Entitas RMINU Demak)
  if (cfg.urlPath === '/') {
    graph.push({
      '@type': 'FAQPage',
      'mainEntity': [
        {
          '@type': 'Question',
          'name': 'Apa itu RMINU Demak dan apa tugas utamanya?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'RMINU Demak (PC RMI NU Kabupaten Demak) adalah lembaga resmi Nahdlatul Ulama Kabupaten Demak yang mewadahi dan mendampingi pondok pesantren, madrasah diniyah, dan TPQ dalam tata kelola kelembagaan, pendidikan salaf, perlindungan santri ramah anak, serta digitalisasi satu data.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Berapa jumlah pesantren dan lembaga yang terdata di RMINU Demak?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Pangkalan Satu Data RMINU Demak menghimpun lebih dari 293 Pondok Pesantren, 540+ Madrasah Diniyah (Madin), dan 850+ TPQ yang tersebar di 14 kecamatan se-Kabupaten Demak.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Di mana alamat Sekretariat resmi PC RMI NU Kabupaten Demak?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Sekretariat PC RMI NU Kabupaten Demak beralamat di Gedung PCNU Kabupaten Demak Lantai 2, Jl. Sultan Fatah No. 10, Demak Kota, Jawa Tengah, dengan email resmi info@rminudemak.or.id.'
          }
        }
      ]
    });
  }

  // Schema Tambahan Khusus Panduan (FAQPage)
  if (cfg.urlPath === '/panduan') {
    graph.push({
      '@type': 'FAQPage',
      'mainEntity': [
        {
          '@type': 'Question',
          'name': 'Bagaimana cara mendaftar akun operator pesantren di Portal RMI Demak?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Pengelola atau operator pondok pesantren dapat mendaftar mandiri melalui menu Portal Data, mengisi NSPP resmi, nama pesantren, dan nomor WhatsApp admin terverifikasi.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Apakah login akun portal RMI Demak membutuhkan password?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Tidak. Portal RMI Demak menggunakan autentikasi modern tanpa password (Passwordless OTP) yang dikirimkan secara instan dan aman ke email terdaftar.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Apa saja 7 peran pengelola yang ada di ekosistem RMI Demak?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': '7 peran mencakup Super Admin PC, Admin Cabang RMI, Operator MWC Kecamatan, Pimpinan Pondok Pesantren, Operator Data Pesantren, Admin Madin, dan Admin TPQ.'
          }
        }
      ]
    });
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c');
}

for (const cfg of PAGES_CONFIG) {
  const canonicalUrl = `https://rminudemak.org${cfg.urlPath}`;
  let pageContent = fs.readFileSync(cfg.srcFile, 'utf8');

  // Injeksi SSR Fallback Cards + Indeks Lengkap 293+ Pesantren untuk Halaman Direktori, Pesantren, Madin, dan TPQ
  if (['direktori.html', 'pesantren.html', 'madin.html', 'tpq.html'].includes(cfg.outFile)) {
    pageContent = pageContent.replace(
      /<div id="grid-pesantren"\s+class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-slideFadeIn"><\/div>/,
      `<div id="grid-pesantren"\n                    class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-slideFadeIn">\n${buildFallbackPesantrenHtml()}\n</div>`
    );

    if (['direktori.html', 'pesantren.html'].includes(cfg.outFile) && LIVE_PESANTREN_LIST.length > 0) {
      const seenSlugs = new Set();
      const indexLinksHtml = LIVE_PESANTREN_LIST.map((item) => {
        const slug = generateSlugBuild(item);
        if (!slug || seenSlugs.has(slug)) return '';
        seenSlugs.add(slug);
        const nama = escapeHtmlBuild(item.nama || item.nama_resmi || 'Pondok Pesantren');
        const kec = escapeHtmlBuild(item.kecamatan || 'Demak');
        return `<a href="/pesantren/${encodeURIComponent(slug)}" class="text-xs text-slate-700 hover:text-primary hover:underline truncate block py-1"><span class="font-semibold">${nama}</span> <span class="text-slate-400">(${kec})</span></a>`;
      }).filter(Boolean).join('\n                        ');

      const indexSectionHtml = `
                <section aria-label="Indeks Lengkap Pondok Pesantren Kabupaten Demak" class="mt-12 pt-8 border-t border-slate-200/80">
                    <details class="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs" open>
                        <summary class="text-sm sm:text-base font-extrabold text-slate-900 cursor-pointer flex items-center justify-between gap-2">
                            <span>Indeks Lengkap Pondok Pesantren Kabupaten Demak (${seenSlugs.size} Lembaga Tervalidasi)</span>
                            <span class="text-xs font-semibold text-primary">Lihat Semua &darr;</span>
                        </summary>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 mt-4 pt-4 border-t border-slate-100">
                        ${indexLinksHtml}
                        </div>
                    </details>
                </section>`;

      pageContent = pageContent.replace(
        '            </section>\n\n        </div>\n\n        <!-- ======================================================== -->\n        <!-- SUBPAGE DETAIL PESANTREN',
        `${indexSectionHtml}\n            </section>\n\n        </div>\n\n        <!-- ======================================================== -->\n        <!-- SUBPAGE DETAIL PESANTREN`
      );
    }

    if (cfg.h1Title) {
      pageContent = pageContent.replace(
        '<h1 class="text-3xl md:text-4xl font-extrabold text-on-surface tracking-tight mb-2">Direktori &amp; Peta Pondok Pesantren Kabupaten Demak</h1>',
        `<h1 class="text-3xl md:text-4xl font-extrabold text-on-surface tracking-tight mb-2">${cfg.h1Title}</h1>`
      );
    }

    if (cfg.subtitle) {
      pageContent = pageContent.replace(
        '<p class="text-sm text-on-surface-variant">Database tervalidasi pendidikan keagamaan\n                            se-Kabupaten Demak</p>',
        `<p class="text-sm text-on-surface-variant">${cfg.subtitle}</p>`
      );
    }

    if (cfg.activeTab === 'Pesantren') {
      pageContent = pageContent.replace('transform translate-x-0', 'transform translate-x-[100%]');
      pageContent = pageContent.replace(
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">Semua</button>',
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">Semua</button>'
      );
      pageContent = pageContent.replace(
        '<button id="btn-pesantren"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">Pesantren</button>',
        '<button id="btn-pesantren"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">Pesantren</button>'
      );
    } else if (cfg.activeTab === 'Madin') {
      pageContent = pageContent.replace('bg-primary rounded-full transition-all duration-500 ease-in-out shadow-md transform translate-x-0', 'bg-secondary rounded-full transition-all duration-500 ease-in-out shadow-md transform translate-x-[200%]');
      pageContent = pageContent.replace(
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">Semua</button>',
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">Semua</button>'
      );
      pageContent = pageContent.replace(
        '<button id="btn-madin"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">Madin</button>',
        '<button id="btn-madin"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">Madin</button>'
      );
    } else if (cfg.activeTab === 'TPQ') {
      pageContent = pageContent.replace('bg-primary rounded-full transition-all duration-500 ease-in-out shadow-md transform translate-x-0', 'bg-tertiary rounded-full transition-all duration-500 ease-in-out shadow-md transform translate-x-[300%]');
      pageContent = pageContent.replace(
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">Semua</button>',
        '<button id="btn-semua"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">Semua</button>'
      );
      pageContent = pageContent.replace(
        '<button id="btn-tpq"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-on-surface-variant transition-colors duration-300">TPQ</button>',
        '<button id="btn-tpq"\n                            class="relative z-10 w-1/4 py-2 md:py-2.5 text-xs md:text-sm font-bold text-white transition-colors duration-300">TPQ</button>'
      );
    }
  }

  // Injeksi SSR Berita (Live GAS atau Fallback) untuk Halaman Berita
  if (cfg.outFile === 'berita.html') {
    const beritaItems = LIVE_BERITA_LIST.length > 0
      ? LIVE_BERITA_LIST.map((b) => ({
          slug: String(b.slug || b.id).trim(),
          judul: b.judul || 'Warta RMINU Demak',
          ringkasan: b.ringkasan || b.isi_lengkap || 'Liputan kegiatan dan khazanah santri PC RMI NU Kabupaten Demak.',
          kategori: b.kategori || 'Warta Organisasi',
          media: b.media || 'Media RMINU Demak',
          published: b.published_at ? String(b.published_at).split('T')[0] : '2026',
          cover: (b.cover_image_url && String(b.cover_image_url).startsWith('http')) ? b.cover_image_url : 'https://rminudemak.org/assets/img/og_beranda_overview.jpg'
        }))
      : FALLBACK_BERITA_LIST;

    const beritaCardsHtml = beritaItems.map((item) => `
      <div class="group flex flex-col sm:flex-row bg-white rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs hover:shadow-md transition-all duration-300">
        <div class="sm:w-2/5 h-48 sm:h-auto relative overflow-hidden flex-shrink-0 bg-slate-900">
          <img src="${escapeHtmlBuild(item.cover)}" alt="${escapeHtmlBuild(item.judul)}" class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
        </div>
        <div class="sm:w-3/5 p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-center gap-2 mb-2">
              <span class="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[10px] font-bold rounded-full">${escapeHtmlBuild(item.kategori)}</span>
              <span class="text-[10px] text-slate-400 font-medium">${escapeHtmlBuild(item.published)}</span>
            </div>
            <h3 class="text-sm sm:text-base font-extrabold text-slate-900 leading-snug mb-2 group-hover:text-emerald-700 transition-colors">
              <a href="/berita/${encodeURIComponent(item.slug)}" class="text-inherit no-underline">${escapeHtmlBuild(item.judul)}</a>
            </h3>
            <p class="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-3">${escapeHtmlBuild(String(item.ringkasan).replace(/<[^>]+>/g, '').slice(0, 180))}</p>
          </div>
          <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-primary">
            <span>${escapeHtmlBuild(item.media)}</span>
            <a href="/berita/${encodeURIComponent(item.slug)}" class="hover:underline">Baca Selengkapnya &rarr;</a>
          </div>
        </div>
      </div>`).join('\n');

    pageContent = pageContent.replace(
      '<div id="berita-page-list" class="grid grid-cols-1 md:grid-cols-2 gap-6">',
      `<div id="berita-page-list" class="grid grid-cols-1 md:grid-cols-2 gap-6">\n${beritaCardsHtml}`
    );
    pageContent = pageContent.replace(
      '>17 Berita</span>',
      `>${beritaItems.length} Berita</span>`
    );
  }

  const leafletBlock = cfg.useLeaflet
    ? `    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" media="print" onload="this.media='all'" />
    <noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" /></noscript>
    <script defer src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>`
    : '';

  const preloadBlock = cfg.preloadHero
    ? `    <link rel="preload" as="image" href="/assets/img/hero_slide_1.webp" type="image/webp" fetchpriority="high" />\n`
    : '';

  const scriptTags = [
    ...cfg.scripts.map((s) => `    <script defer src="/assets/js/${s}?v=${ASSET_VER}"></script>`),
    `    <script defer src="/app.js?v=${ASSET_VER}"></script>`
  ].join('\n');

  const html = `<!DOCTYPE html>
<html class="scroll-smooth" lang="id">
<head>
    <meta charset="utf-8" />
    <meta content="width=device-width, initial-scale=1.0" name="viewport" />
    <title>${cfg.title}</title>
    <link rel="shortcut icon" href="/assets/img/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="96x96" href="/assets/img/favicon-96x96.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/assets/img/favicon-192x192.png" />
    <link rel="icon" type="image/png" sizes="256x256" href="/assets/img/logo_rmi.png" />
    <link rel="apple-touch-icon" sizes="192x192" href="/assets/img/favicon-192x192.png" />
    <link rel="manifest" href="/manifest.json" />
    <meta name="theme-color" content="#005c55" />
${preloadBlock}    <meta property="og:type" content="website" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:site_name" content="RMINU Demak — PC RMI NU Kabupaten Demak" />
    <meta property="og:title" content="${cfg.ogTitle}" />
    <meta property="og:description" content="${cfg.ogDescription}" />
    <meta property="og:image" content="https://rminudemak.org/assets/img/og_beranda_overview.jpg" />
    <meta property="og:image:secure_url" content="https://rminudemak.org/assets/img/og_beranda_overview.jpg" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonicalUrl}" />
    <meta name="twitter:title" content="${cfg.ogTitle}" />
    <meta name="twitter:description" content="${cfg.ogDescription}" />
    <meta name="twitter:image" content="https://rminudemak.org/assets/img/og_beranda_overview.jpg" />
    <meta name="description" content="${cfg.description}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${canonicalUrl}" />
    <script type="application/ld+json">
${buildJsonLd(cfg)}
    </script>
${headAssets}
${leafletBlock}
</head>
<body class="bg-background text-on-surface flex flex-col min-h-screen overflow-x-hidden">
${navbar}
<main class="flex-grow pt-[52px] md:pt-[64px]">
${pageContent}
</main>
${footer}
${scriptTags}
${modals}
</body>
</html>
`;

  fs.writeFileSync(cfg.outFile, html, 'utf8');
  console.log(`Built ${cfg.outFile} (${Buffer.byteLength(html, 'utf8')} bytes, scripts: ${cfg.scripts.length + 1})`);
}
