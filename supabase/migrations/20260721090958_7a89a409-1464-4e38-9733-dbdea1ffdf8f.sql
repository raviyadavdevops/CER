
CREATE POLICY "project-media read authenticated" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'project-media');

CREATE POLICY "project-media auth upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "project-media owner update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'project-media' AND owner = auth.uid());

CREATE POLICY "project-media owner delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'project-media' AND (owner = auth.uid() OR public.has_role(auth.uid(),'government')));

CREATE POLICY "project-media gov upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'project-media' AND public.has_role(auth.uid(),'government'));
