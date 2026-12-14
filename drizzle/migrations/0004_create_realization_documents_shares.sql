CREATE TABLE public.cash_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL,
  activity_id uuid NOT NULL,
  tahun integer NOT NULL,
  tanggal date NOT NULL,
  uraian text NOT NULL CHECK (char_length(btrim(uraian)) >= 3 AND char_length(uraian) <= 300),
  penerima text NOT NULL CHECK (char_length(btrim(penerima)) >= 2 AND char_length(penerima) <= 150),
  jumlah numeric(15,2) NOT NULL CHECK (jumlah > 0),
  ppn numeric(15,2) NOT NULL DEFAULT 0 CHECK (ppn >= 0),
  pph numeric(15,2) NOT NULL DEFAULT 0 CHECK (pph >= 0),
  metode text NOT NULL DEFAULT 'Kas' CHECK (metode IN ('Kas','Bank')),
  nomor_bukti text CHECK (char_length(nomor_bukti) <= 100),
  bukti_path text,
  nomor_bku integer,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cash_transactions_activity_fkey FOREIGN KEY (activity_id, school_id, tahun)
    REFERENCES public.rkas_activities(id, school_id, tahun) ON DELETE RESTRICT,
  CONSTRAINT cash_transactions_year_matches_date CHECK (tahun = extract(year from tanggal)::int),
  UNIQUE (school_id, tahun, nomor_bku)
);
CREATE INDEX cash_transactions_school_date_idx ON public.cash_transactions(school_id, tahun, tanggal, nomor_bku);
CREATE INDEX cash_transactions_activity_idx ON public.cash_transactions(activity_id, school_id, tahun);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_transactions TO authenticated;
GRANT ALL ON public.cash_transactions TO service_role;
ALTER TABLE public.cash_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read cash transactions" ON public.cash_transactions FOR SELECT TO authenticated
  USING (public.is_school_member((select auth.uid()), school_id));
CREATE POLICY "Writers insert cash transactions" ON public.cash_transactions FOR INSERT TO authenticated
  WITH CHECK ((public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'))
    AND EXISTS (SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
      WHERE a.id = activity_id AND a.school_id = cash_transactions.school_id AND r.status = 'disetujui'));
CREATE POLICY "Writers update cash transactions" ON public.cash_transactions FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'))
  WITH CHECK ((public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'))
    AND EXISTS (SELECT 1 FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
      WHERE a.id = activity_id AND a.school_id = cash_transactions.school_id AND r.status = 'disetujui'));
CREATE POLICY "Writers delete cash transactions" ON public.cash_transactions FOR DELETE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'));

CREATE OR REPLACE FUNCTION public.validate_cash_transaction()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_status text;
  v_planned numeric;
  v_used numeric;
BEGIN
  PERFORM 1 FROM public.schools WHERE id = NEW.school_id FOR UPDATE;
  SELECT r.status INTO v_status FROM public.rkas_activities a JOIN public.rkas r ON r.id = a.rkas_id
  WHERE a.id = NEW.activity_id AND a.school_id = NEW.school_id AND a.tahun = NEW.tahun;
  IF v_status IS DISTINCT FROM 'disetujui' THEN
    RAISE EXCEPTION 'Transaksi hanya dapat dicatat untuk RKAS yang sudah disetujui';
  END IF;
  SELECT COALESCE(sum(i.total), 0) INTO v_planned FROM public.rkas_items i WHERE i.activity_id = NEW.activity_id;
  SELECT COALESCE(sum(t.jumlah), 0) INTO v_used FROM public.cash_transactions t
  WHERE t.activity_id = NEW.activity_id AND t.id <> NEW.id;
  IF v_used + NEW.jumlah > v_planned THEN
    RAISE EXCEPTION 'Realisasi kegiatan melebihi total RKAS';
  END IF;
  IF NEW.ppn + NEW.pph > NEW.jumlah THEN
    RAISE EXCEPTION 'Total pajak tidak boleh melebihi jumlah transaksi';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT COALESCE(max(t.nomor_bku), 0) + 1 INTO NEW.nomor_bku
    FROM public.cash_transactions t WHERE t.school_id = NEW.school_id AND t.tahun = NEW.tahun;
  ELSE
    NEW.nomor_bku := OLD.nomor_bku;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER cash_transactions_validate BEFORE INSERT OR UPDATE ON public.cash_transactions
  FOR EACH ROW EXECUTE FUNCTION public.validate_cash_transaction();

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  judul text NOT NULL CHECK (char_length(btrim(judul)) >= 3 AND char_length(judul) <= 200),
  kategori text NOT NULL CHECK (kategori IN ('SK','Kuitansi','Nota','Laporan','Lainnya')),
  tanggal date NOT NULL,
  file_path text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_school_idx ON public.documents(school_id, tanggal DESC);
GRANT SELECT, INSERT, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read documents" ON public.documents FOR SELECT TO authenticated
  USING (public.is_school_member((select auth.uid()), school_id));
CREATE POLICY "Writers insert documents" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'));
CREATE POLICY "Writers delete documents" ON public.documents FOR DELETE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator') OR public.has_school_role((select auth.uid()), school_id, 'bendahara'));

CREATE TABLE public.report_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (char_length(token) >= 32),
  tahun integer NOT NULL CHECK (tahun BETWEEN 2020 AND 2100),
  label text NOT NULL DEFAULT 'Ringkasan Verifikator' CHECK (char_length(label) <= 150),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX report_shares_school_idx ON public.report_shares(school_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.report_shares TO authenticated;
GRANT ALL ON public.report_shares TO service_role;
ALTER TABLE public.report_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Operator reads report shares" ON public.report_shares FOR SELECT TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator'));
CREATE POLICY "Operator creates report shares" ON public.report_shares FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator'));
CREATE POLICY "Operator revokes report shares" ON public.report_shares FOR UPDATE TO authenticated
  USING (public.has_school_role((select auth.uid()), school_id, 'operator'))
  WITH CHECK (public.has_school_role((select auth.uid()), school_id, 'operator'));
