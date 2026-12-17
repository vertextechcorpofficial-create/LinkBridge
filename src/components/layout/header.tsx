"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { Menu, X, Briefcase, ChevronDown, LayoutDashboard, FileText, LogOut } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"

import { Button } from "@/components/ui/button"
import { ThemeSelector } from "@/components/theme/ThemeSelector"
import { useThemeSettings } from "@/components/theme/useThemeSettings"
import { SeasonalLogoAccessory } from "@/components/seasonal/SeasonalBrandDecor"
import { cn, formatImageAssetUrl } from "@/lib/utils"
import { usePrimaryPlatformCompany } from "@/hooks/usePrimaryPlatformCompany"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type AuthUser = {
  name: string
  email?: string
  avatar?: string
  role: "client" | "freelancer" | "admin" | "school" | "other"
}

const PUBLIC_MOBILE_MENU_ID = "public-mobile-navigation"

const NAV_LINKS = [
  { href: "/find-jobs", label: "Find Jobs" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/companies", label: "Companies" },
  { href: "/career-advice", label: "Career Advice" },
  { href: "/about-us", label: "About Us" },
  { href: "/contact-us", label: "Contact Us" },
]

export function Header() {
  const pathname = usePathname()
  const { company } = usePrimaryPlatformCompany()
  const { activeSeasonMotif, activeMotifConfig, showSeasonalDecor } = useThemeSettings()
  const [isScrolled, setIsScrolled] = React.useState(false)
  const [mobileMenuPath, setMobileMenuPath] = React.useState<string | null>(null)
  const [user, setUser] = React.useState<AuthUser | null>(null)
  const [checkingAuth, setCheckingAuth] = React.useState(true)
  const mobileMenuButtonRef = React.useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion()
  const mobileMenuOpen = mobileMenuPath === pathname

  // Handle navbar styling on scroll
  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  React.useEffect(() => {
    if (!mobileMenuOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuPath(null)
        mobileMenuButtonRef.current?.focus()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [mobileMenuOpen])

  // Check logged-in user session safely via /api/auth/me
  React.useEffect(() => {
    async function checkAuth() {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" })
        if (!meRes.ok) {
          setCheckingAuth(false)
          return
        }

        const meJson = await meRes.json()
        if (!meJson?.authenticated) {
          setCheckingAuth(false)
          return
        }

        if (meJson.role === "employer") {
          const clientRes = await fetch("/api/client/company-profile", { cache: "no-store" })
          if (clientRes.ok) {
            const clientJson = await clientRes.json()
            if (clientJson.company) {
              const comp = clientJson.company
              const logo = comp.company_logo
                ? formatImageAssetUrl(comp.company_logo, {
                    width: 64,
                    height: 64,
                    fit: "cover",
                    quality: 80,
                  }) || ""
                : ""
              setUser({
                name: comp.company_name || "Client Portal",
                email: comp.company_email || "",
                avatar: logo,
                role: "client",
              })
              setCheckingAuth(false)
              return
            }
          }
          setUser({
            name: "Client Portal",
            email: "",
            avatar: "",
            role: "client",
          })
        } else if (meJson.role === "employee") {
          const freeRes = await fetch("/api/freelancer/profile", { cache: "no-store" })
          if (freeRes.ok) {
            const freeJson = await freeRes.json()
            if (freeJson.ok && freeJson.data) {
              const f = freeJson.data
              const name = `${f.user_fname || f.first_name || ""} ${f.user_lname || f.last_name || ""}`.trim() || "User"
              const rawAvatar = f.profile_image_url || f.profile_picture || ""
              const avatar = rawAvatar
                ? formatImageAssetUrl(rawAvatar, {
                    width: 64,
                    height: 64,
                    fit: "cover",
                    quality: 80,
                  }) || ""
                : ""
              setUser({
                name,
                email: f.user_email || f.email || "",
                avatar,
                role: "freelancer",
              })
              setCheckingAuth(false)
              return
            }
          }
          setUser({
            name: "Freelancer",
            email: "",
            avatar: "",
            role: "freelancer",
          })
        } else if (meJson.role === "admin") {
          setUser({
            name: "Administrator",
            email: "",
            avatar: "",
            role: "admin",
          })
        } else if (meJson.role === "school") {
          setUser({
            name: "School Admin",
            email: "",
            avatar: "",
            role: "school",
          })
        }
      } catch {
        // Ignore network errors for unauthenticated guests
      }
      setCheckingAuth(false)
    }
    checkAuth()
  }, [])

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" })
    } catch (err) {
      console.error("Logout error:", err)
    } finally {
      // PRIV-017: no client-side cookie expire here - /api/auth/logout already
      // cleared the HttpOnly auth cookie, and JS cannot overwrite it.
      window.location.href = "/login"
    }
  }

  const initials = user?.name
    ? user.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("")
    : "U"

  const showScrolledBg = isScrolled || mobileMenuOpen

  return (
    <motion.header
      initial={false}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`fixed top-0 w-full z-50 h-[72px] flex items-center border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out motion-reduce:transition-none ${
        showScrolledBg
          ? "bg-background/85 backdrop-blur-xl border-border/80 shadow-md shadow-primary/5"
          : "bg-transparent border-transparent shadow-none"
      }`}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
        <Link
          href="/"
          className="group flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <div
            className="relative flex items-center justify-center overflow-visible shrink-0"
            style={{ width: 32, height: 32, minWidth: 32, minHeight: 32 }}
          >
            {showSeasonalDecor && (activeMotifConfig || activeSeasonMotif) && (
              <SeasonalLogoAccessory
                config={activeMotifConfig}
                palette={activeSeasonMotif}
              />
            )}
            {company?.platform_icon &&
            (company.platform_icon.startsWith("/") ||
              company.platform_icon.startsWith("http") ||
              /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(company.platform_icon)) ? (
              <Image
                src={
                  formatImageAssetUrl(company.platform_icon, {
                    width: 64,
                    height: 64,
                    fit: "inside",
                    quality: 85,
                  }) || company.platform_icon
                }
                alt=""
                width={32}
                height={32}
                className="object-contain shrink-0"
                style={{ width: 32, height: 32, minWidth: 32, minHeight: 32 }}
                unoptimized
              />
            ) : (
              <Image
                src="/Link-Bridge-logo.png"
                alt=""
                width={32}
                height={32}
                className="object-contain shrink-0"
                style={{ width: 32, height: 32, minWidth: 32, minHeight: 32 }}
                unoptimized
                priority
              />
            )}
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">
            {company?.platform_name || "LinkBridge"}
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-8 font-medium text-sm">
          {NAV_LINKS.map(({ href, label }) => {
            const isActive = pathname === href || (href !== "/" && pathname?.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center transition-colors relative",
                  isActive
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
                {isActive && (
                  <motion.span
                    layoutId="active-header-nav-indicator"
                    className="absolute bottom-1.5 left-0 right-0 h-0.5 rounded-full bg-gradient-to-r from-primary to-info shadow-xs shadow-primary/30"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 30,
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-4">
          <ThemeSelector />

          {!checkingAuth && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex min-h-11 items-center gap-2.5 px-3 py-2 rounded-full hover:bg-muted cursor-pointer transition-all">
                  <div className="h-7 w-7 rounded-full border border-border/40 overflow-hidden relative shrink-0 bg-muted flex items-center justify-center font-bold text-xs">
                    {user.avatar ? (
                      <Image
                        src={user.avatar}
                        alt=""
                        width={28}
                        height={28}
                        className="w-full h-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="text-xs font-bold text-primary">{initials}</span>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-foreground max-w-[140px] truncate">
                    {user.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-1.5 shadow-xl rounded-xl border border-border bg-popover">
                <div className="px-3 py-2 border-b border-border/50 mb-1">
                  <p className="text-sm font-bold text-foreground truncate">{user.name}</p>
                  {user.email && <p className="text-xs text-muted-foreground truncate">{user.email}</p>}
                </div>

                {user.role === "client" ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/linkbridge/client/dashboard" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                        <LayoutDashboard className="w-4 h-4 text-muted-foreground" />
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/linkbridge/client/jobs" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                        <Briefcase className="w-4 h-4 text-muted-foreground" />
                        Manage Jobs
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : user.role === "admin" ? (
                  <DropdownMenuItem asChild>
                    <Link href="/linkbridge/admin" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                      <LayoutDashboard className="w-4 h-4 text-muted-foreground" />
                      Admin Portal
                    </Link>
                  </DropdownMenuItem>
                ) : user.role === "school" ? (
                  <DropdownMenuItem asChild>
                    <Link href="/linkbridge/school-admin" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                      <LayoutDashboard className="w-4 h-4 text-muted-foreground" />
                      School Portal
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/linkbridge/freelancer/dashboard" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                        <LayoutDashboard className="w-4 h-4 text-muted-foreground" />
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/linkbridge/freelancer/applications" className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 font-medium">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        My Applications
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}

                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="flex min-h-11 items-center gap-2.5 cursor-pointer rounded-lg py-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/30 font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="ghost" className="min-h-11 font-medium cursor-pointer text-foreground hover:bg-transparent hover:text-primary">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild className="min-h-11 rounded-full shadow-sm hover:shadow-md transition-all cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90">
                <Link href="/signup">Sign Up</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <div className="flex lg:hidden items-center gap-2">
          <ThemeSelector />
          <Button
            ref={mobileMenuButtonRef}
            type="button"
            variant="ghost"
            className="size-11 p-0 cursor-pointer text-foreground"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls={PUBLIC_MOBILE_MENU_ID}
            onClick={() => setMobileMenuPath(mobileMenuOpen ? null : pathname)}
          >
            <AnimatePresence mode="wait" initial={false}>
              {mobileMenuOpen ? (
                <motion.span
                  key="close-icon"
                  initial={shouldReduceMotion ? false : { opacity: 0, rotate: -90, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.8 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.15, ease: "easeOut" }}
                  className="inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </motion.span>
              ) : (
                <motion.span
                  key="menu-icon"
                  initial={shouldReduceMotion ? false : { opacity: 0, rotate: 90, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.8 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.15, ease: "easeOut" }}
                  className="inline-flex items-center justify-center"
                >
                  <Menu className="w-5 h-5" />
                </motion.span>
              )}
            </AnimatePresence>
          </Button>
        </div>
      </div>

      {/* Mobile Nav Dropdown */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              key="mobile-menu-backdrop"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
              onClick={() => setMobileMenuPath(null)}
              className="lg:hidden absolute inset-x-0 top-full h-dvh bg-black/25 backdrop-blur-[2px]"
            />
            <motion.nav
              key="mobile-menu-panel"
              id={PUBLIC_MOBILE_MENU_ID}
              aria-label="Mobile navigation"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
              onClick={() => setMobileMenuPath(null)}
              className="lg:hidden absolute top-full left-0 z-10 flex max-h-[calc(100dvh-5rem)] w-full flex-col overflow-y-auto overscroll-contain border-b border-border bg-background px-3 py-2.5 shadow-lg"
            >
              <div className="flex flex-col gap-0.5">
                {NAV_LINKS.map(({ href, label }) => {
                  const isActive = pathname === href || (href !== "/" && pathname?.startsWith(href));
                  return (
                    <Link
                      key={href}
                      href={href}
                      prefetch={false}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center text-sm font-medium transition-colors px-3 rounded-lg relative",
                        isActive
                          ? "text-primary font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-mobile-nav-indicator"
                          className="absolute inset-0 rounded-lg bg-primary/10 -z-10"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                        />
                      )}
                      {label}
                    </Link>
                  );
                })}
              </div>
              <hr className="my-2 border-border" />
              {user ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2.5 px-2 py-0.5 min-w-0">
                    <div className="h-8 w-8 rounded-full border border-border/40 overflow-hidden relative shrink-0 bg-muted flex items-center justify-center font-bold text-xs">
                      {user.avatar ? (
                        <Image
                          src={user.avatar}
                          alt=""
                          width={32}
                          height={32}
                          className="w-full h-full object-cover"
                          unoptimized
                        />
                      ) : (
                        <span className="text-xs font-bold text-primary">{initials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{user.name}</p>
                      {user.email && <p className="text-xs text-muted-foreground truncate">{user.email}</p>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {user.role === "client" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/client/dashboard">
                            <LayoutDashboard className="w-4 h-4 shrink-0" />
                            <span className="truncate">Dashboard</span>
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/client/jobs">
                            <Briefcase className="w-4 h-4 shrink-0" />
                            <span className="truncate">Manage Jobs</span>
                          </Link>
                        </Button>
                      </div>
                    ) : user.role === "admin" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/admin">
                            <LayoutDashboard className="w-4 h-4 shrink-0" />
                            <span className="truncate">Admin Portal</span>
                          </Link>
                        </Button>
                        <Button onClick={handleLogout} size="sm" variant="destructive" className="h-9 w-full justify-center gap-1.5 text-sm cursor-pointer">
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>Logout</span>
                        </Button>
                      </div>
                    ) : user.role === "school" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/school-admin">
                            <LayoutDashboard className="w-4 h-4 shrink-0" />
                            <span className="truncate">School Portal</span>
                          </Link>
                        </Button>
                        <Button onClick={handleLogout} size="sm" variant="destructive" className="h-9 w-full justify-center gap-1.5 text-sm cursor-pointer">
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>Logout</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/freelancer/dashboard">
                            <LayoutDashboard className="w-4 h-4 shrink-0" />
                            <span className="truncate">Dashboard</span>
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 text-sm cursor-pointer border-border text-foreground hover:bg-muted">
                          <Link href="/linkbridge/freelancer/applications">
                            <FileText className="w-4 h-4 shrink-0" />
                            <span className="truncate">Applications</span>
                          </Link>
                        </Button>
                      </div>
                    )}
                    {user.role !== "admin" && user.role !== "school" && (
                      <Button onClick={handleLogout} size="sm" variant="destructive" className="h-9 w-full justify-center gap-1.5 text-sm cursor-pointer">
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Logout</span>
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild size="sm" variant="outline" className="h-9 w-full justify-center text-sm cursor-pointer border-border text-foreground hover:bg-primary/10 hover:text-primary">
                    <Link href="/login">Log in</Link>
                  </Button>
                  <Button asChild size="sm" className="h-9 w-full justify-center text-sm cursor-pointer bg-primary text-primary-foreground">
                    <Link href="/signup">Sign Up</Link>
                  </Button>
                </div>
              )}
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </motion.header>
  )
}

