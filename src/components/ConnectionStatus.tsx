import { type ConnectionState } from '../hooks/useDecartStream';

interface ConnectionStatusProps {
  state: ConnectionState;
  error: string | null;
}

const STATE_CONFIG: Record<ConnectionState, { emoji: string; label: string; className: string }> = {
  idle: { emoji: '⚪', label: 'Idle', className: 'status-idle' },
  connecting: { emoji: '🟡', label: 'Connecting…', className: 'status-connecting' },
  connected: { emoji: '🟢', label: 'Live', className: 'status-connected' },
  disconnected: { emoji: '🔴', label: 'Disconnected', className: 'status-disconnected' },
  error: { emoji: '🔴', label: 'Error', className: 'status-error' },
};

export default function ConnectionStatus({ state, error }: ConnectionStatusProps) {
  const config = STATE_CONFIG[state];

  return (
    <div className={`connection-status ${config.className}`}>
      <span className="status-dot">{config.emoji}</span>
      <span className="status-label">{config.label}</span>
      {error && <span className="status-error-msg" title={error}>⚠️</span>}
    </div>
  );
}
