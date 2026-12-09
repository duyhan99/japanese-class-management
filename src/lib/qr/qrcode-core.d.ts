// The encoder core of the `qrcode` package, without its PNG/canvas renderers
// (they need Node or a DOM). Only what src/lib/qr/matrix.ts uses.
declare module 'qrcode/lib/core/qrcode' {
  export function create(
    text: string,
    options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' },
  ): { modules: { size: number; data: Uint8Array } };
}
