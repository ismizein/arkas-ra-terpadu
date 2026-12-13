CREATE TABLE public.rkas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  tahun integer NOT NULL CHECK (tahun BETWEEN 2020 AND 2100),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','diajukan','disetujui','ditolak')),
  catatan_persetujuan text CHECK (char_length(catatan_persetujuan) <= 2000),
  submitted_at timestamptz,
  submitted_by uuid,
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, tahun),
  UNIQUE (id, school_id, tahun)
);

CREATE TABLE public.rkas_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rkas_id uuid NOT NULL,
  school_id uuid NOT NULL,
  tahun integer NOT NULL,
  nama text NOT NULL CHECK (char_length(btrim(nama)) >= 3 AND char_length(nama) <= 200),
  standar text NOT NULL,
  komponen text NOT NULL,
  deskripsi text CHECK (char_length(deskripsi) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rkas_activities_rkas_fkey FOREIGN KEY (rkas_id, school_id, tahun)
    REFERENCES public.rkas(id, school_id, tahun) ON DELETE CASCADE,
  UNIQUE (id, school_id, tahun)
);

CREATE TABLE public.rkas_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL,
  school_id uuid NOT NULL,
  tahun integer NOT NULL,
  uraian text NOT NULL CHECK (char_length(btrim(uraian)) >= 3 AND char_length(uraian) <= 300),
  volume numeric(15,2) NOT NULL CHECK (volume > 0),
  satuan text NOT NULL CHECK (char_length(btrim(satuan)) > 0 AND char_length(satuan) <= 30),
  harga_satuan numeric(15,2) NOT NULL CHECK (harga_satuan >= 0),
  total numeric(17,2) GENERATED ALWAYS AS (volume * harga_satuan) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rkas_items_activity_fkey FOREIGN KEY (activity_id, school_id, tahun)
    REFERENCES public.rkas_activities(id, school_id, tahun) ON DELETE CASCADE
);

CREATE INDEX rkas_activities_rkas_idx ON public.rkas_activities(rkas_id, created_at);
CREATE INDEX rkas_activities_school_idx ON public.rkas_activities(school_id, tahun);
CREATE INDEX rkas_items_activity_idx ON public.rkas_items(activity_id, created_at);
CREATE INDEX rkas_items_school_idx ON public.rkas_items(school_id, tahun);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rkas, public.rkas_activities, public.rkas_items TO authenticated;
GRANT ALL ON public.rkas, public.rkas_activities, public.rkas_items TO service_role;

ALTER TABLE public.rkas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rkas_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rkas_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read RKAS" ON public.rkas FOR SELECT TO authenticated
  USING (public.is_school_member((select auth.uid()), school_id));
CREATE POLICY "Operator inserts RKAS" ON public.rkas FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND status = 'draft');
CREATE POLICY "Operator updates editable RKAS" ON public.rkas FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND status IN ('draft','ditolak'))
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND status IN ('draft','ditolak','diajukan'));
CREATE POLICY "Kepala reviews submitted RKAS" ON public.rkas FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'kepala') AND status = 'diajukan')
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'kepala') AND status IN ('disetujui','ditolak'));
CREATE POLICY "Operator deletes editable RKAS" ON public.rkas FOR DELETE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND status IN ('draft','ditolak'));

CREATE POLICY "Members read RKAS activities" ON public.rkas_activities FOR SELECT TO authenticated
  USING (public.is_school_member((select auth.uid()), school_id));
CREATE POLICY "Operator inserts RKAS activities" ON public.rkas_activities FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas r WHERE r.id = rkas_id AND r.school_id = rkas_activities.school_id
      AND r.status IN ('draft','ditolak')
  ));
CREATE POLICY "Operator updates RKAS activities" ON public.rkas_activities FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas r WHERE r.id = rkas_id AND r.school_id = rkas_activities.school_id
      AND r.status IN ('draft','ditolak')
  ))
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas r WHERE r.id = rkas_id AND r.school_id = rkas_activities.school_id
      AND r.status IN ('draft','ditolak')
  ));
CREATE POLICY "Operator deletes RKAS activities" ON public.rkas_activities FOR DELETE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas r WHERE r.id = rkas_id AND r.school_id = rkas_activities.school_id
      AND r.status IN ('draft','ditolak')
  ));

CREATE POLICY "Members read RKAS items" ON public.rkas_items FOR SELECT TO authenticated
  USING (public.is_school_member((select auth.uid()), school_id));
CREATE POLICY "Operator inserts RKAS items" ON public.rkas_items FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
    WHERE a.id = activity_id AND a.school_id = rkas_items.school_id AND r.status IN ('draft','ditolak')
  ));
CREATE POLICY "Operator updates RKAS items" ON public.rkas_items FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
    WHERE a.id = activity_id AND a.school_id = rkas_items.school_id AND r.status IN ('draft','ditolak')
  ))
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
    WHERE a.id = activity_id AND a.school_id = rkas_items.school_id AND r.status IN ('draft','ditolak')
  ));
CREATE POLICY "Operator deletes RKAS items" ON public.rkas_items FOR DELETE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') AND EXISTS (
    SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
    WHERE a.id = activity_id AND a.school_id = rkas_items.school_id AND r.status IN ('draft','ditolak')
  ));

CREATE OR REPLACE FUNCTION public.set_rkas_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER rkas_touch_updated_at BEFORE UPDATE ON public.rkas
  FOR EACH ROW EXECUTE FUNCTION public.set_rkas_updated_at();
CREATE TRIGGER rkas_activities_touch_updated_at BEFORE UPDATE ON public.rkas_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_rkas_updated_at();
CREATE TRIGGER rkas_items_touch_updated_at BEFORE UPDATE ON public.rkas_items
  FOR EACH ROW EXECUTE FUNCTION public.set_rkas_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_rkas_workflow()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_items bigint;
  v_planned numeric;
  v_available numeric;
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT public.has_school_role(auth.uid(), NEW.school_id, 'operator') OR NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'Hanya Operator yang dapat membuat RKAS berstatus Draft';
    END IF;
    NEW.submitted_at := NULL;
    NEW.submitted_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
    NEW.catatan_persetujuan := NULL;
    RETURN NEW;
  END IF;

  IF OLD.status = 'diajukan' AND NEW.status IN ('disetujui','ditolak')
     AND public.has_school_role(auth.uid(), OLD.school_id, 'kepala') THEN
    IF NEW.status = 'ditolak' AND (NEW.catatan_persetujuan IS NULL OR char_length(btrim(NEW.catatan_persetujuan)) < 5) THEN
      RAISE EXCEPTION 'Catatan penolakan wajib diisi minimal 5 karakter';
    END IF;
    NEW.school_id := OLD.school_id;
    NEW.tahun := OLD.tahun;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    NEW.submitted_at := OLD.submitted_at;
    NEW.submitted_by := OLD.submitted_by;
    NEW.reviewed_at := now();
    NEW.reviewed_by := auth.uid();
    RETURN NEW;
  END IF;

  IF NOT public.has_school_role(auth.uid(), OLD.school_id, 'operator') THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin mengubah RKAS ini';
  END IF;
  IF OLD.status NOT IN ('draft','ditolak') OR NEW.status NOT IN ('draft','ditolak','diajukan') THEN
    RAISE EXCEPTION 'Perubahan status RKAS tidak sesuai alur persetujuan';
  END IF;

  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.submitted_at := OLD.submitted_at;
  NEW.submitted_by := OLD.submitted_by;
  NEW.catatan_persetujuan := OLD.catatan_persetujuan;

  IF NEW.status = 'diajukan' AND OLD.status <> 'diajukan' THEN
    PERFORM 1 FROM public.schools WHERE id = NEW.school_id FOR UPDATE;
    SELECT count(*), COALESCE(sum(i.total), 0) INTO v_items, v_planned
    FROM public.rkas_items i WHERE i.school_id = NEW.school_id AND i.tahun = NEW.tahun;
    SELECT COALESCE(sum(f.jumlah), 0) INTO v_available
    FROM public.fund_receipts f WHERE f.school_id = NEW.school_id AND f.tahun = NEW.tahun;
    IF v_items = 0 THEN
      RAISE EXCEPTION 'RKAS belum dapat diajukan karena belum memiliki rincian belanja';
    END IF;
    IF v_planned > v_available THEN
      RAISE EXCEPTION 'Total rencana melebihi dana tersedia';
    END IF;
    NEW.submitted_at := now();
    NEW.submitted_by := auth.uid();
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
    NEW.catatan_persetujuan := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER rkas_enforce_insert_workflow BEFORE INSERT ON public.rkas
  FOR EACH ROW EXECUTE FUNCTION public.enforce_rkas_workflow();
CREATE TRIGGER rkas_enforce_update_workflow BEFORE UPDATE ON public.rkas
  FOR EACH ROW EXECUTE FUNCTION public.enforce_rkas_workflow();

CREATE OR REPLACE FUNCTION public.validate_rkas_item_budget()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_planned numeric;
  v_available numeric;
BEGIN
  PERFORM 1 FROM public.schools WHERE id = NEW.school_id FOR UPDATE;
  SELECT COALESCE(sum(f.jumlah), 0) INTO v_available
  FROM public.fund_receipts f WHERE f.school_id = NEW.school_id AND f.tahun = NEW.tahun;
  SELECT COALESCE(sum(i.total), 0) INTO v_planned
  FROM public.rkas_items i
  WHERE i.school_id = NEW.school_id AND i.tahun = NEW.tahun AND i.id <> NEW.id;
  v_planned := v_planned + (NEW.volume * NEW.harga_satuan);
  IF v_planned > v_available THEN
    RAISE EXCEPTION 'Total rencana melebihi dana tersedia';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER rkas_items_validate_budget
  BEFORE INSERT OR UPDATE OF school_id, tahun, activity_id, volume, harga_satuan ON public.rkas_items
  FOR EACH ROW EXECUTE FUNCTION public.validate_rkas_item_budget();

CREATE OR REPLACE FUNCTION public.validate_receipt_against_rkas()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_planned numeric;
  v_available numeric;
BEGIN
  IF TG_OP = 'DELETE' OR OLD.school_id IS DISTINCT FROM NEW.school_id OR OLD.tahun IS DISTINCT FROM NEW.tahun THEN
    PERFORM 1 FROM public.schools WHERE id = OLD.school_id FOR UPDATE;
    SELECT COALESCE(sum(i.total), 0) INTO v_planned
    FROM public.rkas_items i WHERE i.school_id = OLD.school_id AND i.tahun = OLD.tahun;
    SELECT COALESCE(sum(f.jumlah), 0) INTO v_available
    FROM public.fund_receipts f
    WHERE f.school_id = OLD.school_id AND f.tahun = OLD.tahun AND f.id <> OLD.id;
    IF v_planned > v_available THEN
      RAISE EXCEPTION 'Penerimaan tidak dapat dihapus atau dipindahkan karena total RKAS akan melebihi dana tersedia';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    PERFORM 1 FROM public.schools WHERE id = NEW.school_id FOR UPDATE;
    SELECT COALESCE(sum(i.total), 0) INTO v_planned
    FROM public.rkas_items i WHERE i.school_id = NEW.school_id AND i.tahun = NEW.tahun;
    SELECT COALESCE(sum(f.jumlah), 0) INTO v_available
    FROM public.fund_receipts f
    WHERE f.school_id = NEW.school_id AND f.tahun = NEW.tahun AND f.id <> OLD.id;
    v_available := v_available + NEW.jumlah;
    IF v_planned > v_available THEN
      RAISE EXCEPTION 'Penerimaan tidak dapat dikurangi karena total RKAS akan melebihi dana tersedia';
    END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END $$;

CREATE TRIGGER fund_receipts_validate_rkas_update BEFORE UPDATE ON public.fund_receipts
  FOR EACH ROW EXECUTE FUNCTION public.validate_receipt_against_rkas();
CREATE TRIGGER fund_receipts_validate_rkas_delete BEFORE DELETE ON public.fund_receipts
  FOR EACH ROW EXECUTE FUNCTION public.validate_receipt_against_rkas();

INSERT INTO public.rkas (id, school_id, tahun, status)
VALUES ('21111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026, 'draft');

INSERT INTO public.rkas_activities (id, rkas_id, school_id, tahun, nama, standar, komponen, deskripsi) VALUES
('31111111-1111-1111-1111-111111111111', '21111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026,
 'Pengadaan buku bacaan dan Al-Qur''an', 'Standar Isi', 'Pengadaan buku dan bahan ajar', 'Menambah bacaan ramah anak untuk sudut baca kelas.'),
('31111111-1111-1111-1111-111111111112', '21111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026,
 'Kegiatan pembelajaran dan ekstrakurikuler', 'Standar Proses', 'Penyelenggaraan kegiatan pembelajaran dan bermain', 'Mendukung kegiatan kreativitas anak selama satu tahun ajaran.'),
('31111111-1111-1111-1111-111111111113', '21111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026,
 'Perawatan sarana dan prasarana', 'Standar Sarana dan Prasarana', 'Pemeliharaan sarana dan prasarana', 'Perawatan ringan ruang kelas agar aman dan nyaman.');

INSERT INTO public.rkas_items (id, activity_id, school_id, tahun, uraian, volume, satuan, harga_satuan) VALUES
('41111111-1111-1111-1111-111111111111', '31111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026, 'Buku bacaan tematik', 20, 'eksemplar', 75000),
('41111111-1111-1111-1111-111111111112', '31111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 2026, 'Al-Qur''an ramah anak', 15, 'eksemplar', 60000),
('41111111-1111-1111-1111-111111111113', '31111111-1111-1111-1111-111111111112', '11111111-1111-1111-1111-111111111111', 2026, 'Bahan kerajinan anak', 12, 'paket', 125000),
('41111111-1111-1111-1111-111111111114', '31111111-1111-1111-1111-111111111112', '11111111-1111-1111-1111-111111111111', 2026, 'Konsumsi kegiatan anak', 8, 'paket', 75000),
('41111111-1111-1111-1111-111111111115', '31111111-1111-1111-1111-111111111113', '11111111-1111-1111-1111-111111111111', 2026, 'Cat dinding kelas', 6, 'pail', 350000),
('41111111-1111-1111-1111-111111111116', '31111111-1111-1111-1111-111111111113', '11111111-1111-1111-1111-111111111111', 2026, 'Jasa pengecatan', 4, 'hari', 200000);
