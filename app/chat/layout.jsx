export const metadata = {
  title: "José · Ortega Automotores",
  robots: { index: false, follow: false },
};

export default function DisenoDelChat({ children }) {
  return (
    <div className="flex h-screen h-dvh flex-col bg-[#0b0b0b] bg-[url('/chat/fondo.svg')] bg-[length:280px_280px] text-white">
      {children}
    </div>
  );
}
