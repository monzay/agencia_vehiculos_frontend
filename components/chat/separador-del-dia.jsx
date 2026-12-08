/** Chip centrado con el día. Es un `li` (hijo válido de la lista del chat); las pruebas buscan burbujas por su texto. */
export function SeparadorDelDia({ etiqueta }) {
  return (
    <li className="my-2 flex justify-center">
      <span className="rounded-lg bg-[#1d1f1f] px-3 py-1 text-xs text-white/80">{etiqueta}</span>
    </li>
  );
}
