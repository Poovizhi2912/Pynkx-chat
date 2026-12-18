import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorMessage } from '../../../components/ErrorMessage';
import { useAuth } from '../../../stores/authStore';
import { useToast } from '../../../stores/toastStore';
import { getApiErrorMessage } from '../../../services/api';
import { AuthLayout } from '../layouts/AuthLayout';
import '../../../styles/pages/AuthPages.scss';

function AuthArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3 8h9m0 0L9 5m3 3L9 11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PasskeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M4.5 14v-1.5a3.5 3.5 0 017 0V14"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path d="M11.5 6.5l2 2-1.5 1.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

export const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const { login } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      sessionStorage.setItem('post_login_welcome', '1');
      sessionStorage.removeItem('is_private_login');
      showToast('Welcome back!', 'success');
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to sign in.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerHref =
    redirectPath !== '/' ? `/register?redirect=${encodeURIComponent(redirectPath)}` : '/register';

  return (
    <AuthLayout
      variant="login"
      title="Sign in to PYNKX"
      subtitle="Pick up where you left off—chats and contacts stay in sync."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <ErrorMessage message={error} />

        <div className="auth-form__group">
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="auth-form__group">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="auth-form__submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
          {!isSubmitting && <AuthArrowIcon />}
        </button>

        <button
          type="button"
          className="auth-form__passkey"
          onClick={() => showToast('Passkey sign-in is coming soon.', 'info')}
        >
          <PasskeyIcon />
          Continue with Passkey
        </button>

        <p className="auth-form__footer">
          New to PYNKX? <Link to={registerHref}>Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
};