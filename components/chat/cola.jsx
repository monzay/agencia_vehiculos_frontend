/** Cola de la burbuja (8×13): del mismo color, pegada a la esquina de arriba del lado del autor. */
export function Cola({ esCliente }) {
  return (
    <svg aria-hidden="true" width="8" height="13" viewBox="0 0 8 13" className={`absolute top-0 ${esCliente ? "-right-[7px] fill-[#144d37]" : "-left-[7px] fill-[#242626]"}`}>
      <path d={esCliente ? "M0 0h8L0 13z" : "M8 0H0l8 13z"} />
    </svg>
  );
}
