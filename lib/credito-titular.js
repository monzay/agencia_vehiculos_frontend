// De quién es el CUIL que consultó el BCRA (`credito.titular`: un vínculo, o null si es del cliente).
export function textoDelTitular(titular) {
  if (!titular) return null;
  return titular === "otra persona" ? "CUIL de otra persona" : `CUIL de su ${titular}`;
}
