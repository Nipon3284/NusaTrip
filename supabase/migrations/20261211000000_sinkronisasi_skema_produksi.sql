-- ==============================================================================
-- NusaTrip Platform - Migrasi Sinkronisasi Skema Produksi & Hardening RLS
-- ==============================================================================

-- 1. Penyelarasan kolom operasional pada tbl_pengajuan_paket_mandiri
alter table public.tbl_pengajuan_paket_mandiri
  add column if not exists email_pemesan text,
  add column if not exists data_lengkap_json jsonb;

create index if not exists idx_pengajuan_email
  on public.tbl_pengajuan_paket_mandiri (email_pemesan);

-- 2. Hapus snapshot CRM yang tidak semestinya berada di tbl_konfigurasi_sistem
delete from public.tbl_konfigurasi_sistem
  where kunci = 'nusatrip_crm_leads';

-- 3. Hardening RLS pada tbl_konfigurasi_sistem (cabut akses tulis & baca penuh anon)
drop policy if exists "Izinkan publik membaca konfigurasi sistem" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan insert konfigurasi sistem" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan update konfigurasi sistem" on public.tbl_konfigurasi_sistem;

-- Hanya izinkan anon membaca konfigurasi publik non-sensitif (tampilan hero & OAuth Client ID)
create policy "Izinkan publik membaca konfigurasi tampilan publik"
  on public.tbl_konfigurasi_sistem for select
  to anon, authenticated
  using (kunci in ('nusatrip_hero_settings', 'google_client_id'));
