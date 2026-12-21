import { act } from 'react';
import { renderHook } from '../testing';
import { AssetsState, useAssets } from './useAssets';

function links(): HTMLLinkElement[] {
  return Array.from(document.head.querySelectorAll('link'));
}

function lastLink(): HTMLLinkElement {
  const elements = links();

  return elements[elements.length - 1];
}

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function dispatch(name: string): void {
  act(() => {
    lastLink().dispatchEvent(new Event(name));
  });
}

beforeEach(() => {
  document.head.innerHTML = '';
});

describe('AssetsState', () => {
  it('should resolve the matching branch with when', () => {
    expect(AssetsState.idle().when({ idle: () => 'i' })).toBe('i');
    expect(AssetsState.loading().when({ loading: () => 'l' })).toBe('l');
    expect(AssetsState.loaded().is('loaded')).toBe(true);
    expect(
      AssetsState.failed(new Error('broken')).when({
        failed: (error) => (error as Error).message
      })
    ).toBe('broken');
  });
});

describe('useAssets', () => {
  it('should be idle without assets', () => {
    const { result } = renderHook(() => useAssets());

    expect(result.current.is('idle')).toBe(true);
    expect(links()).toHaveLength(0);
  });

  it('should be idle when the assets are null', () => {
    const { result } = renderHook(() => useAssets(null));

    expect(result.current.is('idle')).toBe(true);
  });

  it('should be loading until the stylesheet is injected', async () => {
    const { result } = renderHook(() =>
      useAssets({ stylesheets: ['/theme.css'] })
    );

    expect(result.current.is('loading')).toBe(true);
    expect(links()).toHaveLength(1);

    dispatch('load');

    await flush();

    expect(result.current.is('loaded')).toBe(true);
    expect(links()).toHaveLength(1);
  });

  it('should expose the failure of a stylesheet', async () => {
    const { result } = renderHook(() =>
      useAssets({ stylesheets: ['/broken.css'] })
    );

    dispatch('error');

    await flush();

    expect(result.current.is('failed')).toBe(true);
    expect(
      result.current.when({ failed: (error) => (error as Error).message })
    ).toContain('/broken.css');
    expect(links()).toHaveLength(0);
  });

  it('should remove the assets on unmount', async () => {
    const { unmount } = renderHook(() =>
      useAssets({ stylesheets: ['/theme.css'] })
    );

    dispatch('load');

    await flush();

    expect(links()).toHaveLength(1);

    unmount();

    expect(links()).toHaveLength(0);
  });

  it('should not reload equivalent assets on rerender', async () => {
    const { rerender } = renderHook(() =>
      useAssets({ stylesheets: ['/theme.css'] })
    );

    dispatch('load');

    await flush();

    rerender();

    await flush();

    expect(links()).toHaveLength(1);
  });
});
