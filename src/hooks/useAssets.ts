import { SealedPartial } from '@rolster/commons';
import { ReactNode, useEffect, useState } from 'react';
import {
  AssetLoad,
  Assets,
  destroyAssets,
  loadAssets
} from '../helpers/assets';

export class AssetsState extends SealedPartial<
  ReactNode,
  unknown,
  {
    failed: (error?: unknown) => ReactNode;
    idle: () => ReactNode;
    loaded: () => ReactNode;
    loading: () => ReactNode;
  }
> {
  public static failed(error: unknown): AssetsState {
    return new AssetsState('failed', error);
  }

  public static idle(): AssetsState {
    return new AssetsState('idle');
  }

  public static loaded(): AssetsState {
    return new AssetsState('loaded');
  }

  public static loading(): AssetsState {
    return new AssetsState('loading');
  }
}

function assetsKey(assets?: Assets | null): string {
  if (!assets) {
    return '';
  }

  const { fonts = [], stylesheets = [] } = assets;

  return JSON.stringify([
    stylesheets.map((stylesheet) =>
      typeof stylesheet === 'string' ? stylesheet : stylesheet.href
    ),
    fonts
  ]);
}

export function useAssets(assets?: Assets | null): AssetsState {
  const [state, setState] = useState(() =>
    assets ? AssetsState.loading() : AssetsState.idle()
  );

  const key = assetsKey(assets);

  useEffect(() => {
    if (!assets) {
      setState((state) => (state.is('idle') ? state : AssetsState.idle()));

      return;
    }

    let cancelled = false;
    let loads: AssetLoad[] = [];

    setState((state) => (state.is('loading') ? state : AssetsState.loading()));

    loadAssets(assets)
      .then((result) => {
        if (cancelled) {
          destroyAssets(result);

          return;
        }

        loads = result;

        setState(AssetsState.loaded());
      })
      .catch((error) => {
        if (!cancelled) {
          setState(AssetsState.failed(error));
        }
      });

    return () => {
      cancelled = true;

      destroyAssets(loads);
    };
  }, [key]);

  return state;
}
