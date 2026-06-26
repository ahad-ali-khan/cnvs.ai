-- Create storage bucket for generated thumbnails
INSERT INTO storage.buckets (id, name, public) VALUES ('project-thumbnails', 'project-thumbnails', true) ON CONFLICT (id) DO NOTHING;

-- Policy: Public Read
CREATE POLICY "Public Access Thumbnails" ON storage.objects FOR SELECT USING ( bucket_id = 'project-thumbnails' );

-- Policy: Authenticated Insert
CREATE POLICY "Authenticated Insert Thumbnails" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'project-thumbnails'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Authenticated Update
CREATE POLICY "Authenticated Update Thumbnails" ON storage.objects FOR UPDATE USING (
    bucket_id = 'project-thumbnails'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Authenticated Delete
CREATE POLICY "Authenticated Delete Thumbnails" ON storage.objects FOR DELETE USING (
    bucket_id = 'project-thumbnails'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
