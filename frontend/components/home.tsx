"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "@radix-ui/react-icons";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ApiError } from "@/lib/api";
import type { CurrentUser } from "@/lib/schemas";
import { useCurrentUser } from "@/lib/use-current-user";
import { FormError } from "@/components/auth-form";
import { HomeScene } from "@/components/home/home-scene";
import { LoadingScreen } from "@/components/loading-screen";
import { Button } from "@/components/ui/button";

const primaryAction =
  "group inline-flex h-12 items-center justify-between gap-6 rounded-md bg-[#f6f2ea] px-6 text-copy-14 font-medium text-[#141312] outline-none transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white focus-visible:ring-2 focus-visible:ring-[#e095a4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e0d0c] active:scale-[0.98] sm:min-w-48";
const secondaryAction =
  "group inline-flex h-12 items-center justify-between gap-6 rounded-md border border-[#f6f2ea]/25 bg-[#f6f2ea]/[0.04] px-6 text-copy-14 font-medium text-[#f6f2ea] outline-none backdrop-blur-xs transition-[background-color,border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[#f6f2ea]/55 hover:bg-[#f6f2ea]/[0.1] focus-visible:ring-2 focus-visible:ring-[#e095a4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e0d0c] active:scale-[0.98] sm:min-w-48";
const textAction =
  "group inline-flex items-center gap-2 rounded-sm text-copy-13 font-medium text-[#b9b2a6] outline-none transition-colors hover:text-[#f6f2ea] focus-visible:ring-2 focus-visible:ring-[#e095a4] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0e0d0c]";

function EntryActions() {
  return (
    <nav aria-label="账户入口" className="mt-9">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className={primaryAction}>
          登录现有账号
          <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
        <Link href="/register" className={secondaryAction}>
          注册教师账号
          <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
      </div>
      <Link href="/init" className={`${textAction} mt-5`}>
        首次使用，初始化学校
        <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </nav>
  );
}

function GuestHome({ error, retry }: { error: unknown; retry: () => void }) {
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll();
  // The page is four viewports tall; q counts viewports scrolled.
  const q = useTransform(scrollYProgress, [0, 1], [0, 3]);
  const firstOpacity = useTransform(q, [0.3, 0.65], [1, 0]);
  const firstY = useTransform(q, [0.3, 0.65], [0, -48]);
  const secondOpacity = useTransform(q, [0.75, 1.05, 1.5, 1.8], [0, 1, 1, 0]);
  const secondY = useTransform(q, [0.75, 1.05, 1.5, 1.8], [40, 0, 0, -40]);
  const thirdOpacity = useTransform(q, [2.3, 2.75], [0, 1]);
  const thirdY = useTransform(q, [2.3, 2.75], [40, 0]);

  const stageClass = reduced ? "relative flex h-dvh items-center" : "relative h-[150dvh]";
  const pinClass = reduced ? "flex w-full items-center" : "sticky top-0 flex h-dvh w-full items-center";

  return (
    <div className="relative bg-[#0e0d0c] text-[#f6f2ea] selection:bg-[#c56473] selection:text-white">
      <HomeScene reducedMotion={reduced} />
      <div
        className="pointer-events-none fixed inset-0 z-[1] bg-[linear-gradient(90deg,rgba(12,11,10,0.84)_0%,rgba(12,11,10,0.6)_30%,rgba(12,11,10,0)_62%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 z-[1] bg-[linear-gradient(0deg,rgba(12,11,10,0.7)_0%,rgba(12,11,10,0)_28%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 z-[1] bg-[linear-gradient(180deg,rgba(12,11,10,0.9)_0%,rgba(12,11,10,0.62)_42%,rgba(12,11,10,0)_78%)] lg:hidden"
        aria-hidden="true"
      />

      <header className="fixed inset-x-0 top-0 z-20">
        <div className="mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#e095a4]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e0d0c]"
          >
            <span className="grid size-9 place-items-center rounded-md border border-[#c56473] bg-[#c56473] font-serif text-copy-15 font-medium text-white">题</span>
            <span className="grid gap-0.5">
              <span className="font-serif text-copy-16 font-medium tracking-[0.06em] text-[#f6f2ea]">校本题库</span>
              <span className="hidden text-caption-10 tracking-[0.12em] text-[#9c958a] sm:block">学校专属工作区</span>
            </span>
          </Link>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-md border border-[#f6f2ea]/25 px-4 text-label-12 font-medium text-[#f6f2ea] outline-none transition-colors hover:border-[#f6f2ea]/55 hover:bg-[#f6f2ea]/[0.08] focus-visible:ring-2 focus-visible:ring-[#e095a4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e0d0c]"
          >
            登录
          </Link>
        </div>
      </header>

      <main className="relative z-10">
        <section className={stageClass}>
          <motion.div className={pinClass} style={reduced ? undefined : { opacity: firstOpacity, y: firstY }}>
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
              <div className="max-w-2xl">
                <p className="motion-fade flex items-center gap-3 text-caption-10 font-medium uppercase tracking-[0.2em] text-[#b9b2a6]">
                  <span className="size-1.5 rounded-full bg-[#c56473]" aria-hidden="true" />
                  学校专属题库与组卷系统
                </p>
                <h1 className="motion-rise mt-7 font-serif text-[clamp(34px,5vw,66px)] font-medium leading-[1.14] tracking-[0.02em] text-[#f7f4ee] [--motion-delay:90ms]">
                  从真实题目开始，
                  <br />
                  完成每一份校本试卷。
                </h1>
                <p className="motion-rise mt-7 max-w-md text-copy-15 leading-8 text-[#cfc8bd] [--motion-delay:180ms]">
                  管理员初始化学校，教师凭学校代码注册。
                </p>
                <div className="motion-rise [--motion-delay:270ms]">
                  <EntryActions />
                </div>
                {error ? (
                  <div className="motion-rise mt-7 max-w-md [--motion-delay:360ms]">
                    <FormError error={error} />
                    <Button variant="outline" size="sm" className="mt-3" onClick={retry}>
                      重新获取会话
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>
        </section>

        <section className={stageClass}>
          <motion.div className={pinClass} style={reduced ? undefined : { opacity: secondOpacity, y: secondY }}>
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
              <p className="max-w-xl font-serif text-[clamp(30px,3.8vw,54px)] font-medium leading-[1.2] tracking-[0.02em] text-[#f7f4ee]">
                从题库到试卷。
              </p>
            </div>
          </motion.div>
        </section>

        <section className="relative flex h-dvh items-center">
          <motion.div className="flex w-full items-center max-lg:items-start max-lg:pt-28" style={reduced ? undefined : { opacity: thirdOpacity, y: thirdY }}>
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
              <div className="max-w-xl">
                <p className="font-serif text-[clamp(24px,2.6vw,36px)] font-medium leading-[1.4] tracking-[0.02em] text-[#f7f4ee]">
                  登录后，页面仅展示当前账号与所属学校的真实信息。
                </p>
                <EntryActions />
                <p className="mt-9 max-w-md border-t border-[#f6f2ea]/15 pt-5 text-label-12 leading-6 text-[#9c958a]">
                  学校代码由管理员初始化后获得。系统不会在浏览器中读取或保存 JWT。
                </p>
              </div>
            </div>
          </motion.div>
        </section>
      </main>
    </div>
  );
}

function AuthenticatedHome({ user }: { user: CurrentUser }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(user.role === "admin" ? "/admin/dashboard" : "/teacher/dashboard");
  }, [router, user.role]);
  return <LoadingScreen />;
}

export function Home() {
  const currentUser = useCurrentUser();
  if (currentUser.isPending) return <LoadingScreen />;
  if (currentUser.data) return <AuthenticatedHome user={currentUser.data} />;
  const isUnauthorized = currentUser.error instanceof ApiError && currentUser.error.status === 401;
  return <GuestHome error={isUnauthorized ? null : currentUser.error} retry={() => { void currentUser.refetch(); }} />;
}
