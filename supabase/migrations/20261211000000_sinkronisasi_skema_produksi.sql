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

-- 3. Cabut seluruh policy anon ALL yang terlalu terbuka di lingkungan produksi
drop policy if exists "Akses publik katalog" on public.tbl_katalog_paket;
drop policy if exists "Akses publik konfigurasi" on public.tbl_konfigurasi_sistem;
drop policy if exists "Akses publik mitra" on public.tbl_mitra_vendor;
drop policy if exists "Akses publik pengajuan crm" on public.tbl_pengajuan_paket_mandiri;
drop policy if exists "Akses publik baca pengguna" on public.tbl_pengguna;
drop policy if exists "Akses publik zona" on public.tbl_zona_wisata;

drop policy if exists "Izinkan publik membaca konfigurasi sistem" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan insert konfigurasi sistem" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan update konfigurasi sistem" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan publik membaca konfigurasi tampilan publik" on public.tbl_konfigurasi_sistem;
drop policy if exists "Izinkan publik membaca katalog aktif" on public.tbl_katalog_paket;
drop policy if exists "Izinkan publik membaca zona aktif" on public.tbl_zona_wisata;

-- 4. Terapkan RLS Least-Privilege:
--    - Data sensitif (tbl_pengajuan_paket_mandiri, tbl_mitra_vendor, tbl_pengguna) HANYA diakses
--      melalui Next.js Server Route Handlers menggunakan SUPABASE_SERVICE_ROLE_KEY.
--    - Publik (anon) hanya diizinkan SELECT pada data katalog aktif, zona aktif, dan tampilan hero.
alter table public.tbl_katalog_paket enable row level security;
alter table public.tbl_zona_wisata enable row level security;
alter table public.tbl_konfigurasi_sistem enable row level security;
alter table public.tbl_mitra_vendor enable row level security;
alter table public.tbl_pengajuan_paket_mandiri enable row level security;
alter table public.tbl_pengguna enable row level security;

create policy "Izinkan publik membaca katalog aktif"
  on public.tbl_katalog_paket for select
  to anon, authenticated
  using (status_aktif = true);

create policy "Izinkan publik membaca zona aktif"
  on public.tbl_zona_wisata for select
  to anon, authenticated
  using (status_aktif = true);

create policy "Izinkan publik membaca konfigurasi tampilan publik"
  on public.tbl_konfigurasi_sistem for select
  to anon, authenticated
  using (kunci in ('nusatrip_hero_settings', 'google_client_id'));
