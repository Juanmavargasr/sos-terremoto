"use client";

import React, { useState, useEffect } from "react";
import {
  AArrowUp,
  AArrowDown,
  Eye,
  Type,
  RotateCcw,
  Sparkles,
} from "lucide-react";

export type FontSizeLevel = "normal" | "lg" | "xl";

export function AccessibilityToolbar() {
  const [fontSize, setFontSize] = useState<FontSizeLevel>("normal");
  const [highContrast, setHighContrast] = useState(false);
  const [readableFont, setReadableFont] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const savedFont = localStorage.getItem("sos_a11y_font_size") as FontSizeLevel;
      const savedContrast = localStorage.getItem("sos_a11y_high_contrast") === "true";
      const savedReadable = localStorage.getItem("sos_a11y_readable_font") === "true";

      if (savedFont) setFontSize(savedFont);
      if (savedContrast) setHighContrast(savedContrast);
      if (savedReadable) setReadableFont(savedReadable);
    } catch {
      // localStorage not available
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-font-size", fontSize);
    root.setAttribute("data-high-contrast", highContrast ? "true" : "false");
    root.setAttribute("data-readable-font", readableFont ? "true" : "false");

    try {
      localStorage.setItem("sos_a11y_font_size", fontSize);
      localStorage.setItem("sos_a11y_high_contrast", String(highContrast));
      localStorage.setItem("sos_a11y_readable_font", String(readableFont));
    } catch {
      // ignore
    }
  }, [fontSize, highContrast, readableFont]);

  const cycleFontSize = (direction: "up" | "down") => {
    if (direction === "up") {
      if (fontSize === "normal") setFontSize("lg");
      else if (fontSize === "lg") setFontSize("xl");
    } else {
      if (fontSize === "xl") setFontSize("lg");
      else if (fontSize === "lg") setFontSize("normal");
    }
  };

  const resetAll = () => {
    setFontSize("normal");
    setHighContrast(false);
    setReadableFont(false);
  };

  return (
    <aside aria-label="Herramientas de accesibilidad" className="a11y-container">
      <button
        className="a11y-toggle-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        title="Opciones de Accesibilidad"
      >
        <Eye size={18} />
        <span>Accesibilidad</span>
      </button>

      {isOpen && (
        <div className="a11y-panel card">
          <div className="a11y-header">
            <strong>Accesibilidad visual</strong>
            <button className="a11y-close-btn" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          <div className="a11y-section">
            <label className="a11y-label">Tamaño de letra</label>
            <div className="a11y-btn-group">
              <button
                className={`a11y-btn ${fontSize === "normal" ? "active" : ""}`}
                onClick={() => cycleFontSize("down")}
                disabled={fontSize === "normal"}
                title="Reducir texto"
              >
                <AArrowDown size={16} /> A-
              </button>
              <button
                className={`a11y-btn ${fontSize !== "normal" ? "active" : ""}`}
                onClick={() => cycleFontSize("up")}
                disabled={fontSize === "xl"}
                title="Aumentar texto"
              >
                <AArrowUp size={16} /> A+
              </button>
            </div>
          </div>

          <div className="a11y-section">
            <label className="a11y-label">Modos de lectura</label>
            <div className="a11y-btn-grid">
              <button
                className={`a11y-btn ${highContrast ? "active" : ""}`}
                onClick={() => setHighContrast((prev) => !prev)}
              >
                <Eye size={15} />
                <span>Alto contraste</span>
              </button>
              <button
                className={`a11y-btn ${readableFont ? "active" : ""}`}
                onClick={() => setReadableFont((prev) => !prev)}
              >
                <Type size={15} />
                <span>Lectura fácil</span>
              </button>
            </div>
          </div>

          {(fontSize !== "normal" || highContrast || readableFont) && (
            <button className="a11y-reset-btn" onClick={resetAll}>
              <RotateCcw size={14} />
              <span>Restablecer ajustes</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
