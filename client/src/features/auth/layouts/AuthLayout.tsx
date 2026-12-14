import type { ReactNode } from 'react';
import { useTheme } from '../../../hooks/useTheme';
import '../../../styles/layouts/AuthLayout.scss';
import { AppIcon, DarkThemeIcon, LightThemeIcon } from '../../../assets/ExportIcons';

export type AuthLayoutVariant = 'login' | 'register';

interface AuthLayoutProps {
  variant: AuthLayoutVariant;
  title: string;
  subtitle: string;
  children: ReactNode;
}

function HeroFeatureLock() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4.667 7.333V5.333a3.333 3.333 0 116.666 0v2"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <rect x="3" y="7.333" width="10" height="6.667" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function HeroFeatureZap() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M9.333 1.333L4 8.667h4l-1.333 6 5.333-7.333H8l1.333-6z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const LoginHero = () => (
  <div className="auth-layout__hero-inner auth-layout__hero-inner--login">
    <span className="auth-layout__pill">
      <span className="auth-layout__pill-dot" aria-hidden />
      Talk in real time
    </span>
    <h2 className="auth-layout__hero-title">
      Minimalist. Zero friction. Fast.
    </h2>
    <p className="auth-layout__hero-text">
      Plain bubbles, read receipts, and typing cues—everything you need, none of the clutter.
    </p>
    <div className="auth-layout__swatches" aria-hidden>
      <span className="auth-layout__swatch auth-layout__swatch--a" />
      <span className="auth-layout__swatch auth-layout__swatch--b" />
      <span className="auth-layout__swatch auth-layout__swatch--c" />
      <span className="auth-layout__swatch auth-layout__swatch--d" />
    </div>
  </div>
);

const RegisterHero = ({ iconColor }: { iconColor: string }) => (
  <div className="auth-layout__hero-inner auth-layout__hero-inner--register">
    <div className="auth-layout__hero-brand">
      <AppIcon iconColor={iconColor} />
      <span>PYNKX</span>
    </div>
    <h2 className="auth-layout__hero-title">Your circle, zero noise.</h2>
    <p className="auth-layout__hero-text">
      Invite-only rooms, crisp delivery, and a calm sidebar built for small groups and direct lines.
    </p>
    <ul className="auth-layout__features">
      <li>
        <span className="auth-layout__feature-icon">
          <HeroFeatureLock />
        </span>
        End-to-end encrypted by default
      </li>
      <li>
        <span className="auth-layout__feature-icon">
          <HeroFeatureZap />
        </span>
        Sub-50ms real-time delivery
      </li>
    </ul>
  </div>
);

export const AuthLayout = ({ variant, title, subtitle, children }: AuthLayoutProps) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <main className={`auth-layout auth-layout--${variant}`}>
      <aside className="auth-layout__hero" aria-hidden={false}>
        {variant === 'login' ? <LoginHero /> : <RegisterHero iconColor={theme === 'light' ? '#ffffff' : '#171119'} />}
      </aside>

      <section className="auth-layout__panel">
        <button
          type="button"
          className="auth-layout__theme-btn"
          onClick={toggleTheme}
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <DarkThemeIcon /> : <LightThemeIcon />}
        </button>

        <div className="auth-layout__panel-inner">
          <header className="auth-layout__panel-header">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>

          <div className="auth-layout__form-card">{children}</div>
        </div>
      </section>
    </main>
  );
};