import { NextRequest, NextResponse } from 'next/server';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

export const maxDuration = 60; // Allow up to 60 seconds for screenshot

export async function POST(request: NextRequest) {
    try {
        const { html, width, height, type } = await request.json();

        if (!html) {
            return NextResponse.json(
                { success: false, error: 'No HTML content provided' },
                { status: 400 }
            );
        }

        // Determine if we're in development or production
        const isDev = process.env.NODE_ENV === 'development';

        let browser;

        if (isDev) {
            // In development, use Singleton pattern for local Chrome
            if (!(global as any)._browserInstance || !(global as any)._browserInstance.isConnected()) {
                console.log('[SCREENSHOT] Launching new Chrome instance...');
                const executablePath =
                    process.platform === 'darwin'
                        ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
                        : process.platform === 'win32'
                            ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
                            : '/usr/bin/google-chrome';

                (global as any)._browserInstance = await puppeteer.launch({
                    executablePath,
                    headless: true,
                    args: ['--no-sandbox', '--disable-setuid-sandbox'],
                });
            } else {
                console.log('[SCREENSHOT] Reusing existing Chrome instance');
            }
            browser = (global as any)._browserInstance;
        } else {
            // In production, use serverless Chrome (Serverless functions spin down anyway)
            browser = await puppeteer.launch({
                args: (chromium as any).args,
                defaultViewport: (chromium as any).defaultViewport,
                executablePath: await chromium.executablePath(),
                headless: (chromium as any).headless,
            });
        }

        const page = await browser.newPage();

        // Set viewport
        await page.setViewport({
            width: width || 1920,
            height: height || 1080,
        });

        // Set content and wait for network to be idle
        await page.setContent(html, {
            waitUntil: 'networkidle0',
            timeout: 30000,
        });

        // Wait for any animations or lazy-loaded content
        await page.evaluate(() => {
            return new Promise((resolve) => {
                setTimeout(resolve, 3000);
            });
        });

        // For full-page screenshots, scroll through page to trigger lazy content
        if (type !== 'thumbnail') {
            await page.evaluate(async () => {
                const scrollHeight = document.body.scrollHeight;
                const viewportHeight = window.innerHeight;
                let currentScroll = 0;

                while (currentScroll < scrollHeight) {
                    window.scrollTo(0, currentScroll);
                    await new Promise(r => setTimeout(r, 200));
                    currentScroll += viewportHeight;
                }

                window.scrollTo(0, 0);
            });

            // Final wait for animations
            await new Promise(r => setTimeout(r, 2000));
        }

        // Take screenshot
        const screenshot = await page.screenshot({
            type: type === 'thumbnail' ? 'jpeg' : 'png',
            quality: type === 'thumbnail' ? 75 : undefined,
            fullPage: type !== 'thumbnail',
            clip: type === 'thumbnail' ? {
                x: 0,
                y: 0,
                width: width || 1920,
                height: height || 1080
            } : undefined
        });

        // Only close browser in production or if it's not the singleton
        if (!isDev) {
            await (browser as any).close();
        } else {
            await page.close(); // Just close the tab in dev
        }

        // Return as base64
        return NextResponse.json({
            success: true,
            image: screenshot.toString('base64'),
        });

    } catch (error: any) {
        console.error('[SCREENSHOT API] Error:', error);
        return NextResponse.json(
            {
                success: false,
                error: error.message || 'Screenshot failed',
            },
            { status: 500 }
        );
    }
}
