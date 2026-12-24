export type LegalPageSlug =
  | 'tentang'
  | 'kebijakan-privasi'
  | 'disclaimer'
  | 'pedoman-media-siber'
  | 'syarat-ketentuan'
  | 'kontak';

export interface LegalPageSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPageContent {
  slug: LegalPageSlug;
  navLabel: string;
  title: string;
  description: string;
  updatedAt: string;
  sections: LegalPageSection[];
}

export const EDITORIAL_CONTACT_EMAIL = 'redaksi@termuwo.app';

export const LEGAL_PAGES: ReadonlyArray<LegalPageContent> = [
  {
    slug: 'tentang',
    navLabel: 'Tentang Kami',
    title: 'Tentang Redaksi TerMuWo News',
    description:
      'Profil portal berita TerMuWo News — rangkuman kabar pemerintahan & oposisi, hukum, ekonomi, pendidikan, seleksi resmi ASN/CPNS, cek fakta, dan arena permainan interaktif TerMuWo: Termul vs. Terwo.',
    updatedAt: '23 Desember 2026',
    sections: [
      {
        heading: 'Misi Editorial',
        paragraphs: [
          'TerMuWo News hadir sebagai portal berita ringan dan ruang hiburan interaktif yang menyajikan rangkuman dinamika politik pemerintahan & oposisi, hukum, ekonomi, pendidikan, seleksi resmi pemerintah (CPNS, PPPK, sekolah kedinasan, pendamping, fasilitator), cek fakta, serta game peramban gratis TerMuWo: Termul vs. Terwo.',
          'Seluruh artikel berita diringkas ulang secara akurat dan berimbang dengan bahasa yang mudah dipahami, tanpa mengubah konteks fakta dan selalu mencantumkan nama media serta judul berita sumber di bagian akhir artikel.',
        ],
      },
      {
        heading: 'Pemisahan Berita & Hiburan Game',
        paragraphs: [
          'Kami memisahkan secara tegas konten editorial dengan fitur permainan. Game TerMuWo: Termul vs. Terwo adalah karya hiburan satire fiktif untuk melepas penat, sedangkan rubrik berita merujuk pada peristiwa nyata dengan prinsip kehati-hatian dan cek fakta.',
        ],
      },
      {
        heading: 'Transparansi Pengelolaan',
        paragraphs: [
          'Situs ini dikelola secara independen dan didukung oleh penayangan iklan pihak ketiga agar seluruh artikel dan permainan tetap dapat diakses gratis tanpa biaya langganan maupun kewajiban login.',
        ],
      },
    ],
  },
  {
    slug: 'kebijakan-privasi',
    navLabel: 'Kebijakan Privasi',
    title: 'Kebijakan Privasi',
    description:
      'Penjelasan lengkap mengenai pengumpulan data, penggunaan cookie, penyimpanan lokal, analitik, serta penayangan iklan pihak ketiga (Adsterra & Google AdSense).',
    updatedAt: '22 Desember 2026',
    sections: [
      {
        heading: '1. Informasi yang Kami Simpan',
        paragraphs: [
          'Pengunjung dapat membaca berita dan bermain tanpa membuat akun. Jika Anda mengisi Nama Penjaga Kebun saat bermain, nama tampilan tersebut bersama skor dan capaian gelombang disimpan pada papan peringkat publik Cloud Firestore dan penyimpanan lokal peramban (localStorage).',
          'Kami tidak meminta alamat rumah, nomor KTP, kata sandi pengunjung, maupun data pembayaran.',
        ],
      },
      {
        heading: '2. Cookie & Teknologi Serupa',
        paragraphs: [
          'Situs ini menggunakan localStorage dan cookie dasar untuk mengingat preferensi permainan (seperti suara, opsi auto-panen, nama penjaga terakhir, serta status pemberitahuan privasi) agar pengalaman kunjungan berikutnya lebih nyaman.',
        ],
      },
      {
        heading: '3. Iklan Pihak Ketiga (Adsterra & Google AdSense)',
        paragraphs: [
          'Untuk menjaga layanan tetap gratis, kami bekerja sama dengan jaringan iklan pihak ketiga termasuk Adsterra dan, di masa mendatang, Google AdSense. Vendor pihak ketiga menggunakan cookie untuk menayangkan iklan berdasarkan kunjungan Anda ke situs ini atau situs lain di internet.',
          'Penggunaan cookie iklan memungkinkan Google dan mitra periklanannya menampilkan iklan yang lebih relevan. Anda dapat menonaktifkan iklan terpersonalisasi kapan saja melalui Setelan Iklan Google (adssettings.google.com) atau pengaturan privasi pada peramban Anda.',
        ],
        bullets: [
          'Setiap ruang sponsor dan iklan diberi label yang jelas ("Iklan" atau "Sponsor").',
          'Kami tidak pernah menyamarkan iklan sebagai isi berita maupun berita cek fakta.',
          'Anda dapat menghapus atau memblokir cookie melalui pengaturan browser; sebagian fitur preferensi lokal mungkin tidak tersimpan.',
        ],
      },
      {
        heading: '4. Analitik Kunjungan',
        paragraphs: [
          'Kami mencatat metrik kunjungan anonim secara agregat (misalnya jenis perangkat, durasi kunjungan, zona waktu/wilayah umum dari header jaringan, dan interaksi permainan) untuk meningkatkan kualitas konten dan performa situs tanpa mengidentifikasi identitas pribadi Anda.',
        ],
      },
      {
        heading: '5. Hak Pengunjung & Penghapusan Data',
        paragraphs: [
          'Jika Anda ingin meminta penghapusan nama tampilan pada papan peringkat atau memiliki pertanyaan terkait kebijakan privasi ini, saluran kontak resmi redaksi akan segera dicantumkan setelah domain resmi portal aktif.',
        ],
      },
    ],
  },
  {
    slug: 'disclaimer',
    navLabel: 'Disclaimer',
    title: 'Disclaimer & Sanggahan',
    description:
      'Sanggahan resmi terkait akurasi rangkuman berita, atribusi sumber asli, konten hiburan satire game TerMuWo, dan tanggung jawab tautan eksternal.',
    updatedAt: '22 Desember 2026',
    sections: [
      {
        heading: '1. Informasi & Rangkuman Berita',
        paragraphs: [
          'Seluruh artikel pada rubrik Kabar dirangkum dan ditulis ulang dari pemberitaan media nasional terpercaya serta kanal resmi pemerintah (seperti Komdigi RI) dengan maksud memperluas informasi secara netral. Nama media dan judul berita sumber dicantumkan secara jelas pada bagian akhir setiap artikel.',
        ],
      },
      {
        heading: '2. Konten Game Bersifat Hiburan & Satire',
        paragraphs: [
          'Game TerMuWo: Termul vs. Terwo yang ditampilkan di bagian atas situs adalah karya parodi/satire ringan yang bersifat fiktif semata. Elemen visual, nama karakter, dan alur permainan tidak dimaksudkan sebagai kampanye politik, ujaran kebencian, maupun representasi resmi tokoh, institusi, atau partai politik mana pun.',
        ],
      },
      {
        heading: '3. Netralitas Politik',
        paragraphs: [
          'Portal ini tidak berafiliasi dengan partai politik, tim kampanye, organisasi relawan, maupun lembaga pemerintahan mana pun. Seluruh liputan yang merujuk dinamika tokoh publik disajikan secara berimbang dan proporsional.',
        ],
      },
      {
        heading: '4. Tautan Eksternal & Iklan',
        paragraphs: [
          'Beberapa halaman memuat tautan ke situs eksternal (sumber berita asli) serta tautan sponsor/iklan. Kami tidak memiliki kendali atas isi, kebijakan privasi, atau ketersediaan situs eksternal tersebut. Klik pada iklan maupun tautan pihak ketiga sepenuhnya menjadi tanggung jawab pengunjung.',
        ],
      },
    ],
  },
  {
    slug: 'pedoman-media-siber',
    navLabel: 'Pedoman Media',
    title: 'Pedoman Pemberitaan & Koreksi',
    description:
      'Standar penulisan ulang berita, verifikasi cek fakta, hak jawab, serta mekanisme koreksi artikel di portal TerMuWo.',
    updatedAt: '22 Desember 2026',
    sections: [
      {
        heading: '1. Prinsip Verifikasi & Atribusi',
        paragraphs: [
          'Setiap rangkuman berita wajib didasarkan pada minimal satu sumber kredibel yang dapat diverifikasi dengan mencantumkan nama media serta judul berita aslinya di bagian akhir artikel. Kami menolak penyalinan mentah berita berhak cipta, fabrikasi kutipan, maupun judul sensasional yang menyesatkan.',
        ],
      },
      {
        heading: '2. Koreksi & Hak Jawab',
        paragraphs: [
          'Apabila ditemukan kekeliruan data, perubahan informasi terbaru dari sumber asli, atau keberatan dari pihak terkait, kami membuka mekanisme koreksi dan hak jawab terbuka. Alamat email resmi redaksi untuk pengiriman koreksi akan segera diumumkan setelah domain resmi portal ditetapkan.',
          'Setiap koreksi yang tervalidasi akan segera diperbarui pada teks artikel disertai keterangan waktu pembaruan.',
        ],
      },
      {
        heading: '3. Etika Ilustrasi',
        paragraphs: [
          'Gambar sampul artikel menggunakan ilustrasi editorial orisinal yang telah dioptimalkan ke format ringan WebP. Kami tidak menggunakan gambar rekayasa wajah tokoh nyata (deepfake) untuk menyesatkan pembaca.',
        ],
      },
    ],
  },
  {
    slug: 'syarat-ketentuan',
    navLabel: 'Syarat & Ketentuan',
    title: 'Syarat & Ketentuan Penggunaan',
    description:
      'Ketentuan penggunaan situs berita dan layanan game interaktif TerMuWo: Termul vs. Terwo.',
    updatedAt: '22 Desember 2026',
    sections: [
      {
        heading: '1. Penggunaan Wajar',
        paragraphs: [
          'Dengan mengakses portal TerMuWo, Anda setuju untuk menggunakan situs ini secara wajar, tidak mengganggu ketersediaan server, tidak memanipulasi skor papan peringkat secara otomatis (bot/skrip), dan tidak menggunakan nama penjaga yang mengandung unsur penghinaan, SARA, atau promosi ilegal.',
        ],
      },
      {
        heading: '2. Hak Kekayaan Intelektual',
        paragraphs: [
          'Desain antarmuka, ilustrasi sampul editorial, kode permainan, dan ringkasan orisinal merupakan hak cipta pengelola TerMuWo. Hak cipta materi pemberitaan asli tetap menjadi milik masing-masing media sumber yang judul serta namanya tercantum di bagian akhir setiap artikel.',
        ],
      },
      {
        heading: '3. Perubahan Layanan',
        paragraphs: [
          'Pengelola berhak memperbarui fitur permainan, konten artikel, ketentuan penggunaan, serta penempatan iklan sewaktu-waktu tanpa pemberitahuan sebelumnya guna menjaga kualitas dan keberlanjutan layanan.',
        ],
      },
    ],
  },
  {
    slug: 'kontak',
    navLabel: 'Kontak',
    title: 'Kontak & Redaksi',
    description:
      'Saluran resmi pengelola TerMuWo untuk pertanyaan umum, koreksi berita, hak jawab, kerja sama iklan, atau permintaan penghapusan data.',
    updatedAt: '22 Desember 2026',
    sections: [
      {
        heading: 'Saluran Kontak Resmi',
        paragraphs: [
          'Alamat email resmi pengelola portal dan redaksi saat ini belum ditampilkan karena proses penetapan domain resmi masih berlangsung. Halaman ini akan diperbarui segera setelah alamat resmi siap menerima pesan.',
        ],
        bullets: [
          'Koreksi berita & hak jawab (sertakan tautan artikel dan rujukan resmi).',
          'Kerja sama iklan, sponsor, atau penawaran konten.',
          'Laporan kendala teknis permainan atau permintaan penghapusan nama di papan peringkat.',
        ],
      },
      {
        heading: 'Waktu Tanggapan',
        paragraphs: [
          'Setelah saluran resmi aktif, setiap pesan yang masuk akan ditinjau secara berkala pada hari kerja (WIB).',
        ],
      },
    ],
  },
];

export const LEGAL_PAGE_MAP: Record<LegalPageSlug, LegalPageContent> = LEGAL_PAGES.reduce(
  (acc, page) => {
    acc[page.slug] = page;
    return acc;
  },
  {} as Record<LegalPageSlug, LegalPageContent>
);

export function parseLegalSlugFromPath(pathname: string | null | undefined): LegalPageSlug | null {
  if (!pathname || typeof pathname !== 'string') return null;
  const normalized = pathname.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  if (
    normalized === 'tentang' ||
    normalized === 'kebijakan-privasi' ||
    normalized === 'disclaimer' ||
    normalized === 'pedoman-media-siber' ||
    normalized === 'syarat-ketentuan' ||
    normalized === 'kontak'
  ) {
    return normalized;
  }
  return null;
}

export function buildLegalPagePath(slug: LegalPageSlug): string {
  return `/${slug}`;
}
