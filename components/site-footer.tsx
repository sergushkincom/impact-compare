import type { ComponentType, SVGProps } from "react"
import { ArrowUpRight, BookOpen } from "lucide-react"

const REPO = "https://github.com/sergushkincom/impact-compare"

/** GitHub's mark (Octicons, MIT). Lucide no longer ships brand icons. */
function GitHubMark({ className }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

const LINKS: { label: string; href: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { label: "GitHub", href: REPO, Icon: GitHubMark },
  { label: "README", href: `${REPO}#readme`, Icon: BookOpen },
]

const link =
  "inline-flex items-center rounded-sm underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

/**
 * The prototype line stays as it is. The links sit beside it on a wide screen
 * and in a thin row under it on a narrow one. The bar stays at the bottom of
 * the viewport; the page content scrolls above it.
 */
export function SiteFooter() {
  return (
    <footer className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-2.5 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <p className="min-w-0 leading-relaxed">
          Relative is a design prototype. Every figure is fictional. Not affiliated with any vendor.
        </p>
        <nav
          aria-label="About this project"
          className="flex h-8 shrink-0 items-center justify-end gap-4 leading-4 max-sm:justify-between max-sm:gap-2"
        >
          {LINKS.map((item) => (
            <a key={item.label} href={item.href} target="_blank" rel="noreferrer" className={`${link} gap-1`}>
              <item.Icon aria-hidden="true" className="size-3.5 shrink-0" />
              {item.label}
            </a>
          ))}
          <a
            href="https://sergushkin.dev"
            target="_blank"
            rel="noreferrer"
            className={`${link} gap-0.5 whitespace-nowrap`}
          >
            Built by{" "}
            <span className="text-foreground">Denys Sergushkin</span>
            <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
          </a>
        </nav>
      </div>
    </footer>
  )
}
