(() => {
  // 1. Copy buttons for terminal commands
  document.querySelectorAll('.copy-btn[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy') || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Tersalin!';
        btn.classList.add('is-copied');
        setTimeout(() => {
          btn.textContent = orig;
          btn.classList.remove('is-copied');
        }, 1600);
      } catch {
        // Ignore clipboard errors on restricted contexts
      }
    });
  });

  // 2. Mini download method tabs
  document.querySelectorAll('.mini-tabs').forEach((group) => {
    const buttons = group.querySelectorAll('.mini-tab');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const card = group.closest('.step-card');
        if (!card || !targetId) return;
        buttons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        card.querySelectorAll('.mini-panel').forEach((panel) => {
          panel.classList.toggle('is-active', panel.id === targetId);
        });
      });
    });
  });

  // 3. Showcase Gallery switcher
  const SHOWCASE_ITEMS = [
    {
      title: 'Overview 1 Layar Desktop',
      desc: 'Ringkasan Followers, pilihan Views 7 / 30 / 90 hari, grafik tren Smooth Bezier, kartu Pola Terbaik Saat Ini, dan daftar post yang bisa diurutkan dari Terbaru, Views, ER %, atau Shares tanpa perlu scroll keluar layar.',
      src: './assets/showcase/01-dashboard-overview.webp',
      caption: 'Overview 1 Layar — Ringkasan KPI, Views 7/30/90 hari, grafik Smooth Bezier, dan Pola Terbaik Saat Ini.',
    },
    {
      title: 'Audit Performa 100% Otomatis (Nol Tag Manual)',
      desc: 'Setiap post langsung dikelompokkan otomatis berdasarkan Format Media, Slot Jam Posting (WIB), Panjang Teks, dan Pancingan Pertanyaan (?) — tinggal filter dan urutkan kolom untuk membaca pola terkuat.',
      src: './assets/showcase/02-audit-performa.webp',
      caption: 'Audit Performa Otomatis — 4 breakdown pola konten + tabel post sortable tanpa tag manual.',
    },
    {
      title: 'Growth & Jangkauan Akun',
      desc: 'Setiap kali klik Sync Threads, snapshot harian otomatis tercatat. Pantau pertumbuhan Followers, Views 7 / 30 / 90 hari, serta interaksi & shares dari waktu ke waktu.',
      src: './assets/showcase/03-growth.webp',
      caption: 'Growth Tracker — Kurva pertumbuhan followers & riwayat snapshot harian otomatis.',
    },
    {
      title: 'Bank Ide Siap Copy (< 300 Karakter)',
      desc: 'Tulis ide cepat dengan penjaga batas di bawah 300 karakter agar ringkas, lihat inspirasi dari Top 3 Post terbaikmu, lalu 1 klik Copy untuk ditempel ke aplikasi/web Threads bersama media lokal.',
      src: './assets/showcase/06-bank-ide.webp',
      caption: 'Bank Ide — Draf ringkas < 300 karakter + reply berantai siap Copy 1-klik.',
    },
    {
      title: 'AI Ide Studio (Prompt Otomatis + Bulk Import .md / .json)',
      desc: 'Copy prompt yang sudah membawa konteks Top 3 Post akunmu ke ChatGPT/Claude/Gemini, lalu paste hasilnya atau import file .md / .json (3 sampai 20 ide sekaligus) dengan preview batch dan pemecah otomatis ke Reply.',
      src: './assets/showcase/05-ai-ide-prompting.webp',
      caption: 'AI Ide Studio — Import massal .md / .json dengan preview dan validasi < 300 karakter.',
    },
    {
      title: 'Pengaturan Ilustrasi Hero + Cropper 4:5',
      desc: 'Klik ikon gerigi di kanan atas untuk memilih 5 ilustrasi kucing bawaan atau unggah fotomu sendiri lengkap dengan fitur crop geser & zoom rasio 4:5 (480x600 px).',
      src: './assets/showcase/04-setup-ilustration.webp',
      caption: 'Pengaturan Ilustrasi — Pilih preset jadi atau upload & crop gambar sendiri.',
    },
  ];

  const tabBtns = document.querySelectorAll('.tab-btn[data-showcase]');
  const showcaseTitle = document.getElementById('showcase-title');
  const showcaseDesc = document.getElementById('showcase-desc');
  const showcaseImg = document.getElementById('showcase-img');
  const showcaseTrigger = document.getElementById('showcase-zoom-trigger');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-showcase'));
      const item = SHOWCASE_ITEMS[idx];
      if (!item || !showcaseTitle || !showcaseDesc || !showcaseImg || !showcaseTrigger) return;

      tabBtns.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');

      showcaseTitle.textContent = item.title;
      showcaseDesc.textContent = item.desc;
      showcaseImg.setAttribute('src', item.src);
      showcaseImg.setAttribute('alt', item.title);
      showcaseTrigger.setAttribute('data-lightbox-src', item.src);
      showcaseTrigger.setAttribute('data-lightbox-caption', item.caption);
    });
  });

  // 4. Meta Step-by-Step Phase 1 Stepper (screenshots 07 - 13)
  const META_PHASE1 = [
    {
      pill: 'Langkah 1.1 / 1.7',
      title: 'Klik tombol hijau "Buat Aplikasi"',
      desc: 'Login ke Meta for Developers memakai akun Facebook yang terhubung, buka menu Aplikasi Saya, lalu klik Buat Aplikasi di pojok kanan atas.',
      src: './assets/setup-meta/07.webp',
    },
    {
      pill: 'Langkah 1.2 / 1.7',
      title: 'Isi Nama Aplikasi & Email Kontak',
      desc: 'Masukkan nama aplikasi bebas (misalnya "Threads Insight Studio") dan email aktifmu, lalu klik Berikutnya.',
      src: './assets/setup-meta/08.webp',
    },
    {
      pill: 'Langkah 1.3 / 1.7',
      title: 'Pilih Use Case "Akses Threads API"',
      desc: 'Centang opsi Akses Threads API (Access the Threads API), lalu lanjut klik Berikutnya.',
      src: './assets/setup-meta/09.webp',
    },
    {
      pill: 'Langkah 1.4 / 1.7',
      title: 'Lewati Portofolio Bisnis',
      desc: 'Pilih "Saya belum ingin menghubungkan portofolio bisnis" (tidak perlu verifikasi bisnis), lalu klik Berikutnya.',
      src: './assets/setup-meta/10.webp',
    },
    {
      pill: 'Langkah 1.5 / 1.7',
      title: 'Persyaratan Penerbitan',
      desc: 'Tidak ada syarat tambahan untuk penggunaan tester akun sendiri — langsung klik Berikutnya.',
      src: './assets/setup-meta/11.webp',
    },
    {
      pill: 'Langkah 1.6 / 1.7',
      title: 'Konfirmasi & Klik "Buat Aplikasi"',
      desc: 'Periksa kembali ringkasan Detail aplikasi dan Kasus penggunaan Akses Threads API, lalu klik Buat Aplikasi.',
      src: './assets/setup-meta/12.webp',
    },
    {
      pill: 'Langkah 1.7 / 1.7',
      title: 'Masukkan Ulang Kata Sandi Facebook',
      desc: 'Meta meminta verifikasi keamanan sekali saja. Ketik kata sandi akunmu lalu klik Kirim.',
      src: './assets/setup-meta/13.webp',
    },
  ];

  let metaIdx = 0;
  const metaPill = document.getElementById('meta-step-pill');
  const metaTitle = document.getElementById('meta-step-title');
  const metaDesc = document.getElementById('meta-step-desc');
  const metaImg = document.getElementById('meta-step-img');
  const metaZoomTrigger = document.getElementById('meta-zoom-trigger');
  const metaPrev = document.getElementById('meta-prev');
  const metaNext = document.getElementById('meta-next');
  const metaThumbs = document.getElementById('meta-thumbs');

  function renderMetaPhase1(nextIdx) {
    metaIdx = Math.max(0, Math.min(META_PHASE1.length - 1, nextIdx));
    const item = META_PHASE1[metaIdx];
    if (!metaPill || !metaTitle || !metaDesc || !metaImg || !metaZoomTrigger) return;

    metaPill.textContent = item.pill;
    metaTitle.textContent = item.title;
    metaDesc.textContent = item.desc;
    metaImg.setAttribute('src', item.src);
    metaImg.setAttribute('alt', `${item.pill} ${item.title}`);
    metaZoomTrigger.setAttribute('data-lightbox-src', item.src);
    metaZoomTrigger.setAttribute('data-lightbox-caption', `${item.pill} — ${item.title}`);

    if (metaPrev) metaPrev.disabled = metaIdx === 0;
    if (metaNext) metaNext.disabled = metaIdx === META_PHASE1.length - 1;
    if (metaThumbs) {
      metaThumbs.querySelectorAll('.thumb-btn').forEach((tb, idx) => {
        tb.classList.toggle('is-active', idx === metaIdx);
      });
    }
  }

  if (metaThumbs) {
    META_PHASE1.forEach((step, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `thumb-btn${idx === 0 ? ' is-active' : ''}`;
      const thumbImg = document.createElement('img');
      thumbImg.src = step.src;
      thumbImg.alt = step.pill;
      thumbImg.loading = 'lazy';
      const thumbLabel = document.createElement('span');
      thumbLabel.textContent = `1.${idx + 1}`;
      b.append(thumbImg, thumbLabel);
      b.addEventListener('click', () => renderMetaPhase1(idx));
      metaThumbs.appendChild(b);
    });
  }

  if (metaPrev) metaPrev.addEventListener('click', () => renderMetaPhase1(metaIdx - 1));
  if (metaNext) metaNext.addEventListener('click', () => renderMetaPhase1(metaIdx + 1));
  renderMetaPhase1(0);

  // 5. Lightbox viewer for all screenshots
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');

  function openLightbox(src, caption) {
    if (!lightbox || !lightboxImg || !lightboxCaption) return;
    lightboxImg.setAttribute('src', src);
    lightboxCaption.textContent = caption || '';
    lightbox.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.shot-zoomable').forEach((el) => {
    el.addEventListener('click', () => {
      const src = el.getAttribute('data-lightbox-src');
      const caption = el.getAttribute('data-lightbox-caption') || '';
      if (src) openLightbox(src, caption);
    });
  });

  document.querySelectorAll('[data-close-lightbox]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox && !lightbox.hasAttribute('hidden')) {
      closeLightbox();
    }
  });
})();
