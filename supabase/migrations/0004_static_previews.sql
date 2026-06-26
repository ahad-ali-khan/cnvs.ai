-- Add preview_url column to projects
ALTER TABLE projects ADD COLUMN IF NOT EXISTS preview_url TEXT;

-- Create storage bucket for previews
INSERT INTO storage.buckets (id, name, public) VALUES ('project-previews', 'project-previews', true) ON CONFLICT (id) DO NOTHING;

-- Policy: Public Read
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING ( bucket_id = 'project-previews' );

-- Policy: Authenticated Insert (Users can upload their own previews)
CREATE POLICY "Authenticated Insert" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'project-previews'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Authenticated Update
CREATE POLICY "Authenticated Update" ON storage.objects FOR UPDATE USING (
    bucket_id = 'project-previews'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Authenticated Delete
CREATE POLICY "Authenticated Delete" ON storage.objects FOR DELETE USING (
    bucket_id = 'project-previews'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
