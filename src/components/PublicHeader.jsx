import { Link } from "react-router-dom";

// Slim header for pages that anyone (including Google) can open without signing in.
export default function PublicHeader() {
  return (
    <header className="fixed top-0 left-0 w-full z-40 bg-bg/80 backdrop-blur-md border-b border-ink/5">
      <div className="max-w-3xl mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-black tracking-tight text-ink">
          UNI<span className="text-violet-400">LIB</span>
        </Link>
        <Link to="/" className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition">
          Sign in
        </Link>
      </div>
    </header>
  );
}
