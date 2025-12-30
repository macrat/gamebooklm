import Link from "next/link";

import styles from "./Header.module.css";

export interface HeaderProps {
  title: string;
  backHref?: string;
}

export default function Header({ title, backHref }: HeaderProps) {
  return (
    <header className={styles.header}>
      {backHref && (
        <Link href={backHref} aria-label="Back" className={styles.backLink}>
          &lt;
        </Link>
      )}
      <span className={styles.title}>{title}</span>
    </header>
  );
}
