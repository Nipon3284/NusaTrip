-- Tambah kolom password_hash pada tbl_pengguna untuk login & registrasi Email + Password
alter table public.tbl_pengguna
  add column if not exists password_hash text;
