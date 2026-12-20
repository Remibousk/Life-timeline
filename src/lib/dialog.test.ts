import { describe, expect, it, vi } from 'vitest';
import { LOCAL_ESCAPE_ATTRIBUTE, keepDialogOpenForLocalEscape, localEscapeProps } from './dialog';

function fakeTarget(insideLocalEscape: boolean) {
  return {
    closest: (selector: string) =>
      insideLocalEscape && selector === `[${LOCAL_ESCAPE_ATTRIBUTE}]` ? {} : null,
  } as unknown as EventTarget;
}

describe('keepDialogOpenForLocalEscape', () => {
  it('prevents dialog dismissal when Escape comes from a local-escape field', () => {
    const preventDefault = vi.fn();
    keepDialogOpenForLocalEscape({ target: fakeTarget(true), preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it('lets Escape close the dialog from anywhere else', () => {
    const preventDefault = vi.fn();
    keepDialogOpenForLocalEscape({ target: fakeTarget(false), preventDefault });
    keepDialogOpenForLocalEscape({ target: null, preventDefault });
    keepDialogOpenForLocalEscape({ target: {} as EventTarget, preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('exposes spreadable props carrying the marker attribute', () => {
    expect(localEscapeProps).toEqual({ [LOCAL_ESCAPE_ATTRIBUTE]: '' });
  });
});
