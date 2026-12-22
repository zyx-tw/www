import { cn } from "../lib/utils"
import { enterRow } from "../lib/layout"

/**
 * The page title at hero size. It decodes in with the rest of the page
 * (page-decode).
 */
export function HeroTitle({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  return (
    <h1
      className={cn(
        "text-headline font-medium tracking-tight text-pretty text-foreground",
        className
      )}
    >
      {text}
    </h1>
  )
}

/**
 * Title and an optional muted subtitle, 12 px apart, entering as rows 1 and
 * 2. The page decides what follows and how far away; its first block is
 * row 3.
 */
export function Hero({
  title,
  subtitle,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <div className={enterRow(1)}>{title}</div>
      {subtitle && (
        <p className={cn("mt-(--row) text-muted-foreground", enterRow(2))}>
          {subtitle}
        </p>
      )}
    </div>
  )
}
