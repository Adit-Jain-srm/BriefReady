declare module "pdfkit" {
  export function registerStdFonts(...fontData: unknown[]): void;
}

declare module "pdfkit/standard-fonts/Helvetica" {
  const font: unknown;
  export default font;
}

declare module "pdfkit/standard-fonts/HelveticaBold" {
  const font: unknown;
  export default font;
}

declare module "pdfkit/standard-fonts/HelveticaOblique" {
  const font: unknown;
  export default font;
}
