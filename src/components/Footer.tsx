import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer
      className="mt-20 border-t"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo size="md" />
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              Decode Your Food. Own Your Choices. An AI-powered food label intelligence platform combining multimodal
              label reading with transparent, deterministic nutritional grading.
            </p>
            <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
              Informational tool only: Nutrigrade grades reflect overall nutritional profile per 100 g/ml based on
              Nutri-Score 2023, WHO, and FSSAI/ICMR reference principles — not food safety certifications or medical
              advice.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link to="/" className="hover:text-[var(--brand)] transition-colors">Home</Link></li>
              <li><Link to="/scan" className="hover:text-[var(--brand)] transition-colors">Food Scanner</Link></li>
              <li><Link to="/history" className="hover:text-[var(--brand)] transition-colors">Scan History</Link></li>
              <li><Link to="/contact" className="hover:text-[var(--brand)] transition-colors">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Methodology</h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link to="/about#grading" className="hover:text-[var(--brand)] transition-colors">A–D Grading System</Link></li>
              <li><Link to="/about#indicators" className="hover:text-[var(--brand)] transition-colors">Nutritional Indicators</Link></li>
              <li><Link to="/about#nova" className="hover:text-[var(--brand)] transition-colors">NOVA Classification</Link></li>
              <li><Link to="/about#claims" className="hover:text-[var(--brand)] transition-colors">Marketing Claims Check</Link></li>
            </ul>
          </div>
        </div>

        <div
          className="mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span>© {new Date().getFullYear()} Nutrigrade. Built for transparent food literacy.</span>
          <span>References: Nutri-Score 2023 · WHO Guidelines · FSSAI / ICMR-NIN · Open Food Facts</span>
        </div>
      </div>
    </footer>
  );
}
