import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../stores/authStore';
import { useSocket } from '../../../stores/socketStore';
import { useTheme } from '../../../hooks/useTheme';
import { useToast } from '../../../stores/toastStore';
import { requestNotificationPermission } from '../../../utils/desktopNotifications';
import {
  areDesktopNotificationsEnabled,
  setDesktopNotificationsEnabled,
} from '../../../utils/notificationPreferences';
import {
  getContactLinkVisitorsRequest,
  requestPublicListingRequest,
  setContactLinkVisitorPublishedRequest,
  updateProfileRequest,
} from '../services/user.service';
import type { ContactLinkVisitor } from '../types/user.types';
import { getApiErrorMessage } from '../../../services/api';
import '../../../styles/pages/SubPages.scss';

export const SettingsPage = () => {
  const { theme, toggleTheme } = useTheme();
  const { user, setUser, logout } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [desktopNotifications, setDesktopNotifications] = useState(false);
  const [isSavingDiscoverable, setIsSavingDiscoverable] = useState(false);
  const isDiscoverable = user?.isDiscoverable !== false;
  const directoryManagedBy = user?.directoryManagedByLinkOwner;
  const publicListingRequested = user?.publicListingRequested === true;
  const [contactVisitors, setContactVisitors] = useState<ContactLinkVisitor[]>([]);
  const [isLoadingVisitors, setIsLoadingVisitors] = useState(true);
  const [publishingVisitorId, setPublishingVisitorId] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    () => (typeof Notification !== 'undefined' ? Notification.permission : 'denied'),
  );

  useEffect(() => {
    setDesktopNotifications(areDesktopNotificationsEnabled());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadVisitors = async (silent = false) => {
      if (!silent) setIsLoadingVisitors(true);
      try {
        const visitors = await getContactLinkVisitorsRequest();
        if (!cancelled) setContactVisitors(visitors);
      } catch {
        if (!cancelled) setContactVisitors([]);
      } finally {
        if (!cancelled && !silent) setIsLoadingVisitors(false);
      }
    };
    void loadVisitors();
    if (!socket) {
      return () => {
        cancelled = true;
      };
    }
    const reload = () => {
      void loadVisitors(true);
    };
    socket.on('directory_changed', reload);
    socket.on('public_listing_requested', reload);
    return () => {
      cancelled = true;
      socket.off('directory_changed', reload);
      socket.off('public_listing_requested', reload);
    };
  }, [socket]);

  const privateLink = user?.username
    ? `${window.location.origin}/contact/${user.username}`
    : '';

  const handleCopyPrivateLink = async () => {
    if (!privateLink) return;
    try {
      await navigator.clipboard.writeText(privateLink);
      showToast('Private link copied', 'success');
    } catch {
      showToast('Could not copy the private link', 'error');
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out', 'info');
    navigate('/login');
  };

  const handleAskToGoPublic = async () => {
    if (!user || !directoryManagedBy || isDiscoverable || publicListingRequested) return;
    setIsSavingDiscoverable(true);
    try {
      await requestPublicListingRequest();
      setUser({ ...user, publicListingRequested: true });
      showToast(`Asked @${directoryManagedBy.username} to add you to the public list`, 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not send the public request'), 'error');
    } finally {
      setIsSavingDiscoverable(false);
    }
  };

  const handleVisitorPublishedToggle = async (visitor: ContactLinkVisitor) => {
    const next = !visitor.publishedToDirectory;
    setPublishingVisitorId(visitor.visitorId);
    try {
      await setContactLinkVisitorPublishedRequest(visitor.visitorId, next);
      setContactVisitors((rows) =>
        rows.map((row) =>
          row.visitorId === visitor.visitorId
            ? { ...row, publishedToDirectory: next, publicListingRequested: false }
            : row,
        ),
      );
      showToast(
        next
          ? `@${visitor.username} can now appear in the global directory`
          : `@${visitor.username} is private in the global directory again`,
        'info',
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update guest visibility'), 'error');
    } finally {
      setPublishingVisitorId(null);
    }
  };

  return (
    <main className="subpage">
      <div className="subpage__container">
        <header className="subpage__header">
          <div className="subpage__title-group">
            <h1>Settings</h1>
            <p>Customize your appearance and account preferences</p>
          </div>
          <Link to="/" className="subpage__back-link">
            ← Back to Chat
          </Link>
        </header>

        <section className="subpage__card">
          <h2>Appearance</h2>
          <div className="subpage__row">
            <div className="subpage__row-info">
              <strong>Color Theme</strong>
              <span>Current mode: {theme === 'light' ? 'Light' : 'Dark'}</span>
            </div>
            <button
              type="button"
              className="subpage__btn subpage__btn--secondary"
              onClick={toggleTheme}
            >
              Switch to {theme === 'light' ? 'Dark' : 'Light'}
            </button>
          </div>
        </section>

        <section className="subpage__card">
          <h2>Notifications</h2>
          <div className="subpage__row">
            <div className="subpage__row-info">
              <strong>Desktop alerts</strong>
              <span>
                Notify when a new message arrives while this tab is in the background
                {notificationPermission === 'denied' ? ' (blocked in browser)' : ''}
              </span>
            </div>
            <button
              type="button"
              className="subpage__btn subpage__btn--secondary"
              onClick={() => {
                void (async () => {
                  if (!desktopNotifications) {
                    const permission = await requestNotificationPermission();
                    setNotificationPermission(permission);
                    if (permission !== 'granted') {
                      showToast('Notifications were not allowed', 'error');
                      return;
                    }
                  }
                  const next = !desktopNotifications;
                  setDesktopNotifications(next);
                  setDesktopNotificationsEnabled(next);
                  showToast(next ? 'Desktop notifications enabled' : 'Desktop notifications off', 'info');
                })();
              }}
            >
              {desktopNotifications ? 'On' : 'Off'}
            </button>
          </div>
        </section>

        <section className="subpage__card">
          <h2>Privacy</h2>
          <div className="subpage__row">
            <div className="subpage__row-info">
              <strong>Public profile in search &amp; sidebar</strong>
              {directoryManagedBy ? (
                <span>
                  {isDiscoverable
                    ? `You are in the public directory. @${directoryManagedBy.username} still controls this.`
                    : publicListingRequested
                      ? `You asked @${directoryManagedBy.username} to add you to the public list. They will get a prompt to allow it.`
                      : `You joined through @${directoryManagedBy.username}'s contact link and stay private until they add you to the public list.`}
                </span>
              ) : (
                <span>
                  When off, you are hidden from the global directory and search. You and anyone who
                  messaged you via your contact link still see each other in the sidebar.
                </span>
              )}
            </div>
            <button
              type="button"
              className="subpage__btn subpage__btn--secondary"
              disabled={
                !user ||
                isSavingDiscoverable ||
                (Boolean(directoryManagedBy) && (isDiscoverable || publicListingRequested))
              }
              onClick={() => {
                if (!user) return;
                if (directoryManagedBy) {
                  void handleAskToGoPublic();
                  return;
                }
                void (async () => {
                  const next = !isDiscoverable;
                  setIsSavingDiscoverable(true);
                  try {
                    const updated = await updateProfileRequest({ isDiscoverable: next });
                    setUser(updated);
                    showToast(
                      next
                        ? 'You are visible in search and the sidebar'
                        : 'You are hidden from search and the sidebar',
                      'info',
                    );
                  } catch (err) {
                    showToast(
                      getApiErrorMessage(err, 'Could not update privacy setting'),
                      'error',
                    );
                  } finally {
                    setIsSavingDiscoverable(false);
                  }
                })();
              }}
            >
              {isSavingDiscoverable
                ? 'Saving...'
                : directoryManagedBy
                  ? isDiscoverable
                    ? 'Public'
                    : publicListingRequested
                      ? 'Requested'
                      : 'Ask to go public'
                  : isDiscoverable
                    ? 'Public'
                    : 'Private'}
            </button>
          </div>
          {privateLink && (
            <div className="subpage__link">
              <div className="subpage__row-info">
                <strong>Your private link</strong>
                <span>
                  This link is yours, whether you joined through someone else or you are sharing it.
                  People who open it can chat with you and stay private until you make them public.
                </span>
              </div>
              <div className="subpage__link-row">
                <code className="subpage__link-url">{privateLink}</code>
                <button
                  type="button"
                  className="subpage__btn subpage__btn--secondary"
                  onClick={() => void handleCopyPrivateLink()}
                >
                  Copy link
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="subpage__card">
          <h2>Contact link guests</h2>
          <p className="subpage__card-lead">
            People who opened your direct contact link. You decide whether each guest appears in the
            global directory for everyone.
          </p>
          {isLoadingVisitors ? (
            <p>Loading guests…</p>
          ) : contactVisitors.length === 0 ? (
            <p>No one has joined via your link yet.</p>
          ) : (
            contactVisitors.map((visitor) => (
              <div className="subpage__row" key={visitor.visitorId}>
                <div className="subpage__row-info">
                  <strong>{visitor.name}</strong>
                  <span>
                    @{visitor.username}
                    {visitor.publicListingRequested ? ' · asked to be public' : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="subpage__btn subpage__btn--secondary"
                  disabled={publishingVisitorId === visitor.visitorId}
                  onClick={() => void handleVisitorPublishedToggle(visitor)}
                >
                  {publishingVisitorId === visitor.visitorId
                    ? 'Saving...'
                    : visitor.publishedToDirectory
                      ? 'Public'
                      : 'Private'}
                </button>
              </div>
            ))
          )}
        </section>

        <section className="subpage__card">
          <h2>Account</h2>
          <div className="subpage__row">
            <div className="subpage__row-info">
              <strong>Session</strong>
              <span>Sign out of your current device</span>
            </div>
            <button type="button" className="subpage__btn" onClick={() => void handleLogout()}>
              Sign Out
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};