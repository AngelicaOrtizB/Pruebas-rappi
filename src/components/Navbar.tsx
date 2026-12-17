import Link from "next/link";

export const APP_NOMBRE = "Rappi Insights"; // ← cambia el nombre aquí

export default function Navbar() {
  return (
    <nav className="sticky top-0 z-10 border-b border-stone-200 bg-white text-stone-800">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
        <span className="text-lg font-bold text-[#FF4940]">{APP_NOMBRE}</span>
        <Link href="/" className="rounded px-2 py-1 hover:bg-[#FFF3F2] hover:text-[#FF4940]">Dashboard</Link>
        <Link href="/chat" className="rounded px-2 py-1 hover:bg-[#FFF3F2] hover:text-[#FF4940]">Chat</Link>
      </div>
    </nav>
  );
}
