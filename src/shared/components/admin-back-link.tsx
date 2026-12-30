"use client"

import Link from "next/link"

export function AdminBackLink({ href, children = "목록으로" }: { href: string; children?: React.ReactNode }) {
  return <Link href={href} className="mb-4 hidden min-h-touch items-center md:inline-flex text-sm text-muted-foreground hover:text-foreground">← {children}</Link>
}
