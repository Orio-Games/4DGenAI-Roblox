import { useEffect, useState, useRef, useCallback } from 'react';

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

interface DecartStreamResult {
  restyledStream: MediaStream | null;
  connectionState: ConnectionState;
  setPrompt: (prompt: string) => void;
  setImage: (imageSource: File | string) => void;
  disconnect: () => void;
  error: string | null;
}

export function useDecartStream(
  inputStream: MediaStream | null,
  apiKey: string,
  initialPrompt: string = '',
  enabled: boolean = true
): DecartStreamResult {
  const [restyledStream, setRestyledStream] = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const promptRef = useRef(initialPrompt);
  const connectedRef = useRef(false);

  useEffect(() => {
    if (!enabled || !inputStream || !apiKey) {
      // Clean up existing connection if disabled
      if (!enabled && pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (!enabled && wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (!enabled) {
        connectedRef.current = false;
        setRestyledStream(null);
        setConnectionState('idle');
      }
      return;
    }

    const videoTracks = inputStream.getVideoTracks();
    if (videoTracks.length === 0) {
      setError('No video tracks in canvas stream');
      setConnectionState('error');
      return;
    }

    let cancelled = false;

    function connect() {
      setConnectionState('connecting');
      setError(null);
      connectedRef.current = false;

      const ws = new WebSocket(
        `wss://api3.decart.ai/v1/stream?api_key=${apiKey}&model=mirage`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setupWebRTC(ws);
      };

      ws.onerror = () => {
        if (!cancelled) {
          setError('WebSocket connection failed');
          setConnectionState('error');
        }
      };

      ws.onclose = () => {
        if (!cancelled) setConnectionState('disconnected');
      };

      ws.onmessage = async (event) => {
        if (cancelled) return;
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'answer' && pcRef.current) {
            await pcRef.current.setRemoteDescription({
              type: 'answer',
              sdp: message.sdp,
            });
          } else if (message.type === 'ice-candidate' && pcRef.current) {
            await pcRef.current.addIceCandidate(message.candidate);
          } else if (message.type === 'error') {
            setError(message.message || 'Server error');
            setConnectionState('error');
          }
        } catch { /* ignore parse errors */ }
      };
    }

    async function setupWebRTC(ws: WebSocket) {
      if (cancelled) return;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      pc.onicecandidate = (event) => {
        if (event.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ice-candidate', candidate: event.candidate }));
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          if (!cancelled && !connectedRef.current) {
            connectedRef.current = true;
            setConnectionState('connected');
          }
        } else if (pc.iceConnectionState === 'failed') {
          if (!cancelled) {
            setError('ICE connection failed');
            setConnectionState('error');
          }
        } else if (pc.iceConnectionState === 'disconnected') {
          if (!cancelled) setConnectionState('disconnected');
        }
      };

      pc.ontrack = (event) => {
        if (event.streams?.[0] && !cancelled) {
          setRestyledStream(event.streams[0]);
          if (!connectedRef.current) {
            connectedRef.current = true;
            setConnectionState('connected');
          }
        }
      };

      inputStream!.getVideoTracks().forEach((track) => {
        pc.addTrack(track, inputStream!);
      });

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: 'offer', sdp: offer.sdp }));

        if (promptRef.current) {
          ws.send(JSON.stringify({ type: 'prompt', prompt: promptRef.current }));
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || 'Failed to create WebRTC offer');
          setConnectionState('error');
        }
      }
    }

    connect();

    return () => {
      cancelled = true;
      connectedRef.current = false;
      pcRef.current?.close();
      pcRef.current = null;
      wsRef.current?.close();
      wsRef.current = null;
      setRestyledStream(null);
      setConnectionState('idle');
    };
  }, [inputStream, apiKey, enabled]);

  const setPrompt = useCallback((prompt: string) => {
    promptRef.current = prompt;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'prompt', prompt }));
    }
  }, []);

  const setImage = useCallback((_imageSource: File | string) => {
    // Image reference requires SDK — not yet implemented for vanilla WebRTC
  }, []);

  const disconnect = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    connectedRef.current = false;
    setConnectionState('disconnected');
    setRestyledStream(null);
  }, []);

  return { restyledStream, connectionState, setPrompt, setImage, disconnect, error };
}
