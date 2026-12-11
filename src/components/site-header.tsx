import Link from "next/link";
import { ArrowRight, Github, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand";
import { ButtonLink } from "@/components/ui";

export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 text-sm text-mist-300 md:flex" aria-label="Main">
          <Link
            href="/#how-it-works"
            className="rounded-lg px-3 py-2 transition hover:bg-white/[0.06] hover:text-white"
          >
            How it works
          </Link>
          <Link
            href="/#security"
            className="rounded-lg px-3 py-2 transition hover:bg-white/[0.06] hover:text-white"
          >
            Security
          </Link>
          <Link
            href="/#limits"
            className="rounded-lg px-3 py-2 transition hover:bg-white/[0.06] hover:text-white"
          >
            Honest limits
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <ButtonLink href="/dashboard" size="sm" variant="primary">
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </ButtonLink>
          ) : (
            <>
              <ButtonLink
                href="/configure?mode=signin"
                size="sm"
                variant="ghost"
                className="hidden sm:inline-flex"
              >
                I have a token
              </ButtonLink>
              <ButtonLink href="/configure" size="sm" variant="primary">
                Create library
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-mist-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-electric-300" aria-hidden="true" />
          <span>
            Built for links you own or are authorized to use. DirectStream does not host media.
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono">v0.1.15</span>
          <a
            href="https://github.com/invinsiblesri/nuvio-directstream"
            className="inline-flex items-center gap-1.5 transition hover:text-mist-200"
            target="_blank"
            rel="noreferrer"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            Source
          </a>
        </div>
      </div>
    </footer>
  );
}
