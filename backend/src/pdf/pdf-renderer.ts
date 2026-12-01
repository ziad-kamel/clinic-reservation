import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Turns an HTML document into a PDF (card 4.3). Reused by later reports. */
export const PDF_RENDERER = Symbol('PDF_RENDERER');

export interface PdfRenderer {
  render(html: string): Promise<Buffer>;
}

// The parts of Puppeteer this service uses. Typed here so the API builds without Chromium's DOM typings.
interface RenderPage {
  setContent(html: string, options: { waitUntil: 'load'; timeout: number }): Promise<unknown>;
  evaluate(expression: string): Promise<unknown>;
  pdf(options: {
    format: 'A4';
    printBackground: boolean;
    margin: { top: string; right: string; bottom: string; left: string };
  }): Promise<Uint8Array>;
  close(): Promise<void>;
}
interface RenderBrowser {
  connected: boolean;
  newPage(): Promise<RenderPage>;
  close(): Promise<void>;
}
interface PuppeteerModule {
  default: {
    launch(options: {
      headless: boolean;
      executablePath?: string;
      args: string[];
    }): Promise<RenderBrowser>;
  };
}

/**
 * Renders with headless Chromium through Puppeteer. One browser is started on first use and reused.
 * PUPPETEER_EXECUTABLE_PATH points at an existing Chrome when the bundled one is not downloaded.
 * PDF_NO_SANDBOX=true is for containers that cannot run Chromium's sandbox.
 */
@Injectable()
export class PuppeteerPdfRenderer implements PdfRenderer, OnModuleDestroy {
  private browser: RenderBrowser | null = null;

  constructor(private readonly config: ConfigService) {}

  async render(html: string): Promise<Buffer> {
    const browser = await this.launch();
    const page = await browser.newPage();
    try {
      await page.setContent(html, { waitUntil: 'load', timeout: 30_000 });
      await page.evaluate('document.fonts.ready');
      const bytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '14mm', right: '14mm', bottom: '14mm', left: '14mm' },
      });
      return Buffer.from(bytes);
    } finally {
      await page.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.browser?.close();
  }

  private async launch(): Promise<RenderBrowser> {
    if (this.browser?.connected) {
      return this.browser;
    }
    try {
      const noSandbox = this.config.get<string>('PDF_NO_SANDBOX') === 'true';
      // Loaded on first use, so the API starts even where Chromium is not installed.
      const { default: puppeteer } = (await import('puppeteer')) as unknown as PuppeteerModule;
      this.browser = await puppeteer.launch({
        headless: true,
        executablePath: this.config.get<string>('PUPPETEER_EXECUTABLE_PATH') || undefined,
        args: noSandbox ? ['--no-sandbox', '--disable-setuid-sandbox'] : [],
      });
      return this.browser;
    } catch {
      throw new ServiceUnavailableException('PDF printing is not available on this server right now.');
    }
  }
}
