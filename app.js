const API_URL = "http://localhost:3000/api/auth";

// DOM Elementleri
const authAlani = document.getElementById("authAlani");
const profilAlani = document.getElementById("profilAlani");
const tabGiris = document.getElementById("tabGiris");
const tabKayit = document.getElementById("tabKayit");
const girisForm = document.getElementById("girisForm");
const kayitForm = document.getElementById("kayitForm");
const mesajP = document.getElementById("mesaj");
const cikisBtn = document.getElementById("cikisBtn");
const temaBtn = document.getElementById("temaBtn");

// Karanlık Mod (Dark Mode) yönetimi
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

function mesajGoster(metin, tip = "hata") {
  mesajP.textContent = metin;
  mesajP.className = `mesaj ${tip}`;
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
  } catch {
    mesajGoster("Profil bilgileri alınamadı.");
  }
}

// 4. ÇIKIŞ YAP
cikisBtn.addEventListener("click", () => {
  localStorage.removeItem("token");
  profilAlani.classList.add("gizli");
  authAlani.classList.remove("gizli");
  mesajGoster("Çıkış yapıldı.", "basari");
});

// Sayfa ilk açıldığında token varsa otomatik profili yükle
profiliYukle();
