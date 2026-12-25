const { z } = require("zod");

const registerSchema = z.object({
  ad: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır!"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Geçerli bir e-posta adresi giriniz!"),
  sifre: z.string().min(6, "Şifre en az 6 karakter olmalıdır!"),
});

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Geçerli bir e-posta adresi giriniz!"),
  sifre: z.string().min(1, "Şifre alanı zorunludur!"),
});

const sifreSchema = z.object({
  mevcutSifre: z.string().min(1, "Mevcut şifre zorunludur!"),
  yeniSifre: z.string().min(6, "Yeni şifre en az 6 karakter olmalıdır!"),
});

const notSchema = z.object({
  baslik: z
    .string()
    .trim()
    .min(1, "Başlık zorunludur!")
    .max(120, "Başlık en fazla 120 karakter olabilir!"),
  icerik: z.string().trim().optional().default(""),
  kategori: z
    .enum(["Genel", "İş", "Okul", "Kişisel"])
    .optional()
    .default("Genel"),
  etiketler: z
    .array(z.string().trim().toLowerCase().min(1))
    .optional()
    .default([]),
});

const sifremiUnuttumSchema = z.object({
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta girin."),
});

const sifreSifirlaSchema = z.object({
  token: z.string().trim().min(10, "Geçersiz sıfırlama kodu."),
  yeniSifre: z.string().min(6, "Yeni şifre en az 6 karakter olmalıdır."),
});

module.exports = {
  registerSchema,
  loginSchema,
  sifreSchema,
  notSchema,
  sifremiUnuttumSchema,
  sifreSifirlaSchema,
};
