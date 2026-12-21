export interface AssetFont {
  family: string;
  source: string;
  descriptors?: FontFaceDescriptors;
}

export interface AssetLoad {
  destroy: () => void;
}

export interface AssetStylesheet {
  href: string;
}

export interface Assets {
  fonts?: AssetFont[];
  stylesheets?: (AssetStylesheet | string)[];
}

function fontSource(source: string): string {
  return source.includes('url(') || source.includes('local(')
    ? source
    : `url('${source}')`;
}

function fulfilled(results: PromiseSettledResult<AssetLoad>[]): AssetLoad[] {
  return results.reduce<AssetLoad[]>(
    (loads, result) =>
      result.status === 'fulfilled' ? [...loads, result.value] : loads,
    []
  );
}

function rejection(
  results: PromiseSettledResult<AssetLoad>[]
): Undefined<PromiseRejectedResult> {
  return results.find(
    (result): result is PromiseRejectedResult => result.status === 'rejected'
  );
}

export function loadStylesheet(
  stylesheet: AssetStylesheet | string
): Promise<AssetLoad> {
  const href = typeof stylesheet === 'string' ? stylesheet : stylesheet.href;

  return new Promise((resolve, reject) => {
    const element = document.createElement('link');

    const destroy = () => {
      element.remove();
    };

    element.rel = 'stylesheet';
    element.href = href;

    element.addEventListener('load', () => {
      resolve({ destroy });
    });

    element.addEventListener('error', () => {
      destroy();

      reject(new Error(`Stylesheet could not be loaded: ${href}`));
    });

    document.head.appendChild(element);
  });
}

export async function loadFont(font: AssetFont): Promise<AssetLoad> {
  const { descriptors, family, source } = font;

  const fontFace = new FontFace(family, fontSource(source), descriptors);

  await fontFace.load();

  document.fonts.add(fontFace);

  return {
    destroy: () => {
      document.fonts.delete(fontFace);
    }
  };
}

export function destroyAssets(loads: AssetLoad[]): void {
  loads.forEach(({ destroy }) => destroy());
}

export async function loadAssets(assets: Assets): Promise<AssetLoad[]> {
  const { fonts = [], stylesheets = [] } = assets;

  const [stylesheetResults, fontResults] = await Promise.all([
    Promise.allSettled(stylesheets.map(loadStylesheet)),
    Promise.allSettled(fonts.map(loadFont))
  ]);

  const loads = [...fulfilled(stylesheetResults), ...fulfilled(fontResults)];
  const failure = rejection(stylesheetResults);

  if (failure) {
    destroyAssets(loads);

    throw failure.reason;
  }

  return loads;
}
