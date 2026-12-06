
CREATE TYPE public.app_role AS ENUM ('operator','kepala','bendahara','pengawas');

CREATE TABLE public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  npsn text,
  alamat text,
  kepala_nama text,
  kepala_nip text,
  bendahara_nama text,
  bendahara_nip text,
  jumlah_siswa integer NOT NULL DEFAULT 0 CHECK (jumlah_siswa >= 0),
  tahun_anggaran integer NOT NULL DEFAULT extract(year from now())::int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text,
  school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profiles_school_idx ON public.profiles(school_id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, school_id, role)
);
CREATE INDEX user_roles_user_idx ON public.user_roles(user_id);
CREATE INDEX user_roles_school_idx ON public.user_roles(school_id);

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  user_name text,
  action text NOT NULL,
  entity text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_school_idx ON public.activity_logs(school_id, created_at DESC);

GRANT SELECT, UPDATE ON public.schools TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.schools, public.profiles, public.user_roles, public.activity_logs TO service_role;

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Helpers
CREATE OR REPLACE FUNCTION public.has_school_role(_user_id uuid, _school_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND school_id = _school_id AND role = _role
      AND (expires_at IS NULL OR expires_at > now()))
$$;

CREATE OR REPLACE FUNCTION public.is_school_member(_user_id uuid, _school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND school_id = _school_id
      AND (expires_at IS NULL OR expires_at > now()))
$$;

REVOKE EXECUTE ON FUNCTION public.has_school_role(uuid, uuid, public.app_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_school_member(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_school_role(uuid, uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_school_member(uuid, uuid) TO authenticated, service_role;

-- Policies
CREATE POLICY "Members read their school" ON public.schools FOR SELECT TO authenticated
  USING (public.is_school_member(auth.uid(), id));
CREATE POLICY "Operator updates school" ON public.schools FOR UPDATE TO authenticated
  USING (public.has_school_role(auth.uid(), id, 'operator'))
  WITH CHECK (public.has_school_role(auth.uid(), id, 'operator'));

CREATE POLICY "Read own profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());
CREATE POLICY "Operator reads school profiles" ON public.profiles FOR SELECT TO authenticated
  USING (school_id IS NOT NULL AND public.has_school_role(auth.uid(), school_id, 'operator'));
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "Read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Operator reads school roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_school_role(auth.uid(), school_id, 'operator'));

CREATE POLICY "Members write own log" ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_school_member(auth.uid(), school_id));
CREATE POLICY "Operator/Kepala/Pengawas read logs" ON public.activity_logs FOR SELECT TO authenticated
  USING (public.has_school_role(auth.uid(), school_id, 'operator')
      OR public.has_school_role(auth.uid(), school_id, 'kepala')
      OR public.has_school_role(auth.uid(), school_id, 'pengawas'));

-- Prevent profile school_id tampering by user
CREATE OR REPLACE FUNCTION public.protect_profile_school()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    NEW.school_id := OLD.school_id;
    NEW.email := OLD.email;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_school();

-- Demo school
INSERT INTO public.schools (id, nama, npsn, alamat, kepala_nama, kepala_nip, bendahara_nama, bendahara_nip, jumlah_siswa, tahun_anggaran)
VALUES ('11111111-1111-1111-1111-111111111111', 'RA Al-Hikmah', '69912345',
 'Jl. Masjid Raya No. 12, Kel. Sukamaju, Kec. Cibeunying, Kota Bandung', 'Hj. Siti Aminah, S.Pd.I', '-', 'Nurul Fadilah, S.E.', '-', 64, 2026);

-- Signup: create profile; first user becomes operator of demo school
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE demo uuid := '11111111-1111-1111-1111-111111111111';
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), NEW.email);
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE school_id = demo AND role = 'operator') THEN
    UPDATE public.profiles SET school_id = demo WHERE id = NEW.id;
    INSERT INTO public.user_roles (user_id, school_id, role) VALUES (NEW.id, demo, 'operator');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
