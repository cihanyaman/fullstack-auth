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

// Hangi notun düzenlendiğini takip eder (null = yeni not ekleme modu)
let duzenlenenNotId = null;

function duzenlemeModunuSifirla() {
  duzenlenenNotId = null;
  notForm.reset();
  notSubmitBtn.textContent = "Not Ekle";
  notIptalBtn.classList.add("gizli");
}

notIptalBtn.addEventListener("click", () => {
  duzenlemeModunuSifirla();
  notMesajGoster("");
});

function mesajGoster(metin, tip = "hata") {
  mesajP.textContent = metin;
  mesajP.className = `mesaj ${tip}`;
}

function notMesajGoster(metin, tip = "hata") {
  notMesaj.textContent = metin;
  notMesaj.className = `mesaj ${tip}`;
}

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
      headers: {
        Authorization: `Bearer ${token}`,
      },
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

    // Profil açıldığında kullanıcının kendi notlarını yükle
    notlariYukle();
  } catch {
    mesajGoster("Profil bilgileri alınamadı.");
  }
}

// 4. ÇIKIŞ YAP
cikisBtn.addEventListener("click", () => {
  localStorage.removeItem("token");
  notListesi.innerHTML = "";
  notMesajGoster("");
  profilAlani.classList.add("gizli");
  authAlani.classList.remove("gizli");
  mesajGoster("Çıkış yapıldı.", "basari");
  duzenlemeModunuSifirla();
});

// 5. KULLANICININ KENDİ NOTLARINI GETİR (GET /api/notlar)
async function notlariYukle() {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const cevap = await fetch(NOTLAR_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!cevap.ok) {
      return notMesajGoster("Notlar yüklenemedi.");
    }

    const notlar = await cevap.json();
    notListesi.innerHTML = "";

    if (notlar.length === 0) {
      notListesi.innerHTML = '<p class="bos-not">Henüz hiç notun yok.</p>';
      return;
    }

    notlar.forEach((not) => {
      const kart = document.createElement("div");
      kart.className = "not-karti";

      const icerikKutusu = document.createElement("div");
      icerikKutusu.className = "not-icerik-kutusu";

      const baslikEl = document.createElement("h4");
      baslikEl.textContent = not.baslik;

      const icerikEl = document.createElement("p");
      icerikEl.textContent = not.icerik || "";

      icerikKutusu.append(baslikEl, icerikEl);

      const tarihEl = document.createElement("small");
      tarihEl.className = "not-tarih";

      const eklenme = new Date(not.created_at + "Z").toLocaleString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      let tarihMetni = `Eklendi: ${eklenme}`;

      // Eğer not sonradan düzenlendiyse güncelleme tarihini de göster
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
      icerikKutusu.append(baslikEl, icerikEl, tarihEl);

      // Aksiyon butonları (Düzenle + Sil)
      const aksiyonlar = document.createElement("div");
      aksiyonlar.className = "not-aksiyonlar";

      const duzenleBtn = document.createElement("button");
      duzenleBtn.className = "btn-not-duzenle";
      duzenleBtn.type = "button";
      duzenleBtn.textContent = "Düzenle";
      duzenleBtn.addEventListener("click", () => {
        duzenlenenNotId = not.id;
        document.getElementById("notBaslik").value = not.baslik;
        document.getElementById("notIcerik").value = not.icerik || "";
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

      aksiyonlar.append(duzenleBtn, silBtn);
      kart.append(icerikKutusu, aksiyonlar);
      notListesi.appendChild(kart);
    });
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
}

// 6. YENİ NOT EKLE (POST) VEYA GÜNCELLE (PUT)
notForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  notMesajGoster("");

  const token = localStorage.getItem("token");
  const baslik = document.getElementById("notBaslik").value.trim();
  const icerik = document.getElementById("notIcerik").value.trim();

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
      body: JSON.stringify({ baslik, icerik }),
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
  } catch {
    notMesajGoster("Sunucuya bağlanılamadı.");
  }
});

// 7. NOT SİL (DELETE /api/notlar/:id)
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

// Sayfa ilk açıldığında token varsa otomatik giriş yap ve notları yükle
profiliYukle();
