// Barra de desplazamiento fina y discreta para fondos oscuros.
// Chrome 121+ ignora ::-webkit-scrollbar si scrollbar-width/color no son auto,
// por eso esas dos propiedades solo se aplican donde no existe ::-webkit-scrollbar (Firefox).
const SIN_WEBKIT = "[@supports_not_selector(::-webkit-scrollbar)]";

export const BARRA_DISCRETA = [
  "[&::-webkit-scrollbar]:w-2",
  "[&::-webkit-scrollbar]:h-2",
  "[&::-webkit-scrollbar-button]:hidden",
  "[&::-webkit-scrollbar-track]:bg-transparent",
  "[&::-webkit-scrollbar-corner]:bg-transparent",
  "[&::-webkit-scrollbar-thumb]:rounded-full",
  "[&::-webkit-scrollbar-thumb]:border-2",
  "[&::-webkit-scrollbar-thumb]:border-solid",
  "[&::-webkit-scrollbar-thumb]:border-transparent",
  "[&::-webkit-scrollbar-thumb]:bg-clip-padding",
  "[&::-webkit-scrollbar-thumb]:bg-white/15",
  "[&::-webkit-scrollbar-thumb:hover]:bg-white/30",
  `${SIN_WEBKIT}:[scrollbar-width:thin]`,
  `${SIN_WEBKIT}:[scrollbar-color:rgb(255_255_255/0.15)_transparent]`,
].join(" ");
