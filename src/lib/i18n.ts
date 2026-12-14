"use client";

// Two languages: Bahasa Indonesia (id) and English (en).
// The choice is saved in the browser, so each phone keeps its own language.

import { useCallback, useEffect, useState } from "react";

export type Lang = "id" | "en";

const STORAGE_KEY = "warung-pay-lang";

const dict = {
  // shared
  loading: { id: "Memuat…", en: "Loading…" },
  modeMock: { id: "Simulasi (mock)", en: "Simulated (mock)" },
  modeRpc: { id: "Fiber testnet", en: "Fiber testnet" },
  deleteKey: { id: "Hapus", en: "Delete" },

  // landing
  heroTitle: {
    id: "Terima pembayaran dari pengunjung mana pun, seketika. Tanpa rekening bank.",
    en: "Get paid by any visitor, instantly. No bank account needed.",
  },
  heroBody: {
    id: "Ketik harga, tunjukkan kode QR, dan uangnya langsung milik Anda saat pelanggan membayar. Dibangun di Fiber Network.",
    en: "Type the price, show the QR code, and the money is yours the moment the customer pays. Built on Fiber Network.",
  },
  step1: { id: "Penjual memasukkan jumlah dalam rupiah.", en: "Vendor enters the amount in rupiah." },
  step2: { id: "Pelanggan memindai kode QR dan membayar.", en: "Customer scans the QR code and pays." },
  step3: { id: "“LUNAS” dalam sekitar satu detik. Beres.", en: "“PAID” in about a second. Done." },
  openCashier: { id: "Buka kasir", en: "Open the cashier" },

  // vendor
  tabCashier: { id: "Kasir", en: "Cashier" },
  tabSales: { id: "Penjualan hari ini", en: "Today's sales" },
  amount: { id: "Jumlah", en: "Amount" },
  thousandSuffix: { id: "rb", en: "k" },
  createQr: { id: "Buat QR", en: "Create QR" },
  creatingQr: { id: "Membuat QR…", en: "Creating QR…" },
  createQrFailed: { id: "Gagal membuat QR", en: "Could not create the QR code" },
  paidBig: { id: "LUNAS", en: "PAID" },
  paymentReceived: { id: "Pembayaran diterima", en: "Payment received" },
  newSale: { id: "Transaksi baru", en: "New sale" },
  qrExpired: { id: "QR sudah kedaluwarsa. Buat transaksi baru.", en: "This QR code has expired. Start a new sale." },
  askToScan: { id: "Minta pelanggan memindai kode ini", en: "Ask the customer to scan this code" },
  waitingPayment: { id: "Menunggu pembayaran…", en: "Waiting for payment…" },
  openPayLink: { id: "Buka link pembayaran", en: "Open payment link" },
  cancel: { id: "Batal", en: "Cancel" },
  fiberInvoice: { id: "Invoice Fiber", en: "Fiber invoice" },
  todayTotal: { id: "Total hari ini", en: "Today's total" },
  salesCount: { id: "transaksi", en: "sales" },
  noSales: { id: "Belum ada penjualan hari ini.", en: "No sales yet today." },
  statusPaid: { id: "Lunas", en: "Paid" },
  statusPending: { id: "Menunggu", en: "Waiting" },
  statusExpired: { id: "Kedaluwarsa", en: "Expired" },
  statusCancelled: { id: "Dibatalkan", en: "Cancelled" },

  // customer
  invalidLink: {
    id: "Link pembayaran ini tidak valid. Minta kode QR baru ke penjual.",
    en: "This payment link is not valid. Ask the vendor for a new QR code.",
  },
  payTo: { id: "Bayar ke", en: "Pay to" },
  about: { id: "sekitar", en: "about" },
  payWithDemo: { id: "Bayar dengan dompet demo", en: "Pay with demo wallet" },
  paying: { id: "Membayar…", en: "Paying…" },
  paid: { id: "Lunas", en: "Paid" },
  paidTo: { id: "ke", en: "to" },
  thanks: { id: "Terima kasih! Halaman ini boleh ditutup.", en: "Terima kasih! You can close this page." },
  billExpired: {
    id: "Tagihan ini sudah kedaluwarsa. Minta kode QR baru ke penjual.",
    en: "This bill has expired. Ask the vendor for a new QR code.",
  },
  paymentFailed: { id: "Pembayaran gagal. Silakan coba lagi.", en: "Payment failed. Please try again." },
  paymentSlow: {
    id: "Pembayaran lebih lama dari biasanya. Tanyakan ke penjual apakah sudah masuk sebelum membayar lagi.",
    en: "The payment is taking longer than expected. Ask the vendor whether it arrived before paying again.",
  },
  footer: {
    id: "Dibayar seketika lewat Fiber Network. Dompet demo: hanya dana uji coba.",
    en: "Paid instantly over Fiber Network. Demo wallet: test funds only.",
  },
} satisfies Record<string, Record<Lang, string>>;

export type MessageKey = keyof typeof dict;

export function useLang(defaultLang: Lang) {
  // Start with the page default so server and first client render match, then load the saved choice.
  const [lang, setLangState] = useState<Lang>(defaultLang);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "id" || saved === "en") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const t = useCallback((key: MessageKey) => dict[key][lang], [lang]);

  return { lang, setLang, t, locale: lang === "id" ? "id-ID" : "en-GB" };
}
