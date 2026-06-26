import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { projectId, imageBase64 } = await request.json();

        if (!projectId || !imageBase64) {
            return NextResponse.json({ error: 'Missing projectId or imageBase64' }, { status: 400 });
        }

        // Verify user owns the project
        const { data: project } = await (supabase
            .from('projects')
            .select('user_id')
            .eq('id', projectId)
            .single() as any);

        if (!project) {
            return NextResponse.json({ error: 'Project not found' }, { status: 404 });
        }

        if (project.user_id !== user.id) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        let buffer = Buffer.from(imageBase64, 'base64') as any;

        console.log('[COMPRESSION] Original size:', (buffer.length / 1024).toFixed(2), 'KB');

        // First compression pass - high quality optimization
        buffer = await sharp(buffer)
            .jpeg({
                quality: 90,
                progressive: true,
                mozjpeg: true
            })
            .toBuffer();

        console.log('[COMPRESSION] After first pass:', (buffer.length / 1024).toFixed(2), 'KB');

        buffer = await sharp(buffer as any)
            .jpeg({
                quality: 85,
                progressive: true,
                mozjpeg: true
            })
            .toBuffer();

        console.log('[COMPRESSION] After second pass:', (buffer.length / 1024).toFixed(2), 'KB');

        // Upload to Supabase Storage
        const fileName = `${projectId}.jpg`;
        const { data, error } = await supabase.storage
            .from('project-thumbnails')
            .upload(fileName, buffer, {
                contentType: 'image/jpeg',
                upsert: true
            });

        if (error) {
            console.error('[UPLOAD THUMBNAIL] Storage error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
            .from('project-thumbnails')
            .getPublicUrl(fileName);

        const { error: updateError } = await (supabase
            .from('projects') as any)
            .update({ preview_url: publicUrl })
            .eq('id', projectId);

        if (updateError) {
            console.error('[UPLOAD THUMBNAIL] Update error:', updateError);
            return NextResponse.json({ error: updateError.message }, { status: 500 });
        }

        return NextResponse.json({ success: true, url: publicUrl });

    } catch (error: any) {
        console.error('[UPLOAD THUMBNAIL] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Upload failed' },
            { status: 500 }
        );
    }
}
