const API_URL = "http://localhost:3000/api/auth";
const NOTLAR_URL = "http://localhost:3000/api/notlar";

// Karanlık Mod (Dark Mode) yönetimi
const temaBtn = document.getElementById("temaBtn");

if (localStorage.getItem("tema") === "dark") {
  document.body.classList.add("dark");
  temaBtn.textContent = "☀️";
}

temaBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const koyuMu = document.body.classList.contains("dark");
  temaBtn.textContent = koyuMu ? "☀️" : "🌙";
  localStorage.setItem("tema", koyuMu ? "dark" : "light");
});

async function yetkiliFetch(url, options = {}) {
  let accessToken = localStorage.getItem("accessToken");
  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${accessToken}`,
  };

  let cevap = await fetch(url, { ...options, headers });

  // Access token süresi dolduysa (401) sessizce yenilemeyi dene
  if (cevap.status === 401) {
    const refreshToken = localStorage.getItem("refreshToken");
    if (!refreshToken) return cevap;

    const yenileme = await fetch(`${API_URL}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (!yenileme.ok) {
      // Refresh token da geçersizse oturumu kapat
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      return cevap;
    }

    const { accessToken: yeniToken } = await yenileme.json();
    localStorage.setItem("accessToken", yeniToken);

    // Orijinal isteği yeni token ile tekrarla
    cevap = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${yeniToken}`,
      },
    });
  }

  return cevap;
}

// DOM Elementleri
const authAlani = document.getElementById("authAlani");
const profilAlani = document.getElementById("profilAlani");
const tabGiris = document.getElementById("tabGiris");
const tabKayit = document.getElementById("tabKayit");
const girisForm = document.getElementById("girisForm");
const kayitForm = document.getElementById("kayitForm");
const mesajP = document.getElementById("mesaj");
const cikisBtn = document.getElementById("cikisBtn");

const notForm = document.getElementById("notForm");
const notListesi = document.getElementById("notListesi");
const notMesaj = document.getElementById("notMesaj");
const notSubmitBtn = document.getElementById("notSubmitBtn");
const notIptalBtn = document.getElementById("notIptalBtn");
const notKategori = document.getElementById("notKategori");
const notEtiketler = document.getElementById("notEtiketler");
const filtreButonlari = document.querySelectorAll(".filtre-btn");
const etiketFiltreleri = document.getElementById("etiketFiltreleri");

const sifreForm = document.getElementById("sifreForm");
const sifreMesaj = document.getElementById("sifreMesaj");
const hesapSilBtn = document.getElementById("hesapSilBtn");

// Durum Değişkenleri
let duzenlenenNotId = null;
let seciliFiltre = "Tümü";
let seciliEtiket = null;

function mesajGoster(metin, tip = "hata") {
  mesajP.textContent = metin;
  mesajP.className = `mesaj ${tip}`;
}

function notMesajGoster(metin, tip = "hata") {
  notMesaj.textContent = metin;
  notMesaj.className = `mesaj ${tip}`;
}

function sifreMesajGoster(metin, tip = "hata") {
  sifreMesaj.textContent = metin;
  sifreMesaj.className = `mesaj ${tip}`;
}

function duzenlemeModunuSifirla() {
  duzenlenenNotId = null;
  notForm.reset();
  notKategori.value = "Genel";
  if (notEtiketler) notEtiketler.value = "";
  notSubmitBtn.textContent = "Not Ekle";
  notIptalBtn.classList.add("gizli");
}

notIptalBtn.addEventListener("click", () => {
  duzenlemeModunuSifirla();
  notMesajGoster("");
});

// Kategori Filtre Butonları
filtreButonlari.forEach((btn) => {
  btn.addEventListener("click", () => {
    filtreButonlari.forEach((b) => b.classList.remove("aktif"));
    btn.classList.add("aktif");
    seciliFiltre = btn.dataset.kategori;
    if (seciliFiltre === "Çöp Kutusu") {
      seciliEtiket = null;
      etiketleriYukle();
    }
    notlariYukle();
  });
});

// Sekme geçişleri
tabGiris.addEventListener("click", () => {
  tabGiris.classList.add("aktif");
  tabKayit.classList.remove("aktif");
  girisForm.classList.remove("gizli");
  kayitForm.classList.add("gizli");
  mesajGoster("");
});

tabKayit.addEventListener("click", () => {
  tabKayit.classList.add("aktif");
  tabGiris.classList.remove("aktif");
  kayitForm.classList.remove("gizli");
  girisForm.classList.add("gizli");
  mesajGoster("");
});

// 1. KAYIT OL (POST /api/auth/register)
kayitForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  mesajGoster("");

  const ad = document.getElementById("kayitAd").value.trim();
  const email = document.getElementById("kayitEmail").value.trim();
  const sifre = document.getElementById("kayitSifre").value;

  try {
    const cevap = await fetch(`${API_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ad, email, sifre }),
    });
    const veri = await cevap.json();

    if (!cevap.ok) {
      return mesajGoster(veri.hata || "Kayıt başarısız!");
    }

    kayitForm.reset();
    tabGiris.click();
    mesajGoster("Kayıt başarılı! Şimdi giriş yapabilirsin.", "basari");
  } catch {
    mesajGoster("Sunucuya bağlanılamadı.");
  }
});

// 2. GİRİŞ YAP (POST /api/auth/login)
girisForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  mesajGoster("");

  const email = document.getElementById("girisEmail").value.trim();
  const sifre = document.getElementById("girisSifre").value;

  try {
    const cevap = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, sifre }),
    });
    const veri = await cevap.json();

    if (!cevap.ok) {
      return mesajGoster(veri.hata || "Giriş başarısız!");
    }

    localStorage.setItem("token", veri.token);
    girisForm.reset();
    profiliYukle();
  } catch {
    mesajGoster("Sunucuya bağlanılamadı.");
  }
});

// 3. KORUMALI PROFİLİ GETİR (GET /api/auth/me)
async function profiliYukle() {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const cevap = await fetch(`${API_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const veri = await cevap.json();

    if (!cevap.ok) {
      localStorage.removeItem("token");
      authAlani.classList.remove("gizli");
      profilAlani.classList.add("gizli");
      return mesajGoster(veri.hata || "Oturum süresi doldu, tekrar giriş yap.");
    }

    const u = veri.kullanici;
    document.getElementById("profilId").textContent = u.id;
    document.getElementById("profilAd").textContent = u.ad;
    document.getElementById("profilEmail").textContent = u.email;
    document.getElementById("profilTarih").textContent = new Date(
      u.created_at + "Z",
    ).toLocaleString("tr-TR");

    authAlani.classList.add("gizli");
    profilAlani.classList.remove("gizli");

    notlariYukle();
    etiketleriYukle();
  } catch {
    mesajGoster("Profil bilgileri alınamadı.");
  }
}

// 4. ÇIKIŞ YAP
cikisBtn.addEventListener("click", () => {
  localStorage.removeItem("token");
  duzenlemeModunuSifirla();
  seciliEtiket = null;
  seciliFiltre = "Tümü";
  notListesi.innerHTML = "";
  if (etiketFiltreleri) etiketFiltreleri.innerHTML = "";
  notMesajGoster("");
  sifreMesajGoster("");
  profilAlani.classList.add("gizli");
  authAlani.classList.remove("gizli");
  mesajGoster("Çıkış yapıldı.", "basari");
});

// 5. KULLANICININ TÜM ETİKETLERİNİ GETİR (GET /api/notlar/etiketler)
async function etiketleriYukle() {
  const token = localStorage.getItem("token");
  if (!token || !etiketFiltreleri) return;

  try {
    const cevap = await fetch(`${NOTLAR_URL}/etiketler`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!cevap.ok) return;

    const etiketler = await cevap.json();
    etiketFiltreleri.innerHTML = "";

    if (etiketler.length === 0) return;

    if (seciliEtiket) {
      const temizleBtn = document.createElement("button");
      temizleBtn.type = "button";
      temizleBtn.className = "etiket-filtre-btn";
      temizleBtn.textContent = "✕ Filtreyi Temizle";
      temizleBtn.addEventListener("click", () => {
        seciliEtiket = null;
        etiketleriYukle();
        notlariYukle();
      });
      etiketFiltreleri.appendChild(temizleBtn);
    }

    etiketler.forEach((e) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        seciliEtiket === e.ad ? "etiket-filtre-btn aktif" : "etiket-filtre-btn";
      btn.textContent = `#${e.ad}`;
      btn.addEventListener("click", () => {
        seciliEtiket = seciliEtiket === e.ad ? null : e.ad;
        if (seciliFiltre === "Çöp Kutusu") {
          seciliFiltre = "Tümü";
          filtreButonlari.forEach((b) =>
            b.classList.toggle("aktif", b.dataset.kategori === "Tümü"),
          );
        }
        etiketleriYukle();
        notlariYukle();
      });
      etiketFiltreleri.appendChild(btn);
    });
  } catch {
    // Sessizce geç
  }
}

// 6. NOTLARI VEYA ÇÖP KUTUSUNU GETİR
async function notlariYukle() {
  const token = localStorage.getItem("token");
  if (!token) return;

  const copModunda = seciliFiltre === "Çöp Kutusu";
  let url = NOTLAR_URL;

  if (copModunda) {
    url = `${NOTLAR_URL}/cop`;
  } else {
    const params = new URLSearchParams();
    if (seciliFiltre !== "Tümü") params.set("kategori", seciliFiltre);
    if (seciliEtiket) params.set("etiket", seciliEtiket);
    if (params.toString()) url += `?${params.toString()}`;
  }

  try {
    const cevap = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!cevap.ok) {
      return notMesajGoster("Notlar yüklenemedi.");
    }

    const notlar = await cevap.json();
    notListesi.innerHTML = "";

    if (notlar.length === 0) {
      notListesi.innerHTML = copModunda
        ? '<p class="bos-not">Çöp kutusu boş.</p>'
        : '<p class="bos-not">Bu filtreye uygun notun yok.</p>';
      return;
    }

    notlar.forEach((not) => {
      const kart = document.createElement("div");
      kart.className = copModunda
        ? "not-karti cop-karti"
        : not.is_pinned
          ? "not-karti sabitli"
          : "not-karti";

      const icerikKutusu = document.createElement("div");
      icerikKutusu.className = "not-icerik-kutusu";

      // Üst rozetler (Kategori + Sabitlendi)
      const etiketler = document.createElement("div");
      etiketler.className = "not-ust-etiketler";

      const kategoriRozet = document.createElement("span");
      kategoriRozet.className = "kategori-rozet";
      kategoriRozet.textContent = not.kategori || "Genel";
      etiketler.appendChild(kategoriRozet);

      if (!copModunda && not.is_pinned) {
        const pinRozet = document.createElement("span");
        pinRozet.className = "pin-rozet";
        pinRozet.textContent = "📌 Sabitlendi";
        etiketler.appendChild(pinRozet);
      }

      const baslikEl = document.createElement("h4");
      baslikEl.textContent = not.baslik;

      const icerikEl = document.createElement("p");
      icerikEl.textContent = not.icerik || "";

      // Tıklanabilir etiket rozetleri
      let etiketAlani = null;
      if (Array.isArray(not.etiketler) && not.etiketler.length > 0) {
        etiketAlani = document.createElement("div");
        etiketAlani.className = "not-etiket-listesi";
        not.etiketler.forEach((ad) => {
          const rozet = document.createElement("span");
          rozet.className = "etiket-rozet";
          rozet.textContent = `#${ad}`;
          if (!copModunda) {
            rozet.addEventListener("click", () => {
              seciliEtiket = seciliEtiket === ad ? null : ad;
              etiketleriYukle();
              notlariYukle();
            });
          }
          etiketAlani.appendChild(rozet);
        });
      }

      const tarihEl = document.createElement("small");
      tarihEl.className = "not-tarih";

      if (copModunda && not.deleted_at) {
        const silinme = new Date(not.deleted_at + "Z").toLocaleString("tr-TR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        tarihEl.textContent = `Çöpe taşındı: ${silinme}`;
      } else {
        const eklenme = new Date(not.created_at + "Z").toLocaleString("tr-TR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        let tarihMetni = `Eklendi: ${eklenme}`;
        if (not.updated_at && not.updated_at !== not.created_at) {
          const guncellenme = new Date(not.updated_at + "Z").toLocaleString(
            "tr-TR",
            {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            },
          );
          tarihMetni += ` • Güncellendi: ${guncellenme}`;
        }
        tarihEl.textContent = tarihMetni;
      }

      icerikKutusu.append(etiketler, baslikEl, icerikEl);
      if (etiketAlani) icerikKutusu.appendChild(etiketAlani);
      icerikKutusu.appendChild(tarihEl);

      // Aksiyon butonları
      const aksiyonlar = document.createElement("div");
      aksiyonlar.className = "not-aksiyonlar";

      if (copModunda) {
        const geriYukleBtn = document.createElement("button");
        geriYukleBtn.className = "btn-not-geri-yukle";
        geriYukleBtn.type = "button";
        geriYukleBtn.textContent = "Geri Yükle";
        geriYukleBtn.addEventListener("click", () => notGeriYukle(not.id));

        const kaliciSilBtn = document.createElement("button");
        kaliciSilBtn.className = "btn-not-sil";
        kaliciSilBtn.type = "button";
        kaliciSilBtn.textContent = "Kalıcı Sil";
        kaliciSilBtn.addEventListener("click", () => notKaliciSil(not.id));

        aksiyonlar.append(geriYukleBtn, kaliciSilBtn);
      } else {
        const pinBtn = document.createElement("button");
        pinBtn.className = "btn-not-pin";
        pinBtn.type = "button";
        pinBtn.textContent = not.is_pinned ? "Kaldır" : "Sabitle";
        pinBtn.addEventListener("click", () => notPinle(not.id));

        const duzenleBtn = document.createElement("button");
        duzenleBtn.className = "btn-not-duzenle";
        duzenleBtn.type = "button";
        duzenleBtn.textContent = "Düzenle";
        duzenleBtn.addEventListener("click", () => {
          duzenlenenNotId = not.id;
          document.getElementById("notBaslik").value = not.baslik;
          document.getElementById("notIcerik").value = not.icerik || "";
          notKategori.value = not.kategori || "Genel";
          if (notEtiketler) {
            notEtiketler.value = Array.isArray(not.etiketler)
              ? not.etiketler.join(", ")
              : "";
          }
          notSubmitBtn.textContent = "Güncelle";
          notIptalBtn.classList.remove("gizli");
          notMesajGoster("");
          document.getElementById("notBaslik").focus();
        });

        const silBtn = document.createElement("button");
        silBtn.className = "btn-not-sil";
        silBtn.type = "button";
        silBtn.textContent = "Sil";
        silBtn.addEventListener("click", () => notSil(not.id));

        aksiyonlar.append(pinBtn, duzenleBtn, silBtn);
      }

      kart.append(icerikKutusu, aksiyonlar);
      notListesi.appendChild(kart);
    });
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 7. YENİ NOT EKLE (POST) VEYA GÜNCELLE (PUT)
notForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  notMesajGoster("");

  const token = localStorage.getItem("token");
  const baslik = document.getElementById("notBaslik").value.trim();
  const icerik = document.getElementById("notIcerik").value.trim();
  const kategori = notKategori.value;
  const etiketler = notEtiketler
    ? notEtiketler.value
        .split(",")
        .map((et) => et.trim().toLowerCase())
        .filter((et) => et.length > 0)
    : [];

  const duzenlemeModunda = duzenlenenNotId !== null;
  const url = duzenlemeModunda
    ? `${NOTLAR_URL}/${duzenlenenNotId}`
    : NOTLAR_URL;
  const method = duzenlemeModunda ? "PUT" : "POST";

  try {
    const cevap = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ baslik, icerik, kategori, etiketler }),
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return notMesajGoster(
        veri.hata ||
          (duzenlemeModunda ? "Not güncellenemedi." : "Not eklenemedi."),
      );
    }

    duzenlemeModunuSifirla();
    notMesajGoster(
      duzenlemeModunda ? "Not güncellendi!" : "Not eklendi!",
      "basari",
    );
    notlariYukle();
    etiketleriYukle();
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
});

// 8. NOT SABİTLE / KALDIR (PATCH /api/notlar/:id/pin)
async function notPinle(id) {
  const token = localStorage.getItem("token");
  notMesajGoster("");

  try {
    const cevap = await fetch(`${NOTLAR_URL}/${id}/pin`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return notMesajGoster(veri.hata || "İşlem başarısız.");
    }

    notlariYukle();
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 9. SOFT DELETE -> ÇÖP KUTUSUNA TAŞI (DELETE /api/notlar/:id)
async function notSil(id) {
  const token = localStorage.getItem("token");
  notMesajGoster("");

  try {
    const cevap = await fetch(`${NOTLAR_URL}/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return notMesajGoster(veri.hata || "Not silinemedi.");
    }

    notlariYukle();
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 10. ÇÖP KUTUSUNDAN GERİ YÜKLE (PATCH /api/notlar/:id/geri-yukle)
async function notGeriYukle(id) {
  const token = localStorage.getItem("token");
  notMesajGoster("");

  try {
    const cevap = await fetch(`${NOTLAR_URL}/${id}/geri-yukle`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return notMesajGoster(veri.hata || "Not geri yüklenemedi.");
    }

    notMesajGoster("Not geri yüklendi!", "basari");
    notlariYukle();
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 11. KALICI OLARAK SİL (DELETE /api/notlar/:id/kalici)
async function notKaliciSil(id) {
  const token = localStorage.getItem("token");
  notMesajGoster("");

  try {
    const cevap = await fetch(`${NOTLAR_URL}/${id}/kalici`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return notMesajGoster(veri.hata || "Not kalıcı olarak silinemedi.");
    }

    notMesajGoster("Not kalıcı olarak silindi.", "basari");
    notlariYukle();
    etiketleriYukle();
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 12. ŞİFRE DEĞİŞTİR (PUT /api/auth/sifre)
sifreForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  sifreMesajGoster("");

  const token = localStorage.getItem("token");
  const mevcutSifre = document.getElementById("mevcutSifre").value;
  const yeniSifre = document.getElementById("yeniSifre").value;

  try {
    const cevap = await fetch(`${API_URL}/sifre`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mevcutSifre, yeniSifre }),
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return sifreMesajGoster(veri.hata || "Şifre güncellenemedi.");
    }

    sifreForm.reset();
    sifreMesajGoster("Şifren başarıyla güncellendi!", "basari");
  } catch {
    sifreMesajGoster("Sunucuya bağlanılamadı.");
  }
});

// 13. HESABI SİL (DELETE /api/auth/me)
hesapSilBtn.addEventListener("click", async () => {
  const onay = confirm(
    "Hesabını ve tüm notlarını kalıcı olarak silmek istediğine emin misin?",
  );
  if (!onay) return;

  const token = localStorage.getItem("token");

  try {
    const cevap = await fetch(`${API_URL}/me`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const veri = await cevap.json();
    if (!cevap.ok) {
      return sifreMesajGoster(veri.hata || "Hesap silinemedi.");
    }

    localStorage.removeItem("token");
    duzenlemeModunuSifirla();
    seciliEtiket = null;
    seciliFiltre = "Tümü";
    notListesi.innerHTML = "";
    if (etiketFiltreleri) etiketFiltreleri.innerHTML = "";
    sifreForm.reset();
    sifreMesajGoster("");
    profilAlani.classList.add("gizli");
    authAlani.classList.remove("gizli");
    mesajGoster("Hesabın ve tüm notların silindi.", "basari");
  } catch {
    sifreMesajGoster("Sunucuya bağlanılamadı.");
  }
});

// Sayfa ilk açıldığında token varsa otomatik giriş yap ve notları yükle
profiliYukle();
