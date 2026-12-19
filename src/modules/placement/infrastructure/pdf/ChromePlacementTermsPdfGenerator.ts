import fs from 'fs';
import puppeteer from 'puppeteer-core';
import { AppError } from '../../../../shared/errors/AppError';
import {
  IPlacementTermsPdfGenerator,
  RenderPlacementTermsPdfInput,
} from '../../application/ports/IPlacementTermsPdfGenerator';
import { renderPlacementTermsHtml } from './placementTermsTemplate';

const CHROME_CANDIDATES = [
  process.env['CHROME_PATH'],
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter((p): p is string => Boolean(p && p.trim() !== ''));

function resolveChromeExecutable(): string {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new AppError(
    'Headless browser executable not found for placement PDF rendering',
    503,
    'PDF_RENDERER_UNAVAILABLE'
  );
}

export class ChromePlacementTermsPdfGenerator implements IPlacementTermsPdfGenerator {
  async generate(input: RenderPlacementTermsPdfInput): Promise<Buffer> {
    const executablePath = resolveChromeExecutable();
    const html = await renderPlacementTermsHtml(input);
    const browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      const pdfBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
      });
      return Buffer.from(pdfBytes);
    } finally {
      await browser.close();
    }
  }
}

