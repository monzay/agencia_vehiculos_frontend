export function Cabecera() {
  return (
    <header className="flex items-center gap-3 border-b border-white/10 bg-[#1c1c1e] px-4 py-3 text-white">
      <div aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#2f6f4f] text-base font-semibold">
        J
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-[15px] font-semibold leading-tight">José · Ortega Automotores</h1>
        <p className="text-xs text-white/60">Asistente de ventas</p>
      </div>
    </header>
  );
}
