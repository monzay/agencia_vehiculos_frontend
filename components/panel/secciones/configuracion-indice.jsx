import { ChevronRight, Clock, CreditCard, FileText, Landmark, MapPin, MessageSquareShare, ShieldCheck, UserCog, Users } from "lucide-react";
import { GRUPOS } from "@/lib/configuracion-indice";
import { cn } from "@/lib/utilidades";
import { idDelIndice } from "./configuracion-ui";

const ICONOS = {
  ubicacion: MapPin,
  horarios: Clock,
  financiacion: Landmark,
  medios: CreditCard,
  garantia: ShieldCheck,
  reparto: Users,
  "chat-web": MessageSquareShare,
  credito: FileText,
  "mis-datos": UserCog,
};

function ItemDelIndice({ parte, linea, elegida, onElegir }) {
  const Icono = ICONOS[parte.id];
  return (
    <button
      type="button"
      id={idDelIndice(parte.id)}
      aria-current={elegida ? "true" : undefined}
      onClick={() => onElegir(parte.id)}
      className="grid w-full grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-lg px-3 py-2.5 text-left text-sm outline-none hover:bg-secondary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=true]:bg-secondary max-lg:aria-[current=true]:bg-transparent"
    >
      <Icono className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="truncate font-medium">{parte.etiqueta}</span>
      <ChevronRight className="size-4 text-muted-foreground lg:hidden" aria-hidden="true" />
      <span className={cn("col-span-2 col-start-2 truncate text-xs", linea.aviso ? "text-amber-500" : "text-muted-foreground")}>{linea.texto}</span>
    </button>
  );
}

// El índice de Configuración. Desde 1024 px es una columna del encabezado al pie, fija al bajar la página.
// Los márgenes negativos anulan el relleno de <main>; pl-1 deja lugar al anillo de foco.
export function IndiceConfiguracion({ lineas, elegida, onElegir, className }) {
  return (
    <nav
      aria-label="Secciones de Configuración"
      className={cn("space-y-5 lg:sticky lg:top-16 lg:-my-6 lg:-ml-4 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:[scrollbar-width:thin] lg:border-r lg:border-border lg:pt-6 lg:pb-2 lg:pl-1 lg:pr-3", className)}
    >
      {GRUPOS.map((grupo) => (
        <div key={grupo.id} role="group" aria-labelledby={`configuracion-grupo-${grupo.id}`}>
          <h3 id={`configuracion-grupo-${grupo.id}`} className="mb-1 px-3 text-xs font-medium text-muted-foreground">
            {grupo.etiqueta}
          </h3>
          <ul className="space-y-0.5">
            {grupo.partes.map((parte) => (
              <li key={parte.id}>
                <ItemDelIndice parte={parte} linea={lineas[parte.id]} elegida={elegida === parte.id} onElegir={onElegir} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
