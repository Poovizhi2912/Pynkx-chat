import { useEffect, useState } from 'react';
import { Avatar } from '../../../components/Avatar';
import { getMeRequest } from '../../auth/services/auth.service';
import { useAuthStore } from '../../../stores/authStore';
import { useSocket } from '../../../stores/socketStore';
import { useToast } from '../../../stores/toastStore';
import { getApiErrorMessage } from '../../../services/api';
import {
  getPublicListingRequestsRequest,
  respondToPublicListingRequest,
} from '../services/user.service';
import type { PublicListingRequest } from '../types/user.types';
import '../../../styles/components/PublicListingPrompt.scss';

export const PublicListingPrompt = () => {
  const userId = useAuthStore((s) => s.user?._id);
  const { socket } = useSocket();
  const { showToast } = useToast();
  const [queue, setQueue] = useState<PublicListingRequest[]>([]);
  const [isDeciding, setIsDeciding] = useState(false);

  useEffect(() => {
    if (!userId) {
      setQueue([]);
      return;
    }

    let cancelled = false;
    const refresh = async () => {
      try {
        const requests = await getPublicListingRequestsRequest();
        if (!cancelled) setQueue(requests);
      } catch {
        if (!cancelled) setQueue([]);
      }
    };

    void refresh();
    if (!socket) {
      return () => {
        cancelled = true;
      };
    }

    const onListingActivity = () => {
      void refresh();
    };
    const onResolved = ({ accepted }: { accepted: boolean }) => {
      void getMeRequest()
        .then((freshUser) => useAuthStore.getState().setUser(freshUser))
        .catch(() => undefined);
      showToast(
        accepted
          ? 'You are now in the public directory'
          : 'Your request to go public was declined',
        accepted ? 'success' : 'info',
      );
    };

    socket.on('public_listing_requested', onListingActivity);
    socket.on('directory_changed', onListingActivity);
    socket.on('public_listing_resolved', onResolved);
    return () => {
      cancelled = true;
      socket.off('public_listing_requested', onListingActivity);
      socket.off('directory_changed', onListingActivity);
      socket.off('public_listing_resolved', onResolved);
    };
  }, [showToast, socket, userId]);

  const current = queue[0];
  if (!userId || !current) return null;

  const decide = async (accept: boolean) => {
    setIsDeciding(true);
    try {
      await respondToPublicListingRequest(current.visitorId, accept);
      setQueue((rows) => rows.filter((row) => row.visitorId !== current.visitorId));
      showToast(
        accept
          ? `@${current.username} is now in the public list`
          : `@${current.username} stays private`,
        'info',
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not update this request'), 'error');
    } finally {
      setIsDeciding(false);
    }
  };

  return (
    <div className="public-listing-prompt" role="dialog" aria-modal="true" aria-labelledby="public-listing-title">
      <div className="public-listing-prompt__backdrop" />
      <div className="public-listing-prompt__panel">
        <Avatar name={current.name} src={current.profilePicture} size="lg" />
        <h2 id="public-listing-title" className="public-listing-prompt__title">
          {current.name} wants to be public
        </h2>
        <p className="public-listing-prompt__copy">
          @{current.username} joined through your private link and asked to appear in the public
          list. They stay private until you allow it.
        </p>
        <div className="public-listing-prompt__actions">
          <button
            type="button"
            className="public-listing-prompt__btn public-listing-prompt__btn--ghost"
            disabled={isDeciding}
            onClick={() => void decide(false)}
          >
            Keep private
          </button>
          <button
            type="button"
            className="public-listing-prompt__btn public-listing-prompt__btn--primary"
            disabled={isDeciding}
            onClick={() => void decide(true)}
          >
            {isDeciding ? 'Saving...' : 'Make public'}
          </button>
        </div>
      </div>
    </div>
  );
};
