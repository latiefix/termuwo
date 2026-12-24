import type { ArticleRecord } from './articles';

/**
 * Kumpulan artikel kurasi yang WAJIB ditulis ulang secara penuh (bebas duplicate
 * content di Google & Bing), netral, serta akurat berdasarkan pemberitaan media
 * nasional terpercaya (>10 tahun) dan dokumen resmi pemerintah. Mengangkat isu
 * pemerintah & oposisi lintas kubu, hukum & KPK, ekonomi, pendidikan, ASN &
 * seleksi resmi, serta cek fakta. Atribusi sumber ditampilkan sebagai teks biasa
 * (judul berita asli + nama media) di akhir artikel tanpa backlink.
 */
export const CURATED_SEED_ARTICLES: ReadonlyArray<ArticleRecord> = [
  {
    slug: 'cpns-2026-diperpanjang-hingga-27-desember-bkn',
    title: 'Pendaftaran CPNS 2026 Diperpanjang hingga 27 Desember, Peluang Formasi Sepi Peminat',
    summary:
      'BKN resmi menambah masa pendaftaran seleksi CPNS 2026 selama enam hari sampai 27 Desember berdasarkan Surat Kepala BKN Nomor 9002/B-KS.04.01/SD/K/2026.',
    body: `Badan Kepegawaian Negara (BKN) bersama Panitia Seleksi Nasional (Panselnas) mengambil keputusan memperpanjang tenggat pendaftaran Calon Pegawai Negeri Sipil (CPNS) Tahun Anggaran 2026. Batas akhir pengajuan berkas yang sebelumnya ditetapkan pada 21 Desember kini diundur enam hari menjadi 27 Desember 2026.

Penyesuaian kalender tersebut dituangkan secara tertulis melalui Surat Kepala BKN Nomor 9002/B-KS.04.01/SD/K/2026 tertanggal 21 Desember 2026. Kebijakan ini sekaligus menjawab aspirasi sejumlah instansi pusat dan daerah yang masih menunggu pelamar tambahan agar kuota jabatan yang tersedia dapat terisi secara optimal.

Salah satu pertimbangan utama perpanjangan ialah belum meratanya sebaran pendaftar pada sejumlah formasi strategis. Jabatan seperti dokter, guru, serta dosen dilaporkan masih memiliki daya saing rendah—bahkan sebagian titik penempatan sempat minim peminat—sehingga tambahan waktu ini memberi kesempatan lebih luas bagi lulusan profesional di bidang kesehatan dan pendidikan.

Pemerintah menegaskan bahwa perubahan tenggat tersebut tidak menambah jumlah kuota formasi nasional yang telah ditetapkan sebelumnya. Sementara itu, tahapan seleksi lanjutan seperti verifikasi administrasi, pengumuman hasil, hingga jadwal ujian berikutnya akan menyesuaikan kalender resmi yang diumumkan BKN dan masing-masing instansi.

Kepala BKN Zudan Arif Fakrulloh mengingatkan para calon pelamar agar segera merampungkan pengunggahan dokumen dan melakukan finalisasi akun di portal resmi sscasn.bkn.go.id. Peserta disarankan tidak menunda pengiriman berkas sampai jam-jam terakhir penutupan demi menghindari kepadatan sistem maupun kendala teknis.

Bagi masyarakat yang hendak mengecek rincian syarat dan ketersediaan formasi, pastikan hanya mengakses kanal resmi pemerintah dan mengabaikan pesan berantai atau situs tidak dikenal yang menjanjikan jalur pintas pendaftaran.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/cpns-2026-diperpanjang.webp',
    sourceName: 'detikcom',
    sourceTitle: 'Pendaftaran CPNS 2026 Diperpanjang hingga 27 Desember, Ini Surat Resmi BKN',
    sourceUrl: 'https://www.detik.com/tag/cpns-2026',
    publishedAtMs: Date.parse('2026-12-23T18:50:00+07:00'),
  },
  {
    slug: 'anies-soroti-biaya-kuliah-negeri-eskalator-sosial-ekonomi',
    title: 'Anies Soroti Biaya Kuliah Negeri: Kampus Tak Boleh Hanya Jadi Akses Kalangan Kaya',
    summary:
      'Dalam dialog bersama ILUNI UI Hong Kong, Anies Baswedan mengingatkan perguruan tinggi negeri harus tetap berfungsi sebagai eskalator sosial-ekonomi bagi seluruh anak bangsa.',
    body: `Mantan Gubernur DKI Jakarta Anies Baswedan kembali menyuarakan kritik tajam terhadap tren tingginya biaya pendidikan tinggi di Indonesia. Dalam forum dialog bersama Ikatan Alumni Universitas Indonesia (ILUNI UI) cabang Hong Kong, pernyataan tersebut segera menuai perhatian luas warganet, mahasiswa, serta komunitas pemerhati pendidikan.

Menurut Anies, perguruan tinggi negeri selama puluhan tahun memiliki peran strategis sebagai eskalator sosial-ekonomi yang memungkinkan anak-anak dari keluarga sederhana naik kelas melalui pendidikan bermutu. Ia menilai apabila biaya kuliah terus merangkak naik tanpa skema dukungan yang memadai, jalur mobilitas sosial tersebut dikhawatirkan makin menyempit.

Diskusi mengenai keterjangkauan uang kuliah tunggal (UKT), transparansi pembiayaan kampus, dan perluasan beasiswa menjadi salah satu topik yang paling hangat dibicarakan publik lintas generasi. Banyak kalangan menilai negara perlu menjaga keseimbangan antara kemandirian pengelolaan perguruan tinggi dengan amanat konstitusi untuk mencerdaskan kehidupan bangsa.

Di sisi lain, sejumlah pengamat pendidikan juga menekankan pentingnya efisiensi anggaran riset serta penguatan kolaborasi industri agar kualitas kampus negeri tetap meningkat tanpa membebani mahasiswa secara berlebihan.

Pernyataan Anies tersebut turut menghangatkan diskursus kebijakan publik di ruang media sosial menjelang memasuki tahun ajaran dan agenda politik baru.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/anies-kampus-pendidikan.webp',
    sourceName: 'KBAnews.com',
    sourceTitle:
      'Anies Baswedan Ingatkan Perguruan Tinggi Negeri Jangan Jadi Menara Gading Orang Kaya',
    sourceUrl: 'https://kbanews.com/anies-soroti-biaya-pendidikan-tinggi-dialog-iluni-ui-hong-kong',
    publishedAtMs: Date.parse('2026-12-23T11:30:00+07:00'),
  },
  {
    slug: 'megawati-raih-srikandi-2026-pdip-dorong-reformasi-pemilu',
    title: 'Megawati Raih Anugerah Srikandi 2026, PDIP Soroti Gagasan Reformasi Pemilu',
    summary:
      'Pada momen Hari Ibu, Presiden ke-5 RI Megawati Soekarnoputri menerima penghargaan Lifetime Achievement Anugerah Srikandi Indonesia 2026, sementara DPP PDIP menggaungkan usulan reformasi tata kelola pemilu.',
    body: `Peringatan Hari Ibu 2026 diwarnai penganugerahan Lifetime Achievement Anugerah Srikandi Indonesia 2026 kepada Presiden ke-5 RI sekaligus Ketua Umum PDI Perjuangan (PDIP) Megawati Soekarnoputri. Dalam sambutannya, Megawati menyampaikan pesan kebangsaan agar kaum perempuan terus berani bersuara menghadapi ketidakadilan serta memperkuat peran kesetaraan sesuai amanat UUD 1945.

Momen tersebut juga beriringan dengan dinamika internal dan konsolidasi PDIP di berbagai daerah menjelang agenda politik nasional ke depan. Melalui rapat kerja daerah dan forum kader—bersama barisan tokoh eksekutif maupun mantan kepala daerah partai seperti Ganjar Pranowo dan Pramono Anung—PDIP terus memelihara basis dukungan akar rumput serta isu kerakyatan.

Secara paralel, jajaran pengurus pusat PDIP melontarkan gagasan reformasi tata kelola pemilu, termasuk wacana agar jajaran komisioner penyelenggara pemilu ke depan lebih banyak diisi kalangan akademisi dan pakar independen. Usulan tersebut disertai dorongan penguatan pengawasan lintas unsur untuk mencegah potensi penyalahgunaan wewenang.

Rangkaian pernyataan Megawati dan manuver gagasan PDIP ini ramai menjadi bahan diskusi publik di media sosial, termasuk di kalangan pendukung, pengamat politik, serta pemilih muda yang mencermati peta koalisi dan arah demokrasi nasional.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/megawati-srikandi-pdip.webp',
    sourceName: 'Gesuri.id',
    sourceTitle:
      'Megawati Terima Lifetime Achievement Anugerah Srikandi Indonesia 2026 di Hari Ibu',
    sourceUrl: 'https://www.gesuri.id/pemerintahan/megawati-terima-anugerah-srikandi-indonesia-2026',
    publishedAtMs: Date.parse('2026-12-23T10:15:00+07:00'),
  },
  {
    slug: 'kpk-desak-aturan-kekayaan-tak-wajar-revisi-uu-tipikor',
    title: 'KPK Desak Aturan Kekayaan Tak Wajar Pejabat Masuk Revisi UU Tipikor 2027',
    summary:
      'Komisi Pemberantasan Korupsi mendorong delik illicit enrichment, suap sektor swasta, dan trading in influence masuk dalam Prolegnas Prioritas 2027 sesuai standar konvensi PBB antikorupsi.',
    body: `Komisi Pemberantasan Korupsi (KPK) kembali mengusulkan penguatan regulasi antikorupsi melalui revisi Undang-Undang Tindak Pidana Korupsi (UU Tipikor) agar dapat masuk dalam Program Legislasi Nasional (Prolegnas) Prioritas 2027. Usulan ini memicu perhatian luas masyarakat dan kalangan pemerhati hukum di media sosial.

Poin utama yang disoroti KPK adalah pengadopsian sejumlah delik standar internasional dari Konvensi PBB Melawan Korupsi (UNCAC). Salah satu aturan yang paling banyak diperbincangkan adalah ketentuan mengenai peningkatan kekayaan pejabat secara tidak wajar atau illicit enrichment yang tidak sebanding dengan penghasilan sahnya.

Selain itu, KPK juga menekankan pentingnya pengaturan suap pejabat publik asing (foreign bribery), praktik suap di sektor swasta (private sector bribery), serta perdagangan pengaruh (trading in influence). Langkah ini dinilai relevan untuk menutup celah hukum pada kasus korupsi modern yang kerap melintasi batas negara dan melibatkan aktor non-pemerintah.

Di parlemen, sejumlah pimpinan Komisi III DPR RI menyambut diskusi tersebut secara terbuka dengan catatan bahwa mekanisme pembuktian harus tetap menjunjung tinggi prinsip keadilan, transparansi, serta kepastian hukum agar tidak disalahgunakan.

Perdebatan mengenai standar baru pemberantasan korupsi ini diperkirakan akan terus menjadi sorotan publik menjelang pembahasan agenda legislasi tahun mendatang.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/kpk-uu-tipikor.webp',
    sourceName: 'Kompas.com',
    sourceTitle:
      'KPK Usulkan Delik Illicit Enrichment hingga Suap Swasta Masuk Revisi UU Tipikor',
    sourceUrl:
      'https://nasional.kompas.com/read/2026/12/kpk-usulkan-delik-illicit-enrichment-revisi-uu-tipikor',
    publishedAtMs: Date.parse('2026-12-23T09:15:00+07:00'),
  },
  {
    slug: 'kepala-daerah-gamang-hibah-instansi-vertikal-mendagri',
    title: 'Kepala Daerah Gamang Soal Dana Hibah Instansi Vertikal, Mendagri Siapkan Solusi',
    summary:
      'Mendagri Tito Karnavian mengungkap banyak kepala daerah bingung menyusul imbauan KPK menghentikan hibah APBD untuk instansi vertikal karena khawatir tersandung temuan pemeriksaan anggaran.',
    body: `Menteri Dalam Negeri Muhammad Tito Karnavian mengungkapkan banyaknya keluhan dari para kepala daerah terkait kebijakan pemberian dana hibah pemerintah daerah kepada instansi vertikal di wilayahnya. Persoalan ini ramai diperbincangkan karena menyangkut tata kelola Anggaran Pendapatan dan Belanja Daerah (APBD) serta koordinasi keamanan dan pelayanan publik di daerah.

Kegamangan tersebut muncul setelah Komisi Pemberantasan Korupsi (KPK) mengimbau pemerintah daerah agar menghentikan praktik pemberian hibah kepada instansi vertikal guna mencegah potensi konflik kepentingan dan penyalahgunaan anggaran. Di sisi lain, banyak kepala daerah merasa berada di posisi serba salah ketika dihadapkan pada kebutuhan dukungan operasional lintas lembaga di lapangan.

Menurut paparan Mendagri, sejumlah pemimpin daerah khawatir pengalokasian dana hibah akan menjadi temuan pemeriksaan Badan Pemeriksa Keuangan (BPK) atau aparat penegak hukum. Sebaliknya, jika dukungan dihentikan mendadak tanpa petunjuk teknis yang tegas, koordinasi program strategis di daerah dikhawatirkan melambat.

Menanggapi kondisi itu, Kementerian Dalam Negeri menyiapkan koordinasi lintas lembaga bersama KPK dan instansi pengawas anggaran untuk merumuskan batasan hukum yang jelas dan seragam bagi seluruh pemerintah provinsi maupun kabupaten/kota.

Kejelasan aturan tersebut diharapkan dapat melindungi kepala daerah yang bekerja sesuai prosedur sekaligus memperkuat transparansi penggunaan uang rakyat di daerah.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/hibah-kepala-daerah.webp',
    sourceName: 'ANTARA News',
    sourceTitle:
      'Mendagri Ungkap Kepala Daerah Gamang soal Penghentian Hibah Instansi Vertikal',
    sourceUrl:
      'https://www.antaranews.com/berita/mendagri-ungkap-kepala-daerah-gamang-hibah-instansi-vertikal',
    publishedAtMs: Date.parse('2026-12-23T07:30:00+07:00'),
  },
  {
    slug: 'komdigi-lacak-aliran-dana-rekening-judi-online',
    title: 'Blokir Situs Tak Cukup, Komdigi Fokus Lacak Aliran Dana dan Rekening Judi Online',
    summary:
      'Menghadapi situs judi online yang terus berganti domain, Komdigi memperkuat sinergi bersama OJK, perbankan, Bareskrim, dan BSSN untuk memutus jalur transaksi keuangan pelaku.',
    body: `Kementerian Komunikasi dan Digital (Komdigi) menilai pendekatan pemblokiran situs web saja belum cukup ampuh untuk memberantas praktik judi online di Indonesia. Pasalnya, pengelola platform ilegal kerap dengan cepat membuat domain baru begitu satu situs ditutup, sehingga fenomena tersebut diibaratkan mati satu tumbuh sembilan.

Sebagai langkah lanjutan yang lebih tegas, Komdigi memperluas kerja sama lintas lembaga bersama Otoritas Jasa Keuangan (OJK), sektor perbankan, Bareskrim Polri, serta Badan Siber dan Sandi Negara (BSSN). Fokus utama strategi baru ini adalah menelusuri aliran dana, membekukan rekening penampung, dan memutus jalur pembayaran digital yang menopang operasional sindikat.

Selain penguatan penindakan keuangan, pemerintah juga mengimbau masyarakat lebih waspada terhadap iklan terselubung maupun pesan promosi judi online di media sosial dan grup percakapan. Literasi digital keluarga menjadi benteng awal agar generasi muda tidak terjebak praktik perjudian daring yang merugikan ekonomi rumah tangga.

Di saat bersamaan, Komdigi turut memperketat pengawasan ruang digital menjelang masa libur panjang akhir tahun demi menjaga keamanan ekosistem internet nasional.

Langkah terpadu ini mendapat perhatian luas warganet yang berharap pemberantasan judi online menyasar langsung para pengendali jaringan, bukan sekadar menutup alamat situs sementara.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/komdigi-digital-radar.webp',
    sourceName: 'Aktual.com',
    sourceTitle:
      'Komdigi Perkuat Strategi Lintas Lembaga Bongkar Aliran Dana Judi Online',
    sourceUrl:
      'https://aktual.com/komdigi-perkuat-strategi-lintas-lembaga-bongkar-aliran-dana-judi-online',
    publishedAtMs: Date.parse('2026-12-22T20:10:00+07:00'),
  },
  {
    slug: 'cek-fakta-hoaks-mbg-dihentikan-tautan-palsu-bsu',
    title: 'Cek Fakta: Kabar Penghentian Program MBG dan Tautan Palsu BSU Dipastikan Hoaks',
    summary:
      'Komdigi RI mengklarifikasi maraknya unggahan viral yang mengeklaim penghentian program Makan Bergizi Gratis serta link pendaftaran palsu bantuan subsidi upah yang berpotensi penipuan.',
    body: `Menjelang akhir tahun, mesin pemantau konten Kementerian Komunikasi dan Digital (Komdigi) kembali menemukan gelombang disinformasi yang ramai dibagikan melalui grup pesan singkat dan media sosial. Dua topik yang paling sering menjebak warganet adalah kabar penghentian Program Makan Bergizi Gratis (MBG) serta sebaran alamat situs pendaftaran palsu Bantuan Subsidi Upah (BSU).

Dalam klarifikasi resminya, Komdigi menegaskan bahwa narasi yang menyebut Program MBG akan dihentikan tidak memiliki dasar fakta dan dikategorikan sebagai hoaks. Tidak ada keputusan resmi pemerintah yang membatalkan jalannya program pemenuhan gizi tersebut.

Sementara itu, situs pendaftaran BSU dan bantuan sosial lain yang meminta pengisian data pribadi atau nomor rekening dipastikan merupakan situs tiruan bermodus phishing. Masyarakat diimbau tidak pernah mengeklik link tidak dikenal yang mengatasnamakan kementerian maupun membagikan kode verifikasi kepada pihak mana pun.

Untuk memastikan keabsahan informasi bansos atau kebijakan publik, warga dapat mengecek langsung kanal resmi pemerintah serta portal pengaduan hoaks sebelum meneruskan pesan berantai kepada keluarga maupun rekan kerja.

Kebiasaan memeriksa ulang judul dan alamat domain resmi menjadi langkah sederhana namun efektif untuk mencegah penipuan digital dan meredam kepanikan publik.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/cek-fakta-mbg-bansos.webp',
    sourceName: 'Komdigi RI',
    sourceTitle:
      'Klarifikasi Hoaks: Narasi Penghentian Program MBG dan Tautan Pendaftaran Palsu BSU',
    sourceUrl: 'https://www.komdigi.go.id/berita/berita-hoaks',
    publishedAtMs: Date.parse('2026-12-22T17:45:00+07:00'),
  },
  {
    slug: 'prabowo-cerita-pengalaman-jokowi-saat-krisis-pandemi',
    title: 'Prabowo Ceritakan Kerja Keras Jokowi Jaga Pasokan Saat Krisis Pandemi',
    summary:
      'Dalam agenda resmi di Kejaksaan Agung, Presiden Prabowo mengenang bagaimana Presiden ke-7 RI Jokowi menghubungi pemimpin negara lain demi mengamankan pasokan Indonesia saat keran ekspor global sempat ditutup.',
    body: `Dalam sebuah agenda resmi di Kejaksaan Agung, Presiden Prabowo Subianto kembali membagikan pengalamannya saat masih berada di kabinet mendampingi Presiden ke-7 RI Joko Widodo menghadapi masa pandemi Covid-19. Menurut penuturannya, periode tersebut menjadi ujian berat bagi banyak negara karena rantai pasok global terganggu.

Prabowo mengungkapkan bahwa pada masa itu sejumlah negara menutup akses ekspor mereka untuk mengamankan kebutuhan dalam negeri masing-masing. Di tengah kondisi tersebut, Jokowi disebut bekerja ekstra keras dan menjalin komunikasi langsung dengan para pemimpin negara lain agar pasokan barang penting dan kebutuhan pokok bagi Indonesia tetap terjaga.

Kesaksian itu sejalan dengan catatan pemberitaan sebelumnya mengenai bagaimana pemerintah kala itu berupaya mengambil keputusan secara terukur di tengah tekanan kesehatan maupun ekonomi. Pendekatan yang ditempuh bertujuan agar roda perekonomian masyarakat tetap berjalan tanpa menimbulkan gejolak berkepanjangan.

Cerita di balik layar mengenai transisi krisis hingga kesinambungan pemerintahan ini kerap ramai diperbincangkan publik di media sosial, termasuk di kalangan pengamat dan relawan pendukung kedua tokoh. Diskusi tersebut menekankan betapa pentingnya koordinasi lintas kementerian dan ketahanan logistik nasional dalam menghadapi ketidakpastian global.

Setelah membaca rangkuman berita ini, kamu juga bisa rehat sejenak dan menguji ketangkasan menyusun strategi pertahanan logistik di game TerMuWo yang berada di bagian atas halaman.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/krisis-pandemi.webp',
    sourceName: 'Kompas.com',
    sourceTitle:
      'Prabowo Cerita Pengalaman Jokowi saat Negara Lain Tutup Keran Ekspor di Masa Pandemi',
    sourceUrl:
      'https://nasional.kompas.com/read/2026/12/22/21194431/prabowo-cerita-pengalaman-jokowi-saat-negara-lain-tutup-keran-ekspor-di-masa',
    publishedAtMs: Date.parse('2026-12-22T14:20:00+07:00'),
  },
  {
    slug: 'prabowo-ratas-hambalang-energi-dan-pangan-nataru',
    title: 'Ratas di Hambalang: Prabowo Pastikan Pasokan Energi dan Pangan Aman Saat Nataru',
    summary:
      'Presiden Prabowo menggelar rapat terbatas bersama jajaran kabinet dan tim ekonomi di Hambalang untuk mengamankan distribusi BBM, LPG, listrik, serta kebutuhan pangan menjelang libur akhir tahun dan arah ekonomi 2027.',
    body: `Presiden Prabowo Subianto memimpin rangkaian rapat terbatas (ratas) bersama jajaran menteri Kabinet Merah Putih, tim ekonomi, serta otoritas sektor keuangan di kediamannya di Hambalang, Bogor. Agenda utama pertemuan ini berfokus pada kesiapan nasional menghadapi libur Natal dan Tahun Baru (Nataru) sekaligus memetakan langkah ekonomi menuju tahun 2027.

Dalam sektor energi, pemerintah memberikan perhatian khusus terhadap kelancaran distribusi bahan bakar minyak (BBM), elpiji (LPG), dan pasokan listrik di seluruh wilayah. Seluruh pihak terkait diminta menjaga keandalan pasokan agar mobilitas dan aktivitas masyarakat selama libur panjang akhir tahun berlangsung aman dan lancar.

Selain kesiapan jangka pendek, rapat tersebut juga menyinggung arah kebijakan subsidi dan kompensasi energi untuk tahun anggaran 2027. Pembahasan lintas sektor dilakukan agar kebijakan tetap selaras dengan kondisi ekonomi domestik maupun dinamika global.

Di bidang kebutuhan pokok, koordinasi pemerintah memastikan ketersediaan stok pangan seperti beras, telur, cabai, dan ikan dalam kondisi mencukupi. Langkah pemantauan harga terus dilakukan guna mengantisipasi lonjakan musiman akibat meningkatnya permintaan libur akhir tahun dan faktor cuaca.

Jangan lupa bagikan ringkasan berita ini kepada keluarga maupun rekan agar tetap mengikuti perkembangan kesiapan pasokan energi dan pangan menjelang libur akhir tahun.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/ekonomi-pangan.webp',
    sourceName: 'CNN Indonesia',
    sourceTitle: 'Prabowo Ratas di Hambalang, Bahas Kesiapan Pasokan Energi saat Nataru',
    sourceUrl:
      'https://www.cnnindonesia.com/nasional/20261220221840-32-1441180/prabowo-ratas-di-hambalang-bahas-kesiapan-pasokan-energi-saat-nataru',
    publishedAtMs: Date.parse('2026-12-20T22:18:00+07:00'),
  },
  {
    slug: 'cek-fakta-isu-jokowi-maju-pilpres-2029-lawan-prabowo',
    title: 'Cek Fakta: Klaim Jokowi Maju Pilpres 2029 Melawan Prabowo Dipastikan Hoaks',
    summary:
      'Narasi viral yang menyebut mantan Presiden Jokowi akan mencalonkan diri melawan Presiden Prabowo pada Pilpres 2029 dinyatakan tidak benar oleh Komdigi dan bertentangan dengan UUD 1945 serta putusan MK.',
    body: `Di media sosial sempat ramai beredar unggahan dan narasi yang mengeklaim Presiden ke-7 RI Joko Widodo (Jokowi) akan kembali mencalonkan diri pada Pilpres 2029 untuk bersaing melawan Presiden Prabowo Subianto. Isu tersebut memancing banyak perdebatan di berbagai grup percakapan dan kolom komentar warganet.

Berdasarkan penelusuran resmi Kementerian Komunikasi dan Digital (Komdigi), informasi tersebut dipastikan hoaks atau tidak berdasar. Tidak ada pernyataan resmi dari Jokowi, partai politik, maupun laporan media kredibel yang membenarkan klaim pencalonan tersebut.

Secara hukum dan konstitusi, hal itu juga tidak dimungkinkan. Pasal 7 UUD 1945 secara tegas membatasi masa jabatan presiden selama lima tahun dan hanya dapat dipilih kembali dalam jabatan yang sama untuk satu kali masa jabatan. Ketentuan ini diperkuat Pasal 169 huruf n UU Nomor 7 Tahun 2017 tentang Pemilu serta Putusan Mahkamah Konstitusi Nomor 117/PUU-XX/2022.

Karena Jokowi telah menjabat selama dua periode (2014–2019 dan 2019–2024), ia tidak dapat kembali mencalonkan diri sebagai presiden. Pemeriksaan terhadap materi visual yang menyertai unggahan tersebut juga mengindikasikan adanya indikasi rekayasa gambar digital.

Temuan ini menjadi pengingat bagi pembaca—baik pendukung maupun pengamat politik—untuk selalu memeriksa fakta dan kebenaran sumber sebelum meneruskan kabar viral ke grup WhatsApp atau media sosial.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/cek-fakta.webp',
    sourceName: 'Komdigi RI',
    sourceTitle: 'Hoaks: Jokowi Maju Pilpres 2029 Bertarung Melawan Presiden Prabowo',
    sourceUrl:
      'https://www.komdigi.go.id/berita/berita-hoaks/detail/hoaks-jokowi-maju-pilpres-2029-bertarung-melawan-presiden-prabowo',
    publishedAtMs: Date.parse('2026-12-18T10:00:00+07:00'),
  },
  {
    slug: 'arahan-jokowi-kepada-relawan-soal-dukungan-prabowo-gibran',
    title: 'Di Balik Ramainya Isu Relawan: Jokowi Tegaskan Arahan Kawal Pemerintahan Prabowo-Gibran',
    summary:
      'Presiden ke-7 RI Jokowi membenarkan pernah memberi arahan kepada barisan relawannya, termasuk Bara JP, untuk mendukung dan mengawal jalannya pemerintahan Prabowo-Gibran hingga dua periode.',
    body: `Dinamika antara kelompok relawan pendukung Jokowi dan barisan pendukung pemerintahan Prabowo-Gibran kerap menjadi topik yang ramai dibicarakan publik. Salah satu kabar yang banyak menuai perhatian adalah pernyataan terbuka Joko Widodo terkait arahannya kepada organisasi relawan, termasuk Barisan Relawan Jokowi Presiden (Bara JP).

Isu tersebut mencuat setelah pimpinan DPP Bara JP dalam acara pelantikan pengurus menyampaikan adanya amanat pembina untuk mengawal serta mendukung pemerintahan Prabowo Subianto dan Gibran Rakabuming Raka agar berjalan hingga dua periode. Pernyataan itu segera memicu diskusi luas dari pengamat politik maupun warganet di media sosial.

Ketika dimintai konfirmasi oleh awak media, Jokowi membenarkan bahwa dirinya memang menyampaikan arahan tersebut sebagai jawaban atas pertanyaan para relawan. Menurutnya, langkah itu diarahkan agar jajaran relawan tetap fokus mendukung jalannya program-program pemerintahan yang sedang berlangsung.

Meski demikian, Jokowi tidak memastikan secara gamblang dinamika pasangan kandidat pada Pilpres 2029 mendatang dan menekankan bahwa prioritas utamanya adalah mengawal keberlangsungan kerja pemerintahan saat ini.

Rangkuman ini disusun secara berimbang untuk membantu pembaca memahami dinamika akar rumput pendukung kedua tokoh secara utuh tanpa keluar dari konteks pernyataan aslinya.`,
    category: 'kabar',
    status: 'published',
    coverImageUrl: '/articles/relawan-dukungan.webp',
    sourceName: 'detikcom',
    sourceTitle: 'Jokowi Perintahkan Relawan Dukung Prabowo-Gibran 2 Periode, Ini Alasannya',
    sourceUrl:
      'https://www.detik.com/jogja/berita/d-8120236/jokowi-perintahkan-relawan-dukung-prabowo-gibran-2-periode-ini-alasannya',
    publishedAtMs: Date.parse('2026-09-20T09:00:00+07:00'),
  },
];

export function mergeArticlesWithSeeds(cloudArticles: ArticleRecord[]): ArticleRecord[] {
  const bySlug = new Map<string, ArticleRecord>();
  for (const seed of CURATED_SEED_ARTICLES) {
    bySlug.set(seed.slug, seed);
  }
  for (const cloud of cloudArticles) {
    if (cloud.status === 'published') {
      bySlug.set(cloud.slug, cloud);
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => b.publishedAtMs - a.publishedAtMs);
}

export function findSeedArticleBySlug(slug: string): ArticleRecord | null {
  const clean = (slug || '').trim().toLowerCase();
  return CURATED_SEED_ARTICLES.find((a) => a.slug === clean) || null;
}
