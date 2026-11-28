// Estructura común de inicio de sesión y registro (clases .login del manual).
export default function AuthLayout({ children }) {
  return (
    <div className="login">
      <section className="login__hero">
        <h1>Cobertura de eventos</h1>
        <p>
          Solicita la cobertura de tus eventos y da seguimiento desde un solo
          lugar. Departamento de prensa y difusión.
        </p>
      </section>
      <section className="login__panel">{children}</section>
    </div>
  );
}
