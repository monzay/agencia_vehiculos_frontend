"use client";

export default function ErrorDelChat({ reset }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p role="alert" className="max-w-xs text-white/80">
        Algo salió mal con el chat.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-full bg-[#1d5a3c] px-5 py-2 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6fd3a0]"
      >
        Reintentar
      </button>
    </main>
  );
}
