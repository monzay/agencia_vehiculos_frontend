export const metadata = {
  title: "José · Ortega Automotores",
  robots: { index: false, follow: false },
};

export default function DisenoDelChat({ children }) {
  return <div className="flex h-screen h-dvh flex-col bg-[#0b0b0c] text-white">{children}</div>;
}
