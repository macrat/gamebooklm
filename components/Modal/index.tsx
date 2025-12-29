import { type ReactNode } from 'react';

import styles from './Modal.module.css';

export default function Modal({ children }: { children: ReactNode }) {
  return (
    <div className={styles.backdrop}>
      <div className={styles.modal}>
        {children}
      </div>
    </div>
  );
}
