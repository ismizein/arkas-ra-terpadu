
CREATE TABLE public.fund_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  tahun integer NOT NULL,
  sumber text NOT NULL CHECK (sumber IN ('BOP','BOSP','Komite','Pemda','Lainnya')),
  tahap text NOT NULL DEFAULT 'Tahap 1',
  tanggal date NOT NULL,
  jumlah numeric(15,2) NOT NULL CHECK (jumlah > 0),
  keterangan text,
  bukti_path text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fund_receipts_school_idx ON public.fund_receipts(school_id, tahun, tanggal);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fund_receipts TO authenticated;
GRANT ALL ON public.fund_receipts TO service_role;
ALTER TABLE public.fund_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read receipts" ON public.fund_receipts FOR SELECT TO authenticated
  USING (public.is_school_member(auth.uid(), school_id));
CREATE POLICY "Op/Bendahara insert receipts" ON public.fund_receipts FOR INSERT TO authenticated
  WITH CHECK (public.has_school_role(auth.uid(), school_id, 'operator') OR public.has_school_role(auth.uid(), school_id, 'bendahara'));
CREATE POLICY "Op/Bendahara update receipts" ON public.fund_receipts FOR UPDATE TO authenticated
  USING (public.has_school_role(auth.uid(), school_id, 'operator') OR public.has_school_role(auth.uid(), school_id, 'bendahara'))
  WITH CHECK (public.has_school_role(auth.uid(), school_id, 'operator') OR public.has_school_role(auth.uid(), school_id, 'bendahara'));
CREATE POLICY "Op/Bendahara delete receipts" ON public.fund_receipts FOR DELETE TO authenticated
  USING (public.has_school_role(auth.uid(), school_id, 'operator') OR public.has_school_role(auth.uid(), school_id, 'bendahara'));

INSERT INTO public.fund_receipts (school_id, tahun, sumber, tahap, tanggal, jumlah, keterangan) VALUES
('11111111-1111-1111-1111-111111111111', 2026, 'BOP', 'Tahap 1', '2026-02-12', 19200000, 'BOP RA Tahap 1 (64 siswa × Rp300.000)'),
('11111111-1111-1111-1111-111111111111', 2026, 'BOP', 'Tahap 2', '2026-08-20', 19200000, 'BOP RA Tahap 2 (64 siswa × Rp300.000)'),
('11111111-1111-1111-1111-111111111111', 2026, 'Komite', 'Tahap 1', '2026-01-15', 5000000, 'Sumbangan komite awal tahun');

-- Storage policies for bucket "dokumen": first folder = school_id
CREATE POLICY "Members read school docs" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'dokumen' AND public.is_school_member(auth.uid(), ((storage.foldername(name))[1])::uuid));
CREATE POLICY "Writers upload school docs" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'dokumen' AND (
    public.has_school_role(auth.uid(), ((storage.foldername(name))[1])::uuid, 'operator')
    OR public.has_school_role(auth.uid(), ((storage.foldername(name))[1])::uuid, 'bendahara')));
CREATE POLICY "Writers delete school docs" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'dokumen' AND (
    public.has_school_role(auth.uid(), ((storage.foldername(name))[1])::uuid, 'operator')
    OR public.has_school_role(auth.uid(), ((storage.foldername(name))[1])::uuid, 'bendahara')));
