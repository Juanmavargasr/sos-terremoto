"use client";

import { useEffect, useState } from "react";

const CORAG_URL = "https://ayuda.corag.app";
const REDIRECT_SECONDS = 45;

export default function Home() {
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(timer);
          window.location.href = CORAG_URL;
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="container">
      <header className="top">
        <div className="logo">🆘</div>
        <div>
          <h1>SOS Terremoto</h1>
          <p>Gracias por formar parte de esta red de ayuda</p>
        </div>
      </header>

      <div className="card migration-card">
        <h2>🙏 Muchas gracias por tu labor</h2>
        <p className="migration-text">
          Queremos agradecerte de corazón por el trabajo y el compromiso que
          estás poniendo para ayudar a quienes más lo necesitan.
        </p>
        <p className="migration-text">
          Estamos trabajando para que <strong>toda la información llegue y se
          notifique a todas las personas</strong> y así poder apoyar de la
          mejor manera posible.
        </p>
        <p className="migration-text">
          Por eso, vamos a realizar una <strong>migración integral</strong> a
          la aplicación <strong>CORAG</strong>, donde toda la ayuda y la
          información seguirán funcionando de forma centralizada.
        </p>

        <div className="migration-actions">
          <a
            className="btn-primary migration-btn"
            href={CORAG_URL}
            target="_blank"
            rel="noreferrer"
          >
            Ir a CORAG
          </a>
          <p className="countdown">
            Serás redirigido a <strong>{CORAG_URL}</strong> en{" "}
            <span className="countdown-num">{seconds}</span> s…
          </p>
          <a className="migration-back" href="/ayuda">
            ← Seguir usando el tablero SOS Terremoto
          </a>
        </div>
      </div>
    </div>
  );
}
