export async function watermarkImage(imageBlob: Blob): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(imageBlob);

        img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            if (!ctx) {
                reject(new Error('Could not get canvas context'));
                return;
            }

            canvas.width = img.width;
            canvas.height = img.height;

            // Draw original image
            ctx.drawImage(img, 0, 0);

            // Configure watermark style
            const fontSize = Math.max(24, Math.floor(img.width / 20));
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; // Semi-transparent white
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';

            // Add shadow for better visibility on light backgrounds
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetX = 1;
            ctx.shadowOffsetY = 1;

            // Draw text
            const padding = Math.max(10, Math.floor(img.width / 50));
            ctx.fillText('Made with CNVS Starter', canvas.width - padding, canvas.height - padding);

            canvas.toBlob((blob) => {
                if (blob) resolve(blob);
                else reject(new Error('Watermarking failed'));
            }, 'image/jpeg', 0.9);
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Failed to load image for watermarking'));
        };

        img.src = url;
    });
}
