import type { ReactNode } from "react";
import { HomeChrome } from "./HomeChrome";
import { SiteFooter } from "./SiteFooter";
import styles from "./LegalPage.module.css";
import shell from "./HomeShell.module.css";
import { cn } from "@/lib/cn";

type Props = {
  title: string;
  children: ReactNode;
};

const LAST_UPDATED = "November 30, 2026";

/** Shared chrome + typography for /terms, /privacy, /refunds, /contact. */
export function LegalPage({ title, children }: Props) {
  return (
    <div className={cn("marketing-bw", styles.page, shell.ready)}>
      <HomeChrome />
      <main className={styles.main}>
        <h1 className={styles.h1}>{title}</h1>
        <p className={styles.updated}>Last updated: {LAST_UPDATED}</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section} id={id}>
      <h2 className={styles.h2}>{title}</h2>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

export { styles as legalStyles };
