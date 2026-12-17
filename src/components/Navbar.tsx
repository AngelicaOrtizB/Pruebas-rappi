import Link from "next/link";

export const APP_NOMBRE = "Rappi Insights"; // ← cambia el nombre aquí

export default function Navbar() {
  return (
    <nav className="sticky top-0 z-10 bg-orange-500 text-white shadow">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
        <span className="text-lg font-bold">{APP_NOMBRE}</span>
        <Link href="/" className="rounded px-2 py-1 hover:bg-orange-600">Dashboard</Link>
        <Link href="/chat" className="rounded px-2 py-1 hover:bg-orange-600">Chat</Link>
      </div>
    </nav>
  );
}
