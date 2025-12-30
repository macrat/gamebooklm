import { useState } from "react";

import styles from "./InputArea.module.css";

export interface InputAreaProps {
  placeholder?: string;
  buttonText?: string;
  onSubmit: (value: string) => void;
  resetAfterSubmit?: boolean;
  disabled?: boolean;
}

export default function InputArea({
  placeholder = "",
  buttonText = "送信",
  onSubmit,
  disabled = false,
  resetAfterSubmit = true,
}: InputAreaProps) {
  const [value, setValue] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
        if (resetAfterSubmit) {
          setValue("");
        }
      }}
    >
      <textarea
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
      />
      <div className={styles.buttons}>
        <button
          type="submit"
          className="fill-button"
          disabled={disabled || value.trim() === ""}
        >
          {buttonText}
        </button>
      </div>
    </form>
  );
}
