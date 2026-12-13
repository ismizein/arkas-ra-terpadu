CREATE INDEX rkas_activities_rkas_composite_idx ON public.rkas_activities(rkas_id, school_id, tahun);
CREATE INDEX rkas_items_activity_composite_idx ON public.rkas_items(activity_id, school_id, tahun);

DROP POLICY "Operator updates editable RKAS" ON public.rkas;
DROP POLICY "Kepala reviews submitted RKAS" ON public.rkas;
CREATE POLICY "Operator and Kepala update RKAS" ON public.rkas FOR UPDATE TO authenticated
  USING (
    (public.has_school_role((select auth.uid()), school_id, 'operator') AND status IN ('draft','ditolak'))
    OR (public.has_school_role((select auth.uid()), school_id, 'kepala') AND status = 'diajukan')
  )
  WITH CHECK (
    (public.has_school_role((select auth.uid()), school_id, 'operator') AND status IN ('draft','ditolak','diajukan'))
    OR (public.has_school_role((select auth.uid()), school_id, 'kepala') AND status IN ('disetujui','ditolak'))
  );
