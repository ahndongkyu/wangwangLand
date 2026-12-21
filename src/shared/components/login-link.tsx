"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ComponentProps } from "react"
import { loginHref } from "@/features/members/lib/login-return"

/** 로그인 링크: 로그인(가입)을 마치면 지금 보던 화면으로 돌아온다. */
export function LoginLink(props: Omit<ComponentProps<typeof Link>, "href">) {
  const pathname = usePathname()
  return <Link href={loginHref(pathname ?? "/")} {...props} />
}
