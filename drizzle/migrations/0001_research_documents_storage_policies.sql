
CREATE POLICY "rd read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'research-documents' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(),'admin')
    OR EXISTS (SELECT 1 FROM public.documents d WHERE d.storage_path = name AND d.proposal_id IS NOT NULL AND public.is_assigned_reviewer(d.proposal_id))
  ));
CREATE POLICY "rd insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'research-documents' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "rd delete" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'research-documents' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));
