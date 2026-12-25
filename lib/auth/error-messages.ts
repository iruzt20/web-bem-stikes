import type { AuthError } from "@supabase/supabase-js";

// Indonesian messages for Supabase Auth errors. Unknown errors get a generic
// message so that no internal detail reaches the screen.
export function authErrorMessage(error: AuthError): string {
  // Before User Created hook: its message is already written for users.
  if (error.status === 403 && error.message.startsWith("Domain email")) {
    return error.message;
  }

  switch (error.code) {
    case "invalid_credentials":
      return "Email atau kata sandi salah.";
    case "email_not_confirmed":
      return "Email belum dikonfirmasi. Buka tautan konfirmasi di email Anda. Jika tautannya hilang atau kedaluwarsa, daftar ulang dengan email yang sama.";
    case "weak_password":
      return "Kata sandi terlalu lemah. Gunakan kata sandi yang lebih panjang dengan campuran huruf dan angka.";
    case "captcha_failed":
      return "Verifikasi keamanan gagal. Ulangi verifikasi, lalu coba lagi.";
    case "over_email_send_rate_limit":
      return "Terlalu banyak email yang dikirim. Tunggu beberapa saat, lalu coba lagi.";
    case "email_address_invalid":
    case "validation_failed":
      return "Data tidak valid. Periksa kembali alamat email Anda.";
  }

  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
  }
  return "Terjadi kesalahan. Periksa koneksi Anda, lalu coba lagi.";
}
