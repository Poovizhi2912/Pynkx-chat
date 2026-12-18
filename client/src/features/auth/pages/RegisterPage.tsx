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

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const { register } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedUsername = username.trim().toLowerCase();
    if (!name.trim() || trimmedUsername.length < 3 || !email.trim() || password.length < 6) {
      setError(
        'Please enter your name, a handle (3+ chars), email, and a password of at least 6 characters.',
      );
      return;
    }

    const cameFromContactLink = /^\/contact\/[a-z0-9_.-]+$/i.test(redirectPath);

    setError('');
    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        username: trimmedUsername,
        email: email.trim(),
        password,
        isDiscoverable: !cameFromContactLink,
      });
      showToast('Account created successfully!', 'success');
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create account.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginHref =
    redirectPath !== '/' ? `/login?redirect=${encodeURIComponent(redirectPath)}` : '/login';

  return (
    <AuthLayout
      variant="register"
      title="Create account"
      subtitle="Choose a username handle. We'll only show what you need for privacy-first chat."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <ErrorMessage message={error} />

        <div className="auth-form__row">
          <div className="auth-form__group">
            <label htmlFor="register-name">Full name</label>
            <input
              id="register-name"
              type="text"
              placeholder="Alex Rivera"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="auth-form__group">
            <label htmlFor="register-username">Handle</label>
            <div className="auth-form__handle-field">
              <span className="auth-form__handle-prefix" aria-hidden>
                @
              </span>
              <input
                id="register-username"
                type="text"
                placeholder="alex"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
                required
              />
            </div>
          </div>
        </div>

        <div className="auth-form__group">
          <label htmlFor="register-email">Email address</label>
          <input
            id="register-email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="auth-form__group">
          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            type="password"
            placeholder="Password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <div className="auth-form__group">
          <label htmlFor="register-invite">Invite code (optional)</label>
          <input
            id="register-invite"
            type="text"
            placeholder="From a friend or workspace"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            autoComplete="off"
          />
        </div>

        <button type="submit" className="auth-form__submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create PYNKX account'}
          {!isSubmitting && <AuthArrowIcon />}
        </button>

        <p className="auth-form__footer">
          Already have an account? <Link to={loginHref}>Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
};