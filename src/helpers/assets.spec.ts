import { destroyAssets, loadAssets, loadFont, loadStylesheet } from './assets';

class FontFaceMock {
  constructor(
    public family: string,
    public source: string,
    public descriptors?: FontFaceDescriptors
  ) {}

  public load(): Promise<FontFaceMock> {
    return this.family === 'Broken'
      ? Promise.reject(new Error('Font could not be loaded'))
      : Promise.resolve(this);
  }
}

const fonts = { add: vi.fn(), delete: vi.fn() };

function links(): HTMLLinkElement[] {
  return Array.from(document.head.querySelectorAll('link'));
}

function lastLink(): HTMLLinkElement {
  const elements = links();

  return elements[elements.length - 1];
}

beforeEach(() => {
  document.head.innerHTML = '';

  fonts.add.mockClear();
  fonts.delete.mockClear();

  (globalThis as any).FontFace = FontFaceMock;
  (document as any).fonts = fonts;
});

describe('loadStylesheet', () => {
  it('should inject the stylesheet and resolve when it loads', async () => {
    const promise = loadStylesheet('/theme.css');
    const link = lastLink();

    expect(link.rel).toBe('stylesheet');
    expect(link.getAttribute('href')).toBe('/theme.css');

    link.dispatchEvent(new Event('load'));

    const load = await promise;

    expect(links()).toHaveLength(1);

    load.destroy();

    expect(links()).toHaveLength(0);
  });

  it('should accept a stylesheet object', async () => {
    const promise = loadStylesheet({ href: '/store.css' });

    lastLink().dispatchEvent(new Event('load'));

    await promise;

    expect(lastLink().getAttribute('href')).toBe('/store.css');
  });

  it('should remove the stylesheet and reject when it fails', async () => {
    const promise = loadStylesheet('/broken.css');

    lastLink().dispatchEvent(new Event('error'));

    await expect(promise).rejects.toThrow('/broken.css');

    expect(links()).toHaveLength(0);
  });
});

describe('loadFont', () => {
  it('should register the font and remove it on destroy', async () => {
    const load = await loadFont({ family: 'Inter', source: '/inter.woff2' });

    expect(fonts.add).toHaveBeenCalledTimes(1);

    const [fontFace] = fonts.add.mock.calls[0];

    expect(fontFace.family).toBe('Inter');
    expect(fontFace.source).toBe("url('/inter.woff2')");

    load.destroy();

    expect(fonts.delete).toHaveBeenCalledWith(fontFace);
  });

  it('should keep a source already written as css', async () => {
    await loadFont({
      family: 'Inter',
      source: "url('/inter.woff2') format('woff2')"
    });

    const [fontFace] = fonts.add.mock.calls[0];

    expect(fontFace.source).toBe("url('/inter.woff2') format('woff2')");
  });

  it('should forward the descriptors', async () => {
    await loadFont({
      descriptors: { style: 'italic', weight: '700' },
      family: 'Inter',
      source: '/inter.woff2'
    });

    const [fontFace] = fonts.add.mock.calls[0];

    expect(fontFace.descriptors).toEqual({ style: 'italic', weight: '700' });
  });

  it('should reject when the font fails', async () => {
    await expect(
      loadFont({ family: 'Broken', source: '/broken.woff2' })
    ).rejects.toThrow('Font could not be loaded');

    expect(fonts.add).not.toHaveBeenCalled();
  });
});

describe('loadAssets', () => {
  it('should load every stylesheet and font', async () => {
    const promise = loadAssets({
      fonts: [{ family: 'Inter', source: '/inter.woff2' }],
      stylesheets: ['/theme.css', { href: '/store.css' }]
    });

    links().forEach((link) => link.dispatchEvent(new Event('load')));

    const loads = await promise;

    expect(loads).toHaveLength(3);
    expect(links()).toHaveLength(2);
    expect(fonts.add).toHaveBeenCalledTimes(1);

    destroyAssets(loads);

    expect(links()).toHaveLength(0);
    expect(fonts.delete).toHaveBeenCalledTimes(1);
  });

  it('should destroy every asset when a stylesheet fails', async () => {
    const promise = loadAssets({
      fonts: [{ family: 'Inter', source: '/inter.woff2' }],
      stylesheets: ['/theme.css', '/broken.css']
    });

    const [theme, broken] = links();

    theme.dispatchEvent(new Event('load'));
    broken.dispatchEvent(new Event('error'));

    await expect(promise).rejects.toThrow('/broken.css');

    expect(links()).toHaveLength(0);
    expect(fonts.delete).toHaveBeenCalledTimes(1);
  });

  it('should resolve when only a font fails', async () => {
    const promise = loadAssets({
      fonts: [{ family: 'Broken', source: '/broken.woff2' }],
      stylesheets: ['/theme.css']
    });

    lastLink().dispatchEvent(new Event('load'));

    const loads = await promise;

    expect(loads).toHaveLength(1);
    expect(links()).toHaveLength(1);
    expect(fonts.add).not.toHaveBeenCalled();
  });

  it('should resolve without assets to load', async () => {
    expect(await loadAssets({})).toHaveLength(0);
  });
});
