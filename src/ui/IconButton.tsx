import React from "react";

interface IconButtonProps {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Botón de icono con su nombre accesible y como ayuda emergente. */
export const IconButton = ({ label, onClick, pressed, className = "", children }: IconButtonProps): React.JSX.Element => (
  <button type="button" className={`icon-button ${className}`} aria-label={label} aria-pressed={pressed} data-tip={label} onClick={onClick}>
    {children}
  </button>
);
