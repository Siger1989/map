import { Users } from 'lucide-react';

export function SocialRailButton({
  open,
  unreadCount,
  inTeam,
  onToggle,
}: {
  open: boolean;
  unreadCount: number;
  inTeam: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="position-dock-button social-rail-button glass"
      aria-label="好友与队伍"
      title={inTeam ? '好友与队伍（已入队）' : '好友与队伍'}
      aria-pressed={open}
      aria-expanded={open}
      onClick={onToggle}
    >
      <Users size={18} aria-hidden="true" />
      <small>好友</small>
      {unreadCount > 0 ? (
        <span className="social-rail-badge" aria-label={`${unreadCount} 条未读`}>
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      ) : null}
    </button>
  );
}
